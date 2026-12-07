# Clipia — la machine Linux d'un agent : vrai bureau façon Ubuntu léger (Xfce, dock, icônes), navigateur pilotable,
# logiciels libres de création, et un écran visible en direct depuis le téléphone.
#
#   docker build -t clipia-poste .                         # complet (Blender, Inkscape, FreeCAD…)
#   docker build -t clipia-poste --build-arg CREATION= .   # léger (navigateur, bureautique, ffmpeg)
#
# L'agent travaille en utilisateur « agent » (non root). Il peut installer d'autres
# logiciels libres avec « installer-logiciel » (paquets Debian uniquement).
FROM debian:bookworm-slim

ARG CREATION="inkscape gimp blender freecad librecad kdenlive shotcut sweethome3d"
ENV DEBIAN_FRONTEND=noninteractive LANG=fr_FR.UTF-8 LC_ALL=fr_FR.UTF-8 TZ=Europe/Paris \
    DISPLAY=:1 PLAYWRIGHT_BROWSERS_PATH=/opt/navigateurs PIP_BREAK_SYSTEM_PACKAGES=1

RUN apt-get update && apt-get install -y --no-install-recommends \
      locales tzdata ca-certificates curl wget git unzip zip sudo procps \
      xvfb x11-utils xdotool dbus-x11 \
      xfce4-session xfwm4 xfdesktop4 xfce4-panel xfce4-settings xfconf xfce4-terminal thunar mousepad ristretto \
      xfce4-whiskermenu-plugin gvfs libglib2.0-bin adwaita-icon-theme elementary-xfce-icon-theme firefox-esr \
      x11vnc novnc python3-websockify fonts-dejavu fonts-noto fonts-noto-color-emoji \
      ffmpeg imagemagick python3 python3-pip python3-venv python3-dev make \
      libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-gtk3 \
      $CREATION \
 && sed -i 's/# fr_FR.UTF-8/fr_FR.UTF-8/' /etc/locale.gen && locale-gen \
 && pip3 install --no-cache-dir playwright==1.49.1 \
 && python3 -m playwright install --with-deps chromium \
 && rm -rf /var/lib/apt/lists/*

# Thème façon Ubuntu (Yaru) s'il existe dans Debian, sinon Arc et Papirus : jamais bloquant
RUN apt-get update && (apt-get install -y --no-install-recommends yaru-theme-gtk yaru-theme-icon \
      || apt-get install -y --no-install-recommends arc-theme papirus-icon-theme || true) && rm -rf /var/lib/apt/lists/*

# Machine de Clipia (le cerveau) seulement : variable CERVEAU=1 sur Railway (elle sert aussi à la construction).
# Ollama (modèles libres sur le processeur), sa voix Qwen3-TTS, et OpenClaw (assistant qui agit sur la machine).
ARG CERVEAU=
RUN if [ -n "$CERVEAU" ]; then set -e; \
      apt-get update && apt-get install -y --no-install-recommends sox zstd && rm -rf /var/lib/apt/lists/*; \
      curl -fsSL https://ollama.com/install.sh | sh; \
      pip3 install --no-cache-dir torch torchaudio --index-url https://download.pytorch.org/whl/cpu; \
      pip3 install --no-cache-dir qwen-tts soundfile; \
      curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y --no-install-recommends nodejs && rm -rf /var/lib/apt/lists/*; \
      npm install -g openclaw || echo "OpenClaw : installation à refaire depuis le bureau"; \
      mkdir -p /opt/modeles; \
    fi

# Utilisateur de l'agent + installation de logiciels encadrée (noms de paquets Debian seulement)
COPY installer-logiciel /usr/local/bin/installer-logiciel
RUN useradd -m -u 1000 -s /bin/bash agent \
 && chmod 755 /usr/local/bin/installer-logiciel \
 && echo 'agent ALL=(root) NOPASSWD: /usr/local/bin/installer-logiciel' > /etc/sudoers.d/agent \
 && chmod 440 /etc/sudoers.d/agent \
 && mkdir -p /home/agent/travail && chown -R agent:agent /home/agent

COPY poste.py demarrer.sh bureau.py entree.sh equipe.sh routeur.py cerveau.sh voix.py boite-a-outils.sh /opt/poste/
RUN chmod 755 /opt/poste/demarrer.sh /opt/poste/entree.sh /opt/poste/equipe.sh /opt/poste/cerveau.sh /opt/poste/boite-a-outils.sh && mkdir -p /opt/modeles && chown 1000:1000 /opt/modeles
# Démarre en root seulement le temps de rendre le disque à l'agent (entree.sh), puis tourne en « agent ».
WORKDIR /home/agent/travail
EXPOSE 8100
HEALTHCHECK --interval=30s --timeout=5s CMD curl -fs http://127.0.0.1:${PORT:-8100}/sante || exit 1
CMD ["/opt/poste/entree.sh"]
