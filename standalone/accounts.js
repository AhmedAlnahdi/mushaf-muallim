(()=>{
 const native=window.fetch.bind(window);
 window.fetch=async(...args)=>{
  const response=await native(...args);
  if(response.status===401&&response.url.startsWith(location.origin+'/api/')){
   document.documentElement.hidden=true;
   location.replace('/');
  }
  return response;
 };
 async function api(path,body){
  const r=await fetch('/api/'+path,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(r.status===409&&path==='teacher'&&body?.action==='add')throw Error('هذا الاسم مستخدم. أضف اسم العائلة للتمييز بين المعلّمين.');
  if(!r.ok)throw Error(r.status===409?'تغيّرت البيانات أو المصحف غير فارغ. حدّث الصفحة.':'تعذّر تنفيذ الطلب. تحقّق من البيانات والاتصال.');
  return r.json();
 }
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 addEventListener('DOMContentLoaded',()=>{
  const el=id=>document.getElementById(id);
  const panel=el('staff'),body=el('staffBody'),error=panel.querySelector('output');
  let id;
  async function check(){
   try{
    const me=await api('session');
    if(id&&me.id!==id)return location.replace('/');
    id=me.id;
    el('teachers').hidden=!me.admin;
   }catch{}
  }
  check();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  setInterval(()=>{if(!document.hidden&&!el('circle').hidden)check()},60000);
  el('signout').onclick=async()=>{
   try{
    if(Object.keys(localStorage).some(k=>k.startsWith('muallim.outbox.v1.'+id+'.'))&&!confirm('لديك علامات لم تُرفع بعد. ستبقى على الجهاز حتى تدخل بالحساب نفسه. هل تتابع؟'))return;
    await api('logout',{});location.replace('/');
   }catch{alert('تعذّر تسجيل الخروج. تحقّق من الاتصال وحاول مجددًا.')}
  };
  el('closeStaff').onclick=()=>panel.close();
  panel.onclose=()=>{body.replaceChildren();el('restoreFile').value='';error.textContent=''};
  const run=fn=>async e=>{
   const button=e.currentTarget;
   error.textContent='';button.disabled=true;
   try{await fn()}catch(err){error.textContent=err.message}finally{button.disabled=false}
  };
  async function manage(action,teacher){
   const name=teacher?.name||el('staffName').value.trim();
   if(!name)throw Error('أدخل اسم المعلّم.');
   const task=action==='reset'?'تغيير رمز':'إلغاء وصول';
   if(teacher&&!confirm(task+' «'+name+'»؟ سيُلغى رمزه الحالي وتُغلق جلساته عند الاتصال. تبقى علاماته محفوظة.'))return;
   const result=await api('teacher',{action,id:teacher?.id,name:el('staffName')?.value});
   if(!panel.open)return;
   if(!result.code)return render();
   body.innerHTML='<p>انسخ الرمز الآن وأرسله للمعلّم على انفراد مع رابط الموقع. لن يظهر الرمز مرة أخرى، ويظل صالحًا حتى تغييره أو إلغائه.</p><input readonly dir="ltr" aria-label="رمز المعلّم"><button>نسخ الرمز</button>';
   const input=body.querySelector('input');
   const title=document.createElement('strong');
   title.textContent='رمز الدخول الخاص بالمعلّم '+name;
   body.prepend(title);
   const back=document.createElement('button');
   back.textContent='العودة للقائمة';
   back.onclick=run(render);
   body.append(back);
   input.value=result.code;
   body.querySelector('button').onclick=async e=>{
    const b=e.currentTarget;
    input.select();
    try{await navigator.clipboard.writeText(input.value);b.textContent='تم النسخ'}catch{b.textContent='انسخ النص المحدد'}
   };
  }
  async function render(){
   body.textContent='جارٍ التحميل…';
   const {teachers}=await api('teacher');
   if(!panel.open)return;
   body.innerHTML='<p>يستطيع كل معلّم فتح مصاحف جميع طلاب الحلقة وتسجيل ملاحظاته.</p><label>اسم المعلّم الجديد<input id="staffName" maxlength="60" autocomplete="off"></label><button id="addTeacher">إضافة معلّم وإنشاء رمز</button>';
   el('addTeacher').onclick=run(()=>manage('add'));
   for(const teacher of teachers){
    const row=document.createElement('div');
    row.className='staffRow';
    row.innerHTML='<strong></strong><button>تغيير الرمز</button><button data-danger>إلغاء الوصول</button>';
    row.querySelector('strong').textContent=teacher.name;
    const [reset,revoke]=row.querySelectorAll('button');
    reset.onclick=run(()=>manage('reset',teacher));
    revoke.onclick=run(()=>manage('revoke',teacher));
    body.append(row);
   }
  }
  el('teachers').onclick=run(()=>{panel.showModal();return render()});
  el('restoreNow').onclick=run(async()=>{
   const file=el('restoreFile').files[0];
   if(!file||file.size>1500000)throw Error('اختر ملفًا لا يتجاوز ١٫٥ ميغابايت.');
   let data;
   try{data=JSON.parse(await file.text())}catch{throw Error('ملف غير صالح.')}
   if(data?.format!=='muallim-v1')throw Error('اختر نسخة مصاحف الطلاب.');
   if(confirm('استيراد '+data.students.length+' طالبًا و'+data.marks.length+' سجلًا؟')){
    await api('import',data);location.replace('/');
   }
  });
 });
})();
