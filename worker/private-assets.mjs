// Keep inspection and circle review code behind the authenticated Worker.
import {readFileSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2],entry=join(dir,'server/index.js'),assets={};
for(const name of ['inspection.js','review.html','review.js','similar.html','similar.js']){
 const file=join(dir,'client',name);
 const raw=readFileSync(file,'utf8');
 assets[name]=name.endsWith('.html')?raw.replace('<meta charset="utf-8">','<base href="/"><meta charset="utf-8">'):raw;
 unlinkSync(file);
}
const marker='/* PRIVATE_INSPECTION */ {}';
const code=readFileSync(entry,'utf8');
if(!code.includes(marker))throw Error('Missing private asset marker');
writeFileSync(entry,code.replace(marker,()=>JSON.stringify(assets)));
