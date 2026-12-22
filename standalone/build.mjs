import {gunzipSync} from 'node:zlib';
import {cpSync,readFileSync as read,writeFileSync as write,mkdirSync,rmSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {basename} from 'node:path';
rmSync('.build',{recursive:true,force:true});
mkdirSync('.build/server',{recursive:true});
cpSync('../dist','.build/client',{recursive:true,filter:p=>!/^Harakat-|^(381|484)\.json$|^recover\.html$/.test(basename(p))});
const index='.build/client/index.html';
write(index,read(index,'utf8').replace('<html lang','<html data-shared lang')
 .replace('تُحفظ العلامات في هذا المتصفح','جارٍ الاتصال بالمصاحف المشتركة…')
 .replace('</head>','<script src="/accounts.js?v=2"></script></head>')
 .replace('<button id="backups"',read('panel.html','utf8')+'<button id="backups"'));
cpSync('accounts.js','.build/client/accounts.js');
cpSync('../worker/index.mjs','.build/server/index.js');
execFileSync(process.execPath,['../worker/private-assets.mjs','.build']);
const sql=readdirSync('../drizzle').filter(x=>x.endsWith('.sql')).sort().map(x=>read('../drizzle/'+x,'utf8')).join('\n');
write('.build/schema.sql',sql.replace(/CREATE (TABLE|(?:UNIQUE )?INDEX) /g,'CREATE $1 IF NOT EXISTS ')+'\n'+read('auth.sql','utf8'));

// Only the server bundle receives the schema. These files contain simple CREATE statements.
const statements=path=>read(path,'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean);
write('.build/schema.mjs','export default '+JSON.stringify({
 DB:statements('.build/schema.sql'), BACKUPS:statements('backups.sql')
})+';');

// Lightweight lookup for reports, so opening one doesn't fetch hundreds of drawings.
const words={};
for(let page=1;page<=604;page++){
 for(const w of JSON.parse(gunzipSync(read('.build/client/pages/'+page+'.gz')))){
  if(!w.end)words[w.id]=w.text;
 }
}
write('.build/client/pages/words.json',JSON.stringify(words));
