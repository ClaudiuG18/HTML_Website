const rooms=(()=>{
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
  busy:L('Încearcă din nou mai târziu.','Bitte später erneut versuchen.','Please try again later.'),
  network:L('Conexiune întreruptă. Reîncearcă.','Verbindung unterbrochen. Versuche es erneut.','Connection lost. Please retry.')
 }
 let session,view,timer,busy=false,controller
 const btn=(id,label,style='')=>'<button type="button" class="'+style+'" id="'+id+'">'+label+'</button>'
 const storage=(key,v)=>{try{if(v===undefined)return sessionStorage.getItem(key);if(!v)sessionStorage.removeItem(key);else sessionStorage.setItem(key,v)}catch{}}
 function roomURL(code){
  const u=new URL(location.href)
  u.searchParams.delete('lang');u.searchParams.delete('from')
  if(code)u.searchParams.set('room',code);else u.searchParams.delete('room')
  return u
 }
 function solo(){
  clearTimeout(timer);controller?.abort()
  storage('cruceRoom','')
  location.replace(roomURL(''))
 }
 function notice(message){
  const el=$('#roomNote')
  if(el)el.textContent=message
 }
 function setup(code=''){
  cruce.pause()
  document.body.classList.add('inLobby')
  lobby().hidden=false
  bar().hidden=true
  lobby().innerHTML='<div class="roomPanel"><small>CRUCE · 2 × 2</small><h2>Multiplayer</h2><p>'+
   L('Invită până la 3 prieteni. Locurile libere sunt completate de NPC la start.','Lade bis zu 3 Freunde ein. Freie Plätze übernehmen beim Start Bots.','Invite up to 3 friends. Bots fill empty seats at the start.')+
   '</p><label>'+L('Numele tău','Dein Name','Your name')+'<input id="nick" autocomplete="nickname" maxlength="14"></label><label>'+
   L('Codul camerei','Raumcode','Room code')+'<input id="roomCode" maxlength="8" autocapitalize="characters" placeholder="XXXXXXXX"></label>'+
   btn('joinRoom',L('Intră în cameră','Raum beitreten','Join room'),code?'primary':'')+
   btn('createRoom',L('Creează cameră','Raum erstellen','Create room'),code?'':'primary')+
   '<p role="status" id="roomNote"></p>'+btn('backSolo',L('Joc solo','Einzelspieler','Solo game'))+'</div>'
  $('#nick').value=storage('cruceName')||''
  $('#roomCode').value=code
  $('#backSolo').onclick=solo
  for(const op of ['join','create'])$('#'+op+'Room').onclick=()=>{
   unlock()
   const name=$('#nick').value.trim(),code=$('#roomCode').value.trim().toUpperCase()
   if(!name)return notice(errors.name)
   if(op==='join'&&!/^[A-Z2-9]{8}$/.test(code))return notice(errors.missing)
   storage('cruceName',name);send(op,{name,code})
  }
 }
 const team=(v,i)=>[i,(i+2)%4].map(k=>'<div class="roomSeat"><strong>'+seatName(v,k)+'</strong><span>'+
 (k===v.me?L('Tu','Du','You'):k===v.host?L('Gazdă','Host','Host'):v.seats[k]?L('Conectat','Online','Online'):'NPC')+'</span>'+
 (v.me===v.host&&k%2!==v.me%2?'<button data-switch="'+k+'">'+L('Schimbă','Tauschen','Swap')+'</button>':'')+'</div>').join('')
 const seatName=(v,i)=>v.seats[i]?.online?v.seats[i].name:'NPC '+(i+1)
 function show(v){
  const host=v.me===v.host,count=v.seats.filter(Boolean).length
  if(v.game){
   lobby().hidden=true
   bar().hidden=false
   document.body.classList.remove('inLobby')
   bar().innerHTML='<b>'+roomWord+' · '+v.code+'</b><span role="status" id="roomNote"></span>'+btn('exitRoom',quit)
   cruce.remote(v.game,[0,1,2,3].map(k=>seatName(v,(v.me+k)%4)),host)
  }else{
   cruce.pause();bar().hidden=true;lobby().hidden=false
   document.body.classList.add('inLobby')
   lobby().innerHTML='<div class="roomPanel"><small>'+roomWord+' · '+count+'/4</small><h2>'+v.code+'</h2>'+
    btn('shareRoom',L('Copiază invitația','Einladungslink kopieren','Copy invite link'))+
    '<input id="invite" readonly hidden><h3>'+L('Echipa ta','Dein Team','Your team')+'</h3>'+team(v,v.me)+
    '<h3>'+L('Adversari','Gegner','Opponents')+'</h3>'+team(v,(v.me+1)%4)+
    '<p role="status" id="roomNote"></p>'+
    (host?btn('beginRoom',L('Începe partida','Spiel starten','Start game')+(count<4?' · '+(4-count)+' NPC':''),'primary'):'<p>'+L('Așteptăm gazda…','Warten auf den Host…','Waiting for host…')+'</p>')+
    (host&&count<2?'<p>'+errors.friends+'</p>':'')+btn('exitRoom',quit)+'</div>'
   $('#shareRoom').onclick=async()=>{
    const link=roomURL(v.code).href
    try{await navigator.clipboard.writeText(link);notice(L('Link copiat','Link kopiert','Link copied'))}
    catch{const input=$('#invite');input.hidden=false;input.value=link;input.select()}
   }
   if(host){
    $('#beginRoom').disabled=count<2
    $('#beginRoom').onclick=()=>{unlock();send('start')}
    lobby().querySelectorAll('[data-switch]').forEach(el=>el.onclick=()=>send('switch',{n:+el.dataset.switch}))
   }
  }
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
   const response=await fetch('/Games/Cruce/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...session,rev:view?.rev,...data}),signal:request.signal})
   const result=await response.json()
   if(controller!==request)return
   if(!response.ok){
    if(['session','missing'].includes(result.error)&&session){session=null;view=null;storage('cruceRoom','');setup()}
    if(['turn','stale','host'].includes(result.error)){view=null;return}
    notice(errors[result.error]||errors.network);return
   }
   if(result.left){session=null;solo();return}
   if(result.token){
    session={code:result.code,token:result.token}
    storage('cruceRoom',JSON.stringify(session))
    history.replaceState(null,'',roomURL(session.code))
   }
   if(!result.same){show(result);view=result}
   else if($('#roomNote')?.textContent===errors.network)notice('')
  }catch{
   if(controller===request){
    view=null
    if(op==='leave'){session=null;solo();return}
    notice(errors.network)
   }
  }finally{
   clearTimeout(limit)
   if(controller===request){busy=false;if(session)timer=setTimeout(()=>send('sync'),800)}
  }
 }
 function mount(){
  const code=(new URL(location.href).searchParams.get('room')||'').toUpperCase()
  try{session=JSON.parse(storage('cruceRoom')||'null')}catch{}
  if(code&&code!==session?.code)session=null
  if(session){
   cruce.pause();document.body.classList.add('inLobby')
   lobby().hidden=false;lobby().innerHTML='<div class="roomPanel"><p id="roomNote">'+L('Reconectare…','Verbindung wird hergestellt…','Reconnecting…')+'</p>'+btn('backSolo',quit)+'</div>'
   $('#backSolo').onclick=solo;send('sync')
  }else if(code)setup(code)
  else{
   bar().hidden=false
   bar().innerHTML=btn('multiplayer','Multiplayer · 2–4')
   $('#multiplayer').onclick=()=>setup()
  }
 }
 return {mount,play:n=>send('play',{n})}
})()
