// Five equally likely symbols per reel. Multipliers include the stake.
const jackPrizes=[5,8,12,20,50]
const jackBets=[1,5,10,25,50,100]
function jackRound(state,random=Math.random){
 const {bank,bet}=state
 if(!jackBets.includes(bet)||bank<bet)throw Error('Invalid stake')
 const reels=Array.from({length:3},()=>Math.floor(random()*jackPrizes.length))
 const awards=jackLines(reels)
 const win=bet*awards.reduce((sum,line)=>sum+line.factor,0)
 return {...state,reels,lineCount:3,bank:bank-bet+win,win,rounds:state.rounds+1,
  wins:state.wins+Number(win>0),best:Math.max(state.best,win)}
}
// Each physical strip loops in its own order. All three lines cross the middle symbol.
const jackStrips=[[0,2,4,1,3],[4,2,0,3,1],[1,2,3,0,4]]
function jackStrip(column,center,previous){
 const strip=jackStrips[column],size=strip.length
 const start=strip.indexOf(previous??center)
 const steps=previous==null?0:(2+column)*size+(strip.indexOf(center)-start+size)%size
 return Array.from({length:steps+3},(_,k)=>strip[(start+k+size-1)%size])
}
function jackLines(reels){
 const left=jackStrip(0,reels[0]),right=jackStrip(2,reels[2])
 return [1,0,2].map(row=>{
  const symbols=[left[row],reels[1],right[2-row]]
  const triple=symbols.every(n=>n===symbols[1])
  const pair=symbols.filter(n=>n===0).length===2
  return {symbols,factor:triple?jackPrizes[symbols[1]]:pair?2:0}
 })
}
if(typeof module!=='undefined')module.exports={jackRound,jackPrizes,jackStrip,jackLines}

function openJack(){
 document.body.classList.add('jackMode')
 document.title='One Hand Jack · ONYX'
 const root=$('#jack')
 root.hidden=false
 const defs='<svg class="jackDefs" aria-hidden="true"><defs>'+
  [['ruby','#ff7764','#eb1031','#780024'],['lime','#fffcb6','#ffdb1c','#db7f00'],
   ['orange','#ffdf69','#ff9004','#db3c00'],['grape','#d69afd','#7e2bb0','#370b63'],
   ['leaf','#8ccf42','#129443','#044722'],['seven','#faadff','#a348d9','#4f0e78']]
  .map(([id,a,b,c])=>'<radialGradient id="jack-'+id+'" cx=".32" cy=".22" r=".8"><stop stop-color="'+a+'"/><stop offset=".54" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></radialGradient>').join('')+
  '</defs></svg>'
 const leaf='<path d="M47 19Q20 -6 9 22Q27 38 47 19Z" fill="url(#jack-leaf)" stroke="#14521d" stroke-width="2"/><path d="M46 19L19 19" stroke="#ddfa8a" stroke-width="1.5"/>'
 const art=[
  '<path fill="none" stroke="#215826" stroke-width="4" d="M26 56Q48 35 53 9Q54 29 69 57"/>'+leaf+
  '<g fill="url(#jack-ruby)" stroke="#800820" stroke-width="2"><circle cx="30" cy="61" r="24"/><circle cx="68" cy="67" r="25"/></g><path fill="none" stroke="white" stroke-width="5" d="M15 57Q16 49 24 48M53 62Q54 54 62 53"/>',
  '<path fill="url(#jack-lime)" stroke="#bb6c05" stroke-width="2.5" d="M11 70Q9 25 65 21Q89 4 87 30Q96 75 34 83Q5 99 11 70Z"/><path d="M23 51Q31 34 53 33" fill="none" stroke="#fffacc" stroke-width="6"/><g transform="translate(22 -4) rotate(12 45 18)">'+leaf+'</g>',
  '<ellipse cx="50" cy="56" rx="41" ry="37" fill="url(#jack-orange)" stroke="#b85106" stroke-width="2.5"/><path d="M22 48Q24 38 35 34" stroke="#fff1b1" stroke-width="5"/><path d="M48 26L56 8" stroke="#28522a" stroke-width="5"/><g transform="translate(95 4) scale(-1 1)">'+leaf+'</g>',
  '<path d="M54 33Q59 7 80 10" stroke="#6b4007" stroke-width="5"/>'+leaf+
  [[51,82],[40,66],[64,63],[27,46],[51,44],[75,39],[37,28],[62,26],[51,57]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="13" fill="url(#jack-grape)" stroke="#3b1250" stroke-width="2"/>').join(''),
  '<path fill="url(#jack-seven)" stroke="#602569" stroke-width="8" d="M13 13Q39 23 69 13L88 20Q58 54 56 89H26Q32 61 63 35Q31 46 25 36L21 48H10Z"/><path fill="none" stroke="#ffda75" stroke-width="4" d="M13 13Q39 23 69 13L88 20Q58 54 56 89H26Q32 61 63 35Q31 46 25 36L21 48H10Z"/><path stroke="#ffeaff" fill="none" stroke-width="4" d="M22 24Q45 30 67 23M37 78L48 59"/>'
 ]
 const labels=L(['Cireșe','Lămâie','Portocală','Struguri','Șapte'],['Kirschen','Zitrone','Orange','Trauben','Sieben'],['Cherries','Lemon','Orange','Grapes','Seven'])
 const icon=i=>'<svg aria-hidden="true" viewBox="0 0 100 100">'+art[i]+'</svg>'
 const spinText=L('Rotește','Drehen','Spin'),betText=L('Miză','Einsatz','Bet')
 const balance=L('Fise virtuale','Virtuelle Chips','Virtual chips')
 const reset=L('Joc nou','Neues Spiel','New game')
 const ready=L('Alege miza și apasă Rotește','Einsatz wählen und Drehen drücken','Choose your bet and tap Spin')
 const table=jackPrizes.map((x,i)=>'<span aria-label="3 × '+labels[i]+' · ×'+x+'">'+icon(i)+'×'+x+'</span>').join('')
 const fresh=()=>({bank:1000,bet:10,reels:[0,4,3],rounds:0,wins:0,best:0,win:0})
 let state=fresh(),busy=false
 try{
  const s=JSON.parse(localStorage.onyxJack)
  if([s.bank,s.rounds,s.wins,s.best,s.win].every(n=>Number.isSafeInteger(n)&&n>=0)&&jackBets.includes(s.bet)&&
    Array.isArray(s.reels)&&s.reels.length===3&&s.reels.every(i=>Number.isInteger(i)&&i>=0&&i<5))state=s
 }catch{}
 root.innerHTML=defs+'<div class="cabinet"><div class="marquee">✦ &nbsp; ONYX &nbsp; ✦</div><h1>One Hand Jack</h1>'+
  '<div class="jackPay">'+table+'</div><div class="jackFace"><div class="jackWindows">'+
  '<div class="jackReel"></div>'.repeat(3)+'</div><div class="jackPayline" aria-hidden="true"></div>'+
  '<div class="jackPaths" aria-hidden="true"><svg viewBox="0 0 300 300" preserveAspectRatio="none">'+
  '<path class="fall" d="M12 12L288 288"/><path class="rise" d="M12 288L288 12"/></svg></div></div>'+
  '<div class="jackLine">'+L('Mijloc + ambele diagonale','Mitte + beide Diagonalen','Middle + both diagonals')+ ' · 2 '+icon(0)+' ×2'+'</div>'+
  '<div id="jackMessage" role="status"></div><div class="jackMeters"><div>'+balance+'<b id="jackBank"></b></div>'+
  '<div>'+L('Câștig','Gewinn','Payout')+'<b id="jackWin"></b></div><div>'+betText+'<b id="stake"></b></div></div>'+
  '<div class="jackControls"><button id="less" aria-label="− '+betText+'">−</button>'+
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
  $('#spin').disabled=busy
  $('#spin').textContent=state.bank?spinText:reset
 }
 function stopped(i){
  return '<div class="jackStrip">'+jackStrip(i,state.reels[i]).map(icon).join('')+'</div>'
 }
 function show(){
  if(state.bank<state.bet)state.bet=jackBets.filter(n=>n<=state.bank).pop()||1
  reels.forEach((el,i)=>el.innerHTML=stopped(i))
  $('#jackBank').textContent=fmt(state.bank)
  $('#jackWin').textContent=fmt(state.win)
  // Old saves received only the center payout. Do not retroactively award diagonals.
  const lines=jackLines(state.reels).slice(0,state.lineCount===3?3:1)
  const hits=[],spoken=[]
  const names=L(['Mijloc','Diagonală descendentă','Diagonală ascendentă'],['Mitte','Fallende Diagonale','Steigende Diagonale'],['Middle','Descending diagonal','Ascending diagonal'])
  for(const [i,cls] of ['jackCenter','jackFall','jackRise'].entries()){
   const won=!!(state.win&&lines[i]?.factor)
   root.classList.toggle(cls,won)
   if(won)hits.push(['→','↘','↗'][i]+' ×'+lines[i].factor)
   if(lines[i])spoken.push(names[i]+' '+lines[i].symbols.map(n=>labels[n]).join(', '))
  }
  const jackpot=lines.some(line=>line.factor===50)
  const outcome=!state.rounds?ready:!state.bank?L('Ai rămas fără fise','Keine Chips mehr','Out of chips'):
   state.win?((jackpot?'JACKPOT · ':'')+hits.join(' + ')+' · +'+fmt(state.win)):L('Fără câștig','Kein Gewinn','No win')
  $('#jackMessage').textContent=outcome
  $('#jackMessage').setAttribute('aria-label',(state.rounds?spoken.join('. ')+'. ':'')+outcome)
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
   const ms=reduced?120:850+i*310
   if(!reduced){
    const symbols=jackStrip(i,state.reels[i],old.reels[i])
    const count=symbols.length-3
    el.innerHTML='<div class="jackStrip">'+symbols.map(icon).join('')+'</div>'
    el.firstElementChild.animate?.([{transform:'translateY(0)'},{transform:'translateY(-'+count*100+'%)'}],
     {duration:ms,easing:'cubic-bezier(.36,.03,.32,1)',fill:'forwards'})
   }
   setTimeout(()=>{
    el.innerHTML=stopped(i)
    if(!reduced||i===2)brake()
    if(i===2){
     busy=false;root.classList.remove('jackRunning');show()
     if(state.win){for(const t of [.09,.17,.27,.39]){clink(t);pulse(1620+Math.random()*230,t,.16,.13)}}
    }
   },ms)
  })
 }
 $('#spin').onclick=spin
 $('#help').onclick=()=>info('One Hand Jack','<p>'+L(
  'Începi cu 1.000 de fise virtuale. Alege miza cu − și +, apoi apasă Rotește. O singură miză acoperă rândul central și ambele diagonale. Câștigurile de pe linii diferite se adună. Fiecare rolă alege independent unul dintre cele cinci simboluri, cu șanse egale.',
  'Du startest mit 1.000 virtuellen Chips. Wähle mit − und + den Einsatz und drücke Drehen. Ein Einsatz gilt für die mittlere Reihe und beide Diagonalen. Gewinne auf mehreren Linien werden addiert. Jede Walze zeigt unabhängig eines der fünf gleich wahrscheinlichen Symbole.',
  'Start with 1,000 virtual chips. Set your bet with − and +, then tap Spin. One stake covers the middle row and both diagonals. Wins on different lines add up. Each reel independently picks one of five equally likely symbols.')+'</p><p>'+L(
  'Trei simboluri identice plătesc miza înmulțită cu valoarea afișată. Exact două cireșe pe aceeași linie plătesc dublu. Plata include miza. La zero fise poți începe un joc nou gratuit.',
  'Drei gleiche Symbole zahlen den Einsatz mal dem angezeigten Faktor. Genau zwei Kirschen auf derselben Linie zahlen doppelt. Der Einsatz ist enthalten. Bei null Chips kannst du kostenlos neu starten.',
  'Three matching symbols pay the displayed multiple of your bet. Exactly two cherries on the same line pay double. Payouts include the stake. At zero chips you can start a new game for free.')+'</p>')
 $('#stats').onclick=()=>info(L('Statistici','Statistik','Statistics'),[
  [L('Rotiri','Drehungen','Spins'),state.rounds],[L('Câștiguri','Gewinne','Wins'),state.wins],
  [L('Record','Höchstgewinn','Best payout'),state.best],[L('Rezultat net','Netto','Net result'),state.bank-1000]
 ].map(([label,n])=>'<p>'+label+' · '+fmt(n)+'</p>').join(''))
 show()
}
