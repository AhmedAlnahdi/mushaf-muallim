'use strict';
const $=id=>document.getElementById(id),ar=n=>Number(n).toLocaleString('ar-EG');
const digits=s=>s.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));
const storageKey=reviewStorageKey,version='QPC1-604-1',clone=o=>JSON.parse(JSON.stringify(o));
const statusName={ok:'مُعتمدة',fixed:'مُصحّحة',later:'مؤجّلة',draft:'مسودّة'};
const labels={flag:'فحص المواضع',rare:'علامة إضافية',sample:'عيّنة اختيارية'};
const marks={'َ':'فتحة','ُ':'ضمة','ِ':'كسرة','ّ':'شدّة','ۡ':'سكون','ْ':'صفر مستدير','ً':'تنوين فتح','ٗ':'تنوين فتح','ٖ':'تنوين كسر','ٍ':'تنوين كسر','ٞ':'تنوين ضم','ٌ':'تنوين ضم','ٰ':'ألف صغيرة','ٓ':'مدّ','ۢ':'ميم الإقلاب','ۦ':'ياء صغيرة','ۥ':'واو صغيرة','ۭ':'ميم الإقلاب السفلية','ۧ':'ياء صغيرة علوية','۠':'صفر مستطيل','۪':'علامة الإمالة','۬':'علامة خاصة','ۨ':'نون صغيرة'};
const nameMap=Object.fromEntries([...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'].map((c,i)=>[c,'الألف الباء التاء الثاء الجيم الحاء الخاء الدال الذال الراء الزاي السين الشين الصاد الضاد الطاء الظاء العين الغين الفاء القاف الكاف اللام الميم النون الهاء الواو الياء'.split(' ')[i]]));
Object.assign(nameMap,{ء:'الهمزة','ٔ':'الهمزة','ٕ':'الهمزة','ۧ':'الياء الصغيرة','ۦ':'الياء الصغيرة','ۥ':'الواو الصغيرة','ٰ':'الألف الصغيرة',أ:'الهمزة',إ:'الهمزة',ئ:'الهمزة',ؤ:'الهمزة',ة:'التاء المربوطة',ٱ:'همزة الوصل',ى:'الألف المقصورة'});
let angles={};
function remember(marks=draft){old.push({marks:clone(marks),angles:{...angles}})}
function unchanged(){return w.marks.every(([p])=>(angles[p]||0)===(w.angles?.[p]||0))&&JSON.stringify(draft)===JSON.stringify(w.marks)}
function turnKeys(t){
 return t.boxes.length===1?[t.p]:editIds(t).map(i=>draft[i][0]);
}
function showTurn(n){
 $('turn').value=n;
 $('degrees').textContent=String(n)+'°';
}
let progress={version,page:1,answers:{}},index,page=1,rows=[],w=null,draft=[],active=-1,fine=-1,timer,seq=0,old=[],drawing=false;
const $ans=()=>progress.answers, done=a=>a&&['ok','fixed'].includes(a.state);
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),1900)}
function persist(){
 try{localStorage.setItem(storageKey,JSON.stringify(progress));return true}
 catch{$('error').textContent='تعذّر الحفظ في المتصفح. صدّر قراراتك قبل المغادرة.';return false}
}
function summary(){
 const list=Object.values($ans()).filter(a=>a.queue!=='sample'),n=list.filter(done).length;
 const auto=Object.keys(automatic).length,total=index.stats.flag+index.stats.rare;
 const complete=focused()&&n+auto===total;
 $('progress').max=total; $('progress').value=focused()?n+auto:n;
 $('nextOpen').hidden=complete;
 $('empty').textContent=complete?'اكتملت قائمة المراجعة. لم تبقَ كلمات تحتاج تدخّلك. يمكنك حفظ نسخة من «حفظ ونقل» أو إلغاء خيار «ما يحتاج مراجعتي فقط» لمراجعة أي كلمة.':'لا توجد كلمات في هذه الصفحة ضمن الخيارات الحالية.';
 $('rate').textContent=complete?'اكتملت قائمة المراجعة · '+ar(total)+' كلمة':focused()?'اكتمل ضبط '+ar(n+auto)+' من '+ar(total):'تمّت مراجعة '+ar(n)+' من '+ar(total);
 $('details').textContent=focused()?ar(n)+' بمراجعتك · '+ar(auto)+' تلقائيًا':ar(list.filter(a=>a.state==='fixed').length)+' مصحّحة · '+ar(list.filter(a=>a.state==='later').length)+' مؤجّلة';
}
function label(pos){
 const c=w.text[pos];
 if(c==='ٱ')return 'همزة الوصل';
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
// Update only untouched proposals from before the page 175 glyph repair.
function repairLam(answer){
 if(!answer)return;
 const prior=[[2,560,148,410,286],[8,152,-528,940,1228]];
 const fixed=[[2,2220,367,573,296],[8,325,148,645,552]];
 for(const m of answer.marks){
  const i=prior.findIndex(a=>JSON.stringify(a)===JSON.stringify(m));
  if(i>=0)m.splice(0,m.length,...fixed[i]);
 }
}
function initialMarks(word,answer){
 // Preserve previous edits, including manually positioned meem signs.
 return clone(answer?.marks||word.marks).map((m,i)=>
  m.length===1&&(word.text[m[0]]==='ۭ'||word.text[m[0]+1]==='ۢ')?clone(word.marks[i]):m);
}
function targetName(t){return Harakat.label(t,label(t.p))}
function outlines(targets){
 return targets.map((t,i)=>{
  if(i===active&&fine!==-1)return t.ids.map((j,k)=>ring(t.parts[k],j===fine?i:-2,t.boxes.length===1?t.p:t.parts[k][0])).join('');
  return t.boxes.map(box=>ring(box,i,t.boxes.length===1?t.p:box[0])).join('');
 }).join('');
}
function ring(m,i,key){
 if(m.length!==5)return '';
 let [pos,x,y,b,h]=m,cx=x+b/2,cy=y+h/2;
 const original=w.marks.find(z=>z[0]===pos);
 let angle='َِ'.includes(w.text[pos])&&b>820&&original?.[3]===b&&original?.[4]===h?-Math.atan2(h-105,b)*180/Math.PI:0;
 let rx=angle?Math.hypot(b,h)/2+80:b*.58+82,ry=angle?168:h*.60+72;
 angle+=angles[key]||0;
 const color=i===active?'#b43829':'#187c68';
 return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" transform="rotate('+angle+' '+cx+' '+cy+')" fill="'+color+'" fill-opacity="'+(i===active?'.18':'.055')+'" stroke="'+color+'" stroke-width="'+(i===active?2.6:1.4)+'" vector-effect="non-scaling-stroke"/>';
}
let queueWords=[],automatic={};
const focused=()=>$('focusOnly').checked;
function refreshQueue(){
 automatic=planReview(queueWords,$ans(),repeatGroups,outlineFits);
 const items=Object.values(automatic),copies=items.filter(t=>t.source).length;
 const left=queueWords.filter(t=>!automatic[t.id]&&!done($ans()[t.id])).length;
 $('queueInfo').textContent=queueWords.length?'من ص ٢٤٥ · '+ar(left)+' للمراجعة · '+ar(items.length-copies)+' تلقائية · '+ar(copies)+' مكرّرة':'تعذّر تحميل الفرز التلقائي. تظهر كل الكلمات.';
}
function backupData(){return {...progress,automatic}}
const visible=id=>!focused()||!automatic[id]&&!done($ans()[id]);
const available=()=>rows.filter(t=>t.queue==='sample'?$('sample').checked:visible(t.id));
function drawList(){
 const list=$('words');list.replaceChildren();
 const normal=rows.filter(t=>t.queue!=='sample');
 $('count').textContent=focused()?ar(normal.filter(t=>visible(t.id)).length)+' متبقّية':ar(normal.filter(t=>done($ans()[t.id])).length)+' / '+ar(normal.length);
 for(const t of available()){
  const b=document.createElement('button'),state=$ans()[t.id];
  b.className=t.id===w?.id?'active':'';
  b.setAttribute('aria-label',t.text+' · '+t.id);b.innerHTML=view(t)+'<span class="'+(done(state)?'ok':'')+'">'+(state?statusName[state.state]:automatic[t.id]?automatic[t.id].source?'مكرّرة':'تلقائية':t.marks.some(m=>m.length===1)?'موضع ناقص':labels[t.queue])+'</span>';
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
  selected.iqlab?'اسحب الحركة وميم الإقلاب معًا أو اختر جزءًا لضبطه.':
  selected.smallMadd?'اسحب '+selected.smallMadd+' والمدّ معًا أو اختر جزءًا لضبطه.':
  selected.paired?'اسحب الشدّة وحركتها معًا أو اختر جزءًا لضبطه.':'اضبط موضع «'+targetName(selected)+'» باللمس أو السحب.';
 $('tip').textContent=!draft.length?'لم تسجَّل حركات لهذه الكلمة. إذا كانت ناقصة فدوّن ملاحظة وأجّلها.':selected?hint:missing?'اختر كل علامة ناقصة ثم المس موضعها على الكلمة.':'اختر اسم الحركة لتحديد دائرتها، وتحقّق من جميع المواضع.';
 $('tip').classList.toggle('drawing',drawing);
 $('art').classList.toggle('drawing',drawing);
 if(drawing)$('tip').textContent='اسحب من زاوية إلى الزاوية المقابلة حول الحركة، أو المس مركزها.';
 $('accept').disabled=missing||drawing;
 $('accept').textContent=!draft.length?'تأكيد عدم وجود حركة':unchanged()?'المواضع صحيحة':'حفظ التصحيح';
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
   btn.textContent=selected.smallMadd?(id===selected.ids[0]?selected.smallMadd:'علامة المدّ'):label(draft[id][0]);btn.className=fine===id?'on':'';
   btn.onclick=()=>{drawing=false;fine=id;paint()};pair.append(btn);
  }
 }
 $('adjust').hidden=!selected&&!old.length;
 $('axes').hidden=!selected||incomplete||drawing;
 $('rotation').hidden=$('axes').hidden;
 if(!$('rotation').hidden)showTurn(angles[turnKeys(selected)[0]]||0);
 $('redraw').hidden=!selected;
 $('redraw').setAttribute('aria-pressed',String(drawing));
 $('redraw').textContent=drawing?'إلغاء الرسم':'إعادة الرسم';
 $('suggestion').hidden=!selected||drawing;
 $('suggestion').disabled=!selected||!turnKeys(selected).some(k=>(angles[k]||0)!==(w.angles?.[k]||0))&&!editIds(selected).some(i=>JSON.stringify(w.marks[i])!==JSON.stringify(draft[i]));
 $('reset').disabled=!old.length||drawing;
 $('undoCheck').disabled=!a;
}
function savedGeometry(){
 const marks=clone(draft),turns={...angles};
 const extra=waslaMarks[w.id];
 if(!extra)return {marks,angles:turns};
 const wasla=marks.pop(),waslaAngle=turns[extra[0]]||0;
 delete turns[extra[0]];
 return {marks,angles:turns,wasla,waslaAngle};
}
function updateDraft(){
 $('repeatHint').hidden=true;
 $ans()[w.id]={page,queue:w.queue,state:'draft',...savedGeometry(),note:$('note').value,time:Date.now()};
 persist();refreshQueue();summary();drawList();paint();
}
let repeatGroups={},outlineFits={};
function select(t){
 turning=false;
 w=t||null;active=fine=-1;drawing=false;old=[];$('card').hidden=!w;$('empty').hidden=!!w;
 $('nextItem').disabled=page===604&&w===available().at(-1);
 drawList();summary();progress.page=page;progress.id=w?.id||null;persist();if(!w)return;
 let [s,v,k]=w.id.split(':').map(Number);
 $('where').textContent='سورة '+index.suras[s]+' · الآية '+ar(v);
 $('ref').textContent='السطر '+ar(w.line)+' · الكلمة '+ar(k);
 $('type').textContent=labels[w.queue];
 $('special').textContent=w.text.includes('ۤ')?'راجع الحركات فقط. لا يلزم تحديد خطّ السجدة.':'';
 $('special').hidden=!$('special').textContent;
 const ans=$ans()[w.id],auto=automatic[w.id],proposal=auto?{...auto,check:[],adjusted:!auto.source}:fitReviewWord(w.baseWord||w,$ans(),repeatGroups,outlineFits);
 angles=ans?{...ans.angles}:proposal?.angles||{...w.angles};
 draft=proposal?clone(proposal.marks):initialMarks(w.baseWord||w,ans);
 if(waslaMarks[w.id]){
  draft.push(clone(ans?.wasla||waslaMarks[w.id]));
  if(ans?.waslaAngle)angles[waslaMarks[w.id][0]]=ans.waslaAngle;
 }
 $('repeatHint').hidden=!proposal;
 if(proposal){
  const targets=Harakat.targets(w,draft);
  const pending=targets.filter(t=>proposal.check.includes(t.p)).map(targetName);
  $('fitStatus').textContent=(proposal.adjusted?'ضُبطت الدوائر تلقائيًا. ':'طُبّق اقتراح من تصحيح سابق. ')+
   (pending.length?'تحقّق خصوصًا من '+pending.join('، ')+'.':'راجع الدوائر قبل الحفظ.');
 }
 $('originalMarks').onclick=()=>{
  remember();angles={...w.angles};draft=clone(w.marks);drawing=false;active=fine=-1;
  updateDraft();
 };
 $('note').value=ans?.note||'';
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
   const distance=box=>Harakat.distance(box,...pt,angles[target.boxes.length===1?target.p:box[0]]);
   const nearest=boxes.slice().sort((a,b)=>distance(a)-distance(b))[0];
   if(distance(nearest)>75)origin=[nearest[1]+nearest[3]/2,nearest[2]+nearest[4]/2];
  }
  gesture={from,ids,target,origin};svg.setPointerCapture(e.pointerId);set(e);
 };
 svg.onpointermove=e=>{if(gesture&&e.isPrimary)set(e)};
 svg.onpointerup=e=>{
  if(!gesture||!e.isPrimary)return;
  set(e);const {from}=gesture;gesture=null;drawing=false;
  if(JSON.stringify(draft)!==JSON.stringify(from)){remember(from);updateDraft()}else paint()
 };
 svg.onpointercancel=()=>{if(gesture){draft=gesture.from;gesture=null;paint()}};
 svg.onclick=e=>{
  if(active>=0)return;
  active=Harakat.nearest(Harakat.targets(w,draft),...point(e),angles).index;fine=-1;
  paint()
 };
 paint();
}
function editIds(t){
 if(fine!==-1)return [fine];
 if(t.missing!==undefined)return [t.missing];
 return t.ids;
}
function editShape(transform){
 const t=Harakat.targets(w,draft)[active];
 if(!t||drawing)return;
 const changed=transform(draft,editIds(t));
 if(JSON.stringify(changed)===JSON.stringify(draft))return;
 remember();draft=changed;updateDraft();
}
$('axes').querySelectorAll('button').forEach(button=>{
 button.onclick=()=>editShape((from,ids)=>resizeShape(from,ids,button.dataset.axis,1.17**Number(button.dataset.dir)));
});
$('redraw').onclick=()=>{if(active>=0){drawing=!drawing;paint()}};
$('suggestion').onclick=()=>{
 const t=Harakat.targets(w,draft)[active];
 remember();
 for(const k of turnKeys(t)){if(w.angles?.[k])angles[k]=w.angles[k];else delete angles[k]}
 for(const i of editIds(t))draft[i]=clone(w.marks[i]);
 updateDraft();
};
function rotateTo(n,preview=false){
 const t=Harakat.targets(w,draft)[active];
 if(!t||drawing||t.missing!==undefined)return;
 const keys=turnKeys(t);
 if(!keys.some(k=>(angles[k]||0)!==n))return;
 if(!preview||!turning)remember();
 turning=preview;
 for(const k of keys){if(n)angles[k]=n;else delete angles[k]}
 if(preview){
  showTurn(n);
  $('art').firstElementChild.lastElementChild.innerHTML=outlines(Harakat.targets(w,draft));
 }else updateDraft();
}
let turning=false;
$('turn').oninput=e=>rotateTo(Number(e.target.value),true);
$('turn').onchange=()=>{if(turning){turning=false;updateDraft()}};
$('turnLeft').onclick=()=>rotateTo(Math.max(-90,Number($('turn').value)-5));
$('turnRight').onclick=()=>rotateTo(Math.min(90,Number($('turn').value)+5));
$('noTurn').onclick=()=>rotateTo(0);
$('reset').onclick=()=>{if(old.length){({marks:draft,angles}=old.pop());fine=-1;drawing=false;updateDraft()}};
$('note').oninput=updateDraft;
function pending(id){
 const answer=$ans()[id];
 return !done(answer)&&answer?.state!=='later';
}
function nextReviewPage(){
 let next=null;
 for(const [id,[p,queue]] of Object.entries(index.keys)){
  if(p<=page||p>=next?.page||queue==='sample'&&!$('sample').checked)continue;
  if(visible(id)&&pending(id))next={page:p,id};
 }
 return next;
}
function nextItem(afterSave){
 const list=available(),i=rows.indexOf(w);
 const t=rows.slice(i+1).find(t=>list.includes(t)&&(!afterSave||pending(t.id)));
 if(t){select(t);return}
 if(afterSave||focused()){
  const left=afterSave&&list.find(t=>t!==w&&pending(t.id));
  if(left){select(left);return}
  drawList();paint();
  const next=nextReviewPage();
  if(next)return openPage(next.page,next.id);
  if(focused()&&!list.includes(w))select(list[0]);
  if(focused()&&$('nextOpen').hidden)return toast('اكتملت قائمة المراجعة');
  toast('لا توجد كلمات تالية. راجع ما تبقّى من «أول صفحة متبقّية».');
 }else if(page<604)openPage(page+1);
 else toast('هذه آخر صفحة');
}
function decide(later){
 if(!w||!later&&draft.some(m=>m.length!==5))return;
 $('repeatHint').hidden=true;
 const state=later?'later':unchanged()?'ok':'fixed';
 $ans()[w.id]={page,queue:w.queue,state,...savedGeometry(),note:$('note').value,time:Date.now()};
 if(!persist()){drawList();paint();return}
 refreshQueue();
 toast(later?'حُفظت للمراجعة لاحقًا':'حُفظ القرار');
 old=[];active=fine=-1;drawing=false;summary();nextItem(true)
}
$('accept').onclick=()=>decide(false);$('later').onclick=()=>decide(true);
$('undoCheck').onclick=()=>{if(w&&$ans()[w.id]){(progress.reopened??={})[w.id]=true;delete $ans()[w.id];refreshQueue();
 if(!visible(w.id)&&w.queue!=='sample'){
  persist();summary();nextItem(true);
 }else select(w);
 toast('عادت الكلمة إلى اقتراح الفحص')}};
$('nextItem').onclick=()=>nextItem(false);
async function openPage(p,resume=null){
 if(!index||!Number.isInteger(p)||p<1||p>604){toast('أدخل رقمًا من ١ إلى ٦٠٤');return}
 const id=++seq;
 try{
  const r=await fetch('check/batch-'+Math.ceil(p/30)+'.json?v=604a');if(!r.ok)throw Error();
  const data=(await r.json())[p];if(seq!==id)return;
  page=p;rows=data.map(t=>waslaMarks[t.id]?{...t,baseWord:t,marks:[...t.marks,waslaMarks[t.id]]}:t);$('pageInput').value=ar(p);$('prev').disabled=p===1;$('next').disabled=p===604;
  if(resume&&rows.find(t=>t.id===resume)?.queue==='sample')$('sample').checked=true;
  const list=available();
  if(resume&&focused()&&!list.length){
   const next=nextReviewPage();
   if(next)return openPage(next.page,next.id);
  }
  select(list.find(t=>t.id===resume)||list.find(t=>pending(t.id))||list[0]);
 
 }catch{toast('تعذّر فتح الصفحة، أعد المحاولة')}
}
$('focusOnly').onchange=()=>{
 progress.focusOnly=focused();
 const list=available();
 if(!list.length&&focused()){
  const next=nextReviewPage();
  if(next)return openPage(next.page,next.id);
 }
 select(list.find(t=>t.id===w?.id)||list[0]);
};
$('sample').onchange=()=>select(available().find(t=>t.id===w?.id)||available()[0]);
$('jump').onsubmit=e=>{e.preventDefault();$('pageInput').blur();openPage(Number(digits($('pageInput').value)))};
$('pageInput').onfocus=e=>e.target.select();
$('prev').onclick=()=>openPage(page-1);$('next').onclick=()=>openPage(page+1);
function firstUnresolved(){
 return Object.entries(index.keys).filter(([id,[,q]])=>q!=='sample'&&!done($ans()[id])&&!automatic[id])
  .sort((a,b)=>a[1][0]-b[1][0])[0];
}
$('nextOpen').onclick=()=>{
 if(focused()){
  const first=firstUnresolved();
  if(first)return openPage(first[1][0],first[0]);
  return toast('لا توجد كلمات متبقّية للمراجعة');
 }
 const tally={};for(const a of Object.values($ans()))if(a.queue!=='sample'&&done(a))tally[a.page]=(tally[a.page]||0)+1;
 const found=index.pages.find(([p,n,k,f,r])=>(tally[p]||0)<f+r);
 if(found)openPage(found[0]);else toast('اكتملت قائمة المراجعة')
};
$('info').onclick=()=>$('helpDialog').showModal();
$('files').onclick=()=>{
 prepareBackup(backupData());
 $('backupSummary').textContent='عدد القرارات والمسودّات على هذا الجهاز: '+ar(Object.keys($ans()).length);
 $('fileResult').textContent='';$('fileDialog').showModal()
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(backupData())],{type:'application/json'}));
 a.download='Harakat-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
};
$('pasteImport').onclick=()=>importReview(new Blob([$('pasteText').value]));
$('import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 await importReview(file);
 e.target.value='';
};
async function importReview(file){
 try{
  if(file.size>8e6)throw Error();
  const data=JSON.parse(await file.text());if(data.version!==version||!Number.isInteger(data.page)||data.page<1||data.page>604)throw Error();
  let n=0,keep=0,merged={...$ans()};
  for(const [id,a] of Object.entries(data.answers)){
   if(!Object.hasOwn(index.keys,id)||!Object.hasOwn(statusName,a.state)||typeof a.note!=='string'||a.note.length>300)throw Error();
   const [p,g,positions]=index.keys[id];
   if(p!==a.page||a.queue!==g||!Array.isArray(a.marks)||a.marks.length!==positions.length||!a.marks.every((m,i)=>Array.isArray(m)&&m[0]===positions[i]&&((m.length===1&&!done(a))||(m.length===5&&m.every(v=>Number.isFinite(v)&&Math.abs(v)<30000)&&m[3]>0&&m[4]>0))))throw Error();
   if(a.angles!==undefined&&(!a.angles||typeof a.angles!=='object'||Array.isArray(a.angles)||
      Object.entries(a.angles).some(([key,n])=>!positions.some(p=>String(p)===key)||!Number.isInteger(n)||Math.abs(n)>90)))throw Error();
   if(a.wasla!==undefined&&(!Array.isArray(a.wasla)||a.wasla.length!==5||a.wasla[0]!==waslaMarks[id]?.[0]||
      !a.wasla.every(n=>Number.isFinite(n)&&Math.abs(n)<30000)||a.wasla[3]<=0||a.wasla[4]<=0))throw Error();
   if(a.waslaAngle!==undefined&&(!Number.isInteger(a.waslaAngle)||Math.abs(a.waslaAngle)>90))throw Error();
   if(merged[id]&&!merged[id].checkpoint){keep++;continue}
   merged[id]=a;n++
  }
  const previous=progress.answers;
  repairLam(merged['7:188:27']);
  progress.answers=merged;
  if(!persist()){progress.answers=previous;throw Error()}
  refreshQueue();
  const stay=progress.page>=data.page;
  await openPage(stay?progress.page:data.page,stay?progress.id:data.id);
  prepareBackup(backupData());
  $('backupSummary').textContent='عدد القرارات والمسودّات على هذا الجهاز: '+ar(Object.keys(merged).length);
  $('fileResult').textContent='أضيف '+ar(n)+'، واحتُفظ بـ '+ar(keep)+' من هذا الجهاز.';
 }catch{$('fileResult').textContent='تعذّر قراءة هذا الملف. اختر ملف المراجعة المصدّر من هنا.'}
}
(async()=>{
 try{
  index=await (await fetch('check/index.json')).json();
  const optional=async path=>{try{return await (await fetch(path)).json()}catch{return {}}};
  [repeatGroups,outlineFits,queueWords]=await Promise.all([optional('check/repeats.json?v=604a'),optional('check/fits.json?v=604a'),optional('check/queue.json?v=604a')]);
  if(!Array.isArray(queueWords)||!Object.keys(outlineFits).length||!Object.keys(repeatGroups).length)queueWords=[];
  try{
   const raw=localStorage.getItem(storageKey);
   if(raw!==null){
    const saved=JSON.parse(raw);
    if(saved?.version!==version||!saved.answers)throw Error();
    repairLam(saved.answers['7:188:27']);
    progress=saved;
   }
  }catch{
   $('error').textContent='تعذّرت قراءة الحفظ المحلي. توقّفت المراجعة لحماية البيانات. ارجع إلى المعاينة الأصلية.';
   index=null;return;
  }
  // Restore the completed prefix on a fresh device without replacing local work.
  const checkpoint=await optional('check/resume.json?v=604a');
  let restored=0;
  for(const [id,[state,marks,angles,wasla,waslaAngle]] of Object.entries(checkpoint)){
   if(($ans()[id]&&!$ans()[id].checkpoint)||progress.reopened?.[id])continue;
   if(!$ans()[id])restored++;
   const [p,queue]=index.keys[id];
   $ans()[id]={page:p,queue,state,marks,angles,note:'',time:0,checkpoint:true};
   if(wasla)Object.assign($ans()[id],{wasla,waslaAngle});
  }
  const resumeLink=location.hash==='#continue';
  if(resumeLink)history.replaceState(null,'',location.pathname+location.search);
  $('focusOnly').checked=(resumeLink||progress.focusOnly!==false)&&!!queueWords.length;
  if(resumeLink)progress.focusOnly=true;
  refreshQueue();
  if(focused()&&(restored||resumeLink)&&!['draft','later'].includes($ans()[progress.id]?.state)){
   const first=firstUnresolved();
   progress.page=first?.[1][0]??604;
   progress.id=first?.[0]??null;
  }
  await openPage(progress.page,progress.id);
  if(location.hash==='#restore19'){
   const button=$('restore19');
   button.hidden=false;
   button.onclick=async()=>{
    button.disabled=true;
    try{
     const response=await fetch('Harakat-19.json',{cache:'no-store'});
     if(!response.ok)throw Error();
     await importReview(await response.blob());
    }catch{$('fileResult').textContent='تعذّر تحميل النسخة. استخدم استيراد النص.'}
    finally{button.disabled=false}
   };
   $('files').click();
  }
 }catch{$('error').textContent='تعذّر تحميل قائمة المراجعة. حدّث الصفحة للمحاولة مجدّدًا.'}
})();
