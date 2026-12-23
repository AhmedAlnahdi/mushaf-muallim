'use strict';
const $=id=>document.getElementById(id),ar=n=>Number(n).toLocaleString('ar-EG',{useGrouping:false});
const number=s=>Number(s.trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
const storageKey='muallim.similar.1',verdicts={y:'متشابه',n:'ليس متشابهًا','?':'مؤجّل'};
const validId=s=>/^\d{1,3}:\d{1,3}~\d{1,3}:\d{1,3}$/.test(s);
const shared=location.pathname.startsWith('/api/');
let answers={},added=[],data,index,sizes,page=1,item=null,whole=false,timer,turn=0,blocked=false;
const keyOf=x=>x[0]+'~'+x[1];
const settled=k=>['y','n'].includes(answers[k]?.[0]);
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),1900)}
function persist(){
 if(blocked)return false;
 try{localStorage.setItem(storageKey,JSON.stringify({page,answers,added}));return true}
 catch{$('error').textContent='تعذّر الحفظ في المتصفح. انسخ النتائج قبل المغادرة.';return false}
}
// Accept only the known shape, both from storage and from pasted text.
function parse(raw){
 const d=JSON.parse(raw),out={answers:{},added:[]};
 if(!d||typeof d.answers!=='object'||!Array.isArray(d.added))throw Error();
 for(const [k,a] of Object.entries(d.answers)){
  if(!validId(k)||!Array.isArray(a)||!Object.hasOwn(verdicts,a[0])&&a[0]!==''||typeof(a[1]??'')!=='string'||(a[1]??'').length>200)throw Error();
  out.answers[k]=[a[0],a[1]??''];
 }
 for(const k of d.added){if(!validId(k))throw Error();out.added.push(k)}
 out.page=Number.isInteger(d.page)&&d.page>=1&&d.page<=604?d.page:1;
 return out;
}
const all=()=>$('showSure').checked?[...data.review,...data.sure].sort((a,b)=>a[2]-b[2]||a.order-b.order):data.review;
const onPage=()=>all().filter(x=>x[2]===page);
const placeName=id=>{const [s,v]=id.split(':').map(Number);return index.suras[s]+' '+ar(v)};
function summary(){
 const n=data.review.filter(x=>settled(keyOf(x))).length,total=data.review.length;
 $('progress').max=total;$('progress').value=n;
 $('rate').textContent=n===total?'اكتملت المراجعة · '+ar(total):'راجعت '+ar(n)+' من '+ar(total);
 $('nextOpen').hidden=n===total;
}

// --- Words, drawn from the same outlines as the Mushaf page ---
const pages=new Map();
function loadPage(p){
 if(!pages.has(p)){
  const job=(async()=>{
   const response=await fetch('pages/'+p+'.gz?v=2');
   if(!response.ok)throw Error();
   const bytes=new Uint8Array(await response.arrayBuffer()),stream=new Blob([bytes]).stream();
   return new Response(bytes[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
  })();
  job.catch(()=>pages.delete(p));
  pages.set(p,job);
  if(pages.size>12)pages.delete(pages.keys().next().value);
 }
 return pages.get(p);
}
async function verseWords(id,p){
 const found=new Map(),take=async n=>{
  let any=false;
  for(const w of await loadPage(n))if(!w.end&&w.id.startsWith(id+':')){found.set(+w.id.split(':')[2],w);any=true}
  return any;
 };
 await take(p);
 for(let n=p-1;n>=1&&!found.has(1)&&await take(n);)n--;
 // The last word of a verse is flagged, so continue only when it is on a later page.
 for(let n=p+1;n<=604&&![...found.values()].some(w=>w.last)&&await take(n);)n++;
 return [...found].sort((a,b)=>a[0]-b[0]).map(([,w])=>w);
}
const letters=s=>s.replace(/ٰ/g,'ا').normalize('NFC').replace(/[آأإٱ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
 .normalize('NFD').replace(/[^\u0621-\u064A]/g,'').replace(/ـ/g,'').replace(/ا+/g,'ا');
// Tanween shapes, a first-letter shadda and pause signs follow the neighbouring word, not the wording.
const vowels=s=>s.normalize('NFD').replace(/ٗ/g,'ً').replace(/ٖ/g,'ٍ').replace(/ٞ/g,'ٌ').replace(/َۢ/g,'ً').replace(/ُۢ/g,'ٌ').replace(/ِۢ/g,'ٍ')
 .replace(/^([^\u064B-\u0652]*)ّ/,'$1').replace(/[^\u0621-\u063A\u0641-\u0651]/g,'');
function match(a,b){
 const x=a.map(w=>letters(w.text)),y=b.map(w=>letters(w.text));
 const L=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1)),pairs=new Map();
 for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)L[i][j]=x[i]===y[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 for(let i=0,j=0;i<x.length&&j<y.length;){
  if(x[i]===y[j])pairs.set(i++,j++);else if(L[i+1][j]>=L[i][j+1])i++;else j++;
 }
 return pairs;
}
function wordArt(w){return '<svg role="img" aria-label="'+w.text+'" viewBox="0 -2250 '+w.width+' 3450" style="width:'+(w.width*47/3450).toFixed(1)+'px"><g fill="#15231f" transform="scale(1 -1)">'+w.path+'</g></svg>'}
function drawVerse(box,list,from,to,kind){
 const start=whole?0:Math.max(0,from-3),end=whole?list.length-1:Math.min(list.length-1,to+3);
 box.innerHTML=(start?'<span class="dots">…</span>':'')+list.slice(start,end+1).map((w,k)=>{
  const i=start+k;
  return '<span class="word '+(i<from||i>to?'outside':kind(i))+'">'+wordArt(w)+'</span>';
 }).join('')+(end<list.length-1?'<span class="dots">…</span>':'');
 return start>0||end<list.length-1;
}
async function drawPair(){
 const id=++turn,x=item;
 $('textA').textContent=$('textB').textContent='…';
 try{
  const [a,b]=await Promise.all([verseWords(x[0],x[2]),verseWords(x[1],x[3])]);
  if(id!==turn)return;
  const [a0,a1,b0,b1]=x[4].map(n=>n-1);
  const pairs=match(a.slice(a0,a1+1),b.slice(b0,b1+1)),left=new Map(),right=new Map();
  for(const [i,j] of pairs){
   const kind=vowels(a[a0+i].text)===vowels(b[b0+j].text)?'':'voweled';
   left.set(a0+i,kind);right.set(b0+j,kind);
  }
  const cutA=drawVerse($('textA'),a,a0,a1,i=>left.get(i)??'changed'),cutB=drawVerse($('textB'),b,b0,b1,i=>right.get(i)??'changed');
  $('whole').hidden=!whole&&!cutA&&!cutB;
  $('whole').textContent=whole?'عرض موضع التشابه فقط':'عرض الآيتين كاملتين';
 }catch{if(id===turn){$('textA').textContent='تعذّر تحميل الآيتين. تحقّق من الاتصال.';$('textB').textContent=''}}
}
function show(x){
 item=x||null;whole=false;turn++;
 $('card').hidden=!item;$('empty').hidden=!!item;
 $('back').href=(shared?'/':'./')+'?debug=all&page='+page;
 $('pageInput').value=ar(page);$('prev').disabled=page===1;$('next').disabled=page===604;
 summary();persist();
 if(!item){
  $('empty').textContent='لا توجد متشابهات تحتاج مراجعتك في هذا الوجه.';
  return;
 }
 const list=onPage(),a=answers[keyOf(item)];
 $('where').textContent='الموضع '+ar(list.indexOf(item)+1)+' من '+ar(list.length)+' في هذا الوجه';
 $('state').textContent=verdicts[a?.[0]]||(item.sure?'مؤكّد تلقائيًا':'بانتظار قرارك');
 $('nameA').textContent=placeName(item[0])+' · ص '+ar(item[2]);
 $('nameB').textContent=placeName(item[1])+' · ص '+ar(item[3]);
 $('note').value=a?.[1]||'';
 $('undo').disabled=!a;
 for(const b of document.querySelectorAll('[data-verdict]'))b.setAttribute('aria-pressed',String(a?.[0]===b.dataset.verdict));
 drawPair();
}
function openPage(p,x){
 if(!Number.isInteger(p)||p<1||p>604){$('pageInput').value=ar(page);return toast('أدخل رقمًا من ١ إلى ٦٠٤')}
 page=p;
 const list=onPage();
 show(x||list.find(x=>!answers[keyOf(x)]?.[0]&&!x.sure)||list[0]);
}
function move(step){
 const list=all(),i=list.indexOf(item),x=list[i+step];
 if(x)openPage(x[2],x);else toast(step>0?'هذا آخر موضع':'هذا أول موضع');
}
// After a decision continue with the next undecided place, even on a later page.
function advance(){
 const list=all(),i=list.indexOf(item),open=x=>!answers[keyOf(x)]?.[0]&&!x.sure;
 const x=list.slice(i+1).find(open);
 if(!x){show(item);return toast('لا يوجد موضع لاحق بلا قرار')}
 if(x[2]!==page)toast('انتقلت إلى الصفحة '+ar(x[2]));
 openPage(x[2],x);
}
for(const b of document.querySelectorAll('[data-verdict]'))b.onclick=()=>{
 const k=keyOf(item),before=answers[k];
 answers[k]=[b.dataset.verdict,$('note').value.trim()];
 if(!persist()){if(before)answers[k]=before;else delete answers[k];return}
 advance();
};
$('note').oninput=()=>{
 const k=keyOf(item),note=$('note').value,state=answers[k]?.[0]||'';
 if(state||note.trim())answers[k]=[state,note];else delete answers[k];
 $('undo').disabled=!answers[k];persist();
};
$('undo').onclick=()=>{delete answers[keyOf(item)];show(item)};
$('before').onclick=()=>move(-1);$('after').onclick=()=>move(1);
$('whole').onclick=()=>{whole=!whole;drawPair()};
$('jump').onsubmit=e=>{e.preventDefault();$('pageInput').blur();openPage(number($('pageInput').value))};
$('pageInput').onfocus=e=>e.target.select();
$('prev').onclick=()=>openPage(page-1);$('next').onclick=()=>openPage(page+1);
$('nextOpen').onclick=()=>{
 const x=data.review.find(x=>!answers[keyOf(x)]?.[0])||data.review.find(x=>!settled(keyOf(x)));
 if(x)openPage(x[2],x);
};
$('showSure').onchange=()=>{const list=onPage();show(list.includes(item)?item:list[0])};

// --- Pairs the comparison missed ---
function drawAdded(){
 $('added').replaceChildren(...added.map(k=>{
  const row=document.createElement('div'),b=document.createElement('button'),[x,y]=k.split('~');
  row.className='addedRow';row.append(placeName(x)+' ↔ '+placeName(y),b);
  b.textContent='حذف';b.onclick=()=>{added=added.filter(z=>z!==k);persist();drawAdded()};
  return row;
 }));
}
$('add').onsubmit=e=>{
 e.preventDefault();
 const place=n=>{const s=Number($('sura'+n).value),v=number($('aya'+n).value);return Number.isInteger(v)&&v>=1&&v<=sizes[s]?[s,v]:null};
 const list=[place('A'),place('B')];
 if(list.includes(null))return toast('تحقّق من رقم الآية في السورة');
 list.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const [a,b]=list.map(x=>x.join(':')),k=a+'~'+b;
 if(a===b)return toast('اختر آيتين مختلفتين');
 const twin=g=>g.some(m=>m[0]===a)&&g.some(m=>m[0]===b);
 if(added.includes(k)||data.sure.some(x=>keyOf(x)===k)||data.same.some(twin))return toast('هذا المتشابه موجود في القائمة');
 const waiting=data.review.find(x=>keyOf(x)===k);
 if(waiting){openPage(waiting[2],waiting);scrollTo(0,0);return toast('هذا الموضع بانتظار قرارك')}
 added.push(k);
 if(!persist()){added.pop();return}
 $('ayaA').value=$('ayaB').value='';drawAdded();toast('أُضيف المتشابه');
};

// --- Results to paste in the conversation ---
$('files').onclick=()=>{
 $('result').value=JSON.stringify({version:data.version,page,answers,added});
 const count=v=>Object.values(answers).filter(a=>a[0]===v).length;
 $('summary').textContent=ar(count('y'))+' متشابه · '+ar(count('n'))+' ليس متشابهًا · '+ar(count('?'))+' مؤجّل · '+ar(added.length)+' مضاف';
 $('fileStatus').textContent='';$('fileDialog').showModal();
};
$('closeFiles').onclick=()=>$('fileDialog').close();
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('result').value);$('fileStatus').textContent='نُسخت النتائج. الصقها في المحادثة.'}
 catch{$('result').focus();$('result').select();$('fileStatus').textContent='النص محدّد. اختر نسخ ثم الصقه في المحادثة.'}
};
$('restore').onclick=()=>{
 try{
  const d=parse($('paste').value),before={answers,added};
  // Decisions already on this device win.
  answers={...d.answers,...answers};added=[...new Set([...added,...d.added])];
  if(!persist()){({answers,added}=before);throw Error()}
  drawAdded();openPage(page);$('paste').value='';$('fileStatus').textContent='استُعيدت النتائج.';
 }catch{$('fileStatus').textContent='تعذّرت قراءة النص. الصق النص كاملًا كما نُسخ.'}
};
(async()=>{
 try{
  const read=async p=>{const r=await fetch(p);if(!r.ok)throw Error();return r.json()};
  [data,index]=await Promise.all([read('check/similar.json?v=1'),read('check/index.json')]);
  sizes=data.sizes;
  data.sure.forEach(x=>{x.sure=true});
  [...data.review,...data.sure].forEach(x=>{const [s,v]=x[0].split(':').map(Number);x.order=s*1000+v});
  data.review.sort((a,b)=>a[2]-b[2]||a.order-b.order);
  for(const n of ['suraA','suraB'])$(n).append(...index.suras.slice(1).map((name,i)=>new Option(name,i+1)));
  try{
   const raw=localStorage.getItem(storageKey);
   if(raw!==null)({page,answers,added}=parse(raw));
  }catch{
   blocked=true;$('error').textContent='تعذّرت قراءة قراراتك المحفوظة. توقّفت المراجعة لحمايتها. أخبرني قبل المتابعة.';return;
  }
  $('files').disabled=false;drawAdded();
  const wanted=Number(new URLSearchParams(location.search).get('page'));
  openPage(Number.isInteger(wanted)&&wanted>=1&&wanted<=604?wanted:page);
 }catch{$('error').textContent='تعذّر تحميل القائمة. حدّث الصفحة للمحاولة مجدّدًا.'}
})();
