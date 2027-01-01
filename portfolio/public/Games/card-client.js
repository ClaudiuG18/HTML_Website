// Online tables share the invitation, reconnect, chat and break controls with Cruce.
const onlineCards=(()=>{
 let active=null
 const poker=route==='holdem'
 const cash=()=>L('Portofel','Guthaben','Wallet')+' · '+fmt(wallet.balance())
 const cashOut=L('Încasează și ieși','Auszahlen und verlassen','Cash out and leave')
 const wait=L('Așteptăm gazda','Warten auf den Host','Waiting for host')
 const nextHand=L('Mână nouă','Nächste Hand','Next hand')
 const rules=()=>L(
  '200 de fise din portofel la intrare. La ieșire revine soldul de la masă, fără mizele în joc.',
  'Beim Beitritt werden 200 Chips reserviert. Beim Verlassen erhältst du den Tischsaldo ohne laufende Einsätze zurück.',
  'Joining reserves 200 chips. Leaving returns your table balance excluding bets still in play.')+
  (poker?' · No Limit 5 / 10':L(' Miză 10. Dealerul stă la 17. Blackjack plătește 3:2.',' Einsatz 10. Dealer hält bei 17. Blackjack zahlt 3:2.',' Bet 10. Dealer stands on 17. Blackjack pays 3:2.'))
 function pause(){clearTimeout(timer);active=null;document.body.classList.remove('liveBJ')}
 function solo(){
  if(!poker){
   openBlackjack()
   return
  }
  if(p){
   if(!wallet.ticket('soloPoker'))wallet.reserve('soloPoker',{token:'legacy'},0)
   drawTable()
   return
  }
  const buyIn=Math.min(1000,Math.floor(wallet.balance()))
  $('#number').textContent=cash()
  $('#notice').textContent=L('Turneu solo · Intrare','Soloturnier · Einsatz','Solo tournament · Buy-in')+' ◉ '+fmt(Math.max(10,buyIn))
  $('#stats').onclick=()=>info('Texas Hold’em',cash())
  if(buyIn>=10)move(L('Joacă solo','Solo spielen','Play solo'),()=>{
   if(wallet.ticket('soloPoker')||wallet.balance()<buyIn)return location.reload()
   wallet.reserve('soloPoker',{token:'solo'},buyIn)
   newHand(true,Math.random,buyIn);drawTable('deal')
  },true)
  else move(L('Portofel','Guthaben','Wallet'),()=>location.assign('/Games?lang='+locale))
 }
 function finishSolo(){
  const ticket=wallet.ticket('soloPoker')
  if(!ticket||!p.done)return
  wallet.release('soloPoker',ticket.token,p.seats[0].stack)
  try{localStorage.removeItem('onyxPoker')}catch{}
  location.reload()
 }
 function render(v,name,portrait){
  const q=v.game,me=v.me,hero=q.seats[me],host=v.host===me
  const old=active
  active=v
  if(old&&old.game.number!==q.number)slide()
  if(old?.game.actor!==me&&q.actor===me)clink(0)
  if(q.done&&!old?.game.done&&(poker?q.awards[me]>0:hero.net>0)){clink(.12);clink(.25)}
  const moves=poker?$('#moves'):$('#onlineBJ')
  moves.replaceChildren()
  const card=c=>face(c,c===null,false)
  let result=''
  if(poker){
   p=q
   const player=s=>{
    const won=q.awards?.[s.id]||0
    return '<div class="person '+(s.fold?'folded':s.id===q.actor?'active':'')+'"><div class="pair">'+s.cards.map(card).join('')+
     '</div><div class="identity">'+portrait(s.id)+(q.button===s.id?'<em>D</em>':'')+name(s.id)+'<b>'+fmt(s.stack)+'</b></div><div class="status">'+
     (won?'+'+fmt(won):term(s.action)+(s.bet?' · '+fmt(s.bet):''))+'</div></div>'
   }
   $('#hero').innerHTML=player(hero)
   $('#bots').innerHTML=[1,2,3].map(i=>player(q.seats[(me+i)%4])).join('')
   $('.stage').textContent=['Pre-flop','Flop','Turn','River'][q.street]
   $('#board').innerHTML=Array.from({length:5},(_,i)=>i<q.board.length?card(q.board[i]):'<div class="slot"></div>').join('')
   $('#pool').textContent='Pot · '+fmt(pot())
   $('#number').textContent='#'+q.number+' · '+cash()
   if(q.done)result=q.seats.filter(s=>q.awards[s.id]).map(s=>name(s.id)+' +'+fmt(q.awards[s.id])+(s.score?' · '+label(s.score):'')).join(' / ')
  }else{
   document.body.classList.add('liveBJ')
   moves.hidden=false
   const row=cards=>'<div class="cardsBJ">'+cards.map(card).join('')+'</div>'
   const seat=s=>'<div class="boxBJ '+(s.id===q.actor?'playingBJ':'')+'"><strong>'+portrait(s.id)+name(s.id)+' · ◉ '+fmt(s.stack)+'</strong>'+row(s.cards)+
    '<div>'+(s.bet?score(s.cards)+' · '+(q.done?(s.net>0?'+':'')+fmt(s.net):L('Miză','Einsatz','Bet')+' '+s.bet):'—')+'</div></div>'
   moves.innerHTML='<strong>Dealer · '+score(q.dealer.filter(c=>c!==null))+'</strong>'+row(q.dealer)+
    '<div class="otherBJ">'+[1,2,3].map(i=>seat(q.seats[(me+i)%4])).join('')+'</div>'+seat(hero)+'<div id="bjText" role="status"></div><div id="bjMoves"></div>'
   result=!hero.bet?L('Fise insuficiente','Zu wenig Chips','Insufficient chips'):hero.net>0?L('Ai câștigat','Gewonnen','You win')+' +'+hero.net:hero.net===0?L('Egalitate','Unentschieden','Push'):L('Ai pierdut','Verloren','You lost')+' '+hero.net
  }
  const msg=poker?$('#notice'):$('#bjText')
  const add=(text,action,primary=false)=>{
   const b=document.createElement('button')
   b.textContent=text;b.className=primary?'primary':''
   b.onclick=()=>{if(active!==v)return;unlock();if(typeof action==='function')action();else rooms.play(action)}
   ;(poker?moves:$('#bjMoves')).append(b)
  }
  $('#stats').onclick=()=>info(cash(),'<p>'+rules()+'</p><p>#'+q.number+' · '+name(me)+' · ◉ '+fmt(hero.stack)+'</p>')
  $('#exitRoom').textContent=cashOut
  $('#exitRoom').title=rules()
  if(v.pause){msg.textContent=L('Pauză','Pause','Paused');return}
  if(q.done){
   msg.textContent=result+(q.over?' · '+L('Final','Ende','Game over'):host?'':' · '+wait)
   if(host&&!q.over)add(nextHand,'next',true)
   if(q.over||hero.stack<(poker?1:10))add(cashOut,()=>$('#exitRoom').click(),true)
  }else if(q.actor!==me){
   msg.textContent=(q.actor<0?'Dealer':name(q.actor))+' …'
  }else{
   msg.textContent=L('Rândul tău','Du bist am Zug','Your turn')
   if(poker){
    const o=options(hero)
    if(q.street)msg.textContent+=' · '+label(best([...hero.cards,...q.board]))
    add(term('Fold'),'fold')
    add(o.call?term('Call')+' '+fmt(o.call):term('Check'),'call',true)
    if(o.raise)add(o.max===o.min?'All-in '+fmt(o.max):term(q.high?'Raise':'Bet'),o.max===o.min?o.max:()=>raiseDialog(o,n=>{
     if(active?.game?.actor===me&&active.game.number===q.number&&active.game.street===q.street&&!active.pause)rooms.play(n)
    }))
   }else{
    add(L('Carte','Ziehen','Hit'),'hit',true)
    add(L('Stai','Halten','Stand'),'stand')
    if(hero.cards.length===2&&hero.stack>=hero.bet)add(L('Dublează','Verdoppeln','Double'),'double')
   }
  }
 }
 return {rules,render,pause,solo,finishSolo}
})()
