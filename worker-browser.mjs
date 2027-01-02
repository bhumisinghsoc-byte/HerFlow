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
 await close(a);await close(b)
 const submit=async p=>{
  await tap(p,'Preview')
  await p.getByRole('checkbox').check()
  await tap(p,'Submit for review')
  await p.getByText('Waiting for moderation').waitFor()
  await close(p)
 }
 await tap(a,'Write a letter')
 await a.getByLabel('Letter title').fill('The exam bell')
 await a.getByLabel('Your story').fill('A friend stayed.\nWe walked together.')
 await submit(a)
 await tap(b,'Refresh discussions')
 assert.equal(await b.getByText('The exam bell').count(),0)
 await tap(m,'Refresh queue');await decide('Approve')
 await tap(b,'My First Period');await tap(b,'The exam bell')
 await b.getByRole('dialog',{name:'The exam bell'}).getByText('A friend stayed. We walked together.').waitFor()
 await tap(b,'Save this tab');await close(b);await tap(b,'Community');await tap(b,'Saved this tab')
 await tap(b,'Letter: The exam bell');await close(b)
 const prompt='How do you ask for a pad in a silent exam hall?'
 await tap(b,prompt);await tap(b,'Add a reply')
 await b.getByLabel('Your reply').fill('I wrote a note.')
 await submit(b);await tap(m,'Refresh queue');await decide('Approve')
 await tap(a,prompt);await a.getByText('I wrote a note.',{exact:true}).waitFor()
 await close(a);await tap(a,'My contributions');await tap(a,'Withdraw');await tap(a,'Confirm withdrawal')
 await a.getByText('No questions or replies in this session.').waitFor()
 await close(a)
 for(const width of [360,768,1280]){
  await a.setViewportSize({width,height:800})
  assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await a.getByRole('button',{name:'Write a letter',exact:true}).focus()
 await a.keyboard.press('Enter');await a.getByLabel('Letter title').waitFor()
 await a.getByLabel('Letter title').fill('The library drawer')
 await a.getByLabel('Your story').fill('A spare kit made a difference.')
 await tap(a,'Preview')
 const select=a.getByLabel('Sharing duration')
 assert.equal(await select.inputValue(),'short')
 await select.selectOption('keep')
 const code=await a.getByLabel('Private management code').inputValue()
 assert(/^hf_[a-f0-9]{64}$/.test(code))
 await tap(a,'Submit for review')
 await a.getByText('Save your code and confirm',{exact:false}).waitFor()
 await a.getByLabel('I saved the code',{exact:false}).check()
 await a.getByLabel('I am 18+',{exact:false}).check()
 await tap(a,'Submit for review')
 await a.getByText('Waiting for moderation').waitFor()
 await close(a);await tap(a,'Clear session')
 await tap(m,'Refresh queue');await decide('Approve')
 await tap(b,'My First Period')
 await tap(b,'The library drawer')
 await b.getByRole('dialog',{name:'The library drawer'}).getByText('A spare kit made a difference.').waitFor()
 await close(b);await tap(b,'My contributions')
 await b.getByText('Manage a post from another visit').click()
 await b.getByLabel('Saved management code').fill(code)
 await tap(b,'Find my post')
 await b.getByText('Letter / approved · Kept after session').waitFor()
 await tap(b,'Withdraw');await tap(b,'Confirm withdrawal')
 await b.getByText('Letter / approved · Kept after session').waitFor({state:'detached'})
 await tap(a,'Refresh discussions')
 assert.equal(await a.getByText('The library drawer').count(),0)
 console.log('PASS retained letter after logout, second-browser recovery and withdrawal')
 const notebook='Fictional notebook test phrase'
 let privateKey='',leak=false
 a.on('request',r=>{
  const data=r.url()+(r.postData()||'')
  if(data.includes(notebook)||(privateKey&&data.includes(privateKey)))leak=true
 })
 await tap(a,'Private profile')
 await tap(a,'Create private profile')
 privateKey=await a.getByLabel('Profile key').inputValue()
 assert(/^flow_[a-f0-9]{64}$/.test(privateKey))
 await a.getByLabel('I am 18+ and saved my private key.').check()
 await tap(a,'Finish creating profile')
 await tap(a,'Private diary')
 await a.getByLabel('Diary',{exact:true}).fill(notebook)
 await tap(a,'Save on this device')
 await a.getByText('Saved on this device.').waitFor()
 assert(!await a.evaluate(txt=>JSON.stringify(localStorage).includes(txt),notebook))
 await close(a);await tap(a,'Clear session')
 await tap(a,'Private profile');await a.getByLabel('Profile key').fill(privateKey)
 await tap(a,'Sign in');await tap(a,'Private diary')

 await a.waitForFunction(s=>document.querySelector('#detail textarea')?.value===s,notebook)
 await tap(a,'Delete notebook');await tap(a,'Confirm permanent deletion')
 assert.equal(await a.getByLabel('Diary',{exact:true}).inputValue(),'')
 assert(!leak)
 await close(a)
 await close(b);await tap(b,'Community');await tap(b,'Ask the community')
 await b.getByLabel('Question',{exact:true}).fill('Bookmark check')
 await b.getByLabel('Details',{exact:true}).fill('A fictional note for testing.')
 await submit(b);await tap(m,'Refresh queue');await decide('Approve')
 await tap(a,'Refresh discussions');await tap(a,'Bookmark check')
 await tap(a,'Bookmark');await a.getByRole('button',{name:'Remove bookmark'}).waitFor()
 await tap(a,'I relate · 0');await a.getByRole('button',{name:'I relate · 1'}).waitFor()
 await close(a);await tap(a,'Clear session')
 await tap(a,'Private profile');await a.getByLabel('Profile key').fill(privateKey);await tap(a,'Sign in')
 await tap(a,'Bookmark check · 0 replies')
 await a.getByRole('button',{name:'I relate · 1'}).waitFor()
 await tap(a,'Mute author');await tap(a,'Hide posts from this profile or guest session? Confirm')
 await tap(a,'My profile');await tap(a,'Unmute all (1)')
 await a.getByRole('button',{name:'Bookmark check · 0 replies'}).waitFor()
 await close(a)
 console.log('PASS cross-session bookmark, reaction and mute reversal')
 await tap(a,'My profile');await tap(a,'Delete profile');await tap(a,'Permanently delete profile')
 await a.getByRole('button',{name:'Private profile',exact:true}).waitFor()
 console.log('PASS profile creation, sign in, encrypted local notebook, private request boundaries and deletion')
 const visitor=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'})
 await visitor.clock.install()
 await visitor.route(origin+'/**',async route=>{
  const q=route.request(),path=new URL(q.url()).pathname
  if(path.startsWith('/api/'))return route.fulfill({json:[]})
  return route.fulfill({path:'public'+(path==='/'?'/index.html':path)})
 })
 await visitor.goto(url)
 await tap(visitor,'Learn')
 await visitor.clock.fastForward(44000)
 await visitor.locator('#wallInvite').waitFor({timeout:4000})
 await tap(visitor,'Tie a note')
 assert(await visitor.getByLabel('Letter title').inputValue())
 await visitor.getByLabel('Your story').fill('Before the exam.')
 await tap(visitor,'Preview');await tap(visitor,'Edit')
 assert.equal(await visitor.getByLabel('Your story').inputValue(),'Before the exam.')
 await close(visitor);await tap(visitor,'My First Period')
 await tap(visitor,'Read a random note')
 await visitor.getByRole('button',{name:'Add a reply'}).waitFor({timeout:4000})
 await close(visitor)
 await visitor.locator('.wallIntro button').nth(1).press('Enter')
 assert.equal(await visitor.getByLabel('Letter title').inputValue(),'Dear younger me')
 await close(visitor);await tap(visitor,'Community')
 await visitor.clock.fastForward(45000)
 assert.equal(await visitor.locator('#wallInvite').count(),0)
 await tap(visitor,'Show me a prompt')
 await tap(visitor,'Not now')
 await visitor.clock.fastForward(12000)
 assert.equal(await visitor.locator('#wallInvite').count(),0)
 await visitor.reload()
 await visitor.clock.fastForward(11000)
 await visitor.locator('#wallInvite').waitFor({timeout:3000})
 await tap(visitor,'Not now')
 await visitor.reload()
 await tap(visitor,'My First Period')
 await tap(visitor,'Write a letter')
 await visitor.clock.fastForward(12000)
 assert.equal(await visitor.locator('#wallInvite').count(),0)
 await close(visitor)
 await visitor.clock.fastForward(11000)
 await visitor.locator('#wallInvite').waitFor({timeout:3000})
 await tap(visitor,'Not now')
 await tap(visitor,'Show me a prompt')
 await tap(visitor,'Tie a note')
 assert(await visitor.getByLabel('Letter title').inputValue())
 console.log('PASS hands-free popup, editor suppression, resumption, dismissal and manual reopen')
 console.log('PASS letter prompts, timed invitation, random note, draft preservation, no repeat')
 console.log('PASS letter, prompt reply, saved links, withdrawal, keyboard and widths')
 console.log('PASS browser two authors, moderation, report, restore, cascade')
}finally{await browser.close();db.close()}








