const blackjackHelp=$('#help').onclick,blackjackStats=$('#stats').onclick
let timer,mode='holdem'
try{p=JSON.parse(gameStorage.onyxPoker);mode=route}catch{}
mode=route
function face(c,hidden=false,animate=false){
 const r=['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][rank(c)],s=suits[Math.floor(c/13)]
 const corner='<i>'+r+'<br>'+s+'</i>'
 return '<div class="card '+(hidden?'back':'♥♦'.includes(s)?'red':'')+'" style="--a:0deg;'+(animate?'':'animation:none')+'">'+(hidden?'<span>♠</span>':corner+corner+'<strong>'+s+'</strong>')+'</div>'
}
function person(s,deal){
 const reveal=s.id===0||p.done&&!s.fold&&live().length>1
 const status=s.fold?term(s.action):p.done&&p.awards[s.id]?'Pot · '+fmt(p.awards[s.id]):s.score?label(s.score):[term(s.action),s.bet||''].join(' ')
 return '<div id="seat'+s.id+'" class="person '+(s.fold?'folded':s.id===p.actor||p.awards?.[s.id]?'active':'')+'"><div class="pair">'+s.cards.map(c=>face(c,!reveal,deal)).join('')+'</div><div class="identity">'+(p.button===s.id?'<em>D</em>':'')+names[s.id]+'<b>'+fmt(s.stack)+'</b></div><div class="status">'+status+'</div></div>'
}
function move(name,fn,primary=false){
 const el=document.createElement('button');el.textContent=term(name);el.className=primary?'primary':''
 el.onclick=()=>{unlock();fn()};$('#moves').append(el)
}
function raiseDialog(o,submit=play){
 info(L("Mărește la","Erhöhen auf","Raise to"),L("<output id=\"raiseAmount\"></output><input type=\"range\" id=\"amount\" aria-label=\"Miza totală\" min=\"","<output id=\"raiseAmount\"></output><input type=\"range\" id=\"amount\" aria-label=\"Gesamteinsatz\" min=\"","<output id=\"raiseAmount\"></output><input type=\"range\" id=\"amount\" aria-label=\"Total bet\" min=\"")+o.min+'" max="'+o.max+'" value="'+o.min+L("\"><div class=\"row\"><button id=\"half\">½ Pot</button><button id=\"all\">All-in</button></div><button id=\"confirm\">Confirmă</button>","\"><div class=\"row\"><button id=\"half\">½ Pot</button><button id=\"all\">All-in</button></div><button id=\"confirm\">Bestätigen</button>","\"><div class=\"row\"><button id=\"half\">½ Pot</button><button id=\"all\">All-in</button></div><button id=\"confirm\">Confirm</button>"))
 const d=$('dialog'),r=$('#amount')
 d.lastElementChild.textContent=L("Anulează","Abbrechen","Cancel")
 d.onclose=()=>{d.lastElementChild.textContent=L("Am înțeles","Verstanden","Got it");d.onclose=null}
 r.oninput=()=>$('#raiseAmount').textContent=fmt(+r.value)+L(" fise"," Chips"," chips");r.oninput()
 $('#half').onclick=()=>{r.value=p.high+Math.ceil((pot()+o.call)/2);r.oninput()}
 $('#all').onclick=()=>{r.value=o.max;r.oninput()}
 $('#confirm').onclick=()=>{d.close();submit(+r.value)}
}
function play(target){
 const id=p.actor,old=pot()
 act(target);drawTable()
 if(pot()>old){clink(0);transfer($('#seat'+id+' .identity'),$('#pool'),2)}
 else if(target==='fold')slide()
 if(p.done){
  const n=p.number
  later(()=>{if(mode==='holdem'&&p.done&&n===p.number){
   p.awards.forEach((v,i)=>{if(v)transfer($('#pool'),$('#seat'+i+' .identity'),3)});clink(0)
  }},450)
 }
}
function nextStreet(){
 street();slide();drawTable('street')
 if(p.done){p.awards.forEach((v,i)=>{if(v)transfer($('#pool'),$('#seat'+i+' .identity'),3)});clink(.35)}
}
function drawTable(event){
 clearTimeout(timer)
 try{gameStorage.onyxPoker=JSON.stringify(p)}catch{}
 const hero=p.seats[0],deal=event==='deal'
 if(wallet.ticket('soloPoker'))wallet.track('soloPoker',wallet.ticket('soloPoker').token,hero.stack)
 $('#stats').onclick=()=>info('Texas Hold’em','<p>'+L('Mâini încheiate','Gespielte Hände','Completed hands')+' · '+(p.number-Number(!p.done))+'</p><p>'+L('Mâini pe profit','Hände mit Gewinn','Profitable hands')+' · '+p.won+'</p><p>'+L('Fise','Chips','Chips')+' · '+fmt(hero.stack)+'</p>')
 $('#bots').innerHTML=p.seats.slice(1).map(s=>person(s,deal)).join('')
 $('#hero').innerHTML=person(hero,deal)
 $('.stage').textContent=p.done?L("Rezultat","Ergebnis","Result"):['Pre-flop','Flop','Turn','River'][p.street]
 $('#board').innerHTML=Array.from({length:5},(_,i)=>i<p.board.length?face(p.board[i],false,event==='street'&&(p.street===1||i===p.board.length-1)):'<div class="slot"></div>').join('')
 $('#pool').innerHTML='<span class="disc"></span> Pot · '+fmt(pot())
 $('#number').textContent=L("Mâna ","Hand ","Hand ")+p.number
 $('#moves').replaceChildren()
 const msg=$('#notice')
 if(p.done){
  const winners=p.seats.filter(s=>p.awards[s.id])
  msg.textContent=(p.over?(hero.stack?L("Ai câștigat turneul! ","Du hast das Turnier gewonnen! ","You won the tournament! "):L("Ai fost eliminat. ","Du bist ausgeschieden. ","You’re out. ")):'')+winners.map(s=>names[s.id]+' · '+(s.score?label(s.score):L("fără confruntare","ohne Showdown","uncontested"))).join(' / ')
  if(!p.over)move(L("Mână nouă","Nächste Hand","Next hand"),()=>{startFX();newHand();slide();drawTable('deal')},true)
  move(L("Retrage","Auszahlen","Cash out")+' '+fmt(hero.stack),onlineCards.finishSolo,p.over)
 }else if(p.actor===0){
  const o=options(hero)
  msg.textContent=p.street?label(best([...hero.cards,...p.board])):L("Rândul tău","Du bist am Zug","Your turn")
  move('Fold',()=>play('fold'))
  move(o.call?(o.call===hero.stack?'All-in ':'Call ')+fmt(o.call):'Check',()=>play('call'),true)
  if(o.raise)move(o.max===o.min?'All-in '+fmt(o.max):p.high?'Raise':'Bet',()=>o.max===o.min?play(o.max):raiseDialog(o))
 }else{
  msg.textContent=p.actor===-1?L("Se împart cărțile…","Karten werden verteilt…","Dealing…"):names[p.actor]+L(" se gândește…"," überlegt…"," is thinking…")
  timer=setTimeout(()=>p.actor===-1?nextStreet():play(bot()),650)
 }
}
function selectGame(){
 clearTimeout(timer);startFX()
 cruce.stop();document.body.classList.toggle('cross',mode==='cruce')
 const poker=mode==='holdem'
 document.body.classList.toggle('poker',poker)
 $('#games').value=mode
 try{gameStorage.onyxGame=mode}catch{}
 if(mode==='jack'){openJack();return}
 if(mode==='cruce'){document.title='Onyx • Cruce';cruce.open();return}
 document.title=poker?'Onyx • Texas Hold’em':'Onyx • Blackjack'
 $('#help').onclick=poker?()=>info('Texas Hold’em',L("<p>Toți încep cu aceeași sumă, între 10 și 1.000 de fise. Poți retrage fisele între mâini. Câștigi turneul când aduni toate fisele. D marchează dealerul. SB și BB sunt mize obligatorii de 5 și 10.</p><p>Formează cea mai bună mână de cinci cărți folosind oricare dintre cele două proprii și cele cinci comune. Pe masă apar trei cărți la flop, apoi câte una la turn și river.</p><p>Renunță încheie mâna pentru tine. Pas continuă gratuit. Plătește acoperă diferența. Pariază sau Mărește stabilește suma totală pentru etapa curentă. All-in pune în joc toate fisele rămase.</p><p>În ordine crescătoare · carte mare, pereche, două perechi, trei de un fel, chintă, culoare, full house, careu, chintă de culoare.</p><p>La egalitate, potul se împarte. La all-in poți câștiga doar partea acoperită de fisele tale.</p>","<p>Alle starten mit demselben Betrag von 10 bis 1.000 Chips. Zwischen den Händen kannst du auszahlen. Wer alle Chips sammelt, gewinnt. D markiert den Dealer. Die Pflichteinsätze SB und BB betragen 5 und 10.</p><p>Bilde die beste Hand aus fünf der sieben Karten. Du kannst beide eigenen Karten, eine oder keine nutzen. Auf den Flop mit drei Gemeinschaftskarten folgen Turn und River mit je einer Karte.</p><p>Passen gibt die Hand auf. Schieben kostet nichts. Mitgehen gleicht den Einsatz aus. Setzen oder Erhöhen legt den Gesamteinsatz dieser Setzrunde fest. All-in setzt alle übrigen Chips. Bei Gleichstand wird der Pot geteilt. Bei einem All-in kannst du nur den gedeckten Anteil gewinnen.</p><p>Von schwach nach stark · höchste Karte, ein Paar, zwei Paare, Drilling, Straße, Flush, Full House, Vierling, Straight Flush. Der höchste Straight Flush ist der Royal Flush.</p>","<p>All players start with equal stacks of 10 to 1,000 chips. Cash out between hands or win all chips to win the tournament. D marks the dealer. The small and big blinds (SB and BB) are forced bets of 5 and 10.</p><p>Make the best five-card hand using any of your two cards and the five shared cards. The flop reveals three shared cards, then the turn and river reveal one each.</p><p>Fold gives up your hand. Check costs nothing. Call matches the bet. Bet or Raise sets your total for the current betting round. All-in commits your remaining chips. Ties split the pot. An all-in player can only win the portion they covered.</p><p>Weakest to strongest · high card, one pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush. The highest straight flush is a royal flush.</p>")):blackjackHelp
 $('#stats').onclick=blackjackStats
 const help=$('#help').onclick
 $('#help').onclick=()=>{
  help()
  if(wallet.ticket(route)||document.body.classList.contains('inLobby')){
   const el=$('#info p')
   if(poker)el.textContent=onlineCards.rules()+' · D = Dealer · SB = 5 · BB = 10'
   else $('#info').insertAdjacentHTML('afterbegin','<p>'+onlineCards.rules()+'</p>')
  }
 }
 rooms.mount()
}
$('#games').onchange=e=>location.assign(gameURL(e.target.value))
onyxPrivacy.mount(selectGame)
