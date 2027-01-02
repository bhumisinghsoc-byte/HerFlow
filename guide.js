// Local retrieval assistant. No network, persistent storage, profile or feed access.
function mountGuide(){
 const names=['Dew','Bloom','Ripple','Cherry','Ruby','Luna']
 const nhs='https://www.nhs.uk/conditions/',who='https://www.who.int/news-room/fact-sheets/detail/'
 const start=nhs+'periods/starting-periods/',pain='https://www.nhs.uk/symptoms/period-pain/',heavy=nhs+'heavy-periods/',urgent=nhs+'pelvic-pain/'
 const topics=[
 ['Period kit','pack period kit pouch backpack supplies school bag|what to carry hostel emergency kit|spare pads underwear essentials','Try a small pouch with a pad, spare underwear and a zip bag. Keep it somewhere you can reach even when bags are left outside an exam hall.',start],
 ['Asking for a pad','ask pad class teacher exam hall embarrassed|need pad school friend|borrow sanitary napkin whisper nervous','Try “Could I step out for a minute? I need a pad.” If saying it feels awkward, write a note or ask a friend to come with you.'],
 ['First period','first period started today menarche scared|first periods look like brown red spotting|what happens first period','A first period can be a small reddish-brown mark or a more noticeable flow. A pad is one easy option. Ask someone you trust for supplies and help if you want it.',start],
 ['Period products','pads tampons cups underwear product choose|use pad how change pads|menstrual products','Pads sit inside underwear and absorb flow. Period underwear is another external option. Tampons and cups are worn internally. Choose what feels comfortable and follow the product instructions.',start],
 ['Cramps','painful cramps relief period pain hurts|help stomach ache cramps backache|cramping painful periods','Try gentle warmth on your lower abdomen, such as a warm water bottle wrapped in a towel. If pain interrupts school or ordinary activities, make an appointment with a clinician. Seek urgent care for severe or worsening pain.',pain],
 ['Heavy flow','heavy bleeding flow clots changing pads hourly|soaking through pads every hour|bleeding a lot long periods','Needing a fresh pad or tampon every one to two hours, or bleeding through clothes, can indicate heavy periods. Arrange medical advice. Heavy bleeding with pelvic pain, dizziness or fainting needs emergency care.',heavy],
 ['PCOS','pcos pcod polycystic ovaries ovarian syndrome|pcos symptoms signs acne facial hair','PCOS can involve irregular periods, acne or increased facial hair. These signs have other possible causes. A clinician can assess your history and decide which tests are appropriate. I can’t tell whether you have PCOS.',who+'polycystic-ovary-syndrome'],
 ['Endometriosis','endometriosis endo symptoms|pain passing stools painful sex endometriosis','Endometriosis can cause intense period pain, pelvic pain or pain with bowel movements. Symptoms alone cannot confirm it. A gynaecologist can help investigate persistent or disruptive pain.',who+'endometriosis'],
 ['Late periods','late missed missing irregular cycle delayed periods|period not coming skipped absent pregnancy','There are several reasons a period may be late. If pregnancy is possible, consider a pregnancy test. If this keeps happening, or you are worried, speak to a clinician. Pelvic pain with possible pregnancy needs urgent assessment.','https://www.nhs.uk/symptoms/missed-or-late-periods/'],
 ['Talking at home','tell dad mom mum parent awkward talk family|father mother parents conversation ashamed','You could text “I got my period and need some supplies. Can I send you a picture of the packet?” You get to choose how much to explain.'],
 ['Sharing a story','write letter story publish post submit question reply comment|pending moderation withdraw','Choose Write a letter or Ask the community, preview your text and confirm before submitting. Posting is for adults. Check My contributions for review status or withdrawal. Submissions expire within an hour and can disappear sooner if you leave or go idle.'],
 ['Buddy privacy','privacy private data saved history buddy change choose buddies|who sees questions anonymous','Pick a character under Flow Buddies. Your choice follows you across sections until you clear the session, switch tabs or time out. Questions stay in this panel and clear when you close it. Public posts are separate.']
 ]
 // Nearest-example classification with inverse document frequency weighting.
 const tokens=q=>[...new Set((q.toLowerCase().match(/[a-z]+/g)||[]).filter(t=>!('a an and are at be can do for from get got have how i in is it me my of on or please should the this to what when why with you period periods'.split(' ').includes(t))).map(t=>t.replace(/s$/,'')))]
 const examples=topics.flatMap(([label,phrases],id)=>[label,...phrases.split('|')].map(p=>({id,x:tokens(p)})))
 const weights=new Map()
 for(const {x} of examples)for(const w of x)weights.set(w,(weights.get(w)||0)+1)
 const weight=w=>Math.log(1+examples.length/(weights.get(w)||1))
 const norm=x=>Math.sqrt(x.reduce((s,w)=>s+weight(w)**2,0))||1
 function nearest(q){
  const x=tokens(q).filter(t=>weights.has(t))
  let best=-1,score=.29
  for(const example of examples){
   const common=example.x.filter(t=>x.includes(t))
   const similarity=common.reduce((s,w)=>s+weight(w)**2,0)/(norm(example.x)*norm(x))
   if(similarity>score){score=similarity;best=example.id}
  }
  return best
 }
 const dock=el(document.body,'div');dock.id='guideDock'
 const launcher=button(dock,'',openGuide);launcher.id='askBuddy'
 const label=el(launcher,'span')
 launcher.setAttribute('aria-haspopup','dialog')
 let previous=null,turn=0,session
 function update(){
  if(previous===pick)return
  previous=pick
  launcher.querySelector('.buddy-stage')?.remove()
  label.textContent=pick?'Ask '+pick:'Ask AI'
  launcher.title=pick?pick+' · Ask AI':'Ask HerFlow AI'
  const index=Math.max(0,names.indexOf(pick))
  paintBuddies(dock,index)
 }
 update()
 new MutationObserver(update).observe(list,{childList:true})
 const panel=el(document.body,'dialog');panel.id='guidePanel';panel.setAttribute('aria-labelledby','guideTitle')
 const exit=button(panel,'Close',()=>{clean();panel.close()})
 const title=el(panel,'h2');title.id='guideTitle'
 el(panel,'p','Private on-device AI • English • General information only. I can’t diagnose or monitor emergencies. Leave out names and contact details.')
 const chat=el(panel,'div');chat.setAttribute('role','log');chat.setAttribute('aria-label','Private answers')
 const prompts=el(panel,'div');prompts.className='guidePrompts'
 for(const example of ['What should I pack?','Cramps','Heavy flow','PCOS','Endometriosis','Buddy privacy'])button(prompts,example,()=>answer(example))
 const form=el(panel,'form')
 const input=el(form,'textarea');input.maxLength=400;input.rows=2;input.placeholder='Ask about periods or using HerFlow…'
 input.setAttribute('aria-label','Your private question');input.autocomplete='off';input.spellcheck=false
 const sendButton=el(form,'button','Ask');sendButton.className='primary'
 const reset=button(panel,'Clear chat',clean)
 const choose=button(panel,'Choose a buddy',()=>{panel.close();nav[2].click()})
 function clean(){
  turn++;session?.destroy();session=null;chat.replaceChildren();input.value='';sendButton.disabled=false
 }
 function openGuide(){
  clean();title.textContent=pick?pick+' · Ask AI':'Ask HerFlow AI'
  choose.textContent=pick?'Change buddy':'Choose a buddy'
  panel.querySelector('.buddy-stage')?.remove()
  const model=launcher.querySelector('.buddy-stage')?.cloneNode(false)
  if(model){model.classList.remove('rendered');title.before(model)}
  panel.showModal();input.focus()
 }
 panel.addEventListener('close',()=>{if(!panel.open)clean()})
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();clean();panel.close()}})
 document.addEventListener('visibilitychange',()=>{if(document.hidden){panel.close();clean()}})
 form.onsubmit=e=>{e.preventDefault();answer(input.value)}
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}}
 async function answer(raw){
  const q=raw.trim()
  if(!q||sendButton.disabled)return
  const id=++turn
  input.value='';sendButton.disabled=true
  el(chat,'p',q).className='mine'
  const reply=el(chat,'p','Checking…')
  function say(text,url,method='Local guide'){
   if(id!==turn||!panel.open)return
   reply.textContent=(pick||'HerFlow')+' · '+text
   if(url){el(reply,'br');const a=el(reply,'a',url.includes('who.int')?'WHO source':'NHS source');a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
   el(reply,'small',method)
   sendButton.disabled=false;input.focus({preventScroll:true});chat.scrollTop=chat.scrollHeight
  }
  if(/severe pain|pain is severe|severe pelvic|severe bleeding|bleeding heavily and weak|faint|passed out|pass out|unconscious|breathless|can.t breathe|severe (pelvic|abdominal|stomach) pain|unbearable|dizz|lightheaded/i.test(q))
   return say('If you have pelvic pain with faintness, trouble breathing or heavy bleeding, or severe or worsening pelvic pain, seek emergency care now. Call local emergency services. Don’t wait for this chat.',urgent,'Safety guidance')
  if(/pregnan/i.test(q)&&/pain|bleed|cramp/i.test(q))return say('If pregnancy is possible and you have pain or bleeding, get urgent medical help now. Severe pain, heavy bleeding or faintness needs emergency care.',urgent,'Safety guidance')
  if(/dosage|dose|tablet|medicine|prescri|medication/i.test(q))return say('I can’t recommend medicines or doses. A pharmacist or clinician can check what is appropriate for you.')
  if(/^(hello|hey|hi|hii+)[ !.]*$/i.test(q))return say('Hi! Ask me about period kits, cramps, heavy flow, first periods or posting on HerFlow.')
  let topic=nearest(q),method='Local text classifier'
  // Use an existing on-device model only for topic routing. Never display generated medical prose.
  if(topic<0&&window.LanguageModel){
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),4500)
   let model
   try{
    if(await LanguageModel.availability()==='available'&&id===turn){
     model=await LanguageModel.create({signal:abort.signal})
     if(id!==turn)return
     session=model
     const result=await model.prompt('Pick exactly one matching topic from '+topics.map(t=>t[0]).join(', ')+'. Return just the topic or NONE for unrelated questions. Question: '+JSON.stringify(q),{signal:abort.signal})
     topic=topics.findIndex(t=>t[0]===result.trim());method='On-device language model'
    }
   }catch{}finally{clearTimeout(timer);if(session===model){session=null;model?.destroy()}else if(id!==turn&&model){try{model.destroy()}catch{}}}
  }
  if(topic<0)return say('I don’t have a reliable answer for that. Try a topic below. For personal health concerns, speak with a qualified clinician.')
  say(topics[topic][2],topics[topic][3],method)
 }
 return ()=>{panel.close();clean()}
}


