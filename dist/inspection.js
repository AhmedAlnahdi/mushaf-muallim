'use strict';
function updateCircleCount(){
 const n=Object.keys(circleEdits).length;
 $('exportCircles').textContent='تصدير التعديلات ('+ar(n)+')';
 $('exportCircles').disabled=!n;
}
function exportCircleEdits(){
 const data=JSON.stringify({version:'QPC1-teaching-circles-1',edits:circleEdits});
 dialog('تصدير تعديلات الدوائر','<p class="helptext">عدد الكلمات المعدّلة '+ar(Object.keys(circleEdits).length)+'. يتضمن الملف تعديلات الدوائر فقط. أرسله في المحادثة بعد تحميله.</p><button class="primary" id="downloadEdits">تحميل ملف JSON</button><button class="rowlink" id="copyEdits">نسخ التعديلات</button><textarea id="editsText" aria-label="نص التعديلات" readonly hidden></textarea><p class="helptext" id="copyResult" role="status"></p>');
 $('downloadEdits').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download='Circles-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  $('copyResult').textContent='إذا لم يبدأ التحميل، استخدم نسخ التعديلات.';
 };
 $('copyEdits').onclick=async()=>{
  const box=$('editsText');box.value=data;box.hidden=false;box.focus();box.select();
  try{await navigator.clipboard.writeText(data);$('copyResult').textContent='نُسخت التعديلات. الصقها في المحادثة.'}
  catch{$('copyResult').textContent='حدّد النص وانسخه ثم الصقه في المحادثة.'}
 };
}
document.getElementById('exportCircles').onclick=exportCircleEdits;

function inspectWord(w){
 if(!circleBases.has(w))circleBases.set(w,geometry(w));
 const base=circleBases.get(w),undo=[];
 let spot=null,fine=null,drawing=false,gesture=null,turnStart=null;
 const targets=()=>Harakat.targets(w);
 const active=()=>targets().find(t=>t.p===spot);
 const ids=t=>fine===null?t.ids:[fine];
 const keys=t=>t.boxes.length===1?[t.p]:ids(t).map(i=>w.marks[i][0]);
 const chips=targets().map(t=>'<button data-spot="'+t.p+'">'+safe(markName(w,t.p))+'</button>').join('');
 dialog('فحص الكلمة وضبط الدوائر',`
  <div class="wordView pick" id="inspection"></div>
  <div class="ref">ص ${ar(current)} · ${ref(w)}</div>
  <div id="circleTip" class="helptext"></div>
  <div class="chips circleChips"><button data-spot="all">الكل</button>${chips}</div>
  <div id="circleControls" hidden>
   <div id="circleParts" class="circleRow"></div>
   <div class="circleRow">
    <button data-size="width" data-step="-1">عرض −</button><button data-size="width" data-step="1">عرض +</button>
    <button data-size="height" data-step="-1">ارتفاع −</button><button data-size="height" data-step="1">ارتفاع +</button>
   </div>
   <div class="circleRow" dir="ltr">
    <button id="lessAngle" aria-label="تدوير لليسار">↶</button>
    <input type="range" id="circleAngle" aria-label="تدوير الدائرة" min="-90" max="90" step="1">
    <button id="moreAngle" aria-label="تدوير لليمين">↷</button>
    <button id="zeroAngle" aria-label="تصفير الزاوية"></button>
   </div>
   <div class="circleRow"><button id="drawCircle">إعادة الرسم</button><button id="originalCircle">استعادة الأصل</button></div>
  </div>
  <div class="circleRow"><button id="undoCircle">تراجع</button><button id="doneCircle" class="primary">تم</button></div>
  <div id="circleStatus" role="status" class="helptext"></div>
  <button id="copyLocation" class="rowlink">نسخ موضع الكلمة</button>`);
 const artBox=$('inspection');
 function paint(){
  const t=active();
  if(!t)artBox.innerHTML=sample(w,false,false,previewEvents(w,pin));
  else{
   artBox.innerHTML=sample(w,false,false,[]);
   const boxes=fine===null?t.boxes:[w.marks[fine]];
   artBox.firstElementChild.insertAdjacentHTML('beforeend','<g stroke="#bf3025" stroke-width="62" fill="#b4382910">'+boxes.map(m=>ring(w,m,false,t.boxes.length===1?t.p:m[0])).join('')+'</g>');
  }
  artBox.classList.toggle('drawing',drawing);
 }
 function status(){
  $('circleStatus').textContent=!circleStorageOK?'تعذّر الحفظ في المتصفح. صدّر التعديلات قبل المغادرة.':circleEdits[w.id]?'حُفظ التعديل على هذا الجهاز.':'التعديلات تُحفظ تلقائيًا على هذا الجهاز.';
 }
 function show(){
  const t=active();
  for(const b of content.querySelectorAll('[data-spot]'))b.classList.toggle('chosen',b.dataset.spot===String(spot??'all'));
  $('circleControls').hidden=!t;
  $('undoCircle').disabled=!undo.length;
  $('circleTip').textContent=!w.marks.length?'لا توجد حركات مرسومة هنا.':!t?'المس دائرة أو اختر الحركة لضبطها.':drawing?'اسحب من زاوية إلى الزاوية المقابلة حول الحركة.':'اسحب الدائرة لنقلها، أو المس موضعها الجديد.';
  if(t){
   const parts=$('circleParts');
   parts.hidden=!t.paired;parts.replaceChildren();
   if(t.paired)for(const i of [null,...t.ids]){
    const b=document.createElement('button');
    b.textContent=i===null?'معًا':partName(w,w.marks[i][0]);
    b.classList.toggle('chosen',fine===i);
    b.onclick=()=>{fine=i;drawing=false;show()};
    parts.append(b);
   }
   $('drawCircle').textContent=drawing?'إلغاء الرسم':'إعادة الرسم';
   $('drawCircle').classList.toggle('chosen',drawing);
   setAngle(w.angles?.[keys(t)[0]]||0);
  }
  paint();status();
 }
 function commit(previous){
  if(JSON.stringify(previous)!==JSON.stringify(geometry(w))){
   undo.push(previous);
   if(undo.length>60)undo.shift();
  }
  if(JSON.stringify(base)===JSON.stringify(geometry(w)))delete circleEdits[w.id];
  else circleEdits[w.id]={page:current,text:w.text,...geometry(w)};
  if(circleStorageOK)try{localStorage.setItem(circleStorage,JSON.stringify(circleEdits))}catch{circleStorageOK=false}
  shown=true;refresh();show();
 }
 function change(fn){
  const before=geometry(w);
  fn(active());drawing=false;commit(before);
 }
 function setAngle(n){
  $('circleAngle').value=n;$('zeroAngle').textContent=n+'°';
 }
 function rotate(n){
  n=Math.max(-90,Math.min(90,n));
  w.angles={...w.angles};
  for(const k of keys(active())){
   if(n)w.angles[k]=n;else delete w.angles[k];
  }
  setAngle(n);paint();
 }
 $('circleAngle').oninput=e=>{turnStart??=geometry(w);rotate(+e.target.value)};
 $('circleAngle').onchange=()=>{if(turnStart){commit(turnStart);turnStart=null}};
 $('lessAngle').onclick=()=>change(()=>rotate(+$('circleAngle').value-5));
 $('moreAngle').onclick=()=>change(()=>rotate(+$('circleAngle').value+5));
 $('zeroAngle').onclick=()=>change(()=>rotate(0));
 for(const b of content.querySelectorAll('[data-size]'))b.onclick=()=>change(t=>{
  w.marks=resizeShape(w.marks,ids(t),b.dataset.size,1.17**Number(b.dataset.step));
 });
 $('drawCircle').onclick=()=>{drawing=!drawing;show()};
 $('originalCircle').onclick=()=>change(t=>{
  w.angles={...w.angles};
  for(const k of keys(t)){
   if(base.angles[k])w.angles[k]=base.angles[k];else delete w.angles[k];
  }
  for(const i of ids(t))w.marks[i]=base.marks[i].slice();
 });
 $('undoCircle').onclick=()=>{
  if(!undo.length)return;
  Object.assign(w,undo.pop());drawing=false;fine=null;commit(geometry(w));
 };
 for(const b of content.querySelectorAll('[data-spot]'))b.onclick=()=>{
  spot=b.dataset.spot==='all'?null:+b.dataset.spot;fine=null;drawing=false;show();
 };
 function point(e){
  const svg=artBox.firstElementChild;
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const {x,y,width,height}=svg.viewBox.baseVal;
  return [Math.max(x,Math.min(x+width,pt.x)),Math.max(y,Math.min(y+height,pt.y))];
 }
 artBox.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!w.marks.length)return;
  const start=point(e),list=targets();
  let selected=active();
  const first=!selected;
  if(first){
   const hit=Harakat.nearest(list,...start,w.angles);
   if(hit.dist*artBox.firstElementChild.getScreenCTM().a>25)return;
   selected=list[hit.index];spot=selected.p;fine=null;
  }
  artBox.setPointerCapture(e.pointerId);
  gesture={id:e.pointerId,start,previous:geometry(w),indices:ids(selected),first};
  // Keep the dialog height fixed until release so selecting a ring cannot move it.
  paint();
 };
 function move(e,finish){
  if(!gesture||gesture.id!==e.pointerId)return;
  const {start,previous,indices,first}=gesture,end=point(e);
  const [x,y,b,h]=w.box;
  let dx=end[0]-start[0],dy=end[1]-start[1];
  const tap=Math.hypot(dx,dy)*artBox.firstElementChild.getScreenCTM().a<4;
  if(drawing)w.marks=replaceShape(previous.marks,indices,start,end,w.text);
  else{
   if(tap){
    if(first||!finish){w.marks=previous.marks;paint();return}
    const m=indices.map(i=>previous.marks[i]);
    dx=end[0]-(Math.min(...m.map(v=>v[1]))+Math.max(...m.map(v=>v[1]+v[3])))/2;
    dy=end[1]-(Math.min(...m.map(v=>v[2]))+Math.max(...m.map(v=>v[2]+v[4])))/2;
   }
   w.marks=translate(previous.marks,indices,dx,dy,[x-150,y-150,x+b+150,y+h+150]);
  }
  paint();
 }
 artBox.onpointermove=e=>move(e,false);
 artBox.onpointerup=e=>{
  if(gesture?.id!==e.pointerId)return;
  move(e,true);
  const previous=gesture.previous;gesture=null;drawing=false;
  if(JSON.stringify(previous)===JSON.stringify(geometry(w)))show();else commit(previous);
 };
 artBox.onpointercancel=artBox.onlostpointercapture=e=>{
  if(gesture?.id!==e.pointerId)return;
  Object.assign(w,gesture.previous);gesture=null;show();
 };
 $('doneCircle').onclick=()=>D.close();
 $('copyLocation').onclick=async()=>{
  const report='ص '+ar(current)+' · '+ref(w)+' · '+w.text+' ('+w.id+')'+(spot===null?'':' · '+markName(w,spot));
  try{await navigator.clipboard.writeText(report);$('copyLocation').textContent='نُسخ الموضع'}catch{
   const field=document.createElement('textarea');field.readOnly=true;field.value=report;$('copyLocation').replaceWith(field);field.select()
  }
 };
 show();
}
