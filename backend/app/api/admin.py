from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from starlette.concurrency import run_in_threadpool

from app.core.security import get_current_admin
from app.db.session import get_db
from app.models.models import Admin, AnswerOption, Question, Subject, TestSession
from app.schemas.schemas import (
    CreatedSessionInfo,
    ImportConfirmRequest,
    ImportPreviewResponse,
    ImportTextRequest,
    QuestionAdmin,
    QuestionCreate,
    QuestionReorderRequest,
    QuestionUpdate,
    SegmentInfo,
    SegmentPlanRequest,
    SegmentPlanResponse,
    SmartImportConfirmRequest,
    SmartImportConfirmResponse,
    SmartImportPreviewResponse,
    SmartImportTextRequest,
    SubjectAdmin,
    SubjectCreate,
    SubjectUpdate,
    TestSessionAdmin,
    TestSessionCreate,
    TestSessionUpdate,
)
from app.services.import_service import (
    compute_segments,
    extract_text_from_upload,
    normalize_question_text,
    parse_with_gemini_or_fallback,
)

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin"],
    dependencies=[Depends(get_current_admin)],
)


# --- Subjects ---
@router.get("/subjects", response_model=List[SubjectAdmin])
def admin_list_subjects(db: Session = Depends(get_db)):
    subjects = db.query(Subject).order_by(Subject.id).all()
    res = []
    for s in subjects:
        count = db.query(TestSession).filter(TestSession.subject_id == s.id).count()
        res.append(
            SubjectAdmin(
                id=s.id,
                name=s.name,
                description=s.description,
                icon=s.icon,
                session_count=count,
                created_at=s.created_at,
            )
        )
    return res


@router.post("/subjects", response_model=SubjectAdmin, status_code=status.HTTP_201_CREATED)
def admin_create_subject(payload: SubjectCreate, db: Session = Depends(get_db)):
    if db.query(Subject).filter(Subject.name == payload.name).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Bunday nomli fan allaqachon mavjud"
        )
    subject = Subject(**payload.model_dump())
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return SubjectAdmin(
        id=subject.id,
        name=subject.name,
        description=subject.description,
        icon=subject.icon,
        session_count=0,
        created_at=subject.created_at,
    )


@router.put("/subjects/{subject_id}", response_model=SubjectAdmin)
def admin_update_subject(
    subject_id: int, payload: SubjectUpdate, db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")
    for k, v in payload.model_dump().items():
        setattr(subject, k, v)
    db.commit()
    db.refresh(subject)
    count = db.query(TestSession).filter(TestSession.subject_id == subject.id).count()
    return SubjectAdmin(
        id=subject.id,
        name=subject.name,
        description=subject.description,
        icon=subject.icon,
        session_count=count,
        created_at=subject.created_at,
    )


@router.delete("/subjects/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_subject(subject_id: int, db: Session = Depends(get_db)):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")
    db.delete(subject)
    db.commit()


# --- Test Sessions ---
@router.get("/subjects/{subject_id}/sessions", response_model=List[TestSessionAdmin])
def admin_list_sessions(subject_id: int, db: Session = Depends(get_db)):
    sessions = (
        db.query(TestSession)
        .filter(TestSession.subject_id == subject_id)
        .order_by(TestSession.order_index, TestSession.id)
        .all()
    )
    res = []
    for sess in sessions:
        q_count = db.query(Question).filter(Question.session_id == sess.id).count()
        res.append(
            TestSessionAdmin(
                id=sess.id,
                subject_id=sess.subject_id,
                title=sess.title,
                description=sess.description,
                duration_minutes=sess.duration_minutes,
                is_published=sess.is_published,
                order_index=sess.order_index,
                question_count=q_count,
                created_at=sess.created_at,
            )
        )
    return res


@router.post("/sessions", response_model=TestSessionAdmin, status_code=status.HTTP_201_CREATED)
def admin_create_session(payload: TestSessionCreate, db: Session = Depends(get_db)):
    if not db.query(Subject).filter(Subject.id == payload.subject_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")
    session = TestSession(**payload.model_dump())
    db.add(session)
    db.commit()
    db.refresh(session)
    return TestSessionAdmin(
        id=session.id,
        subject_id=session.subject_id,
        title=session.title,
        description=session.description,
        duration_minutes=session.duration_minutes,
        is_published=session.is_published,
        order_index=session.order_index,
        question_count=0,
        created_at=session.created_at,
    )


@router.put("/sessions/{session_id}", response_model=TestSessionAdmin)
def admin_update_session(
    session_id: int, payload: TestSessionUpdate, db: Session = Depends(get_db)
):
    session = db.query(TestSession).filter(TestSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")
    for k, v in payload.model_dump().items():
        setattr(session, k, v)
    db.commit()
    db.refresh(session)
    q_count = db.query(Question).filter(Question.session_id == session.id).count()
    return TestSessionAdmin(
        id=session.id,
        subject_id=session.subject_id,
        title=session.title,
        description=session.description,
        duration_minutes=session.duration_minutes,
        is_published=session.is_published,
        order_index=session.order_index,
        question_count=q_count,
        created_at=session.created_at,
    )


@router.patch("/sessions/{session_id}/publish", response_model=TestSessionAdmin)
def admin_toggle_publish(session_id: int, db: Session = Depends(get_db)):
    session = db.query(TestSession).filter(TestSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")
    session.is_published = not session.is_published
    db.commit()
    db.refresh(session)
    q_count = db.query(Question).filter(Question.session_id == session.id).count()
    return TestSessionAdmin(
        id=session.id,
        subject_id=session.subject_id,
        title=session.title,
        description=session.description,
        duration_minutes=session.duration_minutes,
        is_published=session.is_published,
        order_index=session.order_index,
        question_count=q_count,
        created_at=session.created_at,
    )


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_session(session_id: int, db: Session = Depends(get_db)):
    session = db.query(TestSession).filter(TestSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")
    db.delete(session)
    db.commit()


# --- Questions ---
@router.get("/sessions/{session_id}/questions", response_model=List[QuestionAdmin])
def admin_list_questions(session_id: int, db: Session = Depends(get_db)):
    questions = (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.session_id == session_id)
        .order_by(Question.order_index, Question.id)
        .all()
    )
    return questions


@router.post(
    "/sessions/{session_id}/questions",
    response_model=QuestionAdmin,
    status_code=status.HTTP_201_CREATED,
)
def admin_create_question(
    session_id: int, payload: QuestionCreate, db: Session = Depends(get_db)
):
    if not db.query(TestSession).filter(TestSession.id == session_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")
    if not any(o.is_correct for o in payload.options):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kamida bitta to'g'ri javob belgilanishi kerak",
        )

    max_order = (
        db.query(Question).filter(Question.session_id == session_id).count()
    )
    question = Question(
        session_id=session_id,
        text=payload.text,
        explanation=payload.explanation,
        order_index=payload.order_index if payload.order_index > 0 else max_order + 1,
    )
    db.add(question)
    db.flush()

    for idx, opt in enumerate(payload.options):
        db.add(
            AnswerOption(
                question_id=question.id,
                text=opt.text,
                is_correct=opt.is_correct,
                order_index=opt.order_index if opt.order_index > 0 else idx,
            )
        )
    db.commit()
    db.refresh(question)
    return (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.id == question.id)
        .first()
    )


@router.put("/questions/{question_id}", response_model=QuestionAdmin)
def admin_update_question(
    question_id: int, payload: QuestionUpdate, db: Session = Depends(get_db)
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savol topilmadi")
    if not any(o.is_correct for o in payload.options):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kamida bitta to'g'ri javob belgilanishi kerak",
        )

    question.text = payload.text
    question.explanation = payload.explanation
    question.order_index = payload.order_index

    db.query(AnswerOption).filter(AnswerOption.question_id == question.id).delete()
    for idx, opt in enumerate(payload.options):
        db.add(
            AnswerOption(
                question_id=question.id,
                text=opt.text,
                is_correct=opt.is_correct,
                order_index=opt.order_index if opt.order_index > 0 else idx,
            )
        )
    db.commit()
    return (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.id == question.id)
        .first()
    )


@router.delete("/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_question(question_id: int, db: Session = Depends(get_db)):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savol topilmadi")
    db.delete(question)
    db.commit()


@router.post("/sessions/{session_id}/questions/reorder")
def admin_reorder_questions(
    session_id: int, payload: QuestionReorderRequest, db: Session = Depends(get_db)
):
    questions = db.query(Question).filter(Question.session_id == session_id).all()
    q_map = {q.id: q for q in questions}
    for idx, q_id in enumerate(payload.question_ids):
        if q_id in q_map:
            q_map[q_id].order_index = idx + 1
    db.commit()
    return {"ok": True}


# --- Import + Gemini AI ---
@router.post("/import/file", response_model=ImportPreviewResponse)
async def admin_import_file(
    session_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not db.query(TestSession).filter(TestSession.id == session_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")

    raw_text = await extract_text_from_upload(file)
    existing = [
        q.text for q in db.query(Question).filter(Question.session_id == session_id).all()
    ]
    questions, used_gemini, warning = await run_in_threadpool(
        parse_with_gemini_or_fallback, raw_text, existing
    )
    return ImportPreviewResponse(
        used_gemini=used_gemini, warning=warning, questions=questions
    )


@router.post("/import/text", response_model=ImportPreviewResponse)
def admin_import_text(payload: ImportTextRequest, db: Session = Depends(get_db)):
    if not db.query(TestSession).filter(TestSession.id == payload.session_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")

    existing = [
        q.text
        for q in db.query(Question).filter(Question.session_id == payload.session_id).all()
    ]
    questions, used_gemini, warning = parse_with_gemini_or_fallback(
        payload.raw_text, existing
    )
    return ImportPreviewResponse(
        used_gemini=used_gemini, warning=warning, questions=questions
    )


@router.post("/import/confirm", status_code=status.HTTP_201_CREATED)
def admin_import_confirm(payload: ImportConfirmRequest, db: Session = Depends(get_db)):
    if not db.query(TestSession).filter(TestSession.id == payload.session_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessiya topilmadi")

    current_count = (
        db.query(Question).filter(Question.session_id == payload.session_id).count()
    )
    added = 0
    for idx, q_data in enumerate(payload.questions):
        if not any(o.is_correct for o in q_data.options):
            continue
        question = Question(
            session_id=payload.session_id,
            text=q_data.text,
            explanation=q_data.explanation,
            order_index=current_count + idx + 1,
        )
        db.add(question)
        db.flush()
        for o_idx, opt in enumerate(q_data.options):
            db.add(
                AnswerOption(
                    question_id=question.id,
                    text=opt.text,
                    is_correct=opt.is_correct,
                    order_index=o_idx,
                )
            )
        added += 1

    db.commit()
    return {"added": added}


# --- Smart Test Segmentation ---
def _existing_subject_question_texts(db: Session, subject_id: int) -> List[str]:
    session_ids = [
        row[0]
        for row in db.query(TestSession.id)
        .filter(TestSession.subject_id == subject_id)
        .all()
    ]
    if not session_ids:
        return []
    return [
        row[0]
        for row in db.query(Question.text)
        .filter(Question.session_id.in_(session_ids))
        .all()
    ]


def _segment_payloads(total: int, per_session: int, titles=None) -> List[SegmentInfo]:
    return [
        SegmentInfo(**seg) for seg in compute_segments(total, per_session, titles)
    ]


@router.post("/import/segments", response_model=SegmentPlanResponse)
def admin_segment_plan(payload: SegmentPlanRequest):
    segments = _segment_payloads(payload.total, payload.per_session)
    return SegmentPlanResponse(
        total=payload.total,
        per_session=payload.per_session,
        segment_count=len(segments),
        segments=segments,
    )


def _build_smart_preview(
    db: Session, subject: Subject, raw_text: str, per_session: int
) -> SmartImportPreviewResponse:
    existing = _existing_subject_question_texts(db, subject.id)
    questions, used_gemini, warning = parse_with_gemini_or_fallback(
        raw_text, existing, strict=True
    )
    total = len(questions)
    segments = _segment_payloads(total, per_session)
    return SmartImportPreviewResponse(
        used_gemini=used_gemini,
        warning=warning,
        total_questions=total,
        per_session=per_session,
        segment_count=len(segments),
        segments=segments,
        questions=questions,
    )


@router.post("/import/smart/file", response_model=SmartImportPreviewResponse)
async def admin_smart_import_file(
    subject_id: int = Form(...),
    per_session: int = Form(30),
    duration_minutes: int = Form(30),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")
    raw_text = await extract_text_from_upload(file)
    return await run_in_threadpool(_build_smart_preview, db, subject, raw_text, per_session)


@router.post("/import/smart/text", response_model=SmartImportPreviewResponse)
def admin_smart_import_text(
    payload: SmartImportTextRequest, db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")
    return _build_smart_preview(
        db, subject, payload.raw_text, payload.per_session
    )


@router.post(
    "/import/smart/confirm",
    response_model=SmartImportConfirmResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_smart_import_confirm(
    payload: SmartImportConfirmRequest, db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")

    invalid: List[int] = []
    prepared = []
    for idx, q in enumerate(payload.questions, start=1):
        valid_opts = [o for o in q.options if o.text.strip()]
        if len(valid_opts) < 2 or not any(o.is_correct for o in valid_opts):
            invalid.append(idx)
            continue
        prepared.append((q, valid_opts))

    if invalid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Quyidagi savollarda yetarli javob varianti yoki to'g'ri javob yo'q: "
                + ", ".join(str(i) for i in invalid)
            ),
        )

    existing_norm = {
        normalize_question_text(t)
        for t in _existing_subject_question_texts(db, subject.id)
    }
    kept = []
    seen = set()
    skipped_duplicates = 0
    for q, opts in prepared:
        norm = normalize_question_text(q.text)
        if norm in existing_norm or norm in seen:
            skipped_duplicates += 1
            continue
        seen.add(norm)
        kept.append((q, opts))

    if not kept:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Import qilish uchun yangi savollar topilmadi (barchasi takroriy)",
        )

    segments = compute_segments(
        len(kept), payload.per_session, payload.segment_titles
    )
    base_order = (
        db.query(func.max(TestSession.order_index))
        .filter(TestSession.subject_id == subject.id)
        .scalar()
        or 0
    )

    created: List[CreatedSessionInfo] = []
    for seg in segments:
        description = payload.description or f"{subject.name} — {seg['title']}"
        session = TestSession(
            subject_id=subject.id,
            title=seg["title"],
            description=description,
            duration_minutes=payload.duration_minutes,
            is_published=payload.is_published,
            order_index=base_order + seg["index"],
        )
        db.add(session)
        db.flush()

        slice_items = kept[seg["start"] - 1 : seg["end"]]
        for local_idx, (q, opts) in enumerate(slice_items, start=1):
            question = Question(
                session_id=session.id,
                text=q.text,
                explanation=q.explanation,
                order_index=local_idx,
            )
            db.add(question)
            db.flush()
            for o_idx, opt in enumerate(opts):
                db.add(
                    AnswerOption(
                        question_id=question.id,
                        text=opt.text,
                        is_correct=opt.is_correct,
                        order_index=o_idx,
                    )
                )

        created.append(
            CreatedSessionInfo(
                id=session.id,
                title=seg["title"],
                start=seg["start"],
                end=seg["end"],
                question_count=len(slice_items),
            )
        )

    db.commit()
    return SmartImportConfirmResponse(
        added=len(kept),
        skipped_duplicates=skipped_duplicates,
        created_sessions=created,
    )
