#!/usr/bin/env bash
# Read-only checks. Do not print log entries, cookies, tokens or user data.
set -eu
base=https://www.claudiu-ghise.de
for path in /Games /Games/status /Games/access.js /Games/room-client.js /Games/Cruce '/Games/Privacy?lang=de' /impressum /privacy /Games/Blackjack /Games/Jack /Games/Poker /Games/play.html /Games/jack-win.mp3; do
 case "$path" in
 /Games/Cruce|/Games/status|/Games/room-client.js|/Games/Blackjack|/Games/Jack|/Games/Poker|/Games/jack-win.mp3) expected=403;;
 /Games/play.html) expected=404;;
 *) expected=200;;
 esac
 status=$(curl --connect-timeout 5 --max-time 10 -sS -o /dev/null -w '%{http_code}' "$base$path" || true)
 printf '%s   HTTP %s  (așteptat %s)\n' "$path" "$status" "$expected"
done
printf 'Directive de logare Nginx (verifică blocul domeniului și directivele moștenite)\n'
if config=$(nginx -T 2>/dev/null); then
 printf '%s\n' "$config" | awk '/^[[:space:]]*(access_log|error_log)[[:space:]]/{print $1,$2} /server_name .*claudiu-ghise[.]de/{print "Domeniu găsit"}'
else
 echo 'Nginx nu poate fi inspectat cu drepturile curente.'
fi
if [[ -r /etc/logrotate.d/nginx ]]; then
 awk '/^[[:space:]]*(daily|weekly|monthly|rotate|maxage|size)[[:space:]]*/{print}' /etc/logrotate.d/nginx
fi
root=/var/lib/claudiu-portfolio/backups
if [[ -r "$root" && -x "$root" ]]; then
 printf 'Fișiere cruce.db* în directorul standard de backup (nu verifică arhivele sau copiile externe) '
 find "$root" -name 'cruce.db*' -type f -printf '.\n' | wc -l
else
 echo 'Nu pot verifica directorul de backup.'
fi
