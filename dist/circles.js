'use strict';
// Teaching coordinates include the offset of any adjacent printed signs.
const circleStorage='muallim.teaching.circles.v1';
const circleBases=new WeakMap();
let circleEdits={},circleStorageOK=true;
try{
 const saved=JSON.parse(localStorage.getItem(circleStorage)||'{}');
 if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error();
 circleEdits=saved;
}catch{circleStorageOK=false}
function geometry(w){
 return {marks:w.marks.map(m=>m.slice()),angles:{...w.angles},slant:w.slant?.slice()??null};
}
function applyCircleEdit(w){
 const edit=circleEdits[w.id];
 if(!edit||edit.text!==w.text||!Array.isArray(edit.marks)||edit.marks.length!==w.marks.length)return;
 if(!edit.marks.every((m,i)=>Array.isArray(m)&&m.length===5&&m[0]===w.marks[i][0]&&m.every(Number.isFinite)&&m[3]>0&&m[4]>0))return;
 if(!Object.values(edit.angles||{}).every(Number.isFinite)||edit.slant!=null&&!Array.isArray(edit.slant))return;
 circleBases.set(w,geometry(w));
 Object.assign(w,geometry(edit));
}
