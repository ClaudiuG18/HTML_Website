const $=q=>document.querySelector(q), fmt=n=>n.toLocaleString(locale),rank=c=>c%13, suits='♠♥♦♣'
function score(cards){
 let sum=0,aces=0
 for(const c of cards){sum+=Math.min(10,rank(c)+1);if(!rank(c))aces++}
 return sum+(aces&&sum<=11?10:0)
}
let g
try{g=JSON.parse(localStorage.onyx1)}catch{}
let priorBJ
function openBlackjack(){
 priorBJ=Math.floor(wallet.balance())
 if(!g)g={phase:'edit',p:[],d:[],w:0,l:0,t:0,base:50,bet:0}
 g.bank=priorBJ
 g.base=Math.min(g.base||50,g.bank)
 if(!g.bank&&g.phase==='edit'){g.phase='end';g.msg=''}
 render()
 if(g.phase==='dealer')setTimeout(turn,510)
}
function fresh(){if(wallet.balance()<1)wallet.adjust(1000);g=null;openBlackjack()}
function deal(){
 startFX()
 g.bet=g.base;g.bank-=g.bet
 g.deck=Array.from({length:52},(_,i)=>i)
 for(let i=51;i;i--){let j=Math.floor(Math.random()*(i+1));[g.deck[i],g.deck[j]]=[g.deck[j],g.deck[i]]}
 const draw=()=>g.deck.pop()
 g.p=[draw(),draw()];g.d=[draw(),draw()];g.phase='play'
 let p=score(g.p),d=score(g.d)
 if(p===21||d===21)return finish(p===d?0:p===21?1.5:-1,p===d?'Egalitate':p===21?'Blackjack!':'Blackjack la dealer',true)
 render();placeChips()
}
function finish(mult,title,initial=false){
 g.bank+=g.bet*(1+mult);g[mult>0?'w':mult<0?'l':'t']++
 g.phase='end';g.msg=title+(mult?'  '+(mult>0?'+':'−')+fmt(Math.abs(mult*g.bet)):'')
 g.base=Math.min(g.base,g.bank);render()
 if(initial)placeChips(true)
 settle(mult,initial?740:300)
}
function hit(double=false){
 if(double){g.bank-=g.bet;g.bet*=2;transfer($("#bank"),$("#pile"),3);clink(.32)}
 slide()
 g.p.push(g.deck.pop())
 if(score(g.p)>21)return finish(-1,'Ai depășit 21')
 if(double||score(g.p)===21)return stand()
 render()
}
function stand(){if(g.phase==='play')slide(.09);g.phase='dealer';render();setTimeout(turn,510)}
function turn(){
 let d=score(g.d),p=score(g.p)
 if(d<17){slide();g.d.push(g.deck.pop());stand();return}
 if(d>21||p>d)finish(1,'Ai câștigat!')
 else if(p===d)finish(0,'Egalitate')
 else finish(-1,'Dealerul câștigă')
}
function hand(id,cards,hide){
 let el=$(id);el.style.setProperty('--over','calc(var(--w) * '+(cards.length<=3?-.17:1.8/(cards.length-1)-1)+')')
 el.replaceChildren()
 cards.forEach((c,i)=>{
 let r=['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][rank(c)],s=suits[Math.floor(c/13)],back=hide&&i===1
 let item=document.createElement('div')
 item.className='card '+(back?'back':'♥♦'.includes(s)?'red':'')
 item.style.setProperty('--a',((i-(cards.length-1)/2)*Math.min(5,15/cards.length))+'deg')
 let corner='<i>'+r+'<br>'+s+'</i>'
 item.innerHTML=back?'<span>♠</span>':corner+corner+'<strong>'+s+'</strong>'
 item.setAttribute('aria-label',back?L("Carte ascunsă","Verdeckte Karte","Hidden card"):r+s)
 if(el.dataset.last?.split(',')[i]===(back?'?':String(c))&&el.dataset.n===String(g.w+g.l+g.t-(g.phase==='end'?1:0)))item.style.animation='none'
 el.append(item)
 })
 el.dataset.last=hide?cards[0]+',?':cards.join(',');el.dataset.n=g.w+g.l+g.t-(g.phase==='end'?1:0)
}
function button(label,fn,cls='',disabled=false,path=''){
 const b=document.createElement('button');b.innerHTML=(path?'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>':'')+label;b.onclick=()=>{unlock();fn()};b.className=cls;b.disabled=disabled;$('#buttons').append(b);return b
}
function render(){
 wallet.adjust(g.bank-priorBJ)
 priorBJ=g.bank=Math.floor(wallet.balance())
 showPile()
 try{localStorage.onyx1=JSON.stringify(g)}catch{}
 const playing=g.phase==='play',end=g.phase==='end',edit=g.phase==='edit'
 hand('#dealer',g.d,playing);hand('#player',g.p,false)
 $('#ds').textContent=score(playing?g.d.slice(0,1):g.d);$('#ps').textContent=score(g.p)
 $('#bank').textContent=fmt(g.bank);$('#bet').textContent=fmt(edit?g.base:g.bet)
 $('#round').textContent=String(g.w+g.l+g.t+(playing||g.phase==='dealer'?1:0)).padStart(2,'0')
 $('#message').textContent=playing?L("Rândul tău","Du bist am Zug","Your turn"):end?outcome(g.msg):edit?L("Alege miza","Einsatz wählen","Choose your bet"):L("Joacă dealerul…","Der Dealer spielt…","Dealer’s turn…")
 $('#buttons').replaceChildren()
 if(playing){
 button(L("Carte","Ziehen","Hit"),()=>hit(),'primary',false,'M12 4V20M4 12H20')
 button(L("Stai","Halten","Stand"),stand,'',false,'M4 12H20')
 button(L("Dublează","Verdoppeln","Double"),()=>hit(true),'',g.p.length!==2||g.bank<g.bet,'M3 8L10 16M3 16L10 8M14 8Q17 4 21 8Q23 11 14 17H22')
 }else if(end){
 if(!g.bank)button(L("Reîncepe cu 1.000","Mit 1.000 neu starten","Restart with 1,000"),fresh,'primary')
 else{button(L("Schimbă miza","Einsatz ändern","Change bet"),()=>{g.phase='edit';render()});button(L("Rundă nouă","Neue Runde","New round"),deal,'primary')}
 }else if(edit){
 ;[10,25,50,100,250].filter(n=>n<g.bank).concat(g.bank).forEach((n,i)=>{
 let b=button(n===g.bank?'Max':n,()=>{g.base=n;deal()},'chip')
 b.style.setProperty('--c',['#34639b','#a33242','#23735c','#704291','#21313b','#a16621'][i])
 b.title=L("Joacă pentru ","Einsatz ","Bet ")+fmt(n)
 })
 }
}
function info(title,body){$('h2').textContent=title;$('#info').innerHTML=body;$('dialog').showModal()}
$('#help').onclick=()=>info(L("Cum joci","Spielregeln","How to play"),L("<p>Apropie-te de 21 fără să depășești. Figurile valorează 10, iar asul 1 sau 11. Fiecare rundă începe cu un pachet amestecat de 52 de cărți.</p><p><b>Carte</b> îți mai dă o carte. <b>Stai</b> încheie tura. <b>Dublează</b> dublează miza și îți dă o singură carte, doar la început și dacă ai suficiente fise.</p><p>Dealerul stă la orice 17. Blackjack din două cărți plătește 3 la 2, celelalte victorii 1 la 1. La egalitate primești miza înapoi.</p><p>Începi cu 1.000 de fise virtuale și o miză de 50. După rundă, alege o fisă pentru a începe imediat cu altă miză. Max pune în joc tot soldul.</p>","<p>Komme möglichst nahe an 21. Wer mehr hat, verliert. Bildkarten zählen 10, Asse 1 oder 11. Jede Runde beginnt mit 52 frisch gemischten Karten.</p><p>Ziehen gibt dir eine Karte. Halten beendet deinen Zug. Mit Verdoppeln setzt du noch einmal denselben Betrag und erhältst genau eine Karte. Das geht nur mit den ersten beiden Karten und genügend Chips.</p><p>Der Dealer hält bei jeder 17. Ein Blackjack mit zwei Karten zahlt 3 zu 2, ein normaler Sieg 1 zu 1. Bei Gleichstand erhältst du deinen Einsatz zurück.</p><p>Du startest mit 1.000 virtuellen Chips und setzt zunächst 50. Nach der Runde startet ein Klick auf einen Chip sofort die nächste Runde. Max setzt alle Chips.</p>","<p>Get as close to 21 as possible. Go over and you lose. Face cards count as 10, aces as 1 or 11. Each round starts with a freshly shuffled 52-card deck.</p><p>Hit draws a card. Stand ends your turn. Double adds an equal bet and draws exactly one card. You can only double on your first two cards with enough chips.</p><p>The dealer stands on all 17s. Two-card blackjack pays 3 to 2. Other wins pay 1 to 1. A tie returns your bet.</p><p>You start with 1,000 virtual chips and a bet of 50. After a round, selecting a chip starts the next round immediately. Max bets your entire balance.</p>"))
$('#stats').onclick=()=>info(L("Statistici","Statistik","Statistics"),L("<p>Runde câștigate · ","<p>Gewonnene Runden · ","<p>Rounds won · ")+g.w+L("</p><p>Runde pierdute · ","</p><p>Verlorene Runden · ","</p><p>Rounds lost · ")+g.l+L("</p><p>Egalități · ","</p><p>Unentschieden · ","</p><p>Ties · ")+g.t+L("</p><p>Rezultat net · ","</p><p>Nettogewinn · ","</p><p>Net result · ")+fmt(g.bank+(['play','dealer'].includes(g.phase)?g.bet:0)-1000)+L(" fise</p>"," Chips</p>"," chips</p>"))
// EFFECTS
let ctx,output,noise,enabled=true
try{enabled=localStorage.onyxSound!=='off'}catch{}
function unlock(){
 if(!enabled)return
 try{
  if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)()
   output=ctx.createGain();output.connect(ctx.destination)
   noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.25),ctx.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }catch{enabled=false;showSound()}
}
function showSound(){
 const b=$('#sound')
 b.setAttribute('aria-pressed',String(enabled))
 b.title=enabled?L("Oprește sunetul","Ton aus","Mute"):L("Pornește sunetul","Ton an","Unmute")
 b.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z '+(enabled?'M16 9Q19 12 16 15M19 6Q25 12 19 18':'M16 9L22 15M22 9L16 15')+'"/></svg>'
}
showSound()
$('#sound').onclick=()=>{
 enabled=!enabled;unlock();showSound()
 if(output)output.gain.value=enabled?1:0
 try{localStorage.onyxSound=enabled?'on':'off'}catch{}
 if(enabled)clink(0)
}
// Short filtered noise bursts for paper and resonant impacts for ceramic chips.
function pulse(freq,delay,duration,level,paper=false){
 if(!enabled||!output||!noise)return
 const t=ctx.currentTime+delay,env=ctx.createGain()
 let src
 if(paper){
  src=ctx.createBufferSource();src.buffer=noise
  const filter=ctx.createBiquadFilter();filter.type='bandpass'
  filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(freq*.45,t+duration)
  src.connect(filter);filter.connect(env)
 }else{
  src=ctx.createOscillator();src.frequency.setValueAtTime(freq,t)
  src.frequency.exponentialRampToValueAtTime(freq*.87,t+duration);src.connect(env)
 }
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+(paper ? .012 : .002))
 env.gain.exponentialRampToValueAtTime(.0001,t+duration)
 env.connect(output);src.start(t);src.stop(t+duration)
}
function slide(t=0){pulse(4800,t,.17,.22,true);pulse(280,t+.085,.045,.06)}
function clink(t){
 const f=1670+Math.random()*230
 pulse(f,t,.054,.072);pulse(f*1.83,t,.035,.035);pulse(660,t+.018,.05,.06)
}
const palette=['#215796','#b62942','#107967','#713998','#24384a','#b87419']
function disc(){
 const el=document.createElement('span')
 el.className='disc';el.setAttribute('aria-hidden','true')
 el.style.setProperty('--ink',palette[[10,25,50,100,250,Infinity].findIndex(n=>(g?.bet||50)<=n)])
 return el
}
function showPile(count){
 const pile=$('#pile')
 pile.replaceChildren()
 const n=count??(['play','dealer'].includes(g.phase)?Math.min(6,1+Math.ceil(g.bet/25)):0)
 pile.style.visibility=n?'visible':'hidden'
 for(let i=0;i<n;i++){
  const el=disc();el.style.setProperty('--lift',-i*4+'px');pile.append(el)
 }
}
let timers=[]
function later(fn,ms){timers.push(setTimeout(fn,ms))}
function startFX(){
 timers.forEach(clearTimeout);timers=[]
 document.querySelectorAll('.fly').forEach(el=>el.remove())
}
function transfer(from,to,n){
 if(!Element.prototype.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const a=from.getBoundingClientRect(),b=to.getBoundingClientRect()
 const x=a.left+a.width/2,y=a.top+a.height/2,dx=b.left+b.width/2-x,dy=b.top+b.height/2-y
 for(let i=0;i<n;i++){
  const el=disc();el.classList.add('fly');el.style.left=x+'px';el.style.top=y+'px'
  document.body.append(el)
  const anim=el.animate([
   {transform:'scale(.64,.5)',opacity:0},
   {opacity:1,offset:.12},
   {transform:'translate('+(dx*.5+12*i)+'px,'+(dy*.5-54)+'px) rotate(155deg) scale(1.08,.8)',offset:.5},
   {opacity:1,offset:.9},
   {transform:'translate('+dx+'px,'+dy+'px) rotate(320deg) scale(.65,.52)',opacity:0}
  ],{duration:420,delay:i*49,easing:'ease-in-out',fill:'both'})
  anim.onfinish=()=>el.remove()
 }
}
function placeChips(initial=false){
 showPile(1);transfer($('#bank'),$('#pile'),3)
 for(let i=0;i<4;i++)slide(i*.075)
 clink(.35);clink(.44)
 later(()=>{if(g.phase!=='end'||initial)showPile(Math.min(6,1+Math.ceil(g.bet/25)))},410)
}
function settle(mult,ms){
 if(ms<700)showPile(3)
 later(()=>{
  transfer($('#pile'),$(mult<0?'#dealer':'#bank'),mult>0?5:3)
  showPile(0)
  if(mult<0){pulse(185,0,.2,.13);pulse(110,.09,.18,.1)}
  else{clink(.33);if(mult>0){clink(.405);clink(.49);pulse(2450,.5,.22,.035)}}
 },ms)
}

