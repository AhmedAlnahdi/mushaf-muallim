'use strict';
// Keep the original Unicode positions and boxes for stored reviews and history.
// A teacher records one occurrence against the first component of the pair.
const Harakat=(()=>{
 const vowelNames={'َ':'فتحتها','ُ':'ضمّتها','ِ':'كسرتها','ً':'تنوين الفتح','ٗ':'تنوين الفتح','ٌ':'تنوين الضم','ٞ':'تنوين الضم','ٍ':'تنوين الكسر','ٖ':'تنوين الكسر'};
 function iqlabAt(s,p){
  return (s[p]==='ۭ'&&s[p-1]==='ِ')||(s[p]==='ۢ'&&/[َُ]/.test(s[p-1]));
 }
 const smallLetters={'ٰ':'الألف الصغيرة','ۥ':'الواو الصغيرة','ۦ':'الياء الصغيرة'};
 function canonical(s,p){
  // Join maddah only to the immediately preceding small letter.
  // Other maddahs, including one over a full-size alif, stay independent.
  if(s[p]==='ٓ'&&smallLetters[s[p-1]])return p-1;
  // Keep a shadda above the letter separate from a lower iqlab pair.
  if(iqlabAt(s,p))return p-1;
  if(iqlabAt(s,p+1))return p;
  if(vowelNames[s[p]]){
   if(s[p-1]==='ّ')return p-1;
   if(s[p+1]==='ّ')return p+1;
  }
  return p;
 }
 function bounds(a,b){
  const x=Math.min(a[1],b[1]),y=Math.min(a[2],b[2]);
  return [a[0],x,y,Math.max(a[1]+a[3],b[1]+b[3])-x,Math.max(a[2]+a[4],b[2]+b[4])-y];
 }
 function targets(w,marks=w.marks){
  const byKey=new Map();
  marks.forEach(([pos],i)=>{
   const p=canonical(w.text,pos);
   if(!byKey.has(p))byKey.set(p,{p,ids:[]});
   byKey.get(p).ids.push(i);
  });
  return [...byKey.values()].map(({p,ids})=>{
   if(ids.length===2 && marks[ids[0]][0]!==p)ids.reverse();
   const parts=ids.map(i=>marks[i]),[a,b]=parts;
   const missing=ids.find(i=>marks[i].length!==5);
   const paired=!!b, vowel=paired?w.text[b[0]]:'',alifMadd=paired&&w.text[p]==='ٰ'&&vowel==='ٓ';
   const smallMadd=vowel==='ٓ'?smallLetters[w.text[p]]:undefined;
   const iqlab=paired&&iqlabAt(w.text,b[0]);
   let boxes=parts.filter(m=>m.length===5);
   if(paired && missing===undefined){
    // Join stacked ink. A kasrah below the letter and distant, uncertain
    // outlines share the selection without drawing across the letter.
    const dx=Math.abs(a[1]+a[3]/2-b[1]-b[3]/2),dy=Math.abs(a[2]+a[4]/2-b[2]-b[4]/2);
    if(iqlab)boxes=[bounds(b,a)]; // The combined ring must not inherit a vowel's slant.
    else if(smallMadd||(dx<750 && dy<860))boxes=[bounds(a,b)];
   }
   return {p,ids,paired,vowel,alifMadd,smallMadd,iqlab,missing,boxes,parts};
  });
 }
 function label(t,base){
  if(t.iqlab)return base+' وميم الإقلاب';
  if(t.smallMadd)return t.smallMadd+' والمدّ';
  return base+(t.paired?' و'+vowelNames[t.vowel]:'');
 }
 function distance(box,x,y,angle=0){
  const [,u,v,b,h]=box,px=x-u-b/2,py=y-v-h/2;
  const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  const dx=Math.abs(px*c+py*s),dy=Math.abs(py*c-px*s);
  return Math.hypot(Math.max(0,dx-b*.42),Math.max(0,dy-h*.42))+.12*Math.hypot(dx,dy);
 }
 function nearest(targets,x,y,angles={}){
  let index=-1,dist=Infinity;
  targets.forEach((t,i)=>{
   for(const box of [...t.boxes,...t.parts]){
    if(box.length!==5)continue;
    const d=distance(box,x,y,angles[t.boxes.length===1?t.p:box[0]]);
    if(d<dist){index=i;dist=d}
   }
  });
  return {index,dist};
 }
 return {canonical,targets,label,nearest,distance};
})();
