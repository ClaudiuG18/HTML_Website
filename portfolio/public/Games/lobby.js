document.title=document.querySelector('h1').textContent=L('Jocuri','Spiele','Games')
const back=document.querySelector('#back')
back.textContent='← '+L('Portofoliu','Portfolio','Portfolio')
back.href='/?lang='+(locale==='de'?'de':'en')
const games=[
 ['bj','Blackjack','A<b>♠</b>','K<b>♦</b>',L('Înfruntă dealerul solo sau împreună cu prietenii.','Spiele allein oder mit Freunden gegen den Dealer.','Play against the dealer solo or with friends.')],
 ['holdem','Texas Hold’em','Q<b>♣</b>','Q<b>♥</b>',L('Joacă un turneu solo sau invită până la 3 prieteni.','Spiele ein Soloturnier oder lade bis zu 3 Freunde ein.','Play a solo tournament or invite up to 3 friends.')],
 ['cruce','Cruce','X<svg viewBox="0 0 50 60"><path fill="#298353" d="M25 51Q-4 36 25 3Q54 36 25 51Z"/><path d="M25 58V15M25 32L16 23M25 41L36 30" stroke="#f6db85" fill="none"/></svg>','4<b>♥</b>',L('Licitează, alege tromful și câștigă în echipă.','Reize, wähle Trumpf und gewinne mit deinem Partner.','Bid, choose trumps and win tricks with your partner.')],
 ['jack','One Hand Jack','','',L('Aliniază trei simboluri pe linia verde.','Bringe drei gleiche Symbole auf die grüne Linie.','Line up three matching symbols on the green line.')]]
onyxPrivacy.mount(()=>{
document.querySelector('nav').innerHTML=games.filter(([k])=>k==='cruce'||document.documentElement.dataset.owner==='yes').map(([key,title,a,b,desc])=>'<a href="'+gameURL(key)+'"><figure aria-hidden="true">'+(key==='jack'?'<em>777</em>':'<i class="'+(key==='cruce'?'leaf':'')+'">'+a+'</i><i>'+b+'</i>')+'</figure><h2>'+title+'</h2><p>'+desc+'</p><strong>'+(key==='jack'?L('Joacă','Spielen','Play'):'Solo · Multiplayer 2–4')+' →</strong></a>').join('')

})
