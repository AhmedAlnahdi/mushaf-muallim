// Accept a small owner export once, atomically, before the new roster has any data.
export async function restore(req,db,reply){
 const text=await req.text();
 if(new TextEncoder().encode(text).length>1500000)return reply({},413);
 const data=JSON.parse(text||'null');
 const {students,marks}=data||{};
 const number=n=>Number.isSafeInteger(n)&&n>=0;
 const label=(s,max)=>typeof s==='string'&&s.length<=max&&s.trim().length;
 if(data?.format!=='muallim-v1'||!Array.isArray(students)||!Array.isArray(marks)||!students.length||
  !students.every(s=>s&&number(s.id)&&label(s.name,80)&&number(s.version)&&[0,1].includes(s.archived)))return reply({},400);
 const ids=new Set(students.map(s=>s.id));
 const validInk=s=>typeof s==='string'&&s.length<=3000&&/^[0-7](?: -?\d{1,4},-?\d{1,4}){2,}(?:;[0-7](?: -?\d{1,4},-?\d{1,4}){2,})*$/.test(s);
 const authors=new Set();
 for(const row of marks){
  if(!row||!ids.has(row.pupil)||!label(row.owner,256)||!label(row.author,64)||!number(row.page)||row.page<1||row.page>604||
    !number(row.revision)||!row.revision||![0,1].includes(row.removed)||!label(row.payload,4096)||!label(row.uid,36)||!/^[a-f0-9-]{36}$/.test(row.uid))return reply({},400);
  authors.add(row.owner);
  let m;
  try{m=JSON.parse(row.payload)}catch{return reply({},400)}
  if(!m||typeof m.id!=='string'||!/^\d{1,3}:\d{1,3}:\d{1,3}$/.test(m.id)||!number(m.t)||m.t>6||(m.t===6&&!validInk(m.ink))||!number(m.p)||m.p>200||!number(m.time)||
   typeof m.topic!=='string'||m.topic.length>60||typeof m.note!=='string'||m.note.length>400)return reply({},400);
  row.grouping=JSON.stringify([m.id,m.t,m.p,m.topic,m.t===5?m.note.normalize('NFC').trim().replace(/\s+/gu,' '):m.t===6?row.uid:'']);
 }
 // Original private Sites exports have a single author. Preserve distinct IDs on multi-author restores.
 if(authors.size===1&&marks[0].owner!=='owner'&&!/^[a-f0-9-]{36}$/.test(marks[0].owner))for(const row of marks)row.owner='owner';
 try{
  await db.batch([
   db.prepare(`INSERT INTO students(id,name,archived,version)
    SELECT CASE WHEN EXISTS(SELECT 1 FROM students) OR EXISTS(SELECT 1 FROM marks) THEN 'blocked' ELSE value->>'$.id' END,
    value->>'$.name',value->>'$.archived',value->>'$.version' FROM json_each(?)`).bind(JSON.stringify(students)),
   db.prepare(`INSERT INTO marks SELECT value->>'$.uid',value->>'$.pupil',value->>'$.page',value->>'$.owner',value->>'$.author',
     value->>'$.payload',value->>'$.grouping',value->>'$.removed',value->>'$.revision' FROM json_each(?)`).bind(JSON.stringify(marks))
  ]);
 }catch(e){
  if(/constraint|datatype mismatch/i.test(String(e)))return reply({},409);
  throw e;
 }
 return reply({ok:true});
}
