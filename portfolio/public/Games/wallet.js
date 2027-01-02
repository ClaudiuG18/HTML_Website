// Device-local play chips. The server owns every online hand and table stack.
const wallet=(()=>{
 const key='onyxChips',profileKey='onyxPlayer'
 // Only the active multiplayer seat and its play balance need to survive a reload.
 function store(k){return k===key&&!onyxPrivacy.saving?sessionStorage:gameStorage}
 function read(k){try{return JSON.parse(store(k)[k])}catch{return null}}
 function write(k,x){store(k)[k]=JSON.stringify(x)}
 const oldJack=read('onyxJack'),oldBJ=read('onyx1')
 const initial=Math.max(0,oldJack?oldJack.bank-(oldJack.risk||0):0,oldBJ?.bank||0)
 let cache=read(key)||{cash:oldJack||oldBJ?initial:1000}
 function current(){return read(key)||cache}
 function change(fn){
  const w={...current()}
  fn(w)
  if(!Number.isFinite(w.cash)||w.cash<0)throw Error('Insufficient play chips')
  try{write(key,w)}catch{}
  cache=w
  display()
 }
 const balance=()=>current().cash
 const profile=()=>read(profileKey)||{}
 function update(data){
  try{write(profileKey,{...profile(),...data});display();return true}catch{return false}
 }
 function display(){
  const target=document.querySelector('#playerSummary')
  if(!target||!target.dataset)return
  const p=profile()
  const held=document.querySelector('#heldChips')
  if(held){
   const w=current()
   held.textContent=[['soloPoker','Poker solo'],['holdem','Texas Hold’em'],['bj','Blackjack']].filter(([id])=>w[id]).map(([id,label])=>label+' · ◉ '+w[id].stack).join('   /   ')
  }
  target.textContent=(p.name||L('Profil','Profil','Profile'))+'  ·  ◉ '+balance().toLocaleString(locale)
  if(p.avatar){
   const img=new Image()
   img.alt='';img.src=p.avatar
   target.prepend(img)
  }
 }
 function adjust(delta){if(delta)change(w=>{w.cash+=delta})}
 function reserve(game,session,amount){
  change(w=>{
   if(w[game])throw Error('Already seated')
   w.cash-=amount
   w[game]={...session,stack:amount}
  })
 }
 function track(game,token,stack){
  if(current()[game]?.token===token&&current()[game].stack!==stack)
   change(w=>{w[game].stack=stack})
 }
 function release(game,token,refund){
  change(w=>{
   if(!token||w[game]?.token!==token)return
   w.cash+=refund??w[game].stack
   delete w[game]
  })
 }
 const title=L('Profil și portofel','Profil und Guthaben','Profile and wallet')
 function edit(){
  const modal=document.querySelector('#playerDialog')
  const p=profile()
  let photo=p.avatar||null
  modal.innerHTML='<form><h2>'+title+'</h2><strong>◉ '+balance().toLocaleString(locale)+' '+L('fise virtuale','virtuelle Chips','virtual chips')+'</strong>'+
   '<p>'+L('Profilul și fisele sunt salvate în acest browser. Fără bani reali.','Profil und Chips bleiben in diesem Browser. Kein Echtgeld.','Profile and chips stay in this browser. No real money.')+'</p>'+
   '<label>'+L('Nume','Name','Name')+'<input id="playerName" maxlength="14" autocomplete="nickname" required></label>'+
   '<label>Avatar<input type="file" accept="image/*"></label><img alt="">'+
   '<button type="button" id="removeAvatar">'+L('Elimină poza','Bild entfernen','Remove photo')+'</button>'+
   '<p role="status"></p><button class="primary">'+L('Salvează','Speichern','Save')+'</button>'+
   '<button type="button" id="closeProfile">'+L('Închide','Schließen','Close')+'</button></form>'
  const el=q=>modal.querySelector(q),name=el('#playerName'),img=el('img'),status=el('[role=status]')
  if(!onyxPrivacy.saving)el('p').textContent=L('Profil temporar. Pentru a-l păstra, activează salvarea din Date și setări.','Temporäres Profil. Zum Behalten die Speicherung unter Daten und Einstellungen erlauben.','Temporary profile. Enable saving in Data and settings to keep it.')
  name.value=p.name||''
  function preview(){img.hidden=!photo;if(photo)img.src=photo;el('#removeAvatar').hidden=!photo}
  preview()
  el('#removeAvatar').onclick=()=>{photo=null;preview()}
  el('input[type=file]').onchange=async e=>{
   el('.primary').disabled=true;status.textContent='…'
   try{photo=await thumbnail(e.target.files[0]);preview();status.textContent=''}
   catch{status.textContent=L('Încearcă un JPG sau PNG de maximum 25 MB.','JPG oder PNG bis 25 MB wählen.','Try JPG or PNG up to 25 MB.')}
   finally{el('.primary').disabled=false}
  }
  el('form').onsubmit=e=>{
   e.preventDefault()
   if(!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,13}$/u.test(name.value.trim())){
    status.textContent=L('Începe cu o literă sau cifră. Maximum 14 caractere.','Mit Buchstabe oder Zahl beginnen. Maximal 14 Zeichen.','Start with a letter or digit. Maximum 14 characters.');return
   }
   if(update({name:name.value.trim(),avatar:photo}))modal.close()
   else status.textContent=L('Salvarea a eșuat.','Speichern fehlgeschlagen.','Unable to save.')
  }
  el('#closeProfile').onclick=()=>modal.close()
  modal.showModal()
 }
 const summary=document.querySelector('#playerSummary')
 if(summary?.dataset){
  summary.onclick=edit;summary.title=title;display()
  const topup=document.querySelector('#topup')
  topup.hidden=balance()>=200
  topup.textContent=L('Adaugă 1.000 de fise gratuite','1.000 Gratis-Chips hinzufügen','Add 1,000 free chips')
  topup.onclick=()=>{if(balance()<200)adjust(1000);topup.hidden=true}
 }
 if(typeof window!=='undefined')window.addEventListener?.('storage',e=>{
  if(e.key===key||e.key===profileKey){
   if(summary){display();document.querySelector('#topup').hidden=balance()>=200}
   else if(e.key===key&&(route==='jack'||route==='bj'||route==='holdem')&&!current()[route])location.reload()
  }
 })
 if(typeof window!=='undefined')window.addEventListener?.('pageshow',e=>{if(e.persisted)location.reload()})
 return {balance,adjust,profile,update,reserve,track,release,ticket:game=>current()[game],thumbnail}
 async function thumbnail(file){
  if(!file||file.size>25*1024*1024||file.type==='image/svg+xml')throw Error()
  // The site's image policy allows data: previews but blocks blob: URLs.
  const img=new Image()
  img.src=await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=reader.onabort=()=>reject(Error())
   reader.readAsDataURL(file)
  })
  await img.decode()
  const w=img.naturalWidth,h=img.naturalHeight,size=Math.min(w,h)
  if(!size)throw Error()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=144
  const context=canvas.getContext('2d')
  context.fillStyle='#153c37'
  context.fillRect(0,0,144,144)
  context.drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,144,144)
  for(const quality of [.86,.7,.5]){
   const jpg=canvas.toDataURL('image/jpeg',quality)
   if(jpg.startsWith('data:image/jpeg;base64,')&&jpg.length<=32768)return jpg
  }
  throw Error()
 }
})()
