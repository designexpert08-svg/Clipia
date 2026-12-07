#!/bin/sh
# Point d'entrée de la machine. Sur Railway (ou tout hébergeur qui monte le disque en root),
# on rend le dossier de l'agent à l'agent, puis on quitte root avant de lancer quoi que ce soit.
if [ "$(id -u)" = 0 ]; then
  mkdir -p /home/agent/travail
  mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix
  [ "$(stat -c %u /home/agent)" = 1000 ] || chown agent:agent /home/agent
  [ "$(stat -c %u /home/agent/travail)" = 1000 ] || chown -R agent:agent /home/agent/travail
  [ -n "$POSTES" ] && LANCEUR=/opt/poste/equipe.sh || LANCEUR=/opt/poste/demarrer.sh
  exec setpriv --reuid=1000 --regid=1000 --init-groups env HOME=/home/agent USER=agent LOGNAME=agent "$LANCEUR"
fi
[ -n "$POSTES" ] && exec /opt/poste/equipe.sh
exec /opt/poste/demarrer.sh
