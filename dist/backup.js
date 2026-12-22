'use strict';
const reviewStorageKey='muallim.review.qpc1.1';
function prepareBackup(data){
 const box=document.getElementById('backupText'),status=document.getElementById('copyStatus');
 box.value=JSON.stringify(data);
 status.textContent='';
 document.getElementById('copyBackup').onclick=async()=>{
  box.focus();box.select();
  try{
   await navigator.clipboard.writeText(box.value);
   status.textContent='نُسخت المراجعة. الصق النص في ملف خاص واحفظه.';
  }catch{
   box.focus();box.select();
   status.textContent='النص محدّد. اختر نسخ أو اضغط Ctrl+C أو ⌘C.';
  }
 };
}
