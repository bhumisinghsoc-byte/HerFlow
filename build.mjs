import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8').replaceAll('\r','')
mkdirSync('public/vendor',{recursive:true})
for(const f of ['intro.mp4','samples.js','ui.css','vendor/anime.js','vendor/LICENSE-anime.txt','BRANDING.md','LICENSE'])copyFileSync(f,'public/'+f)
const front=read('index.html')
.replace('<title>HerFlow | Community</title>','<title>HerFlow | First period stories and community questions</title><meta name="description" content="Read first-period letters and join moderated conversations about periods.">')
.replace(/<aside>.*?<\/aside>/,'<aside>Public community · Adults only. Ask general questions without personal details. A moderator reviews posts before publication. This is peer support, not medical advice.</aside>')
.replace('Fictional stories','Sample letters').replace('Fictional test data only in this preview.','<a href="/privacy">Privacy and community rules</a>')
.replace('Write a letter','Try a sample letter')
writeFileSync('public/index.html',front)
writeFileSync('public/privacy.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Community rules | HerFlow</title><link rel="stylesheet" href="/ui.css"><main><a href="/">Back to HerFlow</a><h1>Before you post</h1><p>Participation is for adults aged 18 and over. Ask general questions or share practical tips. Do not post identifying details, symptoms, diagnoses, contact information, harassment or medical instructions.</p><p>HerFlow sends your text to a human reviewer. Approved posts are public and others may copy them. Use Report to hide an item for review. The sample stories are fictional.</p><p>This is a temporary conversation. Keep this tab open to check My contributions and withdraw. Closing, clearing or leaving the tab idle for two minutes requests deletion. Items expire from the active feed within one hour of session creation. Deleting a question removes its replies. After refresh you may lose withdrawal access. Review reports and decision metadata expire after 24 hours.</p><p>Cloudflare hosts the service and processes network information. HerFlow uses a short-lived access token held in tab memory. Reactions and buddy choices stay in the tab. Session counts are optional. We cannot guarantee erasure of provider backups or copies others made. For removal after losing your session, report the item using a fresh session.</p></main></html>`)
writeFileSync('public/ui.js',read('ui.js').replace(/^const live=.*$/m,'const live=true')
.replace('Fictional tests only. Leave out names, contact details and real health information.', 'Adults only. General questions and tips only. No identifying details, personal health information or medical instructions.')
.replace('Visible to the local moderator first. Once approved, anyone using this demo can read it. Posts disappear when the session ends or the server restarts.', 'A moderator will see this. Once approved, anyone can read and copy it. It expires within an hour. Closing the tab or two minutes of inactivity requests removal. Keep this tab open to withdraw.')
.replace("const back=button(detail,'Edit'", "const consent=el(detail,'label','I am 18+ and agree to public sharing under the community rules. ');const agree=el(consent,'input');agree.type='checkbox';const rules=el(detail,'a','Privacy and community rules (opens in a new tab)');rules.href='/privacy';rules.target='_blank';rules.rel='noopener';const back=button(detail,'Edit'")
.replace('back.disabled=submit.disabled=true',"if(!agree.checked){status.textContent='Please confirm before posting.';return}back.disabled=submit.disabled=true")
.replace("api(parent?'respond':'ask',d)","api(parent?'respond':'ask',{...d,consent:true})")
.replace("query=$('input')","query=$('input[type=search]')")
.replaceAll('Local review','Review').replace('In the pilot, moderators would read this first. Only approved letters would reach community members under an alias.','A moderator will check this selection before it appears publicly without a name.').replaceAll('local queue','review queue').replaceAll('local review','review').replace('Local feed unavailable','Community feed unavailable').replace('Community reply · Fictional','Fictional sample reply')
.replace('No personal information is collected.','Only your sample selection goes to the review queue.').replace("modal('Report preview')","modal('Report reply')"))
writeFileSync('public/review.html',read('review.html').replaceAll('Local','Community').replace('LOCAL REVIEW','REVIEW').replace('Fictional samples only. Decisions affect this local demo.','Decisions affect the public feed. Reject private details, personal health disclosures, abuse and medical advice.').replace('maxlength="36"','maxlength="128"'))
writeFileSync('public/review.js',read('review.js').replace('Check the key in your server terminal.','Check your moderator credential.'))
const part=read('queue.mjs').replace("if(['discussions','discussion',","if(['profile','discussions','discussion',").replace('const forum=discussions(db)','const forum=discussions(db,true)').split('  function handle(req,')[0].replace("import { DatabaseSync } from 'node:sqlite'",'').replace("from './discussions.mjs'","from './shared-discussions.mjs'").replace('const db = new DatabaseSync(file)','const db = file').replace(/    PRAGMA .*\n/g,'').replace(/  const sweep=.*\n  sweep.unref\(\)/,'').replace(/\s*db.exec\('(BEGIN IMMEDIATE|COMMIT|ROLLBACK)'\)/g,'').replace(/const legacy = .*/,'const legacy = false')
writeFileSync('shared-queue.mjs',part+'  return {dispatch,purge}\n}\n')
writeFileSync('shared-discussions.mjs',read('discussions.mjs').replace(/\/\/ Local rehearsal.*\n/,'').replace('PRAGMA temp_store=MEMORY;','').replaceAll('CREATE TEMP TABLE','CREATE TABLE IF NOT EXISTS').replaceAll('CREATE INDEX temp.','CREATE INDEX IF NOT EXISTS ').replaceAll('main.sessions','sessions'))

// Hosted community contributions use the same reviewed, expiring threads as questions.
const hosted=read('public/ui.js')
const change=(from,to)=>{
 if(!source.includes(from))throw Error('Hosted UI changed: '+from)
 source=source.replace(from,()=>to)
}
let source=hosted
change("$('#write').onclick=write","$('#write').onclick=()=>compose(null,{story:true})")
change("Open a letter from the wall or try sharing a fictional story.","Read fictional letters or share a memory from school or home. Adults only. Keep names, locations and medical details out.")
change("button(list,pending?",`button(list,'Write a letter',()=>compose(null,{story:true})).className='primary'
 button(list,'My contributions',mine)
 button(list,'Refresh letters',()=>render(1))
 button(list,pending?`)
change(":'Write a letter',write)",":'Try a sample letter',write)")
change("if(live)api('feed').then(items=>{if(!row.isConnected)return",`if(live)Promise.all([api('feed'),api('discussions')]).then(([items,posts])=>{if(!row.isConnected)return
 for(const post of posts.filter(isStory)){
  const b=button(row,post.title.slice(8),()=>openDiscussion(post.id))
  b.dataset.search=post.title+' '+post.body
  envelope(b,row.children.length-1,true)
  b.querySelector('small').textContent='Community letter'
  row.prepend(b)
 }`)
change("modal(parent?'Reply to discussion':'Ask the community')",`const {story=false,prompt=''}=initial
 modal(story?'Write a letter':parent||prompt?'Reply to discussion':'Ask the community')
 if(prompt)el(detail,'h4',prompt)
 if(story)el(detail,'p','What do you wish someone had told you that day? Share a memory without identifying anyone.')`)
change("General questions and tips only.","Questions, memories and replies are reviewed before publication.")
change("const title=parent?null:field('Question',90,initial.title)","const title=parent||prompt?null:field(story?'Letter title':'Question',story?82:90,initial.title)")
change("field(parent?'Your reply':'Details',500,initial.body)","field(parent||prompt?'Your reply':story?'Your story':'Details',500,initial.body);el(detail,'small','Up to 500 characters. Line breaks become spaces.')")
change("const d=parent?{id:parent,body:body.value.trim()}:{title:title.value.trim(),body:body.value.trim()}",String.raw`const clean=v=>v.trim().replace(/[\r\n\t]+/g,' ')
  const d=parent?{id:parent,body:clean(body.value)}:{title:prompt?'Re: '+prompt:clean(title.value),body:clean(body.value)}`)
change("()=>compose(parent,d)","()=>compose(parent,{...d,story,prompt})")
change("{...d,consent:true}","{...d,...(story?{title:'Letter: '+d.title}:{}),consent:true}")
change("modal('Waiting for moderation')","modal('Waiting for moderation');if(story)celebrate()")
change("Open My contributions to check the decision or withdraw.","Your submission is private until approved. Keep this tab open and active. Check My contributions for a decision or withdraw. Refresh discussions to see approved posts.")
change("row.parent?'Reply':'Question'","row.parent||row.title.startsWith('Re: ')?'Reply':isStory(row)?'Letter':'Question'")
change("modal(title);el(detail,'p',body)","modal(title);el(detail,'p',body);promptReplies(title)")
change("modal(letters[i][0]);","modal(letters[i][0]);")
change("liquidHeart(b)\n }\n}","liquidHeart(b)\n }\n promptReplies(letters[i][0])\n}")
change("for(const post of rows)card('Discussion',post.title,post.body,['Discussions']",`for(const post of rows)card(isStory(post)?'Community letter':'Discussion',isStory(post)?post.title.slice(8):post.title,post.body,isStory(post)?['First Period','Letters','Discussions']:['Discussions']`)
change("modal(post.title)","modal(post.title);if(isStory(post))dialog.classList.add('paper')")
change("button(detail,'Add a reply',()=>compose(id)).className='primary'","button(detail,'Add a reply',()=>compose(id)).className='primary';saveButton(post.id)")
change("if(!count)el(list","if(!count)el(list")
change("function clear(){filterName","function clear(){saved.clear();filterName")
change("pick='';reactions.clear();render(0)}else","pick='';saved.clear();reactions.clear();render(0)}else")
change("['Refresh discussions',","['Saved this tab',showSaved,'book'],['Refresh discussions',")
change("setupHero();restart();","const saved=new Set();setupHero();restart();")
function hostedFeatures(){
 function isStory(post){return post.title.startsWith('Letter: ')}
 function promptReplies(title){
  el(detail,'small','Fictional prompt. Approved responses also appear as public discussion threads.')
  button(detail,'Add a reply',()=>compose(null,{prompt:title})).className='primary'
  const area=el(detail,'section')
  api('discussions').then(rows=>{
   if(!area.isConnected)return
   for(const row of rows.filter(r=>r.title==='Re: '+title)){
    el(area,'p',row.body)
    button(area,'View thread or report',()=>openDiscussion(row.id))
   }
  }).catch(()=>{area.textContent='Replies unavailable. Reopen to retry.'})
 }
 function saveButton(id){
  const b=button(detail,'',()=>{if(saved.has(id))saved.delete(id);else saved.add(id);update()})
  function update(){b.textContent=saved.has(id)?'Unsave':'Save this tab';b.setAttribute('aria-pressed',saved.has(id))}
  update()
 }
 async function showSaved(){
  modal('Saved this tab')
  const note=el(detail,'p','Saved links clear when you switch tabs or your session ends.')
  try{
   const rows=(await api('discussions')).filter(r=>saved.has(r.id))
   if(!note.isConnected)return
   if(!rows.length)el(detail,'p','No saved discussions available.')
   for(const row of rows)button(detail,row.title,()=>openDiscussion(row.id))
  }catch{note.textContent='Could not load saved discussions.'}
 }
 function celebrate(){
  if(reduced.matches)return
  const h=detail.querySelector('h3')
  for(let i=0;i<16;i++){
   const dot=el(h,'span','◆');dot.className='confetti';dot.setAttribute('aria-hidden','true')
   dot.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.cos(i*2.4)*115+'px,'+(Math.sin(i*2.4)*65+35)+'px) rotate(220deg)',opacity:0}],780).finished.then(()=>dot.remove())
  }
 }
}
source+='\n'+hostedFeatures.toString().split('\n').slice(1,-1).join('\n')
writeFileSync('public/ui.js',source)
writeFileSync('public/index.html',front.replace('Try a sample letter','Write a letter').replace('FROM THE WALL','FICTIONAL SAMPLE').replace('</head>','<link rel="canonical" href="https://herflow.bhumisingh-soc.workers.dev/"></head>').replaceAll('�','·'))
writeFileSync('public/privacy.html',read('public/privacy.html').replace('share practical tips','share practical tips and first-period memories without medical details').replace('The sample stories are fictional.','The sample stories are fictional. Replies to samples are public threads after approval. Saved links clear on tab switch.'))
writeFileSync('public/ui.css',read('ui.css')+`
#detail textarea{display:block;box-sizing:border-box;width:100%;font:inherit;padding:12px;border:1px solid #946576;border-radius:14px;margin:6px 0 14px}
#detail input[type=checkbox]{width:22px;height:22px;vertical-align:middle;accent-color:#861642}
#detail label,#detail a{display:block;margin:12px 0}
#detail h3 .confetti{position:absolute;left:50%;pointer-events:none;color:#d72650;font-size:14px}
#detail h3 .confetti:nth-child(even){color:#ff6b75}
#detail,.cards article,.stationery{overflow-wrap:anywhere}
`)

// Public landing page, raised clay surfaces and progressively enhanced scrolling.
writeFileSync('public/ui.css',read('public/ui.css')+`
#hero .letterbox{
 background:linear-gradient(135deg,#ffe5e7,#f7a8b8 120%);border-radius:38px;
 box-shadow:inset 5px 6px 10px #fffafaeb,inset -7px -9px 15px #b841603d,0 15px 25px -9px #86204044,0 4px 6px #a9184912
}
#community.feed{background:#faf0e6;border-radius:34px;box-shadow:inset 3px 4px 8px #ad706727,inset -4px -5px 9px #fffdf8,0 2px 2px white}
#hero .postcard,#community .cards article,.buddies button:not([aria-pressed=true]){
 border-radius:27px;background:linear-gradient(145deg,#fff,#fff9f5);
 box-shadow:inset 4px 5px 7px white,inset -5px -7px 10px #deb4ad42,0 3px 3px #87423413,0 12px 18px -8px #79334038;
 border:1px solid #fff9f6
}
.ctas button,#note,#actions button,.filters button,nav button[aria-current=true],button.primary,.seal{
 box-shadow:inset 2px 3px 4px #ffffff69,inset -3px -4px 6px #67132e2e,0 3px 1px #8c3a5021,0 7px 12px -4px #86314a47
}
.ctas button:active,#actions button:active,.filters button:active,button.primary:active{
 box-shadow:inset 2px 3px 6px #52132d55,inset -2px -2px 4px #ffffff61;translate:0 2px
}
#shareHome{color:#701736;background:#fff6f4}
#shareStatus:empty{display:none}
#shareStatus{display:block;overflow-wrap:anywhere;margin-top:12px}
#community{scroll-margin-top:16px}
@media(prefers-reduced-motion:no-preference){
 html{scroll-behavior:smooth}
 #community .cards article{transition:translate .28s ease}
 @media(hover:hover){#community .cards article:hover{translate:0 -4px}}
}
`)
function enhanceLanding(){
 const home='https://herflow.bhumisingh-soc.workers.dev/'
 const bar=document.querySelector('.ctas')
 const sharePage=button(bar,'Share HerFlow',async()=>{
  message.textContent=''
  try{
   if(navigator.share)await navigator.share({title:'HerFlow',url:home})
   else{await navigator.clipboard.writeText(home);message.textContent='Homepage link copied.'}
  }catch(e){if(e.name!=='AbortError')message.textContent='Copy this homepage link: '+home}
 })
 sharePage.id='shareHome'
 const message=document.createElement('small')
 message.id='shareStatus';message.setAttribute('role','status');bar.after(message)
 const browse=button(document.querySelector('.activity'),'Explore discussions ↓',()=>{
  document.querySelector('#community h2').focus({preventScroll:true})
  document.querySelector('#community').scrollIntoView({block:'start'})
 })
 browse.id='browseFeed'
 if(!('IntersectionObserver' in window))return
 const observer=new IntersectionObserver(entries=>{
  let index=0
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue
   observer.unobserve(target)
   if(reduced.matches||target.contains(document.activeElement)||!target.animate)continue
   target.animate([{opacity:.4,translate:'0 20px'},{opacity:1,translate:'0 0'}],
    {duration:480,delay:Math.min(index++,3)*50,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards',id:'flow-reveal'})
  }
 },{threshold:.05})
 const watch=node=>{
  if(node.nodeType!==1)return
  if(node.matches('.cards article,.buddies button'))observer.observe(node)
  node.querySelectorAll('.cards article,.buddies button').forEach(n=>observer.observe(n))
 }
 const root=document.querySelector('#list')
 watch(root)
 new MutationObserver(records=>records.forEach(record=>{
  record.removedNodes.forEach(n=>{if(n.nodeType===1){observer.unobserve(n);n.querySelectorAll('.cards article,.buddies button').forEach(a=>observer.unobserve(a))}})
  record.addedNodes.forEach(watch)
 })).observe(root,{childList:true,subtree:true})
 reduced.addEventListener('change',()=>{if(reduced.matches)document.getAnimations().filter(a=>a.id==='flow-reveal').forEach(a=>a.cancel())})
}
writeFileSync('public/ui.js',read('public/ui.js').replace("render(i);$('h2').focus()","render(i);$('h2').focus({preventScroll:true});window.scrollTo({top:0})")+'\n;('+enhanceLanding.toString()+')()')
writeFileSync('public/index.html',read('public/index.html').replace('</head>',`<meta property="og:title" content="HerFlow | Every flow has a story"><meta property="og:description" content="Read first-period letters and explore moderated conversations about school, hostel life and periods. Adults only for posting."><meta property="og:type" content="website"><meta property="og:url" content="https://herflow.bhumisingh-soc.workers.dev/"></head>`))

// Replace the hosted SVG illustrations only. Keep native toggle buttons and private state.
copyFileSync('buddies.webp','public/buddies.webp')
const app=read('public/ui.js')
const start=app.indexOf(" const svg=document.createElementNS",app.indexOf("grid.className='buddies'"))
const end=app.indexOf(" el(list,'p',pick?",start)
if(start<0||end<start)throw Error('Buddy grid markup changed')
writeFileSync('public/ui.js',read('buddies.js')+'\n'+app.slice(0,start)+" })\n paintBuddies(grid)\n"+app.slice(end))
writeFileSync('public/ui.css',read('public/ui.css')+`
#list .buddies{grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(12px,2vw,24px);max-width:990px;margin-inline:auto}
#list .buddies button{position:relative;min-width:0;white-space:normal;padding:12px 8px 20px;border-radius:30px;color:#57213a;font:600 clamp(18px,2vw,23px) Georgia,serif;background:radial-gradient(ellipse at 50% 42%,var(--aura),#fffaf7 72%);box-shadow:inset 4px 5px 8px white,inset -5px -7px 11px #deb4ad45,0 12px 18px -10px #79334040}
.buddies button:nth-child(1){--aura:#cdf2ea}
.buddies button:nth-child(2){--aura:#ffdae1}
.buddies button:nth-child(3){--aura:#e2ddfc}
.buddies button:nth-child(4){--aura:#ffd8c8}
.buddies button:nth-child(5){--aura:#ffd4de}
.buddies button:nth-child(6){--aura:#ffecbf}
#list .buddies button[aria-pressed=true]{border-color:#a91849;box-shadow:inset 0 0 0 4px #f7a8b8,0 9px 16px -7px #a9184940}
.buddies button[aria-pressed=true]::after{content:'✓';position:absolute;top:12px;right:12px;color:white;background:#a91849;border-radius:50%;font:700 16px/26px system-ui;width:26px}
#list .buddies button:focus-visible{outline:3px solid #57213a;outline-offset:5px}
.buddy-stage{position:relative;display:block;width:min(95%,194px);aspect-ratio:1;margin:0 auto 12px;background:url(/buddies.webp) 0 0/300% 200% no-repeat}
.buddies button:nth-child(3n+2) .buddy-stage{background-position-x:50%}
.buddies button:nth-child(3n) .buddy-stage{background-position-x:100%}
.buddies button:nth-child(n+4) .buddy-stage{background-position-y:100%}
.buddy-stage.rendered{background-image:none}
.buddy-stage canvas{width:100%;height:100%}
.buddy-stage:after{content:'';position:absolute;bottom:-4%;left:23%;width:54%;height:10%;background:radial-gradient(ellipse,#60203838,transparent 69%)}
@media(max-width:730px){#list .buddies{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:no-preference){
 .buddy-stage{transition:transform .35s cubic-bezier(.2,.8,.3,1.25)}
 .buddies button:is(:hover,:focus-visible,[aria-pressed=true]) .buddy-stage{transform:translateY(-5px) scale(1.04)}
}
`)

// Keep the companion outside the replaceable feed and outside the public posting dialog.
const guideApp=read('public/ui.js').replace('function clear(){filterName','function clear(){document.getElementById("guidePanel")?.close();filterName')
writeFileSync('public/ui.js',guideApp+'\n'+read('guide.js')+'\nmountGuide()\n')
writeFileSync('public/ui.css',read('public/ui.css')+`
body{padding-bottom:110px}
html{scroll-padding-bottom:110px}
#guideDock{position:fixed;z-index:12;right:clamp(12px,3vw,36px);bottom:calc(14px + env(safe-area-inset-bottom))}
body.flying #guideDock,body:has(dialog[open]) #guideDock{visibility:hidden}
#askBuddy{display:flex;align-items:center;gap:6px;min-height:54px;background:#fff8f3;color:#651632;font:bold 16px system-ui;padding:4px 17px 4px 7px;border:2px solid #f7a8b8;border-radius:42px;box-shadow:inset 3px 4px 7px white,inset -4px -4px 7px #ad345629,0 7px 21px #67132e38}
#guideDock .buddy-stage,#guidePanel .buddy-stage{width:65px;margin:-14px 0 6px;display:block;flex:none}
#guidePanel .buddy-stage{float:left;margin:0 10px 10px 0}
:is(#guideDock,#guidePanel) .model-1{background-position:50% 0}
:is(#guideDock,#guidePanel) .model-2{background-position:100% 0}
:is(#guideDock,#guidePanel) .model-3{background-position:0 100%}
:is(#guideDock,#guidePanel) .model-4{background-position:50% 100%}
:is(#guideDock,#guidePanel) .model-5{background-position:100% 100%}
#guidePanel{width:min(465px,94vw);box-sizing:border-box;max-height:90dvh;overflow:auto;padding:20px;border:1px solid #f7a8b8;border-radius:28px;background:#fffaf7;color:#452635}
#guidePanel>button:first-child{float:right}
#guidePanel h2{font-size:23px;margin:12px 0}
#guidePanel>p{clear:both;font:14px/1.45 system-ui}
#guidePanel button{margin:3px;padding:9px 13px;font-size:14px}
#guidePanel [role=log]{max-height:32dvh;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere}
#guidePanel [role=log] p{font:16px/1.5 system-ui;background:white;padding:12px;border-radius:16px;margin:6px 0;border:1px solid #f8d8dd}
#guidePanel [role=log] .mine{background:#fce3e8;margin-left:15%}
#guidePanel small{display:block;font-size:12px;color:#745163}
#guidePanel a{color:#921346;text-decoration:underline}
#guidePanel form{display:flex;margin:10px 0;align-items:center}
#guidePanel textarea{flex:1;min-width:0;padding:10px;border:1px solid #a9657c;border-radius:14px;font:16px system-ui}
@media(max-width:600px){#guideDock .buddy-stage{width:48px}#askBuddy{font-size:14px;min-height:46px}}
@media(prefers-reduced-motion:no-preference){#askBuddy:hover .buddy-stage,#askBuddy:focus-visible .buddy-stage{transform:translateY(-5px);transition:transform .25s}}
`)
writeFileSync('public/privacy.html',read('public/privacy.html').replace('</main>','<p>Ask AI uses local text matching and, when available, an existing on-device language model to select general answers. HerFlow does not send your chat to the community or server. Closing the chat or hiding the tab clears it. External source links open third-party sites.</p></main>'))

// Opt-in retention for the hosted community. Existing sessions and samples remain temporary.
function retentionChoice(allow){
 const wrap=el(detail,'div');wrap.className='retention'
 if(!allow){
  el(wrap,'p','This thread is temporary. Your reply expires with your session or when the thread disappears, whichever comes first.')
  return ()=>({})
 }
 const label=el(wrap,'label','Sharing duration ')
 const duration=el(label,'select')
 for(const [text,value] of [['Temporary · up to 1 hour','short'],['Keep after I leave','keep']]){
  el(duration,'option',text).value=value
 }
 const info=el(wrap,'div')
 let key='',savedBox
 function explain(){
  info.replaceChildren()
  if(duration.value==='short'){
   el(info,'p','Closing or clearing this tab, pressing Escape or two minutes of inactivity requests removal. Keep the tab active to check for approval.')
   return
  }
  el(info,'p','If approved, this stays public until withdrawn or removed. Closing the tab will not delete it. Removing a thread also removes its replies. Unreviewed submissions expire after 7 days.')
  el(info,'strong','Save your private code before submitting.')
  el(info,'p','This code controls this contribution only. Anyone with it can read or withdraw the submission. Store it in a password manager. We cannot recover it.')
  if(!key)key='hf_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')
  const field=el(info,'input');field.type='password';field.readOnly=true;field.value=key;field.autocomplete='off';field.setAttribute('aria-label','Private management code')
  const show=button(info,'Show code',()=>{
   field.type=field.type==='password'?'text':'password'
   show.textContent=field.type==='text'?'Hide code':'Show code'
  })
  const copy=button(info,'Copy code',async()=>{
   try{await navigator.clipboard.writeText(key);copy.textContent='Copied'}
   catch{field.type='text';show.textContent='Hide code';field.select();copy.textContent='Copy selected text manually'}
  })
  const confirmation=el(info,'label','I saved the code and want this to remain public after approval. ')
  savedBox=el(confirmation,'input');savedBox.type='checkbox'
 }
 duration.onchange=explain;explain()
 return ()=>duration.value==='short'?{}:savedBox.checked?{keepKey:key,keepAfterLogout:true}:null
}
function recoveryBox(){
 const area=el(detail,'details')
 el(area,'summary','Manage a post from another visit')
 el(area,'p','Enter the private code saved before posting. It only opens that one contribution. Never paste it into a public discussion.')
 const code=el(area,'input');code.type='password';code.autocomplete='off';code.maxLength=80;code.setAttribute('aria-label','Saved management code')
 const msg=el(area,'p');msg.setAttribute('role','status')
 const load=button(area,'Find my post',()=>{
  const value=code.value.trim()
  if(!/^hf_[a-f0-9]{64}$/.test(value)){msg.textContent='Enter the full code beginning with hf_.';return}
  code.value='';mine(value)
 })
 code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();load.click()}}
}
let forumUI=read('public/ui.js')
function patchUI(before,after){
 if(!forumUI.includes(before))throw Error('Missing retention hook: '+before)
 forumUI=forumUI.replace(before,()=>after)
}
patchUI('It expires within an hour. Closing the tab or two minutes of inactivity requests removal. Keep this tab open to withdraw.', 'Use My contributions to check or withdraw it.')
patchUI("const consent=el(detail", "const getRetention=retentionChoice(!parent||initial.allowKeep===true);const consent=el(detail")
patchUI('compose(parent,{...d,story,prompt})','compose(parent,{...d,story,prompt,allowKeep:initial.allowKeep})')
patchUI('if(!agree.checked)',"const retention=getRetention();if(!retention){status.textContent='Save your code and confirm that you want to keep this post.';return}if(!agree.checked)")
patchUI('consent:true})','consent:true,...retention})')
patchUI("el(detail,'p','Your submission is private until approved. Keep this tab open and active. Check My contributions for a decision or withdraw. Refresh discussions to see approved posts.')",`el(detail,'p',retention.keepAfterLogout?'Submitted for review. You can leave now. Use My contributions → Manage a post from another visit with your code to check or withdraw it.':'Temporary submission. Keep this tab open and active. Check My contributions for a decision or withdraw. Refresh discussions to see approved posts.')`)
patchUI("()=>compose(id)","()=>compose(id,{allowKeep:!!post.kept})")
patchUI("async function mine(){","async function mine(code){\n if(typeof code!=='string')code=''")
patchUI("modal('My contributions')","modal('My contributions');recoveryBox()")
patchUI("const rows=await api('mine')","const rows=await api('mine',code?{code}:{})")
patchUI("+' / '+row.state)","+' / '+row.state+(row.kept?' · Kept after session':' · Temporary'))")
patchUI("api('remove',{id:row.id})","api('remove',code?{id:row.id,code}:{id:row.id})")
patchUI("}catch{note.textContent='Session unavailable. Clear session and try again.'}","}catch(e){note.textContent=code&&e.message==='404'?'No matching contribution. Check your code. The item may have expired or been withdrawn.':'Session unavailable. Clear session and try again.'}")
patchUI("modal(post.title);if(isStory(post))","modal(post.title);el(detail,'small',post.kept?'Kept after session':'Temporary thread');if(isStory(post))")
patchUI("Submissions expire within an hour and can disappear sooner if you leave or go idle.","Temporary posts expire within an hour. Choose Keep after I leave and save your management code to return later.")
patchUI("for(const post of rows)card(","for(const post of [...rows].reverse())card(")
writeFileSync('public/ui.js',forumUI+'\n'+retentionChoice.toString()+'\n'+recoveryBox.toString()+'\n')
writeFileSync('public/ui.css',read('public/ui.css')+`
#detail .retention,#detail details{padding:14px;margin:14px 0;background:#fff2ed;border-radius:18px;color:#542238}
#detail summary{cursor:pointer;font-weight:bold}
#detail select,#detail input:is([type=password],[type=text]){display:block;box-sizing:border-box;width:100%;max-width:100%;padding:12px;border-radius:12px;background:white;color:#542238;font-size:16px;border:1px solid #aa697a;margin:8px 0}
#detail [role=status]:not(:empty){font-weight:bold;color:#881841}
`)
writeFileSync('public/privacy.html',read('public/privacy.html').replace('This is a temporary conversation.', 'Temporary sharing is the default.').replace('Items expire from the active feed within one hour of session creation.', 'Temporary items expire within an hour of session creation.').replace('Deleting a question removes its replies.', 'Deleting a thread removes all replies, including kept replies.').replace('</main>',`<h2>Keep after I leave</h2><p>Choose this separately for each original letter, discussion or eligible reply. A reviewer can see your submission. Pending posts expire after seven days. Approved contributions remain public until withdrawn or removed. Reports hide content until review. Rejected kept items are cleared after 24 hours. Closing the page or clearing your session does not remove kept posts.</p><p>Save the private management code separately for each kept item. Anyone with this code can read its status and text or withdraw it in My contributions. The database stores a hash of the code. The site does not save the code in browser storage. If you lose it, you can still report visible content. Do not include identifying or medical information.</p></main>`))

// Paginate the public feed, without preloading private or pending content.
const paged=read('public/ui.js')
const oldLoop=paged.split('\n').find(line=>line.includes('for(const post of [...rows].reverse())card('))
if(!oldLoop)throw Error('Feed hook changed')
const createCard=oldLoop.slice(oldLoop.indexOf('card(')).replace(',true)',',true)')
writeFileSync('public/ui.js',paged.replace(oldLoop,`
  const seen=new Set()
  const addRow=post=>{if(seen.has(post.id))return;seen.add(post.id);${createCard}}
  for(const post of [...rows].reverse())addRow(post)
  let offset=rows.length
  if(offset===100){
   const more=button(list,'Load older discussions',async()=>{
    more.disabled=true
    try{
     const next=await api('discussions',{offset})
     if(!grid.isConnected)return
     for(const post of next){
      if(seen.has(post.id))continue
      addRow(post);grid.append(grid.firstElementChild)
     }
     offset+=next.length;applyFilter()
     if(next.length<100)more.remove()
    }catch{more.textContent='Retry older discussions'}
    finally{more.disabled=false}
   })
  }`))

const baseWall=read('public/ui.js')
const wallFrom=baseWall.indexOf(" if(n===1){el(list,'p','Read fictional")
const wallTo=baseWall.indexOf(' if(n===3)garden()',wallFrom)
if(wallFrom<0||wallTo<wallFrom)throw Error('Missing letter wall')
let wallUI=baseWall.slice(0,wallFrom)+`
 $('#community .headline p').textContent=n===1?'Read what others tied here or leave a note of your own.':'Questions, first-period memories and replies from the community.'
 if(n===1)drawWall()
`+baseWall.slice(wallTo)
wallUI=wallUI.replace(/ if\(story\)el\(detail,'p','What do you wish.*\n/,'')
 .replace("const info=el(detail,'p');info.setAttribute('role','status')\n button(detail,'Preview'", "const getIdea=story?guideLetter(initial.idea):()=>-1\n const info=el(detail,'p');info.setAttribute('role','status')\n button(detail,'Preview'")
 .replace('...d,story,prompt,allowKeep:initial.allowKeep','...d,story,prompt,idea:getIdea(),allowKeep:initial.allowKeep')
 .replace("modal('Waiting for moderation');if(story)celebrate()","modal('Waiting for moderation');if(story){celebrate();el(detail,'p','Once approved, your letter will hang on the Letter Wall and appear in Community.')} ")
 .replace("modal(post.title);el(detail,'small',post.kept","modal(isStory(post)?post.title.slice(8):post.title);el(detail,'small',post.kept")
if(!wallUI.includes('const getIdea=story'))throw Error('Missing letter editor hook')
writeFileSync('public/ui.js',wallUI+'\n'+read('wall.js')+'\nwallInvitation()\n')
writeFileSync('public/index.html',read('public/index.html').replace('Community letterbox','The Letter Wall').replace('Read a first-period letter, ask the question you never quite knew how to bring up, or leave a kind note for someone starting their own chapter.','Read a first-period memory, ask a question or tie a note to the Letter Wall for the next person who comes along.'))
writeFileSync('public/ui.css',read('public/ui.css')+'\n'+read('wall.css'))

const memberUI=read('public/ui.js')
 .replace("if(['feed','hidden','discussion','discussions'].includes(route))",`if(member&&['profile','discussion','discussions','mine','remove','ask','respond'].includes(route))data={...data,profileProof:member.proof}
 if(['feed','hidden'].includes(route)||(!member&&['discussion','discussions'].includes(route)))`)
 .replace('function clear(){','function clear(){member=null;')
 .replace("['Saved this tab',showSaved,'book']", "[member?'My profile':'Private profile',profileHome,'book'],['Saved this tab',showSaved,'book']")
 .replace('saveButton(post.id)','memberTools(post)')
 .replace("button(detail,item===post?'Report question'", "muteControl(item);button(detail,item===post?'Report question'")
 .replace("let key='',savedBox","let key='',savedBox,linkBox")
 .replace("const confirmation=el(info,'label'", `if(member){
    const label=el(info,'label','Also link this kept contribution to my private profile. ')
    linkBox=el(label,'input');linkBox.type='checkbox'
   }
   const confirmation=el(info,'label'`)
 .replace('keepKey:key,keepAfterLogout:true','keepKey:key,keepAfterLogout:true,...(linkBox?.checked?{linkProfile:true}:{})')
writeFileSync('public/ui.js',read('profile.js')+'\n'+memberUI)
writeFileSync('public/privacy.html',read('public/privacy.html').replace('</main>',`<h2>Optional profiles</h2><p>Adults can create a private alias with a random key. HerFlow stores a hash of a sign-in proof, bookmarks, reactions, reply counts at last read, mutes and posts you explicitly link. Only total reactions are public. Public posts remain readable when signed out. Mutes filter your signed-in view by linked profile or guest session. They cannot prevent someone reading public content. Temporary guest posts still expire. Deleting a profile deletes its links and activity, not kept posts. Keep each management code.</p><p>Never share your key. Your diary is encrypted in this browser and is separate from profile deletion. Delete it first on each device if required. Unsaved changes clear on closing or hiding the page. Browser storage deletion and lost keys can cause permanent loss. Keys cannot be reset.</p></main>`))
