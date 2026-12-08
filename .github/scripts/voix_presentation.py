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

import librosa
import numpy as np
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
    "A mature adult French woman in her late thirties, speaking standard Parisian French. "
    "Warm, calm, medium-low pitched female voice with a rich, slightly husky timbre, like a professional "
    "audiobook narrator or radio host. Confident, kind and reassuring, relaxed natural pace, smooth intonation. "
    "Clearly an adult woman: not a child, not a teenager, not high-pitched, not cartoonish.")
# Voix d'une femme adulte : hauteur médiane visée (Hz). Au-dessus de ~240 Hz, la voix sonne jeune.
HAUTEUR_MIN, HAUTEUR_MAX, HAUTEUR_CIBLE = 150, 225, 190
ESSAIS = int(os.environ.get("ESSAIS") or 6)
REFERENCE = "Bonjour ! Je suis vraiment contente de te rencontrer. On va créer de belles choses ensemble, tu vas voir."
LANGUE = "French"
torch.set_num_threads(os.cpu_count() or 4)
OPTS = dict(device_map="cpu", dtype=torch.float32)


# Toutes les phrases au même rythme posé (syllabes par seconde) : elle ne s'emballe jamais.
RYTHME = float(os.environ.get("RYTHME") or 4.6)
# Voix un peu plus grave, de femme mûre (1 = hauteur d'origine).
GRAVE = float(os.environ.get("GRAVE") or 0.93)


def syllabes(texte):
    import re
    import unicodedata
    t = "".join(c for c in unicodedata.normalize("NFD", texte.lower()) if unicodedata.category(c) != "Mn")
    return len(re.findall(r"[aeiouy]+", t))


def mp3(wav, sr, dest, texte=""):
    tmp = dest.with_suffix(".wav")
    sf.write(tmp, wav, sr)
    duree = len(wav) / sr
    r = syllabes(texte) / duree if texte and duree > 0 else RYTHME
    if duree < 2:
        r = max(r, 5.0)
    tempo = min(1.05, max(0.78, RYTHME / r))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(tmp), "-af",
                    f"silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,asetrate={sr * GRAVE:.0f},aresample={sr},atempo={tempo / GRAVE:.4f},loudnorm=I=-16:TP=-1.5",
                    "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", str(dest)], check=True)
    tmp.unlink()


t0 = time.time()
print(f"[voix] {len(PHRASES)} phrases à enregistrer", flush=True)
ref = VOIX / "_reference.wav"
# Voix imposée : si app/sons/voix/reference-voix.wav existe (avec, si possible, son texte exact dans
# reference-voix.txt), on clone cette voix au lieu d'en inventer une avec VoiceDesign.
IMPOSEE = VOIX / "reference-voix.wav"


def hauteur(wav, sr):
    """Hauteur médiane de la voix (Hz)."""
    y = librosa.resample(np.asarray(wav, dtype=np.float32), orig_sr=sr, target_sr=16000)
    f0, _, _ = librosa.pyin(y, fmin=70, fmax=500, sr=16000)
    f0 = f0[~np.isnan(f0)]
    return float(np.median(f0)) if len(f0) else 999.0


meilleure = None
if IMPOSEE.exists():
    ESSAIS = 0
    shutil.copy(IMPOSEE, ref)
    texte_ref = (VOIX / "reference-voix.txt").read_text(encoding="utf-8").strip() if (VOIX / "reference-voix.txt").exists() else ""
    print(f"[voix] voix imposée : {IMPOSEE.name} ({'avec' if texte_ref else 'sans'} texte)", flush=True)
else:
    modele = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", **OPTS)
for essai in range(1, ESSAIS + 1):
    wavs, sr = modele.generate_voice_design(text=REFERENCE, language=LANGUE, instruct=DESCRIPTION)
    h = hauteur(wavs[0], sr)
    print(f"[voix] essai {essai} : hauteur médiane {h:.0f} Hz", flush=True)
    if meilleure is None or abs(h - HAUTEUR_CIBLE) < abs(meilleure[0] - HAUTEUR_CIBLE):
        meilleure = (h, wavs[0], sr)
    if HAUTEUR_MIN <= h <= HAUTEUR_MAX:
        break
if not IMPOSEE.exists():
    h, wav, sr = meilleure
    if not HAUTEUR_MIN <= h <= HAUTEUR_MAX:
        sys.exit(f"[voix] aucune voix de femme adulte trouvée (meilleure : {h:.0f} Hz) : rien n'est remplacé")
    sf.write(ref, wav, sr)
    texte_ref = REFERENCE
    print(f"[voix] voix choisie : {h:.0f} Hz, créée en {time.time() - t0:.0f} s", flush=True)
    del modele
    gc.collect()

modele = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-Base", **OPTS)
invite = modele.create_voice_clone_prompt(ref_audio=str(ref), ref_text=texte_ref or None, x_vector_only_mode=not texte_ref)
pretes = []
for p in PHRASES:
    t1 = time.time()
    try:
        # Limite de longueur (12 jetons par seconde) : sans elle, une phrase peut partir en boucle pendant des heures.
        limite = int(12 * (syllabes(p["texte"]) / 3.0 + 4))
        wavs, sr = modele.generate_voice_clone(text=p["texte"], language=LANGUE, voice_clone_prompt=invite, max_new_tokens=limite)
        if len(wavs[0]) / sr > limite / 12 - 1:   # coupée à la limite : elle a dérivé, on recommence une fois
            wavs, sr = modele.generate_voice_clone(text=p["texte"], language=LANGUE, voice_clone_prompt=invite, max_new_tokens=limite)
        hp = hauteur(wavs[0], sr)
        if hp > HAUTEUR_MAX + 35 and not IMPOSEE.exists():   # la phrase a dérivé vers une voix trop aiguë : on réessaie une fois
            wavs, sr = modele.generate_voice_clone(text=p["texte"], language=LANGUE, voice_clone_prompt=invite, max_new_tokens=limite)
            hp = hauteur(wavs[0], sr)
        mp3(wavs[0], sr, VOIX / f"{p['id']}.mp3", p["texte"])
        pretes.append(p["id"])
        print(f"[voix] {p['id']} : {time.time() - t1:.0f} s, {hp:.0f} Hz", flush=True)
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
