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

test('each human can pause once, moves and NPCs stop, only initiator can resume',t=>{
 const {start,send,tick}=setup(t,2)
 assert.throws(()=>send(1,'pause'),/unavailable/)
 const first=start()
 const afterBid=send(0,'play',{n:1,rev:first.rev})
 assert.equal(afterBid.game.turn,1)
 tick(420)
 const paused=send(1,'pause')
 assert.equal(paused.pause.remaining,300000)
 assert.equal(paused.pause.name,'User1')
 assert.equal(paused.used,true)
 assert.equal(send(0).used,false)
 assert.throws(()=>send(0,'resume'),/unavailable/)
 assert.throws(()=>send(0,'pause'),/unavailable/)
 assert.throws(()=>send(0,'play',{n:0,rev:paused.rev}),/paused/)
 tick(299999)
 const waiting=send(0)
 assert.equal(waiting.pause.remaining,1)
 assert.equal(waiting.game.elapsed,420)
 assert.deepEqual(waiting.game.hands,first.game.hands)
 assert.deepEqual(waiting.game.bids,[1])
 assert.equal(waiting.seats[2].online,true)
 tick(1)
 const released=send(0)
 assert.equal(released.pause,null)
 assert.equal(released.game.elapsed,420)
 assert.equal(released.game.turn,1)
 assert.throws(()=>send(1,'pause'),/unavailable/)
 tick(431)
 assert.equal(send(0).game.bids.length,2)
 send(0,'pause')
 tick(1234)
 assert.equal(send(0,'resume').pause,null)
 assert.throws(()=>send(0,'pause'),/unavailable/)
})
test('holding a completed trick preserves time left and does not award points twice',t=>{
 const {start,send,tick}=setup(t,4)
 let v=start()
 for(let n=0;n<16&&v.game.phase!=='take';n++){
  const i=[0,2,1,3].indexOf(v.game.turn),p=send(i)
  const move=n===0?3:rules(p.game).robot()
  send(i,'play',{rev:p.rev,n:move})
  v=send(0)
 }
 assert.equal(v.game.phase,'take')
 tick(1700);send(3,'pause');tick(250000)
 assert.equal(send(0).game.elapsed,1700)
 send(3,'resume');tick(3149)
 assert.equal(send(0).game.phase,'take')
 tick(1)
 const next=send(0)
 assert.equal(next.game.phase,'play')
 assert.deepEqual(next.game.raw,v.game.raw)
 assert.equal(next.game.turn,v.game.turn)
})
test('leaving during a break unfreezes play and all four humans can take a turn',t=>{
 const {send,start}=setup(t,4)
 start()
 for(let i=0;i<4;i++){
  const v=send(i,'pause')
  assert.equal(v.pause.by,v.me)
  if(i<3)send(i,'resume')
  else send(i,'leave')
 }
 assert.equal(send(0).pause,null)
})
test('avatars are normalized, room scoped, cached, replaced and removable',async t=>{
 const sharp=require('sharp'),convert=require('./cruce-avatar')
 const {send,start,db,clients}=setup(t,2)
 const bytes=await sharp({create:{width:180,height:144,channels:3,background:'#395088'}}).withMetadata().jpeg().toBuffer()
 const photo=await convert('data:image/jpeg;base64,'+bytes.toString('base64'))
 const meta=await sharp(Buffer.from(photo.split(',')[1],'base64')).metadata()
 assert.equal(meta.width,144);assert.equal(meta.height,144);assert.equal(meta.exif,undefined)
 await assert.rejects(convert('data:image/svg+xml;base64,AAAA'))
 await assert.rejects(convert('data:image/jpeg;base64,/9j/AAAA'))
 await assert.rejects(convert('a'.repeat(32769)))
 assert.throws(()=>send(1,'avatar',{avatar:'bad'}),/avatar/)
 const p=db.request({op:'join',code:clients[0].code,name:'Photo',avatar:photo})
 assert.equal(p.seats[p.me].image,photo)
 start()
 const v=send(1,'avatar',{avatar:photo})
 const key=v.seats[v.me].photo
 assert.equal(send(0).seats[v.me].image,photo)
 assert.equal(send(0,'sync',{known:[key]}).seats[v.me].image,undefined)
 const other=db.request({op:'create',name:'Other'})
 assert(!JSON.stringify(other).includes(photo))
 assert.notEqual(send(1,'avatar',{avatar:photo}).seats[v.me].photo,key)
 send(1,'avatar',{avatar:null})
 assert.equal(send(0).seats[v.me].photo,null)
 assert.equal(send(0).seats[v.me].image,undefined)
})

test('ten rooms allow joins and play but block creation until a room empties or expires',t=>{
 const {db,clients,send,start,tick}=setup(t,1)
 const create=()=>db.request({op:'create',name:'Host'})
 const others=Array.from({length:9},create)
 assert.throws(create,/busy/)
 db.request({op:'join',code:clients[0].code,name:'Guest'})
 assert.ok(start().game)
 assert.ok(send(0).game)
 assert.throws(create,/busy/)
 const {code,token}=others[0]
 db.request({op:'leave',code,token})
 assert.ok(create().code)
 assert.throws(create,/busy/)
 tick(7200001)
 assert.ok(create().code)
})

test('chat is room scoped, authenticated, bounded and independent of play and pause',t=>{
 const {db,clients,send,start,tick}=setup(t,2)
 const rev=send(1).rev
 const chat=text=>send(0,'chat',{text})
 assert.throws(()=>db.request({op:'chat',code:clients[0].code,token:'fake',text:'Hi'}),/session/)
 assert.throws(()=>chat('  '),/message/)
 assert.throws(()=>chat('a'.repeat(241)),/message/)
 assert.deepEqual(chat(' Salut 👋 ').messages,[{id:1,name:'User0',text:'Salut 👋'}])
 assert.throws(()=>chat('spam'),/slow/)
 const delta=send(1,'sync',{rev,after:0})
 assert.equal(delta.same,true)
 assert.equal(delta.messages[0].text,'Salut 👋')
 assert.equal(send(1,'sync',{rev,after:1}).messages,undefined)
 assert.equal(db.request({op:'create',name:'Other'}).messages,undefined)
 const v=start()
 tick(1000)
 chat('Succes!')
 assert.equal(send(0,'play',{n:1,rev:v.rev}).game.bid,1)
 send(1,'pause')
 for(let i=0;i<51;i++){tick(1000);chat('Msg '+i)}
 const paused=send(1)
 assert.equal(paused.messages.length,50)
 assert.equal(paused.messages[0].text,'Msg 1')
 assert.equal(paused.messages.at(-1).id,53)
 assert.equal(paused.game.bid,1)
 assert.ok(paused.pause)
 send(0,'leave')
 assert.throws(()=>chat('test'),/session/)
})
