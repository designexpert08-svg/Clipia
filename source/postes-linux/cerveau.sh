#!/bin/sh
# Machine de Clipia (le cerveau) : Ollama (modèles libres), sa voix Qwen3-TTS, OpenClaw,
# en plus de son bureau Linux. Lancé par equipe.sh quand CERVEAU=1.
export OLLAMA_HOST=127.0.0.1:11434 OLLAMA_MODELS="${OLLAMA_MODELS:-/opt/modeles/ollama}" OLLAMA_KEEP_ALIVE="${OLLAMA_KEEP_ALIVE:-10m}" OLLAMA_ORIGINS="${OLLAMA_ORIGINS:-*}"
export OLLAMA_CONTEXT_LENGTH="${OLLAMA_CONTEXT_LENGTH:-16384}" HF_HOME="${HF_HOME:-/opt/modeles/hf}"
mkdir -p "$OLLAMA_MODELS" "$HF_HOME" 2>/dev/null
ollama serve >/tmp/ollama.log 2>&1 &
( for i in $(seq 1 60); do curl -fs http://127.0.0.1:11434/api/version >/dev/null && break; sleep 1; done
  for m in $(echo "${OLLAMA_MODELES-qwen3:4b}" | tr ',' ' '); do echo "[cerveau] téléchargement du modèle $m"; ollama pull "$m" >>/tmp/ollama.log 2>&1 && echo "[cerveau] modèle prêt : $m"; done ) &
# raccourci OpenClaw sur le bureau de Clipia (première configuration dans le terminal)
mkdir -p /home/agent/clipia/Bureau
printf '[Desktop Entry]\nType=Application\nName=OpenClaw\nComment=Assistant qui agit sur la machine (modèles Ollama)\nExec=xfce4-terminal --hold -e "ollama launch openclaw"\nIcon=utilities-terminal\nTerminal=false\n' > /home/agent/clipia/Bureau/openclaw.desktop
chmod 755 /home/agent/clipia/Bureau/openclaw.desktop
[ "${VOIX:-1}" = 0 ] || python3 /opt/poste/voix.py >/tmp/voix.log 2>&1 &
echo "[cerveau] Ollama : /ollama/v1 · voix : /voix/parler · bureau : /clipia/bureau/"
