'use strict'
const {randomInt, randomBytes}=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const rules=require('./public/Games/cruce-rules')
const GRACE=30_000, LIFETIME=2*60*60*1000
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function requireRoom(ok,error){if(!ok)throw Object.assign(new Error(error),{codeName:error})}
const isActive=(seat,now)=>seat&&now-seat.seen<GRACE
const teamOrder=[0,2,1,3]
function snapshot(room,me,now){
 const seats=room.seats.map(s=>s?{name:s.name,online:!!isActive(s,now)}:null)
 const out={code:room.code,me,seats,host:room.host,rev:room.rev}
 const q=room.game
 if(!q)return out
 // Rotate the table so every browser sees its own player at the bottom.
 const pos=i=>i==null?i:(i+4-me)%4
 const pair=a=>a&&[a[me%2],a[1-me%2]]
 const cards=a=>a.map(({id,c})=>({id:pos(id),c}))
 out.game={
  first:pos(q.first),turn:pos(q.turn),caller:pos(q.caller),round:q.round,
  phase:q.phase,bid:q.bid,bids:q.bids,trump:q.trump,elapsed:now-room.changed,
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
 db.exec('PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, expires INTEGER NOT NULL, data TEXT NOT NULL);')
 const read=db.prepare('SELECT data FROM rooms WHERE code=? AND expires>?')
 const save=db.prepare('INSERT OR REPLACE INTO rooms VALUES(?,?,?)')
 function transact(body){
  const now=clock(),{op,token,rev,n}=body
  let code=body.code,room,me,dirty=false,issued
  requireRoom(['create','join','sync','start','switch','play','leave'].includes(op),'invalid')
  if(op==='create'){
   db.prepare('DELETE FROM rooms WHERE expires<=?').run(now)
   requireRoom(db.prepare('SELECT count(*) AS n FROM rooms').get().n<500,'busy')
   do{code=Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('')}while(read.get(code,now))
   room={code,host:0,rev:0,seats:[null,null,null,null],changed:now}
  }else{
   requireRoom(typeof code==='string'&&/^[A-Z2-9]{8}$/.test(code),'missing')
   const row=read.get(code,now)
   requireRoom(row,'missing')
   room=JSON.parse(row.data)
  }
  const seats=room.seats
  const touch=()=>{dirty=true;room.rev++}
  for(let i=0;i<4;i++){
   const s=seats[i]
   if(!s||isActive(s,now)||s.away)continue
   if(room.game)s.away=true
   else seats[i]=null
   touch()
  }
  if(op==='create'||op==='join'){
   requireRoom(!room.game,'started')
   const name=typeof body.name==='string'?body.name.trim():''
   requireRoom(/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,13}$/u.test(name),'name')
   requireRoom(!seats.some(s=>s?.name.toLowerCase()===name.toLowerCase()),'duplicate')
   me=teamOrder.find(i=>!seats[i])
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
   if(op==='leave'){seats[me]=null;touch()}
  }
  if(!isActive(seats[room.host],now)){
   room.host=seats.findIndex(s=>isActive(s,now))
   touch()
  }
  const game=rules(room.game,randomInt,true)
  const update=()=>{room.game=game.state;room.changed=now;touch()}
  if(op==='start'||op==='switch'){
   requireRoom(!room.game&&room.host===me,'host')
   requireRoom(body.rev===room.rev,'stale')
   if(op==='start'){
    requireRoom(seats.filter(Boolean).length>=2,'friends')
    game.deal(true);update()
   }else{
    requireRoom(Number.isInteger(n)&&n>=0&&n<4&&n!==me,'invalid')
    const opposite=(me+2)%4
    ;[seats[opposite],seats[n]]=[seats[n],seats[opposite]]
    touch()
   }
  }else if(op==='play'){
   const q=room.game
   requireRoom(q&&room.rev===rev,'stale')
   if(['end','pass','over'].includes(q.phase)){
    requireRoom(n===0&&me===room.host,'host')
   }else requireRoom(q.turn===me&&game.allowed(n),'turn')
   game.pick(n);update()
  }else if(room.game&&op==='sync'){
   const q=room.game,age=now-room.changed
   if(q.phase==='take'&&age>=4850){game.pick();update()}
   else if(['bid','choose','play'].includes(q.phase)&&!isActive(seats[q.turn],now)&&age>=850){
    game.pick(game.robot());update()
   }
  }
  if(!seats.some(Boolean))db.prepare('DELETE FROM rooms WHERE code=?').run(code)
  else if(dirty)save.run(code,now+LIFETIME,JSON.stringify(room))
  if(op==='leave')return {left:true}
  if(op==='sync'&&room.rev===rev)return {same:true}
  return {...snapshot(room,me,now),token:issued}
 }
 function request(body){
  requireRoom(body&&typeof body==='object','invalid')
  db.exec('BEGIN IMMEDIATE')
  try{const response=transact(body);db.exec('COMMIT');return response}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 return {request,close:()=>db.close()}
}
module.exports={createService}
