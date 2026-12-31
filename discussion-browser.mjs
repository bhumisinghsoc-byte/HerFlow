import {create} from './server.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const moderatorKey=randomUUID()
const s=create(':memory:',{moderatorKey})
await new Promise(r=>s.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+s.address().port
const browser=await chromium.launch({channel:'chrome'})
try{
 const pages=await Promise.all([390,890,420].map(width=>browser.newPage({viewport:{width,height:780},reducedMotion:'reduce'})))
 const [a,b,m]=pages
 for(const p of pages){p.setDefaultTimeout(3500);p.on('pageerror',e=>console.log(e.message))}
 const tap=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
 const close=p=>tap(p,'Close')
 const title='What should go in a sample pouch?'
 await Promise.all([a.goto(url),b.goto(url),m.goto(url+'/review')])
 await tap(a,'Ask the community')
 await a.getByLabel('Question',{exact:true}).fill(title)
 await a.getByLabel('Details',{exact:true}).fill('A fictional question')
 await tap(a,'Preview');await tap(a,'Submit for review')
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
 await tap(b,'Preview');await tap(b,'Submit for review')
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
}finally{await browser.close();s.close()}
