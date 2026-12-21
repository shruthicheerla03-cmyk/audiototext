# Local speech to text API

English uses OpenAI Whisper locally. Telugu uses Sarvam Saaras v4 in transcription mode and sends only the first 30 seconds of normalized audio to Sarvam. A `SARVAM_API_KEY` is required for Telugu and must stay in `backend/.env`; Whisper does not need a key. FFmpeg is supplied by `imageio-ffmpeg`, so a separate system install is not required.

## Windows setup (PowerShell)

From the project root (`transcript-studio`):

```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

If PowerShell blocks activation, use the virtual environment executable directly in the commands below:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --env-file .env --host 127.0.0.1 --port 8000
```

With the environment activated, start the API using:

```powershell
uvicorn main:app --reload --env-file .env --host 127.0.0.1 --port 8000
```

The first English transcription downloads the selected Whisper model (default `small`) to the local model cache. Model size can be changed in `.env` to `tiny`, `base`, `small`, `medium`, or `large`; larger models need more memory and take longer. Telugu uses the Sarvam hosted API and does not load Whisper.

## API

- `GET http://127.0.0.1:8000/health` reports API availability.
- `POST http://127.0.0.1:8000/transcribe` accepts multipart form field `file` plus `language` (`te` or `en`). Audio is validated and converted to mono 16 kHz PCM WAV. Telugu calls Sarvam Saaras v4 with `mode="transcribe"` and `language_code="te-IN"`; clips longer than 30 seconds are trimmed to their first 30 seconds. English uses Whisper with `task="transcribe"`. The response includes `title`, transcribed `durationSeconds`, original `sourceDurationSeconds`, `truncated`, UTC `createdAt`, selected `language`, `detectedLanguage`, and actual `text`/`transcript`.
- Open `http://127.0.0.1:8000/docs` for the interactive API page.

Supported extensions: MP3, WAV, M4A, MP4, MPEG/MPGA, WebM, OGG, FLAC, AAC, AIFF, OPUS, and WMA. Uploads default to a 250 MiB maximum (`MAX_UPLOAD_BYTES`). Invalid extensions return 415, empty files 400, oversized files 413, and unreadable audio 422.

The React upload language selector supports Telugu (`te`) and English (`en`). English uses Whisper; Telugu uses Sarvam. Set `SARVAM_API_KEY` in `backend/.env` for Telugu uploads. If it is missing or rejected, the API returns a clear error. Sarvam processes Telugu in native-language transcription mode, not English translation.

## Run backend tests

```powershell
python -m pytest -q
```

Tests cover health/CORS, metadata, selected-language forwarding, invalid formats, empty and oversized files, and decoder failure handling. They mock Whisper for speed; the sample command below exercises the actual model and decoder.

The repository includes `tests/fixtures/spoken_sample.wav`, a short generated speech sample. With the API running, exercise the real model and decoder with:

```powershell
curl.exe -F "file=@tests/fixtures/spoken_sample.wav;type=audio/wav" http://127.0.0.1:8000/transcribe
```

Expected transcript text: `Hello from Transcript Studio. This sample checks local speech recognition. Whisper should transcribe these words clearly.`
