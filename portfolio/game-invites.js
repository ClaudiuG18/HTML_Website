'use strict'
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,createHash}=require('node:crypto')
const digest=value=>createHash('sha256').update(value).digest('hex')
const token=()=>randomBytes(24).toString('base64url')
const validToken=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{32}$/.test(s)
function invites(file,clock=Date.now){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA busy_timeout=2000; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS invites(
 id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, expires INTEGER NOT NULL,
 code TEXT UNIQUE, ticket TEXT UNIQUE, used INTEGER
 )`)
 const purge=db.prepare('DELETE FROM invites WHERE expires<=?')
 const cleanup=()=>purge.run(clock())
 cleanup()
 const interval=setInterval(()=>{try{cleanup()}catch(e){console.error('Invite cleanup',e.code)}},60000)
 interval.unref()
 const lookup=db.prepare('SELECT id FROM invites WHERE ticket=? AND expires>?')
 const list=db.prepare('SELECT id,label,expires,used FROM invites WHERE expires>? ORDER BY id DESC')
 const insert=db.prepare('INSERT INTO invites(label,expires,code) VALUES(?,?,?)')
 const redeem=db.prepare('UPDATE invites SET code=NULL,ticket=?,used=? WHERE code=? AND expires>? RETURNING expires')
 const remove=db.prepare('DELETE FROM invites WHERE id=?')
 const signout=db.prepare('DELETE FROM invites WHERE ticket=?')
 return {
  list:()=>list.all(clock()),
  issue(label,days){
   if(typeof label!=='string'||!/^([\p{L}\p{N} ._-]){1,32}$/u.test(label.trim())||![1,7,30].includes(days))return null
   cleanup()
   if(list.all(clock()).length>=40)return null
   const code=token(),expires=clock()+days*86400000
   const id=insert.run(label.trim(),expires,digest(code)).lastInsertRowid
   return {id,code,expires}
  },
  redeem(code){
   if(!validToken(code))return null
   const ticket=token(),now=clock()
   const row=redeem.get(digest(ticket),now,digest(code),now)
   return row?{ticket,expires:row.expires}:null
  },
  active:s=>validToken(s)&&!!lookup.get(digest(s),clock()),
  revoke:id=>Number.isSafeInteger(id)&&!!remove.run(id).changes,
  logout(s){if(validToken(s))signout.run(digest(s))},
  close(){clearInterval(interval);db.close()}
 }
}
module.exports=invites
