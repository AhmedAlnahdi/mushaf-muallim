'use strict';
const $=id=>document.getElementById(id),ar=n=>Number(n).toLocaleString('ar-EG');
const digits=s=>s.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));
const storageKey='muallim.review.qpc1.1',version='QPC1-604-1',clone=o=>JSON.parse(JSON.stringify(o));
const statusName={ok:'مُعتمدة',fixed:'مُصحّحة',later:'مؤجّلة',draft:'مسودّة'};
const labels={flag:'فحص المواضع',rare:'علامة إضافية',sample:'عيّنة اختيارية'};
const marks={'َ':'فتحة','ُ':'ضمة','ِ':'كسرة','ّ':'شدّة','ۡ':'سكون','ْ':'صفر مستدير','ً':'تنوين فتح','ٗ':'تنوين فتح','ٖ':'تنوين كسر','ٍ':'تنوين كسر','ٞ':'تنوين ضم','ٌ':'تنوين ضم','ٰ':'ألف صغيرة','ٓ':'مدّ','ۢ':'ميم الإقلاب','ۦ':'ياء صغيرة','ۥ':'واو صغيرة','ۭ':'ميم الإقلاب السفلية','ۧ':'ياء صغيرة علوية','۠':'صفر مستطيل','۪':'علامة الإمالة','۬':'علامة خاصة','ۨ':'نون صغيرة'};
const nameMap=Object.fromEntries([...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'].map((c,i)=>[c,'الألف الباء التاء الثاء الجيم الحاء الخاء الدال الذال الراء الزاي السين الشين الصاد الضاد الطاء الظاء العين الغين الفاء القاف الكاف اللام الميم النون الهاء الواو الياء'.split(' ')[i]]));
Object.assign(nameMap,{ء:'الهمزة','ٔ':'الهمزة','ٕ':'الهمزة','ۧ':'الياء الصغيرة','ۦ':'الياء الصغيرة','ۥ':'الواو الصغيرة','ٰ':'الألف الصغيرة',أ:'الهمزة',إ:'الهمزة',ئ:'الهمزة',ؤ:'الهمزة',ة:'التاء المربوطة',ٱ:'همزة الوصل',ى:'الألف المقصورة'});
let progress={version,page:1,answers:{}},index,page=1,rows=[],w=null,draft=[],active=-1,fine=-1,timer,seq=0,old=[],drawing=false;
const $ans=()=>progress.answers, done=a=>a&&['ok','fixed'].includes(a.state);
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),1900)}
function persist(){
 try{localStorage.setItem(storageKey,JSON.stringify(progress));return true}
 catch{$('error').textContent='تعذّر الحفظ في المتصفح. صدّر قراراتك قبل المغادرة.';return false}
}
function summary(){
 const list=Object.values($ans()).filter(a=>a.queue!=='sample'),n=list.filter(done).length;
 $('progress').max=index.stats.flag+index.stats.rare; $('progress').value=n;
 $('rate').textContent='تمّت مراجعة '+ar(n)+' من '+ar($('progress').max);
 $('details').textContent=ar(list.filter(a=>a.state==='fixed').length)+' مصحّحة · '+ar(list.filter(a=>a.state==='later').length)+' مؤجّلة';
}
function label(pos){
 const c=w.text[pos];
 if(c==='۬')return w.id==='12:11:6'?'علامة الإشمام':'علامة التسهيل';
 if('ۧۦۥۨ'.includes(c))return marks[c];
 const before=[...w.text.slice(0,pos)].filter(k=>nameMap[k]),name=nameMap[before.at(-1)]||'';
 const count=before.filter(k=>nameMap[k]===name).length;
 const repeated=[...w.text].filter(k=>nameMap[k]===name).length>1;
 const suffix=repeated?' ('+ar(count)+')':'';
 return (marks[c]||'علامة')+(name?' '+name+suffix:'');
}
function view(t,inside=''){
 const [x,y,r,b]=t.box;
 const padding=305;
 return '<svg xmlns="http://www.w3.org/2000/svg" aria-label="'+t.id+'" viewBox="'+[x-padding,y-padding,r-x+2*padding,b-y+2*padding].join(' ')+'"><g fill="#15231f" transform="scale(1 -1)"><path transform="translate('+(t.second?.[0]||0)+')" d="'+t.d+'"/>'+(t.second?'<path d="'+t.second[1]+'"/>':'')+'</g>'+inside+'</svg>';
}
function targetName(t){return Harakat.label(t,label(t.p))}
function outlines(targets){
 return targets.map((t,i)=>{
  if(i===active&&fine!==-1)return t.ids.map((j,k)=>ring(t.parts[k],j===fine?i:-2)).join('');
  return t.boxes.map(box=>ring(box,i)).join('');
 }).join('');
}
function ring(m,i){
 if(m.length!==5)return '';
 let [pos,x,y,b,h]=m,cx=x+b/2,cy=y+h/2;
 const original=w.marks.find(z=>z[0]===pos);
 let angle='َِ'.includes(w.text[pos])&&b>820&&original?.[3]===b&&original?.[4]===h?-Math.atan2(h-105,b)*180/Math.PI:0;
 let rx=angle?Math.hypot(b,h)/2+80:b*.58+82,ry=angle?168:h*.60+72;
 const color=i===active?'#b43829':'#187c68';
 return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" transform="rotate('+angle+' '+cx+' '+cy+')" fill="'+color+'" fill-opacity="'+(i===active?'.18':'.055')+'" stroke="'+color+'" stroke-width="'+(i===active?2.6:1.4)+'" vector-effect="non-scaling-stroke"/>';
}
const available=()=>rows.filter(t=>t.queue!=='sample'||$('sample').checked);
function drawList(){
 const list=$('words');list.replaceChildren();
 const normal=rows.filter(t=>t.queue!=='sample');
 $('count').textContent=ar(normal.filter(t=>done($ans()[t.id])).length)+' / '+ar(normal.length);
 for(const t of available()){
  const b=document.createElement('button'),state=$ans()[t.id];
  b.className=t.id===w?.id?'active':'';
  b.setAttribute('aria-label',t.text+' · '+t.id);b.innerHTML=view(t)+'<span class="'+(done(state)?'ok':'')+'">'+(state?statusName[state.state]:t.marks.some(m=>m.length===1)?'موضع ناقص':labels[t.queue])+'</span>';
  b.onclick=()=>select(t);list.append(b)
 }
 const b=list.querySelector('.active');
 if(b&&list.scrollWidth>list.clientWidth){
  const r=b.getBoundingClientRect(),a=list.getBoundingClientRect();
  if(r.left<a.left||r.right>a.right)list.scrollLeft+=r.left-a.left-(a.width-r.width)/2;
 }
}
function paint(){
 const svg=$('art').firstElementChild;
 const targets=Harakat.targets(w,draft),selected=targets[active];
 svg.lastElementChild.innerHTML=outlines(targets);
 svg.classList.toggle('drag',active>=0);
 const a=$ans()[w.id];
 $('state').textContent=a?statusName[a.state]:'بانتظار المراجعة';
 const missing=draft.some(m=>m.length!==5);
 const incomplete=selected?.missing!==undefined;
 const hint=!selected?'':incomplete?'المس موضع «'+label(draft[selected.missing][0])+'» لإكمال العلامة.':
  fine!==-1?'اضبط موضع «'+label(draft[fine][0])+'» فقط.':
  selected.alifMadd?'اسحب الألف الصغيرة والمدّ معًا أو اختر جزءًا لضبطه.':
  selected.paired?'اسحب الشدّة وحركتها معًا أو اختر جزءًا لضبطه.':'اضبط موضع «'+targetName(selected)+'» باللمس أو السحب.';
 $('tip').textContent=!draft.length?'لم تسجَّل حركات لهذه الكلمة. إذا كانت ناقصة فدوّن ملاحظة وأجّلها.':selected?hint:missing?'اختر كل علامة ناقصة ثم المس موضعها على الكلمة.':'اختر اسم الحركة لتحديد دائرتها، وتحقّق من جميع المواضع.';
 $('tip').classList.toggle('drawing',drawing);
 $('art').classList.toggle('drawing',drawing);
 if(drawing)$('tip').textContent='اسحب من زاوية إلى الزاوية المقابلة حول الحركة، أو المس مركزها.';
 $('accept').disabled=missing||drawing;
 $('accept').textContent=!draft.length?'تأكيد عدم وجود حركة':JSON.stringify(draft)===JSON.stringify(w.marks)?'المواضع صحيحة':'حفظ التصحيح';
 $('options').replaceChildren();
 targets.forEach((t,i)=>{
  const button=document.createElement('button');
  button.className=active===i?'on':t.missing!==undefined?'open':'';
  button.setAttribute('aria-pressed',String(active===i));
  button.textContent=targetName(t)+(t.missing!==undefined?' · ناقصة':'');
  button.onclick=()=>{drawing=false;active=active===i?-1:i;fine=-1;paint()};$('options').append(button)
 });
 const pair=$('finePair');pair.replaceChildren();pair.hidden=!selected?.paired||incomplete;
 if(!pair.hidden){
  const toggle=document.createElement('button');toggle.id='splitAdjust';
  toggle.textContent=fine===-1?'ضبط جزء واحد':'تحريكهما معًا';
  toggle.onclick=()=>{drawing=false;fine=fine===-1?selected.ids[0]:-1;paint()};
  pair.append(toggle);
  if(fine!==-1)for(const id of selected.ids){
   const btn=document.createElement('button');
   btn.textContent=selected.alifMadd?(id===selected.ids[0]?'الألف الصغيرة':'علامة المدّ'):label(draft[id][0]);btn.className=fine===id?'on':'';
   btn.onclick=()=>{drawing=false;fine=id;paint()};pair.append(btn);
  }
 }
 $('adjust').hidden=!selected&&!old.length;
 $('axes').hidden=!selected||incomplete||drawing;
 $('redraw').hidden=!selected;
 $('redraw').setAttribute('aria-pressed',String(drawing));
 $('redraw').textContent=drawing?'إلغاء الرسم':'إعادة الرسم';
 $('suggestion').hidden=!selected||drawing;
 $('suggestion').disabled=!selected||!editIds(selected).some(i=>JSON.stringify(w.marks[i])!==JSON.stringify(draft[i]));
 $('reset').disabled=!old.length||drawing;
 $('undoCheck').disabled=!a;
}
function updateDraft(){
 $ans()[w.id]={page,queue:w.queue,state:'draft',marks:clone(draft),note:$('note').value,time:Date.now()};
 persist();summary();drawList();paint();
}
function select(t){
 w=t||null;active=fine=-1;drawing=false;old=[];$('card').hidden=!w;$('empty').hidden=!!w;
 $('nextItem').disabled=page===604&&w===available().at(-1);
 drawList();summary();progress.page=page;progress.id=w?.id||null;persist();if(!w)return;
 let [s,v,k]=w.id.split(':').map(Number);
 $('where').textContent='سورة '+index.suras[s]+' · الآية '+ar(v);
 $('ref').textContent='السطر '+ar(w.line)+' · الكلمة '+ar(k);
 $('type').textContent=labels[w.queue];
 $('special').textContent=w.text.includes('ۤ')?'راجع الحركات فقط. لا يلزم تحديد خطّ السجدة.':'';
 $('special').hidden=!$('special').textContent;
 const ans=$ans()[w.id];draft=clone(ans?.marks||w.marks);$('note').value=ans?.note||'';
 $('art').innerHTML=view(w,'<g pointer-events="none"></g>');
 const svg=$('art').firstElementChild;
 let gesture=null;
 function point(e){
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const [x,y,r,b]=w.box,pad=drawing?265:0;
  return [Math.round(Math.max(x-pad,Math.min(r+pad,pt.x))),Math.round(Math.max(y-pad,Math.min(b+pad,pt.y)))];
 }
 function set(e){
  const [x,y]=point(e),{target,ids,origin,from}=gesture;
  if(drawing){
   draft=replaceShape(from,ids,origin,[x,y],w.text);
  }else if(target.missing!==undefined){
   const i=target.missing,p=from[i][0],v=w.text[p];
   const [b,h]=v==='ّ'?[380,315]:'ًٌٍٖٗٞ'.includes(v)?[540,505]:[445,312];
   draft[i]=[p,Math.round(x-b/2),Math.round(y-h/2),b,h];
  }else{
   const moved=translate(from,ids,x-origin[0],y-origin[1],w.box);
   for(const i of ids)draft[i]=moved[i];
  }
  svg.lastElementChild.innerHTML=outlines(Harakat.targets(w,draft));
 }
 svg.onpointerdown=e=>{
  if(active<0||!e.isPrimary)return;
  const from=clone(draft),target=Harakat.targets(w,from)[active];
  const ids=editIds(target),pt=point(e);
  let origin=pt;
  if(!drawing&&target.missing===undefined){
   const boxes=fine===-1?target.boxes:[from[fine]];
   const nearest=boxes.slice().sort((a,b)=>Harakat.distance(a,...pt)-Harakat.distance(b,...pt))[0];
   if(Harakat.distance(nearest,...pt)>75)origin=[nearest[1]+nearest[3]/2,nearest[2]+nearest[4]/2];
  }
  gesture={from,ids,target,origin};svg.setPointerCapture(e.pointerId);set(e);
 };
 svg.onpointermove=e=>{if(gesture&&e.isPrimary)set(e)};
 svg.onpointerup=e=>{
  if(!gesture||!e.isPrimary)return;
  set(e);const {from}=gesture;gesture=null;drawing=false;
  if(JSON.stringify(draft)!==JSON.stringify(from)){old.push(from);updateDraft()}else paint()
 };
 svg.onpointercancel=()=>{if(gesture){draft=gesture.from;gesture=null;paint()}};
 svg.onclick=e=>{
  if(active>=0)return;
  active=Harakat.nearest(Harakat.targets(w,draft),...point(e)).index;fine=-1;
  paint()
 };
 paint();
}
function translate(from,ids,dx,dy,box){
 const [x,y,r,b]=box;
 const cx=ids.map(i=>from[i][1]+from[i][3]/2),cy=ids.map(i=>from[i][2]+from[i][4]/2);
 dx=Math.round(Math.max(x-Math.min(...cx),Math.min(r-Math.max(...cx),dx)));
 dy=Math.round(Math.max(y-Math.min(...cy),Math.min(b-Math.max(...cy),dy)));
 return from.map((m,i)=>ids.includes(i)?[m[0],m[1]+dx,m[2]+dy,m[3],m[4]]:m);
}
function editIds(t){
 if(fine!==-1)return [fine];
 if(t.missing!==undefined)return [t.missing];
 return t.ids;
}
function centered(pos,cx,cy,width,height){
 const b=Math.max(50,Math.round(width)),h=Math.max(50,Math.round(height));
 return [pos,Math.round(cx-b/2),Math.round(cy-h/2),b,h];
}
function replaceShape(from,ids,start,end,text){
 const out=clone(from),[ax,ay]=start,[bx,by]=end;
 const cx=(ax+bx)/2,cy=(ay+by)/2;
 const dx=Math.abs(bx-ax),dy=Math.abs(by-ay);
 const c=text[from[ids[0]][0]],tap=dx<125&&dy<125;
 const width=tap?('ٌٞ'.includes(c)?510:420):Math.max(64,(dx-164)/1.16);
 const height=tap?('ٌٞ'.includes(c)?750:ids.length>1?660:330):Math.max(64,(dy-144)/1.2);
 if(ids.length===1){
  const i=ids[0];out[i]=centered(from[i][0],cx,cy,width,height);
 }else{
  // One continuous selection keeps both original Unicode offsets.
  const [base,vowel]=ids,below='ٍِٖ'.includes(text[from[vowel][0]]);
  const offset=height*.23*(below?-1:1);
  out[base]=centered(from[base][0],cx,cy+offset,width*.65,height*.54);
  out[vowel]=centered(from[vowel][0],cx,cy-offset,width,height*.54);
 }
 return out;
}
function resizeShape(from,ids,axis,factor){
 const out=clone(from);
 const k=axis==='width'?1:2;
 const marks=ids.map(i=>from[i]);
 const mid=(Math.min(...marks.map(m=>m[k]))+Math.max(...marks.map(m=>m[k]+m[k+2])))/2;
 for(const i of ids){
  const m=from[i],size=Math.max(50,Math.min(10000,Math.round(m[k+2]*factor)));
  out[i][k]=Math.round(mid+(m[k]+m[k+2]/2-mid)*factor-size/2);
  out[i][k+2]=size;
 }
 return out;
}
function editShape(transform){
 const t=Harakat.targets(w,draft)[active];
 if(!t||drawing)return;
 const changed=transform(draft,editIds(t));
 if(JSON.stringify(changed)===JSON.stringify(draft))return;
 old.push(clone(draft));draft=changed;updateDraft();
}
$('axes').querySelectorAll('button').forEach(button=>{
 button.onclick=()=>editShape((from,ids)=>resizeShape(from,ids,button.dataset.axis,1.17**Number(button.dataset.dir)));
});
$('redraw').onclick=()=>{if(active>=0){drawing=!drawing;paint()}};
$('suggestion').onclick=()=>editShape((from,ids)=>from.map((m,i)=>ids.includes(i)?clone(w.marks[i]):m));
$('reset').onclick=()=>{if(old.length){draft=old.pop();fine=-1;drawing=false;updateDraft()}};
$('note').oninput=updateDraft;
function nextItem(afterSave){
 const list=available(),i=list.indexOf(w);
 const t=list.slice(i+1).find(t=>!afterSave||!done($ans()[t.id]));
 if(t){select(t);return}
 if(afterSave){
  const left=list.find(t=>!done($ans()[t.id])&&t!==w&&$ans()[t.id]?.state!=='later');
  if(left){select(left);return}
  drawList();paint();
  if(rows.filter(t=>t.queue!=='sample').every(t=>done($ans()[t.id])))toast('اكتملت مراجعة هذه الصفحة');
 }else if(page<604)openPage(page+1);
 else toast('هذه آخر صفحة');
}
function decide(later){
 if(!w||!later&&draft.some(m=>m.length!==5))return;
 const state=later?'later':JSON.stringify(draft)===JSON.stringify(w.marks)?'ok':'fixed';
 $ans()[w.id]={page,queue:w.queue,state,marks:clone(draft),note:$('note').value,time:Date.now()};
 if(persist())toast(later?'حُفظت للمراجعة لاحقًا':'حُفظ القرار');
 old=[];active=fine=-1;drawing=false;summary();nextItem(true)
}
$('accept').onclick=()=>decide(false);$('later').onclick=()=>decide(true);
$('undoCheck').onclick=()=>{if(w&&$ans()[w.id]){delete $ans()[w.id];select(w);toast('عادت الكلمة إلى اقتراح الفحص')}};
$('nextItem').onclick=()=>nextItem(false);
async function openPage(p,resume=null){
 if(!index||!Number.isInteger(p)||p<1||p>604){toast('أدخل رقمًا من ١ إلى ٦٠٤');return}
 const id=++seq;
 try{
  const r=await fetch('check/batch-'+Math.ceil(p/30)+'.json');if(!r.ok)throw Error();
  const data=(await r.json())[p];if(seq!==id)return;
  page=p;rows=data;$('pageInput').value=ar(p);$('prev').disabled=p===1;$('next').disabled=p===604;
  if(resume&&rows.find(t=>t.id===resume)?.queue==='sample')$('sample').checked=true;
  const list=available();select(list.find(t=>t.id===resume)||list.find(t=>!done($ans()[t.id]))||list[0]);
 
 }catch{toast('تعذّر فتح الصفحة، أعد المحاولة')}
}
$('sample').onchange=()=>select(available().find(t=>t.id===w?.id)||available()[0]);
$('jump').onsubmit=e=>{e.preventDefault();$('pageInput').blur();openPage(Number(digits($('pageInput').value)))};
$('pageInput').onfocus=e=>e.target.select();
$('prev').onclick=()=>openPage(page-1);$('next').onclick=()=>openPage(page+1);
$('nextOpen').onclick=()=>{
 const tally={};for(const a of Object.values($ans()))if(a.queue!=='sample'&&done(a))tally[a.page]=(tally[a.page]||0)+1;
 const found=index.pages.find(([p,n,k,f,r])=>(tally[p]||0)<f+r);
 if(found)openPage(found[0]);else toast('اكتملت قائمة المراجعة')
};
$('info').onclick=()=>$('helpDialog').showModal();
$('files').onclick=()=>{
 $('backupSummary').textContent='عدد القرارات والمسودّات على هذا الجهاز: '+ar(Object.keys($ans()).length);
 $('fileResult').textContent='';$('fileDialog').showModal()
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(progress)],{type:'application/json'}));
 a.download='Harakat-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
};
$('import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>8e6)throw Error();
  const data=JSON.parse(await file.text());if(data.version!==version||!Number.isInteger(data.page)||data.page<1||data.page>604)throw Error();
  let n=0,keep=0,merged={...$ans()};
  for(const [id,a] of Object.entries(data.answers)){
   if(!Object.hasOwn(index.keys,id)||!Object.hasOwn(statusName,a.state)||typeof a.note!=='string'||a.note.length>300)throw Error();
   const [p,g,positions]=index.keys[id];
   if(p!==a.page||a.queue!==g||!Array.isArray(a.marks)||a.marks.length!==positions.length||!a.marks.every((m,i)=>Array.isArray(m)&&m[0]===positions[i]&&((m.length===1&&!done(a))||(m.length===5&&m.every(v=>Number.isFinite(v)&&Math.abs(v)<30000)&&m[3]>0&&m[4]>0))))throw Error();
   if(merged[id]){keep++;continue}
   merged[id]=a;n++
  }
  progress.answers=merged;await openPage(data.page,data.id);$('fileResult').textContent='أضيف '+ar(n)+'، واحتُفظ بـ '+ar(keep)+' من هذا الجهاز.';
 }catch{$('fileResult').textContent='تعذّر قراءة هذا الملف. اختر ملف المراجعة المصدّر من هنا.'}
 e.target.value='';
};
(async()=>{
 try{
  index=await (await fetch('check/index.json')).json();
  try{const s=JSON.parse(localStorage.getItem(storageKey));if(s?.version===version)progress=s}catch{}
  await openPage(progress.page,progress.id)
 }catch{$('error').textContent='تعذّر تحميل قائمة المراجعة. حدّث الصفحة للمحاولة مجدّدًا.'}
})();
