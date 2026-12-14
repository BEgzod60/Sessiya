import type {
  AnsweredFeedback,
  AttemptResult,
  AttemptState,
  ImportPreview,
  ImportedQuestion,
  Question,
  SegmentPlan,
  SmartImportConfirmResult,
  SmartImportPreview,
  Subject,
  SubjectDetail,
  TestSession,
} from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = "Serverda xatolik yuz berdi";
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Public
  getVapidPublicKey: () => request<{ publicKey: string }>("/api/push/vapid-public-key"),
  subscribePush: (endpoint: string, p256dh: string, auth: string) =>
    request<{ ok: boolean }>("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint, keys: { p256dh, auth } }),
    }),
  unsubscribePush: (endpoint: string) =>
    request<{ ok: boolean }>("/api/push/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint }),
    }),
  getSubjects: () => request<Subject[]>("/api/subjects"),
  getSubject: (id: number) => request<SubjectDetail>(`/api/subjects/${id}`),
  startAttempt: (session_id: number) =>
    request<AttemptState>("/api/attempts/start", {
      method: "POST",
      body: JSON.stringify({ session_id }),
    }),
  getAttempt: (attemptId: string) =>
    request<AttemptState>(`/api/attempts/${attemptId}`),
  submitAnswer: (
    attemptId: string,
    question_id: number,
    selected_option_id: number
  ) =>
    request<AnsweredFeedback>(`/api/attempts/${attemptId}/answer`, {
      method: "POST",
      body: JSON.stringify({ question_id, selected_option_id }),
    }),
  updateProgress: (attemptId: string, current_question_index: number) =>
    request<{ ok: boolean }>(`/api/attempts/${attemptId}/progress`, {
      method: "POST",
      body: JSON.stringify({ current_question_index }),
    }),
  pauseAttempt: (attemptId: string) =>
    request<AttemptState>(`/api/attempts/${attemptId}/pause`, {
      method: "POST",
    }),
  resumeAttempt: (attemptId: string) =>
    request<AttemptState>(`/api/attempts/${attemptId}/resume`, {
      method: "POST",
    }),
  finishAttempt: (attemptId: string) =>
    request<AttemptResult>(`/api/attempts/${attemptId}/finish`, {
      method: "POST",
    }),
  getAttemptResults: (attemptId: string) =>
    request<AttemptResult>(`/api/attempts/${attemptId}/results`),

  // Auth
  login: (username: string, password: string) =>
    request<{ access_token: string; username: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  // Admin
  adminGetSubjects: (token: string) =>
    request<Subject[]>("/api/admin/subjects", {}, token),
  adminCreateSubject: (
    token: string,
    data: { name: string; description?: string; icon?: string }
  ) =>
    request<Subject>(
      "/api/admin/subjects",
      { method: "POST", body: JSON.stringify(data) },
      token
    ),
  adminUpdateSubject: (
    token: string,
    id: number,
    data: { name: string; description?: string; icon?: string }
  ) =>
    request<Subject>(
      `/api/admin/subjects/${id}`,
      { method: "PUT", body: JSON.stringify(data) },
      token
    ),
  adminDeleteSubject: (token: string, id: number) =>
    request<void>(`/api/admin/subjects/${id}`, { method: "DELETE" }, token),

  adminGetSessions: (token: string, subjectId: number) =>
    request<TestSession[]>(`/api/admin/subjects/${subjectId}/sessions`, {}, token),
  adminCreateSession: (
    token: string,
    data: {
      subject_id: number;
      title: string;
      description?: string;
      duration_minutes: number;
      is_published: boolean;
    }
  ) =>
    request<TestSession>(
      "/api/admin/sessions",
      { method: "POST", body: JSON.stringify(data) },
      token
    ),
  adminUpdateSession: (
    token: string,
    id: number,
    data: {
      title: string;
      description?: string;
      duration_minutes: number;
      is_published: boolean;
      order_index: number;
    }
  ) =>
    request<TestSession>(
      `/api/admin/sessions/${id}`,
      { method: "PUT", body: JSON.stringify(data) },
      token
    ),
  adminTogglePublish: (token: string, id: number) =>
    request<TestSession>(
      `/api/admin/sessions/${id}/publish`,
      { method: "PATCH" },
      token
    ),
  adminDeleteSession: (token: string, id: number) =>
    request<void>(`/api/admin/sessions/${id}`, { method: "DELETE" }, token),

  adminGetQuestions: (token: string, sessionId: number) =>
    request<Question[]>(`/api/admin/sessions/${sessionId}/questions`, {}, token),
  adminCreateQuestion: (
    token: string,
    sessionId: number,
    data: {
      text: string;
      explanation?: string;
      options: { text: string; is_correct: boolean }[];
    }
  ) =>
    request<Question>(
      `/api/admin/sessions/${sessionId}/questions`,
      { method: "POST", body: JSON.stringify(data) },
      token
    ),
  adminUpdateQuestion: (
    token: string,
    questionId: number,
    data: {
      text: string;
      explanation?: string;
      order_index: number;
      options: { text: string; is_correct: boolean }[];
    }
  ) =>
    request<Question>(
      `/api/admin/questions/${questionId}`,
      { method: "PUT", body: JSON.stringify(data) },
      token
    ),
  adminDeleteQuestion: (token: string, questionId: number) =>
    request<void>(`/api/admin/questions/${questionId}`, { method: "DELETE" }, token),
  adminReorderQuestions: (
    token: string,
    sessionId: number,
    question_ids: number[]
  ) =>
    request<{ ok: boolean }>(
      `/api/admin/sessions/${sessionId}/questions/reorder`,
      { method: "POST", body: JSON.stringify({ question_ids }) },
      token
    ),

  adminImportFile: (token: string, sessionId: number, file: File) => {
    const fd = new FormData();
    fd.append("session_id", String(sessionId));
    fd.append("file", file);
    return request<ImportPreview>(
      "/api/admin/import/file",
      { method: "POST", body: fd },
      token
    );
  },
  adminImportText: (token: string, session_id: number, raw_text: string) =>
    request<ImportPreview>(
      "/api/admin/import/text",
      { method: "POST", body: JSON.stringify({ session_id, raw_text }) },
      token
    ),
  adminImportConfirm: (
    token: string,
    session_id: number,
    questions: ImportedQuestion[]
  ) =>
    request<{ added: number }>(
      "/api/admin/import/confirm",
      { method: "POST", body: JSON.stringify({ session_id, questions }) },
      token
    ),

  adminSegmentPlan: (token: string, total: number, per_session: number) =>
    request<SegmentPlan>(
      "/api/admin/import/segments",
      { method: "POST", body: JSON.stringify({ total, per_session }) },
      token
    ),
  adminSmartImportFile: (
    token: string,
    subjectId: number,
    file: File,
    perSession: number,
    durationMinutes: number
  ) => {
    const fd = new FormData();
    fd.append("subject_id", String(subjectId));
    fd.append("per_session", String(perSession));
    fd.append("duration_minutes", String(durationMinutes));
    fd.append("file", file);
    return request<SmartImportPreview>(
      "/api/admin/import/smart/file",
      { method: "POST", body: fd },
      token
    );
  },
  adminSmartImportText: (
    token: string,
    subject_id: number,
    raw_text: string,
    per_session: number,
    duration_minutes: number
  ) =>
    request<SmartImportPreview>(
      "/api/admin/import/smart/text",
      {
        method: "POST",
        body: JSON.stringify({
          subject_id,
          raw_text,
          per_session,
          duration_minutes,
        }),
      },
      token
    ),
  adminSmartImportConfirm: (
    token: string,
    data: {
      subject_id: number;
      per_session: number;
      duration_minutes: number;
      is_published: boolean;
      segment_titles: string[];
      questions: {
        text: string;
        explanation?: string | null;
        options: { text: string; is_correct: boolean }[];
      }[];
    }
  ) =>
    request<SmartImportConfirmResult>(
      "/api/admin/import/smart/confirm",
      { method: "POST", body: JSON.stringify(data) },
      token
    ),
};
