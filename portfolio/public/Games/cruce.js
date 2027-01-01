const cruce=(()=>{
const colors=[L("Verde","Laub","Leaves"),L("Ghindă","Eichel","Acorns"),L("Roșu","Herz","Hearts"),L("Dubă","Schellen","Bells")],points=[0,2,3,4,10,11],faces=['IX','2','3','4','X','A']
const color=c=>Math.floor(c/6),pts=c=>points[c%6],sum=cards=>cards.reduce((n,c)=>n+pts(c),0)
let q,clock
try{q=JSON.parse(localStorage.onyxCruce)}catch{}
function deal(reset=false){
 const deck=Array.from({length:24},(_,i)=>i)
 for(let i=23;i;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 const first=reset?0:(q.first+1)%4
 q={first,turn:first,round:reset?1:q.round+1,score:reset?[0,0]:q.score,phase:'bid',bid:0,bids:[],trump:null,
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
  q.trump=n;q.phase='play'
  q.hands.forEach(h=>h.push(...q.deck.splice(0,2)))
 }else if(q.phase==='play'){
  const h=q.hands[q.turn],bonus=marriage(n)
  if(!q.table.length)q.note=''
  if(bonus){q.raw[q.turn%2]+=bonus;q.note={id:q.turn,bonus}}
  h.splice(h.indexOf(n),1);q.table.push({id:q.turn,c:n})
  q.turn=(q.turn+1)%4
  if(q.table.length===4){
   q.phase='take';q.turn=winner().id
   q.raw[q.turn%2]+=sum(q.table.map(t=>t.c))
  }
 }else if(q.phase==='take'){
  q.table=[]
  if(q.hands[0].length){q.phase='play';return}
  q.delta=q.raw.map((n,i)=>q.caller%2===i&&n<33*q.bid?-q.bid:Math.floor(n/33))
  q.score=q.score.map((n,i)=>n+q.delta[i])
  q.phase=Math.max(...q.score)>=15&&q.score[0]!==q.score[1]?'over':'end'
 }else deal(q.phase==='over')
}
function winner(){
 const power=c=>(color(c)===q.trump?20:color(c)===color(q.table[0].c)?10:0)+c%6
 return q.table.reduce((a,b)=>power(a.c)>power(b.c)?a:b)
}
function legal(){
 const h=q.hands[q.turn]
 if(q.phase!=='play')return []
 if(q.table.length)for(const suit of [color(q.table[0].c),q.trump]){
  const list=h.filter(c=>color(c)===suit)
  if(list.length)return list
 }
 return h.slice()
}
function marriage(c){
 return !q.table.length&&[2,3].includes(c%6)&&q.hands[q.turn].includes(c^1)?color(c)===q.trump?40:20:0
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
 const list=legal().sort((a,b)=>pts(a)-pts(b))
 if(!q.table.length)return list.find(marriage)??list.find(c=>pts(c)===11)??list[0]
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
 return '<button class="uc u'+i+'" title="'+title(c)+'" aria-label="'+title(c)+'" '+(can?'data-pick="'+c+'"':'disabled')+'><b>'+faces[c%6]+'</b>'+icon(i)+'<b>'+faces[c%6]+'</b></button>'
}
function step(n){
 clearTimeout(clock)
 if(q.phase==='play')slide()
 if(q.phase==='choose')clink(0)
 pick(n);draw()
}
const ended=()=>['pass','end','over'].includes(q.phase)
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
  if(mine)buttons=colors.map((s,i)=>option(i,icon(i)+s)).join('')
 }else if(q.phase==='take')message=L("Levată pentru ","Stich für ","Trick to ")+names[q.turn]+' · +'+sum(q.table.map(t=>t.c))
 else if(done){
  message=q.phase==='pass'?L("Toți au spus pas","Alle haben gepasst","Everyone passed"):q.phase==='over'?(q.score[0]>q.score[1]?L("Ați câștigat partida!","Euer Team gewinnt!","Your team wins!"):L("Au câștigat adversarii","Das andere Team gewinnt","Opponents win")):L("Noi ","Wir ","Us ")+signed(q.delta[0])+L("   ·   Ei ","   ·   Sie ","   ·   Them ")+signed(q.delta[1])
  buttons=option(0,q.phase==='over'?L("Partidă nouă","Neues Spiel","New game"):L("Împarte din nou","Neu geben","Deal again"))
 }else message=mine?L("Alege o carte","Karte auswählen","Choose a card"):names[q.turn]+L(" joacă…"," spielt…"," is playing…")
 const seat=i=>{
  const bid=q.bids[(i-q.first+4)%4],t=q.table.find(t=>t.id===i)
  return '<div class="cp cp'+i+'"><div class="cn '+(!done&&i===q.turn?'lit':'')+'">'+names[i]+(i===2?L(" · partener"," · Partner"," · partner"):'')+'<small>'+(q.trump===null?(bid===undefined?'…':bids[bid]):q.hands[i].length+L(" cărți"," Karten"," cards"))+'</small></div>'+(t?card(t.c):'')+'</div>'
 }
 $('#cruce').innerHTML=L("<div class=\"cs\"><span>Noi <b>","<div class=\"cs\"><span>Wir <b>","<div class=\"cs\"><span>Us <b>")+q.score[0]+'</b><small>'+q.raw[0]+L(" puncte</small></span><div>"," Punkte</small></span><div>"," points</small></span><div>")+(q.trump===null?'Cruce':icon(q.trump)+colors[q.trump])+'<small>'+(q.bid?names[q.caller]+' · '+q.bid+' ('+33*q.bid+L(" pct.)"," Pkt.)"," pts)"):L("Licitație","Reizen","Bidding"))+L("</small></div><span>Ei <b>","</small></div><span>Sie <b>","</small></div><span>Them <b>")+q.score[1]+'</b><small>'+q.raw[1]+L(" puncte</small></span></div>"," Punkte</small></span></div>"," points</small></span></div>")+
 '<div class="arena">'+[0,1,2,3].map(seat).join('')+(!q.table.length?'<div class="crest">CRUCE<small>ARDEAL</small></div>':'')+'</div>'+
 '<div class="prompt" role="status">'+message+'<small>'+(q.note?names[q.note.id]+L(" · anunț +"," · Ansage +"," · marriage +")+q.note.bonus:((q.phase==='bid'||q.phase==='choose')?'1 = 33 · 2 = 66 · 3 = 99':L("Mâna ","Hand ","Hand ")+q.round))+'</small></div>'+
 '<div class="choices">'+buttons+'</div><div class="rack '+(active?'playing':'')+'">'+q.hands[0].slice().sort((a,b)=>a-b).map(c=>card(c,valid.includes(c))).join('')+'</div>'
 if(!done&&q.phase==='take')clock=setTimeout(()=>step(),1450)
 else if(!done&&!mine)clock=setTimeout(()=>step(robot()),720)
}
function signed(n){return n>=0?'+'+n:n}
function open(){
 if(!q)deal(true)
 $('#cruce').onclick=e=>{const el=e.target.closest('[data-pick]');if(el&&!el.disabled){unlock();step(+el.dataset.pick)}}
 $('#stats').onclick=()=>info(L("Cruce · până la 15","Cruce · bis 15","Cruce · first to 15"),L("<p>Tu și Vlad · ","<p>Du und Vlad · ","<p>You and Vlad · ")+q.score[0]+L("<br>Mara și Iris · ","<br>Mara und Iris · ","<br>Mara and Iris · ")+q.score[1]+L("</p><p>Mâna ","</p><p>Hand ","</p><p>Hand ")+q.round+' · '+q.raw.join(' la ')+L(" puncte</p>"," Punkte</p>"," points</p>"))
 $('#help').onclick=()=>info(L("Cruce în patru","Cruce zu viert","Four-player Cruce"),L("<p>Tu și Vlad jucați contra Marei și a lui Iris. Primiți câte 4 cărți. Fiecare poate licita o dată, mai mult decât oferta anterioară, sau poate spune pas. Câștigătorul alege tromful, fiecare mai primește 2 cărți, apoi cel care a ales începe.</p><p>În ordine descrescătoare, asul valorează 11, X valorează 10, apoi 4, 3, 2 și IX (zero). Dai culoarea cerută. Dacă nu o ai, dai tromf. Dacă nu ai nici tromf, poți da orice.</p><p>Cel mai mare tromf sau, în lipsa lui, cea mai mare carte din culoarea cerută ia levata și deschide următoarea.</p><p>Dacă deschizi cu 3 sau 4 și le ai pe ambele de aceeași culoare, anunțul automat aduce 40 la tromf sau 20 la altă culoare.</p><p>Fiecare 33 de puncte valorează 1 la scor. Dacă echipa care a licitat nu își atinge ținta, pierde valoarea licitată. Se joacă până la 15.</p>","<p>Du und Vlad spielt gegen Mara und Iris. Alle erhalten vier Karten. Jeder darf einmal höher bieten oder passen. Wer am höchsten bietet, wählt Trumpf und spielt nach zwei weiteren Karten pro Person aus. Passen alle, wird neu gegeben.</p><p>Reihenfolge und Werte · Ass 11, X 10, dann 4, 3, 2 und IX (0). Bediene die angespielte Farbe. Wenn das nicht geht, musst du trumpfen. Ohne passende Farbe und ohne Trumpf darfst du jede Karte spielen.</p><p>Der höchste Trumpf gewinnt den Stich, sonst die höchste Karte der angespielten Farbe. Wer den Stich gewinnt, spielt als Nächstes aus.</p><p>Spielst du mit 3 und 4 derselben Farbe eine davon zum Stich aus, meldet das Spiel automatisch 40 Punkte bei Trumpf oder sonst 20.</p><p>Je 33 Kartenpunkte zählt ein Spielpunkt. Gebote von 1, 2 oder 3 verlangen 33, 66 oder 99 Punkte. Verfehlt das Team sein Gebot, wird dieses abgezogen. Wer zuerst 15 erreicht und führt, gewinnt.</p>","<p>You and Vlad play against Mara and Iris. Everyone gets four cards. Each player can bid higher once or pass. The highest bidder chooses trumps and leads after everyone receives two more cards. If everyone passes, deal again.</p><p>Rank and value · ace 11, X 10, then 4, 3, 2 and IX (zero). Follow the suit led. If you cannot, play a trump. If you have neither, play any card.</p><p>The highest trump wins the trick. Otherwise the highest card of the suit led wins. The winner leads next.</p><p>If you hold 3 and 4 of the same suit and lead either one, the game automatically awards 40 points for trumps or 20 for another suit.</p><p>Every 33 card points earns one game point. Bids of 1, 2 or 3 require 33, 66 or 99 points. Missing a bid costs your team the bid amount. Reach 15 with a lead to win.</p>"))
 draw()
}
return {open,stop:()=>clearTimeout(clock)}
})()
