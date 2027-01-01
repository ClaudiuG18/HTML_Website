const test=require('node:test')
const assert=require('node:assert/strict')
const rules=require('./public/Games/cruce-rules')
const {createService}=require('./cruce-rooms')
function setup(t,count){
 let time=0
 const db=createService(':memory:',()=>time)
 t.after(()=>db.close())
 const clients=[]
 for(let i=0;i<count;i++){
  const name='User'+i
  const {code,token}=db.request({op:i?'join':'create',name,code:clients[0]?.code})
  clients.push({code,token})
 }
 const send=(i,op='sync',data={})=>db.request({...clients[i],op,...data})
 const start=()=>send(0,'start',{rev:send(0).rev})
 return {clients,send,start,db,tick:n=>time+=n}
}
for(const count of [2,3,4])test(count+' players finish a match with '+(4-count)+' bots',t=>{
 const {clients,send,start,tick}=setup(t,count)
 const v=start()
 assert.equal(v.seats.filter(Boolean).length,count)
 assert.equal(send(1).me,2)
 let moves=0,takes=0
 for(let i=0;i<6000;i++){
  const views=clients.map((_,j)=>send(j))
  const host=views[0]
  for(const view of views){
   assert(!view.game.deck)
   assert(view.game.hands.slice(1).flat().every(c=>c===null))
   assert(view.game.tricks.every(trick=>trick.winner%2===0))
   assert.equal(view.game.score[0],host.game.score[view.me%2])
   assert(!JSON.stringify(view).includes(clients[0].token))
  }
  const q=host.game
  if(q.phase==='over'){assert(Math.max(...q.score)>=21);assert(moves>10&&takes>0);return}
  if(['end','pass'].includes(q.phase)){
   send(0,'play',{n:0,rev:host.rev})
  }else if(q.phase==='take'){
   takes++
   tick(4000-q.elapsed)
   assert.equal(send(0).game.phase,'take')
   tick(851)
  }else{
   const i=views.findIndex(x=>x.game.turn===0)
   if(i>=0){
    const player=views[i],game=rules(player.game)
    const n=game.robot()
    assert(game.allowed(n))
    send(i,'play',{n,rev:player.rev});moves++
   }
   tick(900)
  }
 }
 assert.fail('match stalled')
})
test('lobby, private hands, role, turn and revision checks',t=>{
 const {db,clients,send,start}=setup(t,4)
 const code=clients[0].code
 assert.throws(()=>db.request({op:'join',code,name:'Extra'}),/full/)
 assert.throws(()=>db.request({op:'sync',code,token:'invalid'}),/session/)
 assert.throws(()=>send(1,'start',{rev:send(1).rev}),/host/)
 send(0,'switch',{n:1,rev:send(0).rev})
 assert.equal(send(1).me,1)
 const {rev}=start()
 assert.throws(()=>db.request({op:'join',code,name:'Extra'}),/started/)
 assert.throws(()=>send(1,'play',{rev,n:3}),/turn/)
 assert.throws(()=>send(0,'play',{rev,n:99}),/turn/)
 const r=send(0,'play',{rev,n:3})
 assert.throws(()=>send(0,'play',{rev,n:0}),/stale/)
 const suit=Math.floor(r.game.hands[0][0]/6)
 const game=send(0,'play',{rev:r.rev,n:suit}).game
 const cards=clients.flatMap((_,i)=>send(i).game.hands[0])
 assert.equal(new Set(cards).size,24)
 const other=game.hands[0].find(c=>Math.floor(c/6)!==suit)
 if(other!=null)assert.throws(()=>send(0,'play',{rev:send(0).rev,n:other}),/turn/)
})
test('lost connection hands off to NPC, reconnect restores seat, explicit exit frees seat',t=>{
 const {send,tick,start}=setup(t,2)
 start()
 tick(25000);assert.equal(send(1).game.bids.length,0)
 tick(5100);const guest=send(1)
 assert.equal(guest.host,2);assert.equal(guest.game.bids.length,1)
 assert.equal(guest.seats[0].online,false)
 assert.equal(send(0).seats[0].online,true)
 send(1,'leave')
 assert.equal(send(0).host,0);assert.equal(send(0).seats[2],null)
 assert.throws(()=>send(1),/session/)
})
test('need a second human, names must be safe and unique, rooms expire',t=>{
 const {clients,db,start,send,tick}=setup(t,1)
 const code=clients[0].code
 assert.throws(start,/friends/)
 assert.throws(()=>db.request({op:'join',code,name:'<x>'}),/name/)
 assert.throws(()=>db.request({op:'join',code,name:'User0'}),/duplicate/)
 tick(7200001);assert.throws(()=>send(0),/missing/)
})
