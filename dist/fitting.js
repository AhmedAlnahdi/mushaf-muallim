'use strict';
// Fitting is only a proposal. A local decision (including a draft) always wins.
function fitReviewWord(word,answers,groups,fits){
 const saved=answers[word.id];
 if(saved||groups[word.text]?.[word.id]?.fixed)return null;
 const angles={...word.angles};
 const repeat=repeatProposal(word,groups,answers,angles);
 const marks=repeat||word.marks.map(m=>m.slice());
 const outlines=fits[word.id];
 if(!outlines)return repeat?{marks,angles,repeat:true,adjusted:0,check:[]}:null;
 const check=[];
 let adjusted=0;
 for(const t of Harakat.targets(word,marks)){
  // A merged ring has one rotation and two independent adjustment handles.
  // Never resize its components as though they were separate circles.
  if(t.paired&&t.boxes.length===1||t.missing!==undefined){
   check.push(t.p);continue;
  }
  const previous=adjusted, turns=t.paired?{...angles}:null;
  for(const i of t.ids){
   const [pos,x,y,b,h]=marks[i],fit=outlines[pos],base=word.marks[i];
   // Preserve relocated marks from earlier reviews (including corrected swaps).
   if(!fit||base.length!==5||Math.abs(x+b/2-base[1]-base[3]/2)>50||
      Math.abs(y+h/2-base[2]-base[4]/2)>50){
    check.push(t.p);continue;
   }
   marks[i]=[pos,...fit.slice(0,4)];
   if(fit[4])angles[pos]=fit[4];else delete angles[pos];
   adjusted++;
  }
  // A small center shift can cross the grouping threshold (e.g. 79:12:4).
  if(t.paired&&Harakat.targets(word,marks).find(item=>item.p===t.p).boxes.length!==t.boxes.length){
   t.ids.forEach((i,k)=>{
    marks[i]=t.parts[k];
    const pos=marks[i][0];
    if(pos in turns)angles[pos]=turns[pos];else delete angles[pos];
   });
   adjusted=previous;
   check.push(t.p);
  }
 }
 return adjusted||repeat?{marks,angles,repeat:!!repeat,adjusted,check:[...new Set(check)]}:null;
}
