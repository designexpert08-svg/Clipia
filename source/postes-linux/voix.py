"""Voix de Clipia sur sa machine (cerveau) : Qwen3-TTS, modèle ouvert (Apache 2.0), sans clé.

POST /parler {"texte": "..."} → audio/mpeg.  GET /sante → état.
Au premier démarrage, la voix est créée une fois (VoiceDesign) puis gardée sur le disque ;
ensuite le petit modèle Base la clone pour chaque phrase (même voix partout)."""
import io
import json
import os
import pathlib
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("VOIX_PORT", "8090"))
DOSSIER = pathlib.Path(os.environ.get("VOIX_DOSSIER", str(pathlib.Path.home() / ".voix")))
MODELE = os.environ.get("VOIX_MODELE", "Qwen/Qwen3-TTS-12Hz-0.6B-Base")
DESCRIPTION = os.environ.get("VOIX_DESCRIPTION") or (
    "Une jeune femme française d'environ trente ans, voix chaleureuse, douce et souriante, très naturelle, "
    "comme une amie proche ; débit posé, intonations vivantes, accent parisien neutre.")
REFERENCE = "Bonjour ! Je suis vraiment contente de te rencontrer. On va créer de belles choses ensemble, tu vas voir."
ETAT = {"pret": False, "etape": "démarrage", "erreur": ""}
VERROU = threading.Lock()
M = {}


def charger():
    try:
        import torch
        from qwen_tts import Qwen3TTSModel
        torch.set_num_threads(os.cpu_count() or 4)
        opts = dict(device_map="cpu", dtype=torch.float32)
        DOSSIER.mkdir(parents=True, exist_ok=True)
        ref = DOSSIER / "reference.wav"
        if not ref.exists():
            ETAT["etape"] = "création de la voix (une seule fois)"
            import soundfile as sf
            d = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", **opts)
            w, sr = d.generate_voice_design(text=REFERENCE, language="French", instruct=DESCRIPTION)
            sf.write(ref, w[0], sr)
            del d
        ETAT["etape"] = "chargement du modèle"
        m = Qwen3TTSModel.from_pretrained(MODELE, **opts)
        M["m"] = m
        M["invite"] = m.create_voice_clone_prompt(ref_audio=str(ref), ref_text=REFERENCE, x_vector_only_mode=False)
        ETAT.update(pret=True, etape="prête")
    except Exception as e:  # noqa: BLE001
        ETAT.update(etape="échec", erreur=str(e)[:300])
    print(f"[voix] {ETAT}", flush=True)


def parler(texte, langue="French"):
    import soundfile as sf
    with VERROU:
        w, sr = M["m"].generate_voice_clone(text=texte, language=langue, voice_clone_prompt=M["invite"])
    b = io.BytesIO()
    sf.write(b, w[0], sr, format="WAV")
    return subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "64k", "-f", "mp3", "pipe:1"],
                          input=b.getvalue(), capture_output=True, check=True).stdout


class Service(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _envoyer(self, code, corps, type_):
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(corps)

    def do_GET(self):
        self._envoyer(200, json.dumps(ETAT, ensure_ascii=False).encode(), "application/json")

    def do_POST(self):
        if not ETAT["pret"]:
            return self._envoyer(503, json.dumps(ETAT, ensure_ascii=False).encode(), "application/json")
        try:
            n = min(int(self.headers.get("Content-Length") or 0), 100000)
            m = json.loads(self.rfile.read(n) or b"{}")
            texte = str(m.get("texte") or m.get("input") or "").strip()[:1200]
            if not texte:
                return self._envoyer(400, b'{"erreur":"texte vide"}', "application/json")
            self._envoyer(200, parler(texte, m.get("langue") or "French"), "audio/mpeg")
        except Exception as e:  # noqa: BLE001
            self._envoyer(500, json.dumps({"erreur": str(e)[:300]}).encode(), "application/json")


if __name__ == "__main__":
    threading.Thread(target=charger, daemon=True).start()
    ThreadingHTTPServer(("127.0.0.1", PORT), Service).serve_forever()
