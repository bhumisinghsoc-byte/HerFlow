import {randomInt,createHash} from 'node:crypto'

// Local rehearsal only. TEMP tables are connection-local and never written to the pilot database.
export function discussions(db,retention=false){
 db.exec(`PRAGMA temp_store=MEMORY;
 CREATE TEMP TABLE threads(
   id INTEGER PRIMARY KEY,
   author INTEGER NOT NULL,
   parent INTEGER REFERENCES threads(id) ON DELETE CASCADE,
   title TEXT NOT NULL, body TEXT NOT NULL,
   state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected','flagged')),
   reason TEXT,
   UNIQUE(author,parent,body)
 );
 CREATE INDEX temp.by_parent ON threads(parent,state);
 CREATE INDEX temp.by_author ON threads(author);
 CREATE TEMP TABLE seen_flags(
   item INTEGER REFERENCES threads(id) ON DELETE CASCADE,
   actor INTEGER NOT NULL, PRIMARY KEY(item,actor)
 );
 CREATE TEMP TABLE thread_events(
   kind TEXT,item INTEGER,verdict TEXT,decided INTEGER
 );`)
 const sql=s=>db.prepare(s)
 if(retention)db.exec(`CREATE TABLE IF NOT EXISTS kept_posts(
  item INTEGER PRIMARY KEY REFERENCES threads(id) ON DELETE CASCADE,
  digest TEXT NOT NULL UNIQUE, created INTEGER NOT NULL
 ); CREATE INDEX IF NOT EXISTS kept_created ON kept_posts(created);
 CREATE TABLE IF NOT EXISTS feed_order(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, item INTEGER UNIQUE NOT NULL REFERENCES threads(id) ON DELETE CASCADE
 );`)
 const validCode=value=>typeof value==='string'&&/^hf_[a-f0-9]{64}$/.test(value)
 const digest=value=>createHash('sha256').update(value).digest('hex')
 function purge(now){
  if(retention){
   sql(`DELETE FROM threads WHERE NOT EXISTS(SELECT 1 FROM main.sessions s WHERE s.id=threads.author)
     AND NOT EXISTS(SELECT 1 FROM kept_posts k WHERE k.item=threads.id)`).run()
   sql(`DELETE FROM threads WHERE state='pending' AND id IN (SELECT item FROM kept_posts WHERE created<=?)`).run(now-7*86400000)
   sql(`DELETE FROM threads WHERE state='rejected' AND id IN (SELECT item FROM kept_posts)
     AND NOT EXISTS(SELECT 1 FROM thread_events WHERE item=threads.id AND decided>?)`).run(now-86400000)
  }else sql('DELETE FROM threads WHERE NOT EXISTS(SELECT 1 FROM main.sessions s WHERE s.id=threads.author)').run()
  sql('DELETE FROM thread_events WHERE decided<=?').run(now-86400000)
 }
 function review(){
  return sql(`SELECT t.id,t.title,t.body,t.reason,t.state,p.title AS context
   FROM threads t LEFT JOIN threads p ON p.id=t.parent
   WHERE t.state IN ('pending','flagged') AND (t.parent IS NULL OR p.state='approved')
   ORDER BY t.state='flagged' DESC,t.rowid LIMIT 100`).all()
 }
 function decide(id,verdict,now){
  const next={approved:'approved',rejected:'rejected',restored:'approved',removed:'rejected'}
  if(!Object.hasOwn(next,verdict))return false
  const from=['restored','removed'].includes(verdict)?'flagged':'pending'
  const result=sql(`UPDATE threads SET state=?,reason=NULL WHERE id=? AND state=?
    AND (parent IS NULL OR parent IN (SELECT id FROM threads WHERE state='approved' AND parent IS NULL))`).run(next[verdict],id,from)
  if(!result.changes)return false
  sql("INSERT INTO thread_events VALUES('discussion',?,?,?)").run(id,verdict,now)
  return true
 }
 const valid=(v,n)=>typeof v==='string' && v.trim().length>0 && v.length<=n &&
   !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)
 const root=id=>sql("SELECT id,title,body"+(retention?",EXISTS(SELECT 1 FROM kept_posts WHERE item=threads.id) AS kept":"")+" FROM threads WHERE parent IS NULL AND id=? AND state='approved'").get(id)
 function handle(route,d,owner,has,send,reply){
  let keepKey=null
  if(retention&&(route==='ask'||route==='respond')&&Object.hasOwn(d,'keepKey')){
   if(!validCode(d.keepKey)||d.keepAfterLogout!==true)return reply(400)
   keepKey=digest(d.keepKey)
   delete d.keepKey;delete d.keepAfterLogout
  }
  const id=Number.isSafeInteger(d.id)&&d.id>0?d.id:0
  if(retention&&route==='discussions'&&(has(d)||(has(d,'offset')&&Number.isSafeInteger(d.offset)&&d.offset>=0&&d.offset<=1000000))){
   return send(sql(`SELECT t.id,t.title,t.body,count(r.id) AS replies,k.item IS NOT NULL AS kept
    FROM threads t LEFT JOIN feed_order f ON f.item=t.id LEFT JOIN kept_posts k ON k.item=t.id LEFT JOIN threads r ON r.parent=t.id AND r.state='approved'
    WHERE t.parent IS NULL AND t.state='approved' GROUP BY t.id ORDER BY f.seq DESC,t.id LIMIT 100 OFFSET ?`).all(d.offset||0))
  }
  if(route==='discussions'&&has(d)){
   return send(sql(`SELECT t.id,t.title,t.body,count(r.id) AS replies
    FROM threads t LEFT JOIN threads r ON r.parent=t.id AND r.state='approved'
    WHERE t.parent IS NULL AND t.state='approved' GROUP BY t.id LIMIT 100`).all())
  }
  if(route==='discussion'&&has(d,'id')&&id){
   const post=root(id)
   if(!post)return reply(404)
   return send({...post,replies:sql("SELECT id,body FROM threads WHERE parent=? AND state='approved'").all(id)})
  }
  if(!owner)return reply(401)
  if(retention&&route==='mine'&&has(d,'code')&&validCode(d.code)){
   const row=sql('SELECT id,title,body,parent,state,1 AS kept FROM threads JOIN kept_posts ON item=id WHERE digest=?').get(digest(d.code))
   return row?send([row]):reply(404)
  }
  if(retention&&route==='remove'&&id&&has(d,'id','code')&&validCode(d.code)){
   return sql('DELETE FROM threads WHERE id=? AND id IN (SELECT item FROM kept_posts WHERE digest=?)').run(id,digest(d.code)).changes?send({removed:true}):reply(404)
  }
  if(retention&&route==='mine'&&has(d))return send(sql('SELECT id,title,body,parent,state,EXISTS(SELECT 1 FROM kept_posts WHERE item=id) AS kept FROM threads WHERE author=?').all(owner))
  if(route==='mine'&&has(d))return send(sql('SELECT id,title,body,parent,state FROM threads WHERE author=?').all(owner))
  if(route==='remove'&&has(d,'id')&&id)
   return sql('DELETE FROM threads WHERE id=? AND author=?').run(id,owner).changes?send({removed:true}):reply(404)
  if(route==='flag'&&has(d,'id','reason')&&id&&['Personal details','Unsafe advice','Harassment'].includes(d.reason)){
   const item=sql("SELECT author,parent FROM threads WHERE id=? AND state='approved'").get(id)
   if(!item||item.author===owner||(item.parent&&!root(item.parent)))return reply(404)
   if(!sql('INSERT OR IGNORE INTO seen_flags VALUES(?,?)').run(id,owner).changes)return reply(409)
   sql("UPDATE threads SET state='flagged',reason=? WHERE id=?").run(d.reason,id)
   return send({state:'flagged'},201)
  }
  const question=route==='ask'&&has(d,'title','body')&&valid(d.title,90)
  const replyTo=route==='respond'&&has(d,'id','body')&&id
  if(!(question||replyTo)||!valid(d.body,500))return reply(400)
  if(replyTo&&!root(id))return reply(404)
  if(keepKey&&replyTo&&!root(id).kept)return reply(400)
  if(keepKey&&sql('SELECT 1 FROM kept_posts WHERE digest=?').get(keepKey))return reply(409)
  const title=question?d.title.trim():'',body=d.body.trim()
  if(/hf_[a-f0-9]{32}|@|https?:|www\.|(?:\d[ .()-]*){7}/i.test(title+' '+body))return reply(422)
  if(sql('SELECT count(*) AS n FROM threads WHERE author=?').get(owner).n>=10)return reply(429)
  const parent=question?null:id
  if(sql('SELECT 1 FROM threads WHERE author=? AND parent IS ? AND body=?').get(owner,parent,body))return reply(409)
  const item=randomInt(1,2**46)
  sql('INSERT INTO threads(id,author,parent,title,body) VALUES(?,?,?,?,?)').run(item,owner,parent,title,body)
  if(retention&&question)sql('INSERT INTO feed_order(item) VALUES(?)').run(item)
  if(keepKey)sql('INSERT INTO kept_posts(item,digest,created) VALUES(?,?,?)').run(item,keepKey,Date.now())
  return send({id:item,state:'pending'},201)
 }
 return {purge,review,decide,handle}
}
