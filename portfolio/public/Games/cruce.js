const cruce=(()=>{
const colors=[L("Verde","Laub","Leaves"),L("Ghindă","Eichel","Acorns"),L("Roșu","Herz","Hearts"),L("Dubă","Schellen","Bells")],points=[0,2,3,4,10,11],faces=['IX','2','3','4','X','A']
const color=c=>Math.floor(c/6),pts=c=>points[c%6],sum=cards=>cards.reduce((n,c)=>n+pts(c),0)
let q,clock
try{q=JSON.parse(localStorage.onyxCruce)}catch{}
const targetScore=21
function matchWon(){
 return Math.max(...q.score)>=targetScore&&q.score[0]!==q.score[1]
}
// Continue saved matches that previously stopped at 15.
if(q?.phase==='over'&&!matchWon())q.phase='end'
function resultBanner(){
 const [ours,theirs]=q.score
 const team=ours>theirs?L('Tu și Vlad','Du und Vlad','You and Vlad'):L('Mara și Iris','Mara und Iris','Mara and Iris')
 return '<div role="status" style="line-height:1.6;text-align:center"><small>'+L('Echipa câștigătoare','Siegerteam','Winning team')+
  '</small><strong style="display:block;font: bold clamp(16px,4vw,32px) Georgia">'+team+
  '</strong><b style="font: bold clamp(24px,6vw,46px) Georgia;color:ivory">'+Math.max(ours,theirs)+' – '+Math.min(ours,theirs)+'</b></div>'
}
function deal(reset=false){
 const deck=Array.from({length:24},(_,i)=>i)
 for(let i=23;i;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 const first=reset?0:(q.first+1)%4
 q={tricks:reset?[]:(q.tricks||[]),first,turn:first,round:reset?1:q.round+1,score:reset?[0,0]:q.score,phase:'bid',bid:0,bids:[],trump:null,
 hands:[0,1,2,3].map(()=>deck.splice(0,4)),deck,table:[],raw:[0,0],note:''}
}
function pick(n){
 if(q.phase==='bid'){
  q.bids.push(n)
  if(n){q.bid=n;q.caller=q.turn}
  q.turn=(q.turn+1)%4
  if(q.bids.length===4||n===3){
   if(!q.bid){q.phase='pass';return}
   q.turn=q.caller;q.phase='choose'
  }
 }else if(q.phase==='choose'){
  if(!q.hands[q.turn].some(c=>color(c)===n))return
  q.trump=n;q.phase='play'
  q.hands.forEach(h=>h.push(...q.deck.splice(0,2)))
 }else if(q.phase==='play'){
  const h=q.hands[q.turn]
  // 0..23 are cards. 24..27 select a marriage by suit.
  if(n>=24){
   if(offers().includes(n-24))q.pending=n-24
   return
  }
  if(!legal().includes(n))return
  if(q.pending!=null){
   const bonus=q.pending===q.trump?40:20
   q.raw[q.turn%2]+=bonus
   q.note={id:q.turn,bonus}
   q.pending=null
  }
  h.splice(h.indexOf(n),1);q.table.push({id:q.turn,c:n})
  q.turn=(q.turn+1)%4
  if(q.table.length===4){
   q.phase='take';q.turn=winner().id
   const points=sum(q.table.map(t=>t.c))
   q.raw[q.turn%2]+=points
   if(q.turn%2===0){
    q.tricks??=[]
    q.tricks.push({round:q.round,index:6-q.hands[0].length,winner:q.turn,points,cards:q.table.slice()})
   }
  }
 }else if(q.phase==='take'){
  q.table=[];q.note=null
  if(q.hands[0].length){q.phase='play';return}
  q.delta=q.raw.map((n,i)=>q.caller%2===i&&n<33*q.bid?-q.bid:Math.floor(n/33))
  q.score=q.score.map((n,i)=>n+q.delta[i])
  q.phase=matchWon()?'over':'end'
 }else deal(q.phase==='over')
}
function winner(){
 const power=c=>(color(c)===q.trump?20:color(c)===color(q.table[0].c)?10:0)+c%6
 return q.table.reduce((a,b)=>power(a.c)>power(b.c)?a:b)
}
function opening(){
 return q.phase==='play'&&!q.table.length&&q.hands[q.turn].length===6
}
function legal(){
 const h=q.hands[q.turn]
 if(q.phase!=='play')return []
 if(q.pending!=null)return h.filter(c=>color(c)===q.pending&&[2,3].includes(c%6))
 if(opening()){
  const trumps=h.filter(c=>color(c)===q.trump)
  // Older saves allowed choosing an absent suit. Resume those hands safely.
  if(trumps.length)return trumps
 }
 if(q.table.length)for(const suit of [color(q.table[0].c),q.trump]){
  const list=h.filter(c=>color(c)===suit)
  if(list.length)return list
 }
 return h.slice()
}
function offers(){
 if(q.phase!=='play'||q.table.length||q.pending!=null)return []
 const h=q.hands[q.turn]
 return [0,1,2,3].filter(i=>(!opening()||i===q.trump)&&h.includes(i*6+2)&&h.includes(i*6+3))
}
function robot(){
 const h=q.hands[q.turn]
 if(q.phase==='bid'||q.phase==='choose'){
  const weights=colors.map((_,i)=>{
   const a=h.filter(c=>color(c)===i)
   return a.length*6+sum(a)+(a.includes(i*6+2)&&a.includes(i*6+3)?25:0)
  })
  const max=Math.max(...weights)
  if(q.phase==='choose')return weights.indexOf(max)
  const strength=max+sum(h)*.45
  const n=strength>=57?3:strength>=30?2:strength>=15?1:0
  return n>q.bid?n:0
 }
 const pairs=offers()
 if(pairs.length)return 24+(pairs.includes(q.trump)?q.trump:pairs[0])
 const list=legal().sort((a,b)=>pts(a)-pts(b))
 if(!q.table.length)return list.find(c=>pts(c)===11)??list[0]
 if(winner().id%2===q.turn%2)return list.at(-1)
 return list.find(c=>{q.table.push({id:q.turn,c});const wins=winner().id===q.turn;q.table.pop();return wins})??list[0]
}
const art=[
 '<path fill="#298353" d="M25 51Q-4 36 25 3Q54 36 25 51Z"/><path d="M25 58V15M25 32L16 23M25 41L36 30" stroke="#f6db85" fill="none"/>',
 '<path fill="#b66024" d="M10 23Q9 49 25 55Q41 49 40 23Z"/><path fill="#497444" d="M7 25Q7 7 25 11Q43 8 43 25Z"/><path fill="none" d="M25 12Q24 4 33 3M14 16L21 24M23 15L31 24M36 16L28 24M26 15L17 24"/>',
 '<path fill="#cb3137" d="M25 54C-18 17 12 -5 25 15C38 -5 68 17 25 54Z"/><path stroke="#ffb193" fill="none" d="M9 23Q8 14 15 14"/>',
 '<circle cx="25" cy="9" r="6" fill="none"/><circle cx="25" cy="33" r="20" fill="#efb736"/><path fill="#993025" d="M5 31Q25 23 45 31V36Q25 29 5 36Z"/><path d="M25 53V43"/><circle fill="#452512" cx="25" cy="42" r="3"/>']
const icon=i=>'<svg viewBox="0 0 50 60" aria-hidden="true" stroke="#56371d" stroke-width="1.8">'+art[i]+'</svg>'
const title=c=>faces[c%6]+ ' · ' +colors[color(c)]+' · '+pts(c)+L(" puncte"," Punkte"," points")
function card(c,can=false){
 const i=color(c)
 return '<button class="uc u'+i+'" '+(can&&q.pending!=null?'style="box-shadow:0 0 0 3px #ffd476,0 0 15px #ffc660" ':'')+'title="'+title(c)+'" aria-label="'+title(c)+'" '+(can?'data-pick="'+c+'"':'disabled')+'><b>'+faces[c%6]+'</b>'+icon(i)+'<b>'+faces[c%6]+'</b></button>'
}
function step(n){
 clearTimeout(clock)
 if(q.phase==='play'&&n<24)slide()
 if(q.phase==='play'&&n>=24)clink(0)
 if(q.phase==='choose')clink(0)
 pick(n);draw()
}
const ended=()=>['pass','end','over'].includes(q.phase)
const HOLD_MS=4000
const teamLabel=()=>L('Cărțile noastre','Unsere Stiche','Our tricks')
function teamHistory(){
 const tricks=q.tricks||[]
 const current=tricks.filter(t=>t.round===q.round)
 const total=current.reduce((n,t)=>n+t.points,0)
 const heading=L('Mâna ','Runde ','Deal ')+q.round+' · '+total+L(' din cărți',' Kartenpunkte',' card points')
 const list=tricks.slice().reverse().map(t=>{
  const cards=t.cards.map(({id,c})=>'<div class="played'+(id===t.winner?' won':'')+'">'+card(c)+'<span>'+names[id]+'</span></div>').join('')
  return '<div class="record"><div><strong>'+names[t.winner]+' · +'+t.points+'</strong><span>'+L('Mâna ','Runde ','Deal ')+t.round+' · '+L('Levată ','Stich ','Trick ')+t.index+'</span></div><div class="plays">'+cards+'</div></div>'
 }).join('')
 return '<p>'+heading+'</p>'+(current.length?'':'<p>'+L('Încă nu ați luat nicio levată în această mână.','Ihr habt in dieser Runde noch keinen Stich gewonnen.','Your team has not taken a trick in this deal yet.')+'</p>')+list
}
function showTeam(){
 clearTimeout(clock)
 const modal=$('dialog')
 modal.classList.add('trickBook')
 modal.onclose=()=>{
  modal.classList.remove('trickBook')
  modal.onclose=null
  draw()
 }
 info(teamLabel(),teamHistory())
 modal.scrollTop=0
}
function collect(){
 const target=$('.arena .cp'+q.turn+' .cn').getBoundingClientRect()
 const cards=[...document.querySelectorAll('.arena .uc')]
 if(!cards.length||!cards[0].animate||matchMedia('(prefers-reduced-motion: reduce)').matches){step();return}
 slide()
 cards.forEach((card,i)=>{
  const box=card.getBoundingClientRect()
  const x=target.left+target.width/2-box.left-box.width/2
  const y=target.top+target.height/2-box.top-box.height/2
  card.animate([
   {transform:'translate(0,0) scale(1)',opacity:1},
   {transform:'translate('+x*.78+'px,'+y*.78+'px) rotate('+(i-1.5)*7+'deg) scale(.8)',opacity:1,offset:.72},
   {transform:'translate('+x+'px,'+y+'px) scale(.24)',opacity:0}
  ],{duration:690,delay:i*40,easing:'ease-in-out',fill:'forwards'})
 })
 clock=setTimeout(()=>step(),830)
}
function draw(){
 clearTimeout(clock)
 try{localStorage.onyxCruce=JSON.stringify(q)}catch{}
 const mine=q.turn===0,done=ended(),active=mine&&q.phase==='play',valid=active?legal():[]
 const bids=[L("Pas","Passen","Pass"),'1','2','3']
 let message='',buttons=''
 const option=(n,s)=>'<button data-pick="'+n+'">'+s+'</button>'
 if(q.phase==='bid'){
  message=mine?L("Cât licitezi?","Was bietest du?","Your bid?"):names[q.turn]+L(" licitează…"," bietet…"," is bidding…")
  if(mine)buttons=bids.map((b,i)=>!i||i>q.bid?option(i,b):'').join('')
 }else if(q.phase==='choose'){
  message=mine?L("Alege tromful","Trumpf wählen","Choose trumps"):names[q.turn]+L(" alege tromful…"," wählt Trumpf…"," is choosing trumps…")
  if(mine)buttons=colors.map((s,i)=>q.hands[0].some(c=>color(c)===i)?option(i,icon(i)+s):'').join('')
 }else if(q.phase==='take')message=L("Levată pentru ","Stich für ","Trick to ")+names[q.turn]+' · +'+sum(q.table.map(t=>t.c))
 else if(done){
  message=q.phase==='pass'?L("Toți au spus pas","Alle haben gepasst","Everyone passed"):q.phase==='over'?(q.score[0]>q.score[1]?L("Ați câștigat partida!","Euer Team gewinnt!","Your team wins!"):L("Au câștigat adversarii","Das andere Team gewinnt","Opponents win")):L("Noi ","Wir ","Us ")+signed(q.delta[0])+L("   ·   Ei ","   ·   Sie ","   ·   Them ")+signed(q.delta[1])
  buttons=option(0,q.phase==='over'?L("Partidă nouă","Neues Spiel","New game"):L("Împarte din nou","Neu geben","Deal again"))
 }else message=mine?L("Alege o carte","Karte auswählen","Choose a card"):names[q.turn]+L(" joacă…"," spielt…"," is playing…")
 if(active&&!q.table.length){
  if(q.pending!=null)message=L('Joacă 3 sau 4','Spiele 3 oder 4','Play 3 or 4')+' · '+colors[q.pending]
  else{
   if(opening())message=L('Ieși cu tromf','Spiele Trumpf aus','Lead a trump')+' · '+colors[q.trump]
   buttons=offers().map(i=>option(24+i,icon(i)+L('Anunță ','Ansage ','Declare ')+(i===q.trump?40:20))).join('')
  }
 }
 const seat=i=>{
  const bid=q.bids[(i-q.first+4)%4],t=q.table.find(t=>t.id===i)
  return '<div class="cp cp'+i+'"><div class="cn '+(!done&&i===q.turn?'lit':'')+'">'+names[i]+(i===2?L(" · partener"," · Partner"," · partner"):'')+'<small>'+(q.trump===null?(bid===undefined?'…':bids[bid]):q.hands[i].length+L(" cărți"," Karten"," cards"))+'</small></div>'+(t?card(t.c):'')+'</div>'
 }
 $('#cruce').innerHTML=L("<div class=\"cs\"><span>Noi <b>","<div class=\"cs\"><span>Wir <b>","<div class=\"cs\"><span>Us <b>")+q.score[0]+'</b><small>'+q.raw[0]+L(" puncte</small></span><div>"," Punkte</small></span><div>"," points</small></span><div>")+(q.trump===null?'Cruce':icon(q.trump)+colors[q.trump])+'<small>'+(q.bid?names[q.caller]+' · '+q.bid+' ('+33*q.bid+L(" pct.)"," Pkt.)"," pts)"):L("Licitație","Reizen","Bidding"))+L("</small></div><span>Ei <b>","</small></div><span>Sie <b>","</small></div><span>Them <b>")+q.score[1]+'</b><small>'+q.raw[1]+L(" puncte</small></span></div>"," Punkte</small></span></div>"," points</small></span></div>")+
 '<button id="teamCards">'+teamLabel()+' <b>'+(q.tricks||[]).filter(t=>t.round===q.round).length+'</b></button>'+
 '<div class="arena '+(q.phase==='take'?'taking':'')+'" style="--hold:'+HOLD_MS+'ms">'+(q.phase==='over'?resultBanner():[0,1,2,3].map(seat).join('')+(!q.table.length?'<div class="crest">CRUCE<small>ARDEAL</small></div>':''))+'</div>'+
 '<div class="prompt" role="status">'+message+'<small>'+(q.note?names[q.note.id]+L(" · anunț +"," · Ansage +"," · marriage +")+q.note.bonus:((q.phase==='bid'||q.phase==='choose')?'1 = 33 · 2 = 66 · 3 = 99':L("Mâna ","Hand ","Hand ")+q.round))+'</small></div>'+
 '<div class="choices" style="flex-wrap:wrap">'+buttons+'</div><div class="rack '+(active?'playing':'')+'">'+q.hands[0].slice().sort((a,b)=>a-b).map(c=>card(c,valid.includes(c))).join('')+'</div>'
 $('#teamCards').onclick=showTeam
 if(!done&&q.phase==='take')clock=setTimeout(collect,HOLD_MS)
 else if(!done&&!mine)clock=setTimeout(()=>step(robot()),720)
}
function signed(n){return n>=0?'+'+n:n}
function open(){
 if(!q)deal(true)
 $('#cruce').onclick=e=>{const el=e.target.closest('[data-pick]');if(el&&!el.disabled){unlock();step(+el.dataset.pick)}}
 $('#stats').onclick=()=>info(L("Cruce · până la 21","Cruce · bis 21","Cruce · first to 21"),L("<p>Tu și Vlad · ","<p>Du und Vlad · ","<p>You and Vlad · ")+q.score[0]+L("<br>Mara și Iris · ","<br>Mara und Iris · ","<br>Mara and Iris · ")+q.score[1]+L("</p><p>Mâna ","</p><p>Hand ","</p><p>Hand ")+q.round+' · '+q.raw.join(' la ')+L(" puncte</p>"," Punkte</p>"," points</p>"))
 $('#help').onclick=()=>info(L("Cruce în patru","Cruce zu viert","Four-player Cruce"),L("<p>Tu și Vlad jucați contra Marei și a lui Iris. Primiți câte 4 cărți. Fiecare poate licita o dată, mai mult decât oferta anterioară, sau poate spune pas. Câștigătorul alege tromful, fiecare mai primește 2 cărți, apoi cel care a ales începe.</p><p>În ordine descrescătoare, asul valorează 11, X valorează 10, apoi 4, 3, 2 și IX (zero). Dai culoarea cerută. Dacă nu o ai, dai tromf. Dacă nu ai nici tromf, poți da orice.</p><p>Cel mai mare tromf sau, în lipsa lui, cea mai mare carte din culoarea cerută ia levata și deschide următoarea.</p><p>Alegi tromful dintre culorile din mână. Prima carte trebuie să fie tromf, deci poți anunța doar 40. După ce câștigi o levată, poți anunța 40 la tromf sau 20 la altă culoare când deschizi următoarea levată. Dacă ai 3 și 4 de aceeași culoare, apasă Anunță, apoi joacă la alegere una dintre cele două cărți. Fără anunț nu primești bonus.</p><p>Fiecare 33 de puncte valorează 1 la scor. Dacă echipa care a licitat nu își atinge ținta, pierde valoarea licitată. La finalul mâinii, echipa care are cel puțin 21 de puncte și conduce câștigă partida. La egalitate se mai joacă o mână.</p>","<p>Du und Vlad spielt gegen Mara und Iris. Alle erhalten vier Karten. Jeder darf einmal höher bieten oder passen. Wer am höchsten bietet, wählt Trumpf und spielt nach zwei weiteren Karten pro Person aus. Passen alle, wird neu gegeben.</p><p>Reihenfolge und Werte · Ass 11, X 10, dann 4, 3, 2 und IX (0). Bediene die angespielte Farbe. Wenn das nicht geht, musst du trumpfen. Ohne passende Farbe und ohne Trumpf darfst du jede Karte spielen.</p><p>Der höchste Trumpf gewinnt den Stich, sonst die höchste Karte der angespielten Farbe. Wer den Stich gewinnt, spielt als Nächstes aus.</p><p>Wähle eine Trumpffarbe aus deiner Hand. Beim ersten Ausspiel ist Trumpf Pflicht, daher kannst du nur 40 ansagen. Nach einem gewonnenen Stich kannst du beim Ausspiel 40 in Trumpf oder 20 in einer anderen Farbe ansagen. Hast du 3 und 4 derselben Farbe, drücke auf Ansage und spiele dann nach Wahl eine der beiden Karten. Ohne Ansage gibt es keinen Bonus.</p><p>Je 33 Kartenpunkte zählt ein Spielpunkt. Gebote von 1, 2 oder 3 verlangen 33, 66 oder 99 Punkte. Verfehlt das Team sein Gebot, wird dieses abgezogen. Wer am Ende einer Runde mindestens 21 Punkte hat und führt, gewinnt. Bei Gleichstand wird weitergespielt.</p>","<p>You and Vlad play against Mara and Iris. Everyone gets four cards. Each player can bid higher once or pass. The highest bidder chooses trumps and leads after everyone receives two more cards. If everyone passes, deal again.</p><p>Rank and value · ace 11, X 10, then 4, 3, 2 and IX (zero). Follow the suit led. If you cannot, play a trump. If you have neither, play any card.</p><p>The highest trump wins the trick. Otherwise the highest card of the suit led wins. The winner leads next.</p><p>Choose trumps from the suits in your hand. You must lead a trump on the first trick, so only 40 can be declared then. After winning a trick you may declare 40 in trumps or 20 in another suit before leading. If you hold 3 and 4 of that suit, press Declare and then play either card of the pair. No declaration means no bonus.</p><p>Every 33 card points earns one game point. Bids of 1, 2 or 3 require 33, 66 or 99 points. Missing a bid costs your team the bid amount. Finish a deal with at least 21 points and the lead to win. If tied, play another deal.</p>"))
 draw()
}
return {open,stop:()=>clearTimeout(clock)}
})()
