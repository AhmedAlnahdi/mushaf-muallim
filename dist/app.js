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
const hints=['المس الكلمة لوضع خط تحتها.','المس الكلمة لاختيار الحركة.','المس أول كلمة نسيها الطالب.','المس الكلمة التي جاءت الزيادة قبلها.','المس الكلمة لتسجيل تصحيح التجويد.','المس الكلمة لكتابة ملاحظة للطالب.'];
const names={ا:'الألف',أ:'الهمزة',إ:'الهمزة',آ:'الألف',ء:'الهمزة',ئ:'الهمزة',ؤ:'الهمزة',ٱ:'همزة الوصل',ب:'الباء',ت:'التاء',ة:'التاء المربوطة',ث:'الثاء',ج:'الجيم',ح:'الحاء',خ:'الخاء',د:'الدال',ذ:'الذال',ر:'الراء',ز:'الزاي',س:'السين',ش:'الشين',ص:'الصاد',ض:'الضاد',ط:'الطاء',ظ:'الظاء',ع:'العين',غ:'الغين',ف:'الفاء',ق:'القاف',ك:'الكاف',ل:'اللام',م:'الميم',ن:'النون',ه:'الهاء',و:'الواو',ي:'الياء',ى:'الألف المقصورة'};
const signs={'َ':'فتحة','ُ':'ضمة','ِ':'كسرة','ّ':'شدّة','ۡ':'سكون','ْ':'صفر مستدير','ً':'تنوين فتح','ٗ':'تنوين فتح','ٖ':'تنوين كسر','ٍ':'تنوين كسر','ٞ':'تنوين ضم','ٌ':'تنوين ضم','ٰ':'ألف صغيرة','ٓ':'علامة المدّ','ۢ':'ميم الإقلاب','ۦ':'ياء صغيرة','ۥ':'واو صغيرة'};
const GROUPS=['الغنّة','المدود','المخارج','الصفات','التفخيم والترقيق','الإخفاء','الإدغام','أخرى'];
const D=$('modal'),content=$('content'),book={};
let removed=[],current=381,reader=false,shown=true,pin=-1,student=0,history=[],redo=[],words,selected,key,timer,local=true;
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const studentName=()=>$('kid').options[student].text;
const sura=()=>current===381?'النمل':'الشورى';
const ref=w=>sura()+' · الآية '+ar(+w.id.split(':')[1])+' · الكلمة '+ar(+w.id.split(':')[2]);
function markName(w,pos){
 const p=Harakat.canonical(w.text,pos);
 const target=Harakat.targets(w).find(t=>t.p===p);
 return Harakat.label(target,partName(w,p));
}
function partName(w,p){
 const s=w.text,idx=[...s.slice(0,p)].map((c,i)=>names[c]?i:-1).filter(i=>i>=0).pop(),base=s[idx];
 if('ٰٓۢۦۥْ'.includes(s[p])){
  const same=w.marks.filter(([i])=>s[i]===s[p]);
  return signs[s[p]]+(same.length>1?' بعد '+names[base]:'');
 }
 const same=[...s].map((c,i)=>names[c]===names[base]?i:-1).filter(i=>i>=0);
 const n=same.indexOf(idx);
 return signs[s[p]]+' '+names[base]+(same.length>1?' ('+ar(n+1)+')':'');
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
 $('guide').textContent=pin===-1?'المس كلمة في المصحف لتحديد الخطأ، أو اختر أداة لتثبيتها.':hints[pin]+' اضغط الأداة مرة أخرى لإلغاء التثبيت.';
 if(words)refresh();
}
$('wordFirst').onclick=()=>{choose(-1);notify('اختر الكلمة ثم نوع الخطأ')};
$('tools').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 choose(pin===+b.dataset.t?-1:+b.dataset.t);notify(pin===-1?'اختر الكلمة ثم نوع الخطأ':hints[pin]);
});
function description(e){
 if(e.t===1)return markName(words.get(e.id),e.p);
 if(e.t===2)return 'نسيان التكملة';
 if(e.t===3)return e.p===1?'زيادة بعد الكلمة':'زيادة قبل الكلمة';
 if(e.t===4&&e.topic)return 'تجويد · '+e.topic;
 return ['خطأ في الكلمة','','','','تجويد','ملاحظة'][e.t];
}
const eventPosition=e=>e.t===1?Harakat.canonical(words.get(e.id).text,e.p):e.p;
const groupKey=e=>[e.id,e.t,eventPosition(e),e.topic||''].join('|');
function aggregate(arr){
 let m=new Map();
 for(let e of arr){let k=groupKey(e);m.set(k,{...e,p:eventPosition(e),count:(m.get(k)?.count||0)+1})}
 return [...m.values()];
}
function retract(e){
 if(reader||!history.includes(e))return;
 removed.push(e);history.splice(history.indexOf(e),1);redo.push(e);
 save();notify(local?'أُلغي التسجيل ويمكن استعادته من السجلّ':'تعذّر حفظ التغيير');
}
function restore(e){
 if(reader||!removed.includes(e))return;
 removed.splice(removed.indexOf(e),1);redo=redo.filter(item=>item!==e);
 history.push(e);history.sort((a,b)=>a.time-b.time);shown=true;
 save();notify(local?'استُعيد التسجيل':'تعذّر حفظ التغيير');
}
function save(){
 try{localStorage.setItem(key,JSON.stringify({active:history,removed,redo:redo.map(e=>removed.indexOf(e))}));local=true}catch{local=false}
 refresh();
}
function record(w,t,p=0,topic='',note=''){
 let event={id:w.id,t,p,topic,note,time:Date.now()};
 history.push(event);redo=[];shown=true;
 let n=history.filter(e=>groupKey(e)===groupKey(event)).length;
 D.close();save();
 const msg=t===5?'حُفظت الملاحظة':n>=3?'وجه ضعيف · تكرّر الخطأ '+ar(n)+' مرات':n===2?'تكرّر الخطأ · علامة عريضة':'سُجّل الخطأ · '+description(event);
 notify(local?msg:'التخزين غير متاح، العلامات مؤقتة فقط');
}
// Preserve the slant of the long vowels, so a circle does not enclose a neighbouring dot.
function ring(w,m,selecting=false){
 const [p,x,y,b,h]=m, cx=x+b/2,cy=y+h/2;
 const slant='َِ'.includes(w.text[p])&&b>820;
 const deg=slant?-Math.atan2(h-105,b)*180/Math.PI:0;
 const rx=slant?Math.hypot(b,h)/2+80:b*.58+82;
 const ry=slant?168:h*.6+72;
 return '<ellipse transform="rotate('+deg+' '+cx+' '+cy+')" cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"'+(selecting?' fill="#169c7540" stroke="#15785e" stroke-width="27"':'')+'/>';
}
function nearestMark(w,pt,scale){
 const targets=Harakat.targets(w),hit=Harakat.nearest(targets,pt.x,pt.y);
 return hit.dist*scale<22?targets[hit.index].p:null;
}
function renderInk(w,events,onlyVowels=false){
 const [x,y,width,height]=w.box,r=x+width,left=x+85,right=r-85;
 let out='';
 const targets=Harakat.targets(w);
 const low=events.some(v=>v.t===1&&targets.some(t=>t.p===v.p&&t.boxes.some(m=>m[2]+m[4]>y+height-100)));
 for(let e of events){
  if(onlyVowels&&e.t!==1)continue;
  let sw=e.count>1?205:108,color=e.t===4?'#1564ad':e.t===5?'#14715c':'#be3129';
  let floor=Math.max(690,Math.min(1230,y+height+(low?358:223)));
  if(e.t===4&&events.some(v=>v.t===0))floor+=224;
  let path='';
  if(e.t===0)path='<path d="M'+left+' '+floor+'H'+right+'"/>';
  if(e.t===1){
   const target=targets.find(t=>t.p===e.p);if(!target)continue;
   sw=e.count>1?127:76;
   path=target.boxes.map(box=>ring(w,box)).join('');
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
function sample(w,pick=false,mini=false){
 let [x,y,b,h]=w.box;
 const px=Math.min(0,x)-245,py=Math.min(-2150,y-155),bw=Math.max(w.width,x+b)-px+245,bh=Math.max(1380,y+h+180)-py;
 let events=shown?aggregate(history.filter(e=>e.id===w.id)):[];
 return '<svg aria-label="'+safe(w.text)+'" viewBox="'+[px,py,bw,bh].join(' ')+'" xmlns="http://www.w3.org/2000/svg" fill="#1a2520">'+art(w)+(mini?'':renderInk(w,events,pick))+(pick?'<g id="targets">'+Harakat.targets(w).flatMap(t=>t.boxes).map(m=>ring(w,m,true)).join('')+'</g>':'')+'</svg>';
}
function pageArt(){
 let html='<svg viewBox="0 0 31100 52600" xmlns="http://www.w3.org/2000/svg" fill="#171e1b" role="group" aria-label="سورة '+sura()+'">',targets='',ink='';
 for(const w of book[current]){
  const x=w.x+(31100-w.total)/2;
  html+='<g transform="translate('+x+' '+w.y+')">'+art(w)+'</g>';
  if(w.end)continue;
  const transform='translate('+x+' '+w.y+')';
  ink+='<g id="ink'+w.id+'" transform="'+transform+'"></g>';
  
  targets+='<rect class="hit" role="button" tabindex="0" aria-label="'+safe(w.text)+'، '+ref(w)+'" data-key="'+w.id+'" x="'+x+'" y="'+(w.y-2180)+'" width="'+w.width+'" height="3448" rx="160"/>';
 }
 $('page').innerHTML=html+'<g pointer-events="none">'+ink+'</g>'+targets+'</svg>';
 $('page').querySelectorAll('.hit').forEach(node=>{
  const click=()=>{const w=words.get(node.dataset.key);selected=w;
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
 $('p381').className=p===381?'current':'';$('p484').className=p===484?'current':'';
 $('sura').textContent='سورة '+sura();$('pageNo').textContent=ar(p);
 $('juz').textContent=p===381?'الجزء التاسع عشر':'الجزء الخامس والعشرون';
 words=new Map(book[p].filter(t=>!t.end).map(t=>[t.id,t]));
 key='mushaf.qpc1.demo.'+p+'.'+student;
 history=[];redo=[];removed=[];
 try{let old=JSON.parse(localStorage.getItem(key)||'[]');history=(Array.isArray(old)?old:old.active).filter(e=>words.has(e.id));
 removed=(old.removed||[]).filter(e=>words.has(e.id));redo=(old.redo||[]).map(i=>removed[i]).filter(Boolean);local=true}catch{local=false}
 pageArt();refresh();
}
function refresh(){
 let errors=aggregate(history),weak=errors.some(e=>e.t!==5&&e.count>=3);
 for(let [id,w] of words)$('ink'+id).innerHTML=shown?renderInk(w,errors.filter(e=>e.id===id)):'';
 $('weak').hidden=!weak;
 $('total').textContent=ar(history.length);$('counter').textContent=history.length?ar(history.length):'';
 $('undo').disabled=!history.length;$('redo').disabled=!redo.length;
 $('undo').hidden=$('redo').hidden=$('toolPanel').hidden=reader;document.body.classList.toggle('reading',reader);
 $('inspect').hidden=reader;
 $('role').lastElementChild.textContent=reader?'عودة للمعلّم':'عرض الطالب';
 const label=shown?'إخفاء العلامات':'إظهار العلامات';
 $('toggle').title=label;$('toggle').setAttribute('aria-label',label);$('toggle').innerHTML='<i>'+ico(shown?'eye':'closed')+'</i>';
 $('saved').textContent=local?'الحفظ على هذا الجهاز':'التخزين غير متاح';
 $('bottomhint').textContent=!local?'تعذّر الحفظ على هذا الجهاز':!shown?'العلامات مخفية':reader?'المس الكلمة لقراءة ملاحظات المعلّم':history.length?'اضغط مطوّلًا على كلمة معلَّمة لحذف تسجيل.':pin===-1?'المس أي كلمة لتسجيل خطأ أو ملاحظة':hints[pin];
 $('latest').innerHTML='';
 if(!history.length)$('latest').innerHTML='<div class="empty"><i>'+ico('book')+'</i>لا توجد علامات على هذا الوجه بعد</div>';
 else for(const e of history.slice(-2).reverse())$('latest').append(recordRow(e,true));
}
$('undo').onclick=()=>{retract(history.at(-1))};
$('redo').onclick=()=>{restore(redo.at(-1))};
$('role').onclick=()=>{reader=!reader;shown=true;refresh()};
$('toggle').onclick=()=>{shown=!shown;refresh();notify(shown?'العلامات ظاهرة':'العلامات مخفية')};
function dialog(title,html,back=null){
 $('dialogTitle').textContent=title;$('back').disabled=!back;$('back').onclick=back;
 content.innerHTML=html;
 if(!D.open)D.showModal();
 D.scrollTop=0;
 if(selected)document.querySelector('[data-key="'+selected.id+'"]')?.classList.add('selected');
}
$('close').onclick=()=>D.close();
D.onclick=e=>{if(e.target!==D)return;const r=D.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)D.close()};
D.onclose=()=>{selected=null;document.querySelector('.selected')?.classList.remove('selected')};
function card(w,pick=false){
 return '<div class="wordView '+(pick?'pick':'')+'">'+sample(w,pick)+'</div><div class="ref">'+ref(w)+'</div>';
}
function menu(w){
 selected=w;
 const items=history.filter(e=>e.id===w.id);
 const all=[...words.values()], index=all.indexOf(w);
 dialog('تحديد الخطأ',card(w)+'<div class="choices">'+toolButtons()+'</div>'+(w.last?'<button class="rowlink after" id="extra">زيادة بعد آخر كلمة في الآية</button>':'')+(items.length?'<button id="details" class="rowlink">سجلّ الكلمة · '+ar(items.length)+'</button>':''));
 const box=content.querySelector('.wordView');
 for(const step of [-1,1]){
  const neighbour=all[index+step];
  if(!neighbour)continue;
  const b=document.createElement('button'); b.className='adjacent '+(step>0?'next':'prev');
  b.setAttribute('aria-label',step>0?'الكلمة التالية':'الكلمة السابقة');b.innerHTML='<i>'+ico(step>0?'left':'right')+'</i>';
  b.onclick=()=>{document.querySelector('.hit.selected')?.classList.remove('selected');menu(neighbour)};
  box.append(b);
 }
 content.querySelectorAll('.tool').forEach(b=>b.onclick=()=>act(w,+b.dataset.t));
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
 const done=new Set(history.filter(e=>e.t===1&&e.id===w.id).map(eventPosition));
 dialog('تحديد الحركة',card(w,true)+'<p class="helptext">المس الحركة في الكلمة المكبّرة أو اختر اسمها.'+(w.text.includes('ٰٓ')?' الألف الصغيرة والمدّ علامة واحدة.':w.text.includes('ّ')?' الشدّة وحركتها علامة واحدة.':'')+'</p><div class="chips">'+Harakat.targets(w).map(({p})=>'<button data-pos="'+p+'" class="'+(done.has(p)?'done':'')+'">'+markName(w,p)+(done.has(p)?'<small>· مسجّلة</small>':'')+'</button>').join('')+'</div>',()=>menu(w));
 content.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>record(w,1,+b.dataset.pos));
 const svg=content.querySelector('.wordView svg');
 svg.onclick=e=>{
  const matrix=svg.getScreenCTM(),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  const position=nearestMark(w,pt,matrix.a);
  if(position!==null)record(w,1,position);
  else content.querySelector('.helptext').textContent='اختر إحدى الحركات المظلّلة أو اضغط اسمها أدناه.';
 };
}
function note(w,t){
 const taj=t===4;
 dialog(taj?'تصحيح التجويد':'ملاحظة للطالب',card(w)+(taj?'<div class="chips">'+GROUPS.map(v=>'<button>'+v+'</button>').join('')+'</div>':'')+
 '<textarea maxlength="400" rows="3" aria-label="الملاحظة" placeholder="'+(taj?'أضف توضيحًا للطالب (اختياري)':'اكتب ملاحظتك هنا')+'"></textarea><button class="primary" id="submit">حفظ '+(taj?'التصحيح':'الملاحظة')+'</button>',()=>menu(w));
 const input=content.querySelector('textarea');
 for(const b of content.querySelectorAll('.chips button'))b.onclick=()=>{
  let on=b.classList.contains('chosen');content.querySelector('.chosen')?.classList.remove('chosen');if(!on)b.classList.add('chosen')
 };
 $('submit').disabled=!taj;input.oninput=()=>$('submit').disabled=!taj&&!input.value.trim();
 $('submit').onclick=()=>record(w,t,0,content.querySelector('.chosen')?.textContent||'',input.value.trim());
}
// A hold opens a choice. Only a separate tap can retract a recording.
const noteRows=new WeakMap();
function deletionTarget(node){
 if(reader||!node?.closest||node.closest('.change'))return null;
 const row=node.closest('.record');
 if(row){
  const {entry,filter}=noteRows.get(row)||{};
  if(!history.includes(entry))return null;
  return {id:entry.id,entry,filter,fromLog:row.tagName==='ARTICLE',node:row};
 }
 const hit=node.closest('#page .hit');
 if(!hit||!shown||D.open)return null;
 const id=hit.dataset.key;
 return history.some(e=>e.id===id)?{id,node:hit}:null;
}
function deleteOptions(target){
 if(reader)return;
 const word=words.get(target.id);
 const matches=history.filter(e=>e.id===target.id&&(!target.entry||e===target.entry)).reverse();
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
 const w=words.get(e.id),item=document.createElement(short?'button':'article');item.className='record';
 if(!reader&&!inactive&&!choosing)noteRows.set(item,{entry:e,filter});
 const time=new Date(e.time).toLocaleString('ar-EG',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
 item.innerHTML=sample(w,false,true)+'<div class="body"><strong>'+safe(description(e))+'</strong><small>'+time+'</small>'+(e.note&&!short?'<p>'+safe(e.note)+'</p>':'')+'</div>';
 if(!short){const a=document.createElement('small');a.textContent=ref(w);item.querySelector('.body').append(a)}
 if(!short&&!reader){
  const b=document.createElement('button');b.className='change';
  b.textContent=inactive?'استعادة':'حذف';
  b.onclick=()=>{
   if(!inactive){deleteOptions({id:e.id,entry:e,filter,fromLog:true});return}
   const y=D.scrollTop;restore(e);showHistory(filter,true);D.scrollTop=y;
  };
  item.append(b);
 }
 if(short)item.onclick=()=>{selected=w;showHistory(w)};
 return item;
}
function showHistory(w,archive=false){
 const items=history.filter(e=>!w||e.id===w.id).reverse();
 dialog(w?'سجلّ الكلمة':'سجلّ الوجه · '+ar(current),(w?card(w):'')+'<p class="helptext">'+studentName()+' · '+(items.length?'عدد التسجيلات '+ar(items.length):'لا توجد تسجيلات')+'</p>',w&&!reader?()=>menu(w):null);
 const cancelled=removed.filter(e=>!w||e.id===w.id).reverse();
 if(!reader&&cancelled.length){
   const b=document.createElement('button');b.className='rowlink';
   b.textContent=archive?'العودة إلى التسجيلات':'التسجيلات الملغاة ('+ar(cancelled.length)+')';
   b.onclick=()=>showHistory(w,!archive);content.append(b);
 }else archive=false;
 for(const e of archive?cancelled:items)content.append(recordRow(e,false,w,archive));
}
$('viewLog').onclick=$('mobileLog').onclick=()=>showHistory();
$('help').onclick=$('more').onclick=$('mobileMore').onclick=()=>dialog('مصحف المعلّم','<div class="about"><h3>كيف تسجّل الخطأ؟</h3><p>المس الكلمة ثم اختر نوع الخطأ. للتصحيح السريع اختر أداة قبل لمس الكلمة. تبقى الأداة مثبّتة حتى تضغطها مجدّدًا أو تعود إلى الاختيار التلقائي.</p><p>للنسيان اختر أول كلمة نسيها الطالب، وللزيادة اختر الكلمة التي تلت ما زاده. في آخر كلمة من الآية يمكنك تسجيل زيادة بعدها.</p><p>تُحسب الشدّة وحركتها علامة واحدة، وكذلك الألف الصغيرة والمدّ فوقها. المس أيّ جزء منهما لتسجيل الخطأ. عند تكرار الخطأ نفسه تصبح العلامة عريضة. في المرة الثالثة يُصنّف الوجه ضعيفًا. اضغط «تراجع» لإلغاء آخر تسجيل للطالب في هذا الوجه، أو اضغط مطوّلًا على الكلمة المعلَّمة أو الملاحظة ثم اختر «حذف». يمكنك أيضًا حذف تسجيل من السجلّ. يمكنك استعادتها من التسجيلات الملغاة.</p><h3>نسخة تجريبية · حفص عن عاصم</h3><p>الوجهان ٣٨١ و٤٨٤ من مصحف المدينة. مواضع الحركات تجريبية وتحتاج مراجعة المعلّم. الطلاب افتراضيون، ويُحفظ السجل في هذا المتصفّح فقط. عرض الطالب للمعاينة على الجهاز نفسه.</p><h3>المصادر</h3><p>خطوط مصحف المدينة لمجمع الملك فهد لطباعة المصحف الشريف عبر <a href="https://github.com/nuqayah/qpc-fonts">QPC V1</a>، وبيانات الكلمات من <a href="https://quran.com">Quran.com</a>. خط الواجهة <a href="Noto-License.txt">Noto Sans Arabic</a>.</p></div>');
async function start(){
 choose(-1);$('kid').disabled=true;
 try{
  await Promise.all([381,484].map(async p=>{let response=await fetch(p+'.json');if(!response.ok)throw Error('page');book[p]=await response.json()}));
  for(let p of [381,484])$('p'+p).onclick=()=>{if(current!==p)load(p)};
  $('kid').disabled=false;$('kid').onchange=()=>load(current);load(current);
 }catch(e){$('page').innerHTML='<div class="waiting">تعذّر تحميل الصفحة. <button class="link" onclick="location.reload()">أعد المحاولة</button></div>';console.error(e)}
}
start();
