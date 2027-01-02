import {pathToFileURL} from 'node:url'
import {create} from './server.mjs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const s=create();await new Promise(r=>s.listen(0,'127.0.0.1',r))
try{
const browser=await chromium.launch({channel:'chrome'})
try{for(const width of [360,1280,390]){
const p=await browser.newPage({viewport:{width,height:800},reducedMotion:width===360?'reduce':'no-preference'})
p.setDefaultTimeout(8000)
p.on('pageerror',e=>console.log(e.message))
p.on('console',e=>{if(e.type()==='error')console.log(e.text())})
await p.goto(width===390?pathToFileURL('../HerFlow-Garden.html').href:'http://127.0.0.1:'+s.address().port)
const tap=name=>p.getByRole('button',{name}).first().click()

if(width!==360){
 await p.waitForFunction(()=>document.querySelector('video').currentTime>0.1)
 await tap('Pause');await tap('Resume')
 await p.waitForFunction(()=>document.querySelector('video').currentTime>7)
 await p.screenshot({path:'../work/intro'+width+'.png'})
 await p.waitForSelector('.ghost',{timeout:4500})
 await p.waitForSelector('.ghost',{state:'detached'})
 await tap('Replay intro');await tap('Skip intro')
}else assert(!await p.locator('#opening').isVisible())
await tap('My First Period')
await tap('Search');await p.locator('input').fill('sweater')
assert.equal(await p.locator('.letters button:visible').count(),1)
await p.keyboard.press('Escape')
await p.screenshot({path:'../work/h'+width+'.png'})
assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
await tap('Write a letter');await tap('blue pouch');await tap(width===390?'Simulate submission':'Send sample for review');await p.getByText(/Review status/).waitFor()
assert(!await p.getByText(/blue pouch/).count())
await tap('Review status');await tap('Withdraw letter');await tap('second assembly bell');await tap('I relate');await tap('Close')
await tap('Flow Buddies');await tap('Ruby');await p.getByText('Ruby is selected',{exact:false}).waitFor()
await tap('Clear session');await tap('Flow Buddies');await p.getByText('No buddy selected.').waitFor()
await tap('Learn');await tap('Next lesson');await tap('Next lesson');await tap('Finish lesson')
await p.locator('.plant').waitFor();if(width!==360)await tap('Play pixel snake');else assert(await p.getByText('Motion off').isDisabled())
if(width!==360)await p.locator('.pixel').first().waitFor({state:'attached'})
assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
await p.screenshot({path:'../work/garden'+width+'.png'})
await tap('Community');await tap('How do you ask');await tap('Report reply');await tap('Harassment');await p.getByText('Report preview').waitFor()
console.log('PASS',width);await p.close()
}}finally{await browser.close()}
}finally{s.close()}



