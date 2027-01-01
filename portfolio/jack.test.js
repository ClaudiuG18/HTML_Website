const test=require('node:test')
const assert=require('node:assert/strict')
const {jackRound,jackChoice,jackTier}=require('./public/Games/jack')
const start={bank:1000,bet:10,rounds:0,wins:0,best:0}
test('One Hand Jack pays the correct total for all 125 combinations without bonus symbols',()=>{
 let wins=0
 for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++){
  const result=[a,b,c],values=result.map(i=>(i+0.5)/5)
  const next=jackRound(start,()=>values.shift()??.5)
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
 const lost=jackRound(jackChoice(jackpot,'collect'),()=>values.shift()??.5)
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
 const spin=(...stops)=>jackRound(start,()=>((stops.shift()??2)+.5)/5)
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
 const prize=jackRound({...start,bet:1},()=>.15)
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

const {jackFactor,jackLines,jackBonus}=require('./public/Games/jack')
function spinGrid(state,stops,overlays={}){
 const values=stops.map(i=>(i+.5)/5)
 for(let i=0;i<9;i++)values.push(overlays[i]===6 ? .04 : overlays[i]===5 ? .09 : .5)
 return jackRound(state,()=>values.shift()??.5)
}
test('WILD substitutes ordinary symbols, pays the best single award and never counts as SCATTER',()=>{
 for(let i=0;i<5;i++){
  const factor=[5,8,12,20,50][i]
  assert.equal(jackFactor([i,5,i]),factor)
  assert.equal(jackFactor([5,i,5]),factor)
 }
 assert.equal(jackFactor([5,5,5]),100)
 assert.equal(jackFactor([0,5,4]),2)
 assert.equal(jackFactor([6,5,6]),0)
 assert.equal(jackBonus([[5,6,6]]),0)
 const wild=spinGrid(start,[1,2,3],{1:5,4:5,7:5})
 assert.equal(jackLines(wild.reels,wild.grid)[0].factor,100)
 assert.ok(wild.win>=1000)
})
test('SCATTER counts the entire grid and awards the correct number of free spins',()=>{
 const indexes=[0,3,6,8,2,4,5,1,7]
 for(let n=0;n<=9;n++){
  const spin=spinGrid(start,[1,2,3],Object.fromEntries(indexes.slice(0,n).map(i=>[i,6])))
  assert.equal(spin.free,[0,0,0,5,10,15,15,15,15,15][n])
  assert.equal(spin.bank,start.bank-start.bet+spin.win)
 }
})
test('free spins work at zero balance, retrigger, and end without charging the final spin',()=>{
 let s=spinGrid({...start,bank:10},[1,2,3],{0:6,3:6,6:6})
 assert.equal(s.bank,0)
 assert.equal(s.free,5)
 s=spinGrid(s,[1,2,3],{0:6,3:6,6:6})
 assert.equal(s.free,9)
 for(let n=8;n>=0;n--){
  s=spinGrid(s,[1,2,3])
  assert.equal(s.free,n)
  assert.equal(s.bank,0)
 }
 assert.equal(s.freePlayed,10)
 assert.throws(()=>jackRound(s))
})
test('a prize and SCATTER can coexist, and the bonus survives reload and red or black',()=>{
 const win=spinGrid(start,[4,4,4],{0:6,3:6,6:6})
 assert.equal(win.win,500)
 assert.equal(win.free,5)
 const lost=jackChoice(jackChoice(JSON.parse(JSON.stringify(win)),'double'),'black',()=>0)
 assert.equal(lost.free,5)
 assert.equal(lost.bank,990)
 const next=spinGrid(lost,[4,4,4])
 assert.equal(next.free,4)
 assert.equal(jackChoice(next,'collect').bank,1490)
})

const {jackWheel}=require('./public/Games/jack')
test('wheel grants each of eight awards once after 15 paid spins, even at zero balance',()=>{
 let s={...start,bank:150}
 for(let i=1;i<=15;i++){
  s=spinGrid(s,[1,2,3])
  assert.equal(s.wheel,i===15)
 }
 assert.equal(s.bank,0)
 assert.throws(()=>jackRound(s))
 for(const [i,award] of [2,-3,5,10,-5,3,-10,20].entries()){
  const won=jackWheel(JSON.parse(JSON.stringify(s)),()=>(i+.5)/8)
  assert.equal(won.bank,Math.max(award,0)*10)
  assert.equal(won.free,Math.max(0,-award))
  assert.equal(won.progress,0)
  assert.equal(won.risk,0)
  assert.throws(()=>jackWheel(won))
 }
})
test('respin keeps one or two entire reels, costs nothing and cannot repeat',()=>{
 const s=spinGrid({...start,bank:10},[4,4,0])
 assert.equal(s.respin,true)
 assert.deepEqual(s.held,[0,1])
 for(const held of [[],[1,1],[0,1,2],[3]])assert.throws(()=>jackRound({...s,held}))
 const again=jackRound(s,()=>.5)
 assert.equal(again.bank,0)
 assert.equal(again.respin,false)
 assert.equal(again.progress,1)
 assert.deepEqual(again.pots,s.pots)
 assert.deepEqual(again.grid.slice(0,2),s.grid.slice(0,2))
 const single=jackRound({...s,held:[0]},()=>.5)
 assert.deepEqual(single.grid[0],s.grid[0])
 assert.notDeepEqual(single.grid[1],s.grid[1])
 const fromFree=spinGrid({...start,free:2},[4,4,0])
 assert.equal(jackRound(fromFree,()=>.5).free,1)
})
test('pending wheel waits for a respin and the red/black offer',()=>{
 const s=spinGrid({...start,progress:14},[4,4,0])
 assert.ok(s.wheel&&s.respin)
 assert.throws(()=>jackWheel(s))
 const next=jackRound(s,()=>.99)
 assert.equal(next.risk,500)
 assert.throws(()=>jackWheel(next))
 const bonus=jackWheel(jackChoice(next,'collect'),()=>.01)
 assert.equal(bonus.bank,1510)
})
test('local jackpots grow on paid spins, reset only the winning tier and remain safe from doubling',()=>{
 const s=spinGrid(start,[1,2,3])
 assert.deepEqual(s.pots,[1001,10002,100005])
 assert.deepEqual(spinGrid({...s,free:1},[1,2,3]).pots,s.pots)
 for(const [tier,overlays] of [{0:5},{0:5,3:5},{1:5,4:5,7:5}].entries()){
  const result=spinGrid(s,[4,4,4],overlays)
  const amounts=[1002,10004,100010]
  assert.equal(result.potWin,amounts[tier])
  amounts[tier]=[1000,10000,100000][tier]
  assert.deepEqual(result.pots,amounts)
  const lost=jackChoice(jackChoice(result,'double'),'red',()=>.9)
  assert.equal(lost.bank,980+result.potWin)
 }
})

const {openChest}=require('./public/Games/jack')
test('one coin for middle cherries per paid spin, none for free spins or held reels',()=>{
 assert.equal(spinGrid(start,[0,0,0]).coins,1)
 assert.equal(spinGrid(start,[1,2,3]).coins,0)
 assert.equal(spinGrid({...start,free:1,coins:7},[0,0,0]).coins,7)
 const retry=spinGrid(start,[4,4,0])
 assert.equal(retry.coins,1)
 assert.equal(jackRound(retry,()=>.15).coins,1)
})
test('ten coins unlock five saved prizes, but only one can be collected',()=>{
 const state=spinGrid({...start,coins:9},[0,1,2])
 assert.deepEqual([...state.boxes].sort((a,b)=>a-b),[-5,-3,25,50,100])
 const saved=JSON.parse(JSON.stringify(state))
 assert.throws(()=>jackRound(saved))
 assert.throws(()=>openChest(saved,5))
 saved.boxes.forEach((value,i)=>{
  const result=openChest(saved,i)
  assert.equal(result.bank,saved.bank+Math.max(0,value))
  assert.equal(result.free,Math.max(0,-value))
  assert.equal(result.coins,0)
  assert.equal(result.opened,1)
  assert.throws(()=>openChest(result,0))
 })
})
test('chest waits for double-up and wheel and preserves awarded free spins',()=>{
 const s=spinGrid({...start,coins:9,progress:14},[0,0,0])
 assert.throws(()=>openChest(s,1))
 const collected=jackChoice(s,'collect')
 assert.throws(()=>openChest(collected,1))
 const afterWheel=jackWheel(collected,()=>.15)
 const final=openChest(afterWheel,afterWheel.boxes.indexOf(-5))
 assert.equal(final.free,8)
 assert.equal(final.bank,1040)
})
test('wilds stay pinned through free spins, extensions and reload, then release',()=>{
 let s=spinGrid(start,[1,2,3],{0:5,3:6,4:6,5:6})
 assert.equal(s.free,5)
 assert.equal(s.sticky,1)
 if(s.risk)s=jackChoice(s,"collect")
 s=spinGrid(JSON.parse(JSON.stringify(s)),[1,2,3],{0:6,3:6,4:6,5:6,8:5})
 assert.equal(s.grid[0][0],5)
 assert.equal(s.free,9)
 assert.equal(s.sticky,257)
 for(let i=0;i<9;i++){
  if(s.risk)s=jackChoice(s,'collect')
  s=spinGrid(s,[1,2,3])
  assert.equal(s.grid[0][0],5)
  assert.equal(s.grid[2][2],5)
 }
 assert.equal(s.free,0)
 assert.equal(s.sticky,0)
 s=spinGrid(s.risk?jackChoice(s,'collect'):s,[1,2,3])
 assert.notEqual(s.grid[0][0],5)
})

const {jackAwards}=require('./public/Games/jack')
test('Jack awards distinguish spin lines, legacy saves and bonus results',()=>{
 const s={...start,reels:[0,0,0],grid:[[0,0,0],[1,0,1],[0,0,0]],wins:1,rounds:1}
 assert.deepEqual(jackAwards(start),[])
 assert.deepEqual(jackAwards(s),['first'])
 s.lineCount=3
 assert.deepEqual(jackAwards(s),['first','multi'])
 assert.deepEqual(jackAwards({...s,sector:0}),['first','wheel'])
 assert.deepEqual(jackAwards({...s,chest:0,opened:1}),['first','chest'])
})
test('Jack bonus awards require actual events',()=>{
 assert.deepEqual(jackAwards({attempts:4,lastChoice:'lost',free:5,wheel:true}),[])
 assert.deepEqual(jackAwards({attempts:4,lastChoice:'won',freePlayed:1,sticky:4,respin:true,potWin:1000}),
  ['free','wild','pair','double','pot'])
})

test('Jack arcade effects fit their playback windows without clipping',()=>{
 const {jackEffect}=require('./public/Games/jack')
 for(const rate of [44100,48000]){
  for(const [kind,duration] of [['motor',1.5],['stop',.21],['jackpot',1.9]]){
   const samples=jackEffect(kind,rate)
   assert.equal(samples.length,Math.ceil(rate*duration))
   assert.ok(samples.every(x=>Math.abs(x)<1))
   assert.ok(samples.some(x=>Math.abs(x)>.05))
   if(kind!=='motor')assert.ok(Math.abs(samples.at(-1))<.01)
  }
 }
})

test('Retro reel stays in the low register at phone and desktop sample rates',()=>{
 const {jackEffect}=require('./public/Games/jack')
 for(const rate of [44100,48000]){
  const samples=jackEffect('motor',rate)
  for(let i=0;i<14;i++){
   const segment=samples.subarray(i*rate/10,(i+1)*rate/10)
   const cycles=segment.reduce((n,x,k)=>n+Number(x>0&&segment[k-1]<=0),0)
   assert.ok(cycles>=12&&cycles<=28)
  }
 }
})

test('Highlight only paying reel cells, including WILD pairs and intersecting diagonals',()=>{
 const {jackHits}=require('./public/Games/jack')
 const s={win:10,lineCount:3,grid:[[1,0,2],[6,0,6],[3,4,1]]}
 const bit=(col,row)=>1<<(col*3+row)
 assert.equal(jackHits(s),bit(0,1)|bit(1,1))
 s.grid=[[1,4,2],[6,5,6],[2,3,1]]
 assert.equal(jackHits(s),bit(0,0)|bit(0,2)|bit(1,1)|bit(2,0)|bit(2,2))
 assert.equal(jackHits({...s,lineCount:1}),0)
 assert.equal(jackHits({...s,sector:0}),0)
 assert.equal(jackHits({...s,chest:0}),0)
 assert.equal(jackHits({...s,win:0}),0)
 s.grid=[[1,5,2],[6,0,6],[3,4,1]]
 assert.equal(jackHits(s),bit(0,1)|bit(1,1))
})
