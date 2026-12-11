import io
import json
import logging
import math
import random
import re
import time
from typing import List, Optional, Tuple

from docx import Document
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader

from app.core.config import settings
from app.schemas.schemas import ImportedOption, ImportedQuestion

logger = logging.getLogger(__name__)

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}

DEFAULT_QUESTIONS_PER_SESSION = 30

GEMINI_TRANSIENT_MARKERS = (
    "503",
    "unavailable",
    "high demand",
    "429",
    "resource_exhausted",
    "rate limit",
    "500",
    "502",
    "504",
    "deadline_exceeded",
    "timeout",
    "overloaded",
)

OPTION_MARKERS = "*✓✔✅"
LATIN_OPTION_LETTERS = "ABCDEF"
CYRILLIC_OPTION_LETTERS = "АБВГДЕ"

_ANSWER_KEY_LABELS = (
    r"(?:javoblar(?:\s+kaliti)?|to['‘’]?g['‘’]?ri\s+javoblar|"
    r"answers|answer\s*key|ответы|ключ)"
)
ANSWER_KEY_HEADER = re.compile(
    rf"^\s*{_ANSWER_KEY_LABELS}\s*[:\-]?\s*$",
    re.IGNORECASE,
)
ANSWER_KEY_HEADER_PREFIX = re.compile(
    rf"^\s*{_ANSWER_KEY_LABELS}\s*[:\-]\s*(.*)$",
    re.IGNORECASE,
)
ANSWER_KEY_LINE = re.compile(
    r"^\s*(?:\d{1,4}\s*[\.\)\-:]\s*[A-Fa-fА-Га-г]\s*[,;]?\s*)+$"
)
ANSWER_KEY_TOKEN = re.compile(
    r"(\d{1,4})\s*[\.\)\-:]\s*([A-Fa-fА-Га-г])"
)


def _option_index_for_answer(answer: str, options: List[ImportedOption]) -> Optional[int]:
    ans = (answer or "").strip()
    if not ans:
        return None

    normalized = normalize_question_text(ans)
    for i, option in enumerate(options):
        if normalized and normalize_question_text(option.text) == normalized:
            return i

    if len(ans) == 1:
        letter = ans.upper()
        if letter in LATIN_OPTION_LETTERS:
            return LATIN_OPTION_LETTERS.index(letter)
        if letter in CYRILLIC_OPTION_LETTERS:
            return CYRILLIC_OPTION_LETTERS.index(letter)
        if "A" <= letter <= "Z":
            return ord(letter) - ord("A")
        if "А" <= letter <= "Я":
            return ord(letter) - ord("А")
    return None


def _set_correct_option(options: List[ImportedOption], answer: str) -> bool:
    index = _option_index_for_answer(answer, options)
    if index is None or index >= len(options):
        return False
    for i, option in enumerate(options):
        option.is_correct = i == index
    return True


def _extract_answer_key(raw_text: str) -> dict:
    """Find ``1-B, 2-C ...`` style answer keys in the source text."""
    keys: dict = {}
    for line in (raw_text or "").splitlines():
        line = line.strip()
        if not line:
            continue
        prefix = ANSWER_KEY_HEADER_PREFIX.match(line)
        if prefix:
            line = prefix.group(1).strip()
            if not line:
                continue
        if not ANSWER_KEY_LINE.match(line):
            continue
        for number, letter in ANSWER_KEY_TOKEN.findall(line):
            index = int(number)
            if 1 <= index <= 1000 and index not in keys:
                keys[index] = letter.upper()
    return keys


def _apply_answer_key(questions: List[ImportedQuestion], raw_text: str) -> int:
    keys = _extract_answer_key(raw_text)
    if not keys:
        return 0

    applied = 0
    for index, question in enumerate(questions, start=1):
        answer = keys.get(index)
        if answer and _set_correct_option(question.options, answer):
            question.validation_warning = None
            applied += 1
    return applied


class GeminiOutputLimitError(RuntimeError):
    """Raised when the model stops because it hit the output token limit."""


GEMINI_SYSTEM_INSTRUCTION = """
Sen o'qituvchi tomonidan yuklangan test matnidan savollarni ajratib oluvchi yordamchisan.
Faqat JSON massiv qaytaring, boshqa matn yozmang.

Qat'iy talablar:
1. Savollar tartibini va savol raqamlarini o'zgartirmang: matnda qanday ketma-ketlikda bo'lsa, shu tartibda qaytaring.
2. Savol matni va javob variantlarini o'zgartirmang, yangi savol yoki variant o'ylab topmang. Faqat ortiqcha bo'sh joy va satr uzilishlarini tozalash mumkin.
3. Har bir savolning barcha javob variantlarini o'sha savol bilan birga saqlang.
4. Agar matnda to'g'ri javob ko'rsatilgan bo'lsa (masalan "Javob: B", "To'g'ri javob: ...", variant yonida ✓ yoki * belgisi, variant boshi/oxiridagi * belgisi yoki matn oxiridagi "Javoblar kaliti: 1-B 2-C ..."), AYNAN o'sha javobni is_correct: true qiling. Matndagi ko'rsatilgan javobni hech qachon o'zgartirmang.
5. Agar matnda to'g'ri javob ko'rsatilmagan bo'lsa, savolni o'zingiz yechib, faqat bitta eng to'g'ri variantni belgilang.
6. "explanation" maydonida to'g'ri javob nima uchun to'g'ri ekanini qisqa va aniq izohlang (matnda izoh bo'lsa saqlang).
7. Faqat bitta to'g'ri javob bo'lsin.
8. Savol noaniq yoki javobni ishonch bilan aniqlab bo'lmasa, eng ehtimoliy javobni belgilang va "validation" maydoniga qisqa ogohlantirish yozing; aks holda "validation": null.
9. Berilgan bo'lakdagi barcha savollarni qaytaring, hech birini tashlab ketmang va boshqa bo'laklardagi savollarni takrorlamang.
10. Bo'lak savol o'rtasidan boshlansa, faqat to'liq savollarni qaytaring.

JSON formati:
[
  {
    "text": "Savol matni",
    "explanation": "Qisqa izoh yoki null",
    "options": [
      {"text": "Variant A", "is_correct": false},
      {"text": "Variant B", "is_correct": true}
    ],
    "validation": null
  }
]
"""


def _is_transient_gemini_error(exc: Exception) -> bool:
    message = f"{type(exc).__name__}: {exc}".lower()
    return any(marker in message for marker in GEMINI_TRANSIENT_MARKERS)


def _is_missing_model_error(exc: Exception) -> bool:
    message = f"{type(exc).__name__}: {exc}".lower()
    return any(
        marker in message
        for marker in ("404", "not_found", "no longer available", "is not found")
    )


def _gemini_error_payload(exc: Exception) -> str:
    details = getattr(exc, "details", "")
    try:
        details_text = json.dumps(details, ensure_ascii=False)
    except Exception:
        details_text = str(details)
    return f"{type(exc).__name__}: {exc} {details_text}".lower()


def _classify_gemini_error(exc: Exception) -> str:
    """Return a stable error kind used for retries and Uzbek messages."""
    if isinstance(exc, GeminiOutputLimitError):
        return "output_limit"

    payload = _gemini_error_payload(exc)

    if _is_missing_model_error(exc):
        return "model_missing"
    if any(
        marker in payload
        for marker in (
            "perday",
            "per_day",
            "per day",
            "requests per day",
            "daily limit",
            "daily quota",
            "rpd",
        )
    ):
        return "daily_quota"
    if any(
        marker in payload
        for marker in (
            "perminute",
            "per_minute",
            "per minute",
            "requests per minute",
            "tokens per minute",
            "rpm",
            "tpm",
            "rate limit",
        )
    ):
        return "rate_limit"
    if any(
        marker in payload
        for marker in (
            "input token",
            "token count",
            "too many tokens",
            "exceeds the maximum",
            "context window",
            "request payload size",
            "request too large",
        )
    ):
        return "input_too_large"
    if "429" in payload and ("quota" in payload or "resource_exhausted" in payload):
        return "quota_exhausted"
    if _is_transient_gemini_error(exc):
        return "transient"
    return "other"


def _gemini_error_hint(exc: Exception, kind: Optional[str] = None) -> Optional[str]:
    kind = kind or _classify_gemini_error(exc)
    if kind == "model_missing":
        return (
            "AI modeli mavjud emas yoki eskirgan — GEMINI_MODEL "
            "(masalan gemini-3.5-flash-lite) yoki GEMINI_FALLBACK_MODELS "
            "sozlamasini yangilang."
        )
    if kind == "daily_quota":
        return (
            "Gemini kunlik so'rov limiti tugadi — bugun AI import ishlamaydi. "
            "Savollar oddiy tahlil qilindi; ertaga yoki boshqa API kalit bilan qayta urinib ko'ring."
        )
    if kind == "rate_limit":
        return (
            "Gemini daqiqalik so'rov limiti (RPM/TPM) oshdi — bir necha daqiqadan "
            "so'ng qayta urinib ko'ring."
        )
    if kind == "quota_exhausted":
        return (
            "Gemini so'rov kvotasi tugadi (429) — limit tiklangach yoki boshqa API "
            "kalit bilan qayta urinib ko'ring."
        )
    if kind == "input_too_large":
        return (
            "Matn bo'lagi Gemini uchun juda katta — import bo'laklarini kichraytirish kerak."
        )
    if kind == "output_limit":
        return (
            "AI javobi ruxsat etilgan token limitiga yetdi — bu bo'lak oddiy tahlil qilindi."
        )
    if kind == "transient":
        return "Model vaqtincha band (503) — bir necha daqiqadan so'ng qayta urinib ko'ring."
    return None


def _extract_retry_delay_seconds(exc: Exception) -> Optional[float]:
    try:
        details_text = json.dumps(getattr(exc, "details", ""), ensure_ascii=False)
    except Exception:
        details_text = str(getattr(exc, "details", ""))
    search_text = f"{exc} {details_text}"
    match = re.search(
        r"retry[_-]?delay[^0-9]{0,40}(\d+(?:\.\d+)?)\s*s",
        search_text,
        re.IGNORECASE,
    )
    if not match:
        return None
    try:
        return max(0.0, float(match.group(1)))
    except ValueError:
        return None


def _gemini_models() -> List[str]:
    models: List[str] = []
    for name in [settings.GEMINI_MODEL, *settings.GEMINI_FALLBACK_MODELS.split(",")]:
        name = (name or "").strip()
        if name and name not in models:
            models.append(name)
    return models or ["gemini-3.5-flash-lite"]


def _generate_content_with_retry(
    client, types, contents: str, system_instruction: str = ""
):
    """Generate one chunk with bounded retries and optional fallback models.

    - 503/500/timeout: exponential backoff, bounded attempts.
    - 429 per-minute: retry with server ``retryDelay`` when present.
    - 429 daily quota: abort immediately (retrying cannot help today).
    - 404 missing/deprecated model: try the next configured model.
    - input-too-large: abort immediately with a clear error.
    """
    attempts = max(1, int(settings.GEMINI_MAX_RETRIES or 1))
    base_delay = max(0.1, float(settings.GEMINI_RETRY_BASE_SECONDS or 2.0))
    max_delay = max(base_delay, float(settings.GEMINI_RETRY_MAX_DELAY_SECONDS or 15.0))
    last_exc: Optional[Exception] = None

    for model in _gemini_models():
        for attempt in range(attempts):
            try:
                return client.models.generate_content(
                    model=model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type="application/json",
                        temperature=0.1,
                        max_output_tokens=max(256, int(settings.GEMINI_MAX_OUTPUT_TOKENS or 32768)),
                    ),
                )
            except Exception as exc:
                last_exc = exc
                kind = _classify_gemini_error(exc)

                if kind in ("daily_quota", "input_too_large"):
                    raise
                if kind == "model_missing":
                    break
                if kind not in ("transient", "rate_limit", "quota_exhausted"):
                    break

                if attempt < attempts - 1:
                    delay = min(base_delay * (2 ** attempt), max_delay)
                    server_delay = _extract_retry_delay_seconds(exc)
                    if server_delay is not None:
                        delay = min(max(1.0, server_delay), max_delay)
                    delay += random.uniform(0, 0.5)
                    time.sleep(delay)

    if last_exc is not None:
        raise last_exc
    raise RuntimeError("Gemini model sozlanmagan")


def normalize_question_text(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip().lower()


def _sanitize_imported_questions(
    questions: List[ImportedQuestion],
) -> Tuple[List[ImportedQuestion], int]:
    """Drop questions that cannot be saved: empty text or fewer than two options."""
    clean: List[ImportedQuestion] = []
    dropped = 0
    for question in questions:
        text = (question.text or "").strip()
        options = [o for o in question.options if (o.text or "").strip()]
        if not text or len(options) < 2:
            dropped += 1
            continue
        for option in options:
            option.text = option.text.strip()
        question.text = text
        question.options = options
        if not any(option.is_correct for option in options):
            options[0].is_correct = True
        else:
            seen_correct = False
            for option in options:
                if not option.is_correct:
                    continue
                if seen_correct:
                    option.is_correct = False
                else:
                    seen_correct = True
        clean.append(question)
    return clean, dropped


def default_segment_title(index: int) -> str:
    return f"{index}-qism"


def compute_segments(
    total: int,
    per_session: int = DEFAULT_QUESTIONS_PER_SESSION,
    titles: Optional[List[str]] = None,
) -> List[dict]:
    """Deterministic split of ``total`` questions into parts of ``per_session``.

    The last part may be shorter. Questions are never split across parts.
    ``titles`` optionally overrides the default "N-qism" title per part.
    """
    per = max(1, int(per_session or DEFAULT_QUESTIONS_PER_SESSION))
    if total <= 0:
        return []

    count = math.ceil(total / per)
    segments: List[dict] = []
    for i in range(count):
        start = i * per + 1
        end = min((i + 1) * per, total)
        custom = titles[i].strip() if titles and i < len(titles) and titles[i] else ""
        segments.append(
            {
                "index": i + 1,
                "title": custom or default_segment_title(i + 1),
                "start": start,
                "end": end,
                "question_count": end - start + 1,
            }
        )
    return segments


def _docx_paragraph_text(paragraph) -> str:
    """Paragraph text, with ``*`` marking options highlighted as correct.

    DOCX often marks the correct option with bold/underline/highlight. The
    marker survives text extraction so both the AI prompt and the heuristic
    parser can treat that option as the correct answer.
    """
    text = paragraph.text.strip()
    if not text:
        return ""
    if not re.match(r"^[*✓✔✅]?\s*[A-Da-dА-Яа-я][\.\)\-]\s*\S", text):
        return text
    has_marker = text[0] in "*✓✔✅"
    if has_marker:
        return text

    for run in paragraph.runs:
        run_text = run.text.strip()
        if not run_text:
            continue
        label_only = re.fullmatch(r"[A-Da-dА-Яа-я]\s*[\.\)\-]?", run_text)
        if run.underline or run.font.highlight_color:
            return "*" + text
        if run.bold and not label_only and len(re.sub(r"\W", "", run_text)) > 1:
            return "*" + text
    return text


async def extract_text_from_upload(file: UploadFile) -> str:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Fayl nomi topilmadi")

    lower_name = file.filename.lower()
    ext = "." + lower_name.rsplit(".", 1)[-1] if "." in lower_name else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Faqat PDF, DOCX yoki TXT fayllar qabul qilinadi",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fayl hajmi 10 MB dan oshmasligi kerak",
        )

    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Fayl bo'sh")

    try:
        if ext == ".txt":
            return content.decode("utf-8", errors="replace")
        elif ext == ".pdf":
            reader = PdfReader(io.BytesIO(content))
            pages = [page.extract_text() or "" for page in reader.pages]
            return "\n".join(pages).strip()
        elif ext == ".docx":
            doc = Document(io.BytesIO(content))
            paragraphs = [
                _docx_paragraph_text(p) for p in doc.paragraphs if p.text.strip()
            ]
            return "\n".join(paragraphs).strip()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Fayldan matn ajratib olishda xatolik: {str(exc)}",
        )

    return ""


def _fallback_parse_questions(raw_text: str, strict: bool = False) -> List[ImportedQuestion]:
    """Fallback heuristic parser when Gemini API is unavailable."""
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    questions: List[ImportedQuestion] = []
    current_q: str | None = None
    current_opts: List[ImportedOption] = []

    q_pattern = re.compile(r"^(?:\d+[\.\)\-]\s*|Savol\s*\d*[:\.\)\-]\s*)(.+)$", re.IGNORECASE)
    opt_pattern = re.compile(
        r"^([*✓✔✅]?)\s*([A-Da-dА-Яа-я])[\.\)\-]\s*(.+)$"
    )
    answer_line_pattern = re.compile(r"^(?:javob|answer|to'?g'?ri javob)\s*[:\-]\s*(.+)$", re.IGNORECASE)

    def flush():
        nonlocal current_q, current_opts
        if current_q and len(current_opts) >= 2:
            has_correct = any(o.is_correct for o in current_opts)
            warning = None
            if not has_correct:
                # Heuristik parser to'g'ri javobni bilmaydi: birinchisini belgilaymiz,
                # lekin admin tekshirishi uchun ogohlantiramiz.
                current_opts[0].is_correct = True
                warning = "To'g'ri javob avtomatik aniqlanmadi — tekshirib tasdiqlang"
            questions.append(
                ImportedQuestion(
                    text=current_q,
                    explanation=None,
                    options=current_opts,
                    is_duplicate=False,
                    validation_warning=warning,
                )
            )
        current_q = None
        current_opts = []

    for line in lines:
        if (
            ANSWER_KEY_HEADER.match(line)
            or ANSWER_KEY_HEADER_PREFIX.match(line)
            or ANSWER_KEY_LINE.match(line)
        ):
            continue

        ans_match = answer_line_pattern.match(line)
        if ans_match and current_q is not None and current_opts:
            _set_correct_option(current_opts, ans_match.group(1).strip())
            continue

        opt_match = opt_pattern.match(line)
        if opt_match and current_q is not None:
            is_marked = bool(opt_match.group(1))
            opt_text = opt_match.group(3).strip()
            has_trailing_marker = bool(re.search(r"[*✓✔✅]\s*$", opt_text))
            has_correct_suffix = bool(
                re.search(r"\((?:to['‘’]?g['‘’]?ri|correct)\)\s*$", opt_text, re.IGNORECASE)
            )
            opt_text = re.sub(r"\s*[*✓✔✅]\s*$", "", opt_text)
            opt_text = re.sub(
                r"\s*\((?:to['‘’]?g['‘’]?ri|correct)\)\s*$",
                "",
                opt_text,
                flags=re.IGNORECASE,
            )
            current_opts.append(
                ImportedOption(
                    text=opt_text,
                    is_correct=is_marked or has_trailing_marker or has_correct_suffix,
                )
            )
            continue

        q_match = q_pattern.match(line)
        if q_match:
            flush()
            current_q = q_match.group(1).strip()
        elif current_q is None:
            current_q = line
        elif not current_opts:
            current_q += " " + line

    flush()
    return questions


def _chunk_text_for_ai(raw_text: str, max_chars: int = 8000) -> List[str]:
    """Split large text into chunks, preferring question boundaries."""
    text = (raw_text or "").strip()
    if not text:
        return []
    if len(text) <= max_chars:
        return [text]

    lines = text.splitlines()
    q_start = re.compile(
        r"^\s*(?:\d+[\.\)\-]\s+|Savol\s*\d*[:\.\)\-]\s*|[A-ZА-Я].{0,10}\?\s*$)",
        re.IGNORECASE,
    )
    chunks: List[str] = []
    current: List[str] = []
    current_len = 0

    for line in lines:
        if len(line) > max_chars:
            if current:
                chunk = "\n".join(current).strip()
                if chunk:
                    chunks.append(chunk)
                current = []
                current_len = 0
            remaining = line.strip()
            while len(remaining) > max_chars:
                cut = remaining.rfind(" ", 0, max_chars)
                if cut < max_chars // 2:
                    cut = max_chars
                piece = remaining[:cut].strip()
                if piece:
                    chunks.append(piece)
                remaining = remaining[cut:].strip()
            if remaining:
                current = [remaining]
                current_len = len(remaining) + 1
            continue

        line_len = len(line) + 1
        is_boundary = bool(q_start.match(line)) or (not line.strip() and current_len > max_chars * 0.6)
        if current and current_len + line_len > max_chars and is_boundary:
            chunk = "\n".join(current).strip()
            if chunk:
                chunks.append(chunk)
            current = [line]
            current_len = line_len
            continue

        # hard split for pathological long blocks with no boundaries
        if current and current_len + line_len > max_chars * 1.4:
            chunk = "\n".join(current).strip()
            if chunk:
                chunks.append(chunk)
            current = [line]
            current_len = line_len
            continue

        current.append(line)
        current_len += line_len

    tail = "\n".join(current).strip()
    if tail:
        chunks.append(tail)
    return chunks or [text]


def parse_with_gemini_or_fallback(
    raw_text: str, existing_question_texts: List[str], strict: bool = False
) -> Tuple[List[ImportedQuestion], bool, str | None]:
    """Returns (questions, used_gemini, warning_message).

    When ``strict`` is True the parser never invents a correct answer; instead
    such questions are flagged with ``validation_warning`` so the admin can
    review them. Legacy behaviour (auto-marking the first option) is kept when
    ``strict`` is False.
    """
    if not raw_text.strip():
        return [], False, "Matn bo'sh"

    used_gemini = False
    warning = None
    parsed: List[ImportedQuestion] = []

    if settings.GEMINI_API_KEY:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            max_chars = max(2000, int(settings.GEMINI_CHUNK_MAX_CHARS or 8000))
            chunks = _chunk_text_for_ai(raw_text, max_chars=max_chars)
            interval = max(0.0, float(settings.GEMINI_CHUNK_INTERVAL_SECONDS or 0))
            fallback_chunks: List[int] = []
            gemini_error = None
            gemini_hint = None
            quota_stop = None

            for idx, chunk in enumerate(chunks, start=1):
                if quota_stop:
                    fallback_chunks.append(idx)
                    parsed.extend(_fallback_parse_questions(chunk, strict=strict))
                    continue

                if idx > 1 and interval > 0:
                    time.sleep(interval)

                try:
                    response = _generate_content_with_retry(
                        client, types, chunk, GEMINI_SYSTEM_INSTRUCTION
                    )
                    finish_reason = None
                    if getattr(response, "candidates", None):
                        finish_reason = getattr(response.candidates[0], "finish_reason", None)
                    if finish_reason is not None and "MAX_TOKENS" in str(finish_reason).upper():
                        raise GeminiOutputLimitError(
                            f"MAX_TOKENS: {idx}-bo'lak javobi kesildi"
                        )

                    usage = getattr(response, "usage_metadata", None)
                    logger.info(
                        "Gemini chunk %s/%s: %s chars, prompt_tokens=%s, "
                        "output_tokens=%s, finish=%s",
                        idx,
                        len(chunks),
                        len(chunk),
                        getattr(usage, "prompt_token_count", None),
                        getattr(usage, "candidates_token_count", None),
                        finish_reason,
                    )

                    raw = (response.text or "").strip()
                    # try to recover a JSON array if model wrapped text
                    if raw and not raw.startswith("["):
                        m = re.search(r"\[.*\]", raw, re.DOTALL)
                        if m:
                            raw = m.group(0)
                    data = json.loads(raw or "[]")
                    if not isinstance(data, list):
                        raise ValueError("AI javobi JSON massiv emas")
                    for item in data:
                        opts = [
                            ImportedOption(
                                text=str(o.get("text", "")).strip(),
                                is_correct=bool(o.get("is_correct", False)),
                            )
                            for o in (item.get("options") or [])
                            if str(o.get("text", "")).strip()
                        ]
                        if item.get("text") and len(opts) >= 2:
                            validation = item.get("validation")
                            validation = str(validation).strip() if validation else None
                            correct_count = sum(1 for o in opts if o.is_correct)
                            if correct_count == 0:
                                opts[0].is_correct = True
                                validation = (
                                    validation
                                    or "AI to'g'ri javobni aniqlay olmadi — tekshirib tasdiqlang"
                                )
                            elif correct_count > 1:
                                seen_correct = False
                                for o in opts:
                                    if o.is_correct and not seen_correct:
                                        seen_correct = True
                                    elif o.is_correct:
                                        o.is_correct = False
                                validation = (
                                    validation
                                    or "Bir nechta to'g'ri javob belgilangan — tekshirib tasdiqlang"
                                )
                            parsed.append(
                                ImportedQuestion(
                                    text=str(item["text"]).strip(),
                                    explanation=item.get("explanation"),
                                    options=opts,
                                    is_duplicate=False,
                                    validation_warning=validation,
                                )
                            )
                    used_gemini = True
                except Exception as chunk_exc:
                    kind = _classify_gemini_error(chunk_exc)
                    gemini_error = re.sub(r"\s+", " ", str(chunk_exc)).strip()[:300]
                    gemini_hint = _gemini_error_hint(chunk_exc, kind)
                    fallback_chunks.append(idx)
                    parsed.extend(_fallback_parse_questions(chunk, strict=strict))
                    logger.warning(
                        "Gemini chunk %s/%s failed (%s): %s",
                        idx,
                        len(chunks),
                        kind,
                        gemini_error,
                    )
                    if kind in ("daily_quota", "rate_limit", "quota_exhausted"):
                        quota_stop = kind

            if fallback_chunks:
                reason_text = (
                    gemini_hint or "AI vaqtincha ishlamadi — qayta urinib ko'ring."
                )
                warning = (
                    f"{len(fallback_chunks)}/{len(chunks)} bo'lak oddiy tahlil qilindi. "
                    f"{reason_text}"
                )
                if gemini_error:
                    warning += f" Sabab: {gemini_error}"
        except Exception as exc:
            error_text = re.sub(r"\s+", " ", str(exc)).strip()[:300]
            hint = _gemini_error_hint(exc)
            hint_text = hint or "Qayta urinib ko'ring."
            warning = (
                "Gemini AI bilan bog'lanib bo'lmadi, oddiy tahlil ishlatildi. "
                f"{hint_text} Sabab: {error_text}"
            )
            parsed = _fallback_parse_questions(raw_text, strict=strict)
    else:
        warning = "GEMINI_API_KEY sozlanmagan, oddiy tahlil ishlatildi. Savollarni qo'lda tahrirlashingiz mumkin."
        parsed = _fallback_parse_questions(raw_text, strict=strict)

    if not parsed:
        warning = warning or (
            "Matndan savollar topilmadi — matn formatini tekshiring yoki savollarni qo'lda kiriting."
        )

    # Matndagi aniq javoblar (Javob: B, ✓, *, javoblar kaliti) AI natijasidan ustun.
    _apply_answer_key(parsed, raw_text)

    parsed, dropped = _sanitize_imported_questions(parsed)
    if dropped:
        warning = ((warning + " ") if warning else "") + (
            f"{dropped} ta to'liq bo'lmagan savol o'tkazib yuborildi."
        )

    # Duplicate detection against existing questions and within batch
    normalized_existing = {normalize_question_text(t) for t in existing_question_texts}
    seen_in_batch = set()
    for q in parsed:
        norm = normalize_question_text(q.text)
        if norm in normalized_existing or norm in seen_in_batch:
            q.is_duplicate = True
        seen_in_batch.add(norm)

    return parsed, used_gemini, warning
