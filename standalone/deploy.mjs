import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomBytes,createHash} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import './build.mjs';

const config='production.json';
const read=()=>JSON.parse(readFileSync(config,'utf8'));
const wrangler=(...args)=>execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args,'--config',config],{stdio:'inherit'});
if(!existsSync(config)){
 const template=JSON.parse(readFileSync('wrangler.json','utf8'));
 template.name+='-'+randomBytes(4).toString('hex');
 template.d1_databases=[];
 template.vars={OWNER_MODE:'local-key'};
 writeFileSync(config,JSON.stringify(template,null,2),{flag:'wx'});
}
if(!process.env.CLOUDFLARE_API_TOKEN)wrangler('login');
for(const [binding,file] of [['DB','.build/schema.sql'],['BACKUPS','backups.sql']]){
 if(!read().d1_databases.some(d=>d.binding===binding&&d.database_id)){
  wrangler('d1','create',read().name+'-'+binding.toLowerCase(),'--binding',binding,'--update-config');
 }
 if(!read().d1_databases.some(d=>d.binding===binding&&d.database_id))throw Error('Missing D1 binding: '+binding);
 wrangler('d1','execute',binding,'--remote','--file',file,'--yes');
}
const ownerFile='owner-key.local';
if(!existsSync(ownerFile)||process.argv.includes('--reset-owner')){
 const code=randomBytes(24).toString('hex');
 const digest=createHash('sha256').update(code).digest('hex');
 const terminal=createInterface({input:process.stdin,output:process.stdout});
 console.log('\nPrivate owner sign-in code. Save it in your password manager now. Never share it.\n'+code+'\n');
 const ok=await terminal.question('Type SAVED to activate this code: ');
 terminal.close();
 if(ok.trim()!=='SAVED')process.exit(1);
 // Keep only a digest locally and in D1. This is never included in the static client.
 writeFileSync(ownerFile,digest,{mode:0o600});
}
const hash=readFileSync(ownerFile,'utf8').trim();
if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid local owner digest');
const conflict=process.argv.includes('--reset-owner')?'DO UPDATE SET digest=excluded.digest':'DO NOTHING';
wrangler('d1','execute','DB','--remote','--yes','--command',
 "INSERT INTO accounts VALUES ('owner','owner','صاحب المصحف','"+hash+"') ON CONFLICT(role) "+conflict);
wrangler('deploy');
console.log('Keep this folder for updates. Use the workers.dev URL above. Do not share the owner code.');
