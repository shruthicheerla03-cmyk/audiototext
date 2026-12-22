# Saywise Transcript Studio

**Saywise Transcript Studio** is a full-stack audio-to-text transcription web application built with a **React + Vite** frontend and a **Python FastAPI** backend. Upload audio or video recordings, generate searchable transcripts in **English, Telugu, or Hindi**, play back audio alongside an interactive waveform, edit and organize your recordings, and export transcripts in multiple formats.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Features](#2-features)
3. [Technology Stack](#3-technology-stack)
4. [Project Folder Structure](#4-project-folder-structure)
5. [Supported Languages & Routing](#5-supported-languages--routing)
6. [Prerequisites](#6-prerequisites)
7. [Frontend Setup & Execution](#7-frontend-setup--execution)
8. [Backend Setup & Execution](#8-backend-setup--execution)
9. [Environment Variables](#9-environment-variables)
10. [API Endpoints & Basic Usage](#10-api-endpoints--basic-usage)
11. [Testing & Verification](#11-testing--verification)
12. [Current Limitations & Important Notes](#12-current-limitations--important-notes)

---

## 1. Project Overview

Saywise Transcript Studio provides a clean, modern workspace for turning spoken recordings into organized, readable text:

- **Local English transcription** runs privately on your machine using **OpenAI Whisper** (no API key required and no 30-second clip limit).
- **Telugu and Hindi transcription** routes the first 30 seconds of normalized audio to the **Sarvam AI Saaras v4** REST API in native-language transcription mode (requires your own `SARVAM_API_KEY`).
- **Browser-first workspace:** Transcripts, folders, tags, notes, highlights, and theme preferences persist locally in the browser (`localStorage`), with optional **AWS DynamoDB** backend storage if configured.

---

## 2. Features

### Redesigned UI & Visual Identity
- Distinctive **Deep Plum, Rich Violet, Coral, Peach, and Emerald** colour palette (avoiding generic blue SaaS styling).
- **Light Mode (Warm Cream)** and **Dark Mode (Deep Plum Charcoal)** with instant theme switching saved in `localStorage`.
- Custom **`BrandMark`** SVG logo (waveform-to-text emblem) and consistent inline SVG icons across every navigation item and action button.
- Loaded Google Fonts supporting Latin, Telugu, and Devanagari scripts: **Plus Jakarta Sans**, **DM Sans**, **Noto Sans Telugu**, and **Noto Sans Devanagari**.
- Fully responsive layout for desktop, laptop, tablet, and mobile—including a slide-in sidebar drawer on smaller screens.
- Custom in-app **`ActionModal`** dialogs (replacing browser `prompt` / `confirm` popups) for creating folders, renaming transcripts, and moving items to Trash.
- Floating toast notifications with live upload progress indicator and a drag-and-drop full-screen overlay.

### Pages & Core Capabilities
- **Login / Landing Page (`/`)**: Modern split-screen preview sign-in page with product showcase, waveform preview card, and password visibility toggle.
- **Overview Dashboard (`/workspace`)**:
  - Gradient hero banner with language selector, supported format badges, and quick audio upload panel (supports click or drag-and-drop).
  - Real-time summary stats for total transcripts, total audio processed (hours), and source file size (MB).
  - Recently opened transcripts table and helpful empty state.
- **Transcript Library & Reader**:
  - Filter toolbar: **Language**, **Date** (Today / Last 7 days / Last 30 days), **Status** (Ready / Processing / Unavailable), **Folder**, **Favorites** (star), **Bookmarks** (ribbon), **New folder**, and **Trash / Restore**.
  - Two-pane reader layout with inline autosaving transcript editor, **Find & Replace All**, text highlighting, personal notes, rename, tag chips, folder assignment, soft delete/restore, and retry button for failed transcriptions.
  - Multi-format exports: **TXT**, **DOCX**, **PDF / Print**, **SRT subtitles**, and **VTT subtitles** *(SRT/VTT require timestamped segments, provided by Whisper)*.
- **Interactive Audio Player & Waveform**:
  - Visual waveform generated via the Web Audio API with click-to-seek and played-bar progress highlighting.
  - Native audio controls, current/total time display, **−10 sec / +10 sec** skip buttons, playback speed control (**0.75× to 2×**), and clickable timestamped segments synced with playback.
- **Smart Search**:
  - Full-text keyword search across transcript titles, text, and tags with highlighted inline matches.
- **Settings**:
  - Visual Light / Dark theme selector, configurable backend API base URL (saved locally in browser), and keyboard shortcuts reference card.

### Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `Ctrl + F` (or `Cmd + F`) | Open quick search and focus input |
| `Space` | Play / pause audio *(when not typing in an input or button)* |
| `Ctrl + S` (or `Cmd + S`) | Save current transcript edits |
| `Esc` | Close editor, modal, drag overlay, or mobile drawer |

---

## 3. Technology Stack

### Frontend
- **React** (`^19.3.1`) & **React DOM** (`^19.3.1`)
- **Vite** (`^8.4.3`) with `@vitejs/plugin-react` (`^6.3.1`)
- **Oxlint** (`^1.97.0`) for linting
- **Plain CSS** with custom-property design tokens (`index.css`, `App.css`, `LoginPage.css`, `UploadControls.css`)
- **Web Audio API** for client-side audio waveform decoding and seeking
- **Google Fonts** (`Plus Jakarta Sans`, `DM Sans`, `Noto Sans Telugu`, `Noto Sans Devanagari`)
- Browser **`localStorage`** for client-side persistence

### Backend
- **Python 3.11+** *(also tested with Python 3.13)*
- **FastAPI** (`>=0.115,<1`) & **Uvicorn** (`uvicorn[standard]>=0.30,<1`)
- **python-multipart** (`>=0.0.9`) for multipart file uploads
- **OpenAI Whisper** (`>=20240930`) for local English speech recognition
- **httpx** (`>=0.27,<1`) for Sarvam AI REST API requests
- **imageio-ffmpeg** (`>=0.5,<1`) providing a bundled FFmpeg binary *(no separate system FFmpeg install required)*
- **boto3** (`>=1.35,<2`) for optional AWS DynamoDB persistence
- **pytest** (`>=8,<9`) for automated backend API tests

---

## 4. Project Folder Structure

```text
audiototext-main/
├── index.html                    # App metadata and Google Fonts imports
├── package.json                  # Frontend dependencies and npm scripts
├── package-lock.json             # Locked npm dependency tree
├── vite.config.js                # Vite configuration
├── .oxlintrc.json                # Oxlint configuration
├── .gitignore                    # Ignores node_modules, dist, .venv, .env, caches
├── README.md                     # Project documentation (this file)
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── main.jsx                  # React entry point
│   ├── index.css                 # Design tokens, typography, reset & scrollbars
│   ├── BrandMark.jsx             # Reusable waveform-to-text SVG logo component
│   ├── LoginPage.jsx             # Preview landing / sign-in page (/)
│   ├── LoginPage.css             # Styles for login page & shared brand emblem
│   ├── App.jsx                   # Workspace UI, reader, player, search, settings
│   ├── App.css                   # Workspace styles (light & dark themes, responsive)
│   ├── UploadControls.css        # Upload language selector & limit badge styles
│   └── assets/
└── backend/
    ├── main.py                   # FastAPI server (Whisper + Sarvam + optional DynamoDB)
    ├── requirements.txt          # Python backend dependencies
    ├── .env.example              # Example environment variables (no secrets)
    ├── README.md                 # Backend-specific setup & testing notes
    └── tests/
        ├── test_api.py           # Backend API unit tests (Whisper mocked)
        └── fixtures/
            └── spoken_sample.wav # Short sample WAV file for testing Whisper
```

*(Note: `package.json` uses `"name": "transcript-studio"`. When cloned from GitHub, your root folder may be named `audiototext` or `audiototext-main`.)*

---

## 5. Supported Languages & Routing

| Language | Form Code | Engine | Limit & Notes |
|---|---|---|---|
| **English** | `en` | OpenAI Whisper (local) | No 30-second limit; no API key required; model downloads on first upload; returns timestamped segments |
| **Telugu** | `te` | Sarvam AI `saaras:v4` (`te-IN`, `mode="transcribe"`) | Requires `SARVAM_API_KEY`; uploads longer than 30 seconds are trimmed to the first 30 seconds |
| **Hindi** | `hi` | Sarvam AI `saaras:v4` (`hi-IN`, `mode="transcribe"`) | Requires `SARVAM_API_KEY`; uploads longer than 30 seconds are trimmed to the first 30 seconds |

- Sarvam runs in **native-language transcription mode** (English translation mode is not used).
- Uploaded media is normalized via bundled FFmpeg to **mono, 16 kHz, 16-bit PCM WAV** before transcription.
- **Supported file extensions:** `.mp3`, `.wav`, `.m4a`, `.mp4`, `.mpeg`, `.mpga`, `.webm`, `.ogg`, `.flac`, `.aac`, `.aiff`, `.opus`, `.wma`.
- **Default max upload size:** `250 MiB` (`MAX_UPLOAD_BYTES=262144000`).

---

## 6. Prerequisites

- **Node.js** (18+ recommended) and **npm**
- **Python 3.11+** (or Python 3.13) with `py` launcher on Windows
- **Internet connection** for the first English Whisper model download and for Sarvam AI (Telugu/Hindi) API calls
- **Sarvam AI API key** *(only required if transcribing Telugu or Hindi)*

---

## 7. Frontend Setup & Execution

Open a **PowerShell** terminal in the project root folder (where `package.json` is located):

```powershell
# 1. Install frontend dependencies
npm install

# 2. Start the local Vite development server
npm run dev
```

Once started, open these URLs in your browser:
- **Login / Landing Page:** `http://localhost:5173/`
- **Main Workspace:** `http://localhost:5173/workspace`

### Other Frontend Commands
```powershell
npm run lint      # Run Oxlint checks
npm run build     # Create production build in dist/
npm run preview   # Preview the production build locally
```

---

## 8. Backend Setup & Execution

Open a **second PowerShell** terminal and run the following from the project root folder:

```powershell
# 1. Move into the backend directory
cd backend

# 2. Create a Python virtual environment (use py -3.13 or py -3.11 depending on what is installed)
py -3.11 -m venv .venv

# 3. Activate the virtual environment
.\.venv\Scripts\Activate.ps1

# 4. Upgrade pip and install backend dependencies
python -m pip install --upgrade pip
python -m pip install -r requirements.txt

# 5. Create your local environment file from the template
Copy-Item .env.example .env

# 6. Start the FastAPI server with Uvicorn
uvicorn main:app --reload --env-file .env --host 127.0.0.1 --port 8000
```

> **Tip (if PowerShell blocks script activation):** Run the virtual environment's Python executable directly without activating:
> ```powershell
> .\.venv\Scripts\python.exe -m pip install -r requirements.txt
> .\.venv\Scripts\python.exe -m uvicorn main:app --reload --env-file .env --host 127.0.0.1 --port 8000
> ```

Once started, the backend is available at:
- **Health Check:** `http://127.0.0.1:8000/health`
- **Interactive API Docs (Swagger UI):** `http://127.0.0.1:8000/docs`

> On the first **English** upload, Whisper downloads the configured model (default: `small`) to your local model cache. Larger models require more memory and take longer to run.

---

## 9. Environment Variables

Configure environment variables inside `backend/.env` (never commit `.env` or place secret keys in React code).

### Example `backend/.env`
```env
# Whisper model size for local English transcription: tiny, base, small, medium, or large
WHISPER_MODEL=small

# Comma-separated frontend origins allowed by CORS
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Maximum allowed audio/video upload size in bytes (default: 250 MiB)
MAX_UPLOAD_BYTES=262144000

# Required only for Telugu (te) and Hindi (hi) transcription via Sarvam AI
SARVAM_API_KEY=your_sarvam_api_key_here

# Optional: Enable AWS DynamoDB storage (leave commented for local-only mode)
# DYNAMODB_TABLE=your_dynamodb_table_name
# AWS_REGION=us-east-1
```

### Variable Reference
| Variable | Location | Default | Description |
|---|---|---|---|
| `WHISPER_MODEL` | `backend/.env` | `small` | Local OpenAI Whisper model size (`tiny`, `base`, `small`, `medium`, `large`). |
| `CORS_ORIGINS` | `backend/.env` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated origins allowed to call the API. |
| `MAX_UPLOAD_BYTES` | `backend/.env` | `262144000` (250 MiB) | Maximum upload file size in bytes. |
| `SARVAM_API_KEY` | `backend/.env` | *(empty)* | Required only for Telugu (`te`) and Hindi (`hi`) transcription via Sarvam AI. |
| `DYNAMODB_TABLE` | `backend/.env` | *(unset)* | Optional AWS DynamoDB table name. If unset, the API runs in `local-only` mode. |
| `AWS_REGION` | `backend/.env` | `us-east-1` | Optional AWS region used when `DYNAMODB_TABLE` is configured. |
| `VITE_API_BASE_URL` | Frontend `.env` *(optional)* | `http://127.0.0.1:8000` *(when on `localhost`)* | Overrides the default backend URL used by the React app. Can also be changed in **Settings** inside the UI. |

---

## 10. API Endpoints & Basic Usage

Base URL: `http://127.0.0.1:8000`

### `GET /health`
Checks whether the API is running and reports active storage mode.
```json
{ "ok": true, "storage": "local-only" }
```
*(Returns `"storage": "dynamodb"` when `DYNAMODB_TABLE` is configured.)*

### `POST /transcribe`
Accepts `multipart/form-data` with:
- `file` *(required)*: Audio or video file matching a supported extension.
- `language` *(optional, default `"en"`)*: `"en"` (English), `"te"` (Telugu), or `"hi"` (Hindi).

Example request using `curl.exe` from inside `backend/`:
```powershell
curl.exe -F "file=@tests/fixtures/spoken_sample.wav;type=audio/wav" -F "language=en" http://127.0.0.1:8000/transcribe
```

Successful response fields:
- `id`, `title`, `name`, `status` (`"Ready"`), `createdAt` (UTC ISO timestamp)
- `durationSeconds` (transcribed clip length), `sourceDurationSeconds` (original length), `sourceBytes`, `truncated` (`true` if Indic clip exceeded 30s)
- `language` (selected code), `detectedLanguage`
- `text` / `transcript` (transcribed content)
- `segments` (array of `{ text, startMs, endMs }` when returned by Whisper)

Common HTTP error codes:
- `400` — Missing or empty file
- `413` — File exceeds `MAX_UPLOAD_BYTES`
- `415` — Unsupported file extension
- `422` — Unsupported language, unreadable/damaged audio, or transcription failure
- `502` / `503` / `504` — Missing/rejected `SARVAM_API_KEY`, rate limit/credits issue, Whisper load error, FFmpeg failure, timeout, or DynamoDB write error

### `GET /transcripts?q=`
Reads saved transcripts from DynamoDB (optionally filtered by substring query `q`). When `DYNAMODB_TABLE` is not set, returns:
```json
{ "items": [], "storage": "local-only" }
```

---

## 11. Testing & Verification

### Frontend
```powershell
npm run lint    # Verify code style & React rules with Oxlint
npm run build   # Confirm production bundle compiles cleanly
```

### Backend
From inside `backend/` with the virtual environment activated:
```powershell
python -m pytest -q
```
Tests in `backend/tests/test_api.py` mock Whisper/Sarvam for speed and cover health/CORS checks, metadata fields, language forwarding, invalid formats, empty/oversized files, and decoder errors.

To exercise the real Whisper model and FFmpeg decoder, run the sample `curl.exe` command in [Section 10](#post-transcribe) while the backend server is running. Expected transcript for `backend/tests/fixtures/spoken_sample.wav`:
> `Hello from Transcript Studio. This sample checks local speech recognition. Whisper should transcribe these words clearly.`

---

## 12. Current Limitations & Important Notes

- **Preview-only login:** The login page at `/` does not verify credentials or manage user sessions; submitting the form navigates directly to `/workspace`. Real authentication is not yet connected.
- **Local-only browser persistence by default:** Transcript text, edits, folders, tags, favorites, bookmarks, notes, highlights, and settings are stored in browser `localStorage` unless optional AWS DynamoDB is configured on the backend.
- **Session-only source audio playback:** Uploaded audio/video files are held in memory for the current browser session only. Refreshing the page preserves the transcript text and metadata, but you must re-upload the file to play audio or view its waveform again.
- **30-second limit for Telugu & Hindi:** Sarvam AI REST requests trim Telugu and Hindi recordings longer than 30 seconds to the first 30 seconds, and the current Sarvam REST request does not return segment-level timestamps (so SRT/VTT export is available only for timestamped Whisper transcripts).
- **AWS integration requires setup:** Optional DynamoDB persistence requires setting `DYNAMODB_TABLE`, `AWS_REGION`, and valid AWS credentials/IAM permissions in your backend environment. Persistent cloud storage for source audio files (e.g., S3) and full AWS management workflows are not yet implemented.
- **Frontend API URL default:** When running the frontend on `http://localhost:5173`, it defaults to `http://127.0.0.1:8000`. If your backend runs on another host or port, update it via **Settings** or `VITE_API_BASE_URL`.
- **Keep secrets out of source control:** Never commit `backend/.env`, `SARVAM_API_KEY`, AWS access keys, or passwords to GitHub.
