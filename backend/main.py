"""Small local API for Whisper transcription and optional DynamoDB storage."""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import uuid
import wave
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import boto3
import imageio_ffmpeg
import httpx

# Whisper invokes `ffmpeg` by name. imageio-ffmpeg bundles the binary under a
# versioned filename, so expose a standard ffmpeg.exe name in this venv.
_bundled_ffmpeg = Path(imageio_ffmpeg.get_ffmpeg_exe())
_ffmpeg_alias = Path(sys.executable).parent / ("ffmpeg.exe" if os.name == "nt" else "ffmpeg")
if not _ffmpeg_alias.exists() or _ffmpeg_alias.stat().st_size != _bundled_ffmpeg.stat().st_size:
    shutil.copy2(_bundled_ffmpeg, _ffmpeg_alias)
os.environ["PATH"] = str(_ffmpeg_alias.parent) + os.pathsep + os.environ.get("PATH", "")

import whisper
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Saywise transcription API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(","),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(250 * 1024 * 1024)))
SARVAM_MAX_SECONDS = 30
ALLOWED_SUFFIXES = {".mp3", ".wav", ".m4a", ".mp4", ".mpeg", ".mpga", ".webm", ".ogg", ".flac", ".aac", ".aiff", ".opus", ".wma"}
_model: Any = None


def get_model():
    global _model
    if _model is None:
        _model = whisper.load_model(os.getenv("WHISPER_MODEL", "small"))
    return _model


def get_table():
    name = os.getenv("DYNAMODB_TABLE")
    if not name:
        return None
    return boto3.resource("dynamodb", region_name=os.getenv("AWS_REGION", "us-east-1")).Table(name)


def resolve_language(language: str) -> str | None:
    requested = (language or "auto").strip().casefold()
    supported = {"te": "te", "telugu": "te", "hi": "hi", "hindi": "hi", "en": "en", "english": "en"}
    if requested in supported:
        return supported[requested]
    raise HTTPException(422, "Unsupported transcription language. Choose Telugu, Hindi, or English.")


def normalize_audio(source: Path, destination: Path, max_duration: int | None = None) -> float:
    """Decode supported media and normalize the audio stream for local ASR."""
    try:
        completed = subprocess.run(
            [
                str(_ffmpeg_alias), "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                "-i", str(source), "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "16000",
                *(["-t", str(max_duration)] if max_duration else []),
                "-c:a", "pcm_s16le", str(destination),
            ],
            capture_output=True,
            text=True,
            timeout=600,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(422, "Audio decoding took too long. Try a shorter or simpler audio file.") from exc
    except OSError as exc:
        raise HTTPException(503, "The bundled FFmpeg decoder could not start.") from exc

    if completed.returncode != 0 or not destination.exists():
        raise HTTPException(422, "This file does not contain readable audio or is damaged.")
    try:
        with wave.open(str(destination), "rb") as wav:
            channels = wav.getnchannels()
            sample_rate = wav.getframerate()
            frames = wav.getnframes()
    except (wave.Error, OSError) as exc:
        raise HTTPException(422, "The audio could not be normalized for transcription.") from exc
    if channels != 1 or sample_rate != 16000 or frames <= 0:
        raise HTTPException(422, "The audio decoder returned an invalid sample rate, channel count, or empty stream.")
    return frames / sample_rate


def transcribe_with_sarvam(audio_path: Path, language_code: str) -> dict[str, str]:
    language_name = {"te": "Telugu", "hi": "Hindi"}[language_code]
    sarvam_language = {"te": "te-IN", "hi": "hi-IN"}[language_code]
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(503, f"{language_name} transcription needs SARVAM_API_KEY in backend/.env.")
    try:
        with audio_path.open("rb") as audio_file:
            response = httpx.post(
                "https://api.sarvam.ai/speech-to-text",
                headers={"api-subscription-key": api_key},
                data={"model": "saaras:v4", "language_code": sarvam_language, "mode": "transcribe"},
                files={"file": (audio_path.name, audio_file, "audio/wav")},
                timeout=120.0,
            )
    except httpx.TimeoutException as exc:
        raise HTTPException(504, f"Sarvam took too long to transcribe this {language_name} clip. Try again later.") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(502, f"Could not connect to Sarvam {language_name} transcription. Check internet access and try again.") from exc

    if response.status_code == 403:
        raise HTTPException(503, "Sarvam rejected the API key. Check SARVAM_API_KEY in backend/.env.")
    if response.status_code == 402:
        raise HTTPException(503, "Sarvam account has no transcription credits available.")
    if response.status_code == 429:
        raise HTTPException(503, "Sarvam rate limit reached. Wait briefly and try again.")
    if not response.is_success:
        raise HTTPException(502, f"Sarvam {language_name} transcription failed (HTTP {response.status_code}).")
    try:
        data = response.json()
        text = str(data.get("transcript", "")).strip()
        detected = str(data.get("language_code") or "te-IN")
    except (ValueError, AttributeError) as exc:
        raise HTTPException(502, "Sarvam returned an unreadable transcription response.") from exc
    if not text:
        raise HTTPException(422, f"Sarvam did not detect {language_name} speech in the first 30 seconds of this recording.")
    return {"text": text, "language": detected}


@app.get("/health")
def health():
    return {"ok": True, "storage": "dynamodb" if os.getenv("DYNAMODB_TABLE") else "local-only"}


@app.post("/transcribe")
def transcribe(file: UploadFile = File(...), language: str = Form("en")):
    if not file.filename:
        raise HTTPException(400, "Choose an audio file to upload.")
    suffix = Path(file.filename or "audio.wav").suffix.lower()
    if suffix not in ALLOWED_SUFFIXES:
        raise HTTPException(415, "Unsupported audio format. Use mp3, wav, m4a, mp4, webm, ogg, flac, aac, aiff, opus, or wma.")
    language_code = resolve_language(language)
    payload = file.file.read(MAX_UPLOAD_BYTES + 1)
    if not payload:
        raise HTTPException(400, "The uploaded file is empty.")
    if len(payload) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"Audio files must be {MAX_UPLOAD_BYTES // (1024 * 1024)} MB or smaller.")

    with tempfile.TemporaryDirectory(prefix="saywise-audio-") as temp_dir:
        source_path = Path(temp_dir) / f"source{suffix}"
        wav_path = Path(temp_dir) / "normalized.wav"
        try:
            source_path.write_bytes(payload)
        except OSError as exc:
            raise HTTPException(500, "Could not prepare the uploaded audio for transcription.") from exc
        duration_seconds = normalize_audio(source_path, wav_path)
        source_duration_seconds = duration_seconds
        if language_code in {"te", "hi"}:
            if duration_seconds > SARVAM_MAX_SECONDS:
                # Re-normalize only the first 30 seconds; the full upload remains local.
                source_duration_seconds = normalize_audio(source_path, wav_path, SARVAM_MAX_SECONDS)
            result = transcribe_with_sarvam(wav_path, language_code)
        else:
            try:
                model = get_model()
            except Exception as exc:
                raise HTTPException(503, "Whisper could not load its model. Check the model setting and local model cache, then try again.") from exc
            try:
                result = model.transcribe(str(wav_path), language=language_code, task="transcribe")
            except Exception as exc:
                raise HTTPException(422, "Whisper speech recognition failed on this audio. Check the recording quality or model setting.") from exc

    now = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    title = Path(file.filename or "Audio recording").stem
    transcript_text = result.get("text", "").strip()
    # Whisper already returns timestamped segments. Keep Sarvam's request and
    # response path unchanged; only include timing data when the model provides it.
    segments = [
        {"text": str(segment.get("text", "")).strip(), "startMs": int(round(float(segment.get("start", 0)) * 1000)), "endMs": int(round(float(segment.get("end", 0)) * 1000))}
        for segment in (result.get("segments") or [])
        if str(segment.get("text", "")).strip()
    ]
    record = {
        "id": str(uuid.uuid4()),
        "title": title,
        "name": title,
        "durationSeconds": int(round(source_duration_seconds)),
        "sourceDurationSeconds": int(round(duration_seconds)),
        "sourceBytes": len(payload),
        "truncated": language_code in {"te", "hi"} and duration_seconds > SARVAM_MAX_SECONDS,
        "createdAt": now,
        "status": "Ready",
        "language": language_code or "auto",
        "detectedLanguage": result.get("language", "unknown"),
        "text": transcript_text,
        "transcript": transcript_text,
        "segments": segments,
    }
    table = get_table()
    if table:
        try:
            table.put_item(Item=record)
        except Exception as exc:
            raise HTTPException(503, "Transcription completed but DynamoDB could not save it. Check AWS credentials and table permissions.") from exc
    return record


@app.get("/transcripts")
def list_transcripts(q: str = ""):
    table = get_table()
    if not table:
        return {"items": [], "storage": "local-only"}
    try:
        response = table.scan()
        items = response.get("Items", [])
        while response.get("LastEvaluatedKey"):
            response = table.scan(ExclusiveStartKey=response["LastEvaluatedKey"])
            items.extend(response.get("Items", []))
    except Exception as exc:
        raise HTTPException(503, "Could not read DynamoDB. Check AWS credentials and table permissions.") from exc
    if q.strip():
        term = q.casefold()
        items = [item for item in items if term in item.get("name", "").casefold() or term in item.get("text", "").casefold()]
    items.sort(key=lambda item: item.get("createdAt", ""), reverse=True)
    return {"items": items, "storage": "dynamodb"}
