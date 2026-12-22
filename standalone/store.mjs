// Same object interface as the shared backup service. One transaction per generation.
export function backupStore(db){
 const metadata=r=>r&&({...r,uploaded:new Date(r.uploaded)});
 const head=async key=>metadata(await db.prepare('SELECT * FROM generations WHERE key=?').bind(key).first());
 return {
  head,
  async list({prefix}){
   const {results}=await db.prepare('SELECT * FROM generations WHERE key LIKE ?').bind(prefix+'%').all();
   return {objects:results.map(metadata)};
  },
  async put(key,body){
   const bytes=new TextEncoder().encode(body);
   if(bytes.length>14000000)throw Error('Backup size limit');
   const batch=[db.prepare('INSERT INTO generations VALUES(?,?,?)').bind(key,Date.now(),bytes.length)];
   for(let i=0;i<bytes.length;i+=400000)
    batch.push(db.prepare('INSERT INTO chunks VALUES(?,?,?)').bind(key,i,bytes.slice(i,i+400000).buffer));
   try{await db.batch(batch)}catch(e){
    if(String(e).includes('UNIQUE constraint failed: generations.key'))return null;
    throw e;
   }
   return {key};
  },
  async get(key){
   const meta=await head(key);
   if(!meta)return null;
   const bytes=new Uint8Array(meta.size);
   for(let i=0;i<meta.size;i+=400000){
    const row=await db.prepare('SELECT data FROM chunks WHERE key=? AND n=?').bind(key,i).first();
    if(!row)throw Error('Incomplete backup');
    bytes.set(new Uint8Array(row.data),i);
   }
   return {...meta,body:bytes,text:()=>new TextDecoder().decode(bytes)};
  },
  async delete(keys){
   await db.batch(keys.map(k=>db.prepare('DELETE FROM generations WHERE key=?').bind(k)));
  }
 };
}
