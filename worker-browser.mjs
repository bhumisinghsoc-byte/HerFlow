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

import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const moderatorKey=mod,url=origin
env.ASSETS={fetch:r=>{
 const file='public'+new URL(r.url).pathname
 const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'
 return new Response(readFileSync(file),{headers:{'Content-Type':type}})
}}
const browser=await chromium.launch({channel:'chrome'})
try{
 const pages=await Promise.all([390,890,420].map(width=>browser.newPage({viewport:{width,height:780},reducedMotion:'reduce'})))
 const [a,b,m]=pages
 for(const p of pages){p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log(e.message))}
 for(const page of pages)await page.route(origin+'/**',async route=>{
 const q=route.request(),headers=await q.allHeaders(),body=q.postData()
 if(body)headers['content-length']=String(Buffer.byteLength(body))
 const res=await worker.fetch(new Request(q.url(),{method:q.method(),headers,body}),env)
 await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())})
 })
 const tap=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
 const close=p=>tap(p,'Close')
 const title='What should go in a sample pouch?'
 await Promise.all([a.goto(url),b.goto(url),m.goto(url+'/review')])
 await tap(a,'Ask the community')
 await a.getByLabel('Question',{exact:true}).fill(title)
 await a.getByLabel('Details',{exact:true}).fill('A fictional question')
 await tap(a,'Preview');await a.getByRole('checkbox').check();await tap(a,'Submit for review')
 await a.getByText('Waiting for moderation').waitFor()
 await close(a)
 await tap(b,'Refresh discussions')
 assert.equal(await b.getByText(title).count(),0)
 await m.locator('input').fill(moderatorKey);await tap(m,'Unlock')
 const decide=async label=>{
  await tap(m,label);await m.getByText('Decision saved.').waitFor()
 }
 await decide('Approve')
 await tap(b,'Refresh discussions');await tap(b,title);await tap(b,'Add a reply')
 await b.getByLabel('Your reply').fill('A spare pouch and a notebook.')
 await tap(b,'Preview');await b.getByRole('checkbox').check();await tap(b,'Submit for review')
 await b.getByText('Waiting for moderation').waitFor()
 await tap(m,'Refresh queue');await decide('Approve')
 await tap(a,'Refresh discussions');await tap(a,title)
 await a.getByText('A spare pouch and a notebook.').waitFor()
 await tap(a,'Report this reply');await tap(a,'Unsafe advice');await a.getByText('Sent for review').waitFor()
 await tap(m,'Refresh queue');await decide('Restore')
 await close(a);await tap(a,'My contributions');await tap(a,'Withdraw');await tap(a,'Confirm withdrawal')
 await a.getByText('No questions or replies in this session.').waitFor()
 await close(b);await tap(b,'My contributions');await b.getByText('No questions or replies in this session.').waitFor()
 console.log('PASS browser two authors, moderation, report, restore, cascade')
}finally{await browser.close();db.close()}

