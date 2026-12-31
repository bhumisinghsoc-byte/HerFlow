const $=s=>document.querySelector(s),board=$('section'),msg=$('[role=status]')
let key='',timer,version=0
function lock(){
 clearTimeout(timer);version++;key='';$('input').value=''
 board.replaceChildren();msg.textContent='';$('form').hidden=false
 $('#lock').hidden=$('#refresh').hidden=true
}
function draw(root,type,value){
 const node=document.createElement(type);node.textContent=value;root.append(node);return node
}
function paint(data){
 board.replaceChildren()
 draw(board,'h3','Discussions / '+data.discussions.length)
 for(const item of data.discussions){
  const card=draw(board,'article',''),flagged=item.state==='flagged'
  draw(card,'small',flagged?'Flagged / '+item.reason:'Pending review')
  draw(card,'h4',item.context?'Reply to '+item.context:item.title)
  draw(card,'p',item.body)
  for(const [label,verdict] of flagged?[['Restore','restored'],['Remove','removed']]:[['Approve','approved'],['Reject','rejected']]){
   draw(card,'button',label).onclick=()=>load({kind:'discussion',id:item.id,verdict})
  }
 }
 for(const [kind,entries] of [['letter',data.letters],['report',data.reports]]){
  draw(board,'h3',(kind==='letter'?'Letters':'Reports')+' · '+entries.length)
  for(const item of entries){
   const card=draw(board,'article',''),letter=kind==='letter'
   draw(card,'small','#'+item.id+' · '+(letter?'Awaiting publication':item.reason))
   draw(card,'h4',letter?drafts[item.sample][0]:topics[item.topic][1])
   draw(card,'p',letter?drafts[item.sample][1]:topics[item.topic][3])
   for(const [label,verdict] of letter?[['Approve','approved'],['Reject','rejected']]:[['Hide reply','hidden'],['Dismiss','dismissed']]){
    const b=draw(card,'button',label)
    b.onclick=()=>load({kind,id:item.id,verdict})
   }
  }
 }
 draw(board,'h3','Recent decisions')
 for(const row of data.history)draw(board,'p',row.kind+' #'+row.item+' · '+row.verdict+' · '+new Date(row.decided).toLocaleTimeString())
}
async function request(path,body,token){
 const result=await fetch('/api/review/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
 if(!result.ok)throw Error(String(result.status))
 return result.json()
}
async function load(decision){
 const id=++version,token=key
 clearTimeout(timer);timer=setTimeout(lock,120000)
 board.replaceChildren();msg.textContent='Checking queue…'
 try{
  if(decision)await request('decide',decision,token)
  if(id!==version)return
  const data=await request('list',{},token)
  if(id!==version)return
  $('form').hidden=true;$('#refresh').hidden=$('#lock').hidden=false
  msg.textContent=decision?'Decision saved.':'Queue updated.'
  paint(data)
 }catch(e){
  if(id!==version)return
  if(e.message==='403'){lock();msg.textContent='Check the key in your server terminal.'}
  else msg.textContent=e.message==='409'?'This item changed. Refresh the queue.':'Could not verify the queue. Try again.'
 }
}
$('form').onsubmit=e=>{e.preventDefault();key=$('input').value;$('input').value='';load()}
$('#refresh').onclick=()=>load()
$('#lock').onclick=lock
addEventListener('pagehide',lock)
addEventListener('keydown',e=>{if(e.key==='Escape')lock()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()})
