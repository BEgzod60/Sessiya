import json
import random
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models.models import (
    AnswerOption,
    AttemptAnswer,
    Question,
    Subject,
    TestAttempt,
    TestSession,
)
from app.schemas.schemas import (
    AnsweredQuestionFeedback,
    AnswerOptionAdmin,
    AnswerOptionPublic,
    AttemptResultQuestion,
    AttemptResultResponse,
    AttemptStateResponse,
    QuestionPublic,
    StartAttemptRequest,
    SubjectDetailPublic,
    SubjectPublic,
    SubmitAnswerRequest,
    TestSessionPublic,
    UpdateProgressRequest,
)

router = APIRouter(prefix="/api", tags=["Public"])


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _compute_elapsed(attempt: TestAttempt) -> int:
    if attempt.status == "in_progress":
        now = datetime.now(timezone.utc)
        delta = int((now - _ensure_utc(attempt.last_resumed_at)).total_seconds())
        return min(attempt.duration_seconds, attempt.elapsed_seconds + max(0, delta))
    return min(attempt.duration_seconds, attempt.elapsed_seconds)


def _parse_json(value, default):
    if not value:
        return default
    try:
        return json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return default


def _ordered_questions(attempt: TestAttempt, questions: List[Question]):
    """Return questions and a per-question option order based on attempt shuffle."""
    q_by_id = {q.id: q for q in questions}
    q_order = _parse_json(attempt.question_order, None)
    if isinstance(q_order, list):
        seen = set()
        ordered_qs = []
        for qid in q_order:
            if qid in q_by_id and qid not in seen:
                seen.add(qid)
                ordered_qs.append(q_by_id[qid])
        for q in questions:
            if q.id not in seen:
                seen.add(q.id)
                ordered_qs.append(q_by_id[q.id])
    else:
        ordered_qs = sorted(questions, key=lambda q: (q.order_index, q.id))

    option_order = _parse_json(attempt.option_order, {})
    return ordered_qs, option_order


def _ordered_options(q: Question, option_order: dict):
    opts = list(q.options)
    ids = option_order.get(str(q.id)) if isinstance(option_order, dict) else None
    if isinstance(ids, list):
        opt_by_id = {o.id: o for o in opts}
        ordered = [opt_by_id[oid] for oid in ids if oid in opt_by_id]
        for o in opts:
            if o not in ordered:
                ordered.append(o)
        return ordered
    return sorted(opts, key=lambda o: (o.order_index, o.id))


@router.get("/subjects", response_model=List[SubjectPublic])
def list_subjects(db: Session = Depends(get_db)):
    subjects = db.query(Subject).order_by(Subject.id).all()
    result = []
    for s in subjects:
        published_count = (
            db.query(TestSession)
            .filter(TestSession.subject_id == s.id, TestSession.is_published.is_(True))
            .count()
        )
        result.append(
            SubjectPublic(
                id=s.id,
                name=s.name,
                description=s.description,
                icon=s.icon,
                session_count=published_count,
            )
        )
    return result


@router.get("/subjects/{subject_id}", response_model=SubjectDetailPublic)
def get_subject(subject_id: int, db: Session = Depends(get_db)):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fan topilmadi")

    sessions = (
        db.query(TestSession)
        .filter(TestSession.subject_id == subject_id, TestSession.is_published.is_(True))
        .order_by(TestSession.order_index, TestSession.id)
        .all()
    )
    session_list = []
    for sess in sessions:
        q_count = db.query(Question).filter(Question.session_id == sess.id).count()
        session_list.append(
            TestSessionPublic(
                id=sess.id,
                subject_id=sess.subject_id,
                title=sess.title,
                description=sess.description,
                duration_minutes=sess.duration_minutes,
                question_count=q_count,
            )
        )

    return SubjectDetailPublic(
        id=subject.id,
        name=subject.name,
        description=subject.description,
        icon=subject.icon,
        sessions=session_list,
    )


def _build_attempt_state(attempt: TestAttempt, db: Session) -> AttemptStateResponse:
    session = (
        db.query(TestSession)
        .options(joinedload(TestSession.subject))
        .filter(TestSession.id == attempt.session_id)
        .first()
    )
    questions = (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.session_id == attempt.session_id)
        .order_by(Question.order_index, Question.id)
        .all()
    )

    ordered_qs, option_order = _ordered_questions(attempt, questions)
    q_by_id = {q.id: q for q in questions}

    answers_map: dict[int, AnsweredQuestionFeedback] = {}
    existing_answers = (
        db.query(AttemptAnswer).filter(AttemptAnswer.attempt_id == attempt.id).all()
    )
    for ans in existing_answers:
        q = q_by_id.get(ans.question_id)
        if not q:
            continue
        correct_opt = next((o for o in q.options if o.is_correct), None)
        answers_map[ans.question_id] = AnsweredQuestionFeedback(
            question_id=ans.question_id,
            selected_option_id=ans.selected_option_id,
            correct_option_id=correct_opt.id if correct_opt else ans.selected_option_id,
            is_correct=ans.is_correct,
            explanation=q.explanation,
        )

    public_questions = []
    for q in ordered_qs:
        opts = _ordered_options(q, option_order)
        public_questions.append(
            QuestionPublic(
                id=q.id,
                text=q.text,
                order_index=q.order_index,
                options=[AnswerOptionPublic.model_validate(o) for o in opts],
            )
        )

    elapsed = _compute_elapsed(attempt)
    remaining = max(0, attempt.duration_seconds - elapsed)

    return AttemptStateResponse(
        attempt_id=attempt.id,
        session_id=session.id,
        session_title=session.title,
        subject_name=session.subject.name,
        status=attempt.status,
        duration_seconds=attempt.duration_seconds,
        elapsed_seconds=elapsed,
        remaining_seconds=remaining,
        current_question_index=attempt.current_question_index,
        questions=public_questions,
        answers=answers_map,
    )


@router.post("/attempts/start", response_model=AttemptStateResponse)
def start_attempt(payload: StartAttemptRequest, db: Session = Depends(get_db)):
    session = (
        db.query(TestSession)
        .filter(TestSession.id == payload.session_id, TestSession.is_published.is_(True))
        .first()
    )
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test sessiyasi topilmadi"
        )

    questions = (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.session_id == session.id)
        .all()
    )
    if not questions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu sessiyada hali savollar mavjud emas",
        )

    q_ids = [q.id for q in questions]
    random.shuffle(q_ids)
    option_order: dict[str, list[int]] = {}
    for q in questions:
        opts = [o.id for o in q.options]
        random.shuffle(opts)
        option_order[str(q.id)] = opts

    now = datetime.now(timezone.utc)
    attempt = TestAttempt(
        session_id=session.id,
        status="in_progress",
        started_at=now,
        last_resumed_at=now,
        elapsed_seconds=0,
        duration_seconds=session.duration_minutes * 60,
        current_question_index=0,
        total_questions=len(questions),
        question_order=json.dumps(q_ids),
        option_order=json.dumps(option_order),
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return _build_attempt_state(attempt, db)


@router.get("/attempts/{attempt_id}", response_model=AttemptStateResponse)
def get_attempt(attempt_id: str, db: Session = Depends(get_db)):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")
    return _build_attempt_state(attempt, db)


@router.post("/attempts/{attempt_id}/answer", response_model=AnsweredQuestionFeedback)
def submit_answer(
    attempt_id: str, payload: SubmitAnswerRequest, db: Session = Depends(get_db)
):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")
    if attempt.status == "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Test allaqachon yakunlangan"
        )

    question = (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.id == payload.question_id, Question.session_id == attempt.session_id)
        .first()
    )
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savol topilmadi")

    selected_option = next(
        (o for o in question.options if o.id == payload.selected_option_id), None
    )
    if not selected_option:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Noto'g'ri javob varianti")

    correct_option = next((o for o in question.options if o.is_correct), None)
    is_correct = bool(selected_option.is_correct)

    existing = (
        db.query(AttemptAnswer)
        .filter(
            AttemptAnswer.attempt_id == attempt.id,
            AttemptAnswer.question_id == question.id,
        )
        .first()
    )
    if existing:
        existing.selected_option_id = selected_option.id
        existing.is_correct = is_correct
        existing.answered_at = datetime.now(timezone.utc)
    else:
        db.add(
            AttemptAnswer(
                attempt_id=attempt.id,
                question_id=question.id,
                selected_option_id=selected_option.id,
                is_correct=is_correct,
            )
        )
    db.commit()

    return AnsweredQuestionFeedback(
        question_id=question.id,
        selected_option_id=selected_option.id,
        correct_option_id=correct_option.id if correct_option else selected_option.id,
        is_correct=is_correct,
        explanation=question.explanation,
    )


@router.post("/attempts/{attempt_id}/progress")
def update_progress(
    attempt_id: str, payload: UpdateProgressRequest, db: Session = Depends(get_db)
):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")
    attempt.current_question_index = payload.current_question_index
    db.commit()
    return {"ok": True}


@router.post("/attempts/{attempt_id}/pause", response_model=AttemptStateResponse)
def pause_attempt(attempt_id: str, db: Session = Depends(get_db)):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")
    if attempt.status == "in_progress":
        attempt.elapsed_seconds = _compute_elapsed(attempt)
        attempt.status = "paused"
        attempt.paused_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(attempt)
    return _build_attempt_state(attempt, db)


@router.post("/attempts/{attempt_id}/resume", response_model=AttemptStateResponse)
def resume_attempt(attempt_id: str, db: Session = Depends(get_db)):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")
    if attempt.status == "paused":
        attempt.status = "in_progress"
        attempt.last_resumed_at = datetime.now(timezone.utc)
        attempt.paused_at = None
        db.commit()
        db.refresh(attempt)
    return _build_attempt_state(attempt, db)


@router.post("/attempts/{attempt_id}/finish", response_model=AttemptResultResponse)
def finish_attempt(attempt_id: str, db: Session = Depends(get_db)):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")

    if attempt.status != "completed":
        attempt.elapsed_seconds = _compute_elapsed(attempt)
        attempt.status = "completed"
        attempt.completed_at = datetime.now(timezone.utc)

        questions = db.query(Question).filter(Question.session_id == attempt.session_id).all()
        answers = db.query(AttemptAnswer).filter(AttemptAnswer.attempt_id == attempt.id).all()

        total_q = len(questions)
        correct_c = sum(1 for a in answers if a.is_correct)
        incorrect_c = sum(1 for a in answers if not a.is_correct)
        unanswered_c = max(0, total_q - len(answers))
        score_pct = round((correct_c / total_q) * 100, 1) if total_q > 0 else 0.0

        attempt.total_questions = total_q
        attempt.correct_count = correct_c
        attempt.incorrect_count = incorrect_c
        attempt.unanswered_count = unanswered_c
        attempt.score_percentage = score_pct
        db.commit()
        db.refresh(attempt)

    return get_attempt_results(attempt_id, db)


@router.get("/attempts/{attempt_id}/results", response_model=AttemptResultResponse)
def get_attempt_results(attempt_id: str, db: Session = Depends(get_db)):
    attempt = db.query(TestAttempt).filter(TestAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test urinishi topilmadi")

    session = (
        db.query(TestSession)
        .options(joinedload(TestSession.subject))
        .filter(TestSession.id == attempt.session_id)
        .first()
    )
    questions = (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.session_id == attempt.session_id)
        .order_by(Question.order_index, Question.id)
        .all()
    )
    ordered_qs, option_order = _ordered_questions(attempt, questions)
    answers = db.query(AttemptAnswer).filter(AttemptAnswer.attempt_id == attempt.id).all()
    ans_by_q = {a.question_id: a for a in answers}

    result_questions: List[AttemptResultQuestion] = []
    for q in ordered_qs:
        ans = ans_by_q.get(q.id)
        correct_opt = next((o for o in q.options if o.is_correct), None)
        opts = _ordered_options(q, option_order)
        result_questions.append(
            AttemptResultQuestion(
                question_id=q.id,
                text=q.text,
                explanation=q.explanation,
                options=[AnswerOptionAdmin.model_validate(o) for o in opts],
                selected_option_id=ans.selected_option_id if ans else None,
                correct_option_id=correct_opt.id if correct_opt else None,
                is_correct=ans.is_correct if ans else None,
            )
        )

    return AttemptResultResponse(
        attempt_id=attempt.id,
        session_id=session.id,
        session_title=session.title,
        subject_name=session.subject.name,
        status=attempt.status,
        total_questions=attempt.total_questions,
        correct_count=attempt.correct_count,
        incorrect_count=attempt.incorrect_count,
        unanswered_count=attempt.unanswered_count,
        accuracy_percentage=attempt.score_percentage,
        time_spent_seconds=attempt.elapsed_seconds,
        final_score=attempt.score_percentage,
        questions=result_questions,
    )
