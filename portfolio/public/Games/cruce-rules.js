// Pure rules shared by local play and the authoritative multiplayer server.
function cruceRules(initial=null, randomIndex=n=>Math.floor(Math.random()*n), bothTeams=false){
let q=initial
const colors=[0,1,2,3],points=[0,2,3,4,10,11]
const color=c=>Math.floor(c/6),pts=c=>points[c%6],sum=cards=>cards.reduce((n,c)=>n+pts(c),0)
const targetScore=21
function matchWon(){
 return Math.max(...q.score)>=targetScore&&q.score[0]!==q.score[1]
}
function deal(reset=false){
 const deck=Array.from({length:24},(_,i)=>i)
 for(let i=23;i;i--){const j=randomIndex(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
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
   if(bothTeams||q.turn%2===0){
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

function allowed(n){
 if(!Number.isInteger(n))return false
 if(q.phase==='bid')return n===0||(n>q.bid&&n<=3)
 if(q.phase==='choose')return q.hands[q.turn].some(c=>color(c)===n)
 if(q.phase==='play')return n>=24?offers().includes(n-24):legal().includes(n)
 return false
}
return {get state(){return q},deal,pick,robot,allowed,legal,offers,opening,matchWon}
}
if(typeof module!=='undefined')module.exports=cruceRules
