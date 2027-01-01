const params=new URLSearchParams(location.search)
const validLang=v=>['de','en','ro'].includes(v)?v:null
let remembered
try{remembered=localStorage.gamesLanguage}catch{}
const locale=validLang(params.get('lang'))||validLang(remembered)||validLang(params.get('from'))||validLang(navigator.language.slice(0,2))||'en'
const L=(ro,de,en)=>({ro,de,en})[locale]
const paths={bj:'Blackjack',holdem:'Poker',cruce:'Cruce',jack:'Jack'}
const route=Object.keys(paths).find(k=>location.pathname.toLowerCase().split('/').includes(paths[k].toLowerCase()))||'bj'
const gameURL=k=>'/Games/'+paths[k]+'?lang='+locale
document.documentElement.lang=locale
const picker=document.querySelector('#lang')
picker.value=locale
picker.setAttribute('aria-label',L('Limba','Sprache','Language'))
picker.onchange=()=>{
 const url=new URL(location.href)
 url.searchParams.set('lang',picker.value)
 location.replace(url)
}
try{localStorage.gamesLanguage=locale}catch{}
const outcome=msg=>{
 const labels={
 'Egalitate':L('Egalitate','Unentschieden','Push'),
 'Blackjack la dealer':L('Blackjack la dealer','Blackjack für den Dealer','Dealer blackjack'),
 'Ai depășit 21':L('Ai depășit 21','Über 21','Bust'),
 'Ai câștigat!':L('Ai câștigat!','Gewonnen!','You win!'),
 'Dealerul câștigă':L('Dealerul câștigă','Dealer gewinnt','Dealer wins')}
 return msg.replace(/^[^+−]+/,s=>(labels[s.trim()]||s.trim())+' ')
}
function term(action){
 const terms={Eliminat:L('Eliminat','Ausgeschieden','Eliminated'),Fold:L('Renunță','Passen','Fold'),Raise:L('Mărește','Erhöhen','Raise'),Call:L('Plătește','Mitgehen','Call'),Check:L('Pas','Schieben','Check'),Bet:L('Pariază','Setzen','Bet')}
 return action.replace(/^[^ ]+/,word=>terms[word]||word)
}
if(document.querySelector('#games')){
 const get=s=>document.querySelector(s)
 get('.brand').href='/Games?lang='+locale
 const labels={games:L('Alege jocul','Spiel wählen','Choose game'),help:L('Reguli','Regeln','Rules'),stats:L('Statistici','Statistik','Statistics'),sound:L('Sunet','Ton','Sound'),brand:L('Jocuri','Spiele','Games')}
 for(const [key,text] of Object.entries(labels)){
  const el=get(key==='brand'?'.brand':'#'+key)
  el.setAttribute('aria-label',text);el.title=text
 }
 get('.seat .label').firstChild.nodeValue=L('Tu ','Du ','You ')
 get('.center div').textContent=L('Blackjack plătește 3 la 2 ◆ Dealerul stă la 17','Blackjack zahlt 3 zu 2 ◆ Dealer hält bei 17','Blackjack pays 3 to 2 ◆ Dealer stands on 17')
 document.querySelectorAll('footer small').forEach((el,i)=>el.textContent=L(['Sold','Miză','Rundă'],['Guthaben','Einsatz','Runde'],['Balance','Bet','Round'])[i])
 get('dialog button').textContent=L('Am înțeles','Verstanden','Got it')
 get('dialog button').onclick=()=>get('dialog').close()
}
