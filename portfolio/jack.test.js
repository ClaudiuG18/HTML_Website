const test=require('node:test')
const assert=require('node:assert/strict')
const {jackRound}=require('./public/Games/jack')
const start={bank:1000,bet:10,rounds:0,wins:0,best:0}
test('One Hand Jack pays the correct single award for all 125 combinations',()=>{
 let wins=0
 for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++){
  const result=[a,b,c],values=result.map(i=>(i+0.5)/5)
  const next=jackRound(start,()=>values.shift())
  const prize=a===b&&b===c?[50,80,120,200,500][a]:[a,b,c].filter(i=>i===0).length===2?20:0
  assert.deepEqual(next.reels,result)
  assert.equal(next.bank,990+prize)
  assert.equal(next.best,prize)
  assert.equal(next.win,prize)
  assert.equal(next.rounds,1)
  wins+=next.wins
 }
 assert.equal(wins,17)
 assert.equal(start.bank,1000)
})
test('One Hand Jack rejects unfunded or invalid stakes and preserves the best payout',()=>{
 assert.throws(()=>jackRound({...start,bank:9}))
 assert.throws(()=>jackRound({...start,bet:-2}))
 const jackpot=jackRound(start,()=>.999)
 const values=[.2,.4,.6]
 const lost=jackRound(jackpot,()=>values.shift())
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
