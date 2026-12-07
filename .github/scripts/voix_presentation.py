"""Enregistre les phrases de la présentation de Clipia avec Qwen3-TTS (modèles ouverts, Apache 2.0).

1. VoiceDesign crée une voix à partir d'une description (une seule fois, phrase de référence).
2. Base clone cette voix pour chaque phrase : la même voix partout.
Sortie : app/sons/voix/<id>.mp3, app/sons/voix/pretes.json, app/sons/intro.mp3 (et copie dans app-plus)."""
import gc
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time

import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

RACINE = pathlib.Path(__file__).resolve().parents[2]
VOIX = RACINE / "app" / "sons" / "voix"
PHRASES = json.loads((VOIX / "phrases.json").read_text(encoding="utf-8"))
SEULES = [x for x in os.environ.get("SEULES", "").split(",") if x]
if SEULES:
    PHRASES = [p for p in PHRASES if p["id"] in SEULES]
DESCRIPTION = os.environ.get("DESCRIPTION") or (
    "Une jeune femme française d'environ trente ans, voix chaleureuse, douce et souriante, très naturelle, "
    "comme une amie proche qui parle avec enthousiasme et bienveillance ; débit posé, intonations vivantes, "
    "accent parisien neutre, aucune voix robotique.")
REFERENCE = "Bonjour ! Je suis vraiment contente de te rencontrer. On va créer de belles choses ensemble, tu vas voir."
LANGUE = "French"
torch.set_num_threads(os.cpu_count() or 4)
OPTS = dict(device_map="cpu", dtype=torch.float32)


def mp3(wav, sr, dest):
    tmp = dest.with_suffix(".wav")
    sf.write(tmp, wav, sr)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(tmp), "-af",
                    "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5",
                    "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", str(dest)], check=True)
    tmp.unlink()


t0 = time.time()
print(f"[voix] {len(PHRASES)} phrases à enregistrer", flush=True)
ref = VOIX / "_reference.wav"
modele = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", **OPTS)
wavs, sr = modele.generate_voice_design(text=REFERENCE, language=LANGUE, instruct=DESCRIPTION)
sf.write(ref, wavs[0], sr)
print(f"[voix] voix créée en {time.time() - t0:.0f} s", flush=True)
del modele
gc.collect()

modele = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-Base", **OPTS)
invite = modele.create_voice_clone_prompt(ref_audio=str(ref), ref_text=REFERENCE, x_vector_only_mode=False)
pretes = []
for p in PHRASES:
    t1 = time.time()
    try:
        wavs, sr = modele.generate_voice_clone(text=p["texte"], language=LANGUE, voice_clone_prompt=invite)
        mp3(wavs[0], sr, VOIX / f"{p['id']}.mp3")
        pretes.append(p["id"])
        print(f"[voix] {p['id']} : {time.time() - t1:.0f} s", flush=True)
    except Exception as e:  # noqa: BLE001 - une phrase ratée garde la voix du téléphone
        print(f"[voix] ÉCHEC {p['id']} : {e}", flush=True)
ref.unlink(missing_ok=True)
if SEULES:
    anciennes = json.loads((VOIX / "pretes.json").read_text()) if (VOIX / "pretes.json").exists() else []
    pretes = sorted(set(anciennes) | set(pretes))
(VOIX / "pretes.json").write_text(json.dumps(pretes) + "\n")
if "intro" in pretes:
    shutil.copy(VOIX / "intro.mp3", RACINE / "app" / "sons" / "intro.mp3")
plus = RACINE / "app-plus" / "sons"
plus.mkdir(parents=True, exist_ok=True)
shutil.copytree(VOIX, plus / "voix", dirs_exist_ok=True)
if (RACINE / "app" / "sons" / "intro.mp3").exists():
    shutil.copy(RACINE / "app" / "sons" / "intro.mp3", plus / "intro.mp3")
print(f"[voix] {len(pretes)} phrases prêtes en {time.time() - t0:.0f} s", flush=True)
sys.exit(0 if pretes else 1)
