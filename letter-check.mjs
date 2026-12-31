import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {create} from './server.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
mkdirSync('../work/after',{recursive:true})
const server=create()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for(const width of [1280,320,390,768,940]){
 const offline=width<500
 const p=await browser.newPage({viewport:{width,height:830},hasTouch:offline,reducedMotion:width===320?'reduce':'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6000)
 await p.goto(offline?pathToFileURL('../HerFlow-Garden.html').href:'http://127.0.0.1:'+server.address().port)
 if(width!==320)await p.click('#skip')
 await p.locator('nav button').nth(1).press('Enter')
 const letters=p.locator('.letters button')
 assert.equal(await letters.count(),3)
 if(width===768)await p.emulateMedia({reducedMotion:'reduce'})
 await p.waitForTimeout(1100)
 if(width===320||width===768)assert(await p.locator('.stationery').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).transform==='none')))
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.locator('.letters').screenshot({path:'../work/after/letters-'+width+'.png'})
 for(const b of await letters.all()){
 const title=await b.locator('.stationery span').innerText()
 if(offline)await b.tap()
 else await b.press('Space')
 await p.getByRole('dialog',{name:title,exact:true}).waitFor()
 await p.locator('#close').press('Enter')
 if(!offline)assert(await b.evaluate(el=>el===document.activeElement))
 }
 assert.deepEqual(errors,[])
 console.log('PASS letters',width)
 await p.close()
 }
 }finally{await browser.close()}
}finally{server.close()}

