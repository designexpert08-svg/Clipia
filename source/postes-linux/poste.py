#!/usr/bin/env python3
"""Clipia — service de la machine Linux d'un agent.

Points d'accès (port 8100) :
  GET  /sante                     état (sans jeton)
  POST /do        Bearer jeton    une action : navigateur, commandes, fichiers, logiciels
  GET  /view?t=jeton              l'écran de la machine en direct + ce que fait l'agent
  GET  /flux?t=jeton              l'image du bureau en continu (MJPEG)
  GET  /journal?t=jeton           les dernières actions (JSON)
  GET  /fichier?t=jeton&path=…    télécharger un fichier de l'espace de travail

Le jeton (POSTE_JETON) est propre à chaque machine. Tout reste dans /home/agent/travail.
"""
import collections, hmac, html, json, os, pathlib, queue, shutil, socket, subprocess, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote_plus, urlparse

JETON = os.environ["POSTE_JETON"]
AGENT = os.environ.get("POSTE_AGENT", "agent")
NOM = os.environ.get("POSTE_NOM", AGENT)
PORT = int(os.environ.get("PORT") or os.environ.get("POSTE_PORT") or "8100")   # PORT : donné par Railway
TRAVAIL = pathlib.Path(os.environ.get("POSTE_TRAVAIL", str(pathlib.Path.home() / "travail"))).resolve()
TRAVAIL.mkdir(parents=True, exist_ok=True)
ECRAN = os.environ.get("POSTE_ECRAN", "1600x900")
AFFICHAGE = ":" + os.environ.get("POSTE_DISPLAY", "1")          # écran virtuel de cet agent
PORT_WS = 6079 + int(os.environ.get("POSTE_DISPLAY", "1"))      # websockify de cet agent
LIMITE = 12000

# ── journal des actions (ce que l'écran en direct affiche) ──────────────────
JOURNAL = collections.deque(maxlen=200)
_jv = threading.Lock()


def noter(action, detail="", etat="ok"):
    with _jv:
        JOURNAL.append({"quand": time.strftime("%H:%M:%S"), "action": action, "detail": str(detail)[:300], "etat": etat})


def couper(t, n=LIMITE):
    t = t if isinstance(t, str) else str(t)
    return t if len(t) <= n else t[:n] + f"\n… ({len(t) - n} caractères de plus)"


def chemin(rel):
    """Chemin dans l'espace de travail uniquement."""
    p = (TRAVAIL / (rel or ".")).resolve()
    if p != TRAVAIL and TRAVAIL not in p.parents:
        raise ValueError("Chemin hors de l'espace de travail.")
    return p


# ── navigateur visible sur le bureau, piloté par un seul fil ────────────────
class Navigateur(threading.Thread):
    def __init__(self):
        super().__init__(daemon=True)
        self.taches = queue.Queue()
        self.page = None

    def run(self):
        from playwright.sync_api import sync_playwright
        pw = sync_playwright().start()
        largeur, hauteur = (int(x) for x in ECRAN.split("x"))
        ctx = pw.chromium.launch_persistent_context(
            str(pathlib.Path.home() / ".navigateur"), headless=False, locale="fr-FR",
            viewport=None, args=[f"--window-size={largeur},{hauteur}", "--window-position=0,0", "--no-first-run"])
        self.page = ctx.pages[0] if ctx.pages else ctx.new_page()
        ctx.on("page", lambda p: setattr(self, "page", p))
        while True:
            fn, rep = self.taches.get()
            try:
                rep.put((True, fn(self.page)))
            except Exception as e:  # noqa: BLE001 - l'erreur est renvoyée à l'agent
                rep.put((False, str(e).splitlines()[0][:400]))

    def faire(self, fn, delai=90):
        if not self.is_alive():
            self.start()
        rep = queue.Queue()
        self.taches.put((fn, rep))
        ok, r = rep.get(timeout=delai)
        if not ok:
            raise RuntimeError(r)
        return r


NAV = Navigateur()


def resume_page(p, n=3000):
    try:
        texte = p.inner_text("body", timeout=8000)
    except Exception:  # noqa: BLE001
        texte = ""
    return f"Page : {p.title()} — {p.url}\n{couper(' '.join(texte.split()), n)}"


def act_goto(m):
    url = m.get("url") or ""
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    return NAV.faire(lambda p: (p.goto(url, wait_until="domcontentloaded", timeout=45000), resume_page(p))[1])


def act_search(m):
    q = quote_plus(m.get("q") or "")
    return NAV.faire(lambda p: (p.goto("https://duckduckgo.com/?kl=fr-fr&q=" + q, wait_until="domcontentloaded", timeout=45000), p.wait_for_timeout(1500), resume_page(p, 5000))[2])


def act_text(m):
    return NAV.faire(lambda p: resume_page(p, 9000))


def act_links(m):
    def f(p):
        liens = p.eval_on_selector_all("a[href]", "els => els.slice(0, 120).map(a => (a.innerText || '').trim().slice(0, 80) + ' — ' + a.href)")
        return "\n".join(l for l in liens if l.strip(" —")) or "Aucun lien."
    return NAV.faire(f)


def act_click(m):
    def f(p):
        if m.get("selector"):
            p.click(m["selector"], timeout=10000)
        else:
            p.get_by_text(m.get("text") or "", exact=False).first.click(timeout=10000)
        p.wait_for_timeout(1500)
        return f"Cliqué. Page : {p.title()} — {p.url}"
    return NAV.faire(f)


def act_type(m):
    def f(p):
        if m.get("selector"):
            p.fill(m["selector"], m.get("text") or "", timeout=10000)
        else:
            p.keyboard.type(m.get("text") or "", delay=25)
        if m.get("enter", True):
            p.keyboard.press("Enter")
            p.wait_for_timeout(1500)
        return f"Saisi. Page : {p.title()} — {p.url}"
    return NAV.faire(f)


def act_press(m):
    return NAV.faire(lambda p: (p.keyboard.press(m.get("key") or "Enter"), "Touche envoyée.")[1])


def act_capture(m):
    dossier = chemin("captures")
    dossier.mkdir(exist_ok=True)
    f = dossier / time.strftime("ecran-%Y%m%d-%H%M%S.png")
    subprocess.run(["import", "-display", AFFICHAGE, "-window", "root", str(f)], check=True, timeout=30)
    return f"Capture du bureau : {f.relative_to(TRAVAIL)}"


def act_shell(m):
    cmd = m.get("cmd") or ""
    if not cmd.strip():
        return "Commande vide."
    r = subprocess.run(["bash", "-lc", cmd], cwd=TRAVAIL, capture_output=True, text=True, timeout=int(m.get("delai") or 600))
    sortie = (r.stdout or "") + (("\n[erreurs]\n" + r.stderr) if r.stderr.strip() else "")
    return f"Code de sortie {r.returncode}\n{couper(sortie.strip() or '(aucune sortie)')}"


def act_lancer(m):
    """Ouvre un logiciel sur le bureau (Blender, Inkscape, Kdenlive…) : visible en direct."""
    cmd = m.get("cmd") or m.get("text") or ""
    if not cmd.strip():
        return "Logiciel à lancer manquant."
    subprocess.Popen(["bash", "-lc", cmd], cwd=TRAVAIL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    return f"Lancé sur le bureau : {cmd}"


def act_installer(m):
    paquets = (m.get("paquets") or m.get("text") or "").split()
    if not paquets:
        return "Indique les paquets à installer (ex : inkscape blender)."
    r = subprocess.run(["sudo", "-n", "/usr/local/bin/installer-logiciel", *paquets], capture_output=True, text=True, timeout=1800)
    return f"Code {r.returncode}\n{couper((r.stdout + r.stderr).strip()[-4000:])}"


def act_write(m):
    p = chemin(m.get("path"))
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(m.get("content") or "", encoding="utf-8")
    return f"Fichier écrit : {p.relative_to(TRAVAIL)} ({p.stat().st_size} octets)"


def act_read(m):
    p = chemin(m.get("path"))
    if not p.is_file():
        return "Fichier introuvable."
    return couper(p.read_text(encoding="utf-8", errors="replace"))


def act_ls(m):
    p = chemin(m.get("path"))
    if not p.is_dir():
        return "Dossier introuvable."
    lignes = []
    for e in sorted(p.iterdir())[:300]:
        lignes.append(("📁 " if e.is_dir() else "📄 ") + str(e.relative_to(TRAVAIL)) + ("" if e.is_dir() else f" ({e.stat().st_size} o)"))
    disque = shutil.disk_usage(TRAVAIL)
    return "\n".join(lignes or ["(vide)"]) + f"\nEspace libre : {disque.free // 2**20} Mo"


def act_mail(m):
    return "Pas de boîte mail sur cette machine."


ACTIONS = {"goto": act_goto, "search": act_search, "text": act_text, "links": act_links, "click": act_click,
           "type": act_type, "press": act_press, "capture": act_capture, "shell": act_shell, "lancer": act_lancer,
           "installer": act_installer, "write": act_write, "read": act_read, "ls": act_ls,
           "mail_list": act_mail, "mail_read": act_mail}


# ── écran en direct : une seule capture ffmpeg partagée entre les spectateurs ──
class Ecran:
    def __init__(self):
        self.image = None
        self.n = 0
        self.spectateurs = 0
        self.cond = threading.Condition()
        self.proc = None

    def _lire(self, proc):
        tampon = b""
        while True:
            bloc = proc.stdout.read(65536)
            if not bloc:
                break
            tampon += bloc
            while True:
                d = tampon.find(b"\xff\xd8")
                f = tampon.find(b"\xff\xd9", d + 2)
                if d < 0 or f < 0:
                    break
                with self.cond:
                    self.image = tampon[d:f + 2]
                    self.n += 1
                    self.cond.notify_all()
                tampon = tampon[f + 2:]
        with self.cond:
            self.proc = None

    def entrer(self):
        with self.cond:
            self.spectateurs += 1
            if self.proc is None:
                self.proc = subprocess.Popen(
                    ["ffmpeg", "-loglevel", "error", "-f", "x11grab", "-framerate", "5", "-video_size", ECRAN, "-i", AFFICHAGE,
                     "-vf", "scale=1280:-2", "-q:v", "7", "-f", "mjpeg", "-"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
                threading.Thread(target=self._lire, args=(self.proc,), daemon=True).start()

    def sortir(self):
        with self.cond:
            self.spectateurs -= 1
            if self.spectateurs <= 0 and self.proc:
                self.proc.terminate()


ECR = Ecran()

VUE = """<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Machine de __NOM__</title><style>
body{margin:0;background:#080a1c;color:#eef0ff;font:15px system-ui,sans-serif;display:flex;flex-direction:column;height:100vh}
header{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #2a3070}
header b{flex:1}.pt{width:10px;height:10px;border-radius:50%;background:#43e6a8;box-shadow:0 0 8px #43e6a8}
#e{flex:0 0 auto;background:#000;display:flex;justify-content:center}#e img{max-width:100%;max-height:60vh}
#j{flex:1;overflow:auto;padding:8px 12px}#j p{margin:6px 0;color:#a9afd6}#j p b{color:#eef0ff}.ko{color:#ff7a8a!important}
#now{padding:8px 12px;background:#11153a;border-bottom:1px solid #2a3070}</style></head><body>
<header><span class="pt"></span><b>🖥 Machine de __NOM__</b><a id="bur" style="color:#c9bcff;font-weight:600;text-decoration:none;border:1px solid #4b4f9a;border-radius:16px;padding:5px 10px">🖱 Utiliser le bureau</a><small id="h"></small></header>
<div id="e"><img id="i" alt="Écran de la machine"></div><div id="now">…</div><div id="j"></div>
<script>
const t=new URLSearchParams(location.search).get('t')||'';const b=location.pathname.replace(/\\/view$/,'');
document.getElementById('i').src=b+'/flux?t='+encodeURIComponent(t);document.getElementById('bur').href=b+'/bureau/?t='+encodeURIComponent(t);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function maj(){try{const r=await fetch(b+'/journal?t='+encodeURIComponent(t));const L=await r.json();
 const d=L[L.length-1];document.getElementById('now').innerHTML=d?'En ce moment : <b>'+esc(d.action)+'</b> '+esc(d.detail):'En attente d\\'une mission…';
 document.getElementById('j').innerHTML=L.slice().reverse().map(x=>'<p class="'+(x.etat==='ko'?'ko':'')+'">'+esc(x.quand)+' · <b>'+esc(x.action)+'</b> '+esc(x.detail)+'</p>').join('');
 document.getElementById('h').textContent=new Date().toLocaleTimeString('fr-FR')}catch(e){}}
maj();setInterval(maj,2000);
</script></body></html>"""


# ── bureau utilisable à distance : noVNC (websockify sur 127.0.0.1:6080) servi sous /bureau/ ──
PAGE_BUREAU = """<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bureau</title></head><body style="background:#080a1c;color:#eef0ff;font:15px system-ui">
<p>Ouverture du bureau…</p><script>
const p=location.pathname.replace(/\\/bureau\\/?$/,'');
location.replace(p+'/bureau/vnc.html?autoconnect=1&reconnect=1&resize=scale&show_dot=1&path='+encodeURIComponent((p+'/bureau/websockify').replace(/^\\//,'')));
</script></body></html>"""


def relayer(a, b):
    try:
        while True:
            d = a.recv(65536)
            if not d:
                break
            b.sendall(d)
    except OSError:
        pass
    for x in (a, b):
        try:
            x.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass


class Service(BaseHTTPRequestHandler):
    server_version = "ClipiaPoste/1.0"

    def log_message(self, *a):
        pass

    def _entetes(self, code, type_, extra=None):
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()

    def _json(self, code, obj):
        corps = json.dumps(obj, ensure_ascii=False).encode()
        self._entetes(code, "application/json; charset=utf-8", {"Content-Length": str(len(corps))})
        self.wfile.write(corps)

    def _jeton_ok(self, q=None):
        donne = ""
        a = self.headers.get("Authorization", "")
        if a.startswith("Bearer "):
            donne = a[7:].strip()
        elif q is not None and (q.get("t") or [""])[0]:
            donne = (q.get("t") or [""])[0]
        else:
            for morceau in self.headers.get("Cookie", "").split(";"):
                k, _, v = morceau.strip().partition("=")
                if k == f"poste_t_{AGENT}":
                    donne = v
        
        return bool(donne) and hmac.compare_digest(donne.encode(), JETON.encode())

    def _bureau(self, chemin):
        """Relaie la requête telle quelle (page noVNC ou WebSocket) vers websockify, en local."""
        try:
            s = socket.create_connection(("127.0.0.1", PORT_WS), timeout=10)
        except OSError:
            return self._json(503, {"erreur": "bureau pas encore prêt"})
        ws = self.headers.get("Upgrade", "").lower() == "websocket"
        lignes = [f"{self.command} {chemin} HTTP/1.1"]
        for k, v in self.headers.items():
            if k.lower() in ("cookie", "authorization") or (not ws and k.lower() == "connection"):
                continue
            lignes.append(f"{k}: {v}")
        if not ws:
            lignes.append("Connection: close")
        s.sendall(("\r\n".join(lignes) + "\r\n\r\n").encode("latin-1"))
        s.settimeout(None)
        self.connection.settimeout(None)
        t = threading.Thread(target=relayer, args=(s, self.connection), daemon=True)
        t.start()
        if ws:
            relayer(self.connection, s)
        t.join()
        self.close_connection = True
        return None

    def do_OPTIONS(self):
        self._entetes(204, "text/plain")

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == "/sante":
            return self._json(200, {"ok": True, "agent": AGENT})
        if not self._jeton_ok(q):
            return self._json(401, {"erreur": "jeton"})
        if u.path in ("/bureau", "/bureau/"):
            corps = PAGE_BUREAU.encode()
            securise = self.headers.get("X-Forwarded-Proto", "") == "https"
            cookie = f"poste_t_{AGENT}={JETON}; Path=/; HttpOnly; SameSite=Strict" + ("; Secure" if securise else "")
            return self._entetes(200, "text/html; charset=utf-8", {"Content-Length": str(len(corps)), "Set-Cookie": cookie,
                                 "Referrer-Policy": "no-referrer"}) or self.wfile.write(corps)
        if u.path.startswith("/bureau/"):
            return self._bureau(self.path[len("/bureau"):])
        if u.path == "/view":
            corps = VUE.replace("__NOM__", html.escape(NOM)).encode()
            return self._entetes(200, "text/html; charset=utf-8", {"Content-Length": str(len(corps)), "Referrer-Policy": "no-referrer"}) or self.wfile.write(corps)
        if u.path == "/journal":
            with _jv:
                return self._json(200, list(JOURNAL)[-60:])
        if u.path == "/fichier":
            try:
                p = chemin((q.get("path") or [""])[0])
            except ValueError as e:
                return self._json(400, {"erreur": str(e)})
            if not p.is_file():
                return self._json(404, {"erreur": "introuvable"})
            self._entetes(200, "application/octet-stream", {"Content-Length": str(p.stat().st_size),
                          "Content-Disposition": f"attachment; filename*=UTF-8''{quote_plus(p.name)}"})
            with p.open("rb") as f:
                shutil.copyfileobj(f, self.wfile)
            return None
        if u.path == "/flux":
            self._entetes(200, "multipart/x-mixed-replace; boundary=image")
            ECR.entrer()
            vu = -1
            try:
                while True:
                    with ECR.cond:
                        ECR.cond.wait_for(lambda: ECR.n != vu, timeout=10)
                        img, vu = ECR.image, ECR.n
                    if img:
                        self.wfile.write(b"--image\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(img)).encode() + b"\r\n\r\n" + img + b"\r\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                ECR.sortir()
            return None
        return self._json(404, {"erreur": "introuvable"})

    def do_POST(self):
        if urlparse(self.path).path != "/do":
            return self._json(404, {"erreur": "introuvable"})
        if not self._jeton_ok():
            return self._json(401, {"erreur": "jeton"})
        try:
            n = min(int(self.headers.get("Content-Length") or 0), 20 * 2**20)
            m = json.loads(self.rfile.read(n) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self._json(400, {"erreur": "JSON invalide"})
        action = str(m.get("action") or "").lower()
        f = ACTIONS.get(action)
        if not f:
            return self._json(400, {"erreur": "action inconnue", "actions": sorted(ACTIONS)})
        detail = m.get("url") or m.get("q") or m.get("cmd") or m.get("path") or m.get("paquets") or m.get("text") or ""
        noter(action, detail, "en cours")
        try:
            r = f(m)
            noter(action, detail)
        except Exception as e:  # noqa: BLE001 - l'agent reçoit l'erreur en clair
            r = f"Échec : {e}"
            noter(action, f"{detail} — {e}", "ko")
        return self._json(200, {"resultat": r})


if __name__ == "__main__":
    noter("démarrage", f"machine de {NOM} prête")
    ThreadingHTTPServer(("0.0.0.0", PORT), Service).serve_forever()
