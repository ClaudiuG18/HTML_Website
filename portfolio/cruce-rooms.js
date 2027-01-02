'use strict'
const {randomInt, randomBytes}=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const rules=require('./public/Games/cruce-rules')
const tables=require('./card-tables')
const MAX_ROOMS=10
const BREAK_MS=300_000
const GRACE=30_000, LIFETIME=2*60*60*1000
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function requireRoom(ok,error){if(!ok)throw Object.assign(new Error(error),{codeName:error})}
const isActive=(seat,now)=>seat&&now-seat.seen<GRACE
const teamOrder=[0,2,1,3]
function snapshot(room,me,now){
 const seats=room.seats.map(s=>s?{name:s.name,photo:s.photo||null,online:!!isActive(s,room.pause?.start??now)}:null)
 const out={code:room.code,me,seats,host:room.host,rev:room.rev}
 out.used=!!room.seats[me].used
 out.pause=room.pause?{by:room.pause.by,name:room.pause.name,remaining:room.pause.until-now}:null
 const q=room.game
 if(!q)return out
 if(room.kind&&room.kind!=='cruce'){out.game=tables.view(q,me);return out}
 // Rotate the table so every browser sees its own player at the bottom.
 const pos=i=>i==null?i:(i+4-me)%4
 const pair=a=>a&&[a[me%2],a[1-me%2]]
 const cards=a=>a.map(({id,c})=>({id:pos(id),c}))
 out.game={
  first:pos(q.first),turn:pos(q.turn),caller:pos(q.caller),round:q.round,
  phase:q.phase,bid:q.bid,bids:q.bids,trump:q.trump,elapsed:(room.pause?.start??now)-room.changed,
  score:pair(q.score),raw:pair(q.raw),delta:pair(q.delta),
  note:q.note?{id:pos(q.note.id),bonus:q.note.bonus}:null,
  hands:[0,1,2,3].map(i=>i?Array(q.hands[(i+me)%4].length).fill(null):q.hands[me]),
  pending:q.turn===me?q.pending:null,table:cards(q.table),
  tricks:q.tricks.filter(t=>t.winner%2===me%2).map(t=>({...t,winner:pos(t.winner),cards:cards(t.cards)}))
 }
 return out
}
function createService(file,clock=Date.now){
 const db=new DatabaseSync(file)
 db.exec('PRAGMA secure_delete=ON; PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, expires INTEGER NOT NULL, data TEXT NOT NULL);')
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE, data TEXT NOT NULL)')
 const purge=db.prepare('DELETE FROM rooms WHERE expires<=?')
 const cleanup=()=>purge.run(clock()).changes
 cleanup()
 const interval=setInterval(()=>{
  try{cleanup()}catch(e){console.error('Room cleanup failed',e.code)}
 },60000)
 interval.unref()
 const read=db.prepare('SELECT data FROM rooms WHERE code=? AND expires>?')
 const save=db.prepare('INSERT INTO rooms VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data,expires=excluded.expires')
 function transact(body){
  const now=clock(),{op,token,rev,n}=body
  const kind=body.kind??'cruce'
  requireRoom(['bj','holdem','cruce'].includes(kind),'invalid')
  const cards=kind!=='cruce'
  let refund,code=body.code,room,me,dirty=false,issued
  requireRoom(['create','join','sync','start','switch','play','leave','pause','resume','avatar','chat'].includes(op),'invalid')
  if(op==='create'){
   purge.run(now)
   requireRoom(db.prepare('SELECT count(*) AS n FROM rooms').get().n<MAX_ROOMS,'busy')
   do{code=Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('')}while(read.get(code,now))
   room={code,kind,host:0,rev:0,seats:[null,null,null,null],changed:now}
  }else{
   requireRoom(typeof code==='string'&&/^[A-Z2-9]{8}$/.test(code),'missing')
   const row=read.get(code,now)
   requireRoom(row,'missing')
   room=JSON.parse(row.data)
   requireRoom((room.kind||"cruce")===kind,"missing")
  }
  const seats=room.seats
  const touch=()=>{dirty=true;room.rev++}
  function unfreeze(end){
   const duration=end-room.pause.start
   room.changed+=duration
   for(const s of seats)if(s&&!s.away)s.seen=Math.min(end,s.seen+duration)
   delete room.pause
   touch()
  }
  if(room.pause&&now>=room.pause.until)unfreeze(room.pause.until)
  const activeTime=room.pause?.start??now
  function removePhoto(s){
   if(s?.photo)db.prepare('DELETE FROM photos WHERE id=? AND code=?').run(s.photo,code)
  }
  for(let i=0;i<4;i++){
   const s=seats[i]
   if(!s||isActive(s,activeTime)||s.away)continue
   if(room.game)s.away=true
   else {removePhoto(s);seats[i]=null}
   touch()
  }
  if(op==='create'||op==='join'){
   requireRoom(!room.game,'started')
   const name=typeof body.name==='string'?body.name.trim():''
   requireRoom(/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,13}$/u.test(name),'name')
   requireRoom(!seats.some(s=>s?.name.toLowerCase()===name.toLowerCase()),'duplicate')
   me=(cards?[0,1,2,3]:teamOrder).find(i=>!seats[i])
   requireRoom(me!==undefined,'full')
   issued=randomBytes(24).toString('hex')
   seats[me]={name,token:issued,seen:now}
   touch()
  }else{
   me=seats.findIndex(s=>s&&s.token===token)
   requireRoom(me!==-1,'session')
   const s=seats[me]
   if(s.away){s.away=false;touch()}
   if(now-s.seen>=4000||op!=='sync'){s.seen=now;dirty=true}
   if(op==='leave'){
    if(room.pause?.by===me)unfreeze(now)
    if(cards)refund=room.game?.seats[me].stack??200
    removePhoto(s);seats[me]=null;touch()
   }
  }
  if(!isActive(seats[room.host],activeTime)){
   room.host=seats.findIndex(s=>isActive(s,activeTime))
   touch()
  }
  // Chat has an independent cursor. A message must never invalidate a card play.
  if(op==='chat'){
   const sender=seats[me]
   const text=typeof body.text==='string'?body.text.replace(/[\x00-\x1f\x7f]/g,' ').trim():''
   requireRoom(text.length>0&&text.length<=240,'message')
   requireRoom(sender.lastChat==null||now-sender.lastChat>=1000,'slow')
   sender.lastChat=now
   room.chat??=[]
   room.chat.push({id:(room.chat.at(-1)?.id??0)+1,name:sender.name,text})
   if(room.chat.length>50)room.chat.shift()
  }
  let photo
  if(op==='avatar'||((op==='create'||op==='join')&&body.avatar)){
   photo=body.avatar
   requireRoom(photo===null||(typeof photo==='string'&&photo.length<=32768&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo)),'avatar')
   removePhoto(seats[me])
   seats[me].photo=photo?randomBytes(12).toString('hex'):null
   touch()
  }
  const game=cards?tables.engine(kind,room.game):rules(room.game,randomInt,true)
  const update=()=>{room.game=game.state;room.changed=now;touch()}
  if(op==='pause'){
   requireRoom(room.game&&room.game.phase!=='over'&&!room.pause&&!seats[me].used,'unavailable')
   seats[me].used=true
   room.pause={by:me,name:seats[me].name,start:now,until:now+BREAK_MS}
   touch()
  }else if(op==='resume'){
   requireRoom(room.pause?.by===me,'unavailable')
   unfreeze(now)
  }else if(op==='start'||op==='switch'){
   requireRoom(!room.game&&room.host===me,'host')
   requireRoom(body.rev===room.rev,'stale')
   if(op==='start'){
    requireRoom(seats.filter(Boolean).length>=2,'friends')
    game.deal(true);update()
   }else{
    requireRoom(!cards&&Number.isInteger(n)&&n>=0&&n<4&&n!==me,'invalid')
    const opposite=(me+2)%4
    ;[seats[opposite],seats[n]]=[seats[n],seats[opposite]]
    touch()
   }
  }else if(op==='play'){
   const q=room.game
   requireRoom(!room.pause,'paused')
   requireRoom(q&&room.rev===rev,'stale')
   if(cards){
    if(q.done)requireRoom(q.phase!=='over'&&me===room.host&&n==='next','host')
    else requireRoom(q.actor===me,'turn')
    requireRoom(n!==undefined&&game.pick(n),'invalid')
   }else if(['end','pass','over'].includes(q.phase)){
    requireRoom(n===0&&me===room.host,'host')
   }else requireRoom(q.turn===me&&game.allowed(n),'turn')
   if(!cards&&q.phase==='over')for(const s of seats)if(s)s.used=false
   if(!cards)game.pick(n)
   update()
  }else if(!room.pause&&room.game&&op==='sync'){
   const q=room.game,age=now-room.changed
   if(cards){
    if(!q.done&&age>=800&&(q.actor<0||!isActive(seats[q.actor],now))){game.pick();update()}
   }else if(q.phase==='take'&&age>=2850){game.pick();update()}
   else if(['bid','choose','play'].includes(q.phase)&&!isActive(seats[q.turn],now)&&age>=850){
    game.pick(game.robot());update()
   }
  }
  if(!seats.some(Boolean))db.prepare('DELETE FROM rooms WHERE code=?').run(code)
  else if(dirty)save.run(code,now+LIFETIME,JSON.stringify(room))
  if(photo)db.prepare('INSERT INTO photos VALUES(?,?,?)').run(seats[me].photo,code,photo)
  if(op==='leave')return cards?{left:true,refund}:{left:true}
  const after=Number.isSafeInteger(body.after)?body.after:0
  const messages=room.chat?.filter(m=>m.id>after)
  const chat=messages?.length?{messages}:{}
  if(op==='chat')return chat
  if(op==='sync'&&room.rev===rev)return {same:true,remaining:room.pause?room.pause.until-now:0,...chat}
  const out={...snapshot(room,me,now),...chat}
  for(const s of out.seats){
   if(s?.photo&&!(Array.isArray(body.known)&&body.known.includes(s.photo))){
    s.image=db.prepare('SELECT data FROM photos WHERE code=? AND id=?').get(code,s.photo)?.data
   }
  }
  return {...out,token:issued}
 }
 function request(body){
  requireRoom(body&&typeof body==='object','invalid')
  db.exec('BEGIN IMMEDIATE')
  try{const response=transact(body);db.exec('COMMIT');return response}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 return {request,cleanup,close:()=>{clearInterval(interval);db.close()}}
}
module.exports={createService}
