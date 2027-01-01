#!/usr/bin/env bash
# Run as the PM2 owner from a separate clone of feature/games.
set -Eeuo pipefail
umask 077
app=/opt/claudiu-portfolio
data=/var/lib/claudiu-portfolio
name=claudiu-portfolio
port=3080
branch=feature/games
export PATH="$HOME/node24/node_modules/.bin:$PATH"
die(){ echo "$*" >&2; exit 1; }
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
[[ $EUID != 0 ]] || die 'Rulează ca utilizatorul PM2, fără sudo.'
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]] || die 'Este necesar Node 24.'
[[ -w "$app" && -s "$data/portfolio.db" && -d "$data/uploads" ]] || die 'Verifică aplicația și directorul de date.'
[[ $(git branch --show-current) == "$branch" ]] || die "Branch necesar: $branch"
[[ -z $(git status --porcelain -- portfolio) ]] || die 'Salvează modificările locale din portfolio înainte de actualizare.'
rev=$(git rev-parse HEAD)
[[ "$rev" == "$(git rev-parse "origin/$branch")" ]] || die 'Sincronizează mai întâi branch-ul cu origin.'
exec 9>"$app/.deploy.lock"
flock -n 9 || die 'Altă actualizare este în curs.'
pm2 jlist | node -e '
const [name,app,data,port]=process.argv.slice(1);
const p=JSON.parse(require("fs").readFileSync(0,"utf8")).find(x=>x.name===name)?.pm2_env;
if(!p || p.status!=="online" || p.pm_exec_path!==app+"/server.js" ||
p.DATA_DIR!==data || String(p.PORT)!==port || p.NODE_ENV!=="production" ||
!String(p.node_version).startsWith("24.")) {
 console.error("Verifică în PM2 procesul, calea, DATA_DIR, PORT, NODE_ENV și versiunea Node.");process.exit(1)
}' "$name" "$app" "$data" "$port"
health(){
 local url="http://127.0.0.1:$port"
 curl --max-time 4 -fsS "$url/" | grep -F 'id="projects"' >/dev/null &&
 curl --max-time 4 -fsS "$url/admin/" | grep -F 'security-ui.js' >/dev/null &&
 [[ $(curl --max-time 4 -s -o /dev/null -w '%{http_code}' "$url/api/state") == 401 ]]
}
games_health(){
 local url="http://127.0.0.1:$port"
 curl --max-time 4 -fsS "$url/" | grep -F 'href="/Games?' >/dev/null || return 1
 curl --max-time 4 -fsS "$url/Games" | grep -F 'lobby.js' >/dev/null || return 1
 for game in Blackjack Poker Cruce Jack; do
   curl --max-time 4 -fsS "$url/Games/$game" | grep -F 'room-client.js' >/dev/null || return 1
 done
 curl --max-time 4 -fsS "$url/Games/jack.js" | grep -F 'function openJack' >/dev/null || return 1
 curl --max-time 4 -fsS "$url/Games/jack.css" | grep -F '.jackReel' >/dev/null || return 1
 curl --max-time 4 -fsS "$url/Games/room-client.js" | grep -F 'pauseMatch' >/dev/null || return 1
 node - "$url/Games/Cruce/room" <<'NODE'
const post=async data=>{
 const response=await fetch(process.argv[2],{
  method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify(data),signal:AbortSignal.timeout(4000)
 })
 const result=await response.json()
 if(data.op==="create" && response.status===400 && result.error==="busy")return null
 if(!response.ok)throw Error("HTTP "+response.status)
 return result
}
;(async()=>{
 const room=await post({op:"create",name:"DeployCheck"})
 if(!room){console.log("Toate camerele sunt ocupate. API-ul a răspuns, testul de creare a fost omis.");return}
 const {code,token}=room
 if(!code||!token)throw Error("Camera de test nu a pornit")
 const result=await post({op:"leave",code,token})
 if(!result.left)throw Error("Camera de test nu s-a închis")
})().catch(err=>{console.error(err.message);process.exitCode=1})
NODE
}
ready(){
 for i in {1..15}; do
   sleep 1
   if health; then sleep 1; if health; then return 0; fi; fi
 done
 return 1
}
health || die 'Verificarea inițială a eșuat. Aplicația nu a fost modificată.'
if [[ -f "$app/.git-release" && $(cat "$app/.git-release") == "$rev" ]]; then
 games_health || die 'Verificarea Games a eșuat pentru versiunea deja instalată.'
 echo "Versiune instalată deja: $rev"; exit 0
fi
if [[ -f "$app/.git-release" ]]; then
 installed=$(cat "$app/.git-release")
 [[ $installed =~ ^[0-9a-f]{40}$ ]] && git merge-base --is-ancestor "$installed" "$rev" ||
   die 'Versiunea instalată nu este un strămoș al versiunii propuse. Verifică istoricul Git.'
fi
stage=$(mktemp -d "$app/stage.XXXXXXXX")
old=$(mktemp -d "$app/.previous.XXXXXXXX")
swapping=0
restore(){
 local status=$? f
 trap - EXIT INT TERM HUP
 if ((swapping)); then
   echo "Revin la codul anterior din $old" >&2
   mkdir -p "$stage/rejected"
   for f in "${files[@]}"; do
     if [[ -e "$old/$f" ]]; then
       if [[ -e "$app/$f" ]]; then mv "$app/$f" "$stage/rejected/$f"; fi
       mv "$old/$f" "$app/$f"
     elif [[ ! -e "$stage/$f" && -e "$app/$f" ]]; then
       mv "$app/$f" "$stage/rejected/$f"
     fi
   done
   pm2 restart "$name" >/dev/null
   ready || die 'Verifică imediat logurile PM2. Revenirea nu a fost confirmată.'
   echo 'Versiunea anterioară răspunde din nou.' >&2
 fi
 rm -rf -- "$stage"
 rmdir "$old" 2>/dev/null || true
 exit "$status"
}
trap restore EXIT
trap 'exit 130' INT TERM HUP
git archive "$rev:portfolio" | tar -xf - -C "$stage"
for f in data private-files uploads backups .env; do
 [[ ! -e "$stage/$f" ]] || die "Fișier privat în Git: $f"
done
(
 cd "$stage"
 unset DATA_DIR NODE_ENV
 npm ci --include=optional --no-audit --no-fund
 node --test test.js cruce-rooms.test.js jack.test.js
 for f in public/Games/*.js; do node --check "$f"; done
)
printf '%s\n' "$rev" > "$stage/.git-release"
files=(admin public seed vendor node_modules package.json package-lock.json icons.json .git-release)
for f in "$stage"/*.js; do files+=("${f##*/}"); done
for f in server.js render.js cruce-rooms.js cruce-avatar.js public/Games/play.html public/Games/room-client.js; do
 [[ -s "$stage/$f" ]] || die "Lipsește $f din versiunea Games."
done
for f in "${files[@]}"; do
 [[ -e "$stage/$f" && ! -L "$stage/$f" && ! -L "$app/$f" ]] || die "Cale invalidă: $f"
done
DATA_DIR="$data" node "$app/backup.js"
swapping=1
for f in "${files[@]}"; do
 if [[ -e "$app/$f" ]]; then mv "$app/$f" "$old/$f"; fi
 mv "$stage/$f" "$app/$f"
done
pm2 restart "$name" >/dev/null
ready || die 'Aplicația nouă nu a trecut verificarea HTTP.'
games_health || die 'Verificarea Games sau Cruce multiplayer a eșuat.'
swapping=0
echo "Actualizare reușită: $rev"
echo "Cod anterior păstrat în $old"
