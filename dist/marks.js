'use strict';
// «العلامات»: every sura with its marks underneath, in the order of the Mushaf.
lines.draw='M3 15q3-9 6-6t-1 7q0 4 5-1t6-5q3 0 1 5t2 4';
const kindIcons=[...icons,'draw'],kindOrder=[0,1,2,3,4,5,6];
// Arabic counts: one, two, 3–10, then the singular again.
const plural=(n,[one,two,few,many])=>n===1?one:n===2?two:ar(n)+' '+(n%100>=3&&n%100<=10?few:many);
const markCount=n=>plural(n,['علامة واحدة','علامتان','علامات','علامة']);
const suraCount=n=>plural(n,['سورة واحدة','سورتين','سور','سورة']);
async function focusWord(p,id){
 await navigate(p);
 if(current!==p||!id)return;
 shown=true;refresh();
 const hit=$('page').querySelector('.hit[data-key="'+CSS.escape(id)+'"]');
 if(!hit)return;
 hit.scrollIntoView({block:'nearest'});
 hit.classList.add('reportFocus');
 setTimeout(()=>hit.classList.remove('reportFocus'),3600);
}
function showMarks(all){
 if(!all.length){dialog('علامات '+studentName(),'<p>لا توجد علامات في هذا المصحف بعد.</p>');return}
 const place=e=>e.id.split(':').map(Number);
 const rows=all.map(e=>({...e,at:place(e)})).sort((a,b)=>a.at[0]-b.at[0]||a.at[1]-b.at[1]||a.at[2]-b.at[2]||(a.time||0)-(b.time||0));
 const kindsIn=list=>kindOrder.map(t=>[t,list.filter(e=>e.t===t).length]).filter(([,n])=>n);
 const badge=([t,n])=>'<span class="k'+t+'" title="'+kinds[t]+'"><i>'+ico(kindIcons[t])+'</i>'+ar(n)+'</span>';
 const open=new Set();
 let filter=-1;
 dialog('علامات '+studentName(),'<p class="marksTotal"></p><div class="marksFilter" role="group" aria-label="نوع العلامة"></div><div class="marksList"></div>');
 const box=content.querySelector('.marksList'),bar=content.querySelector('.marksFilter');
 // Load the page outlines only for words that come into view.
 const seen=new IntersectionObserver(items=>{
  for(const {isIntersecting,target} of items)if(isIntersecting){seen.unobserve(target);target.fill()}
 });
 D.addEventListener('close',()=>seen.disconnect(),{once:true});

 // An unusual old position must not hide the word itself.
 const harakaName=(w,p)=>{try{return markName(w,p)}catch{return kinds[1]}};
 function detail(list,w){
  const groups=new Map();
  for(const e of list){
   const p=e.t===1&&w?Harakat.canonical(w.text,e.p):e.p||0;
   const key=JSON.stringify([e.t,e.t===1&&!w?0:p,e.topic||'',e.t===5?(e.note||'').trim():'']);
   const g=groups.get(key);
   if(g)g.count++;else groups.set(key,{...e,p,count:1});
  }
  return [...groups.values()].sort((a,b)=>a.t-b.t).map(e=>{
   const text=e.t===1?(w?harakaName(w,e.p):kinds[1]):e.t===5?(e.note||kinds[5]):description(e);
   return '<span class="mistake k'+e.t+'"><i>'+ico(kindIcons[e.t])+'</i><span>'+safe(text)+'</span>'+(e.count>1?'<b>×'+ar(e.count)+'</b>':'')+'</span>'+
    (e.t!==5&&e.note?'<span class="mistakeNote">'+safe(e.note)+'</span>':'');
  }).join('');
 }
 function wordRow(list){
  const {id,page,at}=list[0],row=document.createElement('button');
  row.className='markRow';
  row.innerHTML='<span class="markWord"></span><span class="markBody"><small>الآية '+ar(at[1])+'</small><span class="mistakes">'+detail(list)+'</span></span>'+ico('left');
  row.onclick=()=>{D.close();focusWord(page,id)};
  row.fill=async()=>{
   const art=row.querySelector('.markWord');
   try{
    await getPage(page);
    const w=book[page].find(w=>w.id===id);
    const events=new Map();
    for(const e of list){
     const p=e.t===1?Harakat.canonical(w.text,e.p):e.p||0,key=[e.t,p,e.t===6?e.ink:''].join();
     events.set(key,{...e,p,count:(events.get(key)?.count||0)+1});
    }
    art.innerHTML=sample(w,false,false,[...events.values()]);
    row.querySelector('.mistakes').innerHTML=detail(list,w);
   }catch{art.textContent='…'}
  };
  seen.observe(row);
  return row;
 }
 function fillSura(body,list){
  let page=0;
  const byWord=new Map();
  for(const e of list){if(!byWord.has(e.id))byWord.set(e.id,[]);byWord.get(e.id).push(e)}
  for(const group of byWord.values()){
   if(group[0].page!==page){
    page=group[0].page;
    const p=page,head=document.createElement('button');
    head.className='markPage';head.innerHTML='<span>صفحة '+ar(p)+'</span><small>'+markCount(list.filter(e=>e.page===p).length)+'</small>';
    head.onclick=()=>{D.close();navigate(p)};
    body.append(head);
   }
   body.append(wordRow(group));
  }
 }
 function draw(){
  seen.disconnect();
  const list=filter<0?rows:rows.filter(e=>e.t===filter),suras=new Map();
  for(const e of list){if(!suras.has(e.at[0]))suras.set(e.at[0],[]);suras.get(e.at[0]).push(e)}
  content.querySelector('.marksTotal').textContent=markCount(list.length)+' في '+suraCount(suras.size);
  for(const b of bar.children)b.setAttribute('aria-pressed',String(+b.dataset.kind===filter));
  box.replaceChildren(...[...suras].map(([s,marks])=>{
   const section=document.createElement('details');
   section.className='markSura';section.open=open.has(s);
   section.innerHTML='<summary><span class="suraName">'+ico('down')+'<b>'+safe(catalogue.names[s])+'</b></span><strong>'+markCount(marks.length)+'</strong><span class="suraKinds">'+kindsIn(marks).map(badge).join('')+'</span></summary><div class="suraMarks"></div>';
   const body=section.lastElementChild,fill=()=>{if(section.open&&!body.childElementCount)fillSura(body,marks)};
   section.ontoggle=()=>{if(section.open)open.add(s);else open.delete(s);fill()};
   fill();
   return section;
  }));
 }
 const present=kindsIn(rows);
 bar.hidden=present.length<2;
 bar.innerHTML='<button data-kind="-1">الكل</button>'+present.map(([t,n])=>'<button data-kind="'+t+'" class="k'+t+'"><i>'+ico(kindIcons[t])+'</i>'+kinds[t]+' '+ar(n)+'</button>').join('');
 for(const b of bar.children)b.onclick=()=>{filter=+b.dataset.kind;draw()};
 // A short list opens in full. Otherwise start with the sura being read.
 const order=[...new Set(rows.map(e=>e.at[0]))],here=new Set(book[current].map(chapterOf));
 if(rows.length<=15)order.forEach(s=>open.add(s));
 else{const own=order.filter(s=>here.has(s));(own.length?own:order.slice(0,1)).forEach(s=>open.add(s))}
 draw();
 if(rows.length>15)box.querySelector('details[open]')?.scrollIntoView({block:'nearest'});
}
