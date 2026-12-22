'use strict';
// Only use earlier human decisions. Automatic entries never seed other copies.
function transferReview(word,proposal,groups,answers,fits){
 const group=groups[word.text],target=group?.[word.id];
 if(!target||target.fixed||!word.marks.length)return null;
 const ids=word.id.split(':').map(Number);
 const sources=[];
 for(const [id,item] of Object.entries(group)){
  const [s,v,k]=id.split(':').map(Number);
  if(s>ids[0]||s===ids[0]&&(v>ids[1]||v===ids[1]&&k>=ids[2]))continue;
  const a=answers[id];
  const marks=a?a.state==='fixed'||a.state==='ok'?a.marks:null:item.fixed;
  if(!marks||marks.length!==word.marks.length||marks.some((m,i)=>m.length!==5||m[0]!==word.marks[i][0]))continue;
  sources.push({id,marks,base:item.base,angles:a?a.angles:item.angles,time:a?.time||(item.rank&&1e9+item.rank)||s*1e6+v*1000+k});
 }
 if(!sources.length)return null;
 for(const source of sources.sort((a,b)=>b.time-a.time)){
  const marks=(proposal?.marks||word.marks).map(m=>m.slice()),angles={...proposal?.angles};
  const targets=Harakat.targets(word);
  let transferred=false;
  const compatible=targets.every(t=>{
   if(proposal?.adjusted&&!proposal.check.includes(t.p)){
    // Carry an explicit edit to an already fitted mark relative to the
    // local fit, never the absolute page coordinates.
    if(t.paired||!answers[source.id])return true;
    const i=t.ids[0],from=fits[source.id]?.[t.p],to=fits[word.id]?.[t.p];
    if(!from||!to)return true;
    const [,u,v,r,l]=source.marks[i],angle=source.angles?.[t.p]||0;
    const [x,y,b,h,a]=from,[tx,ty,tb,th,ta]=to;
    if(u===x&&v===y&&r===b&&l===h&&angle===a)return true;
    const dx=u+r/2-x-b/2,dy=v+l/2-y-h/2;
    if(Math.abs(a-ta)>9||Math.abs(angle-a)>25||Math.abs(ta+angle-a)>90||
       Math.hypot(dx,dy)>110||[tb/b,th/h,r/b,l/h].some(q=>q<.7||q>1.4))return true;
    const width=Math.round(tb*r/b),height=Math.round(th*l/h);
    marks[i]=[t.p,Math.round(tx+dx+(tb-width)/2),Math.round(ty+dy+(th-height)/2),width,height];
    angles[t.p]=ta+angle-a;
    transferred=true;
    return true;
   }
   transferred=true;
   // A combined ring needs the same relative positions of both pieces.
   let offset;
   return t.ids.every(i=>{
    const [p,x,y,b,h]=word.marks[i],original=source.base[i];
    const [,u,v,r,l]=source.marks[i];
    if(!b){
     // A missing sign has no anchor. Use only a unique local glyph match.
     if(i!==marks.length-1||!target.finalSign||word.text==='خَيۡرٗا')return false;
     marks[i]=[p,...target.finalSign];
     delete angles[p];
     return true;
    }
    if(i===marks.length-1&&target.tanween&&b>2000&&r<950&&l<1100){
     marks[i]=[p,...target.tanween];
     delete angles[p];
     return true;
    }
    if(original?.length!==5||b>1150||h>1120)return false;
    const [,ox,oy,ob,oh]=original;
    const dx=(u+r/2-ox-ob/2)/ob,dy=(v+l/2-oy-oh/2)/oh;
    if(Math.sign(y+h/2)!==Math.sign(oy+oh/2)||Math.abs(dx)>.25||Math.abs(dy)>.25||
       [b/ob,h/oh,b*oh/(h*ob)].some(q=>q<.79||q>1.26)||
       [r/ob,l/oh].some(q=>q<.5||q>1.45))return false;
    const sx=x+b/2-ox-ob/2,sy=y+h/2-oy-oh/2;
    if(offset&&Math.hypot(sx-offset[0],sy-offset[1])>105)return false;
    offset=[sx,sy];
    const width=Math.round(r*b/ob),height=Math.round(l*h/oh);
    marks[i]=[p,Math.round(x+b*dx+(b-width)/2),Math.round(y+h*dy+(h-height)/2),width,height];
    if(source.angles?.[p])angles[p]=source.angles[p];else delete angles[p];
    return true;
   });
  });
  if(transferred&&compatible&&Harakat.targets(word,marks).every((t,i)=>t.missing===undefined&&
    (!t.paired||t.boxes.length===targets[i].boxes.length)))return {marks,angles,source:source.id};
 }
 return null;
}
function planReview(words,answers,groups,fits){
 const automatic={};
 for(const word of words){
  if(word.page<245||answers[word.id]||groups[word.text]?.[word.id]?.fixed)continue;
  const proposal=fitReviewWord(word,answers,groups,fits);
  const copy=transferReview(word,proposal,groups,answers,fits);
  if(copy)automatic[word.id]=copy;
  else if(proposal?.adjusted&&!proposal.check.length){
   automatic[word.id]={marks:proposal.marks,angles:proposal.angles};
  }
 }
 return automatic;
}
