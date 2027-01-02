import {openQueue} from './shared-queue.mjs'
import {timingSafeEqual,createHash} from 'node:crypto'
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; media-src 'self'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}
const error=status=>new Response(null,{status,headers})
const hash=s=>createHash('sha256').update(s).digest()
const enabled=env=>/^[a-f0-9]{64}$/.test(env.MODERATOR_KEY||'')
export default {
 async fetch(req,env){
  const u=new URL(req.url)
  if(u.protocol!=='https:')return error(403)
  if(!u.pathname.startsWith('/api/')){
   if(!['GET','HEAD'].includes(req.method))return error(405)
   const page=new Map([['/','/index.html'],['/privacy','/privacy.html'],['/review','/review.html']]).get(u.pathname)
   if(page)u.pathname=page
   const res=await env.ASSETS.fetch(new Request(u.href,req))
   const out=new Response(res.body,res)
   for(const [name,value] of Object.entries(headers))out.headers.set(name,value)
   if(!page||page==='/review.html')out.headers.set('X-Robots-Tag','noindex')
   return out
  }
  if(!enabled(env)&&!['/api/feed','/api/hidden','/api/discussions','/api/discussion','/api/presence'].includes(u.pathname))return error(503)
  if(req.method!=='POST'||req.headers.get('Origin')!==u.origin||req.headers.get('Content-Type')!=='application/json')return error(403)
  if(!req.body||!req.headers.has('Content-Length')||Number(req.headers.get('Content-Length'))>4096)return error(413)
  return env.COMMUNITY.get(env.COMMUNITY.idFromName('wall')).fetch(req)
 }
}
export class Community {
 constructor(ctx,env){
  this.ctx=ctx
  this.env=env
  this.limits=new Map()
  const sql=ctx.storage.sql
  const db={exec:q=>sql.exec(q),prepare:q=>({
   all:(...args)=>sql.exec(q,...args).toArray(),
   get:(...args)=>sql.exec(q,...args).toArray()[0],
   run:(...args)=>{
    const cur=sql.exec(q,...args)
    const changes=cur.rowsWritten
    return {changes,lastInsertRowid:sql.exec('SELECT last_insert_rowid() AS id').toArray()[0].id}
   }
  })}
  this.queue=openQueue(db,{moderatorKey:env.MODERATOR_KEY})
 }
 async alarm(){
  this.queue.purge()
  if(this.ctx.storage.sql.exec('SELECT 1 FROM sessions UNION ALL SELECT 1 FROM flags UNION ALL SELECT 1 FROM decisions UNION ALL SELECT 1 FROM thread_events UNION ALL SELECT 1 FROM threads JOIN kept_posts ON item=id WHERE state IN (\'pending\',\'rejected\') LIMIT 1').toArray().length)await this.ctx.storage.setAlarm(Date.now()+60000)
 }
 async fetch(req){
  try{
   const route=new URL(req.url).pathname.slice(5)
   const minute=Math.floor(Date.now()/60000)
   if(this.minute!==minute){this.limits.clear();this.minute=minute}
   const review=route.startsWith('review/')
   const cap=review?30:route==='session'?12:route==='profile'?24:['ask','respond'].includes(route)?10:90
   const key=hash((req.headers.get('CF-Connecting-IP')||'unknown')+':'+minute+':'+cap).toString('hex')
   const count=(this.limits.get(key)||0)+1
   if(count>cap||this.limits.size>=10000)return error(429)
   this.limits.set(key,count)
   const bearer=/^Bearer ([a-f0-9-]{36,64})$/.exec(req.headers.get('Authorization')||'')?.[1]||''
   if(review&&(!enabled(this.env)||!timingSafeEqual(hash(bearer),hash(this.env.MODERATOR_KEY))))return error(403)
   let data
   try{data=await req.json()}catch{return error(400)}
   if(!data||typeof data!=='object'||Array.isArray(data))return error(400)
   if(route==='profile'&&req.headers.get('Content-Length')&&Number(req.headers.get('Content-Length'))>512)return error(413)
   if(['ask','respond'].includes(route)){
    if(data.consent!==true)return error(400)
    delete data.consent
   }
   if(!await this.ctx.storage.getAlarm())await this.ctx.storage.setAlarm(Date.now()+60000)
   return this.ctx.storage.transactionSync(()=>this.queue.dispatch(route,bearer,data,
    (status,body)=>new Response(body||null,{status,headers:{...headers,'Content-Type':'application/json'}})))
  }catch{return error(503)}
 }
}
