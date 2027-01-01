document.title=document.querySelector('h1').textContent=L('Jocuri','Spiele','Games')
const back=document.querySelector('#back')
back.textContent='← '+L('Portofoliu','Portfolio','Portfolio')
back.href='/?lang='+(locale==='de'?'de':'en')
const games=[
 ['bj','Blackjack','A<b>♠</b>','K<b>♦</b>',L('Joacă împotriva dealerului și apropie-te de 21.','Spiele gegen den Dealer und komm möglichst nah an 21.','Take on the dealer and get as close to 21 as you can.')],
 ['holdem','Texas Hold’em','Q<b>♣</b>','Q<b>♥</b>',L('Înfruntă trei adversari într-un turneu cu fise virtuale.','Tritt im Turnier mit virtuellen Chips gegen drei Gegner an.','Face three opponents in a tournament with virtual chips.')],
 ['cruce','Cruce','X<svg viewBox="0 0 50 60"><path fill="#298353" d="M25 51Q-4 36 25 3Q54 36 25 51Z"/><path d="M25 58V15M25 32L16 23M25 41L36 30" stroke="#f6db85" fill="none"/></svg>','4<b>♥</b>',L('Licitează, alege tromful și câștigă în echipă.','Reize, wähle Trumpf und gewinne mit deinem Partner.','Bid, choose trumps and win tricks with your partner.')],
 ['jack','One Hand Jack','','',L('Trage de manetă și aliniază trei simboluri pe linia centrală.','Zieh den Hebel und bringe drei Symbole auf die mittlere Linie.','Pull the lever and line up three symbols on the center line.')]]
document.querySelector('nav').innerHTML=games.map(([key,title,a,b,desc])=>'<a href="'+gameURL(key)+'"><figure aria-hidden="true">'+(key==='jack'?'<em>777</em>':'<i class="'+(key==='cruce'?'leaf':'')+'">'+a+'</i><i>'+b+'</i>')+'</figure><h2>'+title+'</h2><p>'+desc+'</p><strong>'+L('Joacă','Spielen','Play')+' →</strong></a>').join('')
