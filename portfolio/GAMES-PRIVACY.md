# ONYX – verificări înainte de publicare

Cruce este accesibil publicului adult. Blackjack, Poker și Jack necesită sesiunea CMS a proprietarului. Nu distribui parola sau cookie-ul CMS. Restricția se aplică noilor cereri. Ea nu poate retrage fișierele descărcate anterior. Nginx trebuie să trimită toate cererile /Games către aplicația Node, inclusiv fișierele statice.

1. Rulează `bash deploy/privacy-check.sh` după instalare. Verifică separat dacă domeniul fără www, CDN-urile sau alte aliasuri servesc fișierele direct. Investighează orice diferență față de codurile HTTP afișate.
2. Verifică în CMS numele, e-mailul, adresa și Impressum. Verifică manual pagina generală /privacy și /Games/Privacy în DE, EN și RO. Verifică temeiurile de prelucrare, destinatarii, eventualii furnizori externi și termenele reale cu un specialist. Confirmă că primești sesizările și poți respecta termenele de ștergere.
3. Verifică politica Nginx/logrotate, jurnalele PM2, eventualul proxy, găzduirea, copiile de sistem și căsuța de raportări. Scriptul de backup al portofoliului nu include cruce.db. Copiile de disc sau arhivele externe pot să o includă. Stabilește și documentează termenele înainte de a promite o durată exactă.
4. Camerele expiră la două ore după ultima actualizare. Baza este curățată la pornire și la fiecare minut. Ștergerea logică din baza activă nu garantează dispariția din copii sau jurnale SQLite. La cereri de ștergere nu solicita parola, tokenul sau fotografia originală.
5. Confirmarea 18+ este o declarație. Evaluează separat protecția minorilor și riscurile chatului. Păstrează jocurile de casino private până la evaluarea juridică. Nu introduce cumpărarea, transferul sau conversia fiselor în bani ori premii.
6. Verifică pe un profil nou de browser refuzul salvării, acordul, retragerea și ștergerea. Nu confunda ștergerea locală cu ștergerea chatului de pe server.

## Resurse

- jack-win.mp3 a fost furnizat de proprietar. Titlul și identificatorul corespund [You Win Sequence 1 de floraphonic](https://pixabay.com/sound-effects/musical-you-win-sequence-1-183948/). Păstrează dovada licenței de la descărcare și verifică distribuirea fișierului în depozit înainte de a-l face public.
- jack-lounge.mp3 și jack-bonus.mp3 au fost generate pentru joc. Păstrează evidența provenienței și a condițiilor de utilizare. Simbolurile jocului sunt desenate în cod.
- Consultă [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html), [RGPD](https://eur-lex.europa.eu/eli/reg/2016/679/oj), [§ 5 JMStV](https://www.gesetze-bayern.de/Content/Document/JMStV-5) și [§ 18 MStV](https://www.gesetze-bayern.de/Content/Document/MStV-18).
