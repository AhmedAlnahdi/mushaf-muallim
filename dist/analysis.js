'use strict';
(()=>{
 if(!copies.active)return;
 const panel=$('analysis'),form=$('reportFilters'),fields=form.elements;
 const chosen=new Set(),batch=30;
 let limit=batch,exam=false,groups=[],matching=[],lexicon={},wordRequest,revision=-1;
 const day=t=>{
  const date=new Date(Number(t)+10800000);
  return t&&Number.isFinite(+date)?date.toISOString().slice(0,10):'';
 };
 const part=p=>catalogue.parts.findLastIndex(start=>start<=p);
 const list=n=>Array.from({length:n},(_,i)=>i+1);
 const options=(name,items)=>{
  const input=fields[name];
  input.add(new Option('الكل',''));
  items.forEach(([value,label])=>input.add(new Option(label,value)));
 };
 function prepare(){
  if(fields.juz.length)return;
  options('juz',list(30).map(i=>[i,ar(i)]));
  options('sura',catalogue.names.slice(1).map((name,i)=>[i+1,name]));
  options('page',list(604).map(i=>[i,ar(i)]));
  options('kind',kinds.map((t,i)=>[i,t]));
 }
 function group(rows){
  const map=new Map();
  for(const e of rows){
   const key=JSON.stringify([e.page,e.id,e.t,e.p??0,e.topic||'',e.t===5?(e.note||'').normalize('NFC').trim().replace(/\s+/gu,' '):e.t===6?e.uid||e.ink:'']);
   let item=map.get(key);
   if(!item){
    item={...e,key,count:0,authors:new Set(),time:0};
    map.set(key,item);
   }
   item.count++;
   if(e.author)item.authors.add(e.author);
   item.time=Math.max(item.time,e.time||0);
  }
  return [...map.values()].sort((a,b)=>b.count-a.count||a.page-b.page||a.id.localeCompare(b.id,'en',{numeric:true}));
 }
 function totals(items,key){
  const counts=new Map();
  for(const item of items){
   const id=key(item);
   counts.set(id,(counts.get(id)||0)+item.count);
  }
  return counts;
 }
 const top=counts=>[...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,3);
 function grid(numbers,counts,attr,label){
  const max=Math.max(...counts.values(),1);
  return '<div class="reportGrid">'+numbers.map(n=>{
   const value=counts.get(n)||0;
   const level=value?Math.ceil(value*4/max):0;
   return '<button data-'+attr+'="'+n+'" class="level'+level+'" aria-label="'+label+' '+ar(n)+'، عدد العلامات '+ar(value)+'"><b>'+ar(n)+'</b><small>'+ar(value)+'</small></button>';
  }).join('')+'</div>';
 }
 function rank(counts,attr,label){
  return top(counts).map(([n,count])=>'<button data-'+attr+'="'+n+'">'+label+' '+ar(n)+'<b>'+ar(count)+'</b></button>').join('');
 }
 function charts(){
  const pages=totals(groups,e=>e.page),parts=totals(groups,e=>part(e.page)),types=totals(groups,e=>e.t);
  const total=groups.reduce((s,e)=>s+e.count,0);
  const stats=[[total,'العلامات'],[pages.size,'الصفحات المعلّمة'],[groups.filter(g=>g.count>1).length,'علامات متكررة']];
  let html='<div class="reportStats">'+stats.map(([v,k])=>'<div><b>'+ar(v)+'</b>'+k+'</div>').join('')+'</div>';
  html+='<p class="reportHint">الأعداد للعلامات المسجّلة فقط. الصفر لا يعني إتقان الصفحة. تُعدّ العلامة متكرّرة إذا سُجّلت أكثر من مرة في الموضع نفسه وبالنوع والتفاصيل نفسها.</p>';
  const j=+fields.juz.value;
  const numbers=j?list((catalogue.parts[j+1]||605)-catalogue.parts[j]).map(n=>n+catalogue.parts[j]-1):list(30);
  html+='<section><div class="reportInfo"><h3>'+(j?'صفحات الجزء '+ar(j):'توزيع العلامات حسب الجزء')+'</h3>'+
   (j?'<button data-juz="">كل الأجزاء</button>':'')+'</div><p class="reportHint">'+(j?'اضغط الصفحة لفتحها':'اضغط الجزء لعرض صفحاته')+' · العدد أسفل الرقم، واللون الأغمق للأكثر علامات</p>'+
   grid(numbers,j?pages:parts,j?'page':'juz',j?'صفحة':'جزء')+'</section>';
  if(!total)return html+'<p class="reportEmpty">لا توجد علامات ضمن هذا النطاق.</p>';
  html+='<div class="reportSplit"><section><h3>أنواع العلامات</h3>'+[...types].sort((a,b)=>b[1]-a[1]).map(([t,n])=>
   '<button class="reportBar" data-kind="'+t+'">'+kinds[t]+'<span><i style="width:'+100*n/total+'%"></i></span><b>'+ar(n)+'</b></button>').join('')+
   '</section><section class="reportRank">'+(j?'':'<h3>أكثر الأجزاء علامات</h3>'+rank(parts,'juz','الجزء'))+'<h3>أكثر الصفحات علامات</h3>'+rank(pages,'page','ص')+'</section></div>';
  return html;
 }
 function row(g,i,print=false){
  const [s,v,w]=g.id.split(':').map(Number);
  const text=lexicon[g.id]||book[g.page]?.find(x=>x.id===g.id)?.text;
  const name=kinds[g.t]+(g.t===3?(g.p===1?' بعد الكلمة':' قبل الكلمة'):g.topic?' · '+safe(g.topic):'');
  const ref=safe(catalogue.names[s])+' · آية '+ar(v)+' · كلمة '+ar(w)+' · ص '+ar(g.page);
  const meta=[day(g.time),...(print?[]:g.authors)].filter(Boolean).map(safe).join(' · ');
  const label='<span><strong>'+ref+'</strong><span>'+(text?safe(text)+' · ':'')+name+'</span>'+
   (!print&&g.note?'<span>'+safe(g.note)+'</span>':'')+'<small>'+meta+'</small></span><b>× '+ar(g.count)+'</b>';
  if(print)return '<div class="reportRow">'+label+'</div>';
  return '<div class="reportRow"><input type="checkbox" data-select="'+i+'" aria-label="اختيار '+ref+'" '+(chosen.has(g.key)?'checked':'')+'><button data-open="'+i+'">'+label+'</button></div>';
 }
 function rows(){
  matching=exam?groups.filter(g=>chosen.has(g.key)):groups;
  $('reportRows').innerHTML=matching.slice(0,limit).map((g,i)=>row(g,i)).join('')||
   (exam?'<p class="reportEmpty">لا توجد مواضع مختارة ضمن التصفية الحالية.</p>':'');
  $('moreRows').hidden=matching.length<=limit;
  $('placesTitle').textContent=exam?'مواضع الاختبار':'مواضع المراجعة';
  $('examOnly').textContent=exam?'جميع المواضع':'الاختبار ('+ar(groups.filter(g=>chosen.has(g.key)).length)+')';
  $('clearExam').hidden=!chosen.size;
  $('reportPrint').disabled=!matching.length;
 }
 function status(){
  $('reportName').textContent=studentName();
  $('reportStatus').textContent=shared.enabled?$('syncState').textContent:'على هذا الجهاز';
 }
 function render(reset=false){
  status();
  if(reset)limit=batch;
  const {juz,sura,page,kind,from,until}=Object.fromEntries(new FormData(form));
  const all=copies.activeMarks();
  if(chosen.size){
   const valid=new Set(group(all).map(g=>g.key));
   for(const key of chosen)if(!valid.has(key))chosen.delete(key);
  }
  const invalid=from&&until&&from>until;
  groups=invalid?[]:group(all.filter(e=>
   (!juz||part(e.page)===+juz)&&(!sura||chapterOf(e)===+sura)&&(!page||e.page===+page)&&
   (kind===''||e.t===+kind)&&(!from||day(e.time)>=from)&&(!until||day(e.time)&&day(e.time)<=until)));
  $('reportCharts').innerHTML=invalid?'<p class="reportEmpty">تاريخ البداية بعد تاريخ النهاية.</p>':charts();
  rows();
 }
 async function jump(p,id){
  panel.close();
  await navigate(p);
  if(current!==p||!id)return;
  shown=true;refresh();
  const hit=$('page').querySelector('.hit[data-key="'+CSS.escape(id)+'"]');
  if(!hit)return;
  hit.scrollIntoView({block:'nearest'});
  hit.classList.add('reportFocus');
  setTimeout(()=>hit.classList.remove('reportFocus'),3600);
 }
 $('analyze').onclick=()=>{
  prepare();render();panel.showModal();
  if(!wordRequest&&shared.enabled)wordRequest=fetch('pages/words.json').then(r=>r.json()).then(data=>{
   lexicon=data;if(panel.open)rows();
  }).catch(()=>{wordRequest=null});
 };
 $('reportClose').onclick=()=>panel.close();
 form.onchange=()=>render(true);
 form.onsubmit=e=>e.preventDefault();
 $('reportReset').onclick=()=>{form.reset();exam=false;render(true)};
 $('examOnly').onclick=()=>{exam=!exam;limit=batch;rows()};
 $('clearExam').onclick=()=>{chosen.clear();exam=false;rows()};
 $('moreRows').onclick=()=>{limit+=batch;rows()};
 $('reportRows').onchange=e=>{
  const item=matching[e.target.dataset.select];
  if(!item)return;
  if(e.target.checked)chosen.add(item.key);else chosen.delete(item.key);
  rows();
 };
 $('reportRows').onclick=e=>{
  const b=e.target.closest('[data-open]');
  if(b){const g=matching[b.dataset.open];jump(g.page,g.id)}
 };
 $('reportCharts').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const {juz,page,kind}=b.dataset;
  if(page)return jump(+page);
  if(juz!==undefined)fields.juz.value=juz;
  if(kind!==undefined)fields.kind.value=kind;
  render(true);
 };
 window.addEventListener('muallim-sync',e=>{
  if(panel.open){
   if(e.detail!==revision)render();else status();
  }
  revision=e.detail;
 });
 window.addEventListener('storage',()=>{if(panel.open&&!shared.enabled)render()});
 function paper(){
  if(!panel.open)return;
  const filters=[...form.elements].filter(f=>f.value).map(f=>f.parentElement.firstChild.textContent+' '+(f.selectedOptions?.[0]?.text||f.value));
  $('reportPaper').innerHTML='<h2>مصحف المعلّم · '+(exam?'مواضع الاختبار':'تحليل الأخطاء')+'</h2><h3>'+safe(studentName())+' · <bdi>'+day(Date.now())+'</bdi>'+'</h3><p>'+safe(filters.join(' · ')||'المصحف كاملًا')+' · '+safe($('reportStatus').textContent)+'</p>'+
   (exam?'':charts())+'<h3>'+(exam?'المواضع المختارة':'مواضع المراجعة')+' · '+ar(matching.length)+'</h3>'+matching.map((g,i)=>row(g,i,true)).join('');
 }
 $('reportPrint').onclick=()=>{paper();window.print()};
 window.addEventListener('beforeprint',paper);
 window.addEventListener('afterprint',()=>$('reportPaper').replaceChildren());
 panel.addEventListener('close',()=>$('reportPaper').replaceChildren());
})();
