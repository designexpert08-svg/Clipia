#!/usr/bin/env python3
"""Clipia — prépare le bureau de l'agent, façon Ubuntu léger (Xfce) :
fond d'écran à son nom et à sa couleur, barre du haut (menu, fenêtres, horloge),
dock en bas avec les logiciels installés, icônes sur le bureau, thème sombre.
Lancé à chaque démarrage par demarrer.sh, avant la session Xfce. N'écrit que dans le dossier de l'agent."""
import glob, os, pathlib, shutil, subprocess

AGENT = os.environ.get("POSTE_AGENT", "agent")
NOM = os.environ.get("POSTE_NOM", AGENT)
ECRAN = os.environ.get("POSTE_ECRAN", "1600x900")
MAISON = pathlib.Path.home()
CONF = MAISON / ".config"
XF = CONF / "xfce4" / "xfconf" / "xfce-perchannel-xml"
BUREAU = MAISON / "Bureau"
TRAVAIL = MAISON / "travail"
FOND = MAISON / ".fond.png"

COULEURS = {"leo": "#ffb703", "filou": "#ff7b2c", "hulotte": "#9b7dff", "mimi": "#3ddc97", "bricole": "#d08a4f",
            "pixel": "#ff5fa2", "turbo": "#29c7ff", "plume": "#5b8cff", "caramel": "#ff4d6d", "pompon": "#b8f03c",
            "pilou": "#dfe6ff", "zen": "#2ec4b6", "clipia": "#9682ff"}
COULEUR = os.environ.get("POSTE_COULEUR") or COULEURS.get(AGENT, "#7c5cff")

# logiciels proposés dans le dock et sur le bureau : (mots du fichier .desktop, nom affiché)
LOGICIELS = [("firefox", "Navigateur"), ("thunar", "Fichiers"), ("xfce4-terminal", "Terminal"),
             ("libreoffice-writer", "Texte"), ("libreoffice-calc", "Tableur"), ("libreoffice-impress", "Présentation"),
             ("mousepad", "Bloc-notes"), ("gimp", "GIMP"), ("inkscape", "Inkscape"), ("blender", "Blender"),
             ("kdenlive", "Kdenlive"), ("shotcut", "Shotcut"), ("freecad", "FreeCAD"), ("librecad", "LibreCAD"),
             ("sweethome3d", "Sweet Home 3D")]
SUR_LE_BUREAU = {"firefox", "thunar", "xfce4-terminal", "libreoffice-writer", "libreoffice-calc", "gimp", "inkscape", "blender", "kdenlive"}


def trouver(mot):
    for f in sorted(glob.glob("/usr/share/applications/*.desktop")):
        n = os.path.basename(f).lower()
        if mot in n and "url-handler" not in n and "settings" not in n:
            return f
    return None


def ecrire(chemin, texte):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(texte, encoding="utf-8")


def theme():
    themes = [t for t in ("Yaru-dark", "Arc-Dark", "Adwaita-dark") if os.path.isdir(f"/usr/share/themes/{t}") or t == "Adwaita-dark"]
    icones = [i for i in ("Yaru", "Papirus-Dark", "elementary-Xfce-dark", "Adwaita") if os.path.isdir(f"/usr/share/icons/{i}")]
    return themes[0], (icones[0] if icones else "Adwaita")


def fond():
    l, h = ECRAN.split("x")
    texte = NOM.replace("'", "’")
    cmd = ["convert", "-size", f"{l}x{h}", f"radial-gradient:{COULEUR}-#0b0d24", "-gravity", "center",
           "(", "-size", f"{l}x{h}", "gradient:#0b0d2400-#05061acc", ")", "-compose", "over", "-composite",
           "-fill", "#ffffff22", "-font", "DejaVu-Sans-Bold", "-pointsize", str(int(int(h) * .16)), "-annotate", "+0+0", texte,
           "-fill", "#ffffffcc", "-pointsize", str(int(int(h) * .03)), "-annotate", f"+0+{int(int(h) * .13)}", "Machine de " + texte + " · Clipia",
           str(FOND)]
    try:
        subprocess.run(cmd, check=True, timeout=60, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:  # noqa: BLE001 - un fond uni vaut mieux qu'aucun bureau
        subprocess.run(["convert", "-size", f"{l}x{h}", f"xc:{COULEUR}", str(FOND)], check=False)


def prop(nom, type_, valeur):
    return f'<property name="{nom}" type="{type_}" value="{valeur}"/>'


def panneaux(lanceurs, menu):
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<channel name="xfce4-panel" version="1.0">', prop("configver", "int", 2),
           '<property name="panels" type="array"><value type="int" value="1"/><value type="int" value="2"/>', prop("dark-mode", "bool", "true"),
           # barre du haut : menu, fenêtres ouvertes, horloge
           '<property name="panel-1" type="empty">', prop("position", "string", "p=6;x=0;y=0"), prop("length", "uint", 100),
           prop("position-locked", "bool", "true"), prop("size", "uint", 30), prop("icon-size", "uint", 18),
           prop("background-style", "uint", 1),
           '<property name="background-rgba" type="array"><value type="double" value="0.05"/><value type="double" value="0.05"/><value type="double" value="0.11"/><value type="double" value="1"/></property>',
           '<property name="plugin-ids" type="array"><value type="int" value="1"/><value type="int" value="2"/><value type="int" value="3"/><value type="int" value="4"/><value type="int" value="5"/></property>',
           '</property>',
           # dock du bas, comme Ubuntu
           '<property name="panel-2" type="empty">', prop("position", "string", "p=10;x=0;y=0"), prop("length", "uint", 1),
           prop("length-adjust", "bool", "true"), prop("position-locked", "bool", "true"), prop("size", "uint", 56),
           prop("icon-size", "uint", 0), prop("autohide-behavior", "uint", 0), prop("background-style", "uint", 1),
           '<property name="background-rgba" type="array"><value type="double" value="0.08"/><value type="double" value="0.08"/><value type="double" value="0.16"/><value type="double" value="0.88"/></property>',
           '<property name="plugin-ids" type="array">' + "".join(f'<value type="int" value="{10 + i}"/>' for i in range(len(lanceurs))) + '</property>',
           '</property></property>',
           '<property name="plugins" type="empty">',
           f'<property name="plugin-1" type="string" value="{menu}">' + (prop("button-title", "string", "Activités") + prop("show-button-title", "bool", "true") + prop("button-icon", "string", "view-app-grid-symbolic") if menu == "whiskermenu" else prop("button-title", "string", "Activités") + prop("show-button-title", "bool", "true")) + '</property>',
           '<property name="plugin-2" type="string" value="tasklist">' + prop("flat-buttons", "bool", "true") + prop("show-labels", "bool", "true") + prop("grouping", "uint", 1) + '</property>',
           '<property name="plugin-3" type="string" value="separator">' + prop("expand", "bool", "true") + prop("style", "uint", 0) + '</property>',
           '<property name="plugin-4" type="string" value="systray">' + prop("square-icons", "bool", "true") + '</property>',
           '<property name="plugin-5" type="string" value="clock">' + prop("digital-layout", "uint", 3) + prop("digital-time-format", "string", "%a %d %b  %H:%M") + '</property>']
    for i, (src, _) in enumerate(lanceurs):
        xml.append(f'<property name="plugin-{10 + i}" type="string" value="launcher"><property name="items" type="array"><value type="string" value="{os.path.basename(src)}"/></property></property>')
    xml.append('</property></channel>')
    ecrire(XF / "xfce4-panel.xml", "\n".join(xml))
    for i, (src, _) in enumerate(lanceurs):
        d = CONF / "xfce4" / "panel" / f"launcher-{10 + i}"
        d.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, d / os.path.basename(src))


def preparer():
    for d in (XF, BUREAU, TRAVAIL):
        d.mkdir(parents=True, exist_ok=True)
    ecrire(CONF / "user-dirs.dirs", 'XDG_DESKTOP_DIR="$HOME/Bureau"\nXDG_DOCUMENTS_DIR="$HOME/travail"\nXDG_DOWNLOAD_DIR="$HOME/travail"\n')
    ecrire(CONF / "user-dirs.locale", "fr_FR\n")
    fond()
    gtk, icones = theme()
    ecrire(XF / "xsettings.xml", f'''<?xml version="1.0" encoding="UTF-8"?>
<channel name="xsettings" version="1.0"><property name="Net" type="empty">{prop("ThemeName", "string", gtk)}{prop("IconThemeName", "string", icones)}</property>
<property name="Gtk" type="empty">{prop("FontName", "string", "Noto Sans 10")}{prop("CursorThemeName", "string", "Adwaita")}</property>
<property name="Xft" type="empty">{prop("Antialias", "int", 1)}{prop("HintStyle", "string", "hintslight")}{prop("RGBA", "string", "rgb")}</property></channel>''')
    ecrire(XF / "xfwm4.xml", f'''<?xml version="1.0" encoding="UTF-8"?>
<channel name="xfwm4" version="1.0"><property name="general" type="empty">{prop("theme", "string", "Default")}{prop("button_layout", "string", "O|HMC")}
{prop("use_compositing", "bool", "false")}{prop("workspace_count", "int", 1)}{prop("title_font", "string", "Noto Sans Bold 10")}</property></channel>''')
    moniteurs = ["monitorscreen", "monitor0", "monitorDUMMY0", "monitorVGA-0", "monitorVNC-0"]
    fonds = "".join(f'<property name="{m}" type="empty"><property name="workspace0" type="empty">{prop("last-image", "string", FOND)}{prop("image-style", "int", 5)}{prop("color-style", "int", 0)}</property></property>' for m in moniteurs)
    ecrire(XF / "xfce4-desktop.xml", f'''<?xml version="1.0" encoding="UTF-8"?>
<channel name="xfce4-desktop" version="1.0"><property name="backdrop" type="empty"><property name="screen0" type="empty">{fonds}</property></property>
<property name="desktop-icons" type="empty">{prop("style", "int", 2)}{prop("icon-size", "uint", 56)}{prop("tooltip-size", "double", 64)}
<property name="file-icons" type="empty">{prop("show-home", "bool", "true")}{prop("show-filesystem", "bool", "false")}{prop("show-removable", "bool", "false")}{prop("show-trash", "bool", "true")}</property></property></channel>''')
    ecrire(XF / "xfce4-session.xml", f'''<?xml version="1.0" encoding="UTF-8"?>
<channel name="xfce4-session" version="1.0"><property name="general" type="empty">{prop("SaveOnExit", "bool", "false")}{prop("PromptOnLogout", "bool", "false")}</property></channel>''')
    ecrire(XF / "xfce4-notifyd.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<channel name="xfce4-notifyd" version="1.0">' + prop("do-not-disturb", "bool", "true") + '</channel>')
    # pas de fenêtre « Bienvenue » ni d'économiseur d'écran
    ecrire(CONF / "autostart" / "xscreensaver.desktop", "[Desktop Entry]\nHidden=true\n")
    ecrire(CONF / "autostart" / "light-locker.desktop", "[Desktop Entry]\nHidden=true\n")
    ecrire(CONF / "autostart" / "xfce4-power-manager.desktop", "[Desktop Entry]\nHidden=true\n")

    lanceurs = [(f, nom) for mot, nom in LOGICIELS if (f := trouver(mot))]
    menu = "whiskermenu" if glob.glob("/usr/lib/*/xfce4/panel/plugins/libwhiskermenu*") else "applicationsmenu"
    panneaux(lanceurs, menu)
    # icônes du bureau : le dossier de travail et les logiciels principaux
    for vieux in BUREAU.glob("*.desktop"):
        vieux.unlink()
    lien = BUREAU / "Travail"
    if not lien.exists() and not lien.is_symlink():
        lien.symlink_to(TRAVAIL)
    for f, nom in lanceurs:
        if any(m in os.path.basename(f).lower() for m in SUR_LE_BUREAU):
            cible = BUREAU / os.path.basename(f)
            texte = pathlib.Path(f).read_text(encoding="utf-8", errors="replace")
            texte = texte.replace("[Desktop Entry]", f"[Desktop Entry]\nName[fr]={nom}", 1)
            cible.write_text(texte, encoding="utf-8")
            cible.chmod(0o755)


def approuver():
    """Après le lancement de la session : marque les icônes du bureau comme sûres (Xfce 4.18) et pose le fond."""
    import hashlib
    for f in BUREAU.glob("*.desktop"):
        h = hashlib.sha256(f.read_bytes()).hexdigest()
        subprocess.run(["gio", "set", "-t", "string", str(f), "metadata::xfce-exe-checksum", h], check=False,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
    r = subprocess.run(["xfconf-query", "-c", "xfce4-desktop", "-l"], capture_output=True, text=True, timeout=10)
    for p in r.stdout.split():
        if p.endswith("/last-image"):
            subprocess.run(["xfconf-query", "-c", "xfce4-desktop", "-p", p, "-s", str(FOND)], check=False, timeout=10)
    subprocess.run(["xfdesktop", "--reload"], check=False, timeout=15, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


if __name__ == "__main__":
    import sys
    approuver() if sys.argv[1:] == ["apres"] else preparer()
