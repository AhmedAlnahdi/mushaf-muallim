'use strict';
// Turn the open page into a picture on this device. Nothing is uploaded by the site.
(()=>{
 if(!copies.active)return;
 const W=1400,edge=60,top=170,ink='#163831',muted='#62746f';
 let address='';
 const release=()=>{if(address)URL.revokeObjectURL(address);address=''};
 const picture=source=>new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Page picture'));
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
 });
 function wrap(g,text,width){
  const lines=[];
  for(const paragraph of text.split('\n')){
   let line='';
   for(const word of paragraph.split(/\s+/u)){
    const next=line?line+' '+word:word;
    if(line&&g.measureText(next).width>width){lines.push(line);line=word}
    else line=next;
   }
   if(line)lines.push(line);
  }
  return lines;
 }
 async function render(){
  const leaf=$('page').querySelector('svg'),copy=leaf.cloneNode(true);
  copy.querySelectorAll('.hit').forEach(node=>node.remove());
  // Web fonts do not load inside an SVG picture, so headings are written on the canvas.
  const titles=[...leaf.querySelectorAll('text')].map(node=>({text:node.textContent,y:+node.getAttribute('y'),m:leaf.getScreenCTM().inverse().multiply(node.getScreenCTM())}));
  copy.querySelectorAll('text').forEach(node=>node.remove());
  const w=W-2*edge,h=Math.round(w*526/311),k=w/31100;
  copy.removeAttribute('style');
  copy.setAttribute('width',w);copy.setAttribute('height',h);
  const fonts=['700 40px arabic','400 30px arabic'];
  const [image]=await Promise.all([picture(new XMLSerializer().serializeToString(copy)),...fonts.map(f=>document.fonts.load(f,'سورة'))]);
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  g.font=fonts[1];
  const notes=aggregate(history).filter(e=>e.note||e.topic).flatMap(e=>
   wrap(g,'• '+words.get(e.id).text+' · آية '+ar(+e.id.split(':')[1])+' · '+[e.topic,e.note].filter(Boolean).join(' · '),w-20));
  const foot=top+h+75;
  canvas.width=W;canvas.height=foot+(notes.length?70+notes.length*50:0)+25;
  g.fillStyle='#fffdf5';g.fillRect(0,0,canvas.width,canvas.height);
  g.direction='rtl';g.fillStyle=ink;
  const write=(text,x,y,align='right',font=fonts[1],color=ink)=>{g.font=font;g.fillStyle=color;g.textAlign=align;g.fillText(text,x,y)};
  write(studentName(),W-edge,65,'right',fonts[0]);
  write(new Date().toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'}),edge,65,'left',fonts[1],muted);
  write($('sura').textContent,W-edge,130);write($('juz').textContent,edge,130,'left');
  g.strokeStyle='#386857';g.lineWidth=4;g.strokeRect(edge-20,top-20,w+40,h+40);
  g.drawImage(image,edge,top,w,h);
  for(const {text,y,m} of titles){
   const size=1610*m.a*k;
   write(text,edge+(m.c*y+m.e)*k,top+(m.d*y+m.f)*k,'center','700 '+size+'px arabic','#184e40');
  }
  write(ar(current),W/2,foot-10,'center',fonts[0]);
  if(notes.length){
   write('ملاحظات المعلّم',W-edge,foot+45,'right',fonts[0]);
   notes.forEach((line,i)=>write(line,W-edge,foot+100+i*50));
  }
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Page picture')),'image/png'));
 }
 $('share').hidden=false;
 $('share').onclick=async()=>{
  if(!words)return;
  if(!shown){shown=true;refresh()}
  selected=null;
  const page=current;
  dialog('مشاركة الصفحة','<div class="sharePreview" role="status">جارٍ تجهيز الصورة…</div>');
  const box=content.querySelector('.sharePreview');
  try{
   const blob=await render();
   if(!box.isConnected||page!==current)return;
   release();
   const file=new File([blob],'mushaf-'+page+'.png',{type:'image/png'});
   address=URL.createObjectURL(blob);
   const image=new Image();image.src=address;image.alt='صفحة '+ar(page)+' بعلامات '+studentName();
   box.replaceChildren(image);
   // The picture is ready before this tap, as Safari requires.
   const native=!!navigator.canShare?.({files:[file]});
   const action=document.createElement(native?'button':'a');
   action.className='primary shareNow';action.textContent=native?'مشاركة الصورة':'حفظ الصورة';
   if(native)action.onclick=()=>navigator.share({files:[file]}).catch(e=>{if(e.name!=='AbortError')notify('تعذّرت المشاركة. حاول مجددًا.')});
   else{action.href=address;action.download=file.name}
   box.after(action);
  }catch(e){console.error(e);if(box.isConnected)box.textContent='تعذّر تجهيز الصورة. أغلق النافذة وحاول مجددًا.'}
 };
 D.addEventListener('close',release);
})();
