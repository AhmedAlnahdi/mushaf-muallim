import {spawn,execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import './build.mjs';
const folder=mkdtempSync(join(tmpdir(),'mushaf-'));
const cli='node_modules/wrangler/bin/wrangler.js',local=['--local','--persist-to',folder];
const node=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'});
const code='owner-'+randomBytes(24).toString('base64url');
let server;
try{
 if(process.env.LEGACY_TEST){
  const legacy=randomBytes(24).toString('hex');
  const digest=createHash('sha256').update(legacy).digest('hex');
  process.env.LEGACY_TEST=legacy;
  node(cli,'d1','execute','DB',...local,'--command',`
   CREATE TABLE accounts(role TEXT PRIMARY KEY CHECK(role IN ('owner','teacher')),id TEXT NOT NULL UNIQUE,name TEXT NOT NULL,digest TEXT NOT NULL UNIQUE);
   INSERT INTO accounts VALUES ('teacher','legacy-id','المعلم الثاني','${digest}');`);
 }
 const vars=join(folder,'test.vars');
 writeFileSync(vars,'OWNER_CODE='+code,{mode:0o600});
 writeFileSync('.build/dev.local',code,{mode:0o600});
 server=spawn(process.execPath,[cli,'dev','--env-file',vars,...local,'--test-scheduled','--port','8793'],{stdio:'inherit'});
 for(let i=0;i<80;i++){
  if(server.exitCode!==null)throw Error('Worker unavailable');
  if(await fetch('http://127.0.0.1:8793/').then(r=>r.ok).catch(()=>false))break;
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 node('test.mjs');
 if(process.env.MUSHAF_UI_TEST)execFileSync('python',['test-ui.py'],{stdio:'inherit'});
}finally{
 server?.kill();
 rmSync('.build/dev.local',{force:true});
 rmSync(folder,{force:true,recursive:true});
}
