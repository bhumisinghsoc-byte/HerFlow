import {create} from './server.mjs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
let now=Date.now()
const s=create(':memory:',{clock:()=>now})
await new Promise(r=>s.listen(0,'127.0.0.1',r))
const origin='http://127.0.0.1:'+s.address().port
async function call(route,token,body={}){
 const r=await fetch(origin+'/api/'+route,{method:'POST',headers:{origin,authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 assert.ok(r.ok);return r.json()
}
const browser=await chromium.launch({channel:'chrome'})
try{
 const users=[]
 for(let i=0;i<4;i++){
 const {token}=await call('session');users.push(token)
 assert.equal((await call('presence',token,{share:true})).bucket,null)
 }
 const p=await browser.newPage({viewport:{width:1280,height:850}})
 p.setDefaultTimeout(6000)
 const tap=name=>p.getByRole('button',{name}).first().click()
 await p.goto(origin)
 await tap('Skip intro')
 await tap('Include this session')
 await p.waitForFunction(()=>document.querySelector('#welcome span').textContent==='5+ active sessions · opted in')
 await p.screenshot({path:'../work/after/count.png'})
 await tap('Leave active')
 assert.equal((await call('presence')).bucket,null)
 await tap('Include this session')
 now+=61000
 assert.equal((await call('presence')).bucket,null)
 await p.route('**/api/submit',r=>r.fulfill({status:503,body:''}))
 await tap('Write a letter');await tap('blue pouch')
 await p.evaluate(()=>{window.bursts=0;new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(n=>{if(n.className==='confetti')window.bursts++}))).observe(document.body,{childList:true})})
 await tap('Send sample');await p.getByText(/Unable to save/).waitFor()
 assert.equal(await p.evaluate(()=>window.bursts),0)
 await p.unroute('**/api/submit')
 await tap('Send sample');await p.waitForFunction(()=>window.bursts===18)
 await p.waitForSelector('.confetti',{state:'detached'})
 await tap('Community');await tap('My First Period')
 assert.equal(await p.evaluate(()=>window.bursts),18)
 await p.emulateMedia({reducedMotion:'reduce'})
 await tap('second assembly bell');await tap('Sending love')
 assert.equal(await p.locator('.wave').first().evaluate(el=>el.getAnimations().length),0)
 console.log('PASS consent, threshold, expiry, failed save, retry, cleanup, no repeat, reduced wave')
}finally{await browser.close();s.close()}

