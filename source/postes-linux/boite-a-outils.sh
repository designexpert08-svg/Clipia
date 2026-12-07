#!/bin/bash
# Clipia — boîte à outils commune à toutes les machines des agents (un seul dossier partagé, /home/agent/outils).
#   · OpenMontage  : production vidéo par agents (github.com/calesthio/OpenMontage, AGPL-3.0)
#   · FreeLLMAPI   : un seul point d'accès /v1 vers des dizaines de modèles gratuits (github.com/tashfeenahmed/freellmapi, MIT)
#   · ArtCraft     : atelier de création image / vidéo / 3D (github.com/storytold/artcraft, MIT ou Apache-2.0)
# Sans danger à relancer : ce qui est déjà installé est seulement mis à jour, puis les services sont démarrés.
#   bash boite-a-outils.sh            installe ou met à jour, puis démarre
#   bash boite-a-outils.sh demarrer   démarre seulement (au démarrage de la machine)
set -u
OUTILS="${OUTILS:-/home/agent/outils}"
JOURNAL="$OUTILS/installation.log"
mkdir -p "$OUTILS/lanceurs"
exec > >(tee -a "$JOURNAL") 2>&1
echo "=== $(date '+%F %T') boîte à outils : ${1:-installer}"

paquets() {  # paquets Debian manquants, via l'installateur autorisé de la machine
  local manque=()
  for p in "$@"; do dpkg -s "$p" >/dev/null 2>&1 || manque+=("$p"); done
  [ ${#manque[@]} -eq 0 ] && return 0
  if [ "$(id -u)" = 0 ]; then apt-get update -qq && apt-get install -y --no-install-recommends "${manque[@]}"
  else sudo -n /usr/local/bin/installer-logiciel "${manque[@]}"; fi
}

node_npm() { command -v npm >/dev/null 2>&1 && command -v node >/dev/null 2>&1 || paquets nodejs npm; }

depot() {  # depot <url> <dossier> : clone ou met à jour
  if [ -d "$2/.git" ]; then git -C "$2" pull --ff-only -q || echo "  (mise à jour impossible, version actuelle gardée)"
  else git clone --depth 1 -q "$1" "$2"; fi
}

lanceur() {  # lanceur <nom> <commande> <icône> : raccourci sur le bureau de chaque agent
  local f="$OUTILS/lanceurs/$1.desktop"
  printf '[Desktop Entry]\nType=Application\nName=%s\nExec=%s\nIcon=%s\nTerminal=false\nCategories=Graphics;AudioVideo;Development;\n' "$1" "$2" "$3" > "$f"
  chmod 755 "$f"
  for h in /home/agent/*/; do
    for b in "$h/Bureau" "$h/Desktop"; do [ -d "$b" ] && cp -f "$f" "$b/" 2>/dev/null; done
  done
}

installer_openmontage() {
  echo "--- OpenMontage"
  { paquets python3-venv python3-dev make git ffmpeg && node_npm; } || { echo "  paquets manquants : OpenMontage non installé"; return 1; }
  depot https://github.com/calesthio/OpenMontage.git "$OUTILS/OpenMontage" || return 1
  cd "$OUTILS/OpenMontage" || return 1
  [ -d .venv ] || python3 -m venv .venv
  ./.venv/bin/python -m pip install -q --upgrade pip
  ./.venv/bin/python -m pip install -q -r requirements.txt piper-tts || echo "  (certaines dépendances Python ont échoué)"
  (cd remotion-composer 2>/dev/null && npm install --no-audit --no-fund --loglevel=error) || echo "  (Remotion : npm install a échoué)"
  [ -f .env ] || cp -n .env.example .env 2>/dev/null
  # OpenMontage utilise les modèles gratuits de FreeLLMAPI s'ils sont là
  grep -q '^OPENAI_BASE_URL=' .env 2>/dev/null || echo 'OPENAI_BASE_URL=http://127.0.0.1:3001/v1' >> .env
  lanceur "OpenMontage" "xfce4-terminal --working-directory=$OUTILS/OpenMontage" "video-x-generic"
  echo "  OK : $OUTILS/OpenMontage"
}

installer_freellmapi() {
  echo "--- FreeLLMAPI"
  { paquets git && node_npm; } || return 1
  depot https://github.com/tashfeenahmed/freellmapi.git "$OUTILS/freellmapi" || return 1
  cd "$OUTILS/freellmapi" || return 1
  npm install --no-audit --no-fund --loglevel=error || { echo "  npm install a échoué"; return 1; }
  if [ ! -f .env ]; then
    printf 'ENCRYPTION_KEY=%s\nPORT=3001\n' "$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')" > .env
    chmod 600 .env
  fi
  lanceur "FreeLLMAPI" "firefox-esr http://127.0.0.1:3001" "applications-internet"
  echo "  OK : $OUTILS/freellmapi (tableau de bord http://127.0.0.1:3001)"
}

installer_artcraft() {
  echo "--- ArtCraft"
  paquets libwebkit2gtk-4.1-0 libgtk-3-0 || echo "  (bibliothèques graphiques : à vérifier)"
  local arch url
  arch=$(uname -m); [ "$arch" = aarch64 ] && arch='(aarch64|arm64)' || arch='(x86_64|amd64)'
  url=$(curl -fsSL "https://api.github.com/repos/storytold/artcraft/releases?per_page=15" 2>/dev/null \
        | grep -oE '"browser_download_url": *"[^"]+\.AppImage"' | grep -E "$arch" | head -1 | sed -E 's/.*"(https[^"]+)"/\1/')
  if [ -z "$url" ]; then echo "  Pas d'AppImage Linux trouvée sur GitHub : télécharge ArtCraft depuis https://getartcraft.com/"; return 1; fi
  mkdir -p "$OUTILS/artcraft" && cd "$OUTILS/artcraft" || return 1
  curl -fsSL "$url" -o ArtCraft.AppImage.tmp && mv ArtCraft.AppImage.tmp ArtCraft.AppImage && chmod 755 ArtCraft.AppImage || return 1
  rm -rf squashfs-root && ./ArtCraft.AppImage --appimage-extract >/dev/null 2>&1   # pas de FUSE dans le conteneur
  lanceur "ArtCraft" "$OUTILS/artcraft/squashfs-root/AppRun" "applications-graphics"
  echo "  OK : $OUTILS/artcraft ($(basename "$url"))"
}

demarrer() {
  if [ -d "$OUTILS/freellmapi" ] && ! curl -fs -o /dev/null http://127.0.0.1:3001/ 2>/dev/null; then
    (cd "$OUTILS/freellmapi" && nohup npm run dev >"$OUTILS/freellmapi.log" 2>&1 &)
    echo "FreeLLMAPI démarré sur http://127.0.0.1:3001"
  fi
}

if [ "${1:-}" != "demarrer" ]; then
  installer_freellmapi
  installer_openmontage
  installer_artcraft
fi
demarrer
echo "=== terminé. Journal : $JOURNAL"
