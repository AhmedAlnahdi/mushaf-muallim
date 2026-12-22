'use strict';
const copies=(()=>{
 const params=new URLSearchParams(location.search);
 const sample=['عبدالرحمن سالم','محمد خالد','عبدالله عادل','إبراهيم عمر','يوسف فهد','علي حسن','عمر سعيد','أنس محمد','سلمان ناصر','معاذ أحمد','خالد عبدالله','سعد علي','زيد صالح','صالح بدر','بدر وليد','حسن طارق','ياسر ماجد','فهد سامي','مصعب عادل','عبدالعزيز حسن','ماجد نواف','طارق زياد'];
 const id=Number(params.get('pupil'));
 const active=!!params.get('pupil')&&Number.isSafeInteger(id)&&id>=0;
 const home=!active&&!['page','debug','book'].some(k=>params.has(k));
 const prefix=i=>'muallim.copy.'+i+'.';
 const bookmark=active?prefix(id)+'bookmark':'muallim.lastPage';
 const pageKey=p=>prefix(id)+'page.'+p;
 const pageName=p=>catalogue.names[catalogue.chapters.findLastIndex(n=>n<=p)]+' · ص '+ar(p);
 let previous={},first=1,baseline=null,pending=null;

 // Read the pilot's saved and unfinished marks without modifying its original data.
 // A page saved in the new format (even an empty one) always takes precedence.
 function legacy(i){
  const old=JSON.parse(localStorage.getItem('muallim.pilot.1.student.'+i)||'{}');
  const pages={};
  for(const entry of [...(old.log||[])].reverse().concat(old.draft||[])){
   for(const [p,data] of Object.entries(entry.pages||{})){
    const marks=pages[p]??={active:[],removed:[],redo:[]};
    marks.active.push(...data.active);
    marks.redo=(data.redo||[]).map(n=>n+marks.removed.length);
    marks.removed.push(...(data.removed||[]));
   }
  }
  return {pages,first:old.draft?.page||old.log?.[0]?.page||1};
 }
 function marked(i,pages){
  const set=new Set(Object.keys(pages).filter(n=>pages[n].active.length).map(Number));
  const root=prefix(i)+'page.';
  for(const k of Object.keys(localStorage)){
   if(!k.startsWith(root))continue;
   const p=Number(k.slice(root.length));
   if(JSON.parse(localStorage.getItem(k)).active.length)set.add(p);
   else set.delete(p);
  }
  return [...set].sort((a,b)=>a-b);
 }
 const storage='muallim.students.v1';
 let students=[],archived=false,requestId=0;
 const canRemove=()=>!shared.enabled||protection.owner;
 const clean=s=>s.trim().normalize('NFC').replace(/\s+/gu,' ');
 const removedText='تغيّرت القائمة. أعد المحاولة بعد تحديثها.';
 const duplicate='الاسم موجود بالفعل. أضف اسم العائلة للتمييز بين الطالبين.';
 function localList(){
  const rows=JSON.parse(localStorage.getItem(storage)||'[]');
  // Only old copies with actual records can be restored from the demo.
  sample.forEach((name,id)=>{
   if(rows.some(r=>r.id===id))return;
   if(Object.keys(localStorage).some(k=>k.startsWith(prefix(id)+'page.')||k==='muallim.pilot.1.student.'+id))
    rows.push({name,id,archived:1,version:0});
  });
  return rows;
 }
 function changeLocal(op){
  const rows=localList();
  if(op.action==='add'){
   let last=rows.reduce((n,r)=>Math.max(n,r.id),21);
   for(const name of op.names)rows.push({id:++last,name,version:1,archived:0});
  }else{
   const row=rows.find(r=>r.id===op.id&&r.version===op.version);
   if(!row)throw Error(removedText);
   row.version++;
   if(op.action==='rename')row.name=op.name;
   else row.archived=Number(op.action==='remove');
  }
  const names=rows.filter(r=>!r.archived).map(r=>r.name);
  if(new Set(names).size!==names.length)throw Error(duplicate);
  localStorage.setItem(storage,JSON.stringify(rows));
  return rows;
 }
 async function syncList(op){
  const seq=++requestId;
  if(!shared.enabled)students=op?changeLocal(op):localList();
  else{
   const res=await fetch('/api/students',{cache:'no-store',signal:AbortSignal.timeout(12000),...(op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op)}:{})});
   if(res.status===409)throw Error((await res.json()).error==='duplicate'?duplicate:removedText);
   if(!res.ok)throw Error('تعذّر تحديث القائمة. تحقّق من الاتصال.');
   protection.observe(res);
   $('inspectionLink').hidden=res.headers.get('X-Muallim-Inspector')!=='yes';
   const data=await res.json();
   if(seq!==requestId)return;
   protection.replay().catch(()=>{});
   students=data.results.map(row=>({...row,name:row.name??sample[row.id]}));
   document.querySelector('.device').textContent=data.author+' · مصاحف مشتركة';
  }
  $('addStudent').disabled=false;
  render();
 }
 function render(){
  const q=clean($('rosterSearch').value);
  const removed=students.filter(r=>r.archived).length;
  if(!removed)archived=false;
  $('archive').hidden=!removed;
  $('archive').textContent=archived?'العودة إلى مصاحف الطلاب':'الطلاب المحذوفون ('+ar(removed)+')';
  $('addStudent').hidden=archived;
  const list=students.filter(r=>!!r.archived===archived&&r.name.includes(q));
  $('roster').innerHTML=list.map(({id:i,name,total})=>{
   const old=shared.enabled?{first:1}:legacy(i);
   const count=shared.enabled?total:marked(i,old.pages).length;
   const p=Number(localStorage.getItem(prefix(i)+'bookmark'))||old.first;
   const label=count===1?'صفحة معلّمة':count===2?'صفحتان معلّمتان':count?ar(count)+' '+(count<=10?'صفحات معلّمة':'صفحة معلّمة'):'بلا علامات';
   const title='<i>'+ico('book')+'</i><span><b>'+safe(name)+'</b><small>'+pageName(p)+'</small></span><small class="'+(count?'marked':'')+'">'+label+'</small>';
   return '<div class="studentRow">'+(archived?'<div class="copy">'+title+'</div>':'<a class="copy" href="?pupil='+i+'">'+title+'</a>')+
    '<button data-manage="'+i+'" aria-label="'+(archived?'استعادة ':'تعديل ')+safe(name)+'">'+(archived?'استعادة':'<i>'+ico('more')+'</i>')+'</button></div>';
  }).join('')||'<div class="emptyShelf"><i>'+ico('book')+'</i><b>'+(q?'لم نجد طالبًا بهذا الاسم':'أضف أول طالب لفتح مصحفه')+'</b><p>'+(q?'جرّب كتابة جزء من الاسم.':'يمكنك لصق قائمة الطلاب دفعة واحدة، كل اسم في سطر.')+'</p></div>';
 }
 function editor(row,action){
  if(!canRemove()&&['restore','remove'].includes(action))return;
  const adding=action==='add',editing=action==='rename',removing=action==='remove';
  const title={add:'إضافة طالب',rename:'تعديل الاسم',remove:'إزالة الطالب',restore:'استعادة الطالب'}[action];
  dialog(title,'<form id="studentForm">'+(adding?
   '<label>اسم الطالب أو قائمة الأسماء<textarea id="names" rows="5" placeholder="كل اسم في سطر" required></textarea></label>':
   editing?'<label>اسم الطالب<input id="names" maxlength="80" required></label>':
   '<b>'+safe(row.name)+'</b><p>'+(removing?'سيُزال الطالب من القائمة. يمكنك استعادة مصحفه بجميع علاماته من الطلاب المحذوفين.':'سيعود مصحف الطالب إلى القائمة بعلاماته.')+'</p>')+
   '<p role="alert" id="rosterError"></p><button class="primary" type="submit">'+(adding?'إضافة':editing?'حفظ الاسم':removing?'تأكيد الإزالة':'استعادة')+'</button>'+
   (editing&&canRemove()?'<button type="button" id="removeStudent">إزالة الطالب</button>':'')+'</form>',removing?()=>editor(row,'rename'):null);
  if(editing){
   $('names').value=row.name;
   if(canRemove())$('removeStudent').onclick=()=>editor(row,'remove');
  }
  if(editing||adding)$('names').focus();
  $('studentForm').onsubmit=async e=>{
   e.preventDefault();
   const form=e.currentTarget,button=form.querySelector('.primary'),err=$('rosterError');
   if(button.disabled)return;
   const names=(adding||editing)?$('names').value.split(/\r?\n/).map(clean).filter(Boolean):[];
   if((editing||adding)&&(!names.length||names.length>100||names.some(n=>n.length>80||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(n)))){
    err.textContent='أدخل من اسم واحد إلى ١٠٠ اسم، بحد أقصى ٨٠ حرفًا للاسم.';return;
   }
   if(new Set(names).size!==names.length){err.textContent='يوجد اسم مكرّر في القائمة.';return}
   button.disabled=true;
   try{
    await syncList(adding?{action,names}:{action,id:row.id,version:row.version,name:editing?names[0]:row.name});
    archived=false;
    $('rosterSearch').value='';
    render();
    if(form.isConnected)D.close();
    notify(adding?'تمت الإضافة':editing?'تم حفظ الاسم':removing?'أُزيل الطالب ويمكن استعادته':'تمت الاستعادة');
   }catch(error){
    err.textContent=[duplicate,removedText].includes(error.message)?error.message:'تعذّر الحفظ. تحقّق من الاتصال ثم أعد المحاولة.';
    button.disabled=false;
   }
  };
 }
 async function showLibrary(){
  document.body.className='dashboard';
  if(!shared.enabled)$('inspectionLink').hidden=false;
  $('circle').hidden=false;
  $('addStudent').onclick=()=>editor(null,'add');
  $('rosterSearch').oninput=render;
  $('archive').onclick=()=>{archived=!archived;$('rosterSearch').value='';render()};
  $('roster').onclick=e=>{
   const btn=e.target.closest('[data-manage]');
   if(btn)editor(students.find(r=>r.id===+btn.dataset.manage),archived?'restore':'rename');
  };
  async function reload(){
   if(D.open||document.hidden)return;
   try{
    if(!catalogue)catalogue=await fetch('pages/index.json?v=1').then(r=>r.json());
    await syncList();
   }catch{$('roster').textContent='تعذّر فتح المصاحف. تحقّق من الاتصال والتخزين المحلي ثم أعد التحميل.'}
  }
  if(shared.enabled){
   setInterval(reload,60000);
   window.addEventListener('online',reload);
  }
  else window.addEventListener('storage',reload);
  window.addEventListener('pageshow',e=>{if(e.persisted)reload()});
  document.addEventListener('visibilitychange',reload);
  await reload();
 }
 function readPage(p){
  if(shared.enabled)return shared.page(p);
  baseline=localStorage.getItem(pageKey(p));
  return baseline===null?structuredClone(previous[p]||[]):JSON.parse(baseline);
 }
 function savePage(p,marks,changed){
  if(shared.enabled)return shared.save(p,marks,changed);
  pending={p,marks};
  try{
   if(localStorage.getItem(pageKey(p))!==baseline)throw Error();
   const data=JSON.stringify(marks);
   localStorage.setItem(pageKey(p),data);
   baseline=data;
   pending=null;
   return true;
  }catch{return false}
 }
 function retry(){
  if(!pending||savePage(pending.p,pending.marks))return true;
  notify('تعذّر الحفظ. تحقّق من التخزين أو تغييرات نافذة أخرى قبل الانتقال.');
  return false;
 }
 function activeMarks(){
  if(shared.enabled)return shared.activeMarks();
  // Reading other pages must not change the current page's write-conflict baseline.
  const pages=new Set([...marked(id,previous),current]);
  return [...pages].flatMap(page=>{
   const rows=page===current?history:(JSON.parse(localStorage.getItem(pageKey(page)))||previous[page]).active;
   return rows.map(e=>({...e,page}));
  });
 }
 function index(){
  const pages=shared.enabled?shared.marked():marked(id,previous);
  dialog('علامات '+studentName(),pages.length?'<div class="pageIndex"></div>':'<p>لا توجد علامات في هذا المصحف بعد.</p>');
  for(const p of pages){
   const records=p===current?history:shared.enabled?shared.page(p).active:(JSON.parse(localStorage.getItem(pageKey(p)))||previous[p]).active;
   const categories=tools.filter((_,t)=>records.some(e=>e.t===t));
   const b=document.createElement('button');
   b.innerHTML='<b>'+pageName(p)+'</b><small>'+categories.join('، ')+'</small><i>'+ico('left')+'</i>';
   b.onclick=()=>{D.close();navigate(p)};
   content.querySelector('.pageIndex').append(b);
  }
 }
 async function setup(){
  if(!active){
   // Never open a general-purpose local copy on the shared site.
   if(shared.enabled){
    document.body.classList.add('inspectionOnly');
    $('pupilName').textContent='فحص المصحف';
    document.title='فحص المصحف';
    $('inspect').href='/api/review';
   }else document.body.classList.add('localBook');
   const ready=await new Promise(resolve=>{
    const editor=document.createElement('script');
    editor.src=shared.enabled?'/api/inspection.js':'inspection.js';
    editor.onload=()=>resolve(typeof inspectWord==='function');
    editor.onerror=()=>resolve(false);
    document.head.append(editor);
   });
   if(!ready){location.replace('./');return false}
   if(shared.enabled)return true;
   try{for(const k of Object.keys(localStorage)){
    const m=k.match(/^mushaf\.qpc1\.demo\.\d+\.([12])$/);
    if(m)$('kid').options[+m[1]].hidden=false;
   }}catch{}
   return true;
  }
  let name='';

  try{
   if(!shared.enabled){
    name=localList().find(r=>r.id===id&&!r.archived)?.name;
    if(!name){location.replace('./');return false}
   }
   const data=shared.enabled?{pages:{},first:1}:legacy(id);
   previous=data.pages;
   first=data.first;
  }catch{
   $('page').textContent='تعذّر قراءة العلامات المحفوظة. تحقّق من التخزين المحلي ثم أعد التحميل.';
   return false;
  }
  document.body.classList.add('studentCopy');
  $('kid').replaceChildren(new Option(name));
  $('pupilName').textContent=name;
  document.title='مصحف '+name;
  $('markedPages').onclick=index;
  if(shared.enabled)return shared.connect(id);
  window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}});
  window.addEventListener('pageshow',e=>{if(e.persisted&&!pending)load(current)});
  window.addEventListener('storage',e=>{if(e.key===pageKey(current)&&!pending&&words&&!D.open)load(current)});
  return true;
 }
 return {active,activeMarks,home,bookmark,setup,showLibrary,readPage,pageKey,savePage,retry,get first(){return first},get unsaved(){return !!pending}};
})();
