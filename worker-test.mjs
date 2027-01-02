import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import worker,{Community} from './worker.mjs'
const db=new DatabaseSync(':memory:')
let alarm=null
const ctx={storage:{
 getAlarm:async()=>alarm,setAlarm:async at=>{alarm=at},
 transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}},
 sql:{exec(q,...args){
  if(q.includes('CREATE TABLE')){db.exec(q);return}
  const s=db.prepare(q)
  if(s.columns().length)return {toArray:()=>s.all(...args)}
  return {rowsWritten:s.run(...args).changes}
 }}
}}
const mod=randomBytes(32).toString('hex')
let obj
const env={MODERATOR_KEY:mod,COMMUNITY:{get:()=>obj,idFromName:v=>v}}
obj=new Community(ctx,env)
const origin='https://community.example'
async function api(path,body={},token='',status=200,from=origin){
 const msg=JSON.stringify(body)
 const req=new Request(origin+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:from,'Content-Length':String(Buffer.byteLength(msg)),Authorization:'Bearer '+token},body:msg})
 const res=await worker.fetch(req,env)
 assert.equal(res.status,status,path)
 if(status<400)return res.json()
}
await api('session',{},'',403,'https://different.example')
const a=(await api('session',{},'',201)).token,b=(await api('session',{},'',201)).token
const post={title:'What should I pack?',body:'Any tips for a small travel kit?'}
await api('ask',post,a,400)
const {id}=await api('ask',{...post,consent:true},a,201)
assert.deepEqual(await api('discussions'),[])
await api('review/list',{},a,403)
assert.equal((await api('review/list',{},mod)).discussions[0].id,id)
const decide=(id,verdict)=>api('review/decide',{kind:'discussion',id,verdict},mod)
await decide(id,'approved')
obj=new Community(ctx,env)
assert.equal((await api('discussions'))[0].id,id)
await api('remove',{id},b,404)
const reply=await api('respond',{consent:true,id,body:'A small pouch helps.'},b,201)
assert.equal((await api('discussion',{id})).replies.length,0)
await decide(reply.id,'approved')
assert.equal((await api('discussion',{id})).replies.length,1)
await api('flag',{id,reason:'Personal details'},b,201)
await api('discussion',{id},a,404)
await decide(id,'restored')
await api('remove',{id},a)
assert.deepEqual(await api('mine',{},b),[])
await api('submit',{sample:0},a,201)
await api('logout',{},a)
await api('mine',{},a,401)
assert(alarm)
await obj.alarm()
console.log('PASS local SQLite adapter: origin, consent, moderation, restart, two authors, visibility, reply, report, restore, withdrawal, cleanup')

const secret=()=> 'hf_'+randomBytes(32).toString('hex')
const key1=secret(),key2=secret()
const kept={...post,consent:true,keepAfterLogout:true,keepKey:key1}
const author=(await api('session',{},'',201)).token
await api('ask',{...kept,keepAfterLogout:false},author,400)
await api('ask',{...kept,keepKey:'weak'},author,400)
const first=await api('ask',kept,author,201)
await api('ask',{...kept,body:'different'},author,409)
await api('logout',{},author)
obj=new Community(ctx,env)
assert.equal((await api('mine',{code:key1},b))[0].state,'pending')
await api('mine',{code:secret()},b,404)
await api('remove',{id:first.id,code:secret()},b,404)
assert.deepEqual(await api('discussions'),[])
await decide(first.id,'approved')
const second=await api('respond',{body:'A spare pad',consent:true,id:first.id,keepKey:key2,keepAfterLogout:true},b,201)
await decide(second.id,'approved')
await api('logout',{},b)
const reader=(await api('session',{},'',201)).token
const visible=await api('discussion',{id:first.id})
assert.equal(visible.replies.length,1)
assert.equal(visible.kept,1)
assert(!JSON.stringify(visible).includes('hf_'))
assert(!db.prepare('SELECT digest FROM kept_posts').all().some(x=>x.digest.startsWith('hf_')))
await api('remove',{id:first.id,code:key2},reader,404)
await api('flag',{id:first.id,reason:'Personal details'},reader,201)
await api('discussion',{id:first.id},reader,404)
await decide(first.id,'restored')
await api('remove',{id:first.id,code:key1},reader)
await api('mine',{code:key2},reader,404)
assert.equal(db.prepare('SELECT count(*) n FROM kept_posts').get().n,0)
const temp=await api('ask',{...post,consent:true},reader,201)
await decide(temp.id,'approved')
await api('respond',{id:temp.id,body:'Test',keepKey:secret(),keepAfterLogout:true,consent:true},reader,400)
await api('ask',{...kept,body:'Pending expiry'},reader,201)
db.exec('UPDATE kept_posts SET created=0')
await obj.alarm()
await api('mine',{code:key1},reader,404)
await api('logout',{},reader)
assert.deepEqual(await api('discussions'),[])
console.log('PASS opt-in, restart, moderation, ownership, report, cascade, expiry, temporary cleanup')
const pageSession=(await api('session',{},'',201)).token
const owner=db.prepare('SELECT max(id) AS id FROM sessions').get().id
for(let i=1;i<=101;i++){
 db.prepare("INSERT INTO threads(id,author,title,body,state) VALUES(?,?,?,?,'approved')").run(i,owner,'Topic '+i,'Fictional '+i)
 db.prepare('INSERT INTO feed_order(item) VALUES(?)').run(i)
}
const page1=await api('discussions')
assert.equal(page1.length,100)
assert.equal(page1[0].id,101)
assert.equal((await api('discussions',{offset:100}))[0].id,1)
await api('logout',{},pageSession)
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM feed_order').get().n,0)
console.log('PASS newest first, older discussions and cleanup')

const visit=async()=>(await api('session',{},'',201)).token
const p1=await visit(),p2=await visit(),p3=await visit()
const proof=()=> 'pf_'+randomBytes(32).toString('hex')
const me=proof(),other=proof()
const profile=(profileProof,action,options={},status=200)=>api('profile',{profileProof,action,...options},p2,status)
await profile(me,'create',{adult:true},201)
await profile(other,'create',{adult:true},201)
await profile(proof(),'open',{},401)
const linked=await api('ask',{...kept,keepKey:secret(),profileProof:me,linkProfile:true},p1,201)
await api('logout',{},p1)
assert.equal((await api('mine',{profileProof:me},p2)).length,1)
assert.equal((await api('mine',{profileProof:other},p2)).length,0)
const item={id:linked.id}
await profile(other,'save',{...item,value:true},404)
await decide(item.id,'approved')
await profile(other,'save',{...item,value:true})
await profile(other,'like',{...item,value:true})
assert.equal((await profile(other,'like',{...item,value:true})).likes,1)
assert.equal((await profile(me,'open')).bookmarks.length,0)
assert.equal((await api('discussion',item)).likes,1)
await api('remove',{...item,profileProof:other},p2,404)
const response=await api('respond',{...item,body:'A note',consent:true},p3,201)
await decide(response.id,'approved')
obj=new Community(ctx,env)
const update=(await profile(other,'open')).bookmarks[0]
assert(update.replies>update.seen)
await profile(other,'read',item)
assert.equal((await profile(other,'open')).bookmarks[0].seen,1)
await profile(other,'mute',item)
assert.deepEqual(await api('discussions',{profileProof:other},p2),[])
await api('discussion',{...item,profileProof:other},p2,404)
await profile(other,'unmuteAll')
await profile(other,'delete',{confirm:true})
await profile(other,'open',{},401)
assert.equal((await api('discussion',item)).likes,0)
await api('remove',{...item,profileProof:me},p2)
await api('discussion',item,p2,404)
console.log('PASS anonymous profile isolation, private links, idempotent reactions, bookmarks, reply updates, mute and deletion')
