import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=fs.readFileSync('dist/app.js','utf8');
const shared=fs.readFileSync('dist/harakat.js','utf8');
const ctx=vm.createContext({console,words:new Map()});
const H=vm.runInContext(shared+';Harakat',ctx);
const pure=source.slice(source.indexOf('const tools='),source.indexOf('const GROUPS='))+
source.slice(source.indexOf('function markName'),source.indexOf('function notify'))+
source.slice(source.indexOf('const eventPosition'),source.indexOf('function save'))+
source.slice(source.indexOf('// Preserve the slant'),source.indexOf('function art'));
vm.runInContext('const ar=String;'+pure,ctx);
const {renderInk,markName,aggregate,nearestMark}=ctx;
for(const [p,n,total] of [[381,113,454],[484,134,514]]){
 const words=JSON.parse(fs.readFileSync('dist/'+p+'.json')).filter(w=>!w.end);
 assert.equal(words.length,n);
 assert.equal(new Set(words.map(w=>w.id)).size,n);
 assert.equal(words.flatMap(w=>w.marks).length,total);
 assert.equal(new Set(words.map(w=>w.line)).size,15);
 for(const w of words){
  assert.ok(w.width>0 && w.marks.length && w.path.startsWith('<path'));
  ctx.words.set(w.id,w);
  const targets=H.targets(w);
  assert.equal(targets.length,w.marks.length-(w.text.match(/ّ|ٰٓ/g)||[]).length);
  let events=targets.map(({p})=>({t:1,p,id:w.id}));
  for(const t of targets.filter(t=>t.paired)){
   const [a,b]=t.parts;
   const oldEvents=[{t:1,p:b[0],id:w.id},{t:1,p:a[0],id:w.id}];
   const summary=aggregate(oldEvents);
   assert.equal(summary.length,1);
   assert.equal(summary[0].count,2);
   assert.equal(summary[0].p,t.p);
   assert.equal(oldEvents[0].p,b[0]);
   assert.equal(markName(w,a[0]),markName(w,b[0]));
   assert.equal(t.boxes.length,'ٍِٖ'.includes(t.vowel)?2:1,w.text);
   assert.equal(aggregate([...oldEvents,oldEvents[1]])[0].count,3);
  }
  for(const [p,x,y,width,height] of w.marks){
   assert.doesNotMatch(markName(w,p),/undefined/);
   assert.equal(nearestMark(w,{x:x+width/2,y:y+height/2},0.05),H.canonical(w.text,p));
  }
  assert.equal(new Set(targets.map(({p})=>markName(w,p))).size,targets.length,w.text);
  for(const t of [0,2,3,4,5])events.push({id:w.id,t,p:0});
  if(w.last)events.push({id:w.id,t:3,p:1});
  const repeated=aggregate([...events,...events,...events]);
  assert.ok(repeated.every(e=>e.count===3));
  assert.equal(repeated.length,events.length);
  const html=renderInk(w,repeated);
  assert.doesNotMatch(html,/undefined|NaN|Infinity/);
  assert.equal((html.match(/<ellipse/g)||[]).length,targets.flatMap(t=>t.boxes).length);
 }
 console.log('Passed',p,n,'words',total,'marks');
}
const batchCache=new Map();
const read=p=>{
 const file=p==='index'?p:'batch-'+Math.ceil(p/30);
 if(!batchCache.has(file))batchCache.set(file,JSON.parse(fs.readFileSync('dist/check/'+file+'.json','utf8')));
 return p==='index'?batchCache.get(file):batchCache.get(file)[p];
};
const inv=read('index'), review=fs.readFileSync('dist/review.js','utf8'), sandbox=vm.createContext({});
vm.runInContext(shared+'\n'+review.slice(0,review.indexOf('const available='))+review.slice(review.indexOf('function translate('),review.indexOf('function editShape(')),sandbox);
const inspect=vm.runInContext('(t)=>{w=t;const groups=Harakat.targets(t);return [groups.map(targetName),view(t,outlines(groups)),groups]}',sandbox);
let pairCount=0,missingPairs=0,requiredPairs=0,alifs=0;
let all=0,flag=0,rare=0,incomplete=0,holes=0,pp=0,seen=new Set();
assert.equal(inv.pages.length,604);
for(const [page,count,passed,flags,extra] of inv.pages){
 const list=read(page);
 assert.equal(page,++pp);
 assert.equal(count,passed+flags);
 assert.equal(list.length,flags+extra+1);
 assert.equal(list.filter(t=>t.queue==='sample').length,1);
 assert.equal(list.filter(t=>t.queue==='flag').length,flags);
 all+=count;rare+=extra;flag+=flags;
 for(const t of list){
  assert.equal(t.page,page);
  assert.ok(!seen.has(t.id));seen.add(t.id);
  assert.deepEqual(inv.keys[t.id],[page,t.queue,t.marks.map(m=>m[0])]);
  const [labels,html,targets]=inspect(t);
  assert.equal(targets.length,t.marks.length-(t.text.match(/ّ|ٰٓ/g)||[]).length,t.text);
  for(const g of targets.filter(t=>t.paired)){
   pairCount++;
   if(g.alifMadd){
    alifs++;
    assert.equal(g.missing,undefined);
    assert.equal(g.boxes.length,1,t.id);
    assert.equal(labels.filter(x=>x==='الألف الصغيرة والمدّ').length,1);
    for(const m of g.parts){
     const hit=H.nearest(targets,m[1]+m[3]/2,m[2]+m[4]/2);
     assert.equal(targets[hit.index].p,g.p,t.id);
    }
   }
   if(t.queue!=='sample')requiredPairs++;
   if(g.missing!==undefined){missingPairs++;continue}
   const shifted=sandbox.translate(t.marks,g.ids,12,8,t.box);
   assert.equal(shifted[g.ids[0]][1],t.marks[g.ids[0]][1]+12);
   assert.equal(shifted[g.ids[1]][2],t.marks[g.ids[1]][2]+8);
   assert.equal(shifted[g.ids[0]][0],t.marks[g.ids[0]][0]);
  }
  assert.ok(t.d.startsWith('M'));
  assert.doesNotMatch(html,/NaN|undefined|Infinity/);
  assert.equal(new Set(labels).size,labels.length,t.text);
  let unplaced=t.marks.filter(m=>m.length===1).length;
  if(unplaced){incomplete++;holes+=unplaced}
  assert.equal((html.match(/<ellipse/g)||[]).length,targets.flatMap(t=>t.boxes).length);
  for(const m of t.marks)assert.ok(m.length===1||(m.length===5&&m.every(Number.isFinite)&&m[3]>0&&m[4]>0));
 }
}
assert.deepEqual([all,flag,rare,incomplete,holes,seen.size],[77429,1778,109,325,327,2491]);
console.log('Review checks passed',{all,flag,rare,incomplete,holes,pp});
assert.equal(pairCount,695);
assert.equal(alifs,92);
assert.equal(requiredPairs,505);
assert.equal(missingPairs,6);
console.log({pairCount,missingPairs,requiredPairs});
if(process.argv[2]){
 const lines=fs.readFileSync(process.argv[2],'utf8').trim().split('\n');
 assert.equal(lines.length,77429);
 let paired=0,grouped=0,alifCount=0;
 for(const line of lines){
  const item=JSON.parse(line),targets=H.targets(item);
  assert.equal(item.marks.length-targets.length,(item.text.match(/ّ|ٰٓ/g)||[]).length,item.id);
  for(const g of targets){
   if(g.alifMadd){
    alifCount++;
    assert.equal(g.boxes.length,1,item.id);
    assert.equal(g.missing,undefined);
   }
   if(g.paired){paired++;assert.equal(g.ids.length,2);assert.ok(g.vowel)}
   for(const m of g.parts)assert.equal(H.canonical(item.text,m[0]),g.p);
  }
  grouped+=targets.length;
 }
 assert.equal(paired,23700);
 assert.equal(alifCount,1022);
 console.log('Full grouping check',{paired,alifCount,grouped});
}
for(const s of ['آ','أٓ','يٓ','وٓ','ۥٓ','ۦٓ','مٓ'])assert.equal(H.canonical(s,1),1);
assert.equal(H.canonical('ٰٓ',1),0);
assert.equal(H.canonical('ٰ',0),0);
// Regression from the review of 2:10:8. An oversized proposal took in the word.
const ba=read(3).find(t=>t.id==='2:10:8');
assert.deepEqual(ba.marks[2],[6,727,-1519,529,835]);
const oldBox=[[6,727,-1282,2918,1286]];
const narrower=sandbox.resizeShape(oldBox,[0],'width',1/1.17);
assert.ok(narrower[0][3]<2918);
assert.equal(narrower[0][4],1286);
assert.equal(narrower[0][2],-1282);
const taller=sandbox.resizeShape(narrower,[0],'height',1.17);
assert.equal(taller[0][3],narrower[0][3]);
assert.ok(taller[0][4]>1286);
const replacement=sandbox.replaceShape(ba.marks,[2],[1300,-1600],[660,-590],ba.text);
assert.ok(replacement[2][3]<replacement[2][4] && replacement[2][3]>300);
assert.equal(JSON.stringify(replacement.slice(0,2)),JSON.stringify(ba.marks.slice(0,2)));
const tapped=sandbox.replaceShape(oldBox,[0],[999,-1090],[999,-1090],ba.text);
assert.deepEqual(Array.from(tapped[0]),[6,744,-1465,510,750]);
assert.deepEqual(oldBox,[[6,727,-1282,2918,1286]]);
console.log('Passed independent width/height, reverse drag, tap and preservation tests');
