// Five equally likely symbols per reel. Multipliers include the stake.
const jackPrizes=[5,8,12,20,50]
const jackBets=[1,5,10,25,50,100]
function jackRound(state,random=Math.random){
 const {bank,bet}=state
 if(!jackBets.includes(bet)||bank<bet)throw Error('Invalid stake')
 const reels=Array.from({length:3},()=>Math.floor(random()*jackPrizes.length))
 const triple=reels.every(i=>i===reels[0])
 const pair=reels.filter(i=>i===0).length===2
 const factor=triple?jackPrizes[reels[0]]:pair?2:0
 const win=bet*factor
 return {...state,reels,bank:bank-bet+win,win,rounds:state.rounds+1,
  wins:state.wins+Number(win>0),best:Math.max(state.best,win)}
}
if(typeof module!=='undefined')module.exports={jackRound,jackPrizes}

function openJack(){
 document.body.classList.add('jackMode')
 document.title='One Hand Jack · ONYX'
 const root=$('#jack')
 root.hidden=false
 const art=[
  '<path fill="none" stroke="#25502a" stroke-width="5" d="M25 66Q31 32 61 12Q49 36 70 61"/><path fill="#3c913b" d="M58 14Q23 3 12 32Q45 40 58 14"/><g fill="#ce1438" stroke="#81102d" stroke-width="3"><circle cx="27" cy="68" r="21"/><circle cx="72" cy="62" r="21"/></g><path fill="none" stroke="white" stroke-width="6" d="M16 65Q17 58 24 57M61 60Q62 53 69 52"/>',
  '<path fill="#30814b" d="M69 27Q44 29 38 5Q64 2 69 27"/><path fill="#ffcc24" stroke="#b16709" stroke-width="4" d="M13 68Q8 23 67 21Q88 5 87 30Q95 74 34 80Q7 96 13 68Z"/><path d="M26 50Q34 34 56 33" fill="none" stroke="#fff9ab" stroke-width="7"/>',
  '<g fill="#f3a817" stroke="#924311" stroke-width="4"><circle cx="50" cy="17" r="10"/><circle cx="50" cy="78" r="12"/><path d="M11 76Q10 70 19 63C28 54 16 21 50 21S72 54 81 63Q90 70 89 76Z"/></g><path d="M34 52Q34 32 46 32M20 68H80" fill="none" stroke="#fff5a2" stroke-width="6"/>',
  '<path fill="#22bfd1" stroke="#155481" stroke-width="4" d="M6 38L25 14H75L94 38L50 90Z"/><path fill="#147aa9" d="M7 38H93L50 88Z"/><path fill="#83f6ed" d="M29 38L50 15L71 38L50 87Z"/><path fill="#eaffff" d="M7 38L26 16L29 38M29 38H71L50 48"/>',
  '<path fill="#d71e36" stroke="#801527" stroke-width="4" d="M14 13Q39 23 69 13L88 20Q58 54 56 89H26Q32 61 63 35Q31 46 25 36L21 48H10Z"/><path stroke="#ffafa3" fill="none" stroke-width="5" d="M22 24Q45 30 67 23M37 78L48 59"/>'
 ]
 const labels=L(['Cireșe','Lămâie','Clopot','Diamant','Șapte'],['Kirschen','Zitrone','Glocke','Diamant','Sieben'],['Cherries','Lemon','Bell','Diamond','Seven'])
 const icon=i=>'<svg aria-hidden="true" viewBox="0 0 100 100">'+art[i]+'</svg>'
 const spinText=L('Rotește','Drehen','Spin'),betText=L('Miză','Einsatz','Bet')
 const balance=L('Fise virtuale','Virtuelle Chips','Virtual chips')
 const reset=L('Joc nou','Neues Spiel','New game')
 const ready=L('Alege miza și trage de manetă','Einsatz wählen und Hebel ziehen','Choose a bet and pull the lever')
 const table=jackPrizes.map((x,i)=>'<span aria-label="3 × '+labels[i]+' · ×'+x+'">'+icon(i)+'×'+x+'</span>').join('')
 const fresh=()=>({bank:1000,bet:10,reels:[0,4,3],rounds:0,wins:0,best:0,win:0})
 let state=fresh(),busy=false
 try{
  const s=JSON.parse(localStorage.onyxJack)
  if([s.bank,s.rounds,s.wins,s.best,s.win].every(n=>Number.isSafeInteger(n)&&n>=0)&&jackBets.includes(s.bet)&&
    Array.isArray(s.reels)&&s.reels.length===3&&s.reels.every(i=>Number.isInteger(i)&&i>=0&&i<5))state=s
 }catch{}
 root.innerHTML='<div class="cabinet"><div class="marquee">✦ &nbsp; ONYX &nbsp; ✦</div><h1>One Hand Jack</h1>'+
  '<div class="jackPay">'+table+'</div><div class="jackFace"><div class="jackWindows">'+
  '<div class="jackReel"></div>'.repeat(3)+'</div><button id="lever" aria-label="'+spinText+'"><i></i></button></div>'+
  '<div class="jackLine">'+L('3 identice · 2 cireșe oriunde ×2','3 gleiche · 2 Kirschen beliebig ×2','3 matching · 2 cherries anywhere ×2')+'</div>'+
  '<div id="jackMessage" role="status"></div><div class="jackMeters"><div>'+balance+'<b id="jackBank"></b></div>'+
  '<div>'+L('Câștig','Gewinn','Payout')+'<b id="jackWin"></b></div></div>'+
  '<div class="jackControls"><button id="less" aria-label="− '+betText+'">−</button><div>'+betText+'<b id="stake"></b></div>'+
  '<button id="more" aria-label="+ '+betText+'">+</button><button id="spin" class="primary"></button></div>'+
  '<button id="jackAudio" type="button"></button><div id="jackAudioNote" role="status"></div></div>'
 const testSound=$('#jackAudio'),audioNote=$('#jackAudioNote')
 const soundButton=$('#sound'),toggleSound=soundButton.onclick
 function audioLabel(){
  testSound.textContent=enabled?L('Testează sunetul','Ton testen','Test sound'):L('Pornește sunetul','Ton einschalten','Enable sound')
 }
 function checkAudio(){
  audioLabel()
  audioNote.textContent=enabled&&ctx?.state==='running'?'':L('Sunet indisponibil. Apasă din nou pentru a încerca.','Ton nicht verfügbar. Tippe erneut, um es noch einmal zu versuchen.','Sound unavailable. Tap again to retry.')
 }
 // Keep the shared mute setting. A test is a user gesture and never spends chips.
 function testClick(){
  pulse(990,0,.24,.21)
  pulse(1890,0,.14,.085)
  pulse(1120,.28,.29,.2)
  pulse(2000,.28,.16,.08)
 }
 soundButton.onclick=()=>{
  toggleSound()
  audioLabel()
  audioNote.textContent=''
  if(enabled){testClick();setTimeout(()=>{if(enabled)checkAudio()},400)}
 }
 testSound.onclick=()=>{
  if(!enabled)toggleSound()
  else unlock()
  testClick()
  setTimeout(checkAudio,400)
 }
 audioLabel()
 function reelSound(reduced){
  if(!enabled)return
  unlock()
  setTimeout(()=>{if(enabled)checkAudio();else audioLabel()},450)
  // Spring release followed by a slowing ratchet, scheduled on the audio clock.
  pulse(670,0,.14,.22)
  pulse(3200,.02,.15,.45,true)
  if(reduced)return
  for(let t=.06;t<1.46;t+=.045+.038*t*t){
   pulse(2150+Math.random()*800,t,.055,.35,true)
   pulse(810+Math.random()*120,t,.05,.115)
  }
 }
 function brake(){
  pulse(540,0,.15,.24)
  pulse(1350,.006,.09,.16)
  pulse(3000,0,.13,.46,true)
 }
 const reels=[...root.querySelectorAll('.jackReel')]
 const save=()=>{try{localStorage.onyxJack=JSON.stringify(state)}catch{}}
 function controls(){
  const index=jackBets.indexOf(state.bet)
  $('#stake').textContent=fmt(state.bet)
  $('#less').disabled=busy||index===0||!state.bank
  $('#more').disabled=busy||!(jackBets[index+1]<=state.bank)
  $('#lever').disabled=busy||!state.bank
  $('#spin').disabled=busy
  $('#spin').textContent=state.bank?spinText:reset
 }
 function show(){
  if(state.bank<state.bet)state.bet=jackBets.filter(n=>n<=state.bank).pop()||1
  reels.forEach((el,i)=>el.innerHTML=icon(state.reels[i]))
  $('#jackBank').textContent=fmt(state.bank)
  $('#jackWin').textContent=fmt(state.win)
  const outcome=!state.rounds?ready:!state.bank?L('Ai rămas fără fise','Keine Chips mehr','Out of chips'):
   state.win?(state.reels.every(n=>n===4)?'JACKPOT':'+'+fmt(state.win)):L('Fără câștig','Kein Gewinn','No win')
  $('#jackMessage').textContent=outcome
  $('#jackMessage').setAttribute('aria-label',(state.rounds?state.reels.map(n=>labels[n]).join(', ')+'. ':'')+outcome)
  root.classList.toggle('jackWon',state.win>0)
  controls()
 }
 function change(delta){
  if(busy)return
  const next=jackBets[jackBets.indexOf(state.bet)+delta]
  if(next&&next<=state.bank){state.bet=next;controls();save();unlock();clink(0)}
 }
 $('#less').onclick=()=>change(-1)
 $('#more').onclick=()=>change(1)
 function spin(){
  if(busy)return
  if(!state.bank){state=fresh();save();show();return}
  busy=true
  const old=state
  state=jackRound(old)
  // Commit once before animation so a reload cannot replay or cancel a bet.
  save();controls()
  root.classList.remove('jackWon')
  root.classList.add('jackRunning')
  $('#jackBank').textContent=fmt(old.bank-old.bet)
  $('#jackWin').textContent='—'
  $('#jackMessage').textContent='•••'
  $('#jackMessage').removeAttribute('aria-label')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  reelSound(reduced)
  reels.forEach((el,i)=>{
   const count=9+i*3,ms=reduced?120:850+i*310
   if(!reduced){
    const symbols=[old.reels[i],...Array.from({length:count-1},(_,k)=>(i+k)%5),state.reels[i]]
    el.innerHTML='<div>'+symbols.map(icon).join('')+'</div>'
    el.firstElementChild.animate?.([{transform:'translateY(0)'},{transform:'translateY(-'+count*100+'%)'}],
     {duration:ms,easing:'cubic-bezier(.36,.03,.32,1)',fill:'forwards'})
   }
   setTimeout(()=>{
    el.innerHTML=icon(state.reels[i])
    if(!reduced||i===2)brake()
    if(i===2){
     busy=false;root.classList.remove('jackRunning');show()
     if(state.win){for(const t of [.09,.17,.27,.39]){clink(t);pulse(1620+Math.random()*230,t,.16,.13)}}
    }
   },ms)
  })
 }
 $('#spin').onclick=$('#lever').onclick=spin
 $('#help').onclick=()=>info('One Hand Jack','<p>'+L(
  'Începi cu 1.000 de fise virtuale. Alege miza cu − și +, apoi apasă Rotește sau maneta. Contează doar linia centrală. Fiecare rolă alege independent unul dintre cele cinci simboluri, cu șanse egale.',
  'Du startest mit 1.000 virtuellen Chips. Wähle mit − und + den Einsatz und drücke Drehen oder den Hebel. Nur die mittlere Linie zählt. Jede Walze zeigt unabhängig eines der fünf gleich wahrscheinlichen Symbole.',
  'Start with 1,000 virtual chips. Set your bet with − and +, then tap Spin or the lever. Only the center line counts. Each reel independently picks one of five equally likely symbols.')+'</p><p>'+L(
  'Trei simboluri identice plătesc miza înmulțită cu valoarea afișată. Exact două cireșe, în orice poziție, plătesc dublu. Plata include miza. La zero fise poți începe un joc nou gratuit.',
  'Drei gleiche Symbole zahlen den Einsatz mal dem angezeigten Faktor. Genau zwei Kirschen an beliebiger Position zahlen doppelt. Der Einsatz ist enthalten. Bei null Chips kannst du kostenlos neu starten.',
  'Three matching symbols pay the displayed multiple of your bet. Exactly two cherries anywhere pay double. Payouts include the stake. At zero chips you can start a new game for free.')+'</p>')
 $('#stats').onclick=()=>info(L('Statistici','Statistik','Statistics'),[
  [L('Rotiri','Drehungen','Spins'),state.rounds],[L('Câștiguri','Gewinne','Wins'),state.wins],
  [L('Record','Höchstgewinn','Best payout'),state.best],[L('Rezultat net','Netto','Net result'),state.bank-1000]
 ].map(([label,n])=>'<p>'+label+' · '+fmt(n)+'</p>').join(''))
 show()
}
