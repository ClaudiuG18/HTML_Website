// Base stops are uniform. Each visible cell can receive an independent bonus symbol.
const WILD=5,SCATTER=6
function jackGrid(reels){
 return reels.map((center,i)=>jackStrip(i,center))
}
function jackFactor(symbols){
 const wilds=symbols.filter(n=>n===WILD).length
 if(wilds===3)return 100
 const normal=symbols.filter(n=>n!==WILD)
 if(normal[0]!==SCATTER&&normal.every(n=>n===normal[0]))return jackPrizes[normal[0]]
 return normal.filter(n=>n===0).length+wilds>=2?2:0
}
function jackBonus(grid){
 const count=grid.flat().filter(n=>n===SCATTER).length
 return count<3?0:Math.min(count-2,3)*5
}
const jackPrizes=[5,8,12,20,50]
const jackBets=[1,5,10,25,50,100]
const jackSeeds=[1000,10000,100000],jackNames=['MINI','MAJOR','GRAND']
const coinGoal=10
// Negative values denote free spins. Store the shuffle before showing the chests.
const chestAwards=[25,50,100,-3,-5]
function shuffleChests(random){
 const boxes=chestAwards.slice()
 for(let i=boxes.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  ;[boxes[i],boxes[j]]=[boxes[j],boxes[i]]
 }
 return boxes
}
function openChest(state,index){
 if(!state.boxes||state.risk||state.respin||state.wheel||
    !Number.isInteger(index)||index<0||index>=5)throw Error('Chest unavailable')
 const value=state.boxes[index],chips=Math.max(0,value),bonus=Math.max(0,-value)
 return {...state,boxes:null,coins:0,chest:index,bank:state.bank+chips,
  free:(state.free||0)+bonus,win:chips,bonus,best:Math.max(state.best,chips),
  sector:null,potWin:0,lastChoice:null,opened:(state.opened||0)+1}
}
const cellBit=(col,row)=>1<<(col*3+row)
function pinnedWilds(grid){
 return grid.flat().reduce((mask,n,i)=>n===WILD?mask|(1<<i):mask,0)
}
const wheelEvery=15
// Positive sectors pay a stake multiple. Negative sectors award free spins.
const wheelSectors=[2,-3,5,10,-5,3,-10,20]
function jackWheel(state,random=Math.random){
 if(!state.wheel||state.risk||state.respin)throw Error('Wheel unavailable')
 const sector=Math.floor(random()*wheelSectors.length),value=wheelSectors[sector]
 const chips=value>0?value*state.bet:0,spins=Math.max(0,-value)
 return {...state,wheel:false,sector,bank:state.bank+chips,free:(state.free||0)+spins,
  best:Math.max(state.best, chips),potWin:0,win:chips,bonus:spins,lastChoice:null}
}
function jackPools(state,paid,lines,grid){
 const pots=jackSeeds.map((seed,i)=>(state.pots?.[i]??seed)+(paid?[1,2,5][i]:0))
 const wilds=grid.flat().filter(n=>n===WILD).length
 const sevens=lines.some(l=>l.symbols.every(n=>n===4))
 const tier=lines.some(l=>l.factor===100)?2:sevens&&wilds?Math.min(1,wilds-1):-1
 const potWin=tier<0?0:pots[tier]
 if(tier>=0)pots[tier]=jackSeeds[tier]
 return {pots,potWin,tier}
}
function jackRound(state,random=Math.random){
 const {bank,bet}=state
 const free=state.free||0,retry=!!state.respin,paid=!retry&&!free,cost=paid?bet:0
 const held=retry?state.held:[]
 if(retry&&(!Array.isArray(held)||held.length<1||held.length>2||new Set(held).size!==held.length||
    held.some(i=>![0,1,2].includes(i))))throw Error('Select one or two reels')
 if(state.risk||((state.wheel||state.boxes)&&!retry)||!jackBets.includes(bet)||bank<cost)throw Error('Invalid stake')
 const reels=Array.from({length:3},(_,i)=>held.includes(i)?state.reels[i]:Math.floor(random()*jackPrizes.length))
 const grid=jackGrid(reels).map((column,i)=>held.includes(i)?state.grid[i].slice():column.map(base=>{
  const roll=random()
  return roll<.08?SCATTER:roll<.11?WILD:base
 }))
 // Retain individual cells, not whole reels. Newly earned extensions keep the locks.
 const pinned=free?(state.sticky||0):0
 for(let col=0;col<3;col++)for(let row=0;row<3;row++){
  if(pinned&cellBit(col,row))grid[col][row]=WILD
 }
 const bonus=jackBonus(grid)
 const remaining=free-Number(!retry&&free>0)+bonus
 const sticky=remaining?pinnedWilds(grid):0
 const coinColumn=paid?grid.findIndex(col=>col[1]===0):-1
 const coins=(state.coins||0)+Number(coinColumn>=0)
 const boxes=state.boxes||(coins>=coinGoal?shuffleChests(random):null)
 const awards=jackLines(reels,grid)
 const win=bet*awards.reduce((sum,line)=>sum+line.factor,0)
 const pools=jackPools(state,paid,awards,grid)
 const progress=(state.progress||0)+Number(paid)
 const pair=awards.find(l=>l.symbols.filter(n=>n===4).length===2)
 const respin=!!(pair&&!retry&&!bonus&&!win)
 const locks=respin?[0,1,2].filter(i=>pair.symbols[i]===4):[]
 return {...state,...pools,reels,grid,bonus,free:remaining,sticky,coins,coinColumn,boxes,chest:null,
  freePlayed:(state.freePlayed||0)+Number(!retry&&free>0),respin,held:locks,
  progress:progress%wheelEvery,wheel:!!state.wheel||progress>=wheelEvery,sector:null,
  risk:win,attempts:0,cardMode:false,lastChoice:null,lineCount:3,bank:bank-cost+win+pools.potWin,win,rounds:state.rounds+1,
  wins:state.wins+Number(win>0),best:Math.max(state.best,win+pools.potWin)}
}
// Each physical strip loops in its own order. All three lines cross the middle symbol.
const jackStrips=[[0,2,4,1,3],[4,2,0,3,1],[1,2,3,0,4]]
function jackStrip(column,center,previous){
 const strip=jackStrips[column],size=strip.length
 const start=strip.indexOf(previous??center)
 const steps=previous==null?0:(2+column)*size+(strip.indexOf(center)-start+size)%size
 return Array.from({length:steps+3},(_,k)=>strip[(start+k+size-1)%size])
}
function jackLines(reels,grid=jackGrid(reels)){
 return [1,0,2].map(row=>{
  const symbols=[grid[0][row],grid[1][1],grid[2][2-row]]
  return {symbols,factor:jackFactor(symbols)}
 })
}
// The balance includes the reserved prize. Display bank - risk as spendable.
function jackChoice(state,action,random=Math.random){
 const {risk,attempts}=state
 if(!Number.isSafeInteger(risk)||risk<1||risk>state.bank||attempts>=4)throw Error('No open prize')
 if(action==='collect')return {...state,risk:0,cardMode:false}
 if(action==='half'&&risk>=2)return {...state,risk:Math.floor(risk/2)}
 if(action==='double')return {...state,cardMode:true}
 if(!state.cardMode||!['red','black'].includes(action))throw Error('Invalid choice')
 const card=Math.floor(random()*4)
 const correct=(card<2)===(action==='red')
 const delta=correct?risk:-risk
 const win=state.win+delta
 return {...state,bank:state.bank+delta,win,best:Math.max(state.best,win+(state.potWin||0)),
  attempts:attempts+1,risk:correct&&attempts<3?2*risk:0,
  cardMode:correct&&attempts<3,history:[card,...(state.history||[])].slice(0,5),
  lastChoice:correct?'won':'lost'}
}
function jackTier(ratio){
 return ratio>=50?'JACKPOT':ratio>=20?'MEGA WIN':ratio>=10?'BIG WIN':ratio>=5?'NICE WIN':'WIN'
}
// Render original arcade effects once per audio context. The same reel
// buffer is trimmed at each column's animation deadline.
function jackEffect(kind,rate){
 const duration={motor:1.5,stop:.21,jackpot:1.9}[kind]
 const data=new Float32Array(Math.ceil(rate*duration))
 const tau=2*Math.PI
 if(kind==='motor'){
  // 8-bit pulse and triangle, with a two-stage low-pass to soften the edges.
  const alpha=1-Math.exp(-tau*820/rate)
  let phase=0,tick=0,low=0,soft=0
  for(let i=0;i<data.length;i++){
   const t=i/rate,speed=(1-Math.exp(-t*14))*(1-.52*Math.max(0,(t-.78)/.72)**2)
   tick=(tick+(9+9*speed)/rate)%1
   const hz=132+12*Math.round(7*speed)+18*Math.floor((1-tick)*4)
   phase=(phase+hz/rate)%1
   const wave=.58*(1-4*Math.abs(phase-.5))+.42*(phase<.5?1:-1)
   const sample=Math.round(127*wave)/127
   low+=alpha*(sample-low)
   soft+=alpha*(low-soft)
   const envelope=.16+.84*Math.sin(Math.PI*tick)**2
   data[i]=.16*soft*envelope*Math.min(1,t*100)
  }
  return data
 }
 function ring(start,hz,level,decay){
  const offset=Math.round(start*rate),end=Math.min(data.length,offset+Math.ceil(6*decay*rate))
  for(let i=offset;i<end;i++){
   const t=(i-offset)/rate
   data[i]+=level*Math.min(1,t*1600)*Math.exp(-t/decay)*Math.sin(tau*hz*t)
  }
 }
 if(kind==='stop'){
  // Pawl engaging, cabinet impact, then a short metallic rebound.
  ring(0,164,.32,.025)
  ring(.002,362,.17,.016)
  ring(.004,1140,.12,.016)
  ring(.038,758,.09,.017)
  ring(.039,2310,.052,.022)
  for(let i=0;i<data.length;i++)data[i]+=(Math.random()*2-1)*.25*Math.exp(-i/(rate*.007))
 }else{
  // Register bell with inharmonic partials and a cascade of coins.
  for(const start of [.03,.28,.53]){
   for(const [hz,level,decay] of [[914,.16,.29],[922,.08,.28],[2410,.082,.14],[3916,.04,.08]])
    ring(start,hz,level,decay)
  }
  for(let i=0;i<38;i++){
   const t=.14+i*.038+Math.random()*.032,f=1500+Math.random()*1250
   const offset=Math.round(t*rate)
   for(let j=0;j<rate*.02;j++)data[offset+j]+=(Math.random()*2-1)*.14*Math.exp(-j/(rate*.004))
   ring(t,f,.052,.017)
   ring(t,f*1.72,.033,.014)
   ring(t+.018,f*.38,.049,.015)
  }
 }
 return data
}

// The three paths are indexed in the same order as jackLines.
// For a two-symbol payout only the matching pair (including WILD) pulses.
function jackHits(s){
 if(!s.win||s.sector!=null||s.chest!=null)return 0
 let mask=0
 jackLines(s.reels,s.grid).slice(0,s.lineCount===3?3:1).forEach(({factor,symbols},index)=>{
  if(!factor)return
  const start=[1,0,2][index]
  symbols.forEach((value,col)=>{
   if(factor!==2||value===0||value===WILD)mask|=cellBit(col,[start,1,2-start][col])
  })
 })
 return mask
}
function jackAwards(s){
 const multi=s.lineCount===3&&s.sector==null&&s.chest==null&&s.rounds>0&&
  jackLines(s.reels,s.grid).filter(line=>line.factor).length>=2
 return Object.entries({
  first:s.wins>0,multi,free:s.freePlayed>0,wild:s.sticky>0,
  wheel:s.sector!=null,chest:s.opened>0,pair:s.respin,
  double:s.attempts===4&&s.lastChoice==='won',pot:s.potWin>0
 }).filter(([,earned])=>earned).map(([id])=>id)
}

// Independent from the effects mixer. Load only after opting in and interacting.
function jackMusic(prefs,onError){
 let audio,loading,channels=[],bonus=false
 function mix(){
  channels.forEach((gain,i)=>{
   gain.gain.setTargetAtTime(prefs.music&&!document.hidden&&i===Number(bonus)?prefs.volume/100:0,audio.currentTime,.09)
  })
 }
 function fail(){
  loading=null
  prefs.music=false
  mix()
  onError()
 }
 async function load(){
  const buffers=await Promise.all(['lounge','bonus'].map(async name=>{
   const response=await fetch('/Games/jack-'+name+'.mp3')
   if(!response.ok)throw Error('Music unavailable')
   return audio.decodeAudioData(await response.arrayBuffer())
  }))
  channels=buffers.map(buffer=>{
   const source=audio.createBufferSource(),gain=audio.createGain()
   source.buffer=buffer
   source.loop=true
   gain.gain.value=0
   source.connect(gain)
   gain.connect(audio.destination)
   source.start()
   return gain
  })
  mix()
 }
 function sync(){
  try{
   if(!prefs.music||document.hidden){
    mix()
    if(audio)audio.suspend().catch(()=>{})
    return
   }
   audio??=new (window.AudioContext||window.webkitAudioContext)()
   if(audio.state!=='running')audio.resume().catch(()=>{})
   if(!loading)loading=load().catch(fail)
   mix()
  }catch{fail()}
 }
 document.addEventListener?.('click',()=>{
  if(prefs.music&&audio?.state!=='running')sync()
 },true)
 document.addEventListener?.('visibilitychange',sync)
 return {sync,mix,scene(active){bonus=!!active;mix()}}
}

if(typeof module!=='undefined')module.exports={jackHits,jackEffect,jackAwards,openChest,jackWheel,jackPools,jackFactor,jackBonus,jackChoice,jackTier,jackRound,jackPrizes,jackStrip,jackLines}

function openJack(){
 document.body.classList.add('jackMode')
 document.title='One Hand Jack · ONYX'
 const root=$('#jack')
 root.hidden=false
 const defs='<svg class="jackDefs" aria-hidden="true"><defs>'+
  [['gold','#fffdd1','#fabe2a','#9d4304'],['jade','#afffff','#04b4ab','#064651'],
   ['blue','#cefcff','#1395ed','#25147d'],['rose','#fff1ff','#ff3faa','#6619a6'],
   ['leather','#ffde90','#bb6331','#561e0c'],['ruby','#ff7764','#eb1031','#780024'],['lime','#fffcb6','#ffdb1c','#db7f00'],
   ['orange','#ffdf69','#ff9004','#db3c00'],['grape','#d69afd','#7e2bb0','#370b63'],
   ['leaf','#8ccf42','#129443','#044722'],['seven','#faadff','#a348d9','#4f0e78']]
  .map(([id,a,b,c])=>'<radialGradient id="jack-'+id+'" cx=".32" cy=".22" r=".8"><stop stop-color="'+a+'"/><stop offset=".54" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></radialGradient>').join('')+
  '<linearGradient id="jack-gloss" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".63"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs></svg>'
 const leaf='<path d="M47 19Q20 -6 9 22Q27 38 47 19Z" fill="url(#jack-leaf)" stroke="#14521d" stroke-width="2"/><path d="M46 19L19 19" stroke="#ddfa8a" stroke-width="1.5"/>'
 const art=[
  '<path fill="none" stroke="#215826" stroke-width="4" d="M26 56Q48 35 53 9Q54 29 69 57"/>'+leaf+
  '<g fill="url(#jack-ruby)" stroke="#800820" stroke-width="2"><circle cx="30" cy="61" r="24"/><circle cx="68" cy="67" r="25"/></g><path fill="none" stroke="white" stroke-width="5" d="M15 57Q16 49 24 48M53 62Q54 54 62 53"/>',
  '<path fill="url(#jack-lime)" stroke="#bb6c05" stroke-width="2.5" d="M11 70Q9 25 65 21Q89 4 87 30Q96 75 34 83Q5 99 11 70Z"/><path d="M23 51Q31 34 53 33" fill="none" stroke="#fffacc" stroke-width="6"/><g transform="translate(22 -4) rotate(12 45 18)">'+leaf+'</g>',
  '<ellipse cx="50" cy="56" rx="41" ry="37" fill="url(#jack-orange)" stroke="#b85106" stroke-width="2.5"/><path d="M22 48Q24 38 35 34" stroke="#fff1b1" stroke-width="5"/><path d="M48 26L56 8" stroke="#28522a" stroke-width="5"/><g transform="translate(95 4) scale(-1 1)">'+leaf+'</g>',
  '<path d="M54 33Q59 7 80 10" stroke="#6b4007" stroke-width="5"/>'+leaf+
  [[51,82],[40,66],[64,63],[27,46],[51,44],[75,39],[37,28],[62,26],[51,57]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="13" fill="url(#jack-grape)" stroke="#3b1250" stroke-width="2"/>').join(''),
  '<path fill="url(#jack-seven)" stroke="#602569" stroke-width="8" d="M13 13Q39 23 69 13L88 20Q58 54 56 89H26Q32 61 63 35Q31 46 25 36L21 48H10Z"/><path fill="none" stroke="#ffda75" stroke-width="4" d="M13 13Q39 23 69 13L88 20Q58 54 56 89H26Q32 61 63 35Q31 46 25 36L21 48H10Z"/><path stroke="#ffeaff" fill="none" stroke-width="4" d="M22 24Q45 30 67 23M37 78L48 59"/>'
 ]
 art.push(
  '<path fill="#ffc731" stroke="#8e4007" stroke-width="4" d="M50 4L63 33L96 36L71 59L78 93L50 76L22 93L29 59L4 36L37 33Z"/><path fill="#fff5a9" d="M50 10L50 51L10 39L39 37Z"/><rect x="7" y="39" width="86" height="27" rx="8" fill="#792041" stroke="#ffe599" stroke-width="2"/><text x="50" y="60" text-anchor="middle" fill="#fff3ac" font-size="21" font-family="Arial" font-weight="900">WILD</text>',
  '<path fill="#13c0d0" stroke="#123b72" stroke-width="4" d="M4 35L23 10H77L96 35L50 91Z"/><path fill="#b3ffff" d="M7 34L24 13L33 34L50 13L68 34L77 13L93 34Z"/><path fill="#2361be" d="M7 37H93L50 87Z"/><path fill="#52ecfe" d="M30 37H70L50 84Z"/><rect x="2" y="39" width="96" height="24" rx="7" fill="#102956" stroke="#bfffff" stroke-width="2"/><text x="50" y="57" text-anchor="middle" fill="#fff" font-size="16" font-family="Arial" font-weight="900">SCATTER</text>'
 )
 // Theme artwork is indexed by the same prize IDs as the original reel strips.
 const gold='url(#jack-gold)',jade='url(#jack-jade)',blue='url(#jack-blue)',rose='url(#jack-rose)'
 const path=(d,fill,stroke='#45210e',width=3)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round"/>'
 const line=(d,color='#fff7c0',w=3)=>path(d,'none',color,w)
 const gem=(x,y,r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="#422330" stroke-width="2"/>'
 const egypt=[
  path('M39 88V58H12V39H35C12-3 88-3 65 39H88V58H61V88Z M50 36C74 13 26 13 50 36Z',gold)+
   line('M19 48H81M50 46V82','#167984',5)+gem(50,48,8,jade),
  path('M50 88Q15 86 6 39L25 48L23 22L42 38L50 9L58 38L77 22L75 48L94 39Q85 86 50 88Z',blue)+
   path('M50 82Q17 66 23 25Q44 38 50 65Q56 38 77 25Q83 66 50 82Z',jade,'#edab24')+
   path('M50 80Q22 54 50 10Q78 54 50 80Z',gold)+line('M27 86H73','#804720',6),
  gem(50,46,40,gold)+path('M10 44Q46 7 90 44Q53 74 10 44Z','#fff2c2','#143344',4)+gem(49,43,15,jade)+gem(49,43,7,'#0b2141')+
   line('M17 33Q50 7 82 32M37 58L32 75M52 59Q63 80 74 63','#092649',5),
  line('M38 31L17 17L10 28M62 31L83 17L90 28M32 52H12L6 67M68 52H88L94 67M36 70L20 87M64 70L80 87','#583113',6)+
   gem(50,18,13,gold)+path('M50 27C8 27 16 84 50 93C84 84 92 27 50 27Z',jade)+line('M25 47Q50 34 75 47M50 42V88','#ffdb71',5)
 ]
 const neon=[
  path('M47 6H84L58 39H90L26 94L41 58H11Z',gold,'#240f4b',7)+line('M50 12L22 51H49L40 71','#fffac2',5),
  gem(50,50,43,'#261452')+gem(50,50,34,rose)+line('M16 50H84M16 59H84M19 68H81M27 77H73','#271452',4)+line('M24 37Q31 22 47 21','#fff0e8',4),
  path('M6 80L50 8L94 80Z',blue,'#251049',6)+path('M19 31H81L50 90Z',rose,'#311051',5)+line('M27 36H72L50 76Z','#fff5fe',3),
  path('M14 44L32 12L50 31L68 12L86 44L93 82L50 93L7 82Z','#241047','#50218f',5)+
   line('M17 54L50 78L83 54M23 45L33 24L50 43L67 24L77 45','#65fcff',5)+line('M24 69L50 86L76 69M39 53L50 61L61 53','#ff59df',5)
 ]
 const west=[
  path('M39 92V65H24Q8 65 8 49V32Q17 20 26 32V47H39V17Q50 1 61 17V55H73V39Q82 27 91 39V58Q91 73 74 73H61V92Z','url(#jack-leaf)')+
   line('M47 22V84M16 35V48M81 42V55','#ecff97',3)+gem(61,23,9,'url(#jack-ruby)'),
  path('M15 13H36L33 49C33 78 67 78 67 49L64 13H85L90 49C90 105 10 105 10 49Z',gold)+
   line('M14 26H36M64 26H86','#723919',4)+[ [23,39],[23,55],[32,71],[50,78],[68,71],[77,55],[77,39] ].map(([x,y])=>gem(x,y,3,'#692d16')).join(''),
  path('M20 66L30 21Q34 13 50 25Q66 13 70 21L80 66Z','url(#jack-leather)')+
   path('M24 48Q50 55 76 48L79 63H21Z','#762328')+path('M5 52Q50 77 95 52Q92 91 50 82Q8 91 5 52Z',gold)+gem(50,57,8,jade)+line('M35 32L31 43'),
  path('M50 9L62 30L87 29L75 51L87 73L62 72L50 93L38 72L13 73L25 51L13 29L38 30Z',gold)+
   [[50,9],[87,29],[87,73],[50,93],[13,73],[13,29]].map(([x,y])=>gem(x,y,5,gold)).join('')+gem(50,51,19,'url(#jack-leather)')+gem(50,51,13,gold)+line('M44 47L50 43')
 ]
 const sets=[art,egypt,neon,west]
 const namesByTheme=[
  L(['Cireșe','Lămâie','Portocală','Struguri'],['Kirschen','Zitrone','Orange','Trauben'],['Cherries','Lemon','Orange','Grapes']),
  L(['Ankh','Lotus','Ochiul lui Horus','Scarabeu'],['Anch','Lotus','Horusauge','Skarabäus'],['Ankh','Lotus','Eye of Horus','Scarab']),
  L(['Fulger','Apus','Prismă','Coroană'],['Blitz','Sonnenuntergang','Prisma','Krone'],['Bolt','Sunset','Prism','Crown']),
  L(['Cactus','Potcoavă','Pălărie','Insignă'],['Kaktus','Hufeisen','Hut','Abzeichen'],['Cactus','Horseshoe','Hat','Badge'])
 ].map(names=>names.concat([L('Șapte','Sieben','Seven'),'WILD','SCATTER']))
 const finishes=['url(#jack-seven)',gold,rose,'url(#jack-ruby)']
 const shine='<path d="M24 11L26 18L33 20L26 22L24 29L22 22L15 20L22 18Z" fill="#fffdf0"/>'
 const gloss=(x,y,w,h)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="url(#jack-gloss)" transform="rotate(-18 '+x+' '+y+')"/>'
 const highlights=[gloss(28,52,17,11)+gloss(64,57,18,11),gloss(47,44,28,12),gloss(45,42,29,16),
  [[27,46],[75,39],[37,28],[62,26],[51,57],[51,82]].map(([x,y])=>gloss(x-2,y-5,8,4)).join(''),
  path('M17 18Q38 25 68 17L81 22L74 29Q44 38 18 30Z','url(#jack-gloss)','none')]
 const artwork=sets.map((set,t)=>art.map((base,i)=>{
  let face=set[i]||base
  if(i===4)face=face.replace('url(#jack-seven)',finishes[t])
  if(i===5)face=face.replace('#ffc731',[gold,jade,rose,'url(#jack-orange)'][t])
  if(i===6)face=face.replace('#2361be',[blue,jade,rose,'url(#jack-ruby)'][t])
  return '<svg aria-hidden="true" viewBox="0 0 100 100"><g transform="translate(2 1) scale(.96)">'+face+
   ((t===0||i===4)?highlights[i]||'':'')+
   (i===3&&t===0?line('M31 26L35 23M56 24L60 21M21 45L25 42M45 55L49 52M45 81L49 78','#f7dcff',3):'')+
   (i>=4?shine:'')+'</g></svg>'
 }))
 let labels=namesByTheme[0],faces=artwork[0]
 const icon=i=>faces[i]
 const freeLabel=L('Rotiri gratuite','Freispiele','Free spins')
 const spinText=L('Rotește','Drehen','Spin'),betText=L('Miză','Einsatz','Bet')
 const balance=L('Fise virtuale','Virtuelle Chips','Virtual chips')
 const reset=L('Joc nou','Neues Spiel','New game')
 const ready=L('Alege miza și apasă Rotește','Einsatz wählen und Drehen drücken','Choose your bet and tap Spin')
 const lineInfo=()=>L('Mijloc + ambele diagonale','Mitte + beide Diagonalen','Middle + both diagonals')+' · 2 '+icon(0)+' ×2'
 const table=()=>jackPrizes.map((x,i)=>'<span aria-label="3 × '+labels[i]+' · ×'+x+'">'+icon(i)+'×'+x+'</span>').join('')
 const fresh=()=>({coins:0,opened:0,sticky:0,pots:jackSeeds.slice(),progress:0,bank:1000,bet:10,reels:[0,4,3],grid:jackGrid([0,4,3]),held:[],free:0,bonus:0,freePlayed:0,risk:0,history:[],rounds:0,wins:0,best:0,win:0})
 let state=fresh(),busy=false
 try{
  const s=JSON.parse(localStorage.onyxJack)
  if([s.bank,s.rounds,s.wins,s.best,s.win].every(n=>Number.isSafeInteger(n)&&n>=0)&&jackBets.includes(s.bet)&&
    Array.isArray(s.reels)&&s.reels.length===3&&s.reels.every(i=>Number.isInteger(i)&&i>=0&&i<5))state=s
 }catch{}
 if(!Number.isSafeInteger(state.risk)||state.risk<0||state.risk>state.bank||state.risk>state.win||
    !Number.isInteger(state.attempts)||state.attempts<0||state.attempts>=4)state.risk=0
 if(!Array.isArray(state.history))state.history=[]
 for(const key of ['free','bonus','freePlayed'])if(!Number.isSafeInteger(state[key])||state[key]<0)state[key]=0
 if(!Array.isArray(state.grid)||state.grid.length!==3||!state.grid.every(col=>
   Array.isArray(col)&&col.length===3&&col.every(n=>Number.isInteger(n)&&n>=0&&n<=6)))state.grid=jackGrid(state.reels)
 if(!Array.isArray(state.boxes)||state.boxes.length!==5||!chestAwards.every(v=>state.boxes.includes(v)))state.boxes=null
 state.coins=state.boxes?coinGoal:Number.isInteger(state.coins)&&state.coins>=0&&state.coins<coinGoal?state.coins:0
 state.sticky=state.free?pinnedWilds(state.grid)&(state.sticky||0):0
 state.pots=jackSeeds.map((seed,i)=>Number.isSafeInteger(state.pots?.[i])&&state.pots[i]>=seed?state.pots[i]:seed)
 if(!Number.isInteger(state.progress)||state.progress<0||state.progress>=wheelEvery)state.progress=0
 if(!Array.isArray(state.held)||state.held.length>2||state.held.some(i=>![0,1,2].includes(i)))state.held=[]
 root.innerHTML=defs+'<div class="cabinet"><div class="marquee">✦ &nbsp; ONYX &nbsp; ✦</div><h1>One Hand Jack</h1><button id="jackOptions">☰</button><div id="jackToast" role="status" hidden></div><button id="jackFull"></button>'+
  '<div class="jackPools">'+jackNames.map((name,i)=>'<div>'+name+'<b id="pool'+i+'"></b></div>').join('')+'</div>'+
  '<div class="jackPay">'+table()+'</div><div class="jackFace"><div class="jackWindows">'+
  '<div class="jackReel"></div>'.repeat(3)+'</div><div class="jackPayline" aria-hidden="true"></div>'+
  '<div class="jackPaths" aria-hidden="true"><svg viewBox="0 0 300 300" preserveAspectRatio="none">'+
  '<path class="fall" d="M12 12L288 288"/><path class="rise" d="M12 288L288 12"/></svg></div>'+
  '<div id="jackBoxes" hidden><strong id="boxTitle" role="status"></strong><div>'+
  Array.from({length:5},(_,i)=>'<button id="box'+i+'"><i></i><b>'+(i+1)+'</b></button>').join('')+'</div></div>'+
  '<div id="jackWheel" hidden><div id="wheelDisc"></div></div>'+
  '<div id="jackPrize" hidden></div>'+
  '<div id="doublePanel" hidden><div id="jackAttempts" role="status"></div><div id="jackRisk"></div>'+
  '<div id="jackCard"></div><div id="jackHistory"></div><div id="jackWarning"></div>'+
  '<div class="colorChoice"><button id="redJack"></button><button id="blackJack"></button></div></div></div>'+
  '<div id="jackLocks" hidden><button id="hold0"></button><button id="hold1"></button><button id="hold2"></button></div>'+
  '<div class="bonusTrack"><span id="wheelProgress"></span><span id="coinCount" role="status"></span></div>'+
  '<div class="jackLine">'+lineInfo()+'</div>'+
  '<div id="bonusJack" role="status"></div>'+
  '<div id="jackMessage" role="status"></div><div class="jackMeters"><div>'+balance+'<b id="jackBank"></b></div>'+
  '<div>'+L('Câștig','Gewinn','Payout')+'<b id="jackWin"></b></div><div>'+betText+'<b id="stake"></b></div></div>'+
  '<div class="jackControls"><button id="less" aria-label="− '+betText+'">−</button>'+
  '<button id="more" aria-label="+ '+betText+'">+</button><button id="spin" class="primary"></button></div>'+
  '<div id="jackActions" hidden><button class="primary" id="collectJack"></button><button id="halfJack"></button><button id="doubleJack"></button></div></div>'
 const effects=new Map()
 let payoutSound,loadingWin=false
 // Floraphonic – You Win Sequence 1. Decode once on the unlocked effects context.
 async function prepareWin(){
  if(!enabled||!ctx||loadingWin||effects.has('win'))return
  loadingWin=true
  try{
   const response=await fetch('/Games/jack-win.mp3')
   if(response.ok)effects.set('win',await ctx.decodeAudioData(await response.arrayBuffer()))
  }catch{
   // Use the short chip sound this round and retry on the next spin.
  }finally{loadingWin=false}
 }
 function stopPayout(){
  payoutSound?.stop()
  payoutSound=null
 }
 function effect(kind,duration,level=1){
  if(!enabled||!output||!ctx)return
  if(!effects.has(kind)){
   const samples=jackEffect(kind,ctx.sampleRate)
   const buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate)
   buffer.getChannelData(0).set(samples)
   effects.set(kind,buffer)
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime
  src.buffer=effects.get(kind)
  if(src.playbackRate&&kind!=='win'&&kind!=='jackpot'){
   src.playbackRate.value=(kind==='motor'?[1,.82,.96,.72]:[1,.74,1.15,.62])[prefs.theme]
  }
  src.connect(gain);gain.connect(output)
  gain.gain.setValueAtTime(level,now)
  if(duration){
   gain.gain.setValueAtTime(level,now+duration-.055)
   gain.gain.linearRampToValueAtTime(0,now+duration)
  }
  src.start(now)
  if(duration)src.stop(now+duration)
  return src
 }
 const reelMs=i=>850+i*310
 function reelSound(reduced,freeSpin,held){
  if(!enabled)return
  unlock()
  prepareWin()
  const moving=[0,1,2].filter(i=>!held.includes(i))
  const end=reelMs(moving.at(-1))/1000
  if(freeSpin){
   pulse(1260,0,reduced ? .11 : .32,.17)
   pulse(2840,.012,reduced ? .1 : .22,.075)
   if(reduced)return
   for(let i=0;i<16;i++){
    const t=i*.087,swell=Math.sin(Math.PI*i/15)
    pulse(1400+3400*swell,t,.22,.21+.16*swell,true)
    pulse(1750+650*swell,t+.025,.115,.045)
   }
   return
  }
  effect('motor',reduced ? .12 : end,.55+.15*moving.length)
 }
 function brake(freeSpin,i){
  if(freeSpin){
   pulse(1170,0,.26,.18)
   pulse(2620,.004,.18,.085)
   pulse(4400,0,.09,.26,true)
   return
  }
  effect('stop',0,.82+i*.08)
  if(prefs.theme===1){pulse(455,0,.32,.11);pulse(914,.02,.28,.05);return}
  if(prefs.theme===2){pulse(375+i*55,0,.09,.13);pulse(520+i*55,.052,.11,.08);return}
  if(prefs.theme===3){pulse(175,0,.18,.16);pulse(470,.04,.055,.12,true);return}
  pulse(2400,.006,.064,.31,true)
  pulse(490+i*65,.027,.063,.104)
 }
 const reels=[...root.querySelectorAll('.jackReel')]
 let available=Math.floor(wallet.balance())
 state.bank=available+state.risk
 const themes=['Classic Fruits','Egyptian Gold','Neon Nights','Wild West']
 const medals={
  first:L('Prima rotire câștigătoare','Erster Gewinndreh','First winning spin'),
  multi:L('Două sau trei linii câștigătoare','Zwei oder drei Gewinnlinien','Two or three winning lines'),
  free:L('Joacă o rotire gratuită','Ein Freispiel spielen','Play a free spin'),
  wild:L('Blochează un WILD','Ein WILD fixieren','Lock a WILD'),
  wheel:L('Învârte roata bonus','Am Bonusrad drehen','Spin the bonus wheel'),
  chest:L('Deschide un cufăr','Eine Truhe öffnen','Open a chest'),
  pair:L('Deblochează reînvârtirea','Erneutes Drehen freischalten','Unlock a respin'),
  double:L('Patru dublări consecutive','Viermal in Folge verdoppeln','Four doubles in a row'),
  pot:L('Câștigă un jackpot progresiv','Progressiven Jackpot gewinnen','Win a progressive jackpot')
 }
 const prefs={theme:0,volume:30,music:false,haptics:false}
 try{
  const p=JSON.parse(localStorage.onyxJackPrefs)
  if(Number.isInteger(p.theme)&&themes[p.theme])prefs.theme=p.theme
  if(Number.isInteger(p.volume)&&p.volume>=0&&p.volume<=100)prefs.volume=p.volume
  prefs.music=p.music===true
  prefs.haptics=p.haptics===true
 }catch{}
 const canTap=typeof navigator.vibrate==='function'
 function tap(pattern){
  if(canTap&&prefs.haptics&&!document.hidden)try{navigator.vibrate(pattern)}catch{}
 }
 const remember=()=>{try{localStorage.onyxJackPrefs=JSON.stringify(prefs)}catch{}}
 function applyTheme(){
  labels=namesByTheme[prefs.theme]
  faces=artwork[prefs.theme]
  $('.jackPay').innerHTML=table()
  $('.jackLine').innerHTML=lineInfo()
  document.body.setAttribute('data-jack-theme',String(prefs.theme))
  themes.forEach((_,i)=>$('#jackSkin'+i)?.setAttribute('aria-pressed',String(i===prefs.theme)))
 }
 applyTheme()
 let pending=[],toastTimer
 const trophies=new Set(Array.isArray(state.trophies)?Object.keys(medals).filter(id=>state.trophies.includes(id)):[])
 function save(){
  const delta=state.bank-state.risk-available
  wallet.adjust(delta)
  available=Math.floor(wallet.balance())
  state.bank=available+state.risk
  state.net=(state.net||0)+delta
  for(const id of jackAwards(state)){
   if(!trophies.has(id)){trophies.add(id);pending.push(id)}
  }
  state.trophies=[...trophies]
  try{localStorage.onyxJack=JSON.stringify(state)}catch{}
 }
 if(jackAwards(state).some(id=>!trophies.has(id))){save();pending=[]}
 const title=L('Setări și trofee','Einstellungen & Pokale','Settings & trophies')
 const awardTitle=L('Trofee','Pokale','Trophies')
 const options=$('#jackOptions')
 options.setAttribute('aria-label',title)
 options.title=title
 function notify(){
  if(!pending.length)return
  const toast=$('#jackToast')
  clearTimeout(toastTimer)
  toast.textContent='🏆 '+medals[pending[0]]+(pending.length>1?'  +'+(pending.length-1):'')
  toast.hidden=false
  pending=[]
  toastTimer=setTimeout(()=>{toast.hidden=true},2400)
 }
 const music=jackMusic(prefs,()=>{
  remember()
  if($('#jackMusic'))$('#jackMusic').checked=false
  const msg=L('Muzica nu s-a încărcat. Încearcă din nou.','Musik konnte nicht geladen werden. Bitte erneut versuchen.','Music could not load. Try again.')
  if($('#jackAudioError'))$('#jackAudioError').textContent=msg
 })
 options.onclick=()=>{
  if(busy)return
  info(title,'<div id="jackPrefs"><b>'+L('Temă','Design','Theme')+'</b><div class="jackSkins">'+
   themes.map((name,i)=>'<button id="jackSkin'+i+'"><span aria-hidden="true">'+['♣','☥','✧','★'][i]+'</span>'+name+'</button>').join('')+
   '</div><label><input id="jackMusic" type="checkbox">'+L('Muzică de fundal','Hintergrundmusik','Background music')+'</label>'+
   '<label>'+L('Volum','Lautstärke','Volume')+'<input type="range" min="0" max="100" id="jackVolume"><output id="jackLevel"></output></label>'+
   (canTap?'<label><input id="jackVibe" type="checkbox">'+L('Vibrații','Vibration','Vibration')+'</label>':'')+
   '<div id="jackAudioError" role="status"></div><b>🏆 '+awardTitle+' · '+trophies.size+'/'+Object.keys(medals).length+'</b>'+
   Object.entries(medals).map(([id,label])=>'<div class="jackMedal'+(trophies.has(id)?' earned">✓ ':'">○ ')+label+'</div>').join('')+'</div>')
  applyTheme()
  themes.forEach((_,i)=>$('#jackSkin'+i).onclick=()=>{prefs.theme=i;applyTheme();remember();show();tap(12)})
  const toggle=$('#jackMusic'),volume=$('#jackVolume')
  if(canTap){
   const vibe=$('#jackVibe')
   vibe.checked=prefs.haptics
   vibe.onchange=()=>{prefs.haptics=vibe.checked;remember();tap(16)}
  }
  toggle.checked=prefs.music
  toggle.onchange=()=>{
   $('#jackAudioError').textContent=''
   prefs.music=toggle.checked
   remember()
   music.sync()
  }
  volume.value=prefs.volume
  $('#jackLevel').textContent=prefs.volume+'%'
  volume.oninput=()=>{
   prefs.volume=Number(volume.value)
   $('#jackLevel').textContent=prefs.volume+'%'
   remember()
   music.mix()
  }
 }

 const collect=L('Încasează','Nehmen','Collect')
 const double=L('Dublează','Verdoppeln','Double up')
 const red=L('Roșu','Rot','Red'),black=L('Negru','Schwarz','Black')
 const icons=['♥','♦','♠','♣']
 const panel=$('#doublePanel'),prize=$('#jackPrize')
 const actions=$('#jackActions'),regular=$('.jackControls')
 let celebration
 function clearPrize(){
  clearTimeout(celebration)
  prize.classList.remove('cinema')
  prize.hidden=true;prize.innerHTML=''
 }
 function celebrate(){
  clearPrize()
  const ratio=state.win/state.bet
  const big=ratio>=10||!!state.potWin
  prize.classList.toggle('cinema',big)
  tap(big?[32,55,42]:[16,35,16])
  const tier=state.potWin?jackNames[state.tier]:state.win?jackTier(ratio):freeLabel
  const count=!state.win?12:ratio>=50?26:ratio>=20?20:ratio>=10?14:ratio>=5?7:0
  const coins=Array.from({length:count},(_,i)=>
   '<i style="left:'+((i*37+4)%95)+'%;animation-delay:'+((i*71)%480)+'ms;animation-duration:'+(900+i%4*120)+'ms">★</i>').join('')
  const amount=state.win+(state.potWin||0)||state.bonus
  prize.innerHTML=coins+'<strong>'+tier+'<b>+'+fmt(amount)+'</b></strong>'+
   (big?'<button type="button">'+L('Continuă','Weiter','Continue')+'</button>':'')
  prize.hidden=false
  if(big&&prize.querySelector){
   const skip=prize.querySelector('button')
   skip.onclick=clearPrize
   skip.focus?.({preventScroll:true})
  }
  if(state.win&&count&&typeof requestAnimationFrame==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const meter=prize.querySelector('b'),start=performance.now()
   const frame=now=>{
    if(!meter.isConnected||prize.hidden)return
    const t=Math.min(1,Math.max(0,(now-start)/(ratio>=10?1100:600)))
    meter.textContent='+'+fmt(Math.round(amount*(1-(1-t)**3)))
    if(t<1)requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
  }
  celebration=setTimeout(clearPrize,big?2400:state.bonus?1900:850)
 }
 function renderChoice(){
  const showActions=!!state.risk&&!busy
  regular.hidden=showActions
  actions.hidden=!showActions
  panel.hidden=!showActions||!state.cardMode
  if(!showActions)return
  $('#collectJack').textContent=collect+' '+fmt(state.risk)
  $('#doubleJack').hidden=!!state.cardMode
  $('#doubleJack').textContent=double
  $('#halfJack').hidden=!state.cardMode
  $('#halfJack').disabled=state.risk<2
  $('#halfJack').textContent=collect+' ½'
  if(!state.cardMode)return
  $('#jackRisk').textContent=L('În joc','Im Spiel','At risk')+' '+fmt(state.risk)+' → '+fmt(2*state.risk)
  $('#jackAttempts').textContent=L('Încercarea ','Versuch ','Attempt ')+(state.attempts+1)+'/4 · 50/50'
  $('#jackHistory').innerHTML=(state.history||[]).map(n=>'<span class="'+(n<2?'red':'')+'">'+icons[n]+'</span>').join('')
  $('#jackCard').classList.remove('flipped')
  $('#jackCard').innerHTML='<b>♠</b>'
 }
 function choose(action){
  if(busy||!state.risk)return
  if((action==='red'||action==='black')&&!state.cardMode)return
  if(action==='double')stopPayout()
  clearPrize()
  unlock()
  const before=state.risk
  state=jackChoice(state,action)
  save()
  if(action==='red'||action==='black'){
   busy=true
   const card=state.history[0],won=state.lastChoice==='won'
   const tile=$('#jackCard')
   tile.innerHTML='<b class="'+(card<2?'red':'')+'">'+icons[card]+'</b>'
   tile.classList.add('flipped')
   $('#jackAttempts').textContent=won?L('Corect!','Richtig!','Correct!'):L('Pierdut','Verloren','Lost')
   $('#jackRisk').textContent=(won?'+':'−')+fmt(before)
   for(const id of ['redJack','blackJack','halfJack','collectJack'])$('#'+id).disabled=true
   slide()
   if(won){clink(.26);clink(.38)}else pulse(280,.25,.19,.09)
   setTimeout(()=>{
    busy=false
    for(const id of ['redJack','blackJack','halfJack','collectJack'])$('#'+id).disabled=false
    show()
   },matchMedia('(prefers-reduced-motion: reduce)').matches?600:1150)
  }else{
   clink(0);show()
  }
 }
 for(const action of ['double','half','red','black','collect'])$('#'+action+'Jack').onclick=()=>choose(action)
 $('#redJack').textContent='♥ '+red
 $('#blackJack').textContent='♠ '+black
 $('#jackWarning').textContent=L('Dacă greșești, pierzi suma în joc.','Bei falscher Farbe verlierst du den Einsatz.','A wrong guess loses the amount at risk.')
 const full=$('#jackFull')
 const wheelLabel=L('Roata bonus','Bonusrad','Bonus wheel')
 const retryLabel=L('Reînvârte','Neu drehen','Respin')
 const wheelReady=()=>state.wheel&&!state.risk&&!state.respin
 const fmtSector=v=>v<0?'+'+(-v)+' FS':'×'+v
 const disc=$('#wheelDisc')
 disc.innerHTML=wheelSectors.map((v,i)=>'<span style="transform:rotate('+i*45+'deg)">'+fmtSector(v)+'</span>').join('')
 const nativeFull=()=>document.fullscreenElement||document.webkitFullscreenElement
 let focused=false
 function fullLabel(){
  const active=!!nativeFull()||focused
  document.body.classList.toggle('jackFocus',active)
  full.setAttribute('aria-pressed',String(active))
  full.title=active?L('Ieși din ecran complet','Vollbild verlassen','Exit fullscreen'):L('Ecran complet','Vollbild','Fullscreen')
  full.setAttribute('aria-label',full.title)
  full.textContent=active?'✕':'⛶'
 }
 full.onclick=async()=>{
  const page=document.documentElement
  try{
   if(nativeFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
   else if(focused)focused=false
   else{
    const enter=page.requestFullscreen||page.webkitRequestFullscreen
    if(enter)await enter.call(page)
    else focused=true
   }
  }catch{focused=!nativeFull()}
  fullLabel()
  if(focused)window.scrollTo(0,0)
 }
 document.addEventListener?.('fullscreenchange',fullLabel)
 document.addEventListener?.('webkitfullscreenchange',fullLabel)
 document.addEventListener?.('keydown',e=>{if(e.key==='Escape'&&focused){focused=false;fullLabel()}})
 fullLabel()
 const chestLabel=L('Cufăr misterios','Geheimtruhe','Mystery Box')
 const chestPrompt=L('Alege un cufăr','Wähle eine Truhe','Choose a chest')
 const boxReady=()=>!!state.boxes&&!state.wheel&&!state.risk&&!state.respin
 const boxPanel=$('#jackBoxes')
 let picking=false
 function chestResult(){
  return chestLabel+' · +'+(state.win?fmt(state.win):state.bonus+' '+freeLabel)
 }
 function pickBox(i){
  if(busy||!picking||!boxReady())return
  busy=true
  unlock()
  state=openChest(state,i)
  save()
  $('#boxTitle').textContent=chestResult()
  for(let n=0;n<5;n++){
   const el=$('#box'+n)
   el.disabled=true
   el.classList.toggle('opened',i===n)
  }
  clink(0);clink(.15);clink(.32)
  setTimeout(()=>{
   busy=picking=false
   boxPanel.hidden=true
   show()
   $('#spin').focus?.()
  },1250)
 }
 for(let i=0;i<5;i++){
  const el=$('#box'+i)
  el.setAttribute('aria-label',chestLabel+' '+(i+1))
  el.onclick=()=>pickBox(i)
 }
 function revealBoxes(){
  clearPrize()
  picking=true
  $('#boxTitle').textContent=chestPrompt
  for(let n=0;n<5;n++){
   const el=$('#box'+n)
   el.classList.remove('opened')
   el.disabled=false
  }
  boxPanel.hidden=false
  $('#spin').disabled=true
  $('#box0').focus?.()
 }
 function stickyLayer(mask,column,rolling){
  return [0,1,2].map(row=>(mask&cellBit(column,row))?
   '<div class="jackPin" style="top:'+row*100/3+'%">'+(rolling?icon(WILD):'')+'<b>◆</b></div>':'').join('')
 }
 function bonusControls(){
  const hold=state.respin&&!busy
  $('#jackLocks').hidden=!hold
  $('#jackWheel').hidden=!wheelReady()||busy
  $('#wheelProgress').textContent=wheelLabel+' · '+state.progress+'/'+wheelEvery
  $('#wheelProgress').hidden=!!state.wheel
  if(!busy){
   const meter=$('#coinCount')
   meter.textContent=L('Monede','Münzen','Coins')+' '+state.coins+'/'+coinGoal
   meter.classList.toggle('complete',!!state.boxes)
  }
  if(hold){
   for(let i=0;i<3;i++){
    const button=$('#hold'+i),selected=state.held.includes(i)
    button.setAttribute('aria-pressed',String(selected))
    button.textContent=selected?L('Blocat','Fixiert','Held'):L('Blochează','Halten','Hold')
    button.disabled=!selected&&state.held.length===2
   }
  }
  reels.forEach((el,i)=>el.classList.toggle('held',hold&&state.held.includes(i)))
  $('#less').hidden=$('#more').hidden=!!(state.respin||state.wheel||state.boxes)
  if(hold){
   $('#spin').textContent=retryLabel
   $('#spin').disabled=!state.held.length
  }else if(wheelReady())$('#spin').textContent=wheelLabel
  else if(boxReady())$('#spin').textContent=chestLabel
 }
 for(let i=0;i<3;i++)$('#hold'+i).onclick=()=>{
  if(!state.respin||busy)return
  if(state.held.includes(i))state.held=state.held.filter(k=>k!==i)
  else if(state.held.length<2)state.held.push(i)
  save();controls()
 }
 function rollWheel(){
  busy=true;unlock();clink(0)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  state=jackWheel(state)
  save()
  $('#spin').disabled=true
  const ms=reduced?120:2900
  const end=1800-state.sector*45
  disc.style.transform='rotate('+end+'deg)'
  if(!reduced){
   disc.animate?.([{transform:'rotate(0deg)'},{transform:disc.style.transform}],{duration:ms,easing:'cubic-bezier(.15,.64,.18,1)'})
   for(const t of [0,.08,.17,.27,.39,.53,.7,.92,1.2,1.55,2,2.52])pulse(910,t,.055,.11)
  }
  setTimeout(()=>{
   $('#jackMessage').textContent=wheelResult()
   clink(0);clink(.11);clink(.23)
   setTimeout(()=>{
    busy=false;disc.style.transform='';show()
   },1000)
  },ms)
 }
 function wheelResult(){
  return wheelLabel+' · '+(state.win?'+'+fmt(state.win):'+'+state.bonus+' '+freeLabel)
 }
 function controls(){
  const index=jackBets.indexOf(state.bet)
  $('#stake').textContent=fmt(state.bet)
  $('#less').disabled=busy||!!state.free||index===0||!state.bank
  $('#more').disabled=busy||!!state.free||!(jackBets[index+1]<=state.bank)
  $('#spin').disabled=busy
  $('#spin').textContent=state.free?L('Rotire gratuită','Freispiel','Free spin'):state.bank?spinText:reset
  renderChoice();bonusControls()
 }
 function stopped(i,mask=0){
  return '<div class="jackStrip">'+state.grid[i].map((n,row)=>mask&cellBit(i,row)?icon(n).replace('<svg ','<svg class="jackHit" '):icon(n)).join('')+'</div>'+stickyLayer(state.sticky,i,false)+
   (state.coinColumn===i&&state.sector==null&&state.chest==null?'<span class="jackCoin" aria-hidden="true">★</span>':'')
 }
 function show(){
  music.scene(state.free||state.respin||state.wheel||state.boxes||state.cardMode)
  notify()
  if(!state.free&&!state.risk&&!state.respin&&!state.wheel&&!state.boxes&&state.bank<state.bet)state.bet=jackBets.filter(n=>n<=state.bank).pop()||1
  const mask=jackHits(state)
  reels.forEach((el,i)=>el.innerHTML=stopped(i,mask))
  $('#jackBank').textContent=fmt(state.bank-state.risk)
  $('#jackWin').textContent=fmt(state.win+(state.potWin||0))
  state.pots.forEach((amount,i)=>$('#pool'+i).textContent=fmt(amount))
  // Old saves received only the center payout. Do not retroactively award diagonals.
  const bonusBar=$('#bonusJack')
  root.classList.toggle('freeMode',state.free>0)
  bonusBar.textContent=state.free?(state.bonus?'+'+state.bonus+' · ':'')+freeLabel+' · '+state.free:''
  const lines=jackLines(state.reels,state.grid).slice(0,state.lineCount===3?3:1)
  const hits=[],spoken=[]
  const names=L(['Mijloc','Diagonală descendentă','Diagonală ascendentă'],['Mitte','Fallende Diagonale','Steigende Diagonale'],['Middle','Descending diagonal','Ascending diagonal'])
  for(const [i,cls] of ['jackCenter','jackFall','jackRise'].entries()){
   const won=!!(state.sector==null&&state.chest==null&&state.win&&lines[i]?.factor)
   root.classList.toggle(cls,won)
   if(won)hits.push(['→','↘','↗'][i]+' ×'+lines[i].factor)
   if(lines[i])spoken.push(names[i]+' '+lines[i].symbols.map(n=>labels[n]).join(', '))
  }
  const jackpot=lines.some(line=>line.factor>=50)
  const outcome=state.respin?L('Păstrează 1–2 role · Reînvârtire gratuită','1–2 Walzen halten · Kostenlos neu drehen','Hold 1–2 reels · Free respin'):
   wheelReady()?wheelLabel+' · '+L('FS = rotiri gratuite','FS = Freispiele','FS = free spins'):
   state.sector!=null?wheelResult():
   boxReady()?chestPrompt:
   state.chest!=null?chestResult():
   state.potWin?jackNames[state.tier]+' +'+fmt(state.potWin)+' · '+L('încasat','gesichert','banked'):
   state.lastChoice==='lost'?L('Dublare pierdută','Verdopplung verloren','Double lost')+' · '+fmt(state.win):
   state.lastChoice==='won'?(state.risk?L('Dublat','Verdoppelt','Doubled'):L('Încasat','Gesammelt','Collected'))+' · '+fmt(state.win):
   !state.rounds?ready:state.bonus&&!state.win?L('Bonus activat','Bonus aktiviert','Bonus activated'):!state.bank&&!state.free?L('Ai rămas fără fise','Keine Chips mehr','Out of chips'):
   state.win?((jackpot?'JACKPOT · ':'')+hits.join(' + ')+' · +'+fmt(state.win)):L('Fără câștig','Kein Gewinn','No win')
  $('#jackMessage').textContent=outcome
  $('#jackMessage').setAttribute('aria-label',(state.rounds?spoken.join('. ')+'. ':'')+outcome)
  root.classList.toggle('jackWon',state.win>0)
  controls()
 }
 function change(delta){
  if(busy||state.risk||state.free||state.wheel||state.boxes||state.respin)return
  const next=jackBets[jackBets.indexOf(state.bet)+delta]
  if(next&&next<=state.bank){state.bet=next;controls();save();unlock();clink(0)}
 }
 $('#less').onclick=()=>change(-1)
 $('#more').onclick=()=>change(1)
 function spin(){
  if(busy||state.risk||picking)return
  stopPayout()
  clearPrize()
  if(wheelReady()){rollWheel();return}
  if(boxReady()){revealBoxes();return}
  if(state.respin&&!state.held.length)return
  if(!state.bank&&!state.free&&!state.respin){state={...fresh(),pots:state.pots,progress:state.progress,coins:state.coins};save();show();return}
  busy=true
  const old=state
  state=jackRound(old)
  // Commit once before animation so a reload cannot replay or cancel a bet.
  save();controls()
  root.classList.remove('jackWon')
  root.classList.add('jackRunning')
  $('#jackBank').textContent=fmt(old.bank-(old.free||old.respin?0:old.bet))
  $('#bonusJack').textContent=old.free?freeLabel+' · '+old.free:''
  $('#jackWin').textContent='—'
  $('#jackMessage').textContent='•••'
  $('#jackMessage').removeAttribute('aria-label')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  // Read the pre-spin counter so the last free spin keeps the bonus sound.
  const freeSpin=old.free>0&&!old.respin
  tap(10)
  reelSound(reduced,freeSpin,old.respin?old.held:[])
  reels.forEach((el,i)=>{
   const ms=reduced?120:reelMs(i)
   const held=old.respin&&old.held.includes(i)
   el.classList.toggle('held',!!held)
   if(!held&&!reduced){
    const symbols=jackStrip(i,state.reels[i],old.reels[i])
    const count=symbols.length-3
    symbols.splice(0,3,...old.grid[i])
    symbols.splice(count,3,...state.grid[i])
    el.innerHTML='<div class="jackStrip">'+symbols.map(icon).join('')+'</div>'+stickyLayer(old.sticky,i,true)
    el.firstElementChild.animate?.([{transform:'translateY(0)'},{transform:'translateY(-'+count*100+'%)'}],
     {duration:ms,easing:'cubic-bezier(.36,.03,.32,1)',fill:'forwards'})
   }
   setTimeout(()=>{
    el.innerHTML=stopped(i)
    if(reduced?i===2:!held){brake(freeSpin,i);tap(8)}
    if(i===2){
     busy=false;root.classList.remove('jackRunning');show()
     if(state.coinColumn>=0){if(!state.win)clink(.12);$('#coinCount').animate?.([{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:reduced?0:380})}
     if(state.bonus&&!state.win){clink(.05);clink(.22);clink(.42)}
     if(state.win||state.bonus)celebrate()
     if(state.potWin||jackTier(state.win/state.bet)==='JACKPOT'){
      payoutSound=effect('jackpot')
     }else if(state.win){
      if(effects.has('win'))payoutSound=effect('win',0,.78)
      else clink(.09)
     }
    }
   },ms)
  })
 }
 $('#spin').onclick=spin
 $('#help').onclick=()=>info('One Hand Jack','<p>'+L(
  'Începi cu 1.000 de fise virtuale. Alege miza cu − și +, apoi apasă Rotește. O singură miză acoperă rândul central și ambele diagonale. Câștigurile de pe linii diferite se adună.',
  'Du startest mit 1.000 virtuellen Chips. Wähle mit − und + den Einsatz und drücke Drehen. Ein Einsatz gilt für die mittlere Reihe und beide Diagonalen. Gewinne auf mehreren Linien werden addiert.',
  'Start with 1,000 virtual chips. Set your bet with − and +, then tap Spin. One stake covers the middle row and both diagonals. Wins on different lines add up.')+'</p><p>'+L(
  'Trei simboluri identice plătesc miza înmulțită cu valoarea afișată. Exact două simboluri „'+labels[0]+'“ pe aceeași linie plătesc dublu. Plata include miza. La zero fise poți începe un joc nou gratuit.',
  'Drei gleiche Symbole zahlen den Einsatz mal dem angezeigten Faktor. Genau zwei Symbole „'+labels[0]+'“ auf derselben Linie zahlen doppelt. Der Einsatz ist enthalten. Bei null Chips kannst du kostenlos neu starten.',
  'Three matching symbols pay the displayed multiple of your bet. Exactly two “'+labels[0]+'” symbols on the same line pay double. Payouts include the stake. At zero chips you can start a new game for free.')+'</p><p>'+L(
  'WILD înlocuiește orice simbol de bază, dar nu SCATTER. Trei WILD pe o linie plătesc ×100. Fiecare poziție are 3% șanse de WILD și 8% de SCATTER.',
  'WILD ersetzt alle Grundsymbole, aber kein SCATTER. Drei WILD auf einer Linie zahlen ×100. Pro Feld gilt 3 % WILD und 8 % SCATTER.',
  'WILD replaces any base symbol, but never SCATTER. Three WILDs on a line pay ×100. Each cell has a 3% chance of WILD and 8% of SCATTER.')+'</p><p>'+L(
  'Oriunde pe grilă, 3, 4 sau 5+ simboluri SCATTER oferă 5, 10 sau 15 rotiri gratuite. Le pornești pe rând, la miza fixată când ai obținut bonusul. Poți câștiga rotiri suplimentare și în timpul bonusului.',
  '3, 4 oder mindestens 5 SCATTER auf dem Feld geben 5, 10 oder 15 Freispiele. Starte sie einzeln zum ursprünglichen Einsatz. Weitere Freispiele können hinzukommen.',
  '3, 4 or 5+ SCATTERs anywhere award 5, 10 or 15 free spins. Start each spin manually at the original bet. More free spins can be awarded during the bonus.')+'</p><p>'+L(
  'Sticky Wild · Simbolurile WILD de pe rotirea care acordă SCATTER și cele apărute în timpul rotirilor gratuite rămân pe loc până la finalul seriei, inclusiv la prelungire.',
  'Sticky Wild · WILD-Symbole beim SCATTER-Bonus und während der Freispiele bleiben bis zum Ende der Serie einschließlich Verlängerungen stehen.',
  'Sticky Wild · WILDs on the SCATTER trigger and during free spins stay fixed until the series ends, including extensions.')+'</p><p>'+L(
  'La fiecare rotire cu miză care aduce simbolul „'+labels[0]+'“ pe rândul central primești o monedă, chiar dacă apare de mai multe ori. La 10 monede alegi un cufăr din cinci. Premiile sunt 25, 50 sau 100 de fise, 3 sau 5 rotiri gratuite. Premiul se acordă automat.',
  'Pro bezahlter Drehung mit dem Symbol „'+labels[0]+'“ in der mittleren Reihe erhältst du eine Münze. Bei 10 Münzen wählst du eine von fünf Truhen. Du erhältst automatisch 25, 50 oder 100 Chips oder 3 oder 5 Freispiele.',
  'Each paid spin with “'+labels[0]+'” in the middle row earns one coin. At 10 coins, choose one of five chests. You automatically receive 25, 50 or 100 chips, or 3 or 5 free spins.')+'</p><p>'+L(
  'La fiecare 15 rotiri cu miză primești roata bonus. × multiplică miza, FS adaugă rotiri gratuite. Premiile roții intră direct în sold. Dacă ai doi șeptari pe o linie fără niciun câștig sau bonus SCATTER, păstrezi 1–2 role și reînvârți restul gratuit o dată.',
  'Nach 15 bezahlten Drehungen gibt es das Bonusrad. × multipliziert den Einsatz, FS gibt Freispiele. Radgewinne werden direkt gutgeschrieben. Zwei Siebenen auf einer Linie ohne Gewinn oder SCATTER-Bonus erlauben einmaliges kostenloses Nachdrehen mit 1–2 gehaltenen Walzen.',
  'Every 15 paid spins unlock the wheel. × pays a multiple of the bet, FS adds free spins. Wheel awards are banked automatically. Two sevens on a line with no payout or SCATTER bonus let you hold 1–2 reels and respin the rest once for free.')+'</p><p>'+L(
  'Jackpoturi locale, pe acest browser. Fiecare rotire cu miză adaugă 1 / 2 / 5 fise. Trei șeptari reali pe o linie plus 1 WILD în afara ei dau MINI, iar cu 2 sau mai multe dau MAJOR. Trei WILD pe o linie dau GRAND. Se încasează automat doar cel mai mare jackpot eligibil.',
  'Lokale Jackpots in diesem Browser steigen pro bezahlter Drehung um 1 / 2 / 5 Chips. Drei echte Siebenen auf einer Linie mit einem weiteren WILD ergeben MINI, mit mindestens zwei WILD ergeben sie MAJOR. Drei WILD auf einer Linie ergeben GRAND. Nur der höchste passende Jackpot wird automatisch gutgeschrieben.',
  'Jackpots are local to this browser and grow by 1 / 2 / 5 chips per paid spin. Three actual sevens on a line plus one WILD elsewhere award MINI, two or more award MAJOR. Three WILDs on one line award GRAND. Only the highest eligible jackpot is banked automatically.')+'</p><p>'+L(
  'După un câștig poți încasa premiul sau alege Roșu ori Negru. Ai 50% șanse la fiecare încercare. Dacă ghicești, suma în joc se dublează. Altfel o pierzi. Poți încasa jumătate, rotunjită în sus, înainte de a alege. După patru alegeri corecte încasezi automat.',
  'Nach einem Gewinn kannst du ihn nehmen oder Rot bzw. Schwarz wählen. Jede Farbe hat bei jedem Versuch 50 % Chance. Richtig verdoppelt den Einsatz, falsch verliert ihn. Du kannst vorher die Hälfte aufgerundet sichern. Nach vier Treffern wird automatisch ausgezahlt.',
  'Collect your prize or pick red or black. Each guess has an independent 50% chance. A correct guess doubles the amount at risk. A wrong guess loses it. You can bank half, rounded up, before a guess. Four correct guesses automatically collect the prize.')+'</p>')
 $('#stats').onclick=()=>info(L('Statistici','Statistik','Statistics'),[
  [L('Rotiri','Drehungen','Spins'),state.rounds],[freeLabel,state.freePlayed],[L('Cufere deschise','Geöffnete Truhen','Chests opened'),state.opened||0],[L('Câștiguri','Gewinne','Wins'),state.wins],
  [L('Record','Höchstgewinn','Best payout'),state.best],[L('Rezultat net','Netto','Net result'),state.net||0]
 ].map(([label,n])=>'<p>'+label+' · '+fmt(n)+'</p>').join(''))
 show()
}
