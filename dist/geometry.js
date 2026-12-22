'use strict';
function translate(from,ids,dx,dy,box){
 const [x,y,r,b]=box;
 const cx=ids.map(i=>from[i][1]+from[i][3]/2),cy=ids.map(i=>from[i][2]+from[i][4]/2);
 dx=Math.round(Math.max(x-Math.min(...cx),Math.min(r-Math.max(...cx),dx)));
 dy=Math.round(Math.max(y-Math.min(...cy),Math.min(b-Math.max(...cy),dy)));
 return from.map((m,i)=>ids.includes(i)?[m[0],m[1]+dx,m[2]+dy,m[3],m[4]]:m);
}
function centered(pos,cx,cy,width,height){
 const b=Math.max(50,Math.round(width)),h=Math.max(50,Math.round(height));
 return [pos,Math.round(cx-b/2),Math.round(cy-h/2),b,h];
}
function replaceShape(from,ids,start,end,text){
 const out=from.map(m=>m.slice()),[ax,ay]=start,[bx,by]=end;
 const cx=(ax+bx)/2,cy=(ay+by)/2;
 const dx=Math.abs(bx-ax),dy=Math.abs(by-ay);
 const c=text[from[ids[0]][0]],tap=dx<125&&dy<125;
 const width=tap?('ٌٞ'.includes(c)?510:420):Math.max(64,(dx-164)/1.16);
 const height=tap?('ٌٞ'.includes(c)?750:ids.length>1?660:330):Math.max(64,(dy-144)/1.2);
 if(ids.length===1){
  const i=ids[0];out[i]=centered(from[i][0],cx,cy,width,height);
 }else if('ۭۢ'.includes(text[from[ids[1]][0]])){
  const [vowel,meem]=ids;
  out[meem]=centered(from[meem][0],cx-width*.28,cy,width*.44,height);
  out[vowel]=centered(from[vowel][0],cx+width*.2,cy,width*.6,height*.66);
 }else{
  // One continuous selection keeps both original Unicode offsets.
  const [base,vowel]=ids,below='ٍِٖ'.includes(text[from[vowel][0]]);
  const offset=height*.23*(below?-1:1);
  out[base]=centered(from[base][0],cx,cy+offset,width*.65,height*.54);
  out[vowel]=centered(from[vowel][0],cx,cy-offset,width,height*.54);
 }
 return out;
}
function resizeShape(from,ids,axis,factor){
 const out=from.map(m=>m.slice());
 const k=axis==='width'?1:2;
 const marks=ids.map(i=>from[i]);
 const mid=(Math.min(...marks.map(m=>m[k]))+Math.max(...marks.map(m=>m[k]+m[k+2])))/2;
 for(const i of ids){
  const m=from[i],size=Math.max(50,Math.min(10000,Math.round(m[k+2]*factor)));
  out[i][k]=Math.round(mid+(m[k]+m[k+2]/2-mid)*factor-size/2);
  out[i][k+2]=size;
 }
 return out;
}
