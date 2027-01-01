const names=typeof module!=="undefined"?[]:[L("Tu","Du","You"),'Mara','Vlad','Iris']
const ranks=typeof module!=="undefined"?[]:[L("Carte mare","Höchste Karte","High card"),L("O pereche","Ein Paar","One pair"),L("Două perechi","Zwei Paare","Two pair"),L("Trei de un fel","Drilling","Three of a kind"),L("Chintă","Straße","Straight"),L("Culoare","Flush","Flush"),L('Full house','Full House','Full house'),L("Careu","Vierling","Four of a kind"),L("Chintă de culoare","Straight Flush","Straight flush")]
const value=c=>(c%13||13)+1
function evaluate(cards){
 const values=cards.map(value).sort((a,b)=>b-a)
 const unique=[...new Set(values)]
 const groups=unique.map(v=>[v,values.filter(x=>x===v).length]).sort((a,b)=>b[1]-a[1]||b[0]-a[0])
 const [a,b]=groups
 const flush=cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13))
 const straight=unique.length===5?(values[0]-values[4]===4?values[0]:values.join()==='14,5,4,3,2'?5:0):0
 const kind=flush&&straight?8:a[1]===4?7:a[1]===3&&b[1]===2?6:flush?5:straight?4:a[1]===3?3:b[1]===2?2:a[1]===2?1:0
 const keys=straight?[straight]:groups.map(x=>x[0])
 return Array.from({length:5},(_,i)=>keys[i]||0).reduce((s,n)=>s*15+n,kind)
}
function best(cards){
 if(cards.length===5)return evaluate(cards)
 let score=0
 for(let i=0;i<cards.length;i++)score=Math.max(score,best(cards.filter((_,k)=>i!==k)))
 return score
}
const category=s=>Math.floor(s/15**5)
const label=s=>category(s)===8&&Math.floor(s/15**4)%15===14?L("Chintă royală","Royal Flush","Royal flush"):ranks[category(s)]
let p
const live=()=>p.seats.filter(s=>!s.fold)
const able=()=>live().filter(s=>s.stack>0)
const pot=()=>p.seats.reduce((n,s)=>n+s.total,0)
function next(i,test){
 for(let k=1;k<=4;k++){const s=p.seats[(i+k)%4];if(test(s))return s.id}
 return -1
}
function pay(s,n){
 n=Math.min(n,s.stack);s.stack-=n;s.total+=n;s.bet+=n
}
function newHand(reset=false,random=Math.random,buyIn=1000){
 const stacks=reset?Array(4).fill(buyIn):p.seats.map(s=>s.stack)
 const prev=reset?3:p.button
 p={number:reset?1:p.number+1,won:reset?0:p.won,board:[],street:0,high:10,min:10,done:false,
 seats:stacks.map((stack,id)=>({id,stack,fold:!stack,bet:0,total:0,acted:null,cards:[],action:stack?'':'Eliminat'})),
 deck:Array.from({length:52},(_,i)=>i)}
 for(let i=51;i;i--){let j=Math.floor(random()*(i+1));[p.deck[i],p.deck[j]]=[p.deck[j],p.deck[i]]}
 for(const s of live())s.cards=[p.deck.pop(),p.deck.pop()]
 p.button=next(prev,s=>!s.fold)
 let sb=live().length===2?p.button:next(p.button,s=>!s.fold)
 let bb=next(sb,s=>!s.fold)
 pay(p.seats[sb],5);pay(p.seats[bb],10)
 p.seats[sb].action='SB';p.seats[bb].action='BB'
 advance(bb)
}
function advance(i){
 if(live().length===1)return payout()
 const active=able()
 if(active.length===1)p.high=Math.max(...live().map(s=>s.bet))
 p.actor=next(i,s=>!s.fold&&s.stack>0&&(s.bet<p.high||active.length>1&&s.acted===null))
 if(p.actor===-1&&p.street===3)payout()
}
function street(){
 p.street++;p.high=0;p.min=10
 p.board.push(...p.deck.splice(0,p.street===1?3:1))
 for(const s of live()){s.bet=0;s.acted=null;s.action=s.stack?'':'All-in'}
 advance(p.button)
}
function options(s){
 const call=Math.min(s.stack,p.high-s.bet),max=s.stack+s.bet
 const min=Math.min(max,p.high+p.min)
 return {call,max,min,raise:max>p.high&&able().length>1&&(s.acted===null||p.high-s.acted>=p.min)}
}
function act(target){
 const s=p.seats[p.actor],o=options(s)
 if(target==='fold'){s.fold=true;s.action='Fold'}
 else{
  const raise=typeof target==='number'&&o.raise&&target>=o.min&&target<=o.max
  if(raise){p.min=Math.max(p.min,target-p.high);p.high=target}
  pay(s,p.high-s.bet);s.acted=p.high
  s.action=!s.stack?'All-in':raise?'Raise':o.call?'Call':'Check'
 }
 advance(s.id)
}
function payout(){
 // Return any unmatched amount before computing the pots.
 const [first,second]=[...p.seats].sort((a,b)=>b.total-a.total)
 const excess=first.total-second.total
 first.stack+=excess;first.total-=excess;first.bet=Math.max(0,first.bet-excess)
 p.done=true;p.actor=-1;p.awards=[0,0,0,0]
 const players=live()
 if(players.length===1)p.awards[players[0].id]=pot()
 else{
  for(const s of players)s.score=best([...s.cards,...p.board])
  let last=0
  for(const cap of [...new Set(p.seats.map(s=>s.total))].sort((a,b)=>a-b)){
   const size=(cap-last)*p.seats.filter(s=>s.total>=cap).length;last=cap
   if(!size)continue
   const eligible=players.filter(s=>s.total>=cap)
   const top=Math.max(...eligible.map(s=>s.score))
   const winners=eligible.filter(s=>s.score===top).sort((a,b)=>(a.id-p.button+3)%4-(b.id-p.button+3)%4)
   winners.forEach((s,i)=>p.awards[s.id]+=Math.floor(size/winners.length)+(i<size%winners.length?1:0))
  }
 }
 for(const s of p.seats)s.stack+=p.awards[s.id]
 if(p.awards[0]>p.seats[0].total)p.won++
 p.over=!p.seats[0].stack||p.seats.slice(1).every(s=>!s.stack)
}
function bot(){
 const s=p.seats[p.actor],o=options(s),[a,b]=s.cards.map(value)
 const strength=p.street?Math.min(.94,.15+category(best([...s.cards,...p.board]))*.18+Math.max(a,b)/100):a===b?.68:(a+b)/40
 const price=o.call/(pot()+o.call)
 if(o.call&&Math.random()>.43+strength-price*.85-(o.call>150?.15:0))return 'fold'
 if(o.raise&&Math.random()<strength*.38)return Math.min(o.max,Math.max(o.min,p.high+Math.ceil(pot()/20)*10))
 return 'call'
}

// The synchronous room transaction binds one hand at a time. Never expose the deck.
if(typeof module!=='undefined')module.exports=function pokerHand(state,random){
 p=state
 return {
  deal(){newHand(false,random);return p},
  move(target){
   if(p.actor===-1){if(target!==undefined)return false;street();return true}
   const o=options(p.seats[p.actor])
   if(target===undefined)target=bot()
   if(!['call','fold'].includes(target)&&!(Number.isSafeInteger(target)&&o.raise&&target>=o.min&&target<=o.max))return false
   act(target)
   return true
  }
 }
}
