"""Routeur du mode équipe : https://…/<agent>/… → le service de cet agent (127.0.0.1:81xx).

Tout est relayé tel quel (pages, /do, flux d'écran, WebSocket du bureau) : le jeton est
vérifié par le service de chaque agent, le routeur ne fait qu'aiguiller."""
import json
import os
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("PORT") or os.environ.get("POSTE_PORT") or "8100")
ROUTES = dict(x.split("=", 1) for x in os.environ.get("POSTE_ROUTES", "").split(",") if "=" in x)
ROUTES = {k: int(v) for k, v in ROUTES.items()}


def relayer(a, b):
    try:
        while True:
            d = a.recv(65536)
            if not d:
                break
            b.sendall(d)
    except OSError:
        pass
    finally:
        try:
            b.shutdown(socket.SHUT_WR)
        except OSError:
            pass


class Routeur(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _json(self, code, obj):
        corps = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(corps)

    def _aiguiller(self):
        brut = self.path
        if brut in ("/", "/sante"):
            return self._json(200, {"ok": True, "equipe": sorted(ROUTES)})
        morceaux = brut.split("/", 2)                # ['', 'leo', 'reste?x']
        agent = morceaux[1].split("?")[0]
        port = ROUTES.get(agent)
        if not port:
            return self._json(404, {"erreur": "agent inconnu", "equipe": sorted(ROUTES)})
        reste = brut[len("/" + agent):] or "/"
        if reste.startswith("?"):
            reste = "/" + reste
        try:
            s = socket.create_connection(("127.0.0.1", port), timeout=10)
        except OSError:
            return self._json(503, {"erreur": f"la machine de {agent} démarre encore"})
        ws = self.headers.get("Upgrade", "").lower() == "websocket"
        lignes = [f"{self.command} {reste} HTTP/1.1"]
        for k, v in self.headers.items():
            if not ws and k.lower() in ("connection", "keep-alive"):
                continue
            lignes.append(f"{k}: {v}")
        lignes.append(f"X-Forwarded-Prefix: /{agent}")
        if not ws:
            lignes.append("Connection: close")
        s.sendall(("\r\n".join(lignes) + "\r\n\r\n").encode("latin-1"))
        n = int(self.headers.get("Content-Length") or 0)
        if n and not ws:
            s.sendall(self.rfile.read(n))
        s.settimeout(None)
        self.connection.settimeout(None)
        t = threading.Thread(target=relayer, args=(s, self.connection), daemon=True)
        t.start()
        if ws:
            relayer(self.connection, s)
        t.join()
        s.close()
        self.close_connection = True
        return None

    do_GET = do_POST = do_OPTIONS = do_HEAD = _aiguiller


if __name__ == "__main__":
    print(f"[poste] routeur de l'équipe sur le port {PORT} : {', '.join(sorted(ROUTES)) or 'aucun agent'}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Routeur).serve_forever()
