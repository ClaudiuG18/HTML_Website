// The only persistent key read before opt-in records a prior save request.
// Without it, optional preferences and statistics stay in page memory.
const onyxPrivacy=(()=>{
 const key='onyxSaveV1',ageKey='onyxAdult'
 const savedKeys=['onyxPlayer','onyxChips','onyxJack','onyxJackPrefs','onyxPoker','onyxGame','onyx1','onyxSound','gamesLanguage','onyxCruce']
 const tabKeys=['cruceRoom','cruceName','bjRoom','holdemRoom',ageKey]
 let saving=false,adult=false
 try{saving=localStorage[key]==='yes'}catch{}
 try{adult=sessionStorage.getItem(ageKey)==='yes'}catch{}
 const memory=Object.create(null)
 memory.removeItem=k=>{delete memory[k]}
 function erase(){
  for(const name of savedKeys.concat(key))localStorage.removeItem(name)
  for(const name of tabKeys.concat(savedKeys))sessionStorage.removeItem(name)
 }
 function mount(start){
  const legal=document.querySelector('#onyxLegal')
  if(!legal)return
  const privacy=L('Confidențialitate','Datenschutz','Privacy')
  const manage=L('Date și setări','Daten und Einstellungen','Data and settings')
  const report=L('Raportează abuz','Missbrauch melden','Report abuse')
  const clear=L('Șterge datele ONYX','ONYX-Daten löschen','Delete ONYX data')
  const warning=L('18+ · Divertisment gratuit. Fără bani reali, depuneri sau premii cu valoare.','Ab 18 · Kostenlose Unterhaltung. Kein Echtgeld, keine Einzahlungen oder geldwerten Gewinne.','18+ · Free entertainment. No real money, deposits or prizes of value.')
  const infoLink='<a href="/Games/Privacy?lang='+locale+'" target="_blank" rel="noopener">'+privacy+'</a>'
  const legalLink='<a href="/impressum" target="_blank" rel="noopener">Impressum</a>'
  const email=document.documentElement.dataset.email
  const reportLink=email?'mailto:'+encodeURIComponent(email).replace('%40','@')+'?subject=ONYX%20Report':'/impressum'
  legal.innerHTML='<small>'+warning+'</small>'+legalLink+infoLink+'<button type="button">'+manage+'</button><a id="onyxReport">'+report+'</a>'
  document.querySelector('#onyxReport').href=reportLink
  if(location.hash?.startsWith('#invite=')){
   history.replaceState(null,'',location.pathname+location.search)
   alert(L('Ai deja acces. Invitația nu a fost folosită.','Du hast bereits Zugang. Die Einladung wurde nicht verwendet.','You already have access. The invitation was not used.'))
  }
  if(document.documentElement.dataset.guest==='yes'){
   const leave=document.createElement('button')
   leave.type='button'
   leave.textContent=L('Încheie accesul','Zugang beenden','End access')
   leave.onclick=async()=>{
    if(!confirm(L('Închei accesul la toate jocurile? Vei avea nevoie de o invitație nouă.','Zugang zu allen Spielen beenden? Du brauchst danach eine neue Einladung.','End access to all games? You will need a new invitation.')))return
    try{
     const r=await fetch('/Games/signout',{method:'POST',headers:{'X-Onyx':'access','Content-Type':'application/json'},body:'{}'})
     if(r.ok){location.replace('/Games?lang='+locale);return}
    }catch{}
    alert(L('Deconectarea a eșuat.','Abmeldung fehlgeschlagen.','Sign out failed.'))
   }
   legal.append(leave)
   const checkAccess=async()=>{
    if(document.hidden)return
    try{
     if((await fetch('/Games/status',{cache:'no-store'})).status===403)location.reload()
    }catch{}
   }
   setInterval(checkAccess,60000)
   document.addEventListener('visibilitychange',checkAccess)
   window.addEventListener('pageshow',e=>{if(e.persisted)checkAccess()})
  }
  function settings(enter){
   const d=document.createElement('dialog')
   d.className='onyxConsent'
   const option=L('Salvare opțională pe acest dispozitiv','Optional auf diesem Gerät speichern','Optional saving on this device')
   const note=L('Cu acordul tău, ONYX păstrează în browser profilul, fotografia, fisele, progresul și preferințele până la ștergere. Poți retrage acordul aici. Fără salvare, datele opționale se pierd la reîncărcare.','Mit deiner Einwilligung bleiben Profil, Foto, Chips, Spielstände und Einstellungen bis zum Löschen im Browser. Hier kannst du widerrufen. Ohne Speicherung gehen optionale Daten beim Neuladen verloren.','With your consent, your profile, photo, chips, progress and settings stay in this browser until deleted. Withdraw here at any time. Without saving, optional data is lost on reload.')
   const confirmAge=L('Confirm că am cel puțin 18 ani','Ich bin mindestens 18 Jahre alt','I am at least 18 years old')
   d.innerHTML='<h2>ONYX · 18+</h2><p>'+warning+'</p><p>'+infoLink+' · '+legalLink+'</p>'+
    (enter?'<label><input id="adultCheck" type="checkbox"> '+confirmAge+'</label>':'')+
    '<p><b>'+option+'</b></p><p>'+note+'</p>'+
    '<button id="temporary">'+L('Continuă fără salvare','Ohne Speichern fortfahren','Continue without saving')+'</button>'+
    '<button id="persist">'+L('Accept salvarea','Speichern erlauben','Allow saving')+'</button>'+
    '<p role="status"></p><button id="eraseOnyx">'+clear+'</button>'+
    (enter?'<a href="/">← '+L('Ieși','Verlassen','Leave')+'</a>':'<button id="dismiss">'+L('Închide','Schließen','Close')+'</button>')
   document.body.append(d)
   d.onclose=()=>d.remove()
   d.oncancel=e=>{if(enter)e.preventDefault()}
   const status=d.querySelector('[role=status]')
   const error=L('Verifică permisiunile browserului pentru stocare.','Bitte Browser-Speicher prüfen.','Check your browser storage permissions.')
   function apply(allow){
    if(enter&&!d.querySelector('#adultCheck').checked){status.textContent=confirmAge;return}
    try{
     if(allow)localStorage[key]='yes'
     else if(saving){
      if(!confirm(L('Retragerea acordului șterge salvările permanente ONYX și poate pierde accesul la mesele active. Continui?','Beim Widerruf werden dauerhafte ONYX-Daten gelöscht. Aktive Plätze können verloren gehen. Fortfahren?','Withdrawing deletes permanent ONYX saves and may lose active seats. Continue?')))return
      for(const name of savedKeys.concat(key))localStorage.removeItem(name)
     }
    }catch{if(allow){status.textContent=error;return}}
    try{sessionStorage.setItem(ageKey,'yes')}catch{}
    d.close()
    if(allow!==saving)return location.reload()
    if(enter)start()
   }
   d.querySelector('#temporary').onclick=()=>apply(false)
   d.querySelector('#persist').onclick=()=>apply(true)
   if(saving){
    d.querySelector('#persist').textContent=L('Continuă cu salvare','Mit Speicherung fortfahren','Keep saving')
    d.querySelector('#temporary').textContent=L('Retrage acordul','Einwilligung widerrufen','Withdraw consent')
   }
   if(!enter)d.querySelector('#dismiss').onclick=()=>d.close()
   d.querySelector('#eraseOnyx').onclick=()=>{
    if(!confirm(L('Ștergi profilul, fisele, setările și progresul local? Vei pierde accesul la camerele active. Mesajele deja trimise rămân până la ștergerea camerei.','Profil, Chips, Einstellungen und Spielstände lokal löschen? Aktive Plätze gehen verloren. Gesendete Nachrichten bleiben bis zur Löschung des Raums.','Delete your local profile, chips, settings and progress? Active seats will be lost. Sent messages remain until the room is deleted.')))return
    try{erase();location.replace('/Games?lang='+locale)}catch{status.textContent=error}
   }
   d.showModal()
  }
  legal.querySelector('button').onclick=()=>settings(false)
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)location.reload()})
  if(adult)start()
  else settings(true)
 }
 return {mount,saving,memory}
})()
const gameStorage=onyxPrivacy.saving?localStorage:onyxPrivacy.memory
