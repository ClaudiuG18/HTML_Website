const test=require('node:test')
const assert=require('node:assert/strict')
const {jackRound,jackChoice,jackTier}=require('./public/Games/jack')
const start={bank:1000,bet:10,rounds:0,wins:0,best:0}
test('One Hand Jack pays the correct total for all 125 combinations',()=>{
 let wins=0
 for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++){
  const result=[a,b,c],values=result.map(i=>(i+0.5)/5)
  const next=jackRound(start,()=>values.shift())
  const {jackStrip}=require('./public/Games/jack')
  const [left,middle,right]=result.map((v,i)=>jackStrip(i,v))
  const pay=(x,y,z)=>x===y&&y===z?[50,80,120,200,500][x]:[x,y,z].filter(i=>i===0).length===2?20:0
  const prize=pay(a,b,c)+pay(left[0],middle[1],right[2])+pay(left[2],middle[1],right[0])
  assert.deepEqual(next.reels,result)
  assert.equal(next.bank,990+prize)
  assert.equal(next.best,prize)
  assert.equal(next.win,prize)
  assert.equal(next.rounds,1)
  wins+=next.wins
 }
 assert.equal(wins,44)
 assert.equal(start.bank,1000)
})
test('One Hand Jack rejects unfunded or invalid stakes and preserves the best payout',()=>{
 assert.throws(()=>jackRound({...start,bank:9}))
 assert.throws(()=>jackRound({...start,bet:-2}))
 const jackpot=jackRound(start,()=>.999)
 const values=[.2,.4,.6]
 const lost=jackRound(jackChoice(jackpot,'collect'),()=>values.shift())
 assert.equal(lost.win,0)
 assert.equal(lost.best,500)
 assert.equal(lost.rounds,2)
})

test('three visible symbols per reel, aligned with the paid center before and after each spin',()=>{
 const {jackStrip}=require('./public/Games/jack')
 for(let column=0;column<3;column++)for(let current=0;current<5;current++){
  const window=jackStrip(column,current)
  assert.equal(window.length,3)
  assert.equal(new Set(window).size,3)
  assert.equal(window[1],current)
  for(let previous=0;previous<5;previous++){
   const strip=jackStrip(column,current,previous)
   assert.deepEqual(strip.slice(0,3),jackStrip(column,previous))
   assert.deepEqual(strip.slice(-3),window)
   assert.ok(strip.length>=13)
  }
 }
})

test('both diagonal jackpots, stacked prizes and a single debit per spin',()=>{
 const spin=(...stops)=>jackRound(start,()=>(stops.shift()+.5)/5)
 assert.equal(spin(1,4,0).win,500)
 assert.equal(spin(2,4,1).win,500)
 const both=spin(3,1,4)
 assert.equal(both.win,100)
 assert.equal(both.bank,1090)
 assert.equal(both.wins,1)
 assert.equal(spin(0,0,3).win,40)
})

test('collect and reload never credit the prize twice',()=>{
 const win=jackRound(start,()=>.999)
 assert.equal(win.bank-win.risk,990)
 assert.throws(()=>jackRound(win))
 const final=jackChoice(JSON.parse(JSON.stringify(win)),'collect')
 assert.equal(final.bank,1490)
 assert.throws(()=>jackChoice(final,'collect'))
})
test('four correct colors auto-collect and history retains only five cards',()=>{
 let s=jackChoice({...jackRound(start,()=>.999),history:[0,1,2]},'double')
 for(let n=0;n<4;n++){
  s=jackChoice(s,n<2?'red':'black',()=>n/4)
  assert.equal(s.win,500*2**(n+1))
  assert.equal(s.bank-s.win,990)
 }
 assert.deepEqual(s.history,[3,2,1,0,0])
 assert.equal(s.risk,0)
 assert.equal(s.cardMode,false)
 assert.equal(s.best,8000)
 assert.throws(()=>jackChoice(s,'red'))
})
test('losing protects collected chips and odd halves round in favor of the player',()=>{
 const prize=jackRound({...start,bet:1},()=>0)
 const half=jackChoice(jackChoice(prize,'double'),'half')
 assert.equal(half.risk,2)
 const loss=jackChoice(half,'red',()=>.5)
 assert.equal(loss.bank,1002)
 assert.equal(loss.win,3)
 assert.equal(loss.risk,0)
 const all=jackChoice(jackChoice(prize,'double'),'black',()=>.49)
 assert.equal(all.bank,999)
 assert.equal(all.win,0)
})
test('payout tiers follow stake multiples',()=>{
 assert.deepEqual([2,5,10,20,50].map(jackTier),['WIN','NICE WIN','BIG WIN','MEGA WIN','JACKPOT'])
})
