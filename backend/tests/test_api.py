from fastapi.testclient import TestClient

import main


client = TestClient(main.app)


class FakeModel:
    def transcribe(self, path, language=None, task=None):
        assert path.endswith(".wav")
        assert task == "transcribe"
        with open(path, "rb") as audio:
            assert audio.read() == b"sample audio bytes"
        return {
            "text": "A clear sample transcript.",
            "language": language or "en",
            "segments": [{"text": "A clear sample transcript.", "start": 0.5, "end": 2.25}],
        }


def fake_normalizer(monkeypatch, duration=33.065):
    calls = []
    def normalize(_source, destination, max_duration=None):
        calls.append(max_duration)
        destination.write_bytes(b"sample audio bytes")
        return min(duration, max_duration) if max_duration else duration

    monkeypatch.setattr(main, "normalize_audio", normalize)
    return calls


def test_health_reports_local_mode(monkeypatch):
    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    assert client.get("/health").json() == {"ok": True, "storage": "local-only"}


def test_cors_allows_vite_loopback_origin():
    response = client.options(
        "/transcribe",
        headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:5173"


def test_transcribe_returns_transcript(monkeypatch):
    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    fake_normalizer(monkeypatch)
    monkeypatch.setattr(main, "get_model", lambda: FakeModel())
    response = client.post(
        "/transcribe",
        files={"file": ("sample.wav", b"sample audio bytes", "audio/wav")},
        data={"language": "en"},
    )
    assert response.status_code == 200
    assert response.json()["text"] == "A clear sample transcript."
    assert response.json()["language"] == "en"
    assert response.json()["detectedLanguage"] == "en"
    assert response.json()["title"] == "sample"
    assert response.json()["durationSeconds"] == 33
    assert response.json()["sourceBytes"] == len(b"sample audio bytes")
    assert response.json()["createdAt"].endswith("Z")
    assert response.json()["transcript"] == "A clear sample transcript."
    assert response.json()["segments"] == [
        {"text": "A clear sample transcript.", "startMs": 500, "endMs": 2250}
    ]
    assert response.json()["status"] == "Ready"


def test_transcribe_passes_selected_multilingual_language(monkeypatch):
    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    fake_normalizer(monkeypatch)
    monkeypatch.setattr(main, "get_model", lambda: FakeModel())
    response = client.post(
        "/transcribe",
        files={"file": ("sample.wav", b"sample audio bytes", "audio/wav")},
        data={"language": "English"},
    )
    assert response.status_code == 200
    assert response.json()["language"] == "en"


def test_telugu_uses_sarvam_and_caps_audio_at_30_seconds(monkeypatch):
    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    calls = fake_normalizer(monkeypatch, duration=33.065)
    monkeypatch.setattr(main, "get_model", lambda: (_ for _ in ()).throw(AssertionError("Whisper must not run for Telugu")))

    class Response:
        status_code = 200
        is_success = True
        def json(self):
            return {"transcript": "ఇది తెలుగు పరీక్ష.", "language_code": "te-IN"}

    def fake_post(url, **kwargs):
        assert url == "https://api.sarvam.ai/speech-to-text"
        assert kwargs["headers"]["api-subscription-key"] == "test-key"
        assert kwargs["data"] == {"model": "saaras:v4", "language_code": "te-IN", "mode": "transcribe"}
        return Response()

    monkeypatch.setattr(main.httpx, "post", fake_post)
    response = client.post(
        "/transcribe",
        files={"file": ("telugu.mpeg", b"sample audio bytes", "audio/mpeg")},
        data={"language": "te"},
    )
    assert response.status_code == 200
    assert calls == [None, 30]
    assert response.json()["text"] == "ఇది తెలుగు పరీక్ష."
    assert response.json()["durationSeconds"] == 30
    assert response.json()["sourceDurationSeconds"] == 33
    assert response.json()["truncated"] is True
    assert response.json()["detectedLanguage"] == "te-IN"


def test_telugu_requires_sarvam_key(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    fake_normalizer(monkeypatch, duration=12)
    response = client.post(
        "/transcribe",
        files={"file": ("telugu.wav", b"sample audio bytes", "audio/wav")},
        data={"language": "te"},
    )
    assert response.status_code == 503
    assert "SARVAM_API_KEY" in response.json()["detail"]


def test_rejects_upload_over_size_limit(monkeypatch):
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", 4)
    response = client.post(
        "/transcribe", files={"file": ("sample.wav", b"12345", "audio/wav")}
    )
    assert response.status_code == 413


def test_rejects_unknown_language_before_transcribing():
    response = client.post(
        "/transcribe",
        files={"file": ("sample.wav", b"sample audio bytes", "audio/wav")},
        data={"language": "not-a-language"},
    )
    assert response.status_code == 422


def test_hindi_uses_sarvam_and_caps_audio_at_30_seconds(monkeypatch):
    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    calls = fake_normalizer(monkeypatch, duration=33.065)
    monkeypatch.setattr(main, "get_model", lambda: (_ for _ in ()).throw(AssertionError("Whisper must not run for Hindi")))

    class Response:
        status_code = 200
        is_success = True
        def json(self):
            return {"transcript": "यह हिंदी परीक्षण है।", "language_code": "hi-IN"}

    def fake_post(url, **kwargs):
        assert url == "https://api.sarvam.ai/speech-to-text"
        assert kwargs["data"] == {"model": "saaras:v4", "language_code": "hi-IN", "mode": "transcribe"}
        return Response()

    monkeypatch.setattr(main.httpx, "post", fake_post)
    response = client.post(
        "/transcribe",
        files={"file": ("sample.wav", b"sample audio bytes", "audio/wav")},
        data={"language": "hi"},
    )
    assert response.status_code == 200
    assert calls == [None, 30]
    assert response.json()["language"] == "hi"
    assert response.json()["detectedLanguage"] == "hi-IN"
    assert response.json()["durationSeconds"] == 30
    assert response.json()["truncated"] is True


def test_rejects_unsupported_extension():
    response = client.post(
        "/transcribe", files={"file": ("document.pdf", b"not audio", "application/pdf")}
    )
    assert response.status_code == 415


def test_rejects_empty_upload():
    response = client.post("/transcribe", files={"file": ("empty.wav", b"", "audio/wav")})
    assert response.status_code == 400


def test_reports_corrupt_audio_without_leaking_exception(monkeypatch):
    class BrokenModel:
        def transcribe(self, path, language=None, task=None):
            raise RuntimeError("decoder internals and C:\\private\\file.wav")

    fake_normalizer(monkeypatch)
    monkeypatch.setattr(main, "get_model", lambda: BrokenModel())
    response = client.post(
        "/transcribe", files={"file": ("broken.wav", b"bad audio", "audio/wav")}
    )
    assert response.status_code == 422
    assert "private" not in response.text
