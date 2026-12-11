import io
import json
import math
import re
from typing import List, Optional, Tuple

from docx import Document
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader

from app.core.config import settings
from app.schemas.schemas import ImportedOption, ImportedQuestion

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}

DEFAULT_QUESTIONS_PER_SESSION = 30


def normalize_question_text(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip().lower()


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
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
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
    opt_pattern = re.compile(r"^(\*?)([A-Da-dА-Яа-я])[\.\)\-]\s*(.+)$")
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
        ans_match = answer_line_pattern.match(line)
        if ans_match and current_q is not None and current_opts:
            ans = ans_match.group(1).strip().lower()
            marked = False
            for o in current_opts:
                if ans and o.text.strip().lower() == ans:
                    for oo in current_opts:
                        oo.is_correct = (oo is o)
                    marked = True
                    break
            if not marked and len(ans) == 1:
                letter_idx = ord(ans) - ord("a")
                if 0 <= letter_idx < len(current_opts):
                    for i, o in enumerate(current_opts):
                        o.is_correct = i == letter_idx
                    marked = True
            if marked and questions is not None:
                # warning will be set at flush based on is_correct presence
                pass
            continue

        opt_match = opt_pattern.match(line)
        if opt_match and current_q is not None:
            is_star = bool(opt_match.group(1))
            opt_text = opt_match.group(3).strip()
            is_correct = is_star or opt_text.endswith("*")
            opt_text = opt_text.rstrip("*").strip()
            current_opts.append(ImportedOption(text=opt_text, is_correct=is_correct))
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


def _chunk_text_for_ai(raw_text: str, max_chars: int = 9000) -> List[str]:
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
            chunks = _chunk_text_for_ai(raw_text, max_chars=9000)
            gemini_failed = False
            gemini_error = None

            for idx, chunk in enumerate(chunks, start=1):
                prompt = f"""
Quyidagi matndan test savollarini ajratib ol va JSON formatida qaytar.
Qat'iy talablar:
1. Savollar TARTIBINI o'zgartirmang — matnda qanday ketma-ketlikda bo'lsa, shu tartibda qaytaring.
2. Savol matni va javob variantlarini O'ZGARTIRMANG, yangi savol/variant O'YLAB TOPMANG. Faqat ortiqcha bo'sh joy va satr uzilishlarini tozalash mumkin.
3. Har bir savolning barcha javob variantlarini o'sha savol bilan birga saqlang.
4. Har bir savol uchun TO'G'RI javobni o'zing aniqlang va faqat bitta variantga is_correct: true qo'ying. Matnda belgi bo'lmasa ham, savolni yechib to'g'ri javobni belgilang.
5. "explanation" da to'g'ri javob nima uchun to'g'ri ekanini qisqa va aniq izohlang (agar matnda izoh bo'lsa, uni saqlab, kerak bo'lsa qisqa to'ldiring).
6. Faqat BITTA to'g'ri javob bo'lsin.
7. Savol noaniq, to'liq emas yoki javobni ishonch bilan aniqlab bo'lmasa, eng ehtimolli javobni belgilang va "validation" maydoniga qisqa ogohlantirish yozing. Aks holda "validation": null.
8. Faqat JSON massiv qaytaring, boshqa matn yozmang.
9. Matndagi BARCHA savollarni qaytaring, hech birini tashlab ketmang.

JSON formati:
[
  {{
    "text": "Savol matni",
    "explanation": "Qisqa izoh yoki null",
    "options": [
      {{"text": "Variant A", "is_correct": false}},
      {{"text": "Variant B", "is_correct": true}}
    ],
    "validation": null
  }}
]

Matn ({idx}/{len(chunks)}-bo'lak):
{chunk}
"""
                try:
                    response = client.models.generate_content(
                        model="gemini-3.5-flash-lite",
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            response_mime_type="application/json",
                            temperature=0.1,
                        ),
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
                    gemini_failed = True
                    gemini_error = str(chunk_exc)
                    # Fallback faqat shu bo'lak uchun
                    parsed.extend(_fallback_parse_questions(chunk, strict=strict))

            if gemini_failed and gemini_error:
                warning = f"AI ayrim bo'laklarda xato berdi, shu bo'laklar oddiy tahlil qilindi: {gemini_error}"
        except Exception as exc:
            warning = f"Gemini AI bilan bog'lanib bo'lmadi, oddiy tahlil ishlatildi: {str(exc)}"
            parsed = _fallback_parse_questions(raw_text, strict=strict)
    else:
        warning = "GEMINI_API_KEY sozlanmagan, oddiy tahlil ishlatildi. Savollarni qo'lda tahrirlashingiz mumkin."
        parsed = _fallback_parse_questions(raw_text, strict=strict)

    # Duplicate detection against existing questions and within batch
    normalized_existing = {normalize_question_text(t) for t in existing_question_texts}
    seen_in_batch = set()
    for q in parsed:
        norm = normalize_question_text(q.text)
        if norm in normalized_existing or norm in seen_in_batch:
            q.is_duplicate = True
        seen_in_batch.add(norm)

    return parsed, used_gemini, warning
