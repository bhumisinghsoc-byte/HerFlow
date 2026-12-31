import {createRequire} from 'node:module'
import {writeFileSync,mkdirSync} from 'node:fs'
const base=process.argv[2]==='before'
const dir='../work/'+(base?'before':'after')
mkdirSync(dir,{recursive:true})
const {create}=await import(base?'../work/base/server.mjs':'./server.mjs')
const {chromium}=createRequire(import.meta.url)('playwright')
const s=create()
await new Promise(r=>s.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:1180,height:820}})
p.setDefaultTimeout(9000)
const out={}
function log(k,v){out[k]=v;console.log(k,v);writeFileSync(dir+'/observations.json',JSON.stringify(out,null,2))}
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'})
const tap=name=>p.getByRole('button',{name}).first().click()
const wait=ms=>p.waitForTimeout(ms)
p.on('pageerror',e=>console.error('ERROR',e.message))
try{
await p.addInitScript(()=>{
 window.trace={ghosts:0,decode:new Set(),dots:0,heart:'',frames:[],steps:[],stems:new Set(),pixels:new Set()}
 const $=s=>document.querySelector(s)
 const poll=()=>{
  const t=window.trace,g=$('.ghost'),r=g?.getBoundingClientRect()
  if(g){t.ghosts=Math.max(t.ghosts,document.querySelectorAll('.ghost').length);t.frames.push([Math.round(r.left),Math.round(r.top)])}
  if(!$('#opening')?.open&&!g&&$('#welcome span'))t.decode.add($('#welcome span').textContent)
  t.dots=Math.max(t.dots,document.querySelectorAll('body>span').length)
  if($('.heart'))t.heart=$('.heart').outerHTML
  if($('.stem'))t.stems.add(getComputedStyle($('.stem')).transform)
  if($('.pixel'))t.pixels.add(getComputedStyle($('.pixel')).transform)
  for(const a of document.getAnimations())if(a.effect.target?.matches('button,progress,input,#hero text,.ghost path,.meter,.heart *'))t.steps.push(a.animationName||a.transitionProperty||a.effect.target.tagName)
  requestAnimationFrame(poll)
 }
 requestAnimationFrame(poll)
})
await p.goto('http://127.0.0.1:'+s.address().port)
await p.waitForFunction(()=>document.querySelector('video').currentTime>7)
await shot('intro')
await p.waitForSelector('.ghost',{state:'attached'});await wait(210);await shot('trail')
await p.waitForSelector('.ghost',{state:'detached'});await wait(930);await shot('home')
log('opening',await p.evaluate(()=>({duration:document.querySelector('video').duration,rate:document.querySelector('video').playbackRate,ghosts:trace.ghosts,travel:[trace.frames[0],trace.frames.at(-1)],decode:trace.decode.size,final:document.querySelector('#welcome span').textContent,motto:document.querySelector('textPath').textContent,layout:getComputedStyle(document.querySelector('#hero')).display})))
const nav=p.locator('nav button').nth(1);await nav.hover();await wait(75);log('fill',await nav.evaluate(b=>getComputedStyle(b).backgroundSize));await nav.click()
await tap('Search');log('search',await p.locator('input').evaluate(b=>[b===document.activeElement,b.getAnimations().map(a=>a.animationName)]));await p.keyboard.press('Escape')
await wait(400)
const card=p.locator('.letters button').first(),r=await card.boundingBox()
await p.mouse.move(r.x+30,r.y+30);await p.mouse.down();await p.mouse.move(r.x+140,r.y+80,{steps:6});await wait(200)
log('card',await card.evaluate(b=>[getComputedStyle(b).boxShadow,b.style.transform]))
await shot('tilt');await p.mouse.up();await wait(400)
log('openedOnDrag',await p.locator('dialog.paper[open]').count())
if(!await p.locator('dialog.paper[open]').count())await card.click()
await tap('Sending love');await wait(190);await shot('heart')
log('heart',await p.evaluate(()=>trace.heart.slice(0,150)))
await tap('Close')
await tap('Write a letter');await tap('blue pouch')
log('progress',await p.locator('progress').evaluate(b=>[b.value,b.max]))
await tap('Send sample');await wait(180);await shot('burst')
log('burst',await p.evaluate(()=>[trace.dots,document.querySelector('body>span')?.textContent]))
await tap('Learn');await tap('Next lesson');await tap('Next lesson');await tap('Finish lesson');await wait(500)
await tap('Play pixel snake');await wait(500);await shot('garden');await wait(1200)
log('learn',await p.evaluate(()=>({stemFrames:trace.stems.size,leaves:document.querySelectorAll('.leaf').length,pixelFrames:trace.pixels.size,left:document.querySelectorAll('.pixel').length,effects:[...new Set(trace.steps)]})))
}finally{await browser.close();s.close()}
