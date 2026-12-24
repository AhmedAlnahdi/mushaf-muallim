'use strict';
const $=id=>document.getElementById(id), ar=n=>n.toLocaleString('ar-EG');
const lines={
  down:'M6 9l6 6 6-6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  x:'M6 6l12 12M6 18L18 6',check:'M4 12l5 5L20 6',
  user:'M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-2 1-2 1-2 3M12 17h.01',
  pointer:'M9 11V5a2 2 0 0 1 4 0v6l3-1 5 3-1 6-2 3H9l-6-8a2 2 0 0 1 3-2l3 3ZM5 8a6 6 0 0 1 12-3',
  undo:'M21 4v7h-7M21 11A9 9 0 0 0 4 16l2 3',redo:'M3 4v7h7M3 11a9 9 0 0 1 17 5l-2 3',
  eye:'M2 12Q12-4 22 12Q12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  closed:'M3 3l18 18M10 5Q17 3 22 12l-3 4M6 7l-4 5q6 9 14 6',
  history:'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v6l4 2',
  more:'M5 12h.2M12 12h.2M19 12h.2',
  word:'M3 17h18',haraka:'M20 12a8 7 0 1 1-16 0 8 7 0 0 1 16 0M9 13l6-3',
  skip:'M22 12H3l6-6M3 12l6 6',add:'M7 4l10 10M7 14L17 4M5 19h14',
  taj:'M2 14q2.5-6 5 0t5 0 5 0 5 0',note:'M5 14L16 3l5 5-11 11-7 2ZM13 6l5 5M14 21h7',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14'
};
function ico(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?3:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+lines[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=ico(i.dataset.icon));
const tools=['كلمة','حركة','نسيان','زيادة','تجويد','ملاحظة'], icons=['word','haraka','skip','add','taj','note'];
// Drawings are recorded from the enlarged word, so they need no toolbar button.
const kinds=[...tools,'رسم'];
const hints=['المس الكلمة لوضع خط تحتها.','المس الكلمة لاختيار الحركة.','المس أول كلمة نسيها الطالب.','المس الكلمة التي جاءت الزيادة قبلها.','المس الكلمة لتسجيل تصحيح التجويد.','المس الكلمة لكتابة ملاحظة للطالب.'];
const names={ا:'الألف',أ:'الهمزة',إ:'الهمزة',آ:'الألف',ء:'الهمزة',ئ:'الهمزة',ؤ:'الهمزة',ٱ:'همزة الوصل',ب:'الباء',ت:'التاء',ة:'التاء المربوطة',ث:'الثاء',ج:'الجيم',ح:'الحاء',خ:'الخاء',د:'الدال',ذ:'الذال',ر:'الراء',ز:'الزاي',س:'السين',ش:'الشين',ص:'الصاد',ض:'الضاد',ط:'الطاء',ظ:'الظاء',ع:'العين',غ:'الغين',ف:'الفاء',ق:'القاف',ك:'الكاف',ل:'اللام',م:'الميم',ن:'النون',ه:'الهاء',و:'الواو',ي:'الياء',ى:'الألف المقصورة'};
const signs={'۠':'صفر مستطيل','ۭ':'ميم الإقلاب','ۧ':'ياء صغيرة علوية','۪':'علامة الإمالة','۬':'علامة خاصة','ۨ':'نون صغيرة','َ':'فتحة','ُ':'ضمة','ِ':'كسرة','ّ':'شدّة','ۡ':'سكون','ْ':'صفر مستدير','ً':'تنوين فتح','ٗ':'تنوين فتح','ٖ':'تنوين كسر','ٍ':'تنوين كسر','ٞ':'تنوين ضم','ٌ':'تنوين ضم','ٰ':'ألف صغيرة','ٓ':'علامة المدّ','ۢ':'ميم الإقلاب','ۦ':'ياء صغيرة','ۥ':'واو صغيرة'};
const GROUPS=['الغنّة','المدود','المخارج','الصفات','التفخيم والترقيق','الإخفاء','الإدغام','أخرى'];
const D=$('modal'),content=$('content'),book={};
let removed=[],current=1,reader=false,shown=true,pin=-1,student=0,history=[],redo=[],words,selected,key,timer,local=true;
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const studentName=()=>$('kid').options[student].text;
let catalogue,requestId=0,requested=1;
let checking=false,previousPin=-1,previousShown=true;
function previewEvents(w,type){
 const events=Harakat.targets(w).map(t=>({t:1,p:t.p,count:1}));
 for(const t of [0,4,2,3,5])events.push({t,p:0,count:1});
 if(w.last)events.push({t:3,p:1,count:1});
 return type===-1?events:events.filter(e=>e.t===type);
}
function toggleCheck(on){
 if(copies.active||typeof inspectWord!=='function'||on===checking||reader||!words)return;
 if(on){previousPin=pin;previousShown=shown}
 checking=on;
 document.body.classList.toggle('checking',checking);
 $('debug').textContent=checking?'إنهاء الفحص':'فحص الصفحة';
 $('debug').setAttribute('aria-pressed',String(checking));
 $('debugInfo').hidden=!checking;
 $('toolPanel').querySelector('h2').textContent=checking?'تصفية العلامات':'أدوات التصحيح';
 $('wordFirst').innerHTML='<i>'+ico(checking?'eye':'pointer')+'</i>'+(checking?'إظهار كل الملاحظات':'اختر الكلمة أولًا')+'<i>'+ico('check')+'</i>';
 $('wordFirst').setAttribute('aria-label',checking?'إظهار كل الملاحظات':'اختر الكلمة أولًا');
 choose(checking?-1:previousPin);
 if(!checking){shown=previousShown;refresh()}
}
$('debug').onclick=()=>{if(shared.enabled)location.replace('./');else toggleCheck(!checking)};
const chapterOf=w=>Number(w.id.split(':')[0]);
const sura=(p=current)=>[...new Set(book[p].map(chapterOf))].map(n=>catalogue.names[n]).join('، ');
const ref=w=>catalogue.names[chapterOf(w)]+' · الآية '+ar(+w.id.split(':')[1])+' · الكلمة '+ar(+w.id.split(':')[2]);
function markName(w,pos){
 const p=Harakat.canonical(w.text,pos);
 const target=Harakat.targets(w).find(t=>t.p===p);
 return Harakat.label(target,partName(w,p));
}
function partName(w,p){
 if(w.text[p]==='۬')return w.id==='12:11:6'?'علامة الإشمام':'علامة التسهيل';
 if('۪۠ۧۨ'.includes(w.text[p]))return signs[w.text[p]];
 if(w.text[p]==='ٱ')return 'همزة الوصل';
 const s=w.text,idx=[...s.slice(0,p)].map((c,i)=>names[c]?i:-1).filter(i=>i>=0).pop(),base=s[idx];
 if('ٰٓۢۦۥْ'.includes(s[p])){
  const same=w.marks.filter(([i])=>s[i]===s[p]);
  return signs[s[p]]+(same.length>1?' بعد '+names[base]:'');
 }
 const same=[...s].map((c,i)=>names[c]===names[base]?i:-1).filter(i=>i>=0);
 const n=same.indexOf(idx);
 return signs[s[p]]+(names[base]?' '+names[base]:'')+(same.length>1?' ('+ar(n+1)+')':'');
}
function notify(text){
 $('toast').textContent=text;$('toast').classList.add('show');clearTimeout(timer);
 timer=setTimeout(()=>$('toast').classList.remove('show'),2400);
}
function toolButtons(){
 return tools.map((label,i)=>'<button class="tool" data-t="'+i+'"><i>'+ico(icons[i])+'</i>'+label+'</button>').join('');
}
$('tools').innerHTML=toolButtons();
function choose(k){
 pin=k;shown=true;
 $('wordFirst').setAttribute('aria-pressed',pin===-1);
 $('tools').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.t===pin));
 $('guide').textContent=pin===-1?'المس كلمة في المصحف لتحديد الخطأ أو الرسم عليها، أو اختر أداة لتثبيتها.':hints[pin]+' اضغط الأداة مرة أخرى لإلغاء التثبيت.';
 if(checking)$('guide').textContent='اختر نوعًا لعرضه وحده، أو المس كلمة لتكبيرها. لا يُسجّل الفحص أي خطأ.';
 if(words)refresh();
}
$('wordFirst').onclick=()=>{choose(-1);if(!checking)notify('اختر الكلمة ثم نوع الخطأ')};
$('tools').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 choose(pin===+b.dataset.t?-1:+b.dataset.t);if(!checking)notify(pin===-1?'اختر الكلمة ثم نوع الخطأ':hints[pin]);
});
function description(e){
 if(e.t===1)return markName(words.get(e.id),e.p);
 if(e.t===2)return 'نسيان التكملة';
 if(e.t===3)return e.p===1?'زيادة بعد الكلمة':'زيادة قبل الكلمة';
 if(e.t===6)return 'رسم'+(e.topic?' · '+e.topic:'');
 if(e.t===4&&e.topic)return 'تجويد · '+e.topic;
 return ['خطأ في الكلمة','','','','تجويد','ملاحظة'][e.t];
}
const eventPosition=e=>e.t===1?Harakat.canonical(words.get(e.id).text,e.p):e.p;
const groupKey=e=>JSON.stringify([e.id,e.t,eventPosition(e),e.topic||'',e.t===5?(e.note||'').normalize('NFC').trim().replace(/\s+/gu,' '):e.t===6?e.ink:'']);
function aggregate(arr){
 let m=new Map();
 for(let e of arr){let k=groupKey(e);m.set(k,{...e,p:eventPosition(e),count:(m.get(k)?.count||0)+1})}
 return [...m.values()];
}
// Every occurrence keeps its date. The high cap only stops runaway duplicates; keep it equal to the server's.
const noteLimit=50;
const noteLimitMessage='بلغ تكرار هذه الملاحظة على الكلمة نفسها الحدّ الأقصى.';
function noteCount(e){
 const id=groupKey(e);
 return history.filter(item=>groupKey(item)===id).length;
}
function noteFull(e){return noteCount(e)>=noteLimit}
// Keep any legacy surplus available in the cancelled records.
function limitOldNotes(){
 const counts=new Map();
 history=history.filter(e=>{
  const key=groupKey(e),count=counts.get(key)||0;
  if(count>=noteLimit){removed.push(e);return false}
  counts.set(key,count+1);return true;
 });
}
function retract(e){
 if(reader||e.mine===0||!history.includes(e))return;
 removed.push(e);history.splice(history.indexOf(e),1);redo.push(e);
 save(e);notify(local?'أُلغي التسجيل ويمكن استعادته من السجلّ':'تعذّر حفظ التغيير');
}
function restore(e){
 if(reader||e.mine===0||!removed.includes(e))return;
 if(noteFull(e)){notify(noteLimitMessage);return}
 removed.splice(removed.indexOf(e),1);redo=redo.filter(item=>item!==e);
 history.push(e);history.sort((a,b)=>a.time-b.time);shown=true;
 save(e);notify(local?'استُعيد التسجيل':'تعذّر حفظ التغيير');
}
function save(changed){
 const marks={active:history,removed,redo:redo.map(e=>removed.indexOf(e))};
 if(copies.active)local=copies.savePage(current,marks,changed);
 else try{localStorage.setItem(key,JSON.stringify(marks));local=true}catch{local=false}
 refresh();
}
function record(w,t,p=0,topic='',note=''){
 commitDrawing();
 let event={id:w.id,t,p,topic,note,time:Date.now()};
 if(noteFull(event)){D.close();notify(noteLimitMessage);return}
 history.push(event);redo=[];shown=true;
 let n=history.filter(e=>groupKey(e)===groupKey(event)).length;
 D.close();save(event);
 const msg=t===5?'حُفظت الملاحظة':n>1?'تكرّر الخطأ · المرة '+ar(n):'سُجّل الخطأ · '+description(event);
 notify(local?msg:'التخزين غير متاح، العلامات مؤقتة فقط');
}
// Freehand strokes use the word's own coordinates, in tens of units: "colour x,y dx,dy …;…"
const inkColors=['#be3129','#1564ad','#2b2b2b','#7b3fa0'],inkNames=['أحمر','أزرق','أسود','بنفسجي'],inkLimit=3000;
let drawing=null,inkColor=0,thinInk=false;
// What the drawing points at. Optional, and kept in the record's topic.
const drawTopics=['حرف','حركة','شدّة','مدّ','غنّة','وقف','كلمة'];
const ownDrawing=e=>e.t===6&&e.mine!==0;
function simplify(points,tolerance){
 if(points.length<3)return points;
 const a=points[0],b=points.at(-1),length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 let far=0,index=0;
 points.forEach((p,i)=>{
  const d=length?Math.abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/length:Math.hypot(p[0]-a[0],p[1]-a[1]);
  if(d>far){far=d;index=i}
 });
 return far>tolerance?[...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)]:[a,b];
}
function encodeStroke(points,color,tolerance=14){
 for(;;tolerance*=1.6){
  let x=0,y=0;
  const text=color+simplify(points,tolerance).map(p=>{
   const u=Math.round(p[0]/10),v=Math.round(p[1]/10),step=' '+(u-x)+','+(v-y);
   x=u;y=v;return step;
  }).join('');
  if(text.length<=inkLimit)return text;
 }
}
function strokePoints(stroke){
 let x=0,y=0;
 return stroke.split(' ').slice(1).map(step=>{const [u,v]=step.split(',').map(Number);x+=u*10;y+=v*10;return [x,y]});
}
// Colours 4–7 repeat 0–3 with the thin pen.
function strokeArt(ink){
 return String(ink||'').split(';').map(stroke=>{
  const pen=Number(stroke[0]),points=strokePoints(stroke);
  if(points.length<2||!points.flat().every(Number.isFinite))return '';
  let path='M'+points[0];
  for(let i=1;i<points.length-1;i++)path+='Q'+points[i]+' '+(points[i][0]+points[i+1][0])/2+' '+(points[i][1]+points[i+1][1])/2;
  return '<path d="'+path+'L'+points.at(-1)+'" stroke="'+(inkColors[pen%4]||inkColors[0])+'" stroke-width="'+inkWidth(pen)+'"/>';
 }).join('');
}
const inkWidth=pen=>pen>3?45:80;
const strokeGroup=art=>'<g fill="none" stroke-linecap="round" stroke-linejoin="round">'+art+'</g>';
// Close points along the curve as strokeArt draws it.
function traceStroke(stroke){
 const p=strokePoints(stroke),middle=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],out=[p[0]];
 const curve=(a,c,b)=>{
  const n=Math.max(1,Math.ceil((Math.hypot(c[0]-a[0],c[1]-a[1])+Math.hypot(b[0]-c[0],b[1]-c[1]))/25));
  for(let k=1;k<=n;k++){const t=k/n,u=1-t;out.push([0,1].map(z=>u*u*a[z]+2*u*t*c[z]+t*t*b[z]))}
 };
 let from=p[0];
 for(let i=1;i<p.length-1;i++){const to=middle(p[i],p[i+1]);curve(from,p[i],to);from=to}
 curve(from,middle(from,p.at(-1)),p.at(-1));
 return out;
}
// Remove only what lies under the eraser's path from a to b. Returns null when nothing was touched.
function cutStroke(points,a,b,reach,crumb){
 const dx=b[0]-a[0],dy=b[1]-a[1],pieces=[[]];
 let touched=false;
 for(const [x,y] of points){
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
  if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)>reach)pieces.at(-1).push([x,y]);
  else{touched=true;if(pieces.at(-1).length)pieces.push([])}
 }
 const length=l=>l.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-l[i][0],p[1]-l[i][1]),0);
 return touched?pieces.filter(l=>l.length>1&&length(l)>=crumb):null;
}
// Cutting can lengthen a full record, so spread its strokes over as many records as needed.
function inkRecords(strokes){
 const out=[];
 for(const s of strokes){
  if(out.length&&out.at(-1).length+1+s.length<=inkLimit)out[out.length-1]+=';'+s;else out.push(s);
 }
 return out;
}
// One visit to the enlarged word is one record, however many strokes it contains.
const erased=d=>d.saved.filter(item=>(item.strokes.join(';')!==item.e.ink||item.topic!==(item.e.topic||''))&&history.includes(item.e));
const changedDrawing=()=>!!drawing&&(drawing.strokes.length>0||erased(drawing).length>0);
function commitDrawing(){
 const pending=drawing;drawing=null;
 if(!pending||reader||words.get(pending.w.id)!==pending.w)return;
 const edits=erased(pending);
 if(!pending.strokes.length&&!edits.length)return;
 const add=(ink,topic,old)=>{
  const event={id:pending.w.id,t:6,p:0,topic,note:'',ink,time:old?.time||Date.now()};
  // The server copies the original date from the record this one replaces.
  if(old?.uid)event.from=old.uid;
  history.push(event);history.sort((a,b)=>a.time-b.time);save(event);
 };
 redo=[];shown=true;
 // Keep the complete original among the cancelled records.
 for(const {e,strokes,topic} of edits){
  removed.push(e);history.splice(history.indexOf(e),1);save(e);
  for(const ink of inkRecords(strokes))add(ink,topic,e);
 }
 for(const ink of inkRecords(pending.strokes))add(ink,pending.topic);
 notify(local?(pending.strokes.length?'حُفظ الرسم'+(pending.topic?' · '+pending.topic:''):'حُفظ التعديل'):'التخزين غير متاح، العلامات مؤقتة فقط');
}
function drawingPad(w){
 const svg=content.querySelector('.wordView svg'),{x,y,width,height}=svg.viewBox.baseVal;
 const left=x-250,right=x+width+250,bottom=y+height;
 svg.setAttribute('viewBox',[left,y,right-left,height].join(' '));
 svg.insertAdjacentHTML('afterbegin','<rect x="'+left+'" y="'+y+'" width="'+(right-left)+'" height="'+height+'" rx="160" fill="#fffdf5"/>'+
  // Show the printed neighbours at their true distance, so a stroke does not reach them unnoticed.
  '<clipPath id="padEdge"><rect x="'+left+'" y="'+y+'" width="'+(right-left)+'" height="'+height+'"/></clipPath><g clip-path="url(#padEdge)" opacity=".3" aria-hidden="true">'+
  book[current].filter(n=>n!==w&&n.y===w.y&&n.x-w.x<right&&n.x-w.x+n.width>left).map(n=>'<g transform="translate('+(n.x-w.x)+' 0)">'+art(n)+'</g>').join('')+'</g>');
 svg.insertAdjacentHTML('beforeend',strokeGroup('<g></g><path/>'));
 const [done,live]=svg.lastElementChild.children;
 const saved=history.filter(e=>e.id===w.id&&ownDrawing(e)).map(e=>({e,strokes:e.ink.split(';'),topic:e.topic||''}));
 const state=drawing={w,strokes:[],topic:'',saved},steps=[];
 const topics=$('drawTopics');
 // New strokes first. Without any, the choice belongs to the latest saved drawing.
 const labelled=()=>state.strokes.length?state:saved.findLast(item=>item.strokes.length);
 topics.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  const item=labelled();
  item.topic=item.topic===b.textContent?'':b.textContent;state.refresh();
 });
 const pens=content.querySelectorAll('[data-pen]'),undo=$('undoStroke'),thin=$('thinPen'),eraser=$('eraser');
 let erasing=false;
 state.refresh=()=>{
  done.innerHTML=strokeArt([...saved.flatMap(item=>item.strokes),...state.strokes].join(';'));
  undo.disabled=!steps.length;
  const item=labelled();
  // While drawing, the kinds take the place of the tools and the sheet keeps its height, so the word never moves.
  if(state.strokes.length&&!content.style.minHeight)content.style.minHeight=content.getBoundingClientRect().height+'px';
  topics.hidden=!item;
  content.querySelector('.choices').hidden=state.strokes.length>0;
  topics.firstElementChild.textContent=item===state||saved.filter(i=>i.strokes.length).length<2?'ما نوع الخطأ؟ (اختياري)':'نوع الخطأ في آخر رسم محفوظ';
  topics.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===item?.topic));
  eraser.disabled=!erasing&&!state.strokes.length&&!saved.some(item=>item.strokes.length);
 };
 // Undo covers strokes and erasing since the word was opened.
 state.remember=()=>steps.push([state.strokes.slice(),saved.map(item=>item.strokes.slice())]);
 function choosePen(n=inkColor){
  inkColor=n;
  pens.forEach(b=>b.setAttribute('aria-pressed',!erasing&&+b.dataset.pen===n));
  thin.setAttribute('aria-pressed',thinInk);eraser.setAttribute('aria-pressed',erasing);
  state.refresh();
 }
 pens.forEach(b=>b.onclick=()=>{erasing=false;choosePen(+b.dataset.pen)});
 thin.onclick=()=>{thinInk=!thinInk;erasing=false;choosePen()};
 eraser.onclick=()=>{erasing=!erasing;choosePen()};
 undo.onclick=()=>{
  const [strokes,old]=steps.pop();
  state.strokes=strokes;saved.forEach((item,i)=>{item.strokes=old[i]});
  state.refresh();
 };
 $('drawn').onclick=()=>{commitDrawing();D.close()};
 choosePen();
 let points=null,pointer,wiped=false;
 const traces=new Map();
 const point=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return [Math.min(right,Math.max(left,p.x)),Math.min(bottom,Math.max(y,p.y))];
 };
 function erase(to){
  const scale=svg.getScreenCTM().a,from=points[0];points=[to];
  live.setAttribute('stroke','#8b938c');live.setAttribute('stroke-width',1.5/scale);
  const r=12/scale;
  live.setAttribute('d','M'+(to[0]-r)+' '+to[1]+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+-2*r+' 0');
  let changed=false;
  const wipe=list=>list.flatMap(s=>{
   // Cut the traced curve, not its shortened copy, so the rest never drifts during one wipe.
   if(!traces.has(s))traces.set(s,traceStroke(s));
   const pieces=cutStroke(traces.get(s),from,to,r+inkWidth(+s[0])/2,8/scale);
   if(!pieces)return [s];
   changed=true;
   return pieces.map(l=>{const text=encodeStroke(l,s[0],6);traces.set(text,l);return text});
  });
  const strokes=wipe(state.strokes),old=saved.map(item=>wipe(item.strokes));
  if(!changed)return;
  if(!wiped){state.remember();wiped=true}
  state.strokes=strokes;saved.forEach((item,i)=>{item.strokes=old[i]});
  state.refresh();
 }
 svg.addEventListener('pointerdown',e=>{
  if(points||e.button!==0)return;
  e.preventDefault();pointer=e.pointerId;
  try{svg.setPointerCapture(pointer)}catch{}
  points=[point(e)];
  if(erasing){wiped=false;traces.clear();erase(points[0])}
 });
 svg.addEventListener('pointermove',e=>{
  if(!points||e.pointerId!==pointer)return;
  const moves=e.getCoalescedEvents?.()||[];
  for(const step of moves.length?moves:[e]){
   if(erasing)erase(point(step));else points.push(point(step));
  }
  if(erasing)return;
  live.setAttribute('stroke',inkColors[inkColor]);live.setAttribute('stroke-width',inkWidth(thinInk?4:0));
  live.setAttribute('d','M'+points.join('L'));
 });
 function finish(e){
  if(!points||e.pointerId!==pointer)return;
  const stroke=points;points=null;live.removeAttribute('d');
  if(e.type==='pointercancel'||drawing!==state||erasing)return;
  const size=k=>Math.max(...stroke.map(p=>p[k]))-Math.min(...stroke.map(p=>p[k]));
  // Ignore a resting finger or a plain tap.
  if(Math.max(size(0),size(1))*svg.getScreenCTM().a<6)return;
  const text=encodeStroke(stroke,inkColor+(thinInk?4:0));
  if([...state.strokes,text].join(';').length>inkLimit){
   // A full record is saved and drawing continues in a new one.
   const topic=state.topic;
   commitDrawing();menu(w);drawing.topic=topic;
  }
  drawing.remember();drawing.strokes.push(text);drawing.refresh();
 }
 svg.addEventListener('pointerup',finish);svg.addEventListener('pointercancel',finish);
 // Safari needs this to keep the sheet still while a finger draws.
 for(const type of ['touchstart','touchmove'])svg.addEventListener(type,e=>e.preventDefault(),{passive:false});
}
// The phone may close a background tab, so keep unfinished drawings first.
function keepDrawing(){
 const w=changedDrawing()&&drawing.w;
 if(!w)return;
 commitDrawing();if(D.open)menu(w);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)keepDrawing()});
window.addEventListener('pagehide',keepDrawing);
// Preserve the slant of the long vowels, so a circle does not enclose a neighbouring dot.
function ring(w,m,selecting=false,key=m[0]){
 const [p,x,y,b,h]=m, cx=x+b/2,cy=y+h/2;
 const slant='َِ'.includes(w.text[p])&&b>820&&(!w.slant||w.slant.includes(p));
 const deg=(slant?-Math.atan2(h-105,b)*180/Math.PI:0)+(w.angles?.[key]||0);
 const rx=slant?Math.hypot(b,h)/2+80:b*.58+82;
 const ry=slant?168:h*.6+72;
 return '<ellipse transform="rotate('+deg+' '+cx+' '+cy+')" cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"'+(selecting?' fill="#169c7540" stroke="#15785e" stroke-width="27"':'')+'/>';
}
function nearestMark(w,pt,scale){
 const targets=Harakat.targets(w),hit=Harakat.nearest(targets,pt.x,pt.y,w.angles);
 return hit.dist*scale<22?targets[hit.index].p:null;
}
function renderInk(w,events,onlyVowels=false){
 const [x,y,width,height]=w.box,r=x+width,left=x+85,right=r-85;
 let out='';
 const targets=Harakat.targets(w);
 const low=events.some(v=>v.t===1&&targets.some(t=>t.p===v.p&&t.boxes.some(m=>m[2]+m[4]>y+height-100)));
 for(let e of events){
  if(onlyVowels&&e.t!==1)continue;
  if(e.t===6){out+=strokeGroup(strokeArt(e.ink));continue}
  let sw=e.count>1?205:108,color=e.t===4?'#1564ad':e.t===5?'#14715c':'#be3129';
  let floor=Math.max(690,Math.min(1230,y+height+(low?358:223)));
  if(e.t===4&&events.some(v=>v.t===0))floor+=224;
  let path='';
  if(e.t===0)path='<path d="M'+left+' '+floor+'H'+right+'"/>';
  if(e.t===1){
   const target=targets.find(t=>t.p===e.p);if(!target)continue;
   sw=e.count>1?127:76;
   path=target.boxes.map(box=>ring(w,box,false,target.boxes.length===1?target.p:box[0])).join('');
  }
  if(e.t===2||e.t===3){
   const after=e.t===3&&e.p===1;
   let cx=after?x+290:r-300,cy=Math.min(1110,Math.max(850,y+height+330));
   if(e.t===3&&events.some(v=>v.t===2)&&!after)cx-=680;
   if(e.t===2)path='<path d="M490 0H-490l235 -191M-490 0l235 191"/>';
   else path='<path d="M-170 -250l340 340M170 -250l-340 340M-231 256h462"/>';
   path='<g transform="translate('+cx+' '+cy+')" stroke="#fffdf5" stroke-width="'+(sw+122)+'">'+path+'</g><g transform="translate('+cx+' '+cy+')">'+path+'</g>';
  }
  if(e.t===4){
   const n=Math.max(2,Math.round((right-left)/530)),d=(right-left)/n;
   let commands='M'+left+' '+floor;
   for(let a=0;a<n;a++)commands+='q'+d/4+' -142 '+d/2+' 0t'+d/2+' 0';
   path='<path d="'+commands+'"/>';
  }
  if(e.t===5)path='<circle cx="'+(x+85)+'" cy="-1660" r="167" fill="'+color+'" stroke="#fffdf5" stroke-width="56"/>';
  out+='<g stroke="'+color+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+sw+'" fill="none">'+path+'</g>';
 }
 return out;
}
function art(w){return '<g transform="scale(1 -1)">'+w.path+'</g>'}
function sample(w,pick=false,mini=false,preview=null){
 let [x,y,b,h]=w.box;
 const px=Math.min(0,x)-245,py=Math.min(-2150,y-155),bw=Math.max(w.width,x+b)-px+245,bh=Math.max(1380,y+h+180)-py;
 let events=preview??(shown?aggregate(history.filter(e=>e.id===w.id)):[]);
 return '<svg aria-label="'+safe(w.text)+'" viewBox="'+[px,py,bw,bh].join(' ')+'" xmlns="http://www.w3.org/2000/svg" fill="#1a2520">'+art(w)+(mini?'':renderInk(w,events,pick))+(pick?'<g id="targets">'+Harakat.targets(w).flatMap(t=>t.boxes.map(m=>ring(w,m,true,t.boxes.length===1?t.p:m[0]))).join('')+'</g>':'')+'</svg>';
}
function headings(p){
 return (catalogue.headers[p]||[]).map(([line,s])=>{
  const y=2650+(line-1)*3450;
  if(!s){
   const first=book[1].slice(0,4);
   const center=(first[0].total+first[3].x)/2;
   return '<g aria-label="بسم الله الرحمن الرحيم" transform="translate(15550 '+(y+120)+') scale(1.38)">'+first.map(w=>'<g transform="translate('+(w.x-center)+' 0)">'+art(w)+'</g>').join('')+'</g>';
  }
  return '<g transform="translate(15550 '+(y-540)+') scale('+(p<=2 ? .69:1)+')"><rect x="-14600" y="-1370" width="29200" height="2740" rx="500" fill="#f3edd8" stroke="#aa8a4c" stroke-width="75"/><path d="M-14000 0h6900m14200 0h6900" stroke="#b49a64" stroke-width="66"/><path fill="#977531" d="M-7400 0l400 -400 400 400 -400 400Z M6600 0l400 -400 400 400 -400 400Z"/><text text-anchor="middle" y="520" font-size="1610" font-family="arabic" font-weight="700" fill="#184e40">سورة '+catalogue.names[s]+'</text></g>';
 }).join('');
}
function buildLeaf(p){
 let html='<svg viewBox="0 0 31100 52600" xmlns="http://www.w3.org/2000/svg" fill="#171e1b" role="group" aria-label="سورة '+sura(p)+'">',targets='',ink='';
 const opening=p<=2,scale=opening?1.43:1;
 const fit=opening?'translate(15550 26300) scale('+scale+') translate(-15550 -13900)':'';
 html+='<g transform="'+fit+'">'+headings(p);
 for(const w of book[p]){
  const x=w.x+(31100-w.total)/2;
  const rowScale=Math.min(1,(opening?20900:30000)/w.total);
  const rowTransform='translate(15550 0) scale('+rowScale+' 1) translate(-15550 0) ';
  html+='<g transform="'+rowTransform+'translate('+x+' '+w.y+')">'+art(w)+'</g>';
  if(w.end)continue;
  const transform=rowTransform+'translate('+x+' '+w.y+')';
  ink+='<g id="ink'+w.id+'" transform="'+transform+'"></g>';

  targets+='<rect transform="'+rowTransform+'" class="hit" role="button" tabindex="0" aria-label="'+safe(w.text)+'، '+ref(w)+'" data-key="'+w.id+'" x="'+x+'" y="'+(w.y-2180)+'" width="'+w.width+'" height="3448" rx="160"/>';
 }
 const template=document.createElement('template');
 template.innerHTML=html+'<g pointer-events="none">'+ink+'</g>'+targets+'</g></svg>';

 return template.content.firstElementChild;
}
// Prepare adjacent pages offscreen. Only the active page owns student notes.
const readyLeaves=new Map();
function prepareLeaf(p,token){
 const prepare=()=>{
  if(token!==requestId||!book[p]||readyLeaves.has(p)||Math.abs(p-current)!==1)return;
  readyLeaves.set(p,buildLeaf(p));
 };
 if('requestIdleCallback' in window)requestIdleCallback(prepare,{timeout:250});
 else setTimeout(prepare,0);
}
function pageArt(){
 const leaf=readyLeaves.get(current)||buildLeaf(current);
 readyLeaves.delete(current);
 for(const n of readyLeaves.keys())if(Math.abs(current-n)>1)readyLeaves.delete(n);
 leaf.style.transform='';
 $('page').replaceChildren(leaf);
 $('page').querySelectorAll('.hit').forEach(node=>{
  const click=()=>{const w=words.get(node.dataset.key);selected=w;
   if(checking){inspectWord(w);return}
   if(reader){showHistory(w);return}
   if(!shown){shown=true;refresh()}
   if(pin===-1)menu(w);else act(w,pin);
  };
  node.onclick=click;
  node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}};
 });
}
function load(p){
 current=p;student=$('kid').selectedIndex;shown=true;selected=null;
 $('avatar').textContent=studentName()[0];
 showDestination(p);
 const activeChapter=chapterOf(book[p][0]);
 setDestination('chapter',activeChapter);
 const part=catalogue.parts.findLastIndex(first=>first<=p);
 setDestination('part',part);
 try{localStorage.setItem(copies.bookmark,String(p))}catch{}
 $('sura').textContent='سورة '+sura();$('pageNo').textContent=ar(p);
 $('juz').textContent='الجزء '+ar(part);
 words=new Map(book[p].filter(t=>!t.end).map(t=>[t.id,t]));
 key=copies.active?copies.pageKey(p):'mushaf.qpc1.demo.'+p+'.'+student;
 history=[];redo=[];removed=[];
 try{let old=copies.active?copies.readPage(p):shared.enabled?[]:JSON.parse(localStorage.getItem(key)||'[]');history=(Array.isArray(old)?old:old.active).filter(e=>words.has(e.id));
 removed=(old.removed||[]).filter(e=>words.has(e.id));redo=(old.redo||[]).map(i=>removed[i]).filter(Boolean);local=true}catch{local=false}
 if(copies.active)$('analyze').disabled=$('markedPages').disabled=false;
 limitOldNotes();pageArt();
 if(shared.enabled&&!copies.active&&!checking)toggleCheck(true);else refresh();
}
function refresh(){
 let errors=aggregate(history);
 for(const [id,w] of words){
  const events=shown?(checking?previewEvents(w,pin):errors.filter(e=>e.id===id)):[];
  const ink=$('ink'+id);
  if(events.length)ink.innerHTML=renderInk(w,events);
  else if(ink.firstChild)ink.replaceChildren();
 }
 $('weak').hidden=true;
 $('debug').hidden=reader;
 $('exportCircles').hidden=!checking;
 if(checking)updateCircleCount();
 $('recent').hidden=$('mobileLog').hidden=checking;
 if(checking)$('similar').href=(shared.enabled?'/api/similar':'similar.html')+'?page='+current;
 if(checking)$('debugText').textContent=(pin===-1?'كل الملاحظات':tools[pin])+' · المس كلمة لضبط دوائرها · دون تسجيل أخطاء';
 $('total').textContent=ar(history.length);$('counter').textContent=history.length?ar(history.length):'';
 $('undo').disabled=!history.some(e=>e.mine!==0);$('redo').disabled=!redo.length||noteFull(redo.at(-1));
 $('undo').hidden=$('redo').hidden=checking||reader;$('toolPanel').hidden=reader;document.body.classList.toggle('reading',reader);
 $('inspect').hidden=reader;
 $('role').lastElementChild.textContent=reader?'عودة للمعلّم':'عرض الطالب';
 const label=shown?'إخفاء العلامات':'إظهار العلامات';
 $('toggle').title=label;$('toggle').setAttribute('aria-label',label);$('toggle').innerHTML='<i>'+ico(shown?'eye':'closed')+'</i>';
 if(!shared.enabled||!copies.active)$('saved').textContent=local?'الحفظ على هذا الجهاز':'التخزين غير متاح';
 $('bottomhint').textContent=checking?'اختر أداة لعرض علاماتها فقط':!local?'تعذّر الحفظ على هذا الجهاز':!shown?'العلامات مخفية':reader?'المس الكلمة لقراءة ملاحظات المعلّم':history.length?'اضغط مطوّلًا على كلمة معلَّمة لحذف تسجيل.':pin===-1?'المس أي كلمة لتسجيل خطأ أو ملاحظة':hints[pin];
 $('latest').innerHTML='';
 if(!history.length)$('latest').innerHTML='<div class="empty"><i>'+ico('book')+'</i>لا توجد علامات على هذا الوجه بعد</div>';
 else for(const e of history.slice(-2).reverse())$('latest').append(recordRow(e,true));
}
$('undo').onclick=()=>{retract(history.findLast(e=>e.mine!==0))};
$('redo').onclick=()=>{restore(redo.at(-1))};
$('role').onclick=()=>{if(checking)toggleCheck(false);reader=!reader;shown=true;refresh()};
$('toggle').onclick=()=>{shown=!shown;refresh();notify(shown?'العلامات ظاهرة':'العلامات مخفية')};
function dialog(title,html,back=null){
 commitDrawing();
 $('dialogTitle').textContent=title;$('back').disabled=!back;$('back').onclick=back;
 content.innerHTML=html;content.style.minHeight='';
 if(!D.open)D.showModal();
 D.scrollTop=0;
 if(selected)document.querySelector('[data-key="'+selected.id+'"]')?.classList.add('selected');
}
$('close').onclick=()=>D.close();
D.onclick=e=>{if(e.target!==D)return;const r=D.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)D.close()};
D.onclose=()=>{commitDrawing();selected=null;document.querySelector('.selected')?.classList.remove('selected')};
function card(w,pick=false,preview=null){
 return '<div class="wordView '+(pick?'pick':'')+'">'+sample(w,pick,false,preview)+'</div><div class="ref">'+ref(w)+'</div>';
}
function menu(w){
 commitDrawing();
 selected=w;
 const items=history.filter(e=>e.id===w.id);
 const all=[...words.values()], index=all.indexOf(w);
 dialog('تحديد الخطأ',card(w,false,aggregate(items.filter(e=>!ownDrawing(e))))+'<div class="pens" role="group" aria-label="الرسم على الكلمة">'+inkColors.map((c,i)=>'<button data-pen="'+i+'" aria-label="قلم '+inkNames[i]+'" style="--pen:'+c+'"></button>').join('')+'<button id="thinPen">رفيع</button></div><div class="pens"><button id="undoStroke">تراجع</button><button id="eraser">ممحاة</button><button id="drawn">تم</button></div><div id="drawTopics" role="group" aria-label="نوع الخطأ في الرسم" hidden><small></small>'+drawTopics.map(t=>'<button>'+t+'</button>').join('')+'</div><div class="choices">'+toolButtons()+'</div>'+(w.last?'<button class="rowlink after" id="extra">زيادة بعد آخر كلمة في الآية</button>':'')+(items.length?'<button id="details" class="rowlink">سجلّ الكلمة · '+ar(items.length)+'</button>':''));
 const view=content.querySelector('.wordView'),box=content.querySelector('.ref');
 view.classList.add('draw');box.classList.add('wordNav');
 for(const step of [-1,1]){
  const neighbour=all[index+step];
  if(!neighbour)continue;
  const b=document.createElement('button'); b.className='adjacent '+(step>0?'next':'prev');
  b.setAttribute('aria-label',step>0?'الكلمة التالية':'الكلمة السابقة');b.innerHTML='<i>'+ico(step>0?'left':'right')+'</i>';
  b.onclick=()=>{document.querySelector('.hit.selected')?.classList.remove('selected');menu(neighbour)};
  box.append(b);
 }
 content.querySelectorAll('.tool').forEach(b=>b.onclick=()=>act(w,+b.dataset.t));
 drawingPad(w);
 if(w.last&&pin===-1)content.querySelector('[data-t="3"]').lastChild.textContent='زيادة قبلها';
 if($('details'))$('details').onclick=()=>showHistory(w);
 if($('extra'))$('extra').onclick=()=>record(w,3,1);
}
function act(w,t){
 if(t===1)return vowel(w);
 if(t===4||t===5)return note(w,t);
 if(t===3&&w.last&&pin!==-1){
  dialog('موضع الزيادة',card(w)+'<button class="rowlink" id="before">قبل الكلمة</button><button class="rowlink after" id="after">بعد الكلمة في نهاية الآية</button>',()=>menu(w));
  $('before').onclick=()=>record(w,3);$('after').onclick=()=>record(w,3,1);return;
 }
 record(w,t);
}
function vowel(w){
 if(!w.marks.length){notify('لا توجد حركات مرسومة لهذه الكلمة');return}
 const count=p=>noteCount({id:w.id,t:1,p});
 const chip=({p})=>{
  const n=count(p);
  return '<button data-pos="'+p+'" class="'+(n?'done':'')+'"'+(n>=noteLimit?' disabled':'')+'>'+markName(w,p)+(n?'<small>· '+(n===1?'مسجّلة':'× '+ar(n))+'</small>':'')+'</button>';
 };
 dialog('تحديد الحركة',card(w,true)+'<p class="helptext">المس الحركة في الكلمة المكبّرة أو اختر اسمها.'+(/[ٰۥۦ]ٓ/.test(w.text)?' الحرف الصغير والمدّ فوقه علامة واحدة.':w.text.includes('ّ')?' الشدّة وحركتها علامة واحدة.':'')+'</p><div class="chips">'+Harakat.targets(w).map(chip).join('')+'</div>',()=>menu(w));
 content.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>record(w,1,+b.dataset.pos));
 const svg=content.querySelector('.wordView svg');
 svg.onclick=e=>{
  const matrix=svg.getScreenCTM(),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  const position=nearestMark(w,pt,matrix.a);
  if(position!==null&&count(position)>=noteLimit)content.querySelector('.helptext').textContent=noteLimitMessage;
  else if(position!==null)record(w,1,position);
  else content.querySelector('.helptext').textContent='اختر إحدى الحركات المظلّلة أو اضغط اسمها أدناه.';
 };
}
function note(w,t){
 const taj=t===4;
 dialog(taj?'تصحيح التجويد':'ملاحظة للطالب',card(w)+(taj?'<div class="chips">'+GROUPS.map(v=>'<button>'+v+'</button>').join('')+'</div>':'')+
 '<textarea maxlength="400" rows="3" aria-label="الملاحظة" placeholder="'+(taj?'أضف توضيحًا للطالب (اختياري)':'اكتب ملاحظتك هنا')+'"></textarea><button class="primary" id="submit">حفظ '+(taj?'التصحيح':'الملاحظة')+'</button>',()=>menu(w));
 const input=content.querySelector('textarea');
 for(const b of content.querySelectorAll('.chips button'))b.onclick=()=>{
  let on=b.classList.contains('chosen');content.querySelector('.chosen')?.classList.remove('chosen');if(!on)b.classList.add('chosen');input.oninput()
 };
 {
  const warning=document.createElement('p');
  warning.className='helptext';warning.setAttribute('role','status');
  input.after(warning);
  input.oninput=()=>{
   const full=noteFull({id:w.id,t,p:0,topic:content.querySelector('.chosen')?.textContent||'',note:input.value});
   warning.textContent=full?noteLimitMessage:'';
   $('submit').disabled=full||(!taj&&!input.value.trim());
  };
  input.oninput();
 }
 $('submit').onclick=()=>record(w,t,0,content.querySelector('.chosen')?.textContent||'',input.value.trim());
}
// A hold opens a choice. Only a separate tap can retract a recording.
const noteRows=new WeakMap();
function deletionTarget(node){
 if(checking||reader||!node?.closest||node.closest('.change'))return null;
 const row=node.closest('.record');
 if(row){
  const {entry,filter}=noteRows.get(row)||{};
  if(!history.includes(entry))return null;
  return {id:entry.id,entry,filter,fromLog:row.tagName==='ARTICLE',node:row};
 }
 const hit=node.closest('#page .hit');
 if(!hit||!shown||D.open)return null;
 const id=hit.dataset.key;
 return history.some(e=>e.mine!==0&&e.id===id)?{id,node:hit}:null;
}
function deleteOptions(target){
 if(reader)return;
 const word=words.get(target.id);
 const matches=history.filter(e=>e.mine!==0&&e.id===target.id&&(!target.entry||e===target.entry)).reverse();
 if(!word||!matches.length)return;
 selected=word;
 const scroll=D.scrollTop;
 const back=target.fromLog?()=>{showHistory(target.filter);D.scrollTop=scroll}:()=>D.close();
 dialog('حذف تسجيل',card(word)+'<p class="helptext">'+
   (matches.length>1?'اختر التسجيل الذي تريد حذفه. يظهر الأحدث أولًا.':'سيُحذف هذا التسجيل فقط.')+
   ' يمكنك استعادته من السجلّ.</p>',back);
 for(const entry of matches){
  const row=recordRow(entry,false,word,false,true);
  const button=row.querySelector('.change');
  button.textContent='حذف';
  button.classList.add('deleteNow');
  button.onclick=()=>{
   if(reader||!history.includes(entry))return;
   retract(entry);D.close();
  };
  content.append(row);
 }
 const cancel=document.createElement('button');
 cancel.className='rowlink';cancel.textContent='إلغاء';cancel.onclick=back;content.append(cancel);
}
function enableHold(doc){
 let pending=null,block=false;
 function cancel(){
  if(pending){clearTimeout(pending.timer);pending=null}
 }
 function open(target){
  cancel();block=true;deleteOptions(target);
 }
 doc.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){cancel();return}
  cancel();block=false;
  if(e.button!==0)return;
  const target=deletionTarget(e.target);
  if(!target)return;
  const session=key;
  pending={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
   if(key===session&&target.node.isConnected&&deletionTarget(target.node))open(target);
   else cancel();
  },550)};
 },true);
 doc.addEventListener('pointermove',e=>{
  if(pending&&pending.id===e.pointerId&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>10){
   block=true;cancel();
  }
 },true);
 for(const type of ['pointerup','pointercancel','scroll','visibilitychange'])doc.addEventListener(type,cancel,true);
 window.addEventListener('blur',cancel);
 doc.addEventListener('click',e=>{
  if(!block||e.detail===0)return;
  block=false;e.preventDefault();e.stopImmediatePropagation();
 },true);
 doc.addEventListener('contextmenu',e=>{
  const target=deletionTarget(e.target);
  if(!target)return;
  e.preventDefault();
  if(!block)open(target);
 });
 doc.addEventListener('keydown',e=>{
  if(e.key!=='Delete'&&e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;
  const target=deletionTarget(e.target);
  if(target&&!e.repeat){e.preventDefault();deleteOptions(target)}
 });
}
enableHold(document);
function recordRow(e,short=false,filter=null,inactive=false,choosing=false){
 const w=words.get(e.id),item=document.createElement(short?'button':'article');item.className='record'+(e.t===6?' drawn':'');
 if(e.mine!==0&&!reader&&!inactive&&!choosing)noteRows.set(item,{entry:e,filter});
 const time=new Date(e.time).toLocaleString('ar-EG',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
 item.innerHTML=(e.t===6?sample(w,false,false,[e]):sample(w,false,true))+'<div class="body"><strong>'+safe(description(e))+'</strong><small>'+(e.author?safe(e.author)+' · ':'')+time+'</small>'+(e.note&&!short?'<p>'+safe(e.note)+'</p>':'')+'</div>';
 if(!short){const a=document.createElement('small');a.textContent=ref(w);item.querySelector('.body').append(a)}
 if(!short&&!reader&&e.mine!==0){
  const b=document.createElement('button');b.className='change';
  b.textContent=inactive?'استعادة':'حذف';
  if(inactive&&noteFull(e)){b.disabled=true;b.textContent='الحدّ الأقصى'}
  b.onclick=()=>{
   if(!inactive){deleteOptions({id:e.id,entry:e,filter,fromLog:true});return}
   const y=D.scrollTop;restore(e);showDeleted();D.scrollTop=y;
  };
  item.append(b);
 }
 if(short)item.onclick=()=>{selected=w;showHistory(w)};
 return item;
}
function showHistory(w){
 const items=history.filter(e=>!w||e.id===w.id).reverse();
 dialog(w?'سجلّ الكلمة':'سجلّ الوجه · '+ar(current),(w?card(w):'')+'<p class="helptext">'+safe(studentName())+' · '+(items.length?'عدد التسجيلات '+ar(items.length):'لا توجد تسجيلات')+'</p>',w&&!reader?()=>menu(w):null);
 for(const e of items)content.append(recordRow(e,false,w));
}
// Deleted marks stay out of the daily logs. They are kept here in case one matters later.
function showDeleted(){
 const items=removed.slice().reverse();
 dialog('المحذوف من صفحة '+ar(current),'<p class="helptext">'+safe(studentName())+' · '+(items.length?'يمكنك إعادة أي علامة إلى مكانها بتاريخها الأصلي.':'لا توجد علامات محذوفة في هذه الصفحة.')+'</p>',()=>$('more').onclick());
 for(const e of items)content.append(recordRow(e,false,null,true));
}
$('viewLog').onclick=$('mobileLog').onclick=()=>showHistory();
$('help').onclick=$('more').onclick=$('mobileMore').onclick=()=>{
 dialog('مصحف المعلّم','<div class="about"><h3>كيف تسجّل الخطأ؟</h3><p>المس الكلمة ثم اختر نوع الخطأ. للتصحيح السريع اختر أداة قبل لمس الكلمة. تبقى الأداة مثبّتة حتى تضغطها مجدّدًا أو تعود إلى الاختيار التلقائي.</p><p>للرسم المس الكلمة ثم ارسم بإصبعك على صورتها المكبّرة، واختر نوع الخطأ إن شئت، ثم اضغط «تم». يظهر الرسم في مكانه على الصفحة، ويمكن حذفه من سجلّ الكلمة. اختر «ممحاة» ثم مرّر إصبعك على الجزء الذي تريد مسحه من رسمك، واختر «رفيع» لخط أدقّ. «تراجع» تحت الكلمة يلغي آخر خطوة قبل الحفظ. لإرسال الصفحة صورةً اختر «مشاركة الصفحة».</p><p>للنسيان اختر أول كلمة نسيها الطالب، وللزيادة اختر الكلمة التي تلت ما زاده. في آخر كلمة من الآية يمكنك تسجيل زيادة بعدها.</p><p>تُحسب الشدّة وحركتها علامة واحدة، وكذلك كلٌّ من الألف والواو والياء الصغيرة مع المدّ فوقها. المس أيّ جزء منهما لتسجيل الخطأ. إذا تكرّر الخطأ نفسه فسجّله كل مرة. تبقى على الصفحة علامة واحدة عريضة، ويحفظ سجلّ الكلمة تاريخ كل مرة. اضغط «تراجع» لإلغاء آخر تسجيل للطالب في هذا الوجه، أو اضغط مطوّلًا على الكلمة المعلَّمة أو الملاحظة ثم اختر «حذف». يمكنك أيضًا حذف تسجيل من السجلّ. يمكنك استعادتها من زر ⋯ في القائمة.</p><h3>نسخة تجريبية · حفص عن عاصم</h3><p>جميع صفحات مصحف المدينة. المس الهامش الأيسر للصفحة التالية والأيمن للسابقة، أو استخدم السهمين أسفل الصفحة. اضغط مطولًا للتنقّل بين عدة صفحات. للتنقّل استخدم السهمين أو اكتب رقم الصفحة واضغط إدخال، أو اختر السورة أو الجزء. مواضع الحركات تجريبية وتحتاج مراجعة المعلّم. '+(shared.enabled&&copies.active?'تظهر علامات المعلّمين في المصحف المشترك. يمكنك حذف علاماتك واستعادتها. انتظر ظهور «متزامن» قبل المغادرة.':'يُحفظ السجل في هذا المتصفّح فقط. عرض الطالب للمعاينة على الجهاز نفسه.')+'</p><h3>المصادر</h3><p>خطوط مصحف المدينة لمجمع الملك فهد لطباعة المصحف الشريف عبر <a href="https://github.com/nuqayah/qpc-fonts">QPC V1</a>، وبيانات الكلمات من <a href="https://quran.com">Quran.com</a>. خط الواجهة <a href="Noto-License.txt">Noto Sans Arabic</a>.</p></div>');
 if(reader||checking||!removed.length)return;
 const b=document.createElement('button');b.className='rowlink';b.id='deleted';
 b.textContent='العلامات المحذوفة من هذه الصفحة ('+ar(removed.length)+')';
 b.onclick=showDeleted;content.prepend(b);
};
function setDestination(id,value){
 const select=$(id);
 // A placeholder lets the reader jump to the start of their current sura or juz.
 select.options[0].text=select.options[value].text;
 select.selectedIndex=0;
}
const transfers=new Map();
let settleTimer,warmTimer,lastTap=-Infinity,retryPage=1;
async function getPage(p){
 if(book[p])return book[p];
 if(transfers.has(p))return transfers.get(p).promise;
 const controller=new AbortController(),{signal}=controller;
 const timeout=setTimeout(()=>controller.abort(),15000);
 const promise=(async()=>{
  const response=await fetch('pages/'+p+'.gz?v=2',{signal});
  if(!response.ok)throw Error('Page '+p);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(signal.aborted)throw signal.reason;
  const stream=new Blob([bytes]).stream();
  const data=await new Response(bytes[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
  if(signal.aborted)throw signal.reason;
  for(const word of data)if(!word.end)applyCircleEdit(word);
  book[p]=data;
  return data;
 })();
 transfers.set(p,{controller,promise});
 try{return await promise}
 finally{
  clearTimeout(timeout);
  if(transfers.get(p)?.controller===controller)transfers.delete(p);
 }
}
function showDestination(p){
 $('number').value=ar(p);
 $('prev').disabled=p===1;
 $('next').disabled=p===604;
 for(const button of document.querySelectorAll('[data-turn]')){
  button.disabled=button.dataset.turn==='1'?p===604:p===1;
 }
}
// In a right-to-left book the next leaf enters from the left.
const reduceSlide=matchMedia('(prefers-reduced-motion: reduce)');
const pageSurface=$('page');
let slide=null;
function stopSlide(){
 if(slide){
  slide.animation.cancel();
  slide.outgoing.remove();
  slide=null;
 }
}
function displayLeaf(p){
 stopSlide();
 const direction=Math.sign(p-current);
 const old=pageSurface.querySelector('svg');
 load(p);
 if(!old||!direction||reduceSlide.matches)return;
 const incoming=pageSurface.querySelector('svg');
 // Keep the old SVG outside the live word lookup and note handlers.
 const outgoing=document.createElement('div');
 outgoing.className='outgoingLeaf';
 outgoing.inert=true;
 outgoing.setAttribute('aria-hidden','true');
 old.querySelectorAll('.hit').forEach(node=>node.remove());
 old.style.cssText='display:block;width:100%';
 outgoing.attachShadow({mode:'closed'}).append(old);
 pageSurface.append(outgoing);
 const timing={duration:200,easing:'cubic-bezier(.22,.72,.25,1)'};
 outgoing.animate([{transform:'none'},{transform:'translateX('+direction*100+'%)'}],timing);
 const animation=incoming.animate([{transform:'translateX('+(-direction*100)+'%)'},{transform:'none'}],timing);
 slide={animation,outgoing};
 animation.onfinish=()=>{outgoing.remove();if(slide?.animation===animation)slide=null};
}
// Keep word taps independent of navigation. Ignore clicks synthesized after a drag.
let tapStart=null;
pageSurface.addEventListener('pointerdown',e=>{
 tapStart={x:e.clientX,y:e.clientY};
});
pageSurface.addEventListener('click',e=>{
 if(e.detail&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)>10){
  e.stopImmediatePropagation();
 }
},true);

function bindTurn(button){
 const delta=Number(button.dataset.turn);
 let timer,press,ignoreClick=false;
 function stop(){
  clearTimeout(timer);
  press=null;
 }
 function repeat(){
  if(!press||button.disabled||D.open)return stop();
  ignoreClick=true;
  turnPage(delta);
  timer=setTimeout(repeat,320);
 }
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||button.disabled)return;
  stop();
  ignoreClick=false;
  press={x:e.clientX,y:e.clientY};
  button.setPointerCapture(e.pointerId);
  timer=setTimeout(repeat,500);
 });
 button.addEventListener('pointermove',e=>{
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>12){
   ignoreClick=true;
   stop();
  }
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,stop);
 window.addEventListener('blur',stop);
 document.addEventListener('visibilitychange',stop);
 button.oncontextmenu=e=>e.preventDefault();
 button.onclick=e=>{
  if(!ignoreClick||!e.detail)turnPage(delta);
 };
}
function turnPage(delta){
 const now=performance.now(),fast=now-lastTap<180;
 lastTap=now;
 const p=Math.min(604,Math.max(1,requested+delta));
 if(p!==requested)navigate(p,null,fast);
}
function navigate(p,chapter,fast=false){
 if(copies.unsaved&&!copies.retry()){showDestination(current);return}
 if(!Number.isInteger(p)||p<1||p>604){showDestination(requested);notify('أدخل رقمًا من ١ إلى ٦٠٤');return}
 const token=++requestId;
 clearTimeout(settleTimer);clearTimeout(warmTimer);
 requested=p;
 showDestination(p);
 $('retryPage').hidden=true;
 $('page').setAttribute('aria-busy','true');

 $('page').inert=true;

 $('go').classList.add('turning');
 for(const [n,entry] of transfers){
  if(n===p)continue;
  transfers.delete(n);
  entry.controller.abort();
 }
 // Keep the first tap immediate. During a burst only draw the final destination.
 if(fast&&p!==current&&!book[p]){
  settleTimer=setTimeout(()=>openDestination(p,chapter,token),125);
  return;
 }
 return openDestination(p,chapter,token);
}
async function openDestination(p,chapter,token){
 try{
  await getPage(p);
  if(token!==requestId)return;
  if(!words||current!==p)displayLeaf(p);
  else{
   setDestination('chapter',chapterOf(book[p][0]));
   setDestination('part',catalogue.parts.findLastIndex(first=>first<=p));
  }
  if(chapter)setDestination('chapter',chapter);
  for(const k of Object.keys(book))if(+k!==1&&Math.abs(+k-p)>2)delete book[k];
  warmTimer=setTimeout(()=>{
   if(token!==requestId)return;
   for(const n of [p+1,p-1])if(n>=1&&n<=604)getPage(n).then(()=>prepareLeaf(n,token)).catch(()=>{});
  },70);
 }catch(error){
  if(token!==requestId)return;
  retryPage=p;requested=current;
  $('retryPage').hidden=false;
  showDestination(current);
  if(!words)$('page').textContent='تعذّر فتح المصحف';
  else{
   setDestination('chapter',chapterOf(book[current][0]));
   setDestination('part',catalogue.parts.findLastIndex(first=>first<=current));
  }
  console.error(error);
 }finally{
  if(token===requestId){
   $('page').removeAttribute('aria-busy');
   $('page').inert=false;

   $('go').classList.remove('turning');
  }
 }
}
$('compactMenu').onclick=function(){
 const expanded=document.body.classList.toggle('menuOpen');
 this.setAttribute('aria-expanded',String(expanded));
};
// Safari drags even a page that fits the screen. Hold it still, except when it is zoomed or really scrolls.
function holdStill(){
 const root=document.documentElement,view=window.visualViewport;
 const check=()=>{
  root.classList.toggle('still',(view?.scale||1)<=1.01&&root.scrollHeight-root.clientHeight<=4);
  D.classList.toggle('still',D.open&&D.scrollHeight-D.clientHeight<=1);
 };
 const sizes=new ResizeObserver(check);
 for(const node of [root,document.body,D,content])sizes.observe(node);
 view?.addEventListener('resize',check);
 check();
}
async function start(){
 if(copies.active)holdStill();
 choose(-1);$('kid').disabled=true;
 try{
  [catalogue]=await Promise.all([fetch('pages/index.json?v=1').then(r=>r.json()),getPage(1)]);
  for(const id of ['chapter','part']){
   const placeholder=new Option('','');
   placeholder.hidden=placeholder.disabled=true;
   $(id).add(placeholder);
  }
  for(let i=1;i<=114;i++)$('chapter').add(new Option(ar(i)+' · '+catalogue.names[i],i));
  for(let i=1;i<=30;i++)$('part').add(new Option('الجزء '+ar(i),i));
  document.querySelectorAll('[data-turn]').forEach(bindTurn);
  $('prev').onclick=()=>turnPage(-1);
  $('next').onclick=()=>turnPage(1);
  $('retry').onclick=()=>navigate(retryPage);
  document.addEventListener('keydown',e=>{
   if(!words||D.open||$('analysis').open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,[contenteditable]'))return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();turnPage(e.key==='ArrowLeft'?1:-1);
   }
  });
  $('chapter').onchange=e=>navigate(catalogue.chapters[e.target.value],e.target.value);
  $('part').onchange=e=>navigate(catalogue.parts[e.target.value]);
  $('go').onsubmit=e=>{
   e.preventDefault();
   const value=$('number').value.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));
   $('number').blur();navigate(Number(value));
  };
  $('number').onfocus=e=>e.target.select();
  $('number').onkeydown=e=>{if(e.key==='Escape'){$('number').value=ar(current);$('number').blur()}};
  $('kid').onchange=()=>{if(words){load(current);showDestination(requested)}};
  let first=copies.first;
  try{first=Number(localStorage.getItem(copies.bookmark))||first}catch{}
  const page=Number(new URLSearchParams(location.search).get('page'))||first;
  await navigate(Number.isInteger(page)&&page>0&&page<=604?page:1);
  for(const id of ['chapter','part','number','kid','debug'])$(id).disabled=false;
  if(!copies.active&&(shared.enabled||new URLSearchParams(location.search).get('debug')==='all'))toggleCheck(true);
 }catch(e){$('page').innerHTML='<div class="waiting">تعذّر تحميل الصفحة. <button class="link" onclick="location.reload()">أعد المحاولة</button></div>';console.error(e)}
}
if(copies.home)copies.showLibrary();
else copies.setup().then(ok=>{if(ok)start()});
