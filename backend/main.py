"""
Mimiq Backend — FastAPI
-----------------------
Ładuje model OmniVoice raz przy starcie, eksponuje endpointy
do zarządzania głosami, generowania audio i historii.
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import List, Optional

import subprocess
import soundfile as sf
import torch
import whisper
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

# ── Ścieżki ──────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent
VOICES_DIR = BASE_DIR / "data" / "voices"
HISTORY_DIR = BASE_DIR / "data" / "history"
VOICES_DIR.mkdir(parents=True, exist_ok=True)
HISTORY_DIR.mkdir(parents=True, exist_ok=True)

# ── Modele globalne (ładowane w lifespan) ────────────────────────────
omnivoice_model = None
whisper_model = None
samplerate = 24000  # domyślne dla OmniVoice

# ── Śledzenie postępu generowania ────────────────────────────────────
_generation_jobs: dict = {}
_generation_lock = threading.Lock()
_executor = ThreadPoolExecutor(max_workers=1)


# ── Lifespan ─────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global omnivoice_model, whisper_model
    print("[ lifespan ] Ładowanie OmniVoice...")
    try:
        from omnivoice import OmniVoice

        device = "mps" if torch.backends.mps.is_available() else (
            "cuda:0" if torch.cuda.is_available() else "cpu"
        )
        print(f"[ lifespan ] Device: {device}")
        omnivoice_model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map=device)
        samplerate = getattr(omnivoice_model, "sampling_rate", 24000)
        print("[ lifespan ] OmniVoice gotowy.")
    except Exception as e:
        print(f"[ lifespan ] Błąd ładowania OmniVoice: {e}")
        omnivoice_model = None

    print("[ lifespan ] Ładowanie Whisper (medium)...")
    try:
        whisper_model = whisper.load_model("medium")
        print("[ lifespan ] Whisper gotowy.")
    except Exception as e:
        print(f"[ lifespan ] Błąd ładowania Whisper: {e}")
        whisper_model = None

    yield

    print("[ lifespan ] Shutdown.")


app = FastAPI(title="Mimiq API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic models ──────────────────────────────────────────────────
class VoiceProfile(BaseModel):
    id: str
    name: str
    ref_text: str
    language: str = "pl"
    audio_filename: str
    created_at: str


class VoiceCreateUpdate(BaseModel):
    name: str
    ref_text: str


class HistoryItem(BaseModel):
    id: str
    text: str
    voice_id: str
    voice_name: str
    preset: str
    audio_filename: str
    created_at: str
    params: dict


class GenerateRequest(BaseModel):
    text: str
    voice_id: str
    preset: str = "Balans"
    num_step: int = 32
    guidance_scale: float = 2.0
    language: str = "Polish"
    speed: float = 1.0
    denoise: bool = False
    postprocess_output: bool = False


# ── Pomocnicze ───────────────────────────────────────────────────────
def _voice_json_path(voice_id: str) -> Path:
    return VOICES_DIR / voice_id / "profile.json"


def _load_voice(voice_id: str) -> dict:
    path = _voice_json_path(voice_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Voice not found")
    return json.loads(path.read_text(encoding="utf-8"))


def _save_voice(voice_id: str, data: dict):
    path = _voice_json_path(voice_id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _convert_to_wav(src: Path, dst: Path):
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(src), "-ar", "24000", "-ac", "1", str(dst)],
        check=True, capture_output=True,
    )


def _list_voices() -> List[dict]:
    voices = []
    for subdir in sorted(VOICES_DIR.iterdir()):
        profile = subdir / "profile.json"
        if profile.exists():
            voices.append(json.loads(profile.read_text(encoding="utf-8")))
    return voices


def _history_json_path(item_id: str) -> Path:
    return HISTORY_DIR / item_id / "metadata.json"


def _load_history_item(item_id: str) -> dict:
    path = _history_json_path(item_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="History item not found")
    return json.loads(path.read_text(encoding="utf-8"))


def _list_history() -> List[dict]:
    items = []
    for subdir in sorted(HISTORY_DIR.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
        meta = subdir / "metadata.json"
        if meta.exists():
            items.append(json.loads(meta.read_text(encoding="utf-8")))
    return items


# ── Endpoints ────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {
        "omnivoice_ready": omnivoice_model is not None,
        "whisper_ready": whisper_model is not None,
    }


@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...), language: str = Form(default="pl")):
    if whisper_model is None:
        raise HTTPException(status_code=503, detail="Whisper model not loaded")

    tmp_path = BASE_DIR / f"_tmp_{uuid.uuid4().hex}.audio"
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        result = whisper_model.transcribe(str(tmp_path), language=language)
        return {"text": result.get("text", "").strip()}
    finally:
        if tmp_path.exists():
            tmp_path.unlink()


@app.get("/voices", response_model=List[VoiceProfile])
def get_voices():
    return _list_voices()


@app.post("/voices", response_model=VoiceProfile)
async def create_voice(
    name: str = Form(...),
    ref_text: str = Form(default=""),
    language: str = Form(default="pl"),
    audio: UploadFile = File(...),
):
    voice_id = uuid.uuid4().hex[:12]
    voice_dir = VOICES_DIR / voice_id
    voice_dir.mkdir(parents=True, exist_ok=True)

    tmp_path = voice_dir / f"_tmp_{uuid.uuid4().hex}{Path(audio.filename or '.audio').suffix}"
    with open(tmp_path, "wb") as f:
        shutil.copyfileobj(audio.file, f)
    audio_filename = "audio.wav"
    audio_path = voice_dir / audio_filename
    _convert_to_wav(tmp_path, audio_path)
    tmp_path.unlink(missing_ok=True)

    if not ref_text.strip() and whisper_model is not None:
        try:
            result = whisper_model.transcribe(str(audio_path), language=language)
            ref_text = result.get("text", "").strip()
        except Exception as e:
            print(f"[transcribe-auto] Błąd: {e}")

    data = {
        "id": voice_id,
        "name": name,
        "ref_text": ref_text,
        "language": language,
        "audio_filename": audio_filename,
        "created_at": datetime.utcnow().isoformat(),
    }
    _save_voice(voice_id, data)
    return data


@app.put("/voices/{voice_id}", response_model=VoiceProfile)
async def update_voice(
    voice_id: str,
    name: Optional[str] = Form(default=None),
    ref_text: Optional[str] = Form(default=None),
    language: Optional[str] = Form(default=None),
    audio: Optional[UploadFile] = File(default=None),
):
    data = _load_voice(voice_id)
    voice_dir = VOICES_DIR / voice_id

    if name is not None:
        data["name"] = name
    if ref_text is not None:
        data["ref_text"] = ref_text
    if language is not None:
        data["language"] = language
    if audio is not None:
        tmp_path = voice_dir / f"_tmp_{uuid.uuid4().hex}{Path(audio.filename or '.audio').suffix}"
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(audio.file, f)
        audio_path = voice_dir / "audio.wav"
        _convert_to_wav(tmp_path, audio_path)
        tmp_path.unlink(missing_ok=True)
        data["audio_filename"] = "audio.wav"

    _save_voice(voice_id, data)
    return data


@app.delete("/voices/{voice_id}")
def delete_voice(voice_id: str):
    _load_voice(voice_id)  # verify exists
    shutil.rmtree(VOICES_DIR / voice_id, ignore_errors=True)
    return {"ok": True}


def _run_generation_job(job_id: str, req: GenerateRequest, voice: dict, ref_audio_path: Path):
    """Uruchamia generowanie w osobnym wątku i aktualizuje postęp."""
    # Szacowany czas (sekundy) – przybliżenie dla CPU
    est_seconds = max(5, len(req.text) * 1.0 + req.num_step * 0.2)
    start_time = time.time()

    def _update_progress():
        while True:
            with _generation_lock:
                job = _generation_jobs.get(job_id)
                if not job or job["status"] != "processing":
                    break
            elapsed = time.time() - start_time
            if elapsed <= est_seconds:
                pct = int((elapsed / est_seconds) * 90)
            else:
                # po przekroczeniu estymacji pełzniemy wolno od 90% do 99%
                overtime = elapsed - est_seconds
                pct = min(99, 90 + int((overtime / (overtime + 30)) * 9))
            with _generation_lock:
                if job_id in _generation_jobs:
                    _generation_jobs[job_id]["progress"] = pct
            time.sleep(0.5)

    progress_thread = threading.Thread(target=_update_progress, daemon=True)
    progress_thread.start()

    try:
        audios = omnivoice_model.generate(
            text=req.text,
            ref_audio=str(ref_audio_path),
            ref_text=voice.get("ref_text", ""),
            language=req.language,
            num_step=req.num_step,
            guidance_scale=req.guidance_scale,
            speed=req.speed,
            denoise=req.denoise,
            postprocess_output=req.postprocess_output,
        )

        item_id = uuid.uuid4().hex[:12]
        item_dir = HISTORY_DIR / item_id
        item_dir.mkdir(parents=True, exist_ok=True)
        out_wav = item_dir / "output.wav"
        sr = getattr(omnivoice_model, "sampling_rate", 24000)
        sf.write(str(out_wav), audios[0], sr)

        meta = {
            "id": item_id,
            "text": req.text,
            "voice_id": req.voice_id,
            "voice_name": voice["name"],
            "preset": req.preset,
            "audio_filename": "output.wav",
            "created_at": datetime.utcnow().isoformat(),
            "params": {
                "num_step": req.num_step,
                "guidance_scale": req.guidance_scale,
                "language": req.language,
                "speed": req.speed,
                "denoise": req.denoise,
                "postprocess_output": req.postprocess_output,
            },
        }
        (item_dir / "metadata.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )

        with _generation_lock:
            _generation_jobs[job_id] = {
                "status": "done",
                "progress": 100,
                "audio_url": f"/audio/history/{item_id}/output.wav",
            }
    except Exception as e:
        with _generation_lock:
            _generation_jobs[job_id] = {
                "status": "error",
                "progress": 0,
                "error": str(e),
            }


@app.post("/generate")
async def generate_audio(req: GenerateRequest):
    if omnivoice_model is None:
        raise HTTPException(status_code=503, detail="OmniVoice model not loaded")

    voice = _load_voice(req.voice_id)
    ref_audio_path = VOICES_DIR / req.voice_id / voice["audio_filename"]
    if not ref_audio_path.exists():
        raise HTTPException(status_code=404, detail="Reference audio not found")

    job_id = uuid.uuid4().hex[:12]
    with _generation_lock:
        _generation_jobs[job_id] = {"status": "processing", "progress": 0}

    _executor.submit(_run_generation_job, job_id, req, voice, ref_audio_path)

    return {"id": job_id, "status": "processing"}


@app.get("/generate/{job_id}/status")
def get_generation_status(job_id: str):
    with _generation_lock:
        job = _generation_jobs.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@app.get("/history", response_model=List[HistoryItem])
def get_history():
    return _list_history()


@app.delete("/history/{item_id}")
def delete_history(item_id: str):
    _load_history_item(item_id)
    shutil.rmtree(HISTORY_DIR / item_id, ignore_errors=True)
    return {"ok": True}


@app.get("/audio/voices/{voice_id}/{filename}")
def serve_voice_audio(voice_id: str, filename: str):
    path = VOICES_DIR / voice_id / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Audio not found")
    return FileResponse(path)


@app.get("/audio/history/{item_id}/{filename}")
def serve_history_audio(item_id: str, filename: str):
    path = HISTORY_DIR / item_id / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Audio not found")
    return FileResponse(path)


# ── Uruchomienie ─────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True, reload_dirs=[str(BASE_DIR)])
