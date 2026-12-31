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
 const user=await browser.newPage({reducedMotion:'reduce'})
 const mod=await browser.newPage({viewport:{width:375,height:800}})
 for(const p of [user,mod]){p.setDefaultTimeout(4000);p.on('pageerror',e=>console.error(e.message))}
 const tap=(p,name)=>p.getByRole('button',{name}).first().click()
 await user.goto(url);await mod.goto(url+'/review')
 await tap(user,'Write a letter');await tap(user,'blue pouch');await tap(user,'Send sample')
 await user.getByText(/Review status/).waitFor()
 await mod.locator('input').fill(moderatorKey);await tap(mod,'Unlock');await tap(mod,'Approve')
 await mod.getByText('Decision saved.').waitFor()
 await tap(user,'My First Period');await user.getByRole('button',{name:'The blue pouch'}).waitFor()
 await tap(user,'Review status');await user.getByText(/approved$/).waitFor();await tap(user,'Withdraw letter')
 await user.getByText('Withdraw letter').waitFor({state:'detached'})
 await tap(user,'Community');await tap(user,'How do you ask');await tap(user,'Report reply');await tap(user,'Harassment');await tap(user,'Send report')
 await user.getByText('Report sent for local review.').waitFor()
 await tap(mod,'Refresh queue');await tap(mod,'Hide reply');await mod.getByText('Decision saved.').waitFor()
 await tap(user,'Close');await tap(user,'How do you ask');await user.getByText('Reply hidden after review.').waitFor()
 await tap(mod,'Lock');assert.equal(await mod.locator('section').textContent(),'')
 console.log('PASS browser member to moderator to community')
}finally{await browser.close();s.close()}
