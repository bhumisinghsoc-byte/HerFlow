const $=s=>document.querySelector(s),nav=[...document.querySelectorAll('nav button')],list=$('#list'),dialog=$('dialog'),detail=$('#detail')
let filterName='All Stories',pending=null,pick='',reactions=new Set(),view=0
const el=(root,tag,label='')=>{const a=document.createElement(tag);a.textContent=label;root.append(a);return a}
function button(root,label,fn){const b=el(root,'button',label);b.onclick=fn;return b}
function modal(title){dialog.classList.remove('paper');detail.replaceChildren();el(detail,'h3',title);dialog.setAttribute('aria-label',title);if(!dialog.open)dialog.showModal();$('#close').focus()}
function read(i){
 modal(letters[i][0]);dialog.classList.add('paper');el(detail,'p',letters[i][1]);el(detail,'small','Fictional letter · Reactions stay on this device')
 el(detail,'br')
 for(const label of ['I relate','Sending love','Thank you']){
 const key=i+label
 const b=button(detail,label,()=>{
  if(reactions.has(key))reactions.delete(key);else reactions.add(key)
  b.setAttribute('aria-pressed',reactions.has(key))
 })
 b.setAttribute('aria-pressed',reactions.has(key))
 liquidHeart(b)
 }
}

const live=location.protocol==='http:'&&location.hostname==='127.0.0.1'
let receipt=null,epoch=0,lesson=0

let session=null
async function send(route,data,token){
 const headers={'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const r=await fetch('/api/'+route,{method:'POST',headers,body:JSON.stringify(data),keepalive:route==='logout'})
 if(!r.ok)throw Error(String(r.status))
 return r.json()
}
async function api(route,data={}){
 if(['feed','hidden','discussion','discussions'].includes(route))return send(route,data)
 const version=epoch
 session??=send('session',{}).catch(err=>{if(version===epoch)session=null;throw err})
 const {token}=await session
 if(version!==epoch)throw Error('reset')
 return send(route,data,token)
}
function forget(){stopSharing()
 const old=session;session=null;receipt=null;pending=null;epoch++
 if(old)old.then(r=>send('logout',{},r.token)).catch(()=>{})
}
async function report(topic,reason){
 modal('Report preview')
 const info=el(detail,'p',reason+' selected.')
 if(!live){info.textContent+=' Offline preview. No report sent.';return}
 el(detail,'small','Only the reply number and reason are shared locally for 24 hours. Clearing your session does not delete a submitted report.')
 const b=button(detail,'Send report',async()=>{
  b.disabled=true
  try{await api('report',{topic,reason});info.textContent='Report sent for local review.';b.remove()}
  catch(e){info.textContent=e.message==='409'?'Already reported in this session.':'Unable to send. Please retry.';b.disabled=false}
 })
}
async function thread(i){
 const [tag,title,body,reply]=topics[i]
 modal(title);el(detail,'p',body)
 const info=el(detail,'small','Checking reply…')
 try{
  const hidden=live?await api('hidden'):[]
  if(!info.isConnected)return
  if(hidden.includes(i)){info.textContent='Reply hidden after review.';return}
  info.textContent='Community reply · Fictional';el(detail,'p',reply)
  button(detail,'Report reply',()=>{
   modal('Report this reply')
   for(const reason of ['Personal details','Unsafe advice','Harassment'])button(detail,reason,()=>report(i,reason))
  })
 }catch{info.textContent='Reply unavailable. Try again later.'}
}
function write(){
 if(pending){modal('Review status');step(3);el(detail,'p',pending[1]);const info=el(detail,'p',live?'Checking the local queue…':'Offline preview only. No letter was sent.')
 if(receipt)api('status',{id:receipt}).then(r=>{info.textContent='Local review status · '+r.status}).catch(()=>info.textContent='Status unavailable or expired.')
 button(detail,'Withdraw letter',async ev=>{
 const b=ev.currentTarget;b.disabled=true
 try{if(receipt)await api('withdraw',{id:receipt})}catch(err){if(err.message!=='404'){info.textContent='Withdrawal failed. Please retry.';b.disabled=false;return}}
 if(!b.isConnected){receipt=null;pending=null;return}
 receipt=null;pending=null;dialog.close();detail.replaceChildren();render(1)});return}
 modal('Choose a sample letter');step(1);el(detail,'p','Practice with a fictional story. No personal information is collected.')
 for(const draft of drafts)button(detail,draft[0],()=>{
 modal('Preview your letter');step(2);el(detail,'p',draft[1]);el(detail,'p','In the pilot, moderators would read this first. Only approved letters would reach community members under an alias.')
 button(detail,'Go back',write);if(live)el(detail,'small','Only the sample number goes to the local queue. The session expires within one hour. Switching tabs keeps your sample until timeout. Clear session requests removal.')
 button(detail,live?'Send sample for review':'Simulate submission',async ev=>{
 const b=ev.currentTarget,version=epoch;b.disabled=true;b.setAttribute('aria-busy','true')
 if(live){
 try{
 const result=await api('submit',{sample:drafts.indexOf(draft)})
 if(version!==epoch)return
 if(!b.isConnected||!dialog.open){api('withdraw',{id:result.id}).catch(()=>{});return}
 receipt=result.id
 }catch{if(b.isConnected){el(detail,'p','Unable to save. Please retry.');b.disabled=false;b.removeAttribute('aria-busy')}return}
 }
 pending=draft;dialog.close();detail.replaceChildren();render(1)
 if(pending===draft&&(!live||receipt)&&!reduced.matches)for(let j=0;j<18;j++){
 const a=el(document.body,'span');a.className='confetti';a.setAttribute('aria-hidden','true');a.textContent='▪';a.style.cssText='position:fixed;left:50%;top:42%;pointer-events:none;font-size:26px;color:'+['#a52c44','#ee705e','#dc9167'][j%3]
 a.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.round(155*Math.cos(j*2.4))+'px,'+Math.round(100*Math.sin(j*2.4)-95)+'px) rotate(180deg)',offset:.55},{opacity:0,transform:'translate('+Math.round(190*Math.cos(j*2.4))+'px,135px) rotate(380deg)'}],750).finished.then(()=>a.remove())}
 }).className='primary'})
}
function render(n){
 settlePapers()
 if(n!==0||view!==0)filterName='All Stories'
 closeSearch(false);view=n;search.hidden=n===3;$('#hero').hidden=n!==0;nav.forEach((b,i)=>b.setAttribute('aria-current',i===n));list.replaceChildren()
 $('h2').textContent=['Around the community','My First Period','Choose a Flow Buddy','Little lessons'][n]
 $('#actions').replaceChildren();$('#community').classList.toggle('feed',n===0);if(!n)communityTools()
 if(n===1){el(list,'p','Open a letter from the wall or try sharing a fictional story.');
 button(list,pending?'Review status / View or withdraw':'Write a letter',write).className='primary'
 const row=el(list,'div');row.className='letters';letters.forEach(([title],i)=>envelope(button(row,title,()=>read(i)),i))
 if(live)api('feed').then(items=>{if(!row.isConnected)return
 for(const {sample} of items){
 const d=drafts[sample],b=button(row,d[0],()=>{modal(d[0]);el(detail,'p',d[1]);el(detail,'small','Approved sample')})
 b.dataset.search=d.join(' ');envelope(b,row.children.length-1,true)
 }
 if(query.value)query.oninput()
 }).catch(()=>{if(row.isConnected)el(list,'p','Local review feed unavailable.')})}
 if(n===3)garden()
 if(n===2){
 el(list,'p','Pick any companion. This private choice never updates a public profile or records your flow.')
 const grid=el(list,'div');grid.className='buddies'
 ;['Dew','Bloom','Ripple','Cherry','Ruby','Luna'].forEach((name,i)=>{
 const b=button(grid,name,()=>{pick=pick===name?'':name;render(2);list.querySelectorAll('button')[i].focus()})
 b.setAttribute('aria-pressed',pick===name)
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',80);svg.setAttribute('height',86);svg.setAttribute('aria-hidden','true')
 function path(d,fill){let a=document.createElementNS(svg.namespaceURI,'path');a.setAttribute('d',d);a.setAttribute('fill',fill);svg.append(a)}
 path('M40 3C31 22 8 37 8 53A32 30 0 0 0 72 53C72 34 48 20 40 3',['#faa699','#ed7a68','#d94868','#c02a47','#922349','#815676'][i])
 path(i%2?'M21 49q6 -10 12 0q-6 -5 -12 0M47 49q6 -10 12 0q-6 -5 -12 0':'M24 46a3 4 0 1 0 6 0a3 4 0 1 0 -6 0M50 46a3 4 0 1 0 6 0a3 4 0 1 0 -6 0','#321928')
 path('M33 55q7 6 14 0q-7 13 -14 0','#321928');b.prepend(svg)})
 el(list,'p',pick?pick+' is selected for this session.':'No buddy selected.')}
}
nav.forEach((b,i)=>b.onclick=()=>{render(i);$('h2').focus()})
$('#write').onclick=write;$('#close').onclick=()=>{dialog.close();detail.replaceChildren()}
function clear(){filterName='All Stories';forget();previousStep=0;lesson=0;dialog.close();detail.replaceChildren();pending=null;pick='';reactions.clear();render(0)}
$('#clear').onclick=()=>{clear();$('#welcome span').textContent='Session cleared.';$('.sr').textContent='Session cleared.'}
addEventListener('pagehide',clear);addEventListener('pageshow',clear)
let timer
function restart(){clearTimeout(timer);timer=setTimeout(clear,120000)}
for(const event of ['keydown','pointerdown','scroll'])addEventListener(event,restart)
document.addEventListener('visibilitychange',()=>{if(document.hidden){dialog.close();detail.replaceChildren();pick='';reactions.clear();render(0)}else restart()})
addEventListener('keydown',e=>{if(e.key==='Escape')clear()})


const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const search=$('#search'),query=$('input'),opening=$('#opening'),video=$('video'),pause=$('#pause')
function closeSearch(restore=true){
 query.value='';query.hidden=true;search.textContent='Search';search.setAttribute('aria-expanded','false')
 for(const entry of list.querySelectorAll('article,.letters button,.buddies button'))entry.hidden=false
 $('#empty')?.remove()
 if(restore){if(!view)applyFilter();search.focus()}
}
search.onclick=()=>{
 if(!query.hidden)return closeSearch()
 query.hidden=false;search.textContent='Close';search.setAttribute('aria-expanded','true')
 query.placeholder=['Search discussions','Search letters','Find a buddy'][view]
 query.focus()
}
query.oninput=()=>{
 let hits=0
 for(const [i,entry] of [...list.querySelectorAll('article,.letters button,.buddies button')].entries()){
 const value=view===1?(entry.dataset.search||letters[i].join(' ')):entry.textContent
 entry.hidden=!value.toLowerCase().includes(query.value.trim().toLowerCase())
 if(!entry.hidden)hits++
 }
 $('#empty')?.remove()
 if(view===0){applyFilter();return}
 if(!hits)el(list,'p','No matches. Try another word.').id='empty'
}
query.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSearch()}}
function step(n){
 const p=el(detail,'progress');p.max=3;p.value=n;p.setAttribute('aria-label','Step '+n+' of 3')
}
// The paper moves independently of the existing pointer tilt.
const paperFlights=new Map()
function settlePapers(){
 for(const [paper,flight] of paperFlights){
  flight.cancel()
  paper.style.removeProperty('transform')
 }
 paperFlights.clear()
}
function envelope(b,i,approved=false){
 const title=b.textContent
 b.textContent=''
 const paper=el(b,'span')
 paper.className='stationery'
 const label=el(paper,'small',approved?'Approved sample':'Letter '+String(i+1).padStart(2,'0'))
 label.setAttribute('aria-hidden','true')
 icon(label,'mail')
 el(paper,'span',title)
 const seal=el(b,'span')
 seal.className='wax'
 seal.setAttribute('aria-hidden','true')
 icon(seal,'leaf')
 tilt(b)
 if(reduced.matches||!window.anime)return
 const flight=anime.animate(paper,{y:[22,-5,0],duration:720,delay:Math.min(i,4)*75,ease:'outCubic',
  onComplete:()=>paperFlights.delete(paper)})
 paperFlights.set(paper,flight)
}
function tilt(b){
 let anchor=null,moved=false
 function reset(){anchor=null;b.style.transform=''}
 b.onpointerdown=e=>{
  moved=false
  if(reduced.matches||e.pointerType!=='mouse'||e.button!==0)return
  anchor={x:e.clientX,y:e.clientY}
  b.setPointerCapture(e.pointerId)
 }
 b.onpointermove=e=>{
  if(reduced.matches||e.pointerType!=='mouse')return
  if(anchor&&Math.hypot(e.clientX-anchor.x,e.clientY-anchor.y)>6)moved=true
  const r=b.getBoundingClientRect(),clamp=x=>Math.max(-.5,Math.min(.5,x))
  const angle=moved?12:7
  b.style.transform='perspective(600px) rotateX('+clamp(.5-(e.clientY-r.top)/r.height)*angle+'deg) rotateY('+clamp((e.clientX-r.left)/r.width-.5)*angle+'deg)'
 }
 b.onpointerup=reset
 b.onpointercancel=b.onlostpointercapture=reset
 b.onpointerleave=()=>{if(!anchor)reset()}
 b.addEventListener('click',e=>{
  if(moved&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
  moved=false
 },true)
}
function liquidHeart(b){
 const svg=(name,attrs)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',name)
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
  return node
 }
 const id='cup-'+(++heartIndex)
 const art=svg('svg',{viewBox:'0 0 24 24',class:'heart','aria-hidden':true})
 const d='M12 21C9 18 2 14 2 8C2 2 9 1 12 6C15 1 22 2 22 8C22 14 15 18 12 21Z'
 const clip=svg('clipPath',{id});clip.append(svg('path',{d}))
 const fill=svg('g',{'clip-path':'url(#'+id+')'})
 fill.append(svg('path',{class:'wave',fill:'#D72650',d:'M-24 0 Q-18 -5 -12 0 T0 0 T12 0 T24 0 T36 0 T48 0 V32 H-24Z'}))
 art.append(clip,fill,svg('path',{d,fill:'none',stroke:'currentColor','stroke-width':1.6}))
 b.prepend(art)
}
let heartIndex=0
let previousStep=0,decode,flight=[],generation=0
function decodeMessage(){
 const label=$('#welcome span'),msg=communityLabel
 clearInterval(decode);label.textContent=msg;$('.sr').textContent=msg
 if(reduced.matches)return
 let i=0
 decode=setInterval(()=>{
 if(!label.isConnected||label.textContent==='Session cleared.'||i>=msg.length){clearInterval(decode);return}
 i++;label.textContent=msg.slice(0,i)+msg.slice(i).replace(/[a-z]/gi,()=>String.fromCharCode(97+Math.floor(26*Math.random())))
 },31)
}
function finish(){
 generation++;video.pause();opening.close()
 flight.forEach(g=>g.remove());flight=[]
 document.body.classList.remove('flying');document.querySelectorAll('header,main,footer').forEach(node=>node.inert=false)
 reveal()
}
function handoff(){
 if(!opening.open||reduced.matches)return finish()
 const id=generation,brand=$('header b'),end=brand.getBoundingClientRect(),r=video.getBoundingClientRect()
 // Match the exact 664 x 192 crop of the source 1280 x 720 final frame.
 const x=r.left+r.width*638/1280-end.x-end.width/2
 const y=r.top+r.height/2-end.y-end.height/2,k=r.width*664/1280/end.width
 opening.close();document.body.classList.add('flying');document.querySelectorAll('header,main,footer').forEach(node=>node.inert=true)
 const start='translate('+x+'px,'+y+'px) scale('+k+')'
 for(const lag of [90,45,0]){
 const ghost=brand.cloneNode(true);ghost.className='ghost';ghost.setAttribute('aria-hidden','true')
 document.body.append(ghost);flight.push(ghost)
 ghost.style.left=end.x+'px';ghost.style.top=end.y+'px'
 const anim=ghost.animate([{transform:start,opacity:lag?.14:1},{transform:'translate('+x*.45+'px,'+y*.73+'px) scale('+(1+(k-1)*.55)+')',offset:.43,opacity:lag?.15:1},{transform:'none',opacity:lag?0:1}],{duration:600,delay:lag,fill:'both',easing:'cubic-bezier(.5,.02,.23,1)'})
 if(lag===90)anim.onfinish=()=>{if(generation===id)finish()}
 }
}
function play(){
 if(reduced.matches)return finish()
 render(0);const id=++generation
 opening.showModal();pause.textContent='Pause';video.muted=true;video.currentTime=0;video.playbackRate=2
 video.play().catch(()=>{if(id===generation&&!video.paused)return;if(id===generation&&pause.textContent==='Pause')finish()})
}
pause.onclick=()=>{if(video.paused){pause.textContent='Pause';video.play().catch(finish)}else{video.pause();pause.textContent='Resume'}}
$('#skip').onclick=finish;$('#replay').onclick=()=>{window.scrollTo(0,0);play()}
opening.oncancel=ev=>{ev.preventDefault();finish()}
addEventListener('resize',()=>{if(flight.length)finish()});video.onended=handoff;video.onerror=finish
reduced.onchange=()=>{if(reduced.matches){settlePapers();document.querySelectorAll('.confetti,.pixel').forEach(p=>p.remove());finish();$('#watch').hidden=$('#replay').hidden=true}else $('#watch').hidden=$('#replay').hidden=false}
$('#watch').hidden=$('#replay').hidden=reduced.matches

function garden(){
 const lessons=[
 ['Read a story','Someone else’s first period can sound a lot like yours. Their story is one experience. It can help you find words for your own.'],
 ['Protect your details','Before sharing, leave out your school, phone number, specific dates and anything that could identify a friend. An alias alone cannot hide those clues.'],
 ['Choose your audience','A community post is for others to read. Keep anything you would rather discuss one-to-one in a private note for a trusted person.'],
 ['A little room to grow','You’ve finished the community guide. You can revisit any step or explore the letter wall.']]
 const box=el(list,'div');box.className='garden'
 const copy=el(box,'div'),art=el(box,'div');art.className='art'
 const steps=el(copy,'div');steps.className='steps'
 for(let i=0;i<3;i++){
 const b=button(steps,i<lesson?'✓':String(i+1),()=>go(i))
 b.disabled=i>=lesson;b.setAttribute('aria-label','Lesson '+(i+1));b.className=i<=lesson?'done':''
 if(i===lesson)b.setAttribute('aria-current','step')
 }
 function go(n){lesson=n;render(3);list.querySelector('h3').focus({preventScroll:true})}
 const h=el(copy,'h3',lessons[lesson][0]);h.tabIndex=-1
 el(copy,'p',lessons[lesson][1])
 const advance=button(copy,['Next lesson','Next lesson','Finish lesson','Explore letters'][lesson],()=>lesson===3?nav[1].click():go(lesson+1))
 advance.className='primary advance'
 const meter=el(advance,'span');meter.className='meter';meter.setAttribute('aria-hidden','true')
 meter.style.transform='scaleX('+(lesson/3)+')'
 if(!reduced.matches&&previousStep!==lesson)meter.animate([{transform:'scaleX('+previousStep/3+')'},{transform:meter.style.transform}],{duration:420,easing:'ease-out'})
 previousStep=lesson
 advance.setAttribute('aria-description',lesson+' of 3 lessons complete')
 const soil=el(art,'div');soil.className='soil'
 const plant=el(soil,'div');plant.className='plant'
 const stem=el(plant,'div');stem.className='stem';stem.style.height=[6,46,89,125][lesson]+'px'
 if(lesson){
 for(let i=0;i<lesson;i++){const leaf=el(stem,'i');leaf.className='leaf';leaf.style.top=i*34+'px'}
 }
 const playSnake=button(art,'Play pixel snake',()=>{
 if(reduced.matches||!window.anime)return
 playSnake.disabled=true
 const pixels=[]
 for(let j=0;j<9;j++){
 const dot=el(art,'span');dot.className='pixel';dot.setAttribute('aria-hidden','true');pixels.push(dot)
 }
 anime.animate(pixels,{x:[-90,-50,-10,30,70,90],y:[0,-16,-16,0,0,-16],opacity:[0,1,1,1,1,0],duration:1100,delay:anime.stagger(50),ease:'linear',onComplete:()=>{pixels.forEach(p=>p.remove());playSnake.disabled=false}})
 })
 if(reduced.matches||!window.anime){playSnake.disabled=true;playSnake.textContent='Motion off';return}
 anime.animate(stem,{scaleY:[.2,1],duration:550,ease:'outBack'})
 if(lesson)anime.animate(stem.children,{scale:[0,1],delay:anime.stagger(75,{start:170}),duration:420,ease:'outBack'})
}
function compose(parent,initial={}){
 modal(parent?'Reply to discussion':'Ask the community')
 el(detail,'small','Fictional tests only. Leave out names, contact details and real health information. Switching tabs discards unsent text.')
 function field(label,limit,value){
  const box=el(detail,'label',label)
  const input=el(box,'textarea');input.maxLength=limit;input.rows=limit===90?2:4
  input.autocomplete='off';input.spellcheck=false;input.value=value||''
  return input
 }
 const title=parent?null:field('Question',90,initial.title)
 const body=field(parent?'Your reply':'Details',500,initial.body)
 const info=el(detail,'p');info.setAttribute('role','status')
 button(detail,'Preview',()=>{
  const d=parent?{id:parent,body:body.value.trim()}:{title:title.value.trim(),body:body.value.trim()}
  if(!d.body||(!parent&&!d.title)){info.textContent='Fill in each field first.';return}
  modal('Check before sharing')
  if(!parent)el(detail,'h4',d.title)
  el(detail,'p',d.body)
  el(detail,'small','Visible to the local moderator first. Once approved, anyone using this demo can read it. Posts disappear when the session ends or the server restarts.')
  const status=el(detail,'p');status.setAttribute('role','status')
  const back=button(detail,'Edit',()=>compose(parent,d))
  const submit=button(detail,'Submit for review',async()=>{
   back.disabled=submit.disabled=true
   try{
    await api(parent?'respond':'ask',d)
    if(!status.isConnected)return
    modal('Waiting for moderation')
    el(detail,'p','Open My contributions to check the decision or withdraw.')
    button(detail,'My contributions',mine)
   }catch(e){
    back.disabled=submit.disabled=false
    status.textContent=({'400':'Use plain text on a single line.','409':'Already submitted. Check My contributions.','422':'Remove links, handles or phone numbers.','429':'Submission limit reached.','401':'Session expired. Clear session and try again.'})[e.message]||'Could not confirm submission. Check My contributions.'
   }
  });submit.className='primary'
 }).className='primary'
}
async function mine(){
 modal('My contributions')
 const note=el(detail,'p','Checking status…')
 try{
  const rows=await api('mine')
  if(!note.isConnected)return
  note.textContent=rows.length?'Withdraw a question to remove its entire thread.':'No questions or replies in this session.'
  for(const row of rows){
   const item=el(detail,'div')
   el(item,'small',(row.parent?'Reply':'Question')+' / '+row.state)
   if(row.title)el(item,'h4',row.title)
   el(item,'p',row.body)
   button(item,'Withdraw',async ev=>{
    const b=ev.currentTarget
    if(b.textContent==='Withdraw'){b.textContent='Confirm withdrawal';return}
    b.disabled=true
    try{await api('remove',{id:row.id});if(!b.isConnected)return;render(0);mine()}
    catch{note.textContent='Could not verify withdrawal. Reopen My contributions.'}
   })
  }
 }catch{note.textContent='Session unavailable. Clear session and try again.'}
}
async function openDiscussion(id){
 modal('Community discussion')
 const note=el(detail,'p','Checking availability…')
 try{
  const post=await api('discussion',{id})
  if(!note.isConnected)return
  modal(post.title)
  for(const item of [post,...post.replies]){
   if(item!==post)el(detail,'small','Community reply')
   el(detail,'p',item.body)
   button(detail,item===post?'Report question':'Report this reply',()=>{
    modal('Report for review')
    const text=el(detail,'p','Choose a reason to hide this item pending review. You cannot report your own post.')
    for(const reason of ['Personal details','Unsafe advice','Harassment']){
     button(detail,reason,async()=>{
      try{await api('flag',{id:item.id,reason});if(!text.isConnected)return
       modal('Sent for review');el(detail,'p','This item is hidden until reviewed.');render(0)
      }catch{text.textContent='Report unavailable. The item may be yours, already reported or removed.'}
     })
    }
   })
  }
  button(detail,'Add a reply',()=>compose(id)).className='primary'
 }catch{note.textContent='This discussion is unavailable.';render(0)}
}

const share=$('#shareCount'),fallback='Read at your own pace'
let communityLabel=fallback,sharing=false,shareTimer,requestId=0
function showCount(data){
 const num=data?.bucket
 const next=Number.isInteger(num)&&num>=5?num+'+ active sessions · opted in':fallback
 if(next===communityLabel)return
 communityLabel=next
 if(opening.open||flight.length)return
 decodeMessage()
}
function stopSharing(){
 clearTimeout(shareTimer);requestId++;sharing=false
 share.setAttribute('aria-pressed','false');share.textContent='Include this session for 60s'
 share.disabled=false;communityLabel=fallback
 clearInterval(decode)
 $('#welcome span').textContent=$('.sr').textContent=fallback
}
async function refreshCount(){
 if(!live||document.hidden)return
 const id=requestId
 try{const data=await send('presence',{});if(id===requestId)showCount(data)}
 catch{if(id===requestId)showCount(null)}
}
if(live){
 stopSharing();share.hidden=false
 share.title='Opt in to a rounded count of active sessions. Below five, no number appears.'
 share.onclick=async()=>{
  const id=++requestId
  share.disabled=true
  try{
   const result=await api('presence',{share:!sharing})
   if(id!==requestId)return
   sharing=!sharing
   share.setAttribute('aria-pressed',sharing)
   share.textContent=sharing?'Leave active session count':'Include this session for 60s'
   clearTimeout(shareTimer)
   if(sharing)shareTimer=setTimeout(()=>{stopSharing();refreshCount()},60000)
   showCount(result)
  }catch{if(id===requestId)share.textContent=sharing?'Retry leaving count':'Retry joining count'}
  finally{if(id===requestId)share.disabled=false}
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCount()})
 setInterval(()=>{if(view===0)refreshCount()},30000)
}
setupHero();restart();render(0);play()
refreshCount()

function reveal(){
 decodeMessage()
 if(reduced.matches)return
 const motion=(node,frames,duration)=>node.animate(frames,{duration,easing:'cubic-bezier(.21,.75,.25,1)'})
 arrive([$('.letterbox'),$('.postcard'),$('.boxfoot')])
 if(innerWidth>600)motion($('#hero text'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],680)
}
function icon(target,name){
 const shapes={
  write:'M4 5H14M4 10H11M4 15H8M12 19L13 15L20 8L23 11L16 18Z',
  play:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M10 8L16 12L10 16Z',
  mail:'M3 5H21V19H3ZM3 6L12 13L21 6',
  chat:'M3 4H18V15H8L3 19ZM10 18H16L21 21V9',
  refresh:'M20 10A8 8 0 1 0 19 17M20 4V10H14',
  book:'M5 3H20V21H5ZM9 3V21M12 8H17M12 12H16',
  search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
  lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  leaf:'M4 16Q2 4 21 4Q21 23 7 19M4 21L14 11'
 }
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const line=document.createElementNS(svg.namespaceURI,'path')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('glyph')
 line.setAttribute('d',shapes[name]);svg.append(line);target.prepend(svg)
}
function setupHero(){
 $('#feature').textContent=letters[0][0];$('#excerpt').textContent=letters[0][1]
 $('#total').textContent=letters.length+' sample letters'
 $('#note').onclick=()=>read(0)
 $('#watch').onclick=$('#replay').onclick
 for(const [selector,name] of [['#write','write'],['#watch','play'],['.seal','mail'],['.trust span','leaf'],['.trust span:last-child','lock'],['.badge','leaf']])icon($(selector),name)
}
function arrive(nodes){
 if(reduced.matches||!window.anime||!nodes.length)return
 anime.animate(nodes,{opacity:[0,1],y:[12,0],duration:410,delay:anime.stagger(55),ease:'outCubic'})
}
function applyFilter(){
 const value=query.value.trim().toLowerCase()
 let count=0
 for(const a of list.querySelectorAll('article')){
  const match=filterName==='All Stories'||a.dataset.tags.split('|').includes(filterName)
  a.hidden=!match||!a.textContent.toLowerCase().includes(value)
  if(!a.hidden)count++
 }
 $('#empty')?.remove()
 if(!count)el(list,'p','No matches. Try another word or select All Stories.').id='empty'
}
function communityTools(){
 const bar=$('#actions')
 if(live){
  for(const [title,fn,name] of [['Ask the community',()=>compose(null),'chat'],['My contributions',mine,'book'],['Refresh discussions',()=>{render(0);$('#actions button:last-child').focus()},'refresh']]){
   const b=button(bar,title,fn);icon(b,name);if(name==='chat')b.className='primary'
  }
 }
 const filters=el(list,'div');filters.className='filters'
 const grid=el(list,'div');grid.className='cards'
 const choose=label=>{
  filterName=label
  for(const b of filters.children)b.setAttribute('aria-pressed',String(b.textContent===label))
  applyFilter()
  arrive([...grid.querySelectorAll('article:not([hidden])')].slice(0,6))
 }
 for(const label of ['All Stories','First Period','Letters','School & Kits','Discussions']){
  const chip=button(filters,label,()=>choose(label));chip.setAttribute('aria-pressed',String(label===filterName))
 }
 function card(tag,title,body,tags,action,caption,local=false){
  const a=el(grid,'article');a.dataset.tags=tags.join('|')
  const top=el(a,'div');top.className='cardtop'
  el(top,'span',tag).className='badge';el(top,'small',local?'Approved':'Sample')
  const b=button(a,title,action);b.className='cardtitle'
  el(a,'p',body)
  const foot=button(a,caption,action);foot.className='cardfoot';icon(foot,tags.includes('Letters')?'mail':'chat')
  const arrow=el(foot,'span','\u2192');arrow.setAttribute('aria-hidden','true')
  if(local)grid.prepend(a)
 }
 const question=i=>card(topics[i][0],topics[i][1],topics[i][2],i===2?['Discussions']:['School & Kits','Discussions'],()=>thread(i),'Open discussion')
 const letter=i=>card(i===2?'Letters':'First Period',letters[i][0],letters[i][1],['Letters','First Period'],()=>read(i),'Read letter')
 question(0);letter(2);question(1);letter(0);question(2);letter(1)
 applyFilter()
 if(live)Promise.all([api('discussions'),api('feed')]).then(([rows,notes])=>{
  if(!grid.isConnected)return
  for(const {sample} of notes){
   const d=drafts[sample]
   card('Letters',d[0],d[1],['Letters','First Period'],()=>{modal(d[0]);el(detail,'p',d[1])},'Read letter',true)
  }
  for(const post of rows)card('Discussion',post.title,post.body,['Discussions'],()=>openDiscussion(post.id),post.replies+(post.replies===1?' reply':' replies'),true)
  applyFilter()
 }).catch(()=>{if(grid.isConnected)el(list,'p','Local feed unavailable. Showing examples.')})
}
