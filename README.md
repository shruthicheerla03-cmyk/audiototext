# Saywise — audio transcript workspace

A React and Vite frontend with a Python FastAPI backend. The frontend has an overview dashboard, transcript library and reader, keyword search, and audio upload. English and Hindi use local OpenAI Whisper. Telugu uses Sarvam Saaras v4 transcription for the first 30 seconds only; that clip is sent to Sarvam's hosted API.

## Run in VS Code

Open this `transcript-studio` folder in VS Code. In a Git Bash terminal, start the frontend from the project root:

```powershell
npm run dev
```

The login design is the landing page at `http://localhost:5173/`. Submitting the form opens the existing transcript dashboard at `http://localhost:5173/workspace`. This is preview access only: credentials are not verified because account authentication is not connected yet.

In a second terminal, set up and run the API using the exact PowerShell commands in [backend/README.md](backend/README.md). Its Python virtual environment includes FFmpeg. The initial Whisper model download happens on the first upload.

The frontend defaults to `http://localhost:8000`. Change the API URL under **Settings** if needed. The upload control accepts common audio/video formats supported by the backend. Search filters transcript titles and content returned by the API. Transcripts are kept locally in the UI for the current session; persistent AWS storage is intentionally not part of this phase.

The language selector offers Telugu and English. For Telugu, set `SARVAM_API_KEY` in `backend/.env` (never in React or source control). Telugu uploads longer than 30 seconds are trimmed to their first 30 seconds for Sarvam's REST limit. English remains on local Whisper and has no 30-second limit. Sarvam's transcription mode returns the spoken language; its translation mode is not used. Telugu audio is sent to Sarvam for processing.

## Current scope

- Frontend, local Whisper for English, and Sarvam Telugu routing are implemented.
- Upload/transcription failures appear in the transcript reader and as a notification.
- Backend API tests are in `backend/tests` and run with `python -m pytest -q` inside the backend environment.
- AWS integration, persistent storage, and AWS permission checks are intentionally deferred.
