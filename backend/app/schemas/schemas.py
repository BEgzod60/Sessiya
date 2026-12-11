from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


# --- Auth ---
class AdminLoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str


# --- Answer Options ---
class AnswerOptionBase(BaseModel):
    text: str = Field(..., min_length=1)
    is_correct: bool = False
    order_index: int = 0


class AnswerOptionCreate(AnswerOptionBase):
    pass


class AnswerOptionAdmin(AnswerOptionBase):
    id: int

    model_config = {"from_attributes": True}


class AnswerOptionPublic(BaseModel):
    id: int
    text: str
    order_index: int

    model_config = {"from_attributes": True}


# --- Questions ---
class QuestionBase(BaseModel):
    text: str = Field(..., min_length=1)
    explanation: Optional[str] = None
    order_index: int = 0


class QuestionCreate(QuestionBase):
    options: List[AnswerOptionCreate] = Field(..., min_length=2)


class QuestionUpdate(QuestionBase):
    options: List[AnswerOptionCreate] = Field(..., min_length=2)


class QuestionAdmin(QuestionBase):
    id: int
    session_id: int
    options: List[AnswerOptionAdmin]

    model_config = {"from_attributes": True}


class QuestionPublic(BaseModel):
    id: int
    text: str
    order_index: int
    options: List[AnswerOptionPublic]

    model_config = {"from_attributes": True}


class QuestionReorderRequest(BaseModel):
    question_ids: List[int]


# --- Test Sessions ---
class TestSessionBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    duration_minutes: int = Field(default=30, ge=1, le=300)
    is_published: bool = False
    order_index: int = 0


class TestSessionCreate(TestSessionBase):
    subject_id: int


class TestSessionUpdate(TestSessionBase):
    pass


class TestSessionPublic(BaseModel):
    id: int
    subject_id: int
    title: str
    description: Optional[str] = None
    duration_minutes: int
    question_count: int = 0

    model_config = {"from_attributes": True}


class TestSessionAdmin(TestSessionBase):
    id: int
    subject_id: int
    question_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Subjects ---
class SubjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None
    icon: Optional[str] = "BookOpen"


class SubjectCreate(SubjectBase):
    pass


class SubjectUpdate(SubjectBase):
    pass


class SubjectPublic(SubjectBase):
    id: int
    session_count: int = 0

    model_config = {"from_attributes": True}


class SubjectDetailPublic(SubjectBase):
    id: int
    sessions: List[TestSessionPublic] = []

    model_config = {"from_attributes": True}


class SubjectAdmin(SubjectBase):
    id: int
    session_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Test Attempts & Execution ---
class StartAttemptRequest(BaseModel):
    session_id: int


class SubmitAnswerRequest(BaseModel):
    question_id: int
    selected_option_id: int


class UpdateProgressRequest(BaseModel):
    current_question_index: int = Field(..., ge=0)


class AnsweredQuestionFeedback(BaseModel):
    question_id: int
    selected_option_id: int
    correct_option_id: int
    is_correct: bool
    explanation: Optional[str] = None


class AttemptStateResponse(BaseModel):
    attempt_id: str
    session_id: int
    session_title: str
    subject_name: str
    status: str  # in_progress, paused, completed
    duration_seconds: int
    elapsed_seconds: int
    remaining_seconds: int
    current_question_index: int
    questions: List[QuestionPublic]
    answers: dict[int, AnsweredQuestionFeedback]


class AttemptResultQuestion(BaseModel):
    question_id: int
    text: str
    explanation: Optional[str] = None
    options: List[AnswerOptionAdmin]
    selected_option_id: Optional[int] = None
    correct_option_id: Optional[int] = None
    is_correct: Optional[bool] = None


class AttemptResultResponse(BaseModel):
    attempt_id: str
    session_id: int
    session_title: str
    subject_name: str
    status: str
    total_questions: int
    correct_count: int
    incorrect_count: int
    unanswered_count: int
    accuracy_percentage: float
    time_spent_seconds: int
    final_score: float
    questions: List[AttemptResultQuestion]


# --- Import & Gemini ---
class ImportedOption(BaseModel):
    text: str
    is_correct: bool = False


class ImportedQuestion(BaseModel):
    text: str
    explanation: Optional[str] = None
    options: List[ImportedOption]
    is_duplicate: bool = False
    validation_warning: Optional[str] = None


class ImportPreviewResponse(BaseModel):
    used_gemini: bool
    warning: Optional[str] = None
    questions: List[ImportedQuestion]


class ImportTextRequest(BaseModel):
    session_id: int
    raw_text: str = Field(..., min_length=1)


class ImportConfirmRequest(BaseModel):
    session_id: int
    questions: List[QuestionCreate]


# --- Smart Test Segmentation ---
class SegmentInfo(BaseModel):
    index: int
    title: str
    start: int
    end: int
    question_count: int


class SegmentPlanRequest(BaseModel):
    total: int = Field(..., ge=0)
    per_session: int = Field(default=30, ge=1, le=500)


class SegmentPlanResponse(BaseModel):
    total: int
    per_session: int
    segment_count: int
    segments: List[SegmentInfo]


class SmartImportPreviewResponse(BaseModel):
    used_gemini: bool
    warning: Optional[str] = None
    total_questions: int
    per_session: int
    segment_count: int
    segments: List[SegmentInfo]
    questions: List[ImportedQuestion]


class SmartImportTextRequest(BaseModel):
    subject_id: int
    raw_text: str = Field(..., min_length=1)
    per_session: int = Field(default=30, ge=1, le=500)
    duration_minutes: int = Field(default=30, ge=1, le=300)


class SmartImportConfirmRequest(BaseModel):
    subject_id: int
    per_session: int = Field(default=30, ge=1, le=500)
    duration_minutes: int = Field(default=30, ge=1, le=300)
    is_published: bool = False
    description: Optional[str] = None
    segment_titles: Optional[List[str]] = None
    questions: List[QuestionCreate] = Field(..., min_length=1)


class CreatedSessionInfo(BaseModel):
    id: int
    title: str
    start: int
    end: int
    question_count: int


class SmartImportConfirmResponse(BaseModel):
    added: int
    skipped_duplicates: int = 0
    created_sessions: List[CreatedSessionInfo]
