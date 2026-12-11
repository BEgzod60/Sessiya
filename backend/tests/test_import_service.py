import pytest

from app.core.config import settings
from app.services import import_service


class _FakeTypes:
    @staticmethod
    def GenerateContentConfig(**kwargs):
        return kwargs


class _FakeModels:
    def __init__(self, failures, response_text="[]"):
        self.failures = list(failures)
        self.response_text = response_text
        self.calls = []

    def generate_content(self, *, model, contents, config):
        self.calls.append(model)
        if self.failures:
            exc = self.failures.pop(0)
            if exc is not None:
                raise exc
        return type("Response", (), {"text": self.response_text})()


class _FakeClient:
    def __init__(self, models):
        self.models = models


@pytest.fixture(autouse=True)
def _no_sleep_and_clean_settings(monkeypatch):
    monkeypatch.setattr(import_service.time, "sleep", lambda _seconds: None)
    monkeypatch.setattr(settings, "GEMINI_MODEL", "primary-model", raising=False)
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", "", raising=False)
    monkeypatch.setattr(settings, "GEMINI_MAX_RETRIES", 3, raising=False)


def test_transient_error_detection():
    assert import_service._is_transient_gemini_error(
        RuntimeError("503 UNAVAILABLE: high demand")
    )
    assert import_service._is_transient_gemini_error(RuntimeError("429 RESOURCE_EXHAUSTED"))
    assert not import_service._is_transient_gemini_error(RuntimeError("404 model not found"))


def test_retries_transient_errors_then_succeeds():
    models = _FakeModels([RuntimeError("503 UNAVAILABLE"), RuntimeError("503 UNAVAILABLE")])
    response = import_service._generate_content_with_retry(
        _FakeClient(models), _FakeTypes, "prompt"
    )

    assert response.text == "[]"
    assert models.calls == ["primary-model", "primary-model", "primary-model"]


def test_retries_are_bounded():
    models = _FakeModels([RuntimeError("503 UNAVAILABLE")] * 10)

    with pytest.raises(RuntimeError, match="503"):
        import_service._generate_content_with_retry(
            _FakeClient(models), _FakeTypes, "prompt"
        )

    assert len(models.calls) == settings.GEMINI_MAX_RETRIES


def test_non_transient_error_uses_fallback_model(monkeypatch):
    monkeypatch.setattr(
        settings, "GEMINI_FALLBACK_MODELS", "fallback-model", raising=False
    )
    models = _FakeModels([RuntimeError("404 model not found"), None])

    response = import_service._generate_content_with_retry(
        _FakeClient(models), _FakeTypes, "prompt"
    )

    assert response.text == "[]"
    assert models.calls == ["primary-model", "fallback-model"]


SAMPLE_WITH_KEY = """1. O'zbekiston poytaxti qaysi shahar?
A) Samarqand
B) Toshkent
C) Buxoro
2. 2 + 2 nechchi?
A) 3
B) 4
C) 5
Javoblar kaliti:
1-B 2-B
"""


def test_answer_key_overrides_guess():
    questions = import_service._fallback_parse_questions(SAMPLE_WITH_KEY)
    assert questions[0].options[0].is_correct

    applied = import_service._apply_answer_key(questions, SAMPLE_WITH_KEY)

    assert applied == 2
    assert [o.is_correct for o in questions[0].options] == [False, True, False]
    assert [o.is_correct for o in questions[1].options] == [False, True, False]
    assert questions[0].validation_warning is None


def test_inline_answer_key_and_no_false_positives():
    text = (
        "1. Savol matni?\nA) Bir\nB) Ikki\nC) Uch\n"
        "Javoblar: 1-C\n"
    )
    assert import_service._extract_answer_key(text) == {1: "C"}

    questions = import_service._fallback_parse_questions(text)
    import_service._apply_answer_key(questions, text)
    assert questions[0].options[2].is_correct


def test_answer_line_marks_correct_option():
    text = "1. Savol?\nA) Bir\nB) Ikki\nC) Uch\nJavob: Ikki\n"
    questions = import_service._fallback_parse_questions(text)

    assert [o.is_correct for o in questions[0].options] == [False, True, False]
    assert questions[0].validation_warning is None


def test_marked_option_marker_is_removed_from_text():
    text = "1. Savol?\nA) Bir\n✓ B) Ikki\nC) Uch\n"
    questions = import_service._fallback_parse_questions(text)

    assert questions[0].options[1].text == "Ikki"
    assert questions[0].options[1].is_correct


def test_docx_bold_option_is_marked_as_correct():
    from docx import Document

    doc = Document()
    plain = doc.add_paragraph("A) noto'g'ri variant")
    correct = doc.add_paragraph()
    correct.add_run("B) to'g'ri variant").bold = True

    assert import_service._docx_paragraph_text(plain) == "A) noto'g'ri variant"
    assert import_service._docx_paragraph_text(correct) == "*B) to'g'ri variant"


def test_daily_quota_is_not_retried():
    models = _FakeModels(
        [
            RuntimeError(
                "429 RESOURCE_EXHAUSTED quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier"
            )
        ]
    )

    with pytest.raises(RuntimeError, match="PerDay"):
        import_service._generate_content_with_retry(
            _FakeClient(models), _FakeTypes, "prompt", "system"
        )

    assert models.calls == ["primary-model"]


def test_rate_limit_uses_server_retry_delay(monkeypatch):
    sleeps = []
    monkeypatch.setattr(import_service.time, "sleep", lambda seconds: sleeps.append(seconds))
    models = _FakeModels(
        [
            RuntimeError(
                '429 RESOURCE_EXHAUSTED retryDelay: "7s" requests per minute'
            ),
            None,
        ]
    )

    response = import_service._generate_content_with_retry(
        _FakeClient(models), _FakeTypes, "prompt", "system"
    )

    assert response.text == "[]"
    assert models.calls == ["primary-model", "primary-model"]
    assert sleeps and 7 <= sleeps[0] <= 7.5


def test_output_limit_falls_back_to_simple_parser(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key", raising=False)
    monkeypatch.setattr(settings, "GEMINI_CHUNK_INTERVAL_SECONDS", 0, raising=False)
    monkeypatch.setattr(settings, "GEMINI_CHUNK_MAX_CHARS", 8000, raising=False)

    class _TruncatedResponse:
        text = "[]"
        candidates = [
            type("Candidate", (), {"finish_reason": "FinishReason.MAX_TOKENS"})()
        ]

    monkeypatch.setattr(
        import_service, "_generate_content_with_retry", lambda *args, **kwargs: _TruncatedResponse()
    )

    questions, used_gemini, warning = import_service.parse_with_gemini_or_fallback(
        SAMPLE_WITH_KEY, []
    )

    assert len(questions) == 2
    assert used_gemini is False
    assert warning and "token limit" in warning


def test_chunks_respect_configured_max_chars():
    text = "\n".join(
        f"{i}. Savol {i}?\nA) bir\nB) ikki\nC) uch\nD) to'rt"
        for i in range(1, 201)
    )

    chunks = import_service._chunk_text_for_ai(text, max_chars=500)

    assert len(chunks) > 1
    assert max(len(chunk) for chunk in chunks) <= 700
    combined = "\n".join(chunk.strip() for chunk in chunks)
    assert "Savol 1?" in combined
    assert "Savol 200?" in combined


def test_generic_429_quota_is_classified_and_bounded():
    exc = RuntimeError(
        "429 RESOURCE_EXHAUSTED You exceeded your current quota, check your plan and billing details"
    )

    assert import_service._classify_gemini_error(exc) == "quota_exhausted"

    models = _FakeModels([exc] * 10)
    with pytest.raises(RuntimeError, match="429"):
        import_service._generate_content_with_retry(
            _FakeClient(models), _FakeTypes, "prompt", "system"
        )

    assert len(models.calls) == settings.GEMINI_MAX_RETRIES


def test_daily_quota_stops_remaining_chunks(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key", raising=False)
    monkeypatch.setattr(settings, "GEMINI_CHUNK_INTERVAL_SECONDS", 0, raising=False)
    monkeypatch.setattr(
        import_service, "_chunk_text_for_ai", lambda *args, **kwargs: ["chunk-1", "chunk-2"]
    )
    monkeypatch.setattr(
        import_service, "_fallback_parse_questions", lambda *args, **kwargs: []
    )
    calls = []

    def _raise_daily(*args, **kwargs):
        calls.append(args)
        raise RuntimeError(
            "429 RESOURCE_EXHAUSTED quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier"
        )

    monkeypatch.setattr(import_service, "_generate_content_with_retry", _raise_daily)

    questions, used_gemini, warning = import_service.parse_with_gemini_or_fallback(
        "matn", []
    )

    assert questions == []
    assert used_gemini is False
    assert len(calls) == 1
    assert warning and "kunlik" in warning


def test_large_txt_upload_has_no_10mb_limit():
    import asyncio
    import io

    from starlette.datastructures import Headers, UploadFile

    payload = ("1. Savol?\nA) a\nB) b\n" * 600_000).encode("utf-8")
    assert len(payload) > 10 * 1024 * 1024
    upload = UploadFile(
        filename="large.txt", file=io.BytesIO(payload), headers=Headers({})
    )

    text = asyncio.run(import_service.extract_text_from_upload(upload))

    assert text.startswith("1. Savol?")
