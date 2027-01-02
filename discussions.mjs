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
 if(retention)db.exec(`
 CREATE TABLE IF NOT EXISTS members(id INTEGER PRIMARY KEY AUTOINCREMENT, proof TEXT NOT NULL UNIQUE, alias TEXT UNIQUE NOT NULL);
 CREATE TABLE IF NOT EXISTS marked(
  member INTEGER REFERENCES members ON DELETE CASCADE,item INTEGER REFERENCES threads ON DELETE CASCADE,
  saved INTEGER NOT NULL DEFAULT 0,liked INTEGER NOT NULL DEFAULT 0,seen INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(member,item));
 CREATE INDEX IF NOT EXISTS item_marks ON marked(item,liked);
 CREATE TABLE IF NOT EXISTS muted(member INTEGER REFERENCES members ON DELETE CASCADE,author INTEGER NOT NULL,PRIMARY KEY(member,author));
 CREATE TABLE IF NOT EXISTS linked(item INTEGER PRIMARY KEY REFERENCES threads ON DELETE CASCADE,member INTEGER REFERENCES members ON DELETE CASCADE);
 CREATE INDEX IF NOT EXISTS member_links ON linked(member);
 `)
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
  let member=0,alias='',attach=false
  if(retention&&Object.hasOwn(d,'profileProof')){
   if(!owner||typeof d.profileProof!=='string'||!/^pf_[a-f0-9]{64}$/.test(d.profileProof))return reply(401)
   const hash=digest(d.profileProof)
   delete d.profileProof
   if(route==='profile'&&d.action==='create'&&has(d,'action','adult')&&d.adult===true){
    if(sql('SELECT 1 FROM members WHERE proof=?').get(hash))return reply(409)
    const name='Petal '+randomInt(100000000,1000000000)
    sql('INSERT INTO members(proof,alias) VALUES(?,?)').run(hash,name)
    return send({alias:name},201)
   }
   const person=sql('SELECT id,alias FROM members WHERE proof=?').get(hash)
   if(!person)return reply(401)
   member=person.id;alias=person.alias
  }
  const hidden=(author,item)=>member&&sql(`SELECT 1 FROM muted WHERE member=? AND (author=? OR author=-(SELECT member FROM linked WHERE item=?))`).get(member,author,item)
  const owns=item=>!!member&&!!sql('SELECT 1 FROM linked WHERE item=? AND member=?').get(item,member)
  let keepKey=null
  if(retention&&(route==='ask'||route==='respond')&&Object.hasOwn(d,'keepKey')){
   if(!validCode(d.keepKey)||d.keepAfterLogout!==true)return reply(400)
   if(member&&d.linkProfile===true){attach=true;delete d.linkProfile}
   keepKey=digest(d.keepKey)
   delete d.keepKey;delete d.keepAfterLogout
  }
  const id=Number.isSafeInteger(d.id)&&d.id>0?d.id:0
  if(retention&&route==='profile'){
   if(!member)return reply(401)
   const action=d.action
   if(action==='open'&&has(d,'action')){
    const bookmarks=sql(`SELECT t.id,t.title,m.seen,count(r.id) AS replies FROM marked m JOIN threads t ON m.item=t.id
     LEFT JOIN threads r ON r.parent=t.id AND r.state='approved' AND NOT EXISTS(SELECT 1 FROM muted WHERE member=? AND (author=r.author OR author=-(SELECT member FROM linked WHERE item=r.id)))
     WHERE m.member=? AND m.saved=1 AND t.state='approved' AND NOT EXISTS(SELECT 1 FROM muted WHERE member=? AND (author=t.author OR author=-(SELECT member FROM linked WHERE item=t.id)))
     GROUP BY t.id ORDER BY m.rowid DESC LIMIT 200`).all(member,member,member)
    return send({alias,bookmarks,muted:sql('SELECT count(*) AS n FROM muted WHERE member=?').get(member).n})
   }
   if(action==='unmuteAll'&&has(d,'action')){sql('DELETE FROM muted WHERE member=?').run(member);return send({ok:true})}
   if(action==='delete'&&has(d,'action','confirm')&&d.confirm===true){
    sql('DELETE FROM members WHERE id=?').run(member);return send({ok:true})
   }
   if(!id)return reply(400)
   const item=sql("SELECT id,parent,author FROM threads WHERE id=? AND state='approved'").get(id)
   if(!item||hidden(item.author,id))return reply(404)
   if(item.parent){
    const parent=sql("SELECT author FROM threads WHERE id=? AND state='approved'").get(item.parent)
    if(!parent||hidden(parent.author,item.parent))return reply(404)
   }
   if(action==='mute'&&has(d,'action','id')){
    if(item.author===owner||owns(id))return reply(409)
    const target=sql('SELECT member FROM linked WHERE item=?').get(id)
    sql('INSERT OR IGNORE INTO muted(member,author) VALUES(?,?)').run(member,target?-target.member:item.author)
    return send({ok:true})
   }
   if(item.parent||!['save','like','read'].includes(action))return reply(400)
   if(action==='read'?!has(d,'action','id'):(!has(d,'action','id','value')||typeof d.value!=='boolean'))return reply(400)
   const n=sql(`SELECT count(*) AS n FROM threads r WHERE parent=? AND state='approved' AND NOT EXISTS(SELECT 1 FROM muted WHERE member=? AND (author=r.author OR author=-(SELECT member FROM linked WHERE item=r.id)))`).get(id,member).n
   if(action==='save'&&d.value&&sql('SELECT count(*) AS n FROM marked WHERE member=? AND saved=1').get(member).n>=200)return reply(429)
   if(action!=='read')sql('INSERT OR IGNORE INTO marked(member,item) VALUES(?,?)').run(member,id)
   if(action==='save')sql('UPDATE marked SET saved=?,seen=? WHERE member=? AND item=?').run(+d.value,n,member,id)
   if(action==='read')sql('UPDATE marked SET seen=? WHERE member=? AND item=? AND saved=1').run(n,member,id)
   if(action==='like')sql('UPDATE marked SET liked=? WHERE member=? AND item=?').run(+d.value,member,id)
   sql('DELETE FROM marked WHERE member=? AND item=? AND liked=0 AND saved=0').run(member,id)
   return send({likes:sql('SELECT count(*) AS n FROM marked WHERE item=? AND liked=1').get(id).n})
  }
  if(retention&&route==='discussions'&&(has(d)||(has(d,'offset')&&Number.isSafeInteger(d.offset)&&d.offset>=0&&d.offset<=1000000))){
   return send(sql(`SELECT t.id,t.title,t.body,count(r.id) AS replies,k.item IS NOT NULL AS kept
    FROM threads t LEFT JOIN feed_order f ON f.item=t.id LEFT JOIN kept_posts k ON k.item=t.id LEFT JOIN threads r ON r.parent=t.id AND r.state='approved'
    AND NOT EXISTS(SELECT 1 FROM muted WHERE member=? AND (author=r.author OR author=-(SELECT member FROM linked WHERE item=r.id)))
    WHERE t.parent IS NULL AND t.state='approved' AND NOT EXISTS(SELECT 1 FROM muted WHERE member=? AND (author=t.author OR author=-(SELECT member FROM linked WHERE item=t.id)))
    GROUP BY t.id ORDER BY f.seq DESC,t.id LIMIT 100 OFFSET ?`).all(member,member,d.offset||0))
  }
  if(route==='discussions'&&has(d)){
   return send(sql(`SELECT t.id,t.title,t.body,count(r.id) AS replies
    FROM threads t LEFT JOIN threads r ON r.parent=t.id AND r.state='approved'
    WHERE t.parent IS NULL AND t.state='approved' GROUP BY t.id LIMIT 100`).all())
  }
  if(route==='discussion'&&has(d,'id')&&id){
   const post=root(id)
   if(!post)return reply(404)
   if(retention){
    if(hidden(sql('SELECT author FROM threads WHERE id=?').get(id).author,id))return reply(404)
    const stats=sql('SELECT saved,liked FROM marked WHERE member=? AND item=?').get(member,id)
    const likes=sql('SELECT count(*) AS n FROM marked WHERE item=? AND liked=1').get(id).n
    return send({...post,likes,saved:!!stats?.saved,liked:!!stats?.liked,replies:sql(`SELECT id,body FROM threads r WHERE parent=? AND state='approved'
     AND NOT EXISTS(SELECT 1 FROM muted WHERE member=? AND (author=r.author OR author=-(SELECT member FROM linked WHERE item=r.id)))`).all(id,member)})
   }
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
  if(retention&&route==='mine'&&has(d))return send(sql('SELECT id,title,body,parent,state,EXISTS(SELECT 1 FROM kept_posts WHERE item=id) AS kept FROM threads WHERE author=? OR id IN (SELECT item FROM linked WHERE member=?)').all(owner,member))
  if(route==='mine'&&has(d))return send(sql('SELECT id,title,body,parent,state FROM threads WHERE author=?').all(owner))
  if(route==='remove'&&has(d,'id')&&id&&owns(id)){
   sql('DELETE FROM threads WHERE id=?').run(id);return send({removed:true})
  }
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
  if(/(?:hf|pf|flow)_[a-f0-9]{16}|@|https?:|www\.|(?:\d[ .()-]*){7}/i.test(title+' '+body))return reply(422)
  if(sql('SELECT count(*) AS n FROM threads WHERE author=?').get(owner).n>=10)return reply(429)
  const parent=question?null:id
  if(sql('SELECT 1 FROM threads WHERE author=? AND parent IS ? AND body=?').get(owner,parent,body))return reply(409)
  const item=randomInt(1,2**46)
  sql('INSERT INTO threads(id,author,parent,title,body) VALUES(?,?,?,?,?)').run(item,owner,parent,title,body)
  if(retention&&question)sql('INSERT INTO feed_order(item) VALUES(?)').run(item)
  if(attach)sql('INSERT INTO linked(item,member) VALUES(?,?)').run(item,member)
  if(keepKey)sql('INSERT INTO kept_posts(item,digest,created) VALUES(?,?,?)').run(item,keepKey,Date.now())
  return send({id:item,state:'pending'},201)
 }
 return {purge,review,decide,handle}
}
