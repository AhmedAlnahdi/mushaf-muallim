// The deployment build replaces this object with assets excluded from the public directory.
const inspectionAssets=/* PRIVATE_INSPECTION */ {};
function isOwner(request,env){
 const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 return Boolean(teacher(request)&&email&&env.INSPECTOR_EMAIL&&email===env.INSPECTOR_EMAIL.trim().toLowerCase());
}
// Identity is supplied by the private Sites gateway. Only invited teachers may access this Site.
const answer=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function teacher(request){
 const owner=request.headers.get('oai-authenticated-user-id');
 if(!owner)return null;
 let name=request.headers.get('oai-authenticated-user-full-name');
 if(name&&request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){
  try{name=decodeURIComponent(name)}catch{name=null}
 }
 const author=(name||request.headers.get('oai-authenticated-user-email')?.split('@')[0]||'معلّم').slice(0,64);
 return {owner,author};
}
// Colour index, then x,y steps. See strokeArt in dist/app.js.
const validInk=s=>typeof s==='string'&&s.length<=3000&&/^[0-7](?: -?\d{1,4},-?\d{1,4}){2,}(?:;[0-7](?: -?\d{1,4},-?\d{1,4}){2,})*$/.test(s);
const next='(SELECT COALESCE(MAX(revision),0)+1 FROM marks)';
const available='(SELECT COUNT(*) FROM marks WHERE pupil=? AND page=? AND grouping=? AND removed=0)<50';
async function edit(db,user,pupil,body){
 const {uid,page,action}=body;
 if(typeof uid!=='string'||!/^[a-f0-9-]{36}$/.test(uid)||!integer(page,1,604))return answer({},400);
 let result;
 if(action==='add'){
  const {id,t,p,topic,note,ink}=body.mark||{};
  if(typeof id!=='string'||!/^\d{1,3}:\d{1,3}:\d{1,3}$/.test(id)||!integer(t,0,6)||!integer(p,0,200)||(t===6?!validInk(ink)||p||topic||note:ink!==undefined)||
     typeof note!=='string'||note.length>400||typeof topic!=='string'||topic.length>60)return answer({},400);
  const grouping=JSON.stringify([id,t,p,topic,t===5?note.normalize('NFC').trim().replace(/\s+/gu,' '):t===6?uid:'']);
  // After erasing part of a drawing, keep the date of the teacher's own original.
  let time=Date.now();
  if(t===6&&typeof body.from==='string'){
   const old=await db.prepare('SELECT payload FROM marks WHERE uid=? AND pupil=? AND page=? AND owner=?').bind(body.from,pupil,page,user.owner).first();
   if(old)time=JSON.parse(old.payload).time;
  }
  const payload=JSON.stringify({id,t,p,topic,note,ink,time});
  // The count and insert form a single SQLite statement even under concurrent taps.
  result=await db.prepare('INSERT OR IGNORE INTO marks(uid,pupil,page,owner,author,payload,grouping,revision) SELECT ?,?,?,?,?,?,?,'+next+' WHERE '+available)
   .bind(uid,pupil,page,user.owner,user.author,payload,grouping,pupil,page,grouping).run();
 }else if(action==='remove'||action==='restore'){
  const row=await db.prepare('SELECT grouping FROM marks WHERE uid=? AND pupil=? AND page=? AND owner=?').bind(uid,pupil,page,user.owner).first();
  if(!row)return answer({},403);
  const remove=Number(action==='remove');
  const args=[remove,uid,user.owner,remove];
  if(!remove)args.push(pupil,page,row.grouping);
  result=await db.prepare('UPDATE marks SET removed=?,revision='+next+' WHERE uid=? AND owner=? AND removed!=?'+(remove?'':' AND '+available)).bind(...args).run();
 }else return answer({},400);
 if(!result.meta.changes){
  const row=await db.prepare('SELECT removed FROM marks WHERE uid=? AND owner=? AND pupil=? AND page=?').bind(uid,user.owner,pupil,page).first();
  if(!row||(action==='restore'&&row.removed))return answer({limit:true},409);
 }
 return answer({ok:true});
}

const rosterSQL=`SELECT s.id,s.name,s.archived,s.version,COUNT(DISTINCT m.page) AS total
 FROM students s LEFT JOIN marks m ON m.pupil=s.id AND m.removed=0 GROUP BY s.id
 UNION ALL SELECT pupil,NULL,1,0,COUNT(DISTINCT CASE WHEN removed=0 THEN page END)
 FROM marks WHERE pupil BETWEEN 0 AND 21 AND NOT EXISTS(SELECT 1 FROM students WHERE id=marks.pupil)
 GROUP BY pupil ORDER BY 1`;
async function roster(db,user){
 const {results}=await db.prepare(rosterSQL).all();
 return answer({results:user.admin?results:results.filter(row=>!row.archived),author:user.author});
}
async function manage(db,user,body){
 const {action,id,version}=body;
 if(!user.admin&&action!=='add'&&action!=='rename')return answer({},403);
 const clean=v=>typeof v==='string'?v.normalize('NFC').trim().replace(/\s+/gu,' '):'';
 const valid=v=>v.length>0&&v.length<=80&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(v);
 let result;
 try{
  if(action==='add'){
   if(!Array.isArray(body.names)||!integer(body.names.length,1,100))return answer({},400);
   const names=body.names.map(clean);
   if(!names.every(valid))return answer({},400);
   // Reserve 0–21 for the former demo. IDs survive removal and are never reassigned.
   result=await db.prepare(`INSERT INTO students(id,name)
    SELECT (SELECT MAX(21,COALESCE(MAX(id),21)) FROM students)+1+key,value FROM json_each(?)`)
    .bind(JSON.stringify(names)).run();
  }else{
   if(!integer(id,0,Number.MAX_SAFE_INTEGER)||!integer(version,0,Number.MAX_SAFE_INTEGER))return answer({},400);
   const name=clean(body.name);
   if(action==='restore'&&version===0&&id<=21&&valid(name)){
    result=await db.prepare('INSERT INTO students(id,name) SELECT ?,? WHERE EXISTS(SELECT 1 FROM marks WHERE pupil=?) AND NOT EXISTS(SELECT 1 FROM students WHERE id=?)').bind(id,name,id,id).run();
   }else if(action==='rename'&&valid(name)){
    result=await db.prepare('UPDATE students SET name=?,version=version+1 WHERE id=? AND version=? AND archived=0').bind(name,id,version).run();
   }else if(action==='remove'||action==='restore'){
    const archived=Number(action==='remove');
    result=await db.prepare('UPDATE students SET archived=?,version=version+1 WHERE id=? AND version=? AND archived!=?').bind(archived,id,version,archived).run();
   }else return answer({},400);
  }
 }catch(e){
  if(String(e).includes('UNIQUE constraint'))return answer({error:'duplicate'},409);
  throw e;
 }
 if(!result.meta.changes)return answer({error:'stale'},409);
 return roster(db,user);
}
async function dataRequest(request,env){
  const url=new URL(request.url);
  if(!['/api/marks','/api/students'].includes(url.pathname))return env.ASSETS.fetch(request);
  const user=teacher(request);
  if(!user)return answer({},401);
  user.admin=isOwner(request,env);
  const db=env.DB,students=url.pathname==='/api/students';
  let body;
  if(request.method==='POST'){
   if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')return answer({},403);
   const text=await request.text();
   if(text.length>(students?12000:4096))return answer({},413);
   try{body=JSON.parse(text)}catch{return answer({},400)}
   if(students)return manage(db,user,body||{});
  }else if(request.method==='GET'){
   if(students||!url.searchParams.has('pupil'))return roster(db,user);
  }else return answer({},405);
  const pupil=Number(url.searchParams.get('pupil'));
  if(!url.searchParams.get('pupil')||!integer(pupil,0,Number.MAX_SAFE_INTEGER))return answer({},400);
  const student=await db.prepare('SELECT name FROM students WHERE id=? AND archived=0').bind(pupil).first();
  if(!student)return answer({error:'removed'},404);
  if(request.method==='POST'){
   if(body?.account&&body.account!==encodeURIComponent(user.owner))return answer({},403);
   return edit(db,user,pupil,body||{});
  }
  const after=Number(url.searchParams.get('after')||0);
  if(!integer(after,0,Number.MAX_SAFE_INTEGER))return answer({},400);
  const {results}=await db.prepare('SELECT uid,page,author,owner=? AS mine,payload,removed,revision FROM marks WHERE pupil=? AND revision>? ORDER BY revision LIMIT 250').bind(user.owner,pupil,after).all();
  return answer({name:student.name,author:user.author,changes:results.map(({payload,...row})=>({...JSON.parse(payload),...row}))});
 }

// D1 exposes per-statement cost, not the hosting provider's billing dashboard.
// Batch read-only telemetry to avoid turning every page poll into a database write.
const free={bytes:500000000,reads:5000000,writes:100000,requests:100000};
const utc=()=>new Date().toISOString().slice(0,10);
const riyadh=()=>new Date(Date.now()+10800000).toISOString().slice(0,10);
const counters=()=>({day:utc(),requests:0,reads:0,writes:0});
let buffer=counters(),base=counters(),size=0;
function usage(){
 const used={bytes:size};
 for(const k of ['reads','writes','requests'])used[k]=base[k]+buffer[k];
 const ratio=Math.max(...Object.keys(free).map(k=>used[k]/free[k]));
 return {day:utc(),used,free,level:[95,85,70].find(n=>ratio>=n/100)||0};
}
function count(meta){
 if(!meta)return;
 buffer.reads+=meta.rows_read||0;
 buffer.writes+=meta.rows_written||0;
 if(meta.size_after)size=meta.size_after;
}
function metered(db){
 function statement(s){
  return {
   bind:(...args)=>statement(s.bind(...args)),
   async all(){const r=await s.all();count(r.meta);return r},
   async first(){return (await this.all()).results[0]},
   async run(){const r=await s.run();count(r.meta);return r}
  };
 }
 return {prepare:sql=>statement(db.prepare(sql))};
}
async function report(db,force){
 if(force||buffer.requests>=60||buffer.writes>0){
  const sent=buffer;
  buffer=counters();
  try{
   const r=await db.prepare(`INSERT INTO usage_day VALUES(?,?,?,?)
    ON CONFLICT(day) DO UPDATE SET requests=requests+excluded.requests,reads=reads+excluded.reads,writes=writes+excluded.writes
    RETURNING *`).bind(sent.day,sent.requests,sent.reads+1,sent.writes+1).all();
   if(r.results[0]&&r.results[0].day===utc())base=r.results[0];
   if(r.meta?.size_after)size=r.meta.size_after;
  }catch{
   for(const k of ['requests','reads','writes'])buffer[k]+=sent[k];
  }
 }
 return usage();
}
async function snapshot(db){
 // Both tables are read in the same transaction, including archived students and undone marks.
 const [people,marks]=await db.batch([db.prepare('SELECT * FROM students ORDER BY id'),db.prepare('SELECT * FROM marks ORDER BY revision')]);
 count(people.meta);count(marks.meta);
 return {format:'muallim-v1',created:new Date().toISOString(),students:people.results,marks:marks.results};
}
const folder='muallim/v1/';
const fileFor=(kind)=>folder+riyadh()+'-'+kind+'.json';
async function checkpoint(env,kind){
 const store=env.BUCKET,key=fileFor(kind);
 if(!store)throw Error('No backup storage');
 const existing=await store.head(key);
 if(existing)return existing;
 const data=await snapshot(env.DB);
 const body=JSON.stringify(data);
 const object=await store.put(key,body,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
 const saved=await store.get(key);
 if(!saved||!saved.size||(object&&await saved.text()!==body))throw Error('Backup verification failed');
 // Remove only older verified generations. Keep fourteen daily pairs at most.
 const {objects}=await store.list({prefix:folder});
 const keys=objects.map(o=>o.key).filter(k=>k.endsWith('-'+kind+'.json')).sort().reverse().slice(14);
 if(keys.length)await store.delete(keys);
 return saved;
}
let lastOpening='';
async function api(request,env,ctx){
 const url=new URL(request.url),path=url.pathname;
 // Private Sites dispatch authenticates the scheduled service before reaching this route.
 // No names, identities or records are returned to the service.
 if(path==='/api/checkpoint'){
  if(teacher(request)&&!isOwner(request,env))return answer({},403);
  if(request.headers.get('X-Muallim-Backup')!=='nightly'||!env.BUCKET)return answer({},403);
  if(request.method==='POST')await checkpoint(env,request.headers.get('X-Muallim-Mode')==='open'?'open':'night');
  else if(request.method!=='GET')return answer({},405);
  const saved=await env.BUCKET.head(fileFor(request.headers.get('X-Muallim-Mode')==='open'?'open':'night'));
  return answer({verified:!!saved,day:riyadh(),bytes:saved?.size||0});
 }
 const user=teacher(request);
 if(!user)return answer({},401);
 if(path==='/api/backups'){
  if(!isOwner(request,env))return answer({},403);
  if(request.method!=='GET')return answer({},405);
  const key=url.searchParams.get('key');
  const headers={'Cache-Control':'private, no-store','Content-Type':'application/json','Content-Disposition':'attachment; filename="muallim-'+riyadh()+'.json"'};
  if(key==='now')return new Response(JSON.stringify(await snapshot(env.DB)),{headers});
  if(key){
   if(!/^\d{4}-\d\d-\d\d-(night|open)\.json$/.test(key))return answer({},400);
   const item=await env.BUCKET.get(folder+key);
   return item?new Response(item.body,{headers}):answer({},404);
  }
  const {objects}=await env.BUCKET.list({prefix:folder});
  return answer({files:objects.map(o=>({name:o.key.slice(folder.length),time:o.uploaded,size:o.size})).sort((a,b)=>b.time-a.time)});
 }
 const response=await dataRequest(request,{DB:metered(env.DB),INSPECTOR_EMAIL:env.INSPECTOR_EMAIL});
 response.headers.set('X-Muallim-Account',encodeURIComponent(user.owner));
 // First active visit of the day provides an additional fallback even if the schedule is paused.
 if(response.ok&&ctx&&env.BUCKET&&lastOpening!==riyadh()){
  const day=riyadh();
  ctx.waitUntil(checkpoint(env,'open').then(()=>{lastOpening=day}).catch(()=>console.error('Daily backup unavailable')));
 }
 return response;
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url),path=url.pathname;
  const inspecting=['/','/index','/index.html'].includes(path)&&['debug','book','page'].some(k=>url.searchParams.has(k));
  if(inspecting||['/review','/review.html','/review.js','/api/review','/similar','/similar.html','/similar.js','/api/similar','/api/inspection.js','/inspection.js'].includes(path)){
   if(!isOwner(request,env))return new Response('Forbidden',{status:403,headers:{'Cache-Control':'private, no-store'}});
   if(!inspecting){
    const name=path.split('/').pop(),html=!name.endsWith('.js');
    const file=html&&!name.endsWith('.html')?name+'.html':name;
    const source=inspectionAssets[file];
    if(!source)return answer({},404);
    return new Response(source,{headers:{'Cache-Control':'private, no-store','Content-Type':html?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}});
   }
  }
  if(!['/api/marks','/api/students','/api/backups','/api/checkpoint'].includes(path))return env.ASSETS.fetch(request);
  if(buffer.day!==utc()){buffer=counters();base=counters()}
  buffer.requests++;
  let r;
  try{r=await api(request,env,ctx)}catch{return answer({error:'unavailable'},503)}
  if(r.ok){
   const totals=await report(env.DB,path==='/api/backups'||path==='/api/checkpoint'||request.method==='POST'||buffer.requests===1&&base.requests===0);
   if(isOwner(request,env)){
    r.headers.set('X-Muallim-Owner','yes');
    if(path==='/api/students')r.headers.set('X-Muallim-Inspector','yes');
   }
   r.headers.set('X-Muallim-Usage',JSON.stringify(totals));
  }
  return r;
 }
};
