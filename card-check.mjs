import {create} from './server.mjs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=create()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for(const url of [pathToFileURL(process.argv[2]||'../HerFlow-Garden.html').href,'http://127.0.0.1:'+server.address().port]){
 for(const width of [1280,390]){
 const p=await browser.newPage({viewport:{width,height:800},hasTouch:width===390,reducedMotion:width===390?'reduce':'no-preference'})
 p.setDefaultTimeout(6000)
 await p.goto(url)
 if(width===1280)await p.click('#skip')
 const cards=p.locator('.cards article')
 await cards.first().waitFor()
 assert.equal(await cards.count(),6)
 for(const card of await cards.all()){
 const title=await card.locator('.cardtitle').innerText()
 const action=card.locator('button.cardfoot')
 const dialog=p.getByRole('dialog',{name:title,exact:true})
 for(const method of ['pointer','keyboard','title']){
 if(method==='pointer')await (width===390?action.tap():action.click())
 if(method==='keyboard')await action.press('Enter')
 if(method==='title')await card.locator('.cardtitle').click()
 await dialog.waitFor()
 assert.equal(await dialog.locator('p').first().textContent(),await card.locator('p').textContent())
 await p.keyboard.press('Escape')
 await dialog.waitFor({state:'hidden'})
 }
 }
 console.log('PASS',url.split(':')[0],width,'6 cards x 3 actions')
 await p.close()
 }
 }
 }finally{await browser.close()}
}finally{server.close()}
