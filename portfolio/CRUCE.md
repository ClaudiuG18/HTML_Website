# Cruce multiplayer

Modul multiplayer rulează în același proces Express ca portofoliul. Folosește cereri POST la aproximativ 800 ms și SQLite prin Node. Nu necesită port nou, Socket.IO sau pachete suplimentare. Rulează cu versiunea Node declarată în package.json și cu configurația existentă a portofoliului.

## Verificare înainte de publicare

Din directorul portfolio al unei copii de test cu dependențele instalate, rulează

```sh
node --test cruce-rooms.test.js
npm test
```

Publică împreună server.js, render.js, cruce-rooms.js și directorul public/Games din aceeași versiune, prin procesul de publicare al portofoliului. Păstrează DATA_DIR și configurația CMS. Procesul trebuie să poată scrie în DATA_DIR, în afara rădăcinii publice. Serverul creează cruce.db și fișierele WAL. Nu le expune prin Nginx și nu le salva în Git. Nu este necesară reinițializarea CMS.

Nginx trebuie să direcționeze /Games și toate subrutele sale către Express, inclusiv POST /Games/Cruce/room, fără cache. Păstrează HTTPS. După actualizare, repornește doar procesul PM2 al portofoliului care servește ruta. Verifică mai întâi cu pm2 describe claudiu-portfolio ce versiune și director folosește.

## Probă pe două dispozitive

1. Deschide /Games/Cruce și apasă Multiplayer. Creează o cameră cu un pseudonim.
2. Deschide invitația pe alt dispozitiv sau într-o fereastră privată. Introdu alt pseudonim și intră în cameră. Nu duplica fila gazdei deoarece o filă duplicată poate moșteni sesiunea.
3. Gazda poate schimba partenerul și pornește partida. Cu doi oameni apar doi NPC, cu trei oameni apare unul, iar cu patru oameni toate locurile sunt ocupate.
4. Verifică dacă vezi numai cărțile tale. Joacă o levată și compară scorul și istoricul la parteneri. Reîncarcă pagina în aceeași filă pentru a reveni la masă.
5. Oprește conexiunea unui jucător pentru circa 35 de secunde. Un NPC îi preia locul. La reconectarea în aceeași filă, jucătorul își recuperează locul. Dacă gazda lipsește, un alt jucător preia rolul.

## Limite

Serverul acceptă cel mult 10 camere de Cruce simultan, inclusiv cele în așteptare. La limită poți intra în camere existente cu locuri libere sau poți juca local. Invitația conține codul camerei. Oricine are codul poate intra înainte de start, până la patru persoane. În timpul partidei nu mai sunt admiși jucători noi. Ieșirea explicită renunță la loc. La închiderea filei se poate pierde sesiunea. Istoricul nu pune pe pauză partida online. Serverul avansează la cererile clienților conectați. Fără clienți jocul nu avansează în fundal. Camerele expiră după două ore de inactivitate, iar datele expirate se curăță la crearea altor camere. Fiecare client își alege limba.

## Pauză și avatar

Fiecare persoană are o pauză de cinci minute pe partidă până la 21. Butonul este disponibil și când joacă altcineva. Confirmarea este obligatorie. Serverul suspendă mutările, NPC-urile și timpul de afișare al levatei. Toți văd cine a cerut pauza și timpul rămas. Doar inițiatorul poate relua mai devreme. Ieșirea explicită a acestuia reia jocul. La expirare, prima sincronizare reia automat partida. O partidă nouă resetează pauzele.

Alege Avatar înainte de a crea camera sau de a intra. Poți schimba sau elimina poza și din cameră sau de la masă. Browserul decupează central imaginea la 144 × 144 și trimite un JPEG redus. Alege o imagine de până la 25 MB pe care browserul o poate deschide. Dacă HEIC nu este acceptat, folosește JPEG sau PNG. Serverul verifică miniatura cu sharp și o recodifică fără metadate. Miniatura se păstrează în cruce.db pentru sesiunea din cameră. Se șterge când o elimini, ieși explicit sau camera este curățată după expirare.

Include și cruce-avatar.js la publicare, lângă cruce-rooms.js. Ruta POST acceptă acum maximum 36 KB pentru a permite încărcarea miniaturilor.
