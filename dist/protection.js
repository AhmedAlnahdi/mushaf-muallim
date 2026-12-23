'use strict';
const protection=(()=>{
 const $=id=>document.getElementById(id);
 const root='muallim.outbox.v1.';
 let owner=false;
 let acknowledged=0,account='',usage,serial=0,lastWarning=0,replaying=false;
 const prefix=()=>root+account+'.';
 function observe(response){
  const who=response.headers.get('X-Muallim-Account');
  if(who&&account&&account!==who)throw Error('Account changed');
  if(who){
   account=who;
   owner=response.headers.get('X-Muallim-Owner')==='yes';
   $('backups').hidden=!owner;
  }
  if(!owner){$('capacity').hidden=true;return}
  const header=response.headers.get('X-Muallim-Usage');
  if(!header)return;
  usage=JSON.parse(header);
  const level=usage.level;
  $('capacity').hidden=!level||level===acknowledged;
  $('capacity').textContent=level?'تنبيه الاستخدام · '+ar(level)+'٪ · '+(level>=95?'نزّل نسخة الآن':level>=85?'اقتربت من الحدّ':'راجع التفاصيل'):'';
  if(level>lastWarning)notify($('capacity').textContent);
  lastWarning=level;
 }
 function persist(pupil,op){
  try{
   if(!account)return false;
   const key=prefix()+Date.now()+'.'+String(++serial).padStart(8,'0')+'.'+crypto.randomUUID();
   const {optimistic,...body}=op;
   localStorage.setItem(key,JSON.stringify({pupil,body:{...body,account}}));
   op.storageKey=key;
   return true;
  }catch{return false}
 }
 function entries(){
  if(!account)return [];
  return Object.keys(localStorage).filter(k=>k.startsWith(prefix())).sort().map(key=>({key,...JSON.parse(localStorage.getItem(key))}));
 }
 function outstanding(id){
  try{return entries().some(e=>e.pupil===id)}catch{return false}
 }
 function locked(fn){
  return navigator.locks?navigator.locks.request('muallim-outbox',fn):fn();
 }
 async function post(pupil,body){
  const response=await fetch('/api/marks?pupil='+pupil,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  observe(response);
  if(response.status===409)return {limit:true};
  if(!response.ok)throw Error('Sync '+response.status);
  const reply=await response.json();
  if(!reply.ok)throw Error('Missing acknowledgement');
  return reply;
 }
 async function send(pupil,op){
  return locked(async()=>{
   const {storageKey,optimistic,...body}=op;
   if(storageKey&&!localStorage.getItem(storageKey))return {ok:true};
   const result=await post(pupil,{...body,account});
   if(storageKey)localStorage.removeItem(storageKey);
   return result;
  });
 }
 function pendingLabel(){
  try{
   const n=entries().length;
   $('pendingInfo').hidden=!n;
   $('pendingInfo').textContent=n?'علامات بانتظار المزامنة · '+ar(n)+' · إعادة المحاولة':'';
  }catch{$('pendingInfo').hidden=false;$('pendingInfo').textContent='تعذّر الوصول إلى التخزين المحلي'}
 }
 async function replay(){
  if(replaying||!account)return;
  replaying=true;
  pendingLabel();
  try{
   if(!entries().length)return false;
   await locked(async()=>{
    const blocked=new Set();
    for(const {key,pupil,body} of entries()){
     if(blocked.has(pupil))continue;
     try{
      const reply=await post(pupil,body);
      if(reply.limit)notify('بلغ تكرار إحدى العلامات الحدّ الأقصى');
      localStorage.removeItem(key);
     }catch{blocked.add(pupil)}
    }
   });
   return true;
  }finally{replaying=false;pendingLabel()}
 }
 async function download(key){
  const r=await fetch('/api/backups?key='+encodeURIComponent(key),{cache:'no-store'});
  if(!r.ok)throw Error();
  const data=await r.json();
  if(data.format!=='muallim-v1'||!Array.isArray(data.marks)||!Array.isArray(data.students))throw Error();
  if(key==='now')data.pending=entries().map(({pupil,body})=>({pupil,body}));
  saveFile(data,'muallim-'+data.created.slice(0,10)+'.json');
 }
 function saveFile(data,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function report(){
  if(!usage)return '';
  const labels={bytes:'حجم القاعدة',reads:'الصفوف المقروءة',writes:'الصفوف المكتوبة',requests:'طلبات التطبيق'};
  return Object.keys(labels).map(k=>{
   const n=usage.used[k],max=usage.free[k],pct=Math.floor(100*n/max);
   const value=k==='bytes'?ar(Math.ceil(n/1000)/1000)+' / '+ar(max/1000000)+' MB':ar(n)+' / '+ar(max);
   return '<p class="metric"><span>'+labels[k]+'</span><b dir="ltr">'+value+'</b></p><meter min="0" low="70" high="85" optimum="0" max="100" value="'+pct+'"></meter>';
  }).join('');
 }
 async function open(){
  if(!owner)return;
  dialog('النسخ الاحتياطي والاستخدام','<div id="vault"><p>يشمل الملف أسماء الطلاب وجميع العلامات. احتفظ به في مكان خاص.</p><button class="primary" id="exportData">تنزيل نسخة الآن</button><p id="vaultMsg" role="status"></p><div id="daily">جارٍ تحميل النسخ…</div><h3>مؤشرات الاستخدام</h3><div id="metrics"></div><small>تقديرات التطبيق مقارنة بحدود Cloudflare المجانية، وليست فاتورة الاستضافة. تُصفّر العدّادات اليومية عند ٣ صباحًا بتوقيت السعودية.</small></div>');
  const msg=$('vaultMsg'),daily=$('daily'),metrics=$('metrics');
  metrics.innerHTML=report();
  $('exportData').onclick=async()=>{
   try{await download('now');msg.textContent='تم تجهيز الملف. تأكّد من ظهوره في التنزيلات.'}
   catch{msg.textContent='تعذّر تنزيل النسخة الكاملة. تحقّق من الاتصال.'}
  };
  try{
   if(entries().length){
    const b=document.createElement('button');b.className='link';b.textContent='تصدير التغييرات المعلّقة على الجهاز';
    b.onclick=()=>saveFile({format:'muallim-pending-v1',pending:entries()},'pending.json');
    msg.before(b);
   }
  }catch{}
  try{
   const r=await fetch('/api/backups',{cache:'no-store',signal:AbortSignal.timeout(12000)});
   observe(r);
   if(!r.ok)throw Error();
   const {files}=await r.json();
   metrics.innerHTML=report();
   daily.innerHTML='<h3>النسخ التلقائية</h3>';
   if(!files.length)daily.append('لا توجد نسخة محفوظة بعد.');
   for(const f of files){
    const btn=document.createElement('button');
    btn.className='rowlink';
    btn.textContent=new Date(f.time).toLocaleString('ar-EG',{timeZone:'Asia/Riyadh',dateStyle:'medium',timeStyle:'short'})+' · تنزيل';
    btn.onclick=()=>download(f.name).catch(()=>{msg.textContent='تعذّر التنزيل. أعد المحاولة.'});
    daily.append(btn);
   }
  }catch{daily.textContent='تعذّر عرض النسخ المحفوظة. تحقّق من الاتصال.'}
 }
 if(document.documentElement.hasAttribute('data-shared')){
  $('backups').onclick=open;
  $('capacity').onclick=()=>{acknowledged=lastWarning;$('capacity').hidden=true;open()};
  $('pendingInfo').onclick=replay;
 }
 return {observe,persist,replay,send,outstanding,get owner(){return owner}};
})();
