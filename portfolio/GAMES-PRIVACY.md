# ONYX – verificări înainte de publicare

Toate cele patru jocuri necesită invitație sau sesiunea CMS a proprietarului. Nu distribui parola sau cookie-ul CMS. Restricția se aplică noilor cereri. Ea nu poate retrage fișierele descărcate anterior. Nginx trebuie să trimită toate cererile /Games către aplicația Node, inclusiv fișierele statice.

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

## Acces privat

În CMS → Invitații ONYX generează câte o invitație pentru fiecare prieten adult. Folosește pseudonime. Copiază linkul imediat și trimite-l individual. Oricine are codul îl poate activa primul. Activarea nu verifică identitatea sau vârsta. Codul este în fragmentul linkului și este trimis în corpul cererii de activare. Nu loga corpuri de cerere sau cookie-uri.

Cele 40 de locuri pentru invitații includ codurile neutilizate și sesiunile activate. Valabilitatea de 1, 7 sau 30 de zile începe la emitere. Ștergerea cookie-ului sau schimbarea browserului necesită o nouă invitație. Revocă manual vechea invitație. O cameră are propriul cod, separat de acces. Limita globală este de 10 camere.

Baza game-invites.db se află în directorul privat de date. Verifică și copiile de siguranță. Restaurarea unei copii mai vechi poate reactiva accesuri revocate sau coduri consumate. Revocarea blochează cererile următoare. Interfața unui invitat online verifică accesul la fiecare minut cât pagina este vizibilă și la revenirea în filă. Un joc solo deja încărcat poate continua offline.

## Subdomeniu opțional

Domeniul actual funcționează fără schimbări DNS. Pentru games.claudiu-ghise.de configurează separat DNS către server, certificat TLS și un bloc Nginx dedicat. Redirecționează / la /Games, iar /impressum și /privacy către domeniul principal. Trimite doar /Games și /Games/ cu toate resursele către http://127.0.0.1:3080, fără cache, cu Host $host, X-Forwarded-Proto $scheme și X-Forwarded-For $remote_addr. Respinge celelalte căi inclusiv /admin și /api. Verifică nginx -t înainte de reîncărcare. Verifică și pe acest domeniu răspunsurile din deploy/privacy-check.sh înainte de a selecta subdomeniul în CMS.

Cookie-urile sunt separate pe domenii. Pe subdomeniu și proprietarul folosește o invitație. Folosește același domeniu pentru activare și linkurile camerelor. Selectorul din CMS modifică doar linkul generat. Cele două adrese folosesc aceeași bază de invitații.
