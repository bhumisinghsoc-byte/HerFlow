// Optional profiles. Only the domain-separated sign-in proof goes to the Worker.
let member=null
const hexBytes=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
const utf=new TextEncoder()
async function unlockMaterial(code){
 if(!/^flow_[a-f0-9]{64}$/.test(code))throw Error('invalid')
 const base=await crypto.subtle.importKey('raw',utf.encode(code),'HKDF',false,['deriveBits','deriveKey'])
 const domain=name=>({name:'HKDF',hash:'SHA-256',salt:utf.encode('HerFlow v1'),info:utf.encode(name)})
 const proof='pf_'+hexBytes(new Uint8Array(await crypto.subtle.deriveBits(domain('profile'),base,256)))
 const key=await crypto.subtle.deriveKey(domain('local diary'),base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 return {proof,key}
}
const memberAPI=(action,data={})=>api('profile',{action,...data})
function statusLine(){
 const msg=el(detail,'p');msg.setAttribute('role','status');return msg
}
function profileHome(){
 if(member)return profileShelf()
 modal('Private profile')
 el(detail,'p','Read and post as a guest, or use a private profile to save discussions, see reply updates and keep a diary on this device. Your alias is private.')
 el(detail,'small','For adults only. No email. Your key gives full access. Store it in a password manager. There is no reset. Clear session signs you out and removes temporary posts.')
 const label=el(detail,'label','Profile key')
 const field=el(label,'input');field.type='password';field.autocomplete='off';field.maxLength=72
 const msg=statusLine()
 const login=button(detail,'Sign in',()=>enter(false))
 const create=button(detail,'Create private profile',()=>{
  create.remove();login.remove()
  field.readOnly=true;field.value='flow_'+hexBytes(crypto.getRandomValues(new Uint8Array(32)))
  const reveal=button(detail,'Show key',()=>{
   field.type=field.type==='password'?'text':'password';reveal.textContent=field.type==='text'?'Hide key':'Show key'
  })
  button(detail,'Copy key',async()=>{
   try{await navigator.clipboard.writeText(field.value);msg.textContent='Copied. Save it privately.'}
   catch{field.type='text';field.select();msg.textContent='Copy the selected key manually.'}
  })
  const confirm=el(detail,'label','I am 18+ and saved my private key. ')
  const check=el(confirm,'input');check.type='checkbox'
  button(detail,'Finish creating profile',()=>{if(check.checked)enter(true);else msg.textContent='Confirm your age and save the key first.'}).className='primary'
  button(detail,'Back',profileHome)
 })
 let busy=false
 async function enter(fresh){
  if(busy)return
  busy=true
  try{
   const material=await unlockMaterial(field.value.trim())
   if(!field.isConnected||!dialog.open)return
   const result=await memberAPI(fresh?'create':'open',{profileProof:material.proof,...(fresh?{adult:true}:{})})
   if(!field.isConnected||!dialog.open)return
   field.value='';member={...material,alias:result.alias}
   render(0);profileShelf()
  }catch(e){msg.textContent=e.message==='429'?'Too many attempts. Wait a minute.':'Could not sign in. Check your key or clear an expired session.'}
  finally{busy=false}
 }
}
async function profileShelf(){
 modal('My profile')
 const who=member
 el(detail,'h4',who.alias)
 el(detail,'small','Private to this profile. Clear session signs you out. Switch tabs to hide this panel. Two minutes idle ends the session.')
 button(detail,'My contributions',mine)
 button(detail,'Private diary',privateDiary)
 button(detail,'Sign out and clear session',clear)
 const msg=statusLine()
 const shelf=el(detail,'section')
 button(detail,'Delete profile',()=>{
  modal('Delete private profile?')
  el(detail,'p','This permanently removes your bookmarks, reactions, mutes and links to contributions. Kept posts remain public under their individual codes. Withdraw them first if needed. This device’s encrypted diary is separate. Delete it in Private diary first if you want it erased.')
  button(detail,'Cancel',profileShelf)
  const result=statusLine()
  button(detail,'Permanently delete profile',async()=>{
   try{await memberAPI('delete',{confirm:true});if(member===who)clear()}catch{result.textContent='Could not confirm deletion.'}
  })
 })
 try{
  const data=await memberAPI('open')
  if(!shelf.isConnected||who!==member)return
  el(shelf,'h4','Bookmarks & updates')
  if(!data.bookmarks.length)el(shelf,'p','Open an approved community thread and choose Bookmark. Check back here for new replies.')
  for(const row of data.bookmarks){
   const n=Math.max(0,row.replies-row.seen)
   button(shelf,row.title+(n?' · '+n+' new':' · '+row.replies+' replies'),()=>openDiscussion(row.id))
  }
  if(data.muted)button(shelf,'Unmute all ('+data.muted+')',async()=>{
   try{await memberAPI('unmuteAll');if(msg.isConnected){render(0);profileShelf()}}catch{msg.textContent='Could not clear mutes.'}
  })
 }catch{msg.textContent='Could not load updates. Try again or sign in again.'}
}
function memberTools(post){
 if(!member){
  saveButton(post.id)
  button(detail,'I relate · '+post.likes+' · Sign in to react',profileHome);return
 }
 if(post.saved)memberAPI('read',{id:post.id}).catch(()=>{})
 const msg=statusLine()
 for(const [field,action] of [['saved','save'],['liked','like']]){
  const control=button(detail,'',async()=>{
   control.disabled=true
   try{
    const value=!post[field]
    const data=await memberAPI(action,{id:post.id,value})
    if(!control.isConnected)return
    post[field]=value;post.likes=data.likes;update();msg.textContent=''
   }catch{msg.textContent='Could not save. Try again or sign in again.'}
   finally{control.disabled=false}
  })
  function update(){
   control.setAttribute('aria-pressed',String(post[field]))
   control.textContent=field==='saved'?(post.saved?'Remove bookmark':'Bookmark'):'I relate · '+post.likes
  }
  update()
 }
}
function muteControl(item){
 if(!member)return
 const mute=button(detail,'Mute author',async()=>{
  if(mute.textContent==='Mute author'){mute.textContent='Hide posts from this profile or guest session? Confirm';return}
  try{await memberAPI('mute',{id:item.id});if(mute.isConnected){dialog.close();detail.replaceChildren();render(0)}}
  catch{mute.textContent='Unavailable for your own or removed posts'}
 })
}
function privateDiary(){
 const who=member,slot='herflow.diary.v1.'+who.alias
 modal('Private diary')
 el(detail,'p','Experimental · Use fictional text while testing. One encrypted notebook on this browser only. It never goes to the community or server. Anyone with your key and this browser can read it. Clearing browser data or losing your key can permanently erase access.')
 const label=el(detail,'label','Diary')
 const area=el(label,'textarea');area.rows=8;area.maxLength=20000;area.autocomplete='off';area.spellcheck=false
 const msg=statusLine()
 const visible=()=>member===who&&area.isConnected
 let original
 try{original=localStorage.getItem(slot)}catch{msg.textContent='Browser storage unavailable.';return}
 const save=button(detail,'Save on this device',async()=>{
  if(!area.value.trim()){msg.textContent='Write something first.';return}
  const iv=crypto.getRandomValues(new Uint8Array(12))
  save.disabled=true;area.readOnly=true
  try{
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},who.key,utf.encode(area.value))
   if(!visible())return
   if(localStorage.getItem(slot)!==original){msg.textContent='Changed in another tab. Reopen before saving.';return}
   const next=JSON.stringify([Array.from(iv),Array.from(new Uint8Array(cipher))])
   localStorage.setItem(slot,next);original=next
   msg.textContent='Saved on this device.'
  }catch{msg.textContent='Save failed. Check browser storage.'}
  finally{save.disabled=false;area.readOnly=false}
 })
 const erase=button(detail,'Delete notebook',()=>{
  if(erase.textContent==='Delete notebook'){erase.textContent='Confirm permanent deletion';return}
  try{
   if(localStorage.getItem(slot)!==original){msg.textContent='Reopen first. This notebook changed.';return}
   localStorage.removeItem(slot);original=null;area.value='';erase.textContent='Delete notebook';msg.textContent='Deleted on this device.'
  }catch{msg.textContent='Could not delete notebook.'}
 })
 area.oninput=()=>{msg.textContent='Unsaved. Save before closing or switching tabs.';erase.textContent='Delete notebook'}
 if(original){
  area.disabled=save.disabled=erase.disabled=true
  Promise.resolve().then(async()=>{
   const [iv,bytes]=JSON.parse(original)
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(iv)},who.key,new Uint8Array(bytes))
   if(visible()){area.value=new TextDecoder().decode(plain);area.disabled=save.disabled=erase.disabled=false}
  }).catch(()=>{msg.textContent='Could not unlock this notebook. Nothing was overwritten.'})
 }
}
