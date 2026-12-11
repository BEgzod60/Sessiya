"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Info,
  LayoutGrid,
  Loader2,
  Pause,
  Play,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import { CalculatorWidget } from "@/components/CalculatorWidget";
import type { AttemptState, AnsweredFeedback } from "@/types";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TestRunnerPage() {
  const params = useParams<{ attemptId: string }>();
  const router = useRouter();
  const attemptId = params?.attemptId;

  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnsweredFeedback>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dodgePos, setDodgePos] = useState({ x: 0, y: 0 });

  const handleFinish = useCallback(async () => {
    if (!attemptId || finishing) return;
    setFinishing(true);
    try {
      await api.finishAttempt(attemptId);
      router.push(`/results/${attemptId}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Testni yakunlashda xatolik");
      setFinishing(false);
    }
  }, [attemptId, finishing, router]);

  useEffect(() => {
    if (!attemptId) return;
    api
      .getAttempt(attemptId)
      .then((data) => {
        if (data.status === "completed") {
          router.replace(`/results/${attemptId}`);
          return;
        }
        setAttempt(data);
        setCurrentIndex(data.current_question_index || 0);
        setRemaining(data.remaining_seconds);
        setAnswers(data.answers || {});
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [attemptId, router]);

  // Countdown timer
  useEffect(() => {
    if (!attempt || attempt.status !== "in_progress") return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [attempt, handleFinish]);

  const handleSelectOption = async (questionId: number, optionId: number) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    if (answers[questionId] || submitting) return;

    setSubmitting(true);
    try {
      const feedback = await api.submitAnswer(attemptId, questionId, optionId);
      setAnswers((prev) => ({ ...prev, [questionId]: feedback }));
      setDodgePos({ x: 0, y: 0 });
      if (currentIndex < attempt.questions.length - 1) {
        setTimeout(() => {
          goToQuestion(currentIndex + 1);
        }, 1200);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Javobni saqlashda xatolik");
    } finally {
      setSubmitting(false);
    }
  };

  const goToQuestion = (idx: number) => {
    if (!attempt || idx < 0 || idx >= attempt.questions.length) return;
    setCurrentIndex(idx);
    if (attemptId) {
      api.updateProgress(attemptId, idx).catch(() => {});
    }
  };

  const togglePause = async () => {
    if (!attemptId || !attempt) return;
    try {
      const updated =
        attempt.status === "in_progress"
          ? await api.pauseAttempt(attemptId)
          : await api.resumeAttempt(attemptId);
      setAttempt(updated);
      setRemaining(updated.remaining_seconds);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xatolik yuz berdi");
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-6">
        <div className="skeleton h-24 rounded-3xl" />
        <div className="skeleton h-80 rounded-3xl" />
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <p className="text-danger font-semibold">{error || "Test topilmadi"}</p>
      </div>
    );
  }

  const questions = attempt.questions;
  const currentQ = questions[currentIndex];
  const feedback = currentQ ? answers[currentQ.id] : undefined;
  const answeredCount = Object.keys(answers).length;
  const progressPct =
    questions.length > 0
      ? Math.round(((currentIndex + 1) / questions.length) * 100)
      : 0;
  const correctCount = Object.values(answers).filter((a) => a.is_correct).length;
  const isLast = currentIndex === questions.length - 1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Top Bar */}
      <div className="card-surface p-4 sm:p-5 space-y-4 sticky top-[68px] z-20 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              {attempt.subject_name}
            </p>
            <h1 className="text-base sm:text-lg font-bold text-ink truncate">
              {attempt.session_title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CalculatorWidget />
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold tabular-nums ${
                remaining < 60
                  ? "bg-danger-soft text-danger border border-danger"
                  : "bg-primary-soft text-primary border border-line"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatTime(remaining)}</span>
            </div>

            <button
              onClick={togglePause}
              className="btn btn-secondary !px-3.5 !py-2 text-sm"
            >
              {attempt.status === "paused" ? (
                <>
                  <Play className="h-4 w-4 text-primary" />
                  <span className="hidden sm:inline">Davom etish</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  <span className="hidden sm:inline">Pauza</span>
                </>
              )}
            </button>

            <button
              onClick={handleFinish}
              disabled={finishing}
              className="btn btn-primary !px-3.5 !py-2 text-sm"
            >
              {finishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Flag className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {finishing ? "Yakunlanmoqda..." : "Yakunlash"}
              </span>
            </button>
          </div>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-medium text-muted">
            <span>
              Savol <span className="text-ink font-bold">{currentIndex + 1}</span>{" "}
              / {questions.length}
            </span>
            <span>
              Javob berildi:{" "}
              <span className="text-ink font-bold">{answeredCount}</span> ta
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-primary-soft overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 via-brand-600 to-accent"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>

      {/* Paused */}
      {attempt.status === "paused" ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="card-surface p-10 sm:p-14 text-center space-y-5"
        >
          <div className="h-16 w-16 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mx-auto">
            <Pause className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-ink">
              Test vaqtincha to&apos;xtatildi
            </h2>
            <p className="text-sm text-muted">
              Taymer to&apos;xtatilgan. Davom etish uchun tugmani bosing.
            </p>
          </div>
          <button onClick={togglePause} className="btn btn-primary mx-auto">
            <Play className="h-4 w-4 fill-current" />
            <span>Davom etish</span>
          </button>
        </motion.div>
      ) : (
        currentQ && (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_276px] gap-5 items-start">
            {/* Question */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQ.id}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="card-surface p-5 sm:p-8 space-y-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg sm:text-xl font-bold text-ink leading-relaxed">
                    <span className="text-primary">{currentIndex + 1}.</span>{" "}
                    {currentQ.text}
                  </h2>
                  {feedback && (
                    <span
                      className={`chip shrink-0 ${
                        feedback.is_correct
                          ? "!bg-success-soft !text-success !border-success"
                          : "!bg-danger-soft !text-danger !border-danger"
                      }`}
                    >
                      {feedback.is_correct ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {feedback.is_correct ? "To'g'ri" : "Noto'g'ri"}
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {currentQ.options.map((opt, idx) => {
                    const isSelected = feedback?.selected_option_id === opt.id;
                    const isCorrectOpt = feedback?.correct_option_id === opt.id;

                    let styleClass =
                      "border-line bg-card-2 hover:border-primary hover:bg-primary-soft text-ink";
                    let badgeClass = "bg-surface text-muted border-line";
                    if (feedback) {
                      if (isCorrectOpt) {
                        styleClass =
                          "border-success bg-success-soft text-ink font-semibold";
                        badgeClass =
                          "bg-success text-white border-success";
                      } else if (isSelected && !feedback.is_correct) {
                        styleClass =
                          "border-danger bg-danger-soft text-ink font-semibold";
                        badgeClass = "bg-danger text-white border-danger";
                      } else {
                        styleClass =
                          "border-line bg-card-2 text-muted opacity-70";
                      }
                    }

                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileHover={!feedback ? { x: 2 } : undefined}
                        onClick={() =>
                          handleSelectOption(currentQ.id, opt.id)
                        }
                        disabled={Boolean(feedback) || submitting}
                        className={`w-full text-left p-4 rounded-2xl border-2 transition-colors flex items-center justify-between gap-3 ${styleClass}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`h-8 w-8 rounded-xl border text-xs font-bold flex items-center justify-center shrink-0 ${badgeClass}`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="text-sm sm:text-base">{opt.text}</span>
                        </div>
                        {feedback && isCorrectOpt && (
                          <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
                        )}
                        {feedback && isSelected && !feedback.is_correct && (
                          <XCircle className="h-5 w-5 text-danger shrink-0" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                {feedback?.explanation && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl bg-primary-soft border border-line p-4 flex gap-3"
                  >
                    <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <div className="text-sm text-ink leading-relaxed">
                      <span className="font-semibold text-primary block mb-0.5">
                        Izoh:
                      </span>
                      {feedback.explanation}
                    </div>
                  </motion.div>
                )}

                <div className="pt-2 flex items-center justify-between gap-3 border-t border-line">
                  <button
                    onClick={() => goToQuestion(currentIndex - 1)}
                    disabled={currentIndex === 0}
                    className="btn btn-secondary"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Oldingi</span>
                  </button>

                  {!isLast ? (
                    <motion.button
                      animate={{
                        x: feedback ? 0 : dodgePos.x,
                        y: feedback ? 0 : dodgePos.y,
                      }}
                      transition={{ type: "spring", stiffness: 450, damping: 20 }}
                      onMouseEnter={() => {
                        if (!feedback) {
                          setDodgePos({
                            x:
                              (Math.random() > 0.5 ? 1 : -1) *
                              (40 + Math.random() * 70),
                            y:
                              (Math.random() > 0.5 ? 1 : -1) *
                              (15 + Math.random() * 30),
                          });
                        }
                      }}
                      onClick={() => {
                        if (!feedback) {
                          setDodgePos({
                            x:
                              (Math.random() > 0.5 ? 1 : -1) *
                              (50 + Math.random() * 80),
                            y:
                              (Math.random() > 0.5 ? 1 : -1) *
                              (20 + Math.random() * 30),
                          });
                          return;
                        }
                        goToQuestion(currentIndex + 1);
                      }}
                      className="btn btn-primary"
                    >
                      <span>Keyingi savol</span>
                      <ChevronRight className="h-4 w-4" />
                    </motion.button>
                  ) : (
                    <button
                      onClick={handleFinish}
                      disabled={finishing}
                      className="btn btn-primary !bg-none !bg-success"
                    >
                      {finishing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Flag className="h-4 w-4" />
                      )}
                      <span>Testni yakunlash</span>
                    </button>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Navigator */}
            <aside className="card-surface p-4 space-y-4 lg:sticky lg:top-[268px]">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <LayoutGrid className="h-4 w-4 text-primary" />
                Savollar
              </div>

              <div className="flex items-center gap-4 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-success" />
                  {correctCount}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                  {answeredCount - correctCount}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary-soft-2" />
                  {questions.length - answeredCount}
                </span>
              </div>

              <div className="grid grid-cols-6 lg:grid-cols-5 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {questions.map((q, idx) => {
                  const ans = answers[q.id];
                  const isCurrent = idx === currentIndex;
                  let cls =
                    "bg-card-2 text-muted border-line hover:border-primary";
                  if (ans) {
                    cls = ans.is_correct
                      ? "bg-success-soft text-success border-success"
                      : "bg-danger-soft text-danger border-danger";
                  }
                  return (
                    <button
                      key={q.id}
                      onClick={() => goToQuestion(idx)}
                      aria-label={`Savol ${idx + 1}`}
                      className={`h-9 rounded-lg border text-xs font-bold transition-colors ${cls} ${
                        isCurrent ? "ring-2 ring-primary ring-inset" : ""
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-line text-xs text-muted leading-relaxed">
                Javob berilgan savollar avtomatik keyingisiga o&apos;tadi. Savol
                raqamiga bosib istalgan savolga qaytishingiz mumkin.
              </div>
            </aside>
          </div>
        )
      )}
    </div>
  );
}
