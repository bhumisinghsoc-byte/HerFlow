// Invitations never read the feed, editor or private guide.
const letterIdeas=[
 {name:'My first period',ask:'What do you remember most about the day you got your first period?',hint:'I still remember…',example:'I still remember my friend missing the assembly bell to walk beside me. I wish I’d thanked her.'},
 {name:'Dear younger me',ask:'What do you wish you’d known before your first period?',hint:'Dear younger me, I wish you knew…',example:'Dear younger me, you can say “pad” out loud. You don’t need a secret code to ask for one.'},
 {name:'One thing I’d pass on',ask:'What’s one piece of advice you’d give someone getting their first period?',hint:'If I could give you one tip…',example:'Put a spare pad in the pocket you actually use. Mine was in the school bag I had to leave outside the exam hall.'}
]
function promptButtons(parent,action){
 const group=el(parent,'div');group.className='letterIdeas'
 group.setAttribute('role','group');group.setAttribute('aria-label','Letter prompts')
 letterIdeas.forEach((idea,i)=>{
  const chip=button(group,idea.name,()=>action(i))
  chip.type='button'
 })
 return group
}
function guideLetter(start){
 const intro=el(detail,'p','Choose one prompt or write freely. A sentence is enough.')
 const group=promptButtons(detail,set)
 const example=el(detail,'small');const hint=el(detail,'p');hint.className='letterHint';hint.setAttribute('aria-live','polite')
 detail.querySelector('textarea').closest('label').before(intro,group,hint,example)
 let selected=-1
 function set(i){
  const title=detail.querySelector('textarea'),body=detail.querySelectorAll('textarea')[1]
  const previous=letterIdeas[selected]
  selected=i===selected?-1:i
  const idea=letterIdeas[selected]
  for(const [j,b] of [...group.children].entries())b.setAttribute('aria-pressed',String(j===selected))
  hint.textContent=idea?.ask||'What would you like someone else to find on the wall?'
  if(!title.value.trim()||title.value===previous?.name)title.value=idea?.name||''
  example.textContent=idea?'Fictional example · '+idea.example:'';example.hidden=!idea
  body.placeholder=idea?.hint||'Leave a thought for the next reader…'
 }
 set(start??-1)
 return ()=>selected
}
function tieNote(b,i,title,body,kind){
 b.dataset.search=title+' '+body
 envelope(b,i)
 b.setAttribute('aria-label',title)
 const paper=b.querySelector('.stationery')
 paper.querySelector('small').textContent=kind
 el(paper,'span',body).className='letterExcerpt'
 const knot=el(b,'span');knot.className='ribbonKnot';knot.setAttribute('aria-hidden','true')
 // Fixed artwork only. Submitted letters are always inserted as text.
 knot.innerHTML='<svg viewBox="0 0 94 76" width="94" height="76" fill="none"><path d="M45 35Q49 20 43 6Q35 -1 33 8Q32 16 45 35" stroke="currentColor" stroke-width="4"/><path d="M44 31C33 24 5 10 7 28C9 45 31 36 44 31M49 31C62 9 91 13 86 28C82 41 65 33 49 31" stroke="currentColor" stroke-width="7"/><path fill="currentColor" d="M44 30Q39 50 11 56L21 60L20 69Q42 60 49 32M48 29Q53 53 73 64L74 54L84 53Q62 44 52 29"/><rect x="39" y="23" width="16" height="16" rx="6" fill="currentColor"/><path stroke="#fff" stroke-opacity=".55" stroke-width="2" d="M42 29Q45 24 51 26M56 24Q77 7 84 19M13 22Q22 17 36 28"/></svg>'
}
function drawWall(){
 const intro=el(list,'div');intro.className='wallIntro'
 el(intro,'small','A NOTE FOR THE NEXT READER')
 el(intro,'h3','The Letter Wall')
 el(intro,'p','Someone else will stand where you once stood. Tie a memory, a wish for your younger self or one small piece of advice here for them to find.')
 promptButtons(intro,idea=>compose(null,{story:true,idea}))
 el(intro,'p','Open a ribbon to read. Adults can write. Leave out names, places and medical details. A moderator checks every note before it appears.').className='wallRules'
 const controls=el(list,'div');controls.className='wallControls'
 button(controls,'Write a letter',()=>compose(null,{story:true})).className='primary'
 let last=null
 button(controls,'Read a random note',()=>{
  const choices=[...row.querySelectorAll('button:not([hidden])')]
  const pool=choices.length>1?choices.filter(b=>b!==last):choices
  if(!pool.length){info.textContent='Clear the search to read a random note.';return}
  last=pool[Math.floor(Math.random()*pool.length)]
  last.click()
 })
 button(controls,'Show me a prompt',e=>showWallPrompt(e.currentTarget))
 button(controls,'My contributions',mine)
 button(controls,'Refresh letters',()=>{render(1);list.querySelector('.wallControls button').focus()})
 button(controls,pending?'Review status / View or withdraw':'Try a sample letter',write)
 const row=el(list,'div');row.className='letters ribbonWall'
 const info=el(list,'p');info.setAttribute('role','status')
 let offset=0,shown=new Set()
 const older=button(list,'Load older letters',()=>load());older.hidden=true
 function sample(title,body,open){
  const b=button(row,title,open);b.dataset.example='true'
  tieNote(b,row.children.length-1,title,body,'Fictional example')
 }
 letters.forEach(([title,body],i)=>sample(title,body,()=>read(i)))
 async function load(){
  older.disabled=true
  try{
   const posts=await api('discussions',offset?{offset}:{})
   if(!row.isConnected)return
   let added=0
   for(const post of posts.filter(isStory)){
    if(shown.has(post.id))continue
    shown.add(post.id);added++
    const title=post.title.slice(8)
    const b=button(row,title,()=>openDiscussion(post.id))
    row.insertBefore(b,row.querySelector('[data-example]'))
    tieNote(b,shown.size-1,title,post.body,'Community letter')
   }
   offset+=posts.length;older.hidden=posts.length<100
   info.textContent=!added&&!older.hidden?'No letters in this group. Keep looking through older posts.':''
   if(query.value)query.oninput()
  }catch{info.textContent='Could not load community letters. Try refreshing the wall.'}
  finally{older.disabled=false}
 }
 load()
 api('feed').then(items=>{
  if(!row.isConnected)return
  for(const {sample:index} of items){
   const [title,body]=drafts[index]
   sample(title,body,()=>{modal(title);el(detail,'p',body);el(detail,'small','Approved fictional example')})
  }
  if(query.value)query.oninput()
 }).catch(()=>{})
}
let showWallPrompt
function wallInvitation(){
 let box=null,done=false,timer,origin
 const delay=6000+Math.floor(Math.random()*4000)
 const manual=button(document.querySelector('.ctas'),'Show me a prompt',e=>showWallPrompt(e.currentTarget))
 manual.setAttribute('aria-controls','wallInvite')
 function busy(){
  return document.hidden||document.body.classList.contains('flying')||!query.hidden||
   document.querySelector('dialog[open],input:focus,textarea:focus,select:focus,[contenteditable=true]:focus')
 }
 function dismiss(){
  clearTimeout(timer)
  const restore=box?.contains(document.activeElement)
  box?.remove();box=null
  if(restore)(origin?.isConnected?origin:nav[view]).focus({preventScroll:true})
 }
 function schedule(){
  clearTimeout(timer)
  if(done||box||busy())return
  timer=setTimeout(()=>{if(!done&&!busy())showWallPrompt()},delay)
 }
 function sync(){
  if(box&&busy()){dismiss();return}
  if(!done)schedule()
 }
 showWallPrompt=trigger=>{
  if(trigger&&!query.hidden)closeSearch(false)
  if(box){if(trigger)box.querySelector('button').focus();return}
  if(busy())return
  done=true;clearTimeout(timer)
  origin=trigger||document.activeElement
  const idea=Math.floor(Math.random()*letterIdeas.length)
  box=el(document.body,'section');box.id='wallInvite';box.setAttribute('aria-label','Invitation to the Letter Wall')
  el(box,'small','THE LETTER WALL')
  const h=el(box,'p',letterIdeas[idea].ask);h.setAttribute('role','status')
  el(box,'span','One line is enough. Adults only. Shared after review.')
  const writeNow=button(box,'Tie a note',()=>{dismiss();compose(null,{story:true,idea})})
  writeNow.className='primary'
  button(box,'Read the wall',()=>{dismiss();nav[1].click()})
  button(box,'Not now',dismiss)
  if(trigger)writeNow.focus({preventScroll:true})
 }
 const guard=new MutationObserver(sync)
 for(const d of document.querySelectorAll('dialog'))guard.observe(d,{attributes:true,attributeFilter:['open']})
 guard.observe(query,{attributes:true,attributeFilter:['hidden']})
 guard.observe(document.body,{attributes:true,attributeFilter:['class']})
 document.addEventListener('visibilitychange',sync)
 document.addEventListener('focusout',()=>{if(!done&&!timer)queueMicrotask(sync)})
 document.addEventListener('keydown',e=>{
  if(box&&e.key==='Escape'&&!document.querySelector('dialog[open]')){
   e.stopImmediatePropagation();e.preventDefault();dismiss()
  }
 },true)
 schedule()
}
