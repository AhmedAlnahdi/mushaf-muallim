'use strict';
// Only suggest changes to untouched words. Keep page-specific geometry.
function repeatProposal(word,groups,answers,turns={}){
 const group=groups[word.text],target=group?.[word.id];
 if(!target||target.fixed||answers[word.id])return null;
 const result=word.marks.map(m=>m.slice());
 const candidates=[];
 for(const [id,item] of Object.entries(group)){
  const [s,v,k]=id.split(':').map(Number),[ts,tv,tk]=word.id.split(':').map(Number);
  if(s>ts||s===ts&&(v>tv||v===tv&&k>=tk))continue;
  const saved=answers[id];
  const marks=saved?(saved.state==='fixed'?saved.marks:null):item.fixed;
  if(!marks||marks.length!==result.length||marks.some((m,i)=>m[0]!==result[i][0]||m.length!==5))continue;
  candidates.push({base:item.base,marks,angles:saved?saved.angles:item.angles,time:saved?.time||(item.rank&&1e9+item.rank)||s*1000000+v*1000+k});
 }
 candidates.sort((a,b)=>b.time-a.time);
 for(let i=0;i<result.length;i++){
  const [pos,x,y,width,height]=result[i];
  for(const {base,marks} of candidates){
   const original=base[i],fixed=marks[i];
   if(!original||original[0]!==pos||JSON.stringify(original)===JSON.stringify(fixed))continue;
   if(!width&&i===result.length-1&&target.finalSign&&(original.length===1||word.text==='خَيۡرٗا')){
    result[i]=[pos,...target.finalSign];
    break;
   }
   if(!width&&word.text[pos]==='ۧ'&&target.ya){
    const [u,v,b,h]=target.ya;
    const rw=Math.min(b,fixed[3]),rh=Math.min(h,fixed[4]);
    result[i]=[pos,Math.round(u+(b-rw)/2),Math.round(v+(h-rh)/2),rw,rh];
    break;
   }
   if(!width||original.length!==5)continue;
   // Only transfer modest local adjustments to similarly sized vowel outlines.
   const [,ox,oy,ow,oh]=original,[,fx,fy,fw,fh]=fixed;
   const dx=(fx-ox+(fw-ow)/2)/ow,dy=(fy-oy+(fh-oh)/2)/oh;
   if([width/ow,height/oh,fw/ow,fh/oh].some(r=>r<.72||r>1.35)||
      Math.abs(dx)>.22||Math.abs(dy)>.22||Math.sign(y)!==Math.sign(oy))continue;
   const b=Math.round(width*fw/ow),h=Math.round(height*fh/oh);
   result[i]=[pos,Math.round(x+width*dx+(width-b)/2),Math.round(y+height*dy+(height-h)/2),b,h];
   break;
  }
 }
 // Use the current glyph for the final sign, even across different verb stems.
 const end=target.roundZero||(candidates.length&&target.tanween);
 if(end)result[result.length-1]=[result.at(-1)[0],...end];
 // Only reorder misplaced outlines. Keep their actual position and size.
 if(candidates.length&&word.text==='لَأٓيَةٗ'&&result.slice(0,3).every(m=>m.length===5)){
  const sorted=result.slice(0,3).sort((a,b)=>b[1]+b[3]/2-a[1]-a[3]/2);
  for(let i=0;i<3;i++)result[i]=[word.marks[i][0],...sorted[i].slice(1)];
 }
 if(candidates.length&&target.ma&&result.at(-1).length===1){
  result[result.length-1]=[result.at(-1)[0],...target.ma];
 }
 // A rotation is relative to the local outline. Avoid transferring angles
 // across different aspect ratios or opposite sides of the baseline.
 for(let i=0;i<result.length;i++){
  const [pos,,y,b,h]=result[i];
  if(!b||b>820)continue;
  const source=candidates.find(c=>c.angles?.[pos]!==undefined);
  if(!source)continue;
  const [,,sy,sb,sh]=source.marks[i];
  if(sb>820||Math.sign(y)!==Math.sign(sy))continue;
  if([b/sb,h/sh,b*sh/(h*sb)].every(r=>r>=.78&&r<=1.28))turns[pos]=source.angles[pos];
 }
 return !Object.keys(turns).length&&JSON.stringify(result)===JSON.stringify(word.marks)?null:result;
}
