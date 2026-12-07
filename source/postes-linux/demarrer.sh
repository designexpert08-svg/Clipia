#!/bin/sh
# Bureau virtuel (écran :1) façon Ubuntu léger (Xfce), bureau utilisable à distance (noVNC),
# puis le service de l'agent.
set -e
# Jeton de la machine : fourni, ou créé une fois et gardé dans le dossier de l'agent (affiché dans le journal)
if [ -z "$POSTE_JETON" ]; then
  F="$HOME/.poste-jeton"
  [ -s "$F" ] || { python3 -c 'import secrets;print(secrets.token_urlsafe(24))' > "$F"; chmod 600 "$F"; }
  POSTE_JETON="$(cat "$F")"; export POSTE_JETON
  echo "[poste] jeton de la machine de ${POSTE_NOM:-${POSTE_AGENT:-agent}} : $POSTE_JETON"
fi
LARGEUR="${POSTE_ECRAN:-1600x900}"
D="${POSTE_DISPLAY:-1}"; export DISPLAY=":$D"          # un écran virtuel par agent (mode équipe)
rm -f "/tmp/.X$D-lock" "/tmp/.X11-unix/X$D"
Xvfb "$DISPLAY" -screen 0 "${LARGEUR}x24" -nolisten tcp &
for i in $(seq 1 20); do xdpyinfo -display "$DISPLAY" >/dev/null 2>&1 && break; sleep 0.5; done

# bureau de l'agent : fond à son nom, dock, icônes, thème sombre
python3 /opt/poste/bureau.py || echo "bureau : configuration partielle"
eval "$(dbus-launch --sh-syntax)"
export DBUS_SESSION_BUS_ADDRESS XDG_CURRENT_DESKTOP=XFCE XDG_SESSION_DESKTOP=xfce
xfce4-session >"/tmp/session-$D.log" 2>&1 &
( sleep 8; python3 /opt/poste/bureau.py apres ) >/dev/null 2>&1 &

# bureau utilisable depuis le téléphone : VNC seulement en local, servi par poste.py (jeton obligatoire)
x11vnc -display "$DISPLAY" -rfbport $((5899+D)) -localhost -nopw -shared -forever -noxdamage -quiet -bg -o "/tmp/x11vnc-$D.log" >/dev/null 2>&1 || true
NOVNC=/usr/share/novnc
websockify --web "$NOVNC" 127.0.0.1:$((6079+D)) 127.0.0.1:$((5899+D)) >"/tmp/websockify-$D.log" 2>&1 &

exec python3 /opt/poste/poste.py
