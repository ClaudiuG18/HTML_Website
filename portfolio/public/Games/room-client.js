const rooms=(()=>{
 const cards=route==='bj'||route==='holdem'
 const key=cards?route+'Room':'cruceRoom'
 const cost=200
 const modeName=route==='bj'?'Blackjack':route==='holdem'?'Texas Hold’em':'CRUCE · 2 × 2'
 const pauseSolo=()=>cards?onlineCards.pause():cruce.pause()
 const bar=()=>$('#roomBar'),lobby=()=>$('#roomLobby')
 const roomWord=L('Cameră','Raum','Room')
 const quit=L('Ieși','Verlassen','Leave')
 const errors={
  missing:L('Camera nu există sau a expirat.','Raum nicht gefunden oder abgelaufen.','Room not found or expired.'),
  full:L('Toate locurile sunt ocupate.','Der Raum ist voll.','The room is full.'),
  started:L('Partida a început deja.','Das Spiel läuft bereits.','The game has already started.'),
  session:L('Locul tău nu mai este rezervat.','Dein Platz ist nicht mehr reserviert.','Your seat is no longer reserved.'),
  name:L('Folosește 1–14 litere sau cifre.','Bitte 1–14 Buchstaben oder Zahlen eingeben.','Use 1–14 letters or numbers.'),
  duplicate:L('Numele este deja folosit.','Name bereits vergeben.','Name already taken.'),
  friends:L('Așteaptă cel puțin un prieten.','Warte auf einen Mitspieler.','Wait for a friend to join.'),
  creationLimit:L('Ai atins limita de creare. Încearcă peste un minut.','Erstellungslimit erreicht. Versuche es in einer Minute erneut.','Creation limit reached. Try again in a minute.'),
  busy:L('Toate cele 10 camere sunt ocupate. Încearcă mai târziu sau joacă împotriva calculatorului.','Alle 10 Räume sind belegt. Versuche es später erneut oder spiele gegen den Computer.','All 10 rooms are in use. Try again later or play against the computer.'),
  network:L('Conexiune întreruptă. Reîncearcă.','Verbindung unterbrochen. Versuche es erneut.','Connection lost. Please retry.')
 }
 let session,view,timer,busy=false,controller
 const btn=(id,label,style='')=>'<button type="button" class="'+style+'" id="'+id+'">'+label+'</button>'
 const storage=(key,v)=>{try{if(v===undefined)return sessionStorage.getItem(key);if(!v)sessionStorage.removeItem(key);else sessionStorage.setItem(key,v)}catch{}}
 const photos=new Map()
 const photoLabel=L('Avatar','Profilbild','Avatar')
 const pauseLabel=L('Pauză','Pause','Pause')
 const photoError=L('Nu pot deschide poza. Încearcă un JPG sau PNG de maximum 25 MB.','Foto nicht lesbar. Bitte JPG oder PNG bis 25 MB wählen.','Cannot read the photo. Try a JPG or PNG up to 25 MB.')
 let draft=null,ticker,deadline=0
 function portrait(v,i){
  const seat=v.seats[i],src=seat?.online&&photos.get(seat.photo)
  return src?'<img class="portrait" alt="" src="'+src+'">':'<i class="portrait" aria-hidden="true">'+(seat?.online?seat.name[0].toUpperCase():'♠')+'</i>'
 }
 function editPhoto(){
  const modal=document.createElement('dialog')
  modal.className='photoPicker'
  modal.innerHTML='<h2>'+photoLabel+'</h2><div class="photoSample"></div><p>'+
   L('Doar miniatura va fi trimisă și văzută de jucătorii din cameră.','Nur das Miniaturbild wird gesendet und den Spielern im Raum angezeigt.','Only the thumbnail is sent and shown to players in the room.')+
   '</p><input hidden type="file" accept="image/*">'+btn('pickPhoto',L('Alege o fotografie','Foto auswählen','Choose a photo'))+
   btn('removePhoto',L('Elimină avatarul','Bild entfernen','Remove photo'))+'<div role="status"></div>'+
   btn('applyPhoto',L('Salvează','Speichern','Save'),'primary')+btn('cancelPhoto',L('Anulează','Abbrechen','Cancel'))
  document.body.append(modal)
  let current=session?photos.get(view?.seats[view.me]?.photo)||null:draft
  const picker=modal.querySelector('input'),status=modal.querySelector('[role=status]')
  const preview=()=>{
   modal.querySelector('.photoSample').innerHTML=current?'<img class="portrait" alt="" src="'+current+'">':'<i class="portrait">♠</i>'
   $('#removePhoto').hidden=!current
  }
  $('#pickPhoto').onclick=()=>picker.click()
  picker.onchange=async()=>{
   if(!picker.files.length)return
   const save=$('#applyPhoto'),pick=$('#pickPhoto'),remove=$('#removePhoto')
   save.disabled=pick.disabled=remove.disabled=true
   status.textContent='…'
   try{current=await wallet.thumbnail(picker.files[0]);if(modal.open)preview();status.textContent=''}
   catch{status.textContent=photoError}
   finally{save.disabled=pick.disabled=remove.disabled=false;picker.value=''}
  }
  $('#removePhoto').onclick=()=>{current=null;status.textContent='';preview()}
  $('#applyPhoto').onclick=()=>{
   if(session)send('avatar',{avatar:current})
   else{
    draft=current
    $('#draftPhoto').innerHTML=draft?'<img class="portrait" alt="" src="'+draft+'">':''
   }
   modal.close()
  }
  $('#cancelPhoto').onclick=()=>modal.close()
  modal.onclose=()=>modal.remove()
  preview();modal.showModal()
 }
 function updateClock(){
  const el=$('#remaining')
  if(!el)return
  const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  el.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
 }
 function breakControls(v){
  if(v.game.phase==='over')return ''
  if(!v.pause)return btn('pauseMatch',v.used?L('Pauză folosită','Pause genutzt','Break used'):pauseLabel+' · 5 min')
  return '<div class="breakBanner"><b>'+pauseLabel+' · '+v.pause.name+'</b><time id="remaining"></time>'+
   (v.pause.by===v.me?btn('resumeMatch',L('Reia jocul','Fortsetzen','Resume'),'primary'):'')+'</div>'
 }
 function bindBreak(v){
  if(v.pause){
   deadline=Date.now()+v.pause.remaining
   updateClock()
   ticker=setInterval(updateClock,250)
   if(v.pause.by===v.me)$('#resumeMatch').onclick=()=>send('resume')
  }else if(v.game.phase!=='over'){
   $('#pauseMatch').disabled=v.used
   $('#pauseMatch').onclick=()=>{
    const ask=document.createElement('dialog')
    ask.id='breakPrompt'
    ask.innerHTML='<h2>'+pauseLabel+' · 5 min</h2><p>'+L('Vrei să oprești jocul pentru toți timp de 5 minute? Ai o singură pauză pe partidă.','Möchtest du das Spiel für alle 5 Minuten pausieren? Du hast eine Pause pro Partie.','Pause the game for everyone for 5 minutes? You have one break per match.')+'</p>'+
     btn('approveBreak',L('Da, iau pauză','Ja, Pause starten','Yes, start break'),'primary')+
     btn('cancelBreak',L('Anulează','Abbrechen','Cancel'))
    document.body.append(ask)
    ask.onclose=()=>ask.remove()
    $('#cancelBreak').onclick=()=>ask.close()
    $('#approveBreak').onclick=()=>{ask.close();send('pause')}
    ask.showModal()
    $('#cancelBreak').focus()
   }
  }
 }
 function roomURL(code){
  const u=new URL(location.href)
  // A URL fragment is not included in HTTP access logs or Referer.
  u.searchParams.delete('room')
  u.hash=code?'room='+encodeURIComponent(code):''
  return u
 }
 function solo(){
  if(ticker)clearInterval(ticker)
  clearTimeout(timer);controller?.abort()
  storage(key,'')
  history.replaceState(null,'',roomURL(''))
  location.reload()
 }
 function notice(message){
  const el=$('#roomNote')
  if(el)el.textContent=message
 }
 // Keep the composer outside the table so a sync cannot erase a draft.
 let panel,after=0,unread=0,muted=false
 const chatLabel=L('Chat','Chat','Chat')
 const chatButton=()=>btn('toggleChat',chatLabel+(unread?' ('+unread+')':''))
 function resetChat(){
  panel?.remove()
  panel=null;after=unread=0;muted=false
 }
 function receive(messages){
  if(!messages?.length)return
  const log=panel?.querySelector('[role=log]')
  const follow=log&&log.scrollHeight-log.scrollTop-log.clientHeight<30
  for(const m of messages){
   if(m.id<=after)continue
   after=m.id
   if(!log||muted)continue
   const row=document.createElement('div'),author=document.createElement('b')
   author.textContent=m.name
   const mine=m.name===view?.seats[view.me]?.name
   if(mine)row.className='own'
   row.append(author,document.createTextNode(m.text))
   log.append(row)
   if(log.childElementCount>50)log.firstElementChild.remove()
   if(panel.hidden&&!mine)unread++
  }
  if(log&&follow)log.scrollTop=log.scrollHeight
  const button=$('#toggleChat')
  if(button)button.textContent=chatLabel+(unread?' ('+unread+')':'')
 }
 function bindChat(){
  if(!panel){
   const box=panel=document.createElement('aside')
   box.id='roomChat';box.hidden=true
   box.setAttribute('aria-label',chatLabel)
   box.innerHTML='<div class="chatTop"><strong>'+L('Chatul camerei','Raumchat','Room chat')+'</strong>'+
    btn('closeChat',L('Închide','Schließen','Close'))+'</div>'+
    btn('muteChat',L('Oprește mesajele','Nachrichten stummschalten','Mute messages'))+
    '<div role="log" aria-live="polite"></div><div role="status"></div>'+
    '<form><input maxlength="240" required autocomplete="off" aria-label="'+L('Mesaj','Nachricht','Message')+
    '" placeholder="'+L('Mesaj pentru toți…','Nachricht an alle…','Message everyone…')+'">'+
    '<button class="primary">'+L('Trimite','Senden','Send')+'</button></form>'
   document.body.append(box)
   const input=box.querySelector('input'),status=box.querySelector('[role=status]'),form=box.querySelector('form')
   const close=()=>{box.hidden=true;$('#toggleChat')?.focus()}
   $('#closeChat').onclick=close
   const mute=$('#muteChat')
   mute.onclick=()=>{
    muted=!muted
    mute.textContent=muted?L('Reia mesajele','Nachrichten aktivieren','Unmute messages'):L('Oprește mesajele','Nachrichten stummschalten','Mute messages')
    mute.setAttribute('aria-pressed',String(muted))
    box.querySelector('[role=log]').replaceChildren()
    input.disabled=muted
    if(muted)close()
   }
   box.onkeydown=e=>{if(e.key==='Escape')close()}
   form.onsubmit=async e=>{
    e.preventDefault()
    const text=input.value.trim(),button=form.querySelector('button')
    if(muted||!text||button.disabled||!session)return
    button.disabled=true;status.textContent=''
    const request=new AbortController(),timeout=setTimeout(()=>request.abort(),8000)
    try{
     const response=await fetch('/Games/Cruce/room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({kind:route,...session,op:'chat',after,text}),signal:request.signal})
     const result=await response.json()
     if(panel!==box)return
     if(!response.ok){
      status.textContent=result.error==='slow'?L('Așteaptă o secundă.','Warte eine Sekunde.','Wait a second.'):errors[result.error]||errors.network
      return
     }
     if(input.value.trim()===text)input.value=''
     receive(result.messages)
     const log=box.querySelector('[role=log]')
     log.scrollTop=log.scrollHeight
    }catch{status.textContent=errors.network}
    finally{clearTimeout(timeout);button.disabled=false}
   }
  }
  $('#toggleChat').onclick=()=>{
   panel.hidden=!panel.hidden
   if(panel.hidden)return
   unread=0;$('#toggleChat').textContent=chatLabel
   const log=panel.querySelector('[role=log]')
   log.scrollTop=log.scrollHeight
   if(muted)$('#muteChat').focus()
   else panel.querySelector('input').focus()
  }
 }
 function setup(code=''){
  resetChat()
  if(ticker)clearInterval(ticker)
  draft=null
  pauseSolo()
  document.body.classList.add('inLobby')
  lobby().hidden=false
  bar().hidden=true
  lobby().innerHTML='<div class="roomPanel"><small>'+modeName+'</small><h2>Multiplayer</h2><p>'+
   L('Invită până la 3 prieteni. Locurile libere sunt completate de NPC la start.','Lade bis zu 3 Freunde ein. Freie Plätze übernehmen beim Start Bots.','Invite up to 3 friends. Bots fill empty seats at the start.')+
   '</p><p>'+L('Folosește un pseudonim. Ceilalți văd numele, poza opțională și mesajele. Nu trimite date private.','Wähle einen Spitznamen. Name, optionales Bild und Nachrichten sind im Raum sichtbar. Keine privaten Daten senden.','Use a nickname. Other players see your name, optional photo and messages. Keep personal details private.')+
   ' <a href="/Games/Privacy?lang='+locale+'" target="_blank" rel="noopener">'+L('Detalii','Details','Details')+'</a></p>'+(cards?'<p>'+onlineCards.rules()+'</p>':'')+btn('editPhoto','<span id="draftPhoto"></span>'+photoLabel)+'<label>'+L('Numele tău','Dein Name','Your name')+'<input id="nick" autocomplete="nickname" maxlength="14"></label><label>'+
   L('Codul camerei','Raumcode','Room code')+'<input id="roomCode" maxlength="8" autocapitalize="characters" placeholder="XXXXXXXX"></label>'+
   btn('joinRoom',L('Intră în cameră','Raum beitreten','Join room'),code?'primary':'')+
   btn('createRoom',L('Creează cameră','Raum erstellen','Create room'),code?'':'primary')+
   '<p role="status" id="roomNote"></p>'+btn('backSolo',L('Joc solo','Einzelspieler','Solo game'))+'</div>'
  $('#editPhoto').onclick=editPhoto
  const savedPhoto=wallet.profile().avatar
  if(savedPhoto){
   const use=document.createElement('button')
   use.textContent=L('Folosește poza din profil','Profilbild verwenden','Use profile photo')
   use.onclick=()=>{
    draft=savedPhoto
    const img=new Image();img.className='portrait';img.src=draft
    $('#draftPhoto').replaceChildren(img)
    use.remove()
   }
   $('#editPhoto').after(use)
  }
  $('#nick').value=wallet.profile().name||''
  $('#roomCode').value=code
  $('#backSolo').onclick=solo
  for(const op of ['join','create'])$('#'+op+'Room').onclick=()=>{
   unlock()
   const name=$('#nick').value.trim(),code=$('#roomCode').value.trim().toUpperCase()
   if(!name)return notice(errors.name)
   if(op==='join'&&!/^[A-Z2-9]{8}$/.test(code))return notice(errors.missing)
   if(cards&&wallet.balance()<cost)return notice(L('Ai nevoie de 200 de fise. Verifică portofelul în Jocuri.','Du brauchst 200 Chips. Prüfe dein Guthaben unter Spiele.','You need 200 chips. Check your wallet in Games.'))
   if(cards&&wallet.ticket(route))return location.reload()
   send(op,{name,code,avatar:draft})
  }
 }
 const team=(v,i)=>[i,(i+2)%4].map(k=>'<div class="roomSeat">'+portrait(v,k)+'<strong>'+seatName(v,k)+'</strong><span>'+
 (k===v.me?L('Tu','Du','You'):k===v.host?L('Gazdă','Host','Host'):v.seats[k]?L('Conectat','Online','Online'):'NPC')+'</span>'+
 (!cards&&v.me===v.host&&k%2!==v.me%2?'<button data-switch="'+k+'">'+L('Schimbă','Tauschen','Swap')+'</button>':'')+'</div>').join('')
 const seatName=(v,i)=>v.seats[i]?.online?v.seats[i].name:'NPC '+(i+1)
 function show(v){
  if(ticker)clearInterval(ticker)
  if(v.pause||v.used||v.game?.phase==='over')document.querySelector('#breakPrompt')?.close?.()
  for(const s of v.seats)if(s?.image)photos.set(s.photo,s.image)
  for(const key of photos.keys())if(!v.seats.some(s=>s?.photo===key))photos.delete(key)
  const host=v.me===v.host,count=v.seats.filter(Boolean).length
  if(v.game){
   lobby().hidden=true;lobby().innerHTML=''
   bar().hidden=false
   document.body.classList.remove('inLobby')
   bar().innerHTML='<b>'+roomWord+' · '+v.code+'</b><span role="status" id="roomNote"></span>'+btn('editPhoto',photoLabel)+chatButton()+breakControls(v)+btn('exitRoom',quit)
   bindBreak(v)
   if(cards)onlineCards.render(v,i=>seatName(v,i),i=>portrait(v,i))
   else cruce.remote(v.game,[0,1,2,3].map(k=>seatName(v,(v.me+k)%4)),host,[0,1,2,3].map(k=>portrait(v,(v.me+k)%4)),!!v.pause)
  }else{
   pauseSolo();bar().hidden=true;lobby().hidden=false
   document.body.classList.add('inLobby')
   lobby().innerHTML='<div class="roomPanel"><small>'+roomWord+' · '+count+'/4</small>'+
    btn('copyCode','<strong>'+v.code+'</strong> · '+L('Copiază codul','Code kopieren','Copy code'),'primary')+
    chatButton()+btn('editPhoto',photoLabel)+btn('shareRoom',L('Copiază linkul de invitație','Einladungslink kopieren','Copy invite link'))+
    '<input id="invite" readonly hidden><h3>'+(cards?modeName:L('Echipa ta','Dein Team','Your team'))+'</h3>'+team(v,v.me)+
    (cards?'':'<h3>'+L('Adversari','Gegner','Opponents')+'</h3>')+team(v,(v.me+1)%4)+
    (cards?'<p>'+onlineCards.rules()+'</p>':'')+
    '<p role="status" id="roomNote"></p>'+
    (host?btn('beginRoom',L('Începe partida','Spiel starten','Start game')+(count<4?' · '+(4-count)+' NPC':''),'primary'):'<p>'+L('Așteptăm gazda…','Warten auf den Host…','Waiting for host…')+'</p>')+
    (host&&count<2?'<p>'+errors.friends+'</p>':'')+btn('exitRoom',quit)+'</div>'
   const copy=async(value,message)=>{
    const input=$('#invite')
    input.hidden=true
    try{
     await navigator.clipboard.writeText(value)
     notice(message)
    }catch{
     input.value=value
     input.hidden=false
     input.focus()
     input.select()
     input.setSelectionRange(0,value.length)
     notice(L('Copiază manual textul selectat.','Markierten Text manuell kopieren.','Copy the selected text manually.'))
    }
   }
   $('#copyCode').onclick=()=>copy(v.code,L('Cod copiat','Code kopiert','Code copied'))
   $('#shareRoom').onclick=()=>{const invite=roomURL(v.code);invite.searchParams.delete('lang');invite.searchParams.delete('from');return copy(invite.href,L('Link copiat','Link kopiert','Link copied'))}
   if(host){
    $('#beginRoom').disabled=count<2
    $('#beginRoom').onclick=()=>{unlock();send('start')}
    lobby().querySelectorAll('[data-switch]').forEach(el=>el.onclick=()=>send('switch',{n:+el.dataset.switch}))
   }
  }
  $('#editPhoto').onclick=editPhoto
  bindChat()
  $('#exitRoom').onclick=()=>{if(!v.game||confirm(L('Părăsești partida? Un NPC îți va lua locul.','Spiel verlassen? Ein Bot übernimmt deinen Platz.','Leave the game? A bot will take your seat.')))send('leave')}
 }
 async function send(op,data={}){
  if(busy&&op==='sync')return
  if(busy&&busy!=='sync')return
  controller?.abort()
  clearTimeout(timer)
  const request=controller=new AbortController()
  busy=op
  const limit=setTimeout(()=>request.abort(),8000)
  try{
   const response=await fetch('/Games/Cruce/room',{method:'POST',headers:{'Content-Type':'application/json','X-Onyx-Adult':onyxPrivacy.adultConfirmed()?'yes':'no'},body:JSON.stringify({kind:route,op,...session,after,rev:view?.rev,known:[...photos.keys()],...data}),signal:request.signal})
   const result=await response.json()
   if(controller!==request)return
   if(!response.ok){
    if(result.error==='age'){location.reload();return}
    if(['session','missing'].includes(result.error)&&session){
     if(cards)wallet.release(route,session.token)
     session=null;view=null;storage(key,'');setup()
    }
    if(['turn','stale','host','paused','unavailable'].includes(result.error)){view=null;return}
    notice(result.error==='avatar'?photoError:errors[result.error]||errors.network);return
   }
   if(result.left){if(cards)wallet.release(route,session.token,result.refund);session=null;solo();return}
   if(result.token){
    wallet.update({name:data.name})
    const seat={code:result.code,token:result.token}
    if(cards){
     try{wallet.reserve(route,seat,cost)}
     catch{
      await fetch('/Games/Cruce/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:route,op:'leave',...seat})})
      return location.reload()
     }
    }
    session=seat
    storage(key,JSON.stringify(session))
    history.replaceState(null,'',roomURL(session.code))
   }
   if(result.same&&result.remaining)deadline=Date.now()+result.remaining
   if(cards&&result.game)wallet.track(route,session.token,result.game.seats[result.me].stack)
   if(!result.same){show(result);view=result;draft=null}
   else if($('#roomNote')?.textContent===errors.network)notice('')
   receive(result.messages)
  }catch{
   if(controller===request){
    view=null
    if(op==='leave'&&!cards){session=null;solo();return}
    notice(errors.network)
   }
  }finally{
   clearTimeout(limit)
   if(controller===request){busy=false;if(session)timer=setTimeout(()=>send('sync'),800)}
  }
 }
 function mount(){
  const u=new URL(location.href)
  const code=(new URLSearchParams(u.hash.slice(1)).get('room')||u.searchParams.get('room')||'').toUpperCase()
  try{session=JSON.parse(storage(key)||'null')}catch{}
  if(cards){
   const t=wallet.ticket(route)
   session=t?{code:t.code,token:t.token}:null
  }else if(code&&code!==session?.code)session=null
  if(session){
   pauseSolo();document.body.classList.add('inLobby')
   lobby().hidden=false;lobby().innerHTML='<div class="roomPanel"><p id="roomNote">'+L('Reconectare…','Verbindung wird hergestellt…','Reconnecting…')+'</p>'+btn('backSolo',quit)+'</div>'
   $('#backSolo').onclick=cards?()=>send('leave'):solo;send('sync')
  }else if(code)setup(code)
  else{
   bar().hidden=false
   bar().innerHTML=btn('multiplayer','Multiplayer · 2–4')
   $('#multiplayer').onclick=()=>setup()
   if(cards)onlineCards.solo()
  }
 }
 return {mount,play:n=>send('play',{n})}
})()
