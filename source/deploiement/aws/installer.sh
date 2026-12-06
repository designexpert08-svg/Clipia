#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
#  CLIPIA — installation automatique sur un serveur AWS EC2 (Ubuntu 24.04).
#
#  Usage le plus simple : copier TOUT ce fichier dans « Données utilisateur »
#  (User data) au moment de lancer l'instance. Il s'exécute tout seul au
#  premier démarrage, en root. On peut aussi le relancer à la main :
#     sudo bash installer.sh
#
#  Ce que fait le script :
#   1. installe Docker ;
#   2. télécharge Clipia depuis GitHub (ou le met à jour) ;
#   3. crée un code d'accès secret de 16 chiffres (gardé sur le serveur) ;
#   4. démarre Clipia derrière Caddy, avec HTTPS automatique sur
#      https://<ip-avec-des-tirets>.sslip.io ;
#   5. écrit l'adresse et le code dans le « journal système » de l'instance
#      (console AWS → Actions → Surveiller → Obtenir le journal système).
#
#  Aucune clé d'API n'est mise ici. Les clés (Groq, etc.) s'ajoutent ensuite
#  dans l'interface de Clipia, ou dans /opt/clipia-config/.env (puis : cd /opt/clipia/source/deploiement/aws && sudo docker compose -f docker-compose.aws.yml up -d).
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail
# Dépôt et branche : variable d'environnement, sinon /opt/clipia-config/.env, sinon le dépôt officiel.
lire_env() { grep -s "^$1=" /opt/clipia-config/.env | tail -1 | cut -d= -f2-; }
DEPOT="${CLIPIA_DEPOT:-$(lire_env CLIPIA_DEPOT)}"; DEPOT="${DEPOT:-https://github.com/designexpert08-svg/Clipia.git}"
BRANCHE="${CLIPIA_BRANCHE:-$(lire_env CLIPIA_BRANCHE)}"; BRANCHE="${BRANCHE:-main}"
DOSSIER=/opt/clipia
ICI_AWS="$DOSSIER/source/deploiement/aws"
dire() { echo "[clipia] $*" | tee /dev/console 2>/dev/null || echo "[clipia] $*"; }

export DEBIAN_FRONTEND=noninteractive

# 1. Docker + petit fichier d'échange (la machine n'a que 2 Go de mémoire)
dire "Installation de Docker…"
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y docker.io docker-compose-v2 git curl openssl
fi
systemctl enable --now docker
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Code de Clipia (copie légère, sans les vidéos de démonstration)
dire "Téléchargement de Clipia…"
if [ -d "$DOSSIER/.git" ]; then
  # un serveur installé depuis un autre dépôt suit désormais celui choisi ci-dessus
  [ "$(git -C "$DOSSIER" remote get-url origin)" = "$DEPOT" ] || { dire "Dépôt : $DEPOT"; git -C "$DOSSIER" remote set-url origin "$DEPOT"; }
  git -C "$DOSSIER" fetch --depth 1 origin "$BRANCHE" && git -C "$DOSSIER" checkout -B "$BRANCHE" FETCH_HEAD
else
  git clone --depth 1 --branch "$BRANCHE" --filter=blob:none --sparse "$DEPOT" "$DOSSIER"
  git -C "$DOSSIER" sparse-checkout set source
fi
mkdir -p /opt/clipia-donnees/projets /opt/clipia-machines/autonome /opt/clipia-machines/travaux /opt/clipia-machines/agents
# Orchestrateur et machines d'agents tournent en utilisateur 1000 (jamais root).
chown -R 1000:1000 /opt/clipia-donnees /opt/clipia-machines

# 3. Adresse publique (métadonnées de l'instance, IMDSv2)
JETON=$(curl -sS -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 300')
IP=$(curl -sS -H "X-aws-ec2-metadata-token: $JETON" http://169.254.169.254/latest/meta-data/public-ipv4 || true)
[ -n "$IP" ] || IP=$(curl -sS https://checkip.amazonaws.com | tr -d '[:space:]')
DOMAINE="${CLIPIA_DOMAINE:-${IP//./-}.sslip.io}"

# 4. Fichier .env : créé une seule fois, puis seule l'adresse est mise à jour
ENVF="$ICI_AWS/.env"
mkdir -p /opt/clipia-config && chmod 700 /opt/clipia-config
if [ ! -f /opt/clipia-config/.env ]; then
  CODE=$(tr -dc '0-9' < /dev/urandom | head -c 16)
  CLE=$(openssl rand -hex 32)
  cat > /opt/clipia-config/.env <<FIN
# Fichier secret : ne jamais le copier sur GitHub.
CLIPIA_CODE=$CODE
CLIPIA_MASTER_KEY=$CLE
CLIPIA_DOMAINE=$DOMAINE
PUBLIC_URL=https://$DOMAINE
# Ajoutez vos clés ici si vous préférez (une par ligne), par exemple :
# GROQ_API_KEY=
FIN
  chmod 600 /opt/clipia-config/.env
fi
# Jeton partagé orchestrateur ↔ machines des agents (ajouté aux installations existantes).
grep -q '^CLIPIA_BAC_JETON=' /opt/clipia-config/.env || echo "CLIPIA_BAC_JETON=$(openssl rand -hex 32)" >> /opt/clipia-config/.env
# Une machine Linux par agent : un jeton chacun et un disque chacun (utilisateur 1000 dans le conteneur).
POSTES="clipia leo filou hulotte mimi bricole pixel turbo plume caramel pompon zen"
for A in $POSTES; do
  V="POSTE_JETON_$(echo "$A" | tr '[:lower:]' '[:upper:]')"
  grep -q "^$V=" /opt/clipia-config/.env || echo "$V=$(openssl rand -hex 24)" >> /opt/clipia-config/.env
  mkdir -p "/opt/clipia-postes/$A" && chown 1000:1000 "/opt/clipia-postes/$A"
done
sed -i "s|^CLIPIA_DOMAINE=.*|CLIPIA_DOMAINE=$DOMAINE|; s|^PUBLIC_URL=.*|PUBLIC_URL=https://$DOMAINE|" /opt/clipia-config/.env
ln -sf /opt/clipia-config/.env "$ENVF"
CODE=$(grep '^CLIPIA_CODE=' /opt/clipia-config/.env | cut -d= -f2)

# 5. Démarrage (et redémarrage automatique au reboot grâce à « restart: unless-stopped »)
dire "Construction et démarrage (2 à 5 minutes)…"
cd "$ICI_AWS"
docker compose -f docker-compose.aws.yml up -d --build
# Machines Linux des agents : seulement si demandé (CLIPIA_POSTES=1), car elles demandent de la mémoire.
if grep -q '^CLIPIA_POSTES=1' /opt/clipia-config/.env; then
  dire "Machines Linux des agents (la première fois : 15 à 30 minutes)…"
  docker compose -f docker-compose.aws.yml --profile postes up -d --build
  { echo "Adresse à coller dans l'appli (Agents → 🖥 → réglages) : https://$DOMAINE/postes/{agent}"; echo "Jetons (une ligne par agent) :";
    for A in $POSTES; do echo "$A=$(grep "^POSTE_JETON_$(echo "$A" | tr '[:lower:]' '[:upper:]')=" /opt/clipia-config/.env | cut -d= -f2)"; done; } > /opt/clipia-postes/jetons.txt
  chmod 600 /opt/clipia-postes/jetons.txt
fi

# 6. Au prochain démarrage de la machine (après un arrêt), l'adresse IP change :
#    ce service relance ce script, qui met l'adresse à jour et l'écrit dans le journal système.
cp "$ICI_AWS/installer.sh" /usr/local/bin/clipia-installer.sh 2>/dev/null || true
cat > /etc/systemd/system/clipia-demarrage.service <<FIN
[Unit]
Description=Clipia : mise à jour de l'adresse et démarrage
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/bin/bash /usr/local/bin/clipia-installer.sh
StandardOutput=journal+console

[Install]
WantedBy=multi-user.target
FIN
systemctl daemon-reload
systemctl enable clipia-demarrage.service

cat > /opt/clipia-acces.txt <<FIN
Clipia est en ligne.
  Interface       : https://$DOMAINE
  Agents en direct: https://$DOMAINE/agents
  Code d'accès    : $CODE
FIN
chmod 600 /opt/clipia-acces.txt
dire "════════════════════════════════════════════════════"
dire " Clipia est en ligne : https://$DOMAINE"
dire " Agents en direct   : https://$DOMAINE/agents"
dire " Code d'accès       : $CODE"
dire " (le certificat HTTPS peut prendre 1 minute à arriver)"
dire "════════════════════════════════════════════════════"
