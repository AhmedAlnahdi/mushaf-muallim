import app from './.build/server/index.js';
import {backupStore} from './store.mjs';
import schema from './.build/schema.mjs';
import login from './login.html';
import {restore} from './restore.mjs';

const reply=(body={},status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store',...headers}});
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async code=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),x=>x.toString(16).padStart(2,'0')).join('');
const ttl=30*86400;
const cookie=(token,age)=>({'Set-Cookie':'__Host-muallim='+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age='+age});
const ownerEmail='owner@muallim.invalid';
const bindings=env=>({DB:env.DB,ASSETS:env.ASSETS,BUCKET:backupStore(env.BACKUPS),INSPECTOR_EMAIL:ownerEmail});
// Earlier deployments keyed accounts by role. Upgrade on owner management access,
// including existing sessions that won't run the owner sign-in initializer again.
async function ensureTeacherList(db){
 const {results}=await db.prepare('PRAGMA table_info(accounts)').all();
 if(!results.some(column=>column.name==='role'&&column.pk===1))return;
 const create=schema.DB.find(sql=>sql.startsWith('CREATE TABLE IF NOT EXISTS accounts ('));
 // D1 rolls back the whole batch on failure. IDs and credential hashes stay unchanged.
 await db.batch([
  db.prepare(create.replace('IF NOT EXISTS accounts','accounts_next')),
  db.prepare('INSERT INTO accounts_next(role,id,name,digest) SELECT role,id,name,digest FROM accounts'),
  db.prepare('DROP TABLE accounts'),
  db.prepare('ALTER TABLE accounts_next RENAME TO accounts')
 ]);
}
async function initializeOwner(env,digest){
 for(const binding of ['BACKUPS','DB']){
  const db=env[binding];
  const statements=schema[binding].map(sql=>db.prepare(sql));
  if(binding==='DB')statements.push(db.prepare(
   "INSERT INTO accounts VALUES ('owner','owner','صاحب المصحف',?) ON CONFLICT(id) DO UPDATE SET digest=excluded.digest WHERE digest!=excluded.digest"
  ).bind(digest));
  await db.batch(statements);
 }
}
const validSecret=s=>typeof s==='string'&&s.length>=24&&s.length<=128&&s.trim()===s;
async function handle(req,env,ctx){
 const {pathname:path,origin}=new URL(req.url),db=env.DB,post=req.method==='POST';
 if(path==='/api/checkpoint')return reply({},403);
 if(!post&&req.method!=='GET')return reply({},405);
 if(post&&(req.headers.get('Origin')!==origin||req.headers.get('Content-Type')!=='application/json'))return reply({},403);
 if(post&&Number(req.headers.get('content-length'))>(path==='/api/import'?1500000:16000))return reply({},413);
 if(path==='/api/login'&&post){
  if(!(await env.LOGIN.limit({key:req.headers.get('CF-Connecting-IP')||'local'})).success)return reply({},429);
  const code=(await req.json().catch(()=>null))?.code;
  if(!validSecret(code))return reply({},401);
  const credential=await hash(code);
  if(env.OWNER_MODE==='secret'){
   if(!validSecret(env.OWNER_CODE))return reply({},503);
   if(credential===await hash(env.OWNER_CODE))await initializeOwner(env,credential);
   else if(!/^[a-f0-9]{48}$/.test(code))return reply({},401);
  }
  const token=random(),digest=await hash(token);
  const [_,result]=await db.batch([
   db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()),
   db.prepare('INSERT INTO sessions SELECT ?,digest,? FROM accounts WHERE digest=? AND (role!=\'owner\' OR ?=1)').bind(digest,Date.now()+ttl*1000,credential,Number(env.OWNER_MODE!=='secret'||credential===await hash(env.OWNER_CODE)))
  ]);
  return result.meta.changes?reply({ok:true},200,cookie(token,ttl)):reply({},401);
 }
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-muallim=([a-f0-9]{48})(?:;|$)/)?.[1];
 const digest=token&&await hash(token);
 if(path==='/api/logout'&&post){
  if(digest)await db.prepare('DELETE FROM sessions WHERE digest=?').bind(digest).run();
  return reply({},200,cookie('',0));
 }
 const user=digest&&await db.prepare('SELECT a.role,a.id,a.name,a.digest FROM accounts a JOIN sessions s ON s.credential=a.digest WHERE s.digest=? AND s.expires>?').bind(digest,Date.now()).first();
 const home=['/','/index','/index.html'].includes(path);
 if(!user){
  if(home&&!post)return new Response(login,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
  return reply({},401);
 }
 const admin=user.role==='owner';
 if(admin&&env.OWNER_MODE==='secret'&&(!validSecret(env.OWNER_CODE)||user.digest!==await hash(env.OWNER_CODE))){
  return home?new Response(login,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}):reply({},401);
 }
 if(path==='/api/session')return reply({admin,id:user.id});
 if(path==='/api/import')return admin&&post?restore(req,db,reply):reply({},403);
 if(path==='/api/teacher'){
  if(!admin)return reply({},403);
  await ensureTeacherList(db);
  if(!post){
   const {results:teachers}=await db.prepare("SELECT id,name FROM accounts WHERE role='teacher' ORDER BY rowid").all();
   return reply({teachers});
  }
  const {action,name,id}=await req.json().catch(()=>null)||{};
  if(action==='add'){
   if(typeof name!=='string'||!name.trim()||name.length>60||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(name))return reply({},400);
   const code=random();
   const label=name.normalize('NFC').trim().replace(/\s+/gu,' ');
   const result=await db.prepare("INSERT INTO accounts SELECT 'teacher',?,?,? WHERE NOT EXISTS(SELECT 1 FROM accounts WHERE name=? COLLATE NOCASE)")
    .bind(crypto.randomUUID(),label,await hash(code),label).run();
   return result.meta.changes?reply({code}):reply({},409);
  }
  if(typeof id!=='string'||!['reset','revoke'].includes(action))return reply({},409);
  const code=random();
  const result=await (action==='reset'?db.prepare("UPDATE accounts SET digest=? WHERE role='teacher' AND id=?").bind(await hash(code),id):
   db.prepare("DELETE FROM accounts WHERE role='teacher' AND id=?").bind(id)).run();
  return result.meta.changes?reply(action==='reset'?{code}:{ok:true}):reply({},409);
 }
 if(path.startsWith('/check/')&&!admin)return reply({},403);
 // Construct a fresh internal request. No user-supplied identity or backup headers cross this boundary.
 const headers=new Headers({'oai-authenticated-user-id':user.id,'oai-authenticated-user-full-name':encodeURIComponent(user.name),
  'oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8'});
 if(admin)headers.set('oai-authenticated-user-email',ownerEmail);
 if(post){headers.set('origin',origin);headers.set('content-type','application/json')}
 const response=await app.fetch(new Request(req.url,{method:req.method,headers,body:post?req.body:null}),bindings(env),ctx);
 if(!home)return response;
 const page=new Response(response.body,response);
 page.headers.set('Cache-Control','private, no-store');
 page.headers.set('X-Frame-Options','DENY');
 return page;
}
export default {
 async fetch(req,env,ctx){
  try{return await handle(req,env,ctx)}catch{return reply({error:'unavailable'},503)}
 },
 async scheduled(event,env,ctx){
  const result=await app.fetch(new Request('https://internal.invalid/api/checkpoint',{method:'POST',headers:{'X-Muallim-Backup':'nightly'}}),bindings(env),ctx);
  if(!result.ok||!(await result.json()).verified)throw Error('Nightly backup unavailable');
 }
};
