"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  GraduationCap,
  Layers,
  ListChecks,
  Loader2,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { Modal } from "@/components/Modal";
import type {
  ImportedQuestion,
  Question,
  SmartImportPreview,
  Subject,
  TestSession,
} from "@/types";

type Tab = "subjects" | "sessions" | "questions";

type ConfirmTarget = {
  kind: "subject" | "session" | "question";
  id: number;
  label: string;
};

const emptyOptions = [
  { text: "", is_correct: true },
  { text: "", is_correct: false },
  { text: "", is_correct: false },
  { text: "", is_correct: false },
];

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [sessions, setSessions] = useState<TestSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<TestSession | null>(
    null
  );
  const [questions, setQuestions] = useState<Question[]>([]);
  const [tab, setTab] = useState<Tab>("subjects");

  // Subject form
  const [subjectModal, setSubjectModal] = useState(false);
  const [subjName, setSubjName] = useState("");
  const [subjDesc, setSubjDesc] = useState("");
  const [editingSubjId, setEditingSubjId] = useState<number | null>(null);

  // Session form
  const [sessionModal, setSessionModal] = useState(false);
  const [sessTitle, setSessTitle] = useState("");
  const [sessDuration, setSessDuration] = useState(30);
  const [editingSessId, setEditingSessId] = useState<number | null>(null);

  // Question form
  const [questionModal, setQuestionModal] = useState(false);
  const [qText, setQText] = useState("");
  const [qExplanation, setQExplanation] = useState("");
  const [qOptions, setQOptions] = useState(emptyOptions);
  const [editingQId, setEditingQId] = useState<number | null>(null);

  // Import
  const [rawText, setRawText] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importWarning, setImportWarning] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportedQuestion[]>([]);
  const [dragOver, setDragOver] = useState(false);

  // Smart import (AI segmentation)
  const [smartOpen, setSmartOpen] = useState(false);
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartSaving, setSmartSaving] = useState(false);
  const [smartPreview, setSmartPreview] = useState<SmartImportPreview | null>(
    null
  );
  const [smartRaw, setSmartRaw] = useState("");
  const [smartPer, setSmartPer] = useState(30);
  const [smartDuration, setSmartDuration] = useState(30);
  const [smartPublish, setSmartPublish] = useState(false);
  const [smartTitles, setSmartTitles] = useState<string[]>([]);
  const [smartDrag, setSmartDrag] = useState(false);
  const [smartExpanded, setSmartExpanded] = useState<number | null>(null);
  const [smartError, setSmartError] = useState<string | null>(null);

  // Confirm
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("st_admin_token");
    if (saved) setToken(saved);
  }, []);

  const loadSubjects = async (t: string) => {
    try {
      const data = await api.adminGetSubjects(t);
      setSubjects(data);
    } catch {
      localStorage.removeItem("st_admin_token");
      setToken(null);
    }
  };

  useEffect(() => {
    if (token) loadSubjects(token);
  }, [token]);

  useEffect(() => {
    if (token && selectedSubject) {
      api.adminGetSessions(token, selectedSubject.id).then(setSessions);
    } else {
      setSessions([]);
    }
    setSelectedSession(null);
  }, [token, selectedSubject]);

  useEffect(() => {
    if (token && selectedSession) {
      api.adminGetQuestions(token, selectedSession.id).then(setQuestions);
    } else {
      setQuestions([]);
    }
  }, [token, selectedSession]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await api.login(username, password);
      localStorage.setItem("st_admin_token", res.access_token);
      setToken(res.access_token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Kirishda xatolik");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("st_admin_token");
    setToken(null);
  };

  /* ---------------- Subject ---------------- */
  const openSubjectModal = (subject?: Subject) => {
    if (subject) {
      setEditingSubjId(subject.id);
      setSubjName(subject.name);
      setSubjDesc(subject.description || "");
    } else {
      setEditingSubjId(null);
      setSubjName("");
      setSubjDesc("");
    }
    setSubjectModal(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !subjName.trim()) return;
    try {
      if (editingSubjId) {
        await api.adminUpdateSubject(token, editingSubjId, {
          name: subjName,
          description: subjDesc,
        });
      } else {
        await api.adminCreateSubject(token, {
          name: subjName,
          description: subjDesc,
        });
      }
      setSubjectModal(false);
      setEditingSubjId(null);
      loadSubjects(token);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xatolik yuz berdi");
    }
  };

  /* ---------------- Session ---------------- */
  const openSessionModal = (session?: TestSession) => {
    if (!selectedSubject) return;
    if (session) {
      setEditingSessId(session.id);
      setSessTitle(session.title);
      setSessDuration(session.duration_minutes);
    } else {
      setEditingSessId(null);
      setSessTitle("");
      setSessDuration(30);
    }
    setSessionModal(true);
  };

  const refreshSessions = (t: string, subjectId: number) =>
    api.adminGetSessions(t, subjectId).then(setSessions);

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedSubject || !sessTitle.trim()) return;
    try {
      if (editingSessId) {
        const existing = sessions.find((s) => s.id === editingSessId);
        await api.adminUpdateSession(token, editingSessId, {
          title: sessTitle,
          duration_minutes: sessDuration,
          is_published: existing?.is_published ?? false,
          order_index: existing?.order_index ?? 0,
        });
      } else {
        await api.adminCreateSession(token, {
          subject_id: selectedSubject.id,
          title: sessTitle,
          duration_minutes: sessDuration,
          is_published: false,
        });
      }
      setSessionModal(false);
      setEditingSessId(null);
      await refreshSessions(token, selectedSubject.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xatolik yuz berdi");
    }
  };

  const handleTogglePublish = async (sessId: number) => {
    if (!token || !selectedSubject) return;
    await api.adminTogglePublish(token, sessId);
    refreshSessions(token, selectedSubject.id);
  };

  /* ---------------- Question ---------------- */
  const openQuestionModal = (question?: Question) => {
    if (!selectedSession) return;
    if (question) {
      setEditingQId(question.id);
      setQText(question.text);
      setQExplanation(question.explanation || "");
      setQOptions(
        question.options.map((o) => ({
          text: o.text,
          is_correct: Boolean(o.is_correct),
        }))
      );
    } else {
      setEditingQId(null);
      setQText("");
      setQExplanation("");
      setQOptions(emptyOptions);
    }
    setQuestionModal(true);
  };

  const refreshQuestions = (t: string, sessionId: number) =>
    api.adminGetQuestions(t, sessionId).then(setQuestions);

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedSession) return;
    const validOpts = qOptions.filter((o) => o.text.trim());
    if (validOpts.length < 2) {
      alert("Kamida 2 ta javob variantini kiriting");
      return;
    }
    try {
      if (editingQId) {
        await api.adminUpdateQuestion(token, editingQId, {
          text: qText,
          explanation: qExplanation || undefined,
          order_index: 0,
          options: validOpts,
        });
      } else {
        await api.adminCreateQuestion(token, selectedSession.id, {
          text: qText,
          explanation: qExplanation || undefined,
          options: validOpts,
        });
      }
      setQuestionModal(false);
      setEditingQId(null);
      await refreshQuestions(token, selectedSession.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xatolik yuz berdi");
    }
  };

  const handleMoveQuestion = async (index: number, dir: -1 | 1) => {
    if (!token || !selectedSession) return;
    const target = index + dir;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setQuestions(copy);
    await api.adminReorderQuestions(
      token,
      selectedSession.id,
      copy.map((q) => q.id)
    );
  };

  /* ---------------- Import ---------------- */
  const processFile = async (file: File) => {
    if (!token || !selectedSession) return;
    setImportLoading(true);
    setImportWarning(null);
    try {
      const res = await api.adminImportFile(token, selectedSession.id, file);
      setImportPreview(res.questions);
      setImportWarning(res.warning || null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fayl yuklashda xatolik");
    } finally {
      setImportLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const handleTextImport = async () => {
    if (!rawText.trim() || !token || !selectedSession) return;
    setImportLoading(true);
    setImportWarning(null);
    try {
      const res = await api.adminImportText(token, selectedSession.id, rawText);
      setImportPreview(res.questions);
      setImportWarning(res.warning || null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Matn tahlilida xatolik");
    } finally {
      setImportLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!token || !selectedSession || importPreview.length === 0) return;
    await api.adminImportConfirm(token, selectedSession.id, importPreview);
    setImportPreview([]);
    setRawText("");
    refreshQuestions(token, selectedSession.id);
  };

  /* ---------------- Smart import (AI segmentation) ---------------- */
  const resetSmart = () => {
    setSmartPreview(null);
    setSmartRaw("");
    setSmartPer(30);
    setSmartDuration(30);
    setSmartPublish(false);
    setSmartTitles([]);
    setSmartDrag(false);
    setSmartExpanded(null);
    setSmartError(null);
  };

  const openSmartImport = () => {
    if (!selectedSubject) return;
    resetSmart();
    setSmartOpen(true);
  };

  const applySmartPreview = (res: SmartImportPreview) => {
    setSmartPreview(res);
    setSmartPer(res.per_session);
    setSmartTitles(res.segments.map((s) => s.title));
    setSmartExpanded(null);
    setSmartError(null);
  };

  const smartProcessFile = async (file: File) => {
    if (!token || !selectedSubject) return;
    setSmartLoading(true);
    setSmartError(null);
    try {
      const res = await api.adminSmartImportFile(
        token,
        selectedSubject.id,
        file,
        smartPer,
        smartDuration
      );
      applySmartPreview(res);
    } catch (err) {
      setSmartError(err instanceof Error ? err.message : "Fayl tahlilida xatolik");
    } finally {
      setSmartLoading(false);
    }
  };

  const smartProcessText = async () => {
    if (!token || !selectedSubject || !smartRaw.trim()) return;
    setSmartLoading(true);
    setSmartError(null);
    try {
      const res = await api.adminSmartImportText(
        token,
        selectedSubject.id,
        smartRaw,
        smartPer,
        smartDuration
      );
      applySmartPreview(res);
    } catch (err) {
      setSmartError(err instanceof Error ? err.message : "Matn tahlilida xatolik");
    } finally {
      setSmartLoading(false);
    }
  };

  const smartRecalc = async (per: number) => {
    setSmartPer(per);
    if (!token || !smartPreview) return;
    try {
      const plan = await api.adminSegmentPlan(
        token,
        smartPreview.total_questions,
        per
      );
      setSmartPreview({
        ...smartPreview,
        per_session: per,
        segment_count: plan.segment_count,
        segments: plan.segments,
      });
      setSmartTitles(
        plan.segments.map((seg, i) => smartTitles[i]?.trim() || seg.title)
      );
      setSmartExpanded(null);
    } catch {
      // ignore recalc errors; confirmation still recomputes on the server
    }
  };

  const setSmartCorrect = (qIndex: number, oIndex: number) => {
    setSmartPreview((prev) => {
      if (!prev) return prev;
      const questions = prev.questions.map((q, i) =>
        i === qIndex
          ? {
              ...q,
              validation_warning: null,
              options: q.options.map((o, j) => ({
                ...o,
                is_correct: j === oIndex,
              })),
            }
          : q
      );
      return { ...prev, questions };
    });
  };

  const setSmartQuestionText = (qIndex: number, text: string) => {
    setSmartPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.map((q, i) =>
          i === qIndex ? { ...q, text } : q
        ),
      };
    });
  };

  const handleSmartConfirm = async () => {
    if (!token || !selectedSubject || !smartPreview) return;
    setSmartSaving(true);
    setSmartError(null);
    try {
      const res = await api.adminSmartImportConfirm(token, {
        subject_id: selectedSubject.id,
        per_session: smartPer,
        duration_minutes: smartDuration,
        is_published: smartPublish,
        segment_titles: smartTitles,
        questions: smartPreview.questions.map((q) => ({
          text: q.text,
          explanation: q.explanation ?? undefined,
          options: q.options.map((o) => ({
            text: o.text,
            is_correct: o.is_correct,
          })),
        })),
      });
      setSmartOpen(false);
      resetSmart();
      await refreshSessions(token, selectedSubject.id);
      await loadSubjects(token);
      alert(
        `${res.added} ta savol ${res.created_sessions.length} ta sessiyaga bo'ldi.` +
          (res.skipped_duplicates
            ? ` ${res.skipped_duplicates} ta takroriy savol o'tkazib yuborildi.`
            : "")
      );
    } catch (err) {
      setSmartError(
        err instanceof Error ? err.message : "Saqlashda xatolik yuz berdi"
      );
    } finally {
      setSmartSaving(false);
    }
  };

  /* ---------------- Delete ---------------- */
  const confirmDelete = async () => {
    if (!token || !confirmTarget) return;
    setConfirmBusy(true);
    try {
      if (confirmTarget.kind === "subject") {
        await api.adminDeleteSubject(token, confirmTarget.id);
        if (selectedSubject?.id === confirmTarget.id) {
          setSelectedSubject(null);
          setTab("subjects");
        }
        await loadSubjects(token);
      } else if (confirmTarget.kind === "session") {
        await api.adminDeleteSession(token, confirmTarget.id);
        if (selectedSession?.id === confirmTarget.id) setSelectedSession(null);
        if (selectedSubject)
          await refreshSessions(token, selectedSubject.id);
      } else {
        await api.adminDeleteQuestion(token, confirmTarget.id);
        if (selectedSession)
          await refreshQuestions(token, selectedSession.id);
      }
      setConfirmTarget(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "O'chirishda xatolik");
    } finally {
      setConfirmBusy(false);
    }
  };

  /* ---------------- Login screen ---------------- */
  const smartInvalidCount = smartPreview
    ? smartPreview.questions.filter(
        (q) => !q.options.some((o) => o.is_correct)
      ).length
    : 0;

  if (!token) {
    return (
      <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16 overflow-hidden">
        <div className="orb orb-primary h-72 w-72 -top-10 -left-10 opacity-40" />
        <div className="orb orb-accent h-64 w-64 bottom-0 right-0 opacity-40" />
        <motion.form
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleLogin}
          className="relative w-full max-w-md card-surface p-8 space-y-6 shadow-card"
        >
          <div className="text-center space-y-3">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center mx-auto shadow-glow">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-ink">
                Admin panelga kirish
              </h1>
              <p className="text-sm text-muted mt-1">
                Boshqaruv paneliga xush kelibsiz
              </p>
            </div>
          </div>

          {authError && (
            <p className="text-sm text-danger bg-danger-soft border border-danger rounded-xl p-3">
              {authError}
            </p>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Login</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="field"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Parol</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="btn btn-primary w-full"
          >
            {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
            Kirish
          </button>
        </motion.form>
      </div>
    );
  }

  const totalSessions = subjects.reduce((a, s) => a + s.session_count, 0);
  const publishedCount = sessions.filter((s) => s.is_published).length;

  const statCards = [
    {
      label: "Fanlar",
      value: subjects.length,
      icon: BookOpen,
      tone: "text-primary bg-primary-soft",
    },
    {
      label: "Sessiyalar",
      value: totalSessions,
      icon: Layers,
      tone: "text-accent bg-primary-soft",
    },
    {
      label: "Nashr etilgan",
      value: publishedCount,
      icon: Eye,
      tone: "text-success bg-success-soft",
    },
    {
      label: "Savollar",
      value: questions.length,
      icon: ListChecks,
      tone: "text-warning bg-warning-soft",
    },
  ];

  const navItems: { key: Tab; label: string; icon: typeof BookOpen; hint?: string; disabled: boolean }[] = [
    {
      key: "subjects",
      label: "Fanlar",
      icon: BookOpen,
      hint: `${subjects.length}`,
      disabled: false,
    },
    {
      key: "sessions",
      label: "Sessiyalar",
      icon: Layers,
      hint: selectedSubject?.name,
      disabled: !selectedSubject,
    },
    {
      key: "questions",
      label: "Savollar",
      icon: ListChecks,
      hint: selectedSession?.title,
      disabled: !selectedSession,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
            Boshqaruv paneli
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Fanlar, test sessiyalari va savollarni boshqaring
          </p>
        </div>
        <button onClick={handleLogout} className="btn btn-secondary">
          <LogOut className="h-4 w-4" />
          <span>Chiqish</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="card-surface p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <div
                className={`h-10 w-10 rounded-xl flex items-center justify-center ${stat.tone}`}
              >
                <stat.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-ink mt-3 leading-none">
              {stat.value}
            </p>
            <p className="text-xs text-muted mt-1">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:sticky lg:top-24 space-y-3">
          {/* Mobile segmented nav */}
          <div className="lg:hidden grid grid-cols-3 gap-1 p-1 rounded-2xl bg-card-2 border border-line">
            {navItems.map((item) => (
              <button
                key={item.key}
                disabled={item.disabled}
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center gap-1 py-2.5 rounded-xl text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                  tab === item.key
                    ? "bg-surface text-primary shadow-soft"
                    : "text-muted"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </div>

          <div className="hidden lg:block card-surface p-3 space-y-1.5">
            <div className="px-3 py-2 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-ink">Navigatsiya</span>
            </div>
            {navItems.map((item) => (
              <button
                key={item.key}
                disabled={item.disabled}
                onClick={() => setTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  tab === item.key
                    ? "bg-primary-soft text-primary"
                    : "text-muted hover:bg-primary-soft hover:text-ink"
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.hint && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-card-2 border border-line text-muted max-w-[80px] truncate">
                    {item.hint}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="hidden lg:block card-surface p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-faint">
              Tanlangan
            </p>
            <div className="text-sm text-ink font-semibold truncate">
              {selectedSubject?.name || "Fan tanlanmagan"}
            </div>
            {selectedSubject && (
              <div className="text-xs text-muted truncate">
                {selectedSession?.title || "Sessiya tanlanmagan"}
              </div>
            )}
            {selectedSession && (
              <span className="chip mt-1">
                <ListChecks className="h-3 w-3" />
                {questions.length} savol
              </span>
            )}
          </div>
        </aside>

        {/* Main */}
        <section className="space-y-5 min-w-0">
          {tab === "subjects" && (
            <div className="card-surface p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-ink text-lg">Fanlar</h2>
                  <p className="text-xs text-muted">
                    Fan yaratish va tahrirlash
                  </p>
                </div>
                <button
                  onClick={() => openSubjectModal()}
                  className="btn btn-primary !py-2 !px-3.5 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Yangi fan
                </button>
              </div>

              {subjects.length === 0 ? (
                <div className="text-center py-12 text-sm text-muted">
                  Hozircha fanlar yo&apos;q. Yangi fan qo&apos;shing.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {subjects.map((s) => (
                    <div
                      key={s.id}
                      className={`rounded-2xl border p-4 transition-colors ${
                        selectedSubject?.id === s.id
                          ? "border-primary bg-primary-soft"
                          : "border-line bg-card-2 hover:border-line-strong"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-xl bg-surface text-primary border border-line flex items-center justify-center shrink-0">
                            <BookOpen className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">
                              {s.name}
                            </p>
                            <p className="text-xs text-muted line-clamp-2 mt-0.5">
                              {s.description || "Tavsif yo'q"}
                            </p>
                          </div>
                        </div>
                        <span className="chip shrink-0">
                          {s.session_count}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-line">
                        <button
                          onClick={() => {
                            setSelectedSubject(s);
                            setTab("sessions");
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:gap-2 transition-all"
                        >
                          Sessiyalar
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openSubjectModal(s)}
                            aria-label="Tahrirlash"
                            className="p-2 rounded-lg text-muted hover:text-primary hover:bg-surface transition-colors"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() =>
                              setConfirmTarget({
                                kind: "subject",
                                id: s.id,
                                label: s.name,
                              })
                            }
                            aria-label="O'chirish"
                            className="p-2 rounded-lg text-muted hover:text-danger hover:bg-surface transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "sessions" && (
            <div className="card-surface p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-bold text-ink text-lg truncate">
                    {selectedSubject?.name} — sessiyalar
                  </h2>
                  <p className="text-xs text-muted">
                    Test sessiyalarini yarating va nashr qiling
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={openSmartImport}
                    className="btn btn-secondary !py-2 !px-3.5 text-sm"
                  >
                    <Sparkles className="h-4 w-4" />
                    Aqlli import
                  </button>
                  <button
                    onClick={() => openSessionModal()}
                    className="btn btn-primary !py-2 !px-3.5 text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Yangi sessiya
                  </button>
                </div>
              </div>

              {sessions.length === 0 ? (
                <div className="text-center py-12 text-sm text-muted">
                  Bu fan uchun hali sessiya yo&apos;q.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto] gap-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    <span>Nomi</span>
                    <span className="w-20 text-center">Davomiylik</span>
                    <span className="w-20 text-center">Savollar</span>
                    <span className="w-32 text-right">Amallar</span>
                  </div>
                  {sessions.map((sess) => (
                    <div
                      key={sess.id}
                      className={`rounded-xl border px-3 py-3 flex items-center gap-3 transition-colors ${
                        selectedSession?.id === sess.id
                          ? "border-primary bg-primary-soft"
                          : "border-line bg-card-2 hover:border-line-strong"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-ink truncate">
                            {sess.title}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                              sess.is_published
                                ? "bg-success-soft text-success border-success"
                                : "bg-warning-soft text-warning border-warning"
                            }`}
                          >
                            {sess.is_published ? "Nashr" : "Qoralama"}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-0.5">
                          {sess.duration_minutes} daqiqa • {sess.question_count}{" "}
                          savol
                        </p>
                      </div>

                      <div className="hidden sm:flex items-center gap-1">
                        <button
                          onClick={() => handleTogglePublish(sess.id)}
                          title={
                            sess.is_published ? "Yashirish" : "Nashr qilish"
                          }
                          className="p-2 rounded-lg text-muted hover:text-primary hover:bg-surface transition-colors"
                        >
                          {sess.is_published ? (
                            <Eye className="h-4 w-4 text-success" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          onClick={() => {
                            setSelectedSession(sess);
                            setTab("questions");
                          }}
                          title="Savollar"
                          className="p-2 rounded-lg text-muted hover:text-primary hover:bg-surface transition-colors"
                        >
                          <ListChecks className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openSessionModal(sess)}
                          title="Tahrirlash"
                          className="p-2 rounded-lg text-muted hover:text-primary hover:bg-surface transition-colors"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            setConfirmTarget({
                              kind: "session",
                              id: sess.id,
                              label: sess.title,
                            })
                          }
                          title="O'chirish"
                          className="p-2 rounded-lg text-muted hover:text-danger hover:bg-surface transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        onClick={() => {
                          setSelectedSession(sess);
                          setTab("questions");
                        }}
                        className="sm:hidden inline-flex items-center gap-1 text-xs font-semibold text-primary"
                      >
                        Savollar
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "questions" && selectedSession && (
            <div className="space-y-5">
              {/* Import */}
              <div className="card-surface p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
                    <Sparkles className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-ink">Test import</h3>
                    <p className="text-xs text-muted">
                      PDF, DOCX, TXT yoki matn — Gemini AI bilan tahlil
                    </p>
                  </div>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processFile(file);
                  }}
                  className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 cursor-pointer transition-colors text-center ${
                    dragOver
                      ? "border-primary bg-primary-soft"
                      : "border-line bg-card-2 hover:border-primary hover:bg-primary-soft"
                  }`}
                >
                  <div className="h-11 w-11 rounded-2xl bg-surface border border-line text-primary flex items-center justify-center">
                    {importLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <FileUp className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {importLoading
                        ? "Tahlil qilinmoqda..."
                        : "Faylni bu yerga tashlang yoki yuklang"}
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      .pdf, .docx, .txt — maksimal qulaylik
                    </p>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <div className="space-y-2">
                  <textarea
                    rows={3}
                    placeholder="Yoki test matnini bu yerga joylashtiring..."
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    className="field resize-y"
                  />
                  <button
                    onClick={handleTextImport}
                    disabled={importLoading || !rawText.trim()}
                    className="btn btn-secondary !py-2 text-sm"
                  >
                    {importLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                    Matnni tahlil qilish
                  </button>
                </div>

                {importWarning && (
                  <div className="p-3 rounded-xl bg-warning-soft border border-warning text-xs text-warning flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{importWarning}</span>
                  </div>
                )}

                {importPreview.length > 0 && (
                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-ink">
                        Oldindan ko&apos;rish ({importPreview.length} ta savol)
                      </p>
                      <button
                        onClick={handleConfirmImport}
                        className="btn btn-primary !py-2 !px-3.5 text-sm !bg-none !bg-success"
                      >
                        <Check className="h-4 w-4" />
                        Tasdiqlash va saqlash
                      </button>
                    </div>

                    {importPreview.map((pq, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-line bg-card-2 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={pq.text}
                            onChange={(e) => {
                              const copy = [...importPreview];
                              copy[idx].text = e.target.value;
                              setImportPreview(copy);
                            }}
                            className="field !py-1.5 !text-sm font-semibold"
                          />
                          {pq.is_duplicate && (
                            <span className="chip !bg-warning-soft !text-warning !border-warning shrink-0">
                              Takroriy
                            </span>
                          )}
                          <button
                            onClick={() =>
                              setImportPreview(
                                importPreview.filter((_, i) => i !== idx)
                              )
                            }
                            aria-label="O'chirish"
                            className="p-2 rounded-lg text-danger hover:bg-danger-soft transition-colors shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {pq.options.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className="flex items-center gap-2 text-xs"
                            >
                              <span className="h-6 w-6 shrink-0 rounded-md bg-surface border border-line text-primary text-[11px] font-bold flex items-center justify-center">
                                {String.fromCharCode(65 + oIdx)}
                              </span>
                              <input
                                type="radio"
                                checked={opt.is_correct}
                                onChange={() => {
                                  const copy = [...importPreview];
                                  copy[idx].options = copy[idx].options.map(
                                    (o, j) => ({ ...o, is_correct: j === oIdx })
                                  );
                                  setImportPreview(copy);
                                }}
                                className="accent-brand-600"
                              />
                              <input
                                type="text"
                                value={opt.text}
                                onChange={(e) => {
                                  const copy = [...importPreview];
                                  copy[idx].options[oIdx].text = e.target.value;
                                  setImportPreview(copy);
                                }}
                                className="field !py-1 !text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Questions */}
              <div className="card-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-ink truncate">
                      {selectedSession.title} — savollar
                    </h3>
                    <p className="text-xs text-muted">
                      {questions.length} ta savol
                    </p>
                  </div>
                  <button
                    onClick={() => openQuestionModal()}
                    className="btn btn-primary !py-2 !px-3.5 text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Savol qo&apos;shish
                  </button>
                </div>

                {questions.length === 0 ? (
                  <div className="text-center py-12 text-sm text-muted">
                    Hozircha savollar yo&apos;q.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {questions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-line bg-card-2 px-3 py-3 flex items-center gap-3"
                      >
                        <span className="h-7 w-7 rounded-lg bg-surface border border-line text-primary text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <p className="flex-1 min-w-0 text-sm font-medium text-ink truncate">
                          {q.text}
                        </p>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={() => handleMoveQuestion(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Yuqoriga"
                            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface disabled:opacity-30 transition-colors"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleMoveQuestion(idx, 1)}
                            disabled={idx === questions.length - 1}
                            aria-label="Pastga"
                            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface disabled:opacity-30 transition-colors"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openQuestionModal(q)}
                            aria-label="Tahrirlash"
                            className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface transition-colors"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() =>
                              setConfirmTarget({
                                kind: "question",
                                id: q.id,
                                label: q.text,
                              })
                            }
                            aria-label="O'chirish"
                            className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-surface transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "sessions" && !selectedSubject && (
            <div className="card-surface p-10 text-center text-sm text-muted">
              Sessiyalarni ko&apos;rish uchun avval fanni tanlang.
            </div>
          )}
          {tab === "questions" && !selectedSession && (
            <div className="card-surface p-10 text-center text-sm text-muted">
              Savollarni ko&apos;rish uchun avval sessiyani tanlang.
            </div>
          )}
        </section>
      </div>

      {/* Subject modal */}
      <Modal
        open={subjectModal}
        onClose={() => setSubjectModal(false)}
        title={editingSubjId ? "Fanni tahrirlash" : "Yangi fan"}
        icon={<BookOpen className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSubjectModal(false)}
              className="btn btn-secondary"
            >
              Bekor qilish
            </button>
            <button type="submit" form="subject-form" className="btn btn-primary">
              <Check className="h-4 w-4" />
              {editingSubjId ? "Saqlash" : "Qo'shish"}
            </button>
          </>
        }
      >
        <form id="subject-form" onSubmit={handleSaveSubject} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">Fan nomi</label>
            <input
              type="text"
              placeholder="Masalan: Matematika"
              value={subjName}
              onChange={(e) => setSubjName(e.target.value)}
              className="field"
              required
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">Qisqa tavsif</label>
            <input
              type="text"
              placeholder="Fan haqida qisqacha"
              value={subjDesc}
              onChange={(e) => setSubjDesc(e.target.value)}
              className="field"
            />
          </div>
        </form>
      </Modal>

      {/* Session modal */}
      <Modal
        open={sessionModal}
        onClose={() => setSessionModal(false)}
        title={editingSessId ? "Sessiyani tahrirlash" : "Yangi sessiya"}
        description={selectedSubject?.name}
        icon={<Layers className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSessionModal(false)}
              className="btn btn-secondary"
            >
              Bekor qilish
            </button>
            <button type="submit" form="session-form" className="btn btn-primary">
              <Check className="h-4 w-4" />
              {editingSessId ? "Saqlash" : "Qo'shish"}
            </button>
          </>
        }
      >
        <form id="session-form" onSubmit={handleSaveSession} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">Sessiya nomi</label>
            <input
              type="text"
              placeholder="Masalan: 1-sessiya"
              value={sessTitle}
              onChange={(e) => setSessTitle(e.target.value)}
              className="field"
              required
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">
              Davomiylik (daqiqa)
            </label>
            <input
              type="number"
              min={1}
              max={300}
              value={sessDuration}
              onChange={(e) => setSessDuration(Number(e.target.value))}
              className="field"
            />
          </div>
        </form>
      </Modal>

      {/* Question modal */}
      <Modal
        open={questionModal}
        onClose={() => setQuestionModal(false)}
        title={editingQId ? "Savolni tahrirlash" : "Yangi savol"}
        description={selectedSession?.title}
        icon={<ListChecks className="h-5 w-5" />}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setQuestionModal(false)}
              className="btn btn-secondary"
            >
              Bekor qilish
            </button>
            <button type="submit" form="question-form" className="btn btn-primary">
              <Check className="h-4 w-4" />
              {editingQId ? "Yangilash" : "Qo'shish"}
            </button>
          </>
        }
      >
        <form id="question-form" onSubmit={handleSaveQuestion} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">Savol matni</label>
            <textarea
              rows={2}
              placeholder="Savolni kiriting"
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              className="field resize-y"
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-ink">
                Javob variantlari
              </label>
              <span className="text-xs text-muted">
                To&apos;g&apos;ri javobni belgilang
              </span>
            </div>
            <div className="space-y-2">
              {qOptions.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 rounded-xl border p-2 transition-colors ${
                      opt.is_correct
                        ? "border-success bg-success-soft"
                        : "border-line bg-card-2"
                    }`}
                  >
                    <span
                      className={`h-7 w-7 shrink-0 rounded-lg text-xs font-bold flex items-center justify-center ${
                        opt.is_correct
                          ? "bg-success text-white"
                          : "bg-surface border border-line text-primary"
                      }`}
                    >
                      {letter}
                    </span>
                    <input
                      type="radio"
                      name="correct_opt"
                      checked={opt.is_correct}
                      onChange={() =>
                        setQOptions(
                          qOptions.map((o, i) => ({
                            ...o,
                            is_correct: i === idx,
                          }))
                        )
                      }
                      aria-label={`${letter} variantni to'g'ri javob qilish`}
                      className="accent-brand-600 shrink-0"
                    />
                    <input
                      type="text"
                      placeholder={`${letter}) javob variantini kiriting`}
                      value={opt.text}
                      onChange={(e) =>
                        setQOptions(
                          qOptions.map((o, i) =>
                            i === idx ? { ...o, text: e.target.value } : o
                          )
                        )
                      }
                      className="field !py-1.5 !text-sm"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">
              Izoh (ixtiyoriy)
            </label>
            <input
              type="text"
              placeholder="To'g'ri javob izohi"
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              className="field"
            />
          </div>
        </form>
      </Modal>

      {/* Smart import modal */}
      <Modal
        open={smartOpen}
        onClose={() => setSmartOpen(false)}
        title="Aqlli import — avtomatik bo'lish"
        description={selectedSubject?.name}
        icon={<Sparkles className="h-5 w-5" />}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSmartOpen(false)}
              className="btn btn-secondary"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              onClick={handleSmartConfirm}
              disabled={
                !smartPreview ||
                smartSaving ||
                smartLoading ||
                smartPreview.total_questions === 0
              }
              className="btn btn-primary"
            >
              {smartSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Saqlash va bo&apos;lish
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">
                Har sessiyadagi savollar soni
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={smartPer}
                  onChange={(e) =>
                    setSmartPer(
                      Math.max(1, Math.min(500, Number(e.target.value) || 1))
                    )
                  }
                  onBlur={() => smartPreview && smartRecalc(smartPer)}
                  className="field"
                />
                {smartPreview && (
                  <button
                    type="button"
                    onClick={() => smartRecalc(smartPer)}
                    className="btn btn-secondary !py-2 text-sm whitespace-nowrap"
                  >
                    Qayta hisoblash
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">
                Har sessiya davomiyligi (daqiqa)
              </label>
              <input
                type="number"
                min={1}
                max={300}
                value={smartDuration}
                onChange={(e) =>
                  setSmartDuration(
                    Math.max(1, Math.min(300, Number(e.target.value) || 1))
                  )
                }
                className="field"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={smartPublish}
              onChange={(e) => setSmartPublish(e.target.checked)}
              className="accent-brand-600"
            />
            Sessiyalarni darhol nashr qilish
          </label>

          {!smartPreview ? (
            <>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setSmartDrag(true);
                }}
                onDragLeave={() => setSmartDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setSmartDrag(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) smartProcessFile(file);
                }}
                className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 cursor-pointer transition-colors text-center ${
                  smartDrag
                    ? "border-primary bg-primary-soft"
                    : "border-line bg-card-2 hover:border-primary hover:bg-primary-soft"
                }`}
              >
                <div className="h-11 w-11 rounded-2xl bg-surface border border-line text-primary flex items-center justify-center">
                  {smartLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <FileUp className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {smartLoading
                      ? "AI tahlil qilmoqda..."
                      : "Faylni bu yerga tashlang yoki yuklang"}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    .pdf, .docx, .txt — savollar avtomatik bo&apos;linadi
                  </p>
                </div>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) smartProcessFile(file);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-line" />
                <span className="text-xs text-faint">yoki matn</span>
                <div className="h-px flex-1 bg-line" />
              </div>

              <div className="space-y-2">
                <textarea
                  rows={4}
                  placeholder="Yoki test matnini bu yerga joylashtiring..."
                  value={smartRaw}
                  onChange={(e) => setSmartRaw(e.target.value)}
                  className="field resize-y"
                />
                <button
                  type="button"
                  onClick={smartProcessText}
                  disabled={smartLoading || !smartRaw.trim()}
                  className="btn btn-secondary !py-2 text-sm"
                >
                  {smartLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  Matnni tahlil qilish
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-line bg-card-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-ink">
                    {selectedSubject?.name} — {smartPreview.total_questions} ta
                    savol
                  </p>
                  <span className="chip !bg-primary-soft !text-primary !border-primary">
                    {smartPreview.segment_count} ta sessiya
                  </span>
                </div>
                <p className="text-xs text-muted mt-1">
                  Har bir sessiyada {smartPer} ta savol (oxirgisi kamroq
                  bo&apos;lishi mumkin). Savollar tartibi saqlanadi.
                </p>
              </div>

              {smartPreview.warning && (
                <div className="p-3 rounded-xl bg-warning-soft border border-warning text-xs text-warning flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{smartPreview.warning}</span>
                </div>
              )}

              {smartInvalidCount > 0 && (
                <div className="p-3 rounded-xl bg-warning-soft border border-warning text-xs text-warning flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {smartInvalidCount} ta savolni tekshiring (AI to&apos;g&apos;ri
                    javobni aniq belgilay olmagan bo&apos;lishi mumkin). Kerak
                    bo&apos;lsa to&apos;g&apos;ri javobni qo&apos;lda tanlang.
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {smartPreview.segments.map((seg) => {
                  const isOpen = smartExpanded === seg.index;
                  const slice = smartPreview.questions.slice(
                    seg.start - 1,
                    seg.end
                  );
                  return (
                    <div
                      key={seg.index}
                      className="rounded-2xl border border-line bg-card-2 overflow-hidden"
                    >
                      <div className="flex items-center gap-2 p-3">
                        <span className="h-7 w-7 rounded-lg bg-primary-soft text-primary text-xs font-bold flex items-center justify-center shrink-0">
                          {seg.index}
                        </span>
                        <input
                          type="text"
                          value={smartTitles[seg.index - 1] ?? seg.title}
                          onChange={(e) => {
                            const copy = [...smartTitles];
                            copy[seg.index - 1] = e.target.value;
                            setSmartTitles(copy);
                          }}
                          className="field !py-1.5 !text-sm font-semibold"
                        />
                        <span className="hidden sm:block text-xs text-muted whitespace-nowrap">
                          Savollar {seg.start}–{seg.end} • {seg.question_count}{" "}
                          ta
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSmartExpanded(isOpen ? null : seg.index)
                          }
                          aria-label="Savollarni ko'rish"
                          className="p-2 rounded-lg text-muted hover:text-primary hover:bg-surface transition-colors shrink-0"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </div>
                      <p className="sm:hidden px-3 pb-2 -mt-1 text-xs text-muted">
                        Savollar {seg.start}–{seg.end} • {seg.question_count} ta
                      </p>

                      {isOpen && (
                        <div className="border-t border-line divide-y divide-line">
                          {slice.map((pq, localIdx) => {
                            const qIndex = seg.start - 1 + localIdx;
                            return (
                              <div key={qIndex} className="p-3 space-y-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold text-faint w-6 shrink-0">
                                    {seg.start + localIdx}.
                                  </span>
                                  <input
                                    type="text"
                                    value={pq.text}
                                    onChange={(e) =>
                                      setSmartQuestionText(
                                        qIndex,
                                        e.target.value
                                      )
                                    }
                                    className="field !py-1.5 !text-sm"
                                  />
                                  {pq.is_duplicate && (
                                    <span className="chip !bg-warning-soft !text-warning !border-warning shrink-0">
                                      Takroriy
                                    </span>
                                  )}
                                </div>
                                {pq.validation_warning && (
                                  <div className="flex items-start gap-1.5 text-xs text-warning">
                                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                                    <span>{pq.validation_warning}</span>
                                  </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {pq.options.map((opt, oIdx) => (
                                    <label
                                      key={oIdx}
                                      className={`flex items-center gap-2 text-xs rounded-lg border px-2 py-1.5 cursor-pointer transition-colors ${
                                        opt.is_correct
                                          ? "border-success bg-success-soft"
                                          : "border-line bg-card"
                                      }`}
                                    >
                                      <input
                                        type="radio"
                                        name={`smart-correct-${qIndex}`}
                                        checked={opt.is_correct}
                                        onChange={() =>
                                          setSmartCorrect(qIndex, oIdx)
                                        }
                                        className="accent-brand-600 shrink-0"
                                      />
                                      <span className="text-ink break-words">
                                        <span className="font-bold text-primary mr-1">
                                          {String.fromCharCode(65 + oIdx)})
                                        </span>
                                        {opt.text}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {smartError && (
            <div className="p-3 rounded-xl bg-danger-soft border border-danger text-xs text-danger flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{smartError}</span>
            </div>
          )}
        </div>
      </Modal>

      {/* Confirm delete modal */}
      <Modal
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        title="O'chirishni tasdiqlang"
        icon={<AlertTriangle className="h-5 w-5" />}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmTarget(null)}
              className="btn btn-secondary"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={confirmBusy}
              className="btn !bg-danger !bg-none text-white"
            >
              {confirmBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              O&apos;chirish
            </button>
          </>
        }
      >
        <p className="text-sm text-muted leading-relaxed">
          <span className="font-semibold text-ink">
            &ldquo;{confirmTarget?.label}&rdquo;
          </span>{" "}
          {confirmTarget?.kind === "subject"
            ? "fani va unga tegishli barcha sessiyalar o'chiriladi."
            : confirmTarget?.kind === "session"
              ? "sessiyasi va uning savollari o'chiriladi."
              : "savoli butunlay o'chiriladi."}{" "}
          Bu amalni qaytarib bo&apos;lmaydi.
        </p>
      </Modal>
    </div>
  );
}
