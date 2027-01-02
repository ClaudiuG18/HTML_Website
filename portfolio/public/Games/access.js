'use strict'
const get=id=>document.getElementById(id)
const language=get('language'),field=get('code'),submit=get('gate').querySelector('button')
const translations={
 ro:['Acces pe bază de invitație · 18+','Codul personal de invitație','Activează accesul','Jocuri gratuite, fără bani reali. Codul se folosește o singură dată în acest browser. Codul camerei se introduce după activare.','Confidențialitate','Cod invalid, expirat sau deja utilizat.','Prea multe încercări. Așteaptă un minut.','Conectarea a eșuat. Verifică rețeaua și acceptarea cookie-ului de acces.'],
 de:['Nur auf Einladung · Ab 18','Persönlicher Einladungscode','Zugang aktivieren','Kostenlos und ohne Echtgeld. Der Code gilt einmalig für diesen Browser. Den Raumcode gibst du danach ein.','Datenschutz','Code ungültig, abgelaufen oder bereits verwendet.','Zu viele Versuche. Bitte eine Minute warten.','Verbindung fehlgeschlagen. Prüfe das Netzwerk und ob das Zugangscookie erlaubt ist.'],
 en:['By invitation only · 18+','Personal invitation code','Activate access','Free games with no real money. Use the code once in this browser. Enter the room code after activation.','Privacy','Invalid, expired or already used code.','Too many attempts. Wait a minute.','Connection failed. Check your network and allow the access cookie.']
}
const url=new URL(location.href)
const fragment=new URLSearchParams(url.hash.slice(1))
if(fragment.has('invite')){
 field.value=fragment.get('invite')
 fragment.delete('invite')
 url.hash=fragment.toString()
 history.replaceState(null,'',url)
}
const preferred=url.searchParams.get('lang')||navigator.language.slice(0,2)
language.value=Object.hasOwn(translations,preferred)?preferred:'de'
function render(){
 const lang=language.value
 document.documentElement.lang=lang
 const [intro,caption,button,hint,privacy]=translations[lang]
 get('intro').textContent=intro
 get('caption').textContent=caption
 submit.textContent=button
 get('hint').textContent=hint
 get('privacy').textContent=privacy
 get('privacy').href='/Games/Privacy?lang='+lang
 get('error').textContent=''
}
language.onchange=()=>{
 url.searchParams.set('lang',language.value)
 history.replaceState(null,'',url)
 render()
}
render()
async function connected(){
 const r=await fetch('/Games/status',{cache:'no-store'})
 return r.status===204
}
connected().then(ok=>{if(ok)location.replace(url.href)}).catch(()=>{})
get('gate').onsubmit=async e=>{
 e.preventDefault()
 if(submit.disabled)return
 submit.disabled=true
 let error=7
 try{
  const r=await fetch('/Games/redeem',{method:'POST',headers:{'X-Onyx':'access','Content-Type':'application/json'},body:JSON.stringify({code:field.value.trim()})})
  if((r.ok||r.status===409)&&await connected())return location.reload()
  if(r.status===403)error=5
  if(r.status===429)error=6
 }catch{}
 get('error').textContent=translations[language.value][error]
 submit.disabled=false
}
submit.disabled=false
