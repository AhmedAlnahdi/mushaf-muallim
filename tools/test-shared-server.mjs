// Local test fixture only. Plain HTTP loopback, two simulated Sites identities.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
const {default:worker}=await import(process.env.TEST_WORKER||'../worker/index.mjs');
import assert from 'node:assert/strict';
import {restoreBackup} from './restore-backup.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_marks.sql','utf8'));
db.exec(readFileSync('drizzle/0001_students.sql','utf8'));
db.exec(readFileSync('drizzle/0002_usage.sql','utf8'));
db.exec("INSERT INTO students(id,name) VALUES(12,'test'),(3,'Three'),(4,'Four')");
const DB={async batch(stmts){return Promise.all(stmts.map(s=>s.all()))},prepare(sql){
 const s=db.prepare(sql);
 return {bind(...args){return {run:()=>({meta:s.run(...args)}),all:()=>({results:s.all(...args)}),first:()=>s.get(...args)}},all:()=>({results:s.all()})};
}};
const origin='http://127.0.0.1:3174';
const objects=new Map();
const BUCKET={
 head:key=>objects.get(key),get:key=>objects.get(key),
 put(key,body){const obj={key,size:body.length,uploaded:new Date(),body,text:()=>body};objects.set(key,obj);return obj},
 list:()=>({objects:[...objects.values()]}),delete:keys=>keys.forEach(k=>objects.delete(k))
};
const env={DB,BUCKET,INSPECTOR_EMAIL:'a@example.test'};
function call(body,user='a',from=origin){
 const headers={'content-type':'application/json',origin:from};
 if(user)headers['oai-authenticated-user-id']=user;
 return worker.fetch(new Request(origin+'/api/marks?pupil=12',{method:'POST',headers,body:JSON.stringify(body)}),env);
}
const mark={uid:crypto.randomUUID(),action:'add',page:1,mark:{id:'1:1:1',t:0,p:0,topic:'',note:''}};
assert.equal((await call(mark,null)).status,401);
assert.equal((await call(mark,'a','https://example.com')).status,403);
assert.equal((await call(mark)).status,200);
assert.equal((await call(mark)).status,200);
assert.equal((await call({...mark,uid:crypto.randomUUID()},'b')).status,200);
assert.equal((await call({...mark,uid:crypto.randomUUID()},'b')).status,409);
assert.equal((await call({...mark,action:'remove'},'b')).status,403);
assert.equal((await call({...mark,action:'remove'})).status,200);
assert.equal((await call({...mark,action:'restore'})).status,200);
console.log('Identity, origin, idempotency, ownership, cap and restore checks passed');
async function manage(body,who='a'){
 return worker.fetch(new Request(origin+'/api/students',{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'},body:JSON.stringify(body)}),env);
}
const first=await manage({action:'add',names:['A','B']},'b');
assert.equal(first.status,200);
assert.deepEqual((await first.json()).results.slice(-2).map(r=>r.id),[22,23]);
assert.equal((await manage({action:'add',names:['C','A']})).status,409);
assert.equal(db.prepare("select count(*) as n from students where name='C'").get().n,0);
assert.equal((await manage({action:'rename',id:22,version:1,name:'Renamed'},'b')).status,200);
assert.equal((await manage({action:'remove',id:12,version:1},'b')).status,403);
assert.equal((await manage({action:'remove',id:12,version:1})).status,200);
assert.equal((await manage({action:'restore',id:12,version:2},'b')).status,403);
assert.equal((await call(mark)).status,404);
assert.equal((await manage({action:'restore',id:12,version:1})).status,409);
assert.equal((await manage({action:'restore',id:12,version:2})).status,200);
db.exec('DELETE FROM students WHERE id>21');
console.log('Student IDs, duplicate rollback, archive access and stale writes passed');
const access=(path,who)=>worker.fetch(new Request(origin+'/api/'+path,{headers:{'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'}}),env);
// Include a soft-deleted student and an undone Arabic note in the actual snapshot.
const extra={...mark,uid:crypto.randomUUID(),page:55,mark:{...mark.mark,id:'3:23:1',t:5,note:'راجع الوقف'}};
assert.equal((await call(extra,'b')).status,200);
assert.equal((await call({...extra,action:'remove'},'b')).status,200);
assert.equal((await manage({action:'remove',id:12,version:3})).status,200);
const checkpoint=method=>worker.fetch(new Request(origin+'/api/checkpoint',{method,headers:{'X-Muallim-Backup':'nightly'}}),env);
assert.equal((await (await checkpoint('POST')).json()).verified,true);
assert.equal((await (await checkpoint('GET')).json()).verified,true);
assert.equal((await checkpoint('POST')).status,200);
assert.equal(objects.size,1);
const snap=JSON.parse([...objects.values()][0].body);
assert.equal(snap.students.length,3);
assert.equal(snap.marks.length,3);
assert.equal((await worker.fetch(new Request(origin+'/api/backups'),env)).status,401);
const list=await (await access('backups','a')).json();
const savedPath='backups?key='+list.files[0].name;
for(const path of ['backups','backups?key=now',savedPath]){
 assert.equal((await access(path,'b')).status,403);
 assert.equal((await access(path,'a')).status,200);
}
for(const path of [savedPath,'backups?key=now']){
 const downloaded=await (await access(path,'a')).json();
 const restored=restoreBackup(downloaded);
 for(const sql of ['SELECT * FROM students ORDER BY id','SELECT * FROM marks ORDER BY revision']){
  assert.deepEqual(restored.prepare(sql).all(),db.prepare(sql).all());
 }
 assert.equal(restored.prepare('SELECT archived FROM students WHERE id=12').get().archived,1);
 const item=restored.prepare('SELECT * FROM marks WHERE uid=?').get(extra.uid);
 assert.equal(item.owner,'b');
 assert.equal(item.removed,1);
 assert.equal(JSON.parse(item.payload).note,'راجع الوقف');
 restored.close();
}
assert.throws(()=>restoreBackup({...snap,marks:[...snap.marks,snap.marks[0]]}),/UNIQUE/);
assert.equal((await manage({action:'restore',id:12,version:4})).status,200);
console.log('Manual and scheduled backup restores passed. 3 students and 3 marks matched exactly, duplicate backup row rejected.');
if(!process.argv.includes('--serve'))process.exit(0);
createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname.startsWith('/api/')||['/review.html','/review','/review.js','/inspection.js'].includes(url.pathname)){
   const parts=[];
   for await(const part of req)parts.push(part);
   const who=req.headers.cookie==='teacher=b'?'b':'a';
   const headers={...req.headers,'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test','oai-authenticated-user-full-name':'Teacher '+who};
   const response=await worker.fetch(new Request(url,{headers,method:req.method,body:parts.length?Buffer.concat(parts):undefined}),env);
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
  }
  const f=resolve('dist','.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!f.startsWith(resolve('dist')+'/'))throw Error('not found');
  const type={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'}[extname(f)];
  res.setHeader('content-type',type||'application/octet-stream');
  res.end(f.endsWith('index.html')?readFileSync(f,'utf8').replace('<html ','<html data-shared '):readFileSync(f));
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(3174,'127.0.0.1');
