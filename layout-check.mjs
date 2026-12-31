import {create} from './server.mjs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
mkdirSync('../work/after',{recursive:true})
const server=create()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{
 const browser=await chromium.launch({channel:'chrome'})
 try{for(const width of [320,390,768,1280]){
 const p=await browser.newPage({viewport:{width,height:850},reducedMotion:width===1280?'no-preference':'reduce',hasTouch:width<500})
 p.setDefaultTimeout(5000)
 await p.goto('http://127.0.0.1:'+server.address().port)
 if(width===1280){await p.click('#skip');await p.waitForTimeout(1500)}
 else assert.equal(await p.isVisible('#opening'),false)
 const check=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
 await check()
 if([390,1280].includes(width))await p.screenshot({fullPage:true,path:'../work/after/'+(width===390?'mobile':'desktop')+'.png'})
 const enter=async l=>{await l.focus();await p.keyboard.press('Enter')}
 await enter(p.locator('#note'))
 await p.waitForSelector('dialog[open]')
 await p.keyboard.press('Escape')
 await enter(p.locator('.filters button').getByText('Letters',{exact:true}))
 assert.equal(await p.locator('.filters [aria-pressed=true]').innerText(),'Letters')
 await enter(p.locator('#search'))
 await p.waitForSelector('input:focus')
 await p.keyboard.type('sweater')
 await check()
 await p.keyboard.press('Escape')
 assert.equal(await p.evaluate(()=>document.activeElement.id),'search')
 await enter(p.locator('nav button').nth(1))
 assert.equal(await p.isVisible('#hero'),false)
 if(width<500)await p.locator('nav button').first().tap()
 else await enter(p.locator('nav button').first())
 assert(await p.isVisible('#hero'))
 await p.close()
 console.log('PASS layout',width)
 }}finally{await browser.close()}
}finally{server.close()}
