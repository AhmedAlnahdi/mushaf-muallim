'use strict';
// Only the authenticated build enables shared storage. Never import local copies implicitly.
const shared=(()=>{
 const enabled=document.documentElement.hasAttribute('data-shared');
 const records=new Map(),undoable=new Map(),queue=[];
 let failures=0,recovered=false,nextReplay=0;
 let cursor=0,author='',busy=false,dirty=false,timer,student,conflict=false;
 const url=()=>'/api/marks?pupil='+student;
 const pending=()=>queue.length>0;
 // Check quickly while the teacher is working, then rarely to protect the free quota.
 const idleAfter=60000;
 let touched=Date.now();
 function wake(){
  const idle=Date.now()-touched>idleAfter;
  touched=Date.now();
  if(idle)update();
 }
 function status(text){
  $('syncState').textContent=text;
  $('saved').textContent=text;
  window.dispatchEvent(new CustomEvent('muallim-sync',{detail:cursor}));
 }
 async function request(path,options){
  const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000),...options});
  protection.observe(r);
  if(r.status===404){
   status('أُزيل الطالب');
   $('page').inert=true;
   if(!pending())location.replace('./');
   throw Error('removed');
  }
  if(r.status===409)return {limit:true};
  if(!r.ok)throw Error('Sync '+r.status);
  return r.json();
 }
 function page(p){
  const items=[...records.values()].filter(e=>e.page===p).sort((a,b)=>a.time-b.time);
  const removed=items.filter(e=>e.removed);
  return {active:items.filter(e=>!e.removed),removed,redo:(undoable.get(p)||[]).map(uid=>removed.findIndex(e=>e.uid===uid)).filter(i=>i>=0)};
 }
 function marked(){
  return [...new Set([...records.values()].filter(e=>!e.removed).map(e=>e.page))].sort((a,b)=>a-b);
 }
 function apply(){
  if(!dirty||D.open||pending()||!words)return;
  dirty=false;
  const data=page(current);
  history=data.active.filter(e=>words.has(e.id));
  removed=data.removed.filter(e=>words.has(e.id));
  redo=data.redo.map(i=>data.removed[i]).filter(e=>removed.includes(e));
  refresh();
 }
 async function update(){
  if(busy||document.hidden&&author&&!pending())return;
  busy=true;
  clearTimeout(timer);
  try{
   while(queue.length){
    const op=queue[0];
    const reply=await protection.send(student,op);
    if(reply.limit){
     conflict=true;
     if(op.action==='add'){
      records.delete(op.uid);
      for(let i=queue.length-1;i>0;i--)if(queue[i].uid===op.uid){
       if(queue[i].storageKey)localStorage.removeItem(queue[i].storageKey);
       queue.splice(i,1);
      }
     }
     else records.set(op.uid,{...records.get(op.uid),removed:1});
     dirty=true;
    }
    queue.shift();
   }
   let more;
   do{
    const data=await request(url()+'&after='+cursor);
    if(!recovered||(!pending()&&Date.now()>nextReplay&&protection.outstanding(student))){
     nextReplay=Date.now()+15000;
     recovered=true;
     // Re-read after draining any writes left by the previous visit.
     if(await protection.replay().catch(()=>false)){more=true;continue}
    }
    author=data.author;
    if($('pupilName').textContent!==data.name){
     $('pupilName').textContent=data.name;
     $('kid').options[0].text=data.name;
     document.title='مصحف '+data.name;
    }
    for(const row of data.changes){
     records.set(row.uid,row);
     if(row.page===current)dirty=true;
     cursor=row.revision;
    }
    more=data.changes.length===250;
   }while(more);
   // Overlay taps made while a pull was in flight until the server confirms them.
   for(const op of queue)records.set(op.uid,op.optimistic);
   apply();
   if(conflict){notify('بلغ تكرار هذه العلامة الحدّ الأقصى');conflict=false}
   failures=0;status(pending()?'جارٍ الحفظ…':protection.outstanding(student)?'بانتظار المزامنة':'متزامن');
   return true;
  }catch{
   failures++;
   status(pending()?(queue.every(o=>o.storageKey)?'محفوظ بالجهاز':'لم يُحفظ'):'انقطع الاتصال');
   return false;
  }finally{
   busy=false;
   timer=setTimeout(update,failures?Math.min(60000,1500*2**Math.min(6,failures)):pending()?500:Date.now()-touched>idleAfter?30000:5000);
  }
 }
 function save(p,marks,e){
  // Send just this gesture. A dialog may have held an older view during a pull.
  const deleted=marks.removed.includes(e);
  const fresh=!e.uid;
  if(fresh)Object.assign(e,{uid:crypto.randomUUID(),author,mine:1,page:p});
  const optimistic={...e,removed:Number(deleted)};
  records.set(e.uid,optimistic);
  const op={uid:e.uid,page:p,action:fresh?'add':deleted?'remove':'restore',optimistic};
  if(fresh)op.mark={id:e.id,t:e.t,p:eventPosition(e),topic:e.topic,note:e.note,...(e.t===6&&{ink:e.ink})};
  if(fresh&&e.from)op.from=e.from;
  const durable=protection.persist(student,op);
  queue.push(op);
  undoable.set(p,marks.redo.map(i=>marks.removed[i].uid));
  status('جارٍ الحفظ…');
  update();
  return durable;
 }
 async function connect(id){
  student=id;
  document.body.classList.add('connected');
  status('جارٍ الاتصال…');
  if(!await update()){
   clearTimeout(timer);
   window.addEventListener('online',()=>location.reload(),{once:true});
   $('page').innerHTML='<div class="waiting">تعذّر الاتصال بالمصحف المشترك. <button class="link" onclick="location.reload()">إعادة المحاولة</button></div>';
   return false;
  }
  D.addEventListener('close',()=>setTimeout(apply,0));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){touched=Date.now();update()}});
  for(const type of ['pointerdown','keydown'])document.addEventListener(type,wake,{capture:true,passive:true});
  window.addEventListener('online',update);
  window.addEventListener('pageshow',e=>{if(e.persisted)update()});
  window.addEventListener('beforeunload',e=>{if(queue.some(o=>!o.storageKey)){e.preventDefault();e.returnValue=''}});
  $('studentsLink').addEventListener('click',e=>{if(queue.some(o=>!o.storageKey)){e.preventDefault();notify('انتظر اكتمال الحفظ');update()}});
  return true;
 }
 return {enabled,page,marked,activeMarks:()=>[...records.values()].filter(e=>!e.removed),save,connect,pending};
})();
