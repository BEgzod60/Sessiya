export interface Subject {
  id: number;
  name: string;
  description?: string | null;
  icon?: string | null;
  session_count: number;
}

export interface TestSession {
  id: number;
  subject_id: number;
  title: string;
  description?: string | null;
  duration_minutes: number;
  question_count: number;
  is_published?: boolean;
  order_index?: number;
}

export interface SubjectDetail {
  id: number;
  name: string;
  description?: string | null;
  icon?: string | null;
  sessions: TestSession[];
}

export interface AnswerOption {
  id: number;
  text: string;
  order_index: number;
  is_correct?: boolean;
}

export interface Question {
  id: number;
  text: string;
  order_index: number;
  explanation?: string | null;
  options: AnswerOption[];
}

export interface AnsweredFeedback {
  question_id: number;
  selected_option_id: number;
  correct_option_id: number;
  is_correct: boolean;
  explanation?: string | null;
}

export interface AttemptState {
  attempt_id: string;
  session_id: number;
  session_title: string;
  subject_name: string;
  status: "in_progress" | "paused" | "completed";
  duration_seconds: number;
  elapsed_seconds: number;
  remaining_seconds: number;
  current_question_index: number;
  questions: Question[];
  answers: Record<number, AnsweredFeedback>;
}

export interface AttemptResultQuestion {
  question_id: number;
  text: string;
  explanation?: string | null;
  options: AnswerOption[];
  selected_option_id?: number | null;
  correct_option_id?: number | null;
  is_correct?: boolean | null;
}

export interface AttemptResult {
  attempt_id: string;
  session_id: number;
  session_title: string;
  subject_name: string;
  status: string;
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  accuracy_percentage: number;
  time_spent_seconds: number;
  final_score: number;
  questions: AttemptResultQuestion[];
}

export interface ImportedOption {
  text: string;
  is_correct: boolean;
}

export interface ImportedQuestion {
  text: string;
  explanation?: string | null;
  options: ImportedOption[];
  is_duplicate: boolean;
  validation_warning?: string | null;
}

export interface ImportPreview {
  used_gemini: boolean;
  warning?: string | null;
  questions: ImportedQuestion[];
}

export interface SegmentInfo {
  index: number;
  title: string;
  start: number;
  end: number;
  question_count: number;
}

export interface SegmentPlan {
  total: number;
  per_session: number;
  segment_count: number;
  segments: SegmentInfo[];
}

export interface SmartImportPreview {
  used_gemini: boolean;
  warning?: string | null;
  total_questions: number;
  per_session: number;
  segment_count: number;
  segments: SegmentInfo[];
  questions: ImportedQuestion[];
}

export interface CreatedSessionInfo {
  id: number;
  title: string;
  start: number;
  end: number;
  question_count: number;
}

export interface SmartImportConfirmResult {
  added: number;
  skipped_duplicates: number;
  created_sessions: CreatedSessionInfo[];
}
