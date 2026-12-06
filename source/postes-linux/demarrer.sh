#!/bin/sh
# Bureau virtuel (écran :1), gestionnaire de fenêtres léger, puis le service de l'agent.
set -e
: "${POSTE_JETON:?POSTE_JETON manquant}"
LARGEUR="${POSTE_ECRAN:-1600x900}"
rm -f /tmp/.X1-lock
Xvfb :1 -screen 0 "${LARGEUR}x24" -nolisten tcp &
for i in 1 2 3 4 5 6 7 8 9 10; do xdpyinfo -display :1 >/dev/null 2>&1 && break; sleep 0.5; done
fluxbox >/dev/null 2>&1 &
exec python3 /opt/poste/poste.py
