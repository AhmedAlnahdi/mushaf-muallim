// Offline recovery only. Never connect to the live Site or overwrite an existing file.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,openSync,closeSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

export function restoreBackup(data,destination=':memory:'){
 assert.equal(data?.format,'muallim-v1');
 assert.ok(Array.isArray(data.students)&&Array.isArray(data.marks));
 assert.ok(Number.isFinite(Date.parse(data.created)));
 const ids=new Set(data.students.map(r=>r.id));
 for(const m of data.marks){
  assert.ok(ids.has(m.pupil)||(Number.isInteger(m.pupil)&&m.pupil>=0&&m.pupil<=21),'Missing student');
  assert.ok(Number.isInteger(m.page)&&m.page>=1&&m.page<=604);
  assert.ok([0,1].includes(m.removed)&&m.owner&&m.uid);
  const e=JSON.parse(m.payload);
  assert.ok(typeof e.id==='string'&&Number.isInteger(e.t)&&e.t>=0&&e.t<=5);
  assert.ok(Array.isArray(JSON.parse(m.grouping)));
 }
 if(destination!==':memory:')closeSync(openSync(destination,'wx',0o600));
 const db=new DatabaseSync(destination);
 try{
  db.exec('BEGIN');
  for(const file of ['0000_marks','0001_students','0002_usage']){
   db.exec(readFileSync(new URL('../drizzle/'+file+'.sql',import.meta.url),'utf8'));
  }
  for(const [table,order] of [['students','id'],['marks','revision']]){
   const columns=db.prepare('PRAGMA table_info('+table+')').all().map(c=>c.name);
   const insert=db.prepare('INSERT INTO '+table+' VALUES ('+columns.map(()=>'?').join(',')+')');
   for(const row of data[table])insert.run(...columns.map(c=>row[c]));
   const rows=db.prepare('SELECT * FROM '+table+' ORDER BY '+order).all().map(r=>({...r}));
   assert.deepEqual(rows,[...data[table]].sort((a,b)=>a[order]-b[order]));
  }
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  db.exec('COMMIT');
  return db;
 }catch(e){
  db.exec('ROLLBACK');db.close();throw e;
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,source,destination]=process.argv;
 if(!source)throw Error('Usage: node tools/restore-backup.mjs backup.json [new.sqlite]');
 const data=JSON.parse(readFileSync(source,'utf8'));
 const db=restoreBackup(data,destination);
 db.close();
 console.log('Verified',data.students.length,'students and',data.marks.length,'marks.');
 if(data.pending?.length)console.warn(data.pending.length,'pending operations remain separate in the export. Reconcile them before any production recovery.');
}
