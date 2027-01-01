'use strict'
const {randomInt}=require('node:crypto')
const pokerHand=require('./public/Games/poker')
const random=()=>randomInt(2**32)/2**32
function score(cards){
 let sum=0,ace=false
 for(const c of cards){sum+=Math.min(c%13+1,10);if(c%13===0)ace=true}
 return sum+(ace&&sum<=11?10:0)
}
function blackjack(stacks,number){
 const deck=Array.from({length:52},(_,i)=>i)
 for(let i=51;i;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
 const hand=()=>[deck.pop(),deck.pop()]
 const dealer=hand()
 const seats=stacks.map((stack,id)=>{
  const bet=stack>=10?10:0,cards=bet?hand():[]
  return {id,stack:stack-bet,bet,cards,stood:!bet||score(cards)===21||score(dealer)===21}
 })
 const q={number,seats,deck,dealer,done:false}
 advance(q)
 return q
}
function advance(q){
 q.actor=q.seats.findIndex(s=>!s.stood)
 if(q.actor>=0)return
 const dealer=q.dealer
 if(score(dealer)<17&&q.seats.some(s=>s.bet&&(score(s.cards)<21||s.cards.length>2&&score(s.cards)===21)))return
 const d=score(dealer),natural=d===21&&dealer.length===2
 for(const s of q.seats){
  const n=score(s.cards),bj=n===21&&s.cards.length===2
  s.net=!s.bet?0:bj?(natural?0:s.bet*1.5):natural||n>21?-s.bet:d>21||n>d?s.bet:n===d?0:-s.bet
  s.stack+=s.bet+s.net
 }
 q.done=true
}
function bjMove(q,n){
 if(q.actor===-1){
  if(n!==undefined)return false
  q.dealer.push(q.deck.pop())
 }else{
  const s=q.seats[q.actor]
  if(n===undefined)n=score(s.cards)<17?'hit':'stand'
  if(!['hit','stand','double'].includes(n))return false
  if(n==='double'){
   if(s.cards.length!==2||s.stack<s.bet)return false
   s.stack-=s.bet;s.bet*=2
  }
  if(n!=='stand')s.cards.push(q.deck.pop())
  s.stood=n!=='hit'||score(s.cards)>=21
 }
 advance(q)
 return true
}
function engine(kind,q){
 const poker=kind==='holdem'
 function phase(){
  q.kind=kind
  q.over=q.done&&(poker?q.seats.filter(s=>s.stack>0).length<2:!q.seats.some(s=>s.stack>=10))
  q.phase=q.over?'over':q.done?'end':'play'
 }
 function deal(){
  const initial=q||{number:0,won:0,button:3,seats:Array.from({length:4},()=>({stack:200}))}
  q=poker?pokerHand(initial,random).deal():blackjack(initial.seats.map(s=>s.stack),initial.number+1)
  phase()
 }
 function pick(n){
  if(q.done){if(n!=='next'||q.over)return false;deal();return true}
  if(!(poker?pokerHand(q,random).move(n):bjMove(q,n)))return false
  phase()
  return true
 }
 return {get state(){return q},deal,pick}
}
function view(q,me){
 const {deck,...visible}=q
 if(q.kind==='bj'){
  if(!q.done&&q.actor>=0)visible.dealer=[q.dealer[0],null]
 }else{
  const showdown=q.done&&q.seats.filter(s=>!s.fold).length>1
  visible.seats=q.seats.map(s=>s.id===me||showdown&&!s.fold?s:{...s,cards:s.cards.map(()=>null)})
 }
 return visible
}
module.exports={engine,view,score}
