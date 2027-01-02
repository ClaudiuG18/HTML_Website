# ONYX – verificări înainte de publicare

Toate cele patru jocuri sunt publice, fără cont sau invitație. Codul este necesar pentru a intra în camera altcuiva. Nu distribui parola sau cookie-ul CMS. Nginx trebuie să trimită toate cererile /Games către aplicația Node, inclusiv fișierele statice.

1. Rulează `bash deploy/privacy-check.sh` după instalare. Verifică separat dacă domeniul fără www, CDN-urile sau alte aliasuri servesc fișierele direct. Investighează orice diferență față de codurile HTTP afișate.
2. Verifică în CMS numele, e-mailul, adresa și Impressum. Verifică manual pagina generală /privacy și /Games/Privacy în DE, EN și RO. Verifică temeiurile de prelucrare, destinatarii, eventualii furnizori externi și termenele reale cu un specialist. Confirmă că primești sesizările și poți respecta termenele de ștergere.
3. Verifică politica Nginx/logrotate, jurnalele PM2, eventualul proxy, găzduirea, copiile de sistem și căsuța de raportări. Scriptul de backup al portofoliului nu include cruce.db. Copiile de disc sau arhivele externe pot să o includă. Stabilește și documentează termenele înainte de a promite o durată exactă.
4. Camerele expiră la două ore după ultima actualizare. Baza este curățată la pornire și la fiecare minut. Ștergerea logică din baza activă nu garantează dispariția din copii sau jurnale SQLite. La cereri de ștergere nu solicita parola, tokenul sau fotografia originală.
5. Confirmarea 18+ este o declarație. Evaluează separat protecția minorilor și riscurile chatului. Înainte de publicare cere o evaluare a simulărilor de cazinou și a măsurilor necesare pentru protecția minorilor. Nu introduce cumpărarea, transferul sau conversia fiselor în bani ori premii.
6. Verifică pe un profil nou de browser refuzul salvării, acordul, retragerea și ștergerea. Nu confunda ștergerea locală cu ștergerea chatului de pe server.

## Resurse

- jack-win.mp3 a fost furnizat de proprietar. Titlul și identificatorul corespund [You Win Sequence 1 de floraphonic](https://pixabay.com/sound-effects/musical-you-win-sequence-1-183948/). Păstrează dovada licenței de la descărcare și verifică distribuirea fișierului în depozit înainte de a-l face public.
- jack-lounge.mp3 și jack-bonus.mp3 au fost generate pentru joc. Păstrează evidența provenienței și a condițiilor de utilizare. Simbolurile jocului sunt desenate în cod.
- Consultă [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html), [RGPD](https://eur-lex.europa.eu/eli/reg/2016/679/oj), [§ 5 JMStV](https://www.gesetze-bayern.de/Content/Document/JMStV-5) și [§ 18 MStV](https://www.gesetze-bayern.de/Content/Document/MStV-18).

## Verificări pentru acces public

Într-o filă nouă verifică accesul la toate jocurile cu și fără salvare opțională, inclusiv de pe mobil. Testează doi jucători pe dispozitive diferite. Confirmarea 18+ este transmisă la crearea sau intrarea în cameră. Nu verifică identitatea și poate fi ocolită. Butonul din chat oprește afișarea locală a mesajelor noi și golește istoricul afișat. Mesajele din cameră rămân pe server până la expirarea lor.

Limita globală este de 10 camere. Se permit 5 încercări de creare pe minut pentru fiecare IP. Verifică dacă Nginx trimite adresa reală a clientului către Node și dacă portul intern este accesibil doar local. Testează funcția de raportare și verifică adresa din CMS.

Dacă ai instalat anterior versiunea cu invitații, cookie-ul vechi este eliminat la accesarea jocurilor. Aplicația nu mai citește game-invites.db. După confirmarea instalării, verifică separat eliminarea bazei vechi și a copiilor de siguranță conform termenelor de păstrare. Evită restaurarea unei baze cu invitații expirate sau revocate.
