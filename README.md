# Mimiq

A local web application for voice cloning using [OmniVoice](https://github.com/k2-fsa/OmniVoice) — a state-of-the-art multilingual TTS model supporting 600+ languages.

**Features:**
- Voice library — save named voice profiles from short audio samples
- Voice cloning — generate speech in a cloned voice from any text
- Auto-transcription of reference audio (Whisper medium)
- Generation history per voice profile
- Quality presets (Fast / Balanced / Quality)

---

## Requirements

### Hardware
| Setup | Performance |
|---|---|
| Apple Silicon (M1–M5) | Fast — uses Metal (MPS) |
| NVIDIA GPU (CUDA 12+) | Fast — recommended for Windows/Linux |
| CPU only | Slow — ~2–5 min per generation |

At least **8 GB RAM** recommended. The model weights are ~6 GB and are downloaded automatically on first run from HuggingFace.

### Software
- **Python 3.10–3.13** — from [python.org](https://python.org) or Homebrew (avoid pyenv unless compiled with `xz` support)
- **Node.js 18+** — from [nodejs.org](https://nodejs.org)
- **ffmpeg** — `brew install ffmpeg` (macOS) / `choco install ffmpeg` (Windows) / `apt install ffmpeg` (Linux)
- **git**

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/omnivoice-studio.git
cd omnivoice-studio
```

### 2. Backend — Python environment

```bash
cd backend
python3 -m venv .venv
```

Activate the environment:
```bash
# macOS / Linux
source .venv/bin/activate

# Windows
.venv\Scripts\activate
```

### 3. Install PyTorch

Choose the command that matches your hardware:

**Apple Silicon (Mac M1–M5):**
```bash
pip install torch==2.8.0 torchaudio==2.8.0
```

**NVIDIA GPU (CUDA 12.8):**
```bash
pip install torch==2.8.0+cu128 torchaudio==2.8.0+cu128 --extra-index-url https://download.pytorch.org/whl/cu128
```

**CPU only:**
```bash
pip install torch==2.8.0 torchaudio==2.8.0
```

### 4. Install backend dependencies

```bash
pip install -r requirements.txt
```

### 5. Frontend — Node.js

```bash
cd ../frontend
npm install
```

---

## Running

You need **two terminal windows** — one for the backend, one for the frontend.

### Terminal 1 — Backend

```bash
cd backend
source .venv/bin/activate   # Windows: .venv\Scripts\activate
python main.py
```

On first run, two models are downloaded automatically:
- **OmniVoice** (~6 GB) — from HuggingFace
- **Whisper medium** (~1.5 GB) — from OpenAI's CDN

This takes a few minutes — subsequent starts are instant.

You should see:
```
[ lifespan ] OmniVoice gotowy.
[ lifespan ] Whisper gotowy.
INFO:     Uvicorn running on http://0.0.0.0:8000
```

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

Then open **http://localhost:3000** in your browser.

---

## Usage

1. **Add a voice profile** — click `+ Dodaj profil głosu` in the left panel. Upload a short audio clip (3–10 seconds of clear speech). The app will auto-transcribe it — review and correct the transcription if needed.
2. **Select a voice** — click on a profile in the library.
3. **Generate** — type any text in the Generator panel, choose a quality preset, and click Generuj.
4. **History** — generated audio appears in the right panel, filtered by the selected voice.

### Tips for best results
- Use **clean recordings** — minimal background noise, no music
- **3–10 seconds** is the sweet spot for reference audio
- Always verify the **auto-transcription** — accurate ref_text significantly improves quality
- **Jakość** preset (64 steps) gives the best results at the cost of speed

---

## Project structure

```
omnivoice-studio/
  backend/
    main.py           # FastAPI server
    requirements.txt
    data/
      voices/         # saved voice profiles (created at runtime)
      history/        # generation history (created at runtime)
  frontend/
    app/              # Next.js App Router
    components/       # UI components
    lib/api.ts        # API client
```

---

## Known issues

- **`No module named '_lzma'`** — occurs when Python was compiled without `xz` support (common with pyenv). Fix: install Python from [python.org](https://python.org) or via Homebrew (`brew install python@3.13`).
- **Polish transcription quality** — Whisper medium works well for Polish. If transcription is inaccurate, correct it manually in the profile editor — this has a significant impact on cloning quality.

---

## License

This project is built on top of [OmniVoice](https://github.com/k2-fsa/OmniVoice) (Apache 2.0) and [Whisper](https://github.com/openai/whisper) (MIT).
