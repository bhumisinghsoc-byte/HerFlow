import {create} from './server.mjs'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'hf-')),file=join(dir,'demo.sqlite')
let now=Date.now(),s,origin
const mod=randomUUID()
async function start(){
 s=create(file,{moderatorKey:mod,clock:()=>now})
 await new Promise(r=>s.listen(0,'127.0.0.1',r))
 origin='http://127.0.0.1:'+s.address().port
}
const stop=()=>new Promise(r=>s.close(r))
async function call(token,route,data={},expected=200,source=origin){
 const r=await fetch(origin+'/api/'+route,{method:'POST',headers:{'content-type':'application/json',origin:source,authorization:'Bearer '+token},body:JSON.stringify(data)})
 assert.equal(r.status,expected,route+' returned '+r.status)
 if(r.ok)return r.json()
}
await start()
try{
 const a=(await call('','session',{},201)).token,b=(await call('','session',{},201)).token
 await call('','submit',{sample:0},401)
 await call(a,'submit',{sample:0},403,'https://invalid.example')
 await call(a,'submit',{sample:1,author:3},400)
 await call(a,'submit',{sample:123},400)
 await call(a,'submit',{sample:'a'.repeat(160)},413)
 const {id}=await call(a,'submit',{sample:0},201)
 await call(a,'submit',{sample:1},409)
 for(const path of ['status','withdraw'])await call(b,path,{id},404)
 assert.deepEqual(await call('','feed'),[])
 const decide={kind:'letter',id,verdict:'approved'}
 await call(a,'review/list',{},403)
 await call(a,'review/decide',decide,403)
 await call(mod,'review/decide',{...decide,verdict:'hidden'},400)
 await call(mod,'review/decide',decide)
 await call(mod,'review/decide',decide,409)
 assert.deepEqual(await call('','feed'),[{sample:0}])
 await call(a,'withdraw',{id})
 assert.deepEqual(await call('','feed'),[])
 const other=await call(b,'submit',{sample:1},201)
 await call(mod,'review/decide',{...decide,id:other.id,verdict:'rejected'})
 assert.deepEqual(await call('','feed'),[])

 const question={title:'Where can I keep a spare pouch?',body:'Fictional test details'}
 await call(a,'ask',{...question,body:'test@example.com'},422)
 await call(a,'ask',{...question,body:'x'.repeat(501)},400)
 await call(a,'ask',{...question,state:'approved'},400)
 const q=await call(a,'ask',question,201)
 await call(a,'ask',question,409)
 const post={id:q.id},answer={...post,body:'A pencil case.'}
 const judge=(id,verdict,expected=200)=>call(mod,'review/decide',{kind:'discussion',id,verdict},expected)
 await call(b,'respond',answer,404)
 assert.deepEqual(await call(b,'mine'),[])
 await call(b,'remove',post,404)
 await call('','discussion',post,404)
 await judge(q.id,'approved')
 const r=await call(b,'respond',answer,201)
 assert.deepEqual((await call('','discussion',post)).replies,[])
 await judge(r.id,'approved')
 assert.deepEqual((await call('','discussion',post)).replies,[{id:r.id,body:answer.body}])
 await call(a,'respond',{id:r.id,body:'Nested reply'},404)
 await call(a,'flag',{...post,reason:'Unsafe advice'},404)
 await call(b,'flag',{...post,reason:'Unsafe advice'},201)
 assert.deepEqual(await call('','discussions'),[])
 await call('','discussion',post,404)
 await judge(q.id,'approved',409)
 await judge(q.id,'restored')
 await call(b,'flag',{...post,reason:'Unsafe advice'},409)
 await call(a,'remove',post)
 assert.deepEqual(await call(b,'mine'),[])
 await call(a,'ask',question,201)
 const flag={topic:1,reason:'Harassment'}
 await call(a,'report',{...flag,reason:'free text'},400)
 await call(a,'report',flag,201);await call(a,'report',flag,409)
 await call(a,'logout')
 assert.deepEqual((await call(mod,'review/list')).discussions,[])
 await call(a,'submit',{sample:0},401)
 const data=await call(mod,'review/list')
 assert.deepEqual(Object.keys(data.reports[0]),['id','topic','reason'])
 await call(mod,'review/decide',{id:data.reports[0].id,kind:'report',verdict:'hidden'})
 await stop();await start()
 assert.deepEqual(await call('','hidden'),[1])
 assert.equal((await call(mod,'review/list')).history.length,3)
 now+=3600001
 await call(b,'status',{id:other.id},401)
 now+=86400000
 assert.deepEqual(await call('','hidden'),[])
 assert.deepEqual((await call(mod,'review/list')).history,[])
 console.log('PASS ownership, role isolation, review decisions, reports, restart, expiry, revocation')
}finally{await stop();rmSync(dir,{recursive:true})}
