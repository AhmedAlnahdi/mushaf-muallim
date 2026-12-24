import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const origin='http://127.0.0.1:8793';
async function call(path,cookie='',data,status=200,headers={}){
 const r=await fetch(origin+path,{method:data?'POST':'GET',headers:{cookie,origin,'Content-Type':'application/json','oai-authenticated-user-email':'owner@muallim.invalid','oai-authenticated-user-id':'owner',...headers},body:data?JSON.stringify(data):undefined});
 assert.equal(r.status,status,path+' '+r.status);
 return r;
}
const login=async code=>(await call('/api/login','',{code})).headers.get('set-cookie').split(';')[0];
const owner=await login(readFileSync('.build/dev.local','utf8'));
await call('/api/students','',null,401);
await call('/api/checkpoint','',{},403);
await call('/api/teacher',owner,{action:'add',name:'test'},403,{origin:'https://example.org'});
assert.match(await (await call('/',owner)).text(),/data-shared/);
const mark={uid:crypto.randomUUID(),action:'add',page:1,mark:{id:'1:1:4',t:0,p:0,note:'',topic:''}};
const backup={format:'muallim-v1',students:[{id:22,name:'تجربة',version:1,archived:0},{id:23,name:'تجربة ٢',version:1,archived:0}],marks:[{uid:crypto.randomUUID(),page:1,pupil:22,owner:'old-user',author:'معلم',revision:1,removed:0,payload:JSON.stringify({...mark.mark,time:Date.now()})}]};
await call('/api/import',owner,backup);
await call('/api/import',owner,{...backup,marks:[],students:[{...backup.students[0],id:27,name:'other'}]},409);
const addTeacher=async name=>(await (await call('/api/teacher',owner,{action:'add',name})).json()).code;
const code=process.env.LEGACY_TEST||await addTeacher('المعلم الثاني');
const second=await login(code);
const list=async()=>(await (await call('/api/teacher',owner)).json()).teachers;
const [teacher]=await list();
if(process.env.LEGACY_TEST)assert.equal(teacher.id,'legacy-id');
assert.equal((await (await call('/api/session',second)).json()).id,teacher.id);
const third=await login(await addTeacher('المعلم الثالث'));
assert.equal((await list()).length,2);
await call('/api/teacher',owner,{action:'add',name:' المعلم  الثالث '},409);
await call('/api/teacher',owner,{action:'revoke',id:'owner'},409);
for(const who of [second,third]){
 assert.deepEqual((await (await call('/api/students',who)).json()).results.map(s=>s.id),[22,23]);
 await call('/api/teacher',who,{action:'add',name:'معلّم'},403);
}
await call('/api/marks?pupil=23',third,{...mark,uid:crypto.randomUUID()});
assert.equal((await (await call('/api/marks?pupil=23',second)).json()).changes[0].author,'المعلم الثالث');
for(const path of ['/api/backups?key=now','/api/teacher','/api/inspection.js','/?debug=all','/review','/similar','/similar.js','/api/similar'])await call(path,second,null,403);
assert.match(await (await call('/api/similar?page=9',owner)).text(),/<base href="\/">/);
assert.match((await call('/similar.js',owner)).headers.get('content-type'),/javascript/);
await call('/api/teacher',second,{action:'revoke',id:teacher.id},403);
await call('/api/import',second,backup,403);
await call('/api/students',second,{id:22,action:'remove',version:1},403);
await call('/api/marks?pupil=22',second,mark);
// Repeats are kept with their own dates, up to the safety cap.
const repeat=()=>({...mark,uid:crypto.randomUUID(),mark:{...mark.mark,id:'1:2:2'}});
await Promise.all(Array.from({length:49},()=>call('/api/marks?pupil=23',second,repeat())));
const last=repeat();
await call('/api/marks?pupil=23',owner,last);
await call('/api/marks?pupil=23',owner,last);
await call('/api/marks?pupil=23',owner,repeat(),409);
const drawing={uid:crypto.randomUUID(),action:'add',page:1,mark:{id:'1:1:3',t:6,p:0,note:'',topic:'',ink:'0 10,-20 5,6 -7,8;7 1,2 3,4'}};
for(let i=0;i<3;i++)await call('/api/marks?pupil=23',second,{...drawing,uid:crypto.randomUUID()});
for(const ink of [undefined,'','<path>','9 1,2 3,4','0 1,2','0 1,2 3,4;','0 1,2'+' 3,4'.repeat(800)])
 await call('/api/marks?pupil=23',second,{...drawing,uid:crypto.randomUUID(),mark:{...drawing.mark,ink}},400);
await call('/api/marks?pupil=23',second,{...mark,uid:crypto.randomUUID(),mark:{...mark.mark,ink:drawing.mark.ink}},400);
const labelled={...drawing,uid:crypto.randomUUID(),mark:{...drawing.mark,id:'1:1:2',topic:'حرف'}};
await call('/api/marks?pupil=23',second,labelled);
assert.equal((await (await call('/api/marks?pupil=23',owner)).json()).changes.find(e=>e.uid===labelled.uid).topic,'حرف');
await call('/api/marks?pupil=23',second,{...labelled,uid:crypto.randomUUID(),mark:{...labelled.mark,topic:'x'.repeat(61)}},400);
await call('/api/marks?pupil=23',second,{uid:labelled.uid,page:1,action:'remove'});
const drawn=(await (await call('/api/marks?pupil=23',owner)).json()).changes.filter(e=>e.t===6&&!e.removed);
assert.deepEqual(drawn.map(e=>e.ink),Array(3).fill(drawing.mark.ink));
assert.equal((await (await call('/api/marks?pupil=23&after='+(drawn.at(-1).revision-1),third)).json()).changes[0].mine,0);
await new Promise(resolve=>setTimeout(resolve,5));
// Only the author's own original supplies the date of a partly erased drawing.
for(const [who,same] of [[second,true],[third,false]]){
 const uid=crypto.randomUUID();
 await call('/api/marks?pupil=23',who,{...drawing,uid,from:drawn[0].uid});
 const copy=(await (await call('/api/marks?pupil=23',owner)).json()).changes.find(e=>e.uid===uid);
 assert.equal(copy.time===drawn[0].time,same);
}
const changes=(await (await call('/api/marks?pupil=22',owner)).json()).changes;
assert.equal(changes[0].mine,1);assert.equal(changes[1].mine,0);assert.equal(changes[1].author,'المعلم الثاني');
const reset=await (await call('/api/teacher',owner,{action:'reset',id:teacher.id})).json();
await call('/api/students',second,null,401);
await call('/api/login','',{code},401);
const next=await login(reset.code);
await call('/api/teacher',owner,{action:'revoke',id:teacher.id});
await call('/api/students',next,null,401);
await call('/api/login','',{code:reset.code},401);
await call('/api/students',third);
const [remaining]=await list();
assert.equal(remaining.name,'المعلم الثالث');
assert.equal((await (await call('/api/marks?pupil=22',third)).json()).changes[1].author,'المعلم الثاني');
await call('/api/teacher',owner,{action:'revoke',id:remaining.id});
await call('/cdn-cgi/handler/scheduled');
const files=(await (await call('/api/backups',owner)).json()).files;
const night=files.find(f=>f.name.endsWith('-night.json'));
assert(night);
assert.deepEqual(await (await call('/api/backups?key='+night.name,owner)).json().then(d=>d.marks), (await (await call('/api/backups?key=now',owner)).json()).marks);
await call('/api/logout',owner,{});
await call('/api/students',owner,null,401);
console.log('PASS access, import, shared marks, limits, rotation, revocation, scheduled backup and logout');
