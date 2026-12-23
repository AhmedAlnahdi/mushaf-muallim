// Find similar passages (متشابهات) from the word text already used by the app.
// Usage: node tools/similar.mjs [--write]   Output: dist/check/similar.json
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url),file=p=>new URL(p,root);
// Compare the letters only. Harakat and spelling signs do not separate two passages for a memorizer.
const plain=s=>s.normalize('NFC').replace(/[آأإٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
 .normalize('NFD').replace(/[^\u0621-\u064A]/g,'').replace(/ـ/g,'');
const verses=new Map();
for(let page=1;page<=604;page++)for(const w of JSON.parse(gunzipSync(readFileSync(file('dist/pages/'+page+'.gz'))))){
 if(w.end)continue;
 const [s,v,k]=w.id.split(':').map(Number),id=s+':'+v;
 if(!verses.has(id))verses.set(id,{id,words:[],pages:[]});
 const verse=verses.get(id);
 if(verse.words[k-1]===undefined){verse.words[k-1]=plain(w.text);verse.pages[k-1]=page}
}
const numbers=s=>s.split(':').map(Number);
const order=(x,y)=>numbers(x)[0]-numbers(y)[0]||numbers(x)[1]-numbers(y)[1];
const list=[...verses.values()].sort((x,y)=>order(x.id,y.id));
for(const v of list)if([...v.words].some(x=>x===undefined))throw Error('Missing word in '+v.id);
// Number the distinct words once. Comparing numbers keeps the full run to seconds.
const vocabulary=new Map(),forms=[],seen=[];
for(const v of list){
 v.ids=Uint16Array.from(v.words,x=>{
  if(!vocabulary.has(x)){vocabulary.set(x,forms.length);forms.push(x);seen.push(0)}
  return vocabulary.get(x);
 });
 for(const x of new Set(v.ids))seen[x]++;
}
// Rare words carry more evidence than "في" or "الله".
const weights=seen.map(n=>Math.min(9,Math.log2(list.length/n)));
const stems=forms.map(x=>x.length>3&&/^[وف]/.test(x)?x.slice(1):x);
const cache=new Map();
function alike(a,b){
 if(a===b)return 1;
 const key=a<b?a*65536+b:b*65536+a;
 let r=cache.get(key);
 if(r!==undefined)return r;
 r=0;
 const x=stems[a],y=stems[b];
 if(x===y)r=.9;
 else if(Math.min(x.length,y.length)>3&&Math.abs(x.length-y.length)<=2){
  let row=Array.from({length:y.length+1},(_,i)=>i);
  for(let i=1;i<=x.length;i++){
   const next=[i];
   for(let j=1;j<=y.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(x[i-1]===y[j-1]?0:1));
   row=next;
  }
  if(row[y.length]/Math.max(x.length,y.length)<=.34)r=.5;
 }
 cache.set(key,r);return r;
}
// Best run of matching words, allowing a few changed, added or dropped words inside it.
const gap=3.2,miss=-3.6,H=new Float32Array(130*130),M=new Float32Array(130*130);
function align(a,b){
 const n=a.length,m=b.length,W=m+1;
 H.fill(0,0,W);
 let best=0,at=0;
 for(let i=1;i<=n;i++){
  H[i*W]=0;
  for(let j=1;j<=m;j++){
   const s=alike(a[i-1],b[j-1]),c=i*W+j,add=s?s*(weights[a[i-1]]+weights[b[j-1]])/2:miss;
   M[c]=add;
   const h=Math.max(0,H[c-W-1]+add,H[c-W]-gap,H[c-1]-gap);
   H[c]=h;
   if(h>best){best=h;at=c}
  }
 }
 const pairs=[];
 for(let c=at;H[c]>0;){
  if(Math.abs(H[c]-H[c-W-1]-M[c])<.001){
   if(M[c]>0)pairs.push([Math.floor(c/W)-1,c%W-1,alike(a[Math.floor(c/W)-1],b[c%W-1])]);
   c-=W+1;
  }else if(Math.abs(H[c]-H[c-W]+gap)<.001)c-=W;else c--;
 }
 return {score:best,pairs:pairs.reverse()};
}
// Words shared outside the run: the same clause in another order (2:58 and 7:161).
function shared(a,b,run){
 const used=new Set(run.map(p=>p[1])),mine=new Set(run.map(p=>p[0])),extra=[];
 a.forEach((x,i)=>{
  if(mine.has(i)||weights[x]<4)return;
  const j=b.findIndex((y,j)=>!used.has(j)&&alike(x,y)>=.9);
  if(j>=0){used.add(j);extra.push([i,j,1])}
 });
 return extra;
}
const postings=new Map(),stemWeight=new Map();
for(const v of list)v.stems=[...new Set([...v.ids].map(x=>stems[x]))];
list.forEach((v,i)=>v.stems.forEach(x=>{if(!postings.has(x))postings.set(x,[]);postings.get(x).push(i)}));
for(const [x,l] of postings)stemWeight.set(x,Math.min(9,Math.log2(list.length/l.length)));
for(const v of list)v.total=v.ids.reduce((s,x)=>s+weights[x],0);
const found=[],tally=new Float32Array(list.length);
list.forEach((v,i)=>{
 const hits=[];
 for(const x of v.stems){
  const l=postings.get(x),w=stemWeight.get(x);
  if(l.length>700)continue;
  for(const j of l)if(j>i){if(!tally[j])hits.push(j);tally[j]+=w}
 }
 for(const j of hits){
  const t=tally[j];tally[j]=0;
  if(t<15)continue;
  const u=list[j],{score,pairs}=align(v.ids,u.ids);
  if(pairs.length<3)continue;
  const extra=shared(v.ids,u.ids,pairs);
  const total=score+.75*extra.reduce((s,[k])=>s+weights[v.ids[k]],0);
  found.push({a:v,b:u,score:total,run:score,short:total/Math.min(v.total,u.total),long:total/Math.max(v.total,u.total),n:pairs.length+extra.length,exact:pairs.filter(p=>p[2]===1).length,pairs,extra});
 }
});
// A refrain is one entry that lists its places, not hundreds of pairs.
const groups=new Map();
for(const v of list){const key=v.words.join(' ');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v)}
for(const g of groups.values())for(const v of g)v.group=g;
const size=v=>v.ids.length;
const span=(f,k)=>{const at=f.pairs.map(p=>p[k]);return [Math.min(...at),Math.max(...at)]};
const pairs=found.filter(f=>f.a.group!==f.b.group&&f.a===f.a.group[0]&&f.b===f.b.group[0]);
for(const f of pairs){
 const [a0,a1]=span(f,0),[b0,b1]=span(f,1);
 f.density=f.pairs.length/(1+Math.max(a1-a0,b1-b0));
 // Shared openings confuse a memorizer most. Shared closing phrases are often only common formulas.
 const opening=a0<=1&&b0<=1,closing=a1>=size(f.a)-2&&b1>=size(f.b)-2;
 f.value=f.score+(opening?9:closing?-7:0);
}
const near=new Map();
for(const f of pairs)for(const v of [f.a,f.b]){if(!near.has(v))near.set(v,[]);near.get(v).push(f)}
for(const l of near.values()){l.sort((x,y)=>y.value-x.value);l.forEach((f,i)=>{f.best=Math.min(f.best??99,i);f.worst=Math.max(f.worst??0,i)})}
const certain=f=>f.density>=.6&&f.exact>=3&&(f.value>=55&&f.exact>=5||f.value>=24&&f.short>=.75&&f.long>=.55);
const doubtful=f=>f.worst<=6&&(f.value>=41&&f.best<=2||f.value>=33&&f.short>=.4&&f.best<=1||f.value>=21&&f.short>=.6&&f.long>=.45&&f.best<=1);
const entry=f=>[f.a.id,f.b.id,f.a.pages[span(f,0)[0]],f.b.pages[span(f,1)[0]],[...span(f,0),...span(f,1)].map(n=>n+1)];
const sorted=l=>l.sort((x,y)=>order(x.a.id,y.a.id)||order(x.b.id,y.b.id)).map(entry);
const sure=pairs.filter(certain),review=pairs.filter(f=>!certain(f)&&doubtful(f));
const same=[...groups.values()].filter(g=>g.length>1&&size(g[0])>2).map(g=>g.map(v=>[v.id,v.pages[0]]));
export {found,pairs,certain,doubtful};
if(process.argv[1]===fileURLToPath(import.meta.url)){
 // Verse counts let the page reject a verse number that does not exist.
 const sizes=[0];for(const v of list){const [s,n]=numbers(v.id);sizes[s]=Math.max(sizes[s]||0,n)}
 const data={version:'similar-1',sizes,same,sure:sorted(sure),review:sorted(review)};
 console.log('Identical groups',same.length,'· certain pairs',sure.length,'· to review',review.length);
 if(process.argv.includes('--write'))writeFileSync(file('dist/check/similar.json'),JSON.stringify(data));
}
