import {discussions} from './discussions.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'

const digest = value => createHash('sha256').update(value).digest('hex')
const has = (obj, ...names) => Object.keys(obj).length === names.length &&
  names.every(name => Object.hasOwn(obj, name))
const reasons = ['Personal details','Unsafe advice','Harassment']
const positive = n => Number.isSafeInteger(n) && n > 0

export function openQueue(file=':memory:', {moderatorKey,clock=Date.now}={}) {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      digest TEXT UNIQUE NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS letters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner INTEGER UNIQUE NOT NULL REFERENCES sessions ON DELETE CASCADE,
      sample INTEGER NOT NULL CHECK(sample IN(0,1)),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected'))
    );
    CREATE TABLE IF NOT EXISTS flags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter INTEGER NOT NULL,
      topic INTEGER NOT NULL CHECK(topic BETWEEN 0 AND 2),
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','dismissed','hidden')),
      expires INTEGER NOT NULL,
      UNIQUE(reporter,topic)
    );
    CREATE TABLE IF NOT EXISTS decisions (
      kind TEXT NOT NULL, item INTEGER NOT NULL, verdict TEXT NOT NULL, decided INTEGER NOT NULL,
      PRIMARY KEY(kind,item)
    );
  `)
  const sql = s=>db.prepare(s)
  const forum=discussions(db)
  const legacy = sql("SELECT 1 FROM sqlite_master WHERE type='table' AND name='demo'").get()
  // Opt-in only. Never write presence or a last-seen timestamp to SQLite.
  const active=new Map()
  function snapshot(){
    return {bucket:active.size>=5?5*Math.floor(active.size/5):null}
  }
  function purge(){
    const now=clock()
    for(const [id,until] of active)if(until<=now)active.delete(id)
    if(legacy)sql('DELETE FROM demo WHERE expires<=?').run(now)
    sql('DELETE FROM sessions WHERE expires<=?').run(now)
    forum.purge(now)
    sql('DELETE FROM flags WHERE expires<=?').run(now)
    sql('DELETE FROM decisions WHERE decided<=?').run(now-86400000)
  }
  purge()
  const sweep=setInterval(purge,60000)
  sweep.unref()
  function decide(kind,id,verdict){
    db.exec('BEGIN IMMEDIATE')
    try{
      if(kind==='discussion'){
        const ok=forum.decide(id,verdict,clock())
        db.exec('COMMIT')
        return ok
      }
      const update=kind==='letter' ? "UPDATE letters SET status=? WHERE id=? AND status='pending'" :
        "UPDATE flags SET status=? WHERE id=? AND status='open'"
      const changed=sql(update).run(verdict,id).changes
      if(changed)sql('INSERT INTO decisions VALUES(?,?,?,?)').run(kind,id,verdict,clock())
      db.exec('COMMIT')
      return changed
    }catch(err){db.exec('ROLLBACK');throw err}
  }
  function dispatch(route,key,d,reply){
    purge()
    const send=(body,code=200)=>reply(code,JSON.stringify(body),'application/json')
    if(route.startsWith('review/')){
      if(!moderatorKey||key!==moderatorKey)return reply(403)
      if(route==='review/list' && has(d))return send({
        discussions:forum.review(),
        letters:sql("SELECT id,sample FROM letters WHERE status='pending' ORDER BY id").all(),
        reports:sql("SELECT id,topic,reason FROM flags WHERE status='open' ORDER BY id").all(),
        history:sql('SELECT kind,item,verdict,decided FROM decisions UNION ALL SELECT * FROM thread_events ORDER BY decided DESC LIMIT 10').all()
      })
      if(route!=='review/decide'||!has(d,'kind','id','verdict')||!positive(d.id))return reply(400)
      const valid=d.kind==='discussion'?['approved','rejected','removed','restored']:d.kind==='letter'?['approved','rejected']:d.kind==='report'?['hidden','dismissed']:[]
      if(!valid.includes(d.verdict))return reply(400)
      if(!decide(d.kind,d.id,d.verdict))return reply(409)
      return send({status:d.verdict})
    }
    if(route==='presence'&&has(d))return send(snapshot())
    if(route==='feed'&&has(d))return send(sql("SELECT DISTINCT sample FROM letters WHERE status='approved' ORDER BY sample").all())
    if(route==='hidden'&&has(d))return send(sql("SELECT DISTINCT topic FROM flags WHERE status='hidden'").all().map(r=>r.topic))
    if(route==='session'&&has(d)){
      const token=randomUUID()
      sql('INSERT INTO sessions(digest,expires) VALUES(?,?)').run(digest(token),clock()+3600000)
      return send({token},201)
    }
    const owner=key&&sql('SELECT id FROM sessions WHERE digest=?').get(digest(key))?.id
    if(['discussions','discussion','ask','respond','flag','mine','remove'].includes(route))
      return forum.handle(route,d,owner,has,send,reply)
    if(!owner)return reply(401)
    if(route==='presence'&&has(d,'share')&&typeof d.share==='boolean'){
      if(d.share){
        const {expires}=sql('SELECT expires FROM sessions WHERE id=?').get(owner)
        active.set(owner,Math.min(expires,clock()+60000))
      }else active.delete(owner)
      return send(snapshot())
    }
    if(route==='logout'&&has(d)){
      active.delete(owner)
      sql('DELETE FROM sessions WHERE id=?').run(owner)
      forum.purge(clock())
      return send({cleared:true})
    }
    if(route==='submit'&&has(d,'sample')&&[0,1].includes(d.sample)){
      const result=sql('INSERT INTO letters(owner,sample) VALUES(?,?) ON CONFLICT(owner) DO NOTHING').run(owner,d.sample)
      if(!result.changes)return reply(409)
      return send({id:result.lastInsertRowid,status:'pending'},201)
    }
    if(route==='report'&&has(d,'topic','reason')&&[0,1,2].includes(d.topic)&&reasons.includes(d.reason)){
      const result=sql('INSERT INTO flags(reporter,topic,reason,expires) VALUES(?,?,?,?) ON CONFLICT(reporter,topic) DO NOTHING').run(owner,d.topic,d.reason,clock()+86400000)
      return result.changes?send({status:'open'},201):reply(409)
    }
    if(['status','withdraw'].includes(route)&&has(d,'id')&&positive(d.id)){
      if(route==='status'){
        const row=sql('SELECT status FROM letters WHERE owner=? AND id=?').get(owner,d.id)
        return row?send(row):reply(404)
      }
      return sql('DELETE FROM letters WHERE owner=? AND id=?').run(owner,d.id).changes?send({status:'withdrawn'}):reply(404)
    }
    return reply(400)
  }
  function handle(req,res,reply){
    if(req.method!=='POST')return reply(405)
    if(req.headers.origin!=='http://'+req.headers.host)return reply(403)
    if(req.headers['content-type']!=='application/json')return reply(415)
    if(!req.headers['content-length']||Number(req.headers['content-length'])>(['/api/ask','/api/respond'].includes(req.url)?4096:128))return reply(413)
    const key=/^Bearer ([a-f0-9-]{36})$/.exec(req.headers.authorization||'')?.[1]
    let raw=''
    req.setEncoding('utf8')
    req.on('data',c=>raw+=c)
    req.on('end',()=>{
      let data
      try{data=JSON.parse(raw)}catch{return reply(400)}
      if(!data||Array.isArray(data)||typeof data!=='object')return reply(400)
      try{dispatch(req.url.slice(5),key,data,reply)}catch{reply(503)}
    })
  }
  return {handle,close(){clearInterval(sweep);db.close()}}
}
