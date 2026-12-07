#!/bin/sh
# Mode « équipe » : une seule machine (un seul service Railway) qui héberge un bureau Linux
# complet par agent. Chaque agent a son écran, son dossier et son service ; le routeur
# les sert tous sur la même adresse : https://…/leo/, https://…/filou/, etc.
set -e
F="/home/agent/.poste-jeton"
if [ -z "$POSTE_JETON" ]; then
  [ -s "$F" ] || { python3 -c 'import secrets;print(secrets.token_urlsafe(24))' > "$F"; chmod 600 "$F"; }
  POSTE_JETON="$(cat "$F")"
fi
export POSTE_JETON
echo "[poste] jeton des machines de l'équipe : $POSTE_JETON"
LISTE="$POSTES"
[ -z "$LISTE" ] && [ -n "$CERVEAU" ] && LISTE="clipia:Clipia"
[ "$LISTE" = "equipe" ] || [ "$LISTE" = "1" ] && LISTE="leo:Léo,filou:Filou,hulotte:Hulotte,bricole:Bricole,pixel:Pixel,plume:Plume,caramel:Caramel,zen:Zen"
i=0; ROUTES=""
for e in $(echo "$LISTE" | tr ',' ' '); do
  i=$((i+1)); id="${e%%:*}"; nom="${e#*:}"; [ "$nom" = "$e" ] && nom="$id"
  case "$id" in *[!a-z0-9_-]*|"") echo "[poste] nom d'agent ignoré : $id"; continue;; esac
  mkdir -p "/home/agent/$id/travail"
  env HOME="/home/agent/$id" POSTE_AGENT="$id" POSTE_NOM="$nom" POSTE_DISPLAY="$i" PORT="$((8100+i))" \
      POSTE_TRAVAIL="/home/agent/$id/travail" sh /opt/poste/demarrer.sh >"/tmp/poste-$id.log" 2>&1 &
  echo "[poste] bureau de $nom : /$id/bureau/"
  ROUTES="$ROUTES,$id=$((8100+i))"
  sleep "${POSTE_PAUSE:-3}"     # démarrages échelonnés : moins de pic de mémoire
done
export POSTE_ROUTES="${ROUTES#,}"
# Boîte à outils commune (OpenMontage, FreeLLMAPI, ArtCraft) : installée une fois pour toutes les machines,
# puis seulement démarrée. Désactivable avec OUTILS=0.
if [ "${OUTILS:-1}" != "0" ] && [ -f /opt/poste/boite-a-outils.sh ]; then
  if [ -d /home/agent/outils/OpenMontage ]; then bash /opt/poste/boite-a-outils.sh demarrer >/tmp/outils.log 2>&1 &
  else bash /opt/poste/boite-a-outils.sh >/tmp/outils.log 2>&1 & fi
fi
if [ -n "$CERVEAU" ]; then . /opt/poste/cerveau.sh; export POSTE_SERVICES="ollama=11434,voix=8090"; fi
exec python3 /opt/poste/routeur.py
