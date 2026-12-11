"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  HelpCircle,
  ListChecks,
  Loader2,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import type { AttemptResult } from "@/types";

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m} daq ${s} son`;
}

const RING_RADIUS = 70;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

export default function ResultsPage() {
  const params = useParams<{ attemptId: string }>();
  const router = useRouter();
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!params?.attemptId) return;
    api
      .getAttemptResults(params.attemptId)
      .then(setResult)
      .finally(() => setLoading(false));
  }, [params?.attemptId]);

  const handleRetry = async () => {
    if (!result || retrying) return;
    setRetrying(true);
    try {
      const attempt = await api.startAttempt(result.session_id);
      router.push(`/test/${attempt.attempt_id}`);
    } catch {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-6">
        <div className="skeleton h-64 rounded-3xl" />
        <div className="skeleton h-40 rounded-3xl" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-danger font-semibold">Natija topilmadi</p>
      </div>
    );
  }

  const score = Math.max(0, Math.min(100, result.final_score));
  const passed = score >= 60;
  const stats = [
    {
      label: "Jami savollar",
      value: result.total_questions,
      icon: ListChecks,
      tone: "text-primary bg-primary-soft",
    },
    {
      label: "To'g'ri",
      value: result.correct_count,
      icon: CheckCircle2,
      tone: "text-success bg-success-soft",
    },
    {
      label: "Noto'g'ri",
      value: result.incorrect_count,
      icon: XCircle,
      tone: "text-danger bg-danger-soft",
    },
    {
      label: "Javobsiz",
      value: result.unanswered_count,
      icon: HelpCircle,
      tone: "text-warning bg-warning-soft",
    },
    {
      label: "Aniqlik",
      value: `${result.accuracy_percentage}%`,
      icon: Target,
      tone: "text-primary bg-primary-soft",
    },
    {
      label: "Sarflangan vaqt",
      value: formatDuration(result.time_spent_seconds),
      icon: Clock,
      tone: "text-primary bg-primary-soft",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Summary */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden card-surface p-6 sm:p-8"
      >
        <div className="orb orb-primary h-56 w-56 -top-24 -right-16 opacity-50" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-4 min-w-0">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {result.subject_name}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mt-1">
                {result.session_title}
              </h1>
            </div>

            <div
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-sm font-semibold ${
                passed
                  ? "bg-success-soft text-success border-success"
                  : "bg-danger-soft text-danger border-danger"
              }`}
            >
              {passed ? (
                <Award className="h-4 w-4" />
              ) : (
                <Target className="h-4 w-4" />
              )}
              {passed
                ? "Ajoyib natija! Bilimingiz mustahkam."
                : "Yaxshiroq natijaga erishish uchun yana urinib ko'ring."}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="btn btn-primary"
              >
                {retrying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                <span>{retrying ? "Yuklanmoqda..." : "Qayta ishlash"}</span>
              </button>
              <Link href="/" className="btn btn-secondary">
                <ArrowLeft className="h-4 w-4" />
                <span>Sessiyalarga qaytish</span>
              </Link>
            </div>
          </div>

          {/* Score ring */}
          <div className="relative shrink-0 mx-auto md:mx-0">
            <svg width="176" height="176" viewBox="0 0 176 176">
              <defs>
                <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="55%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#A78BFA" />
                </linearGradient>
              </defs>
              <circle
                cx="88"
                cy="88"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--border)"
                strokeWidth="13"
              />
              <motion.circle
                cx="88"
                cy="88"
                r={RING_RADIUS}
                fill="none"
                stroke="url(#scoreGrad)"
                strokeWidth="13"
                strokeLinecap="round"
                strokeDasharray={RING_CIRC}
                initial={{ strokeDashoffset: RING_CIRC }}
                animate={{ strokeDashoffset: RING_CIRC * (1 - score / 100) }}
                transition={{ duration: 1.3, ease: "easeOut" }}
                transform="rotate(-90 88 88)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className="text-4xl font-extrabold text-ink tabular-nums"
              >
                {score}%
              </motion.span>
              <span className="text-xs font-medium text-muted mt-0.5">
                Yakuniy natija
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.05 }}
            className="card-surface p-4 space-y-2"
          >
            <div
              className={`h-8 w-8 rounded-lg flex items-center justify-center ${stat.tone}`}
            >
              <stat.icon className="h-4 w-4" />
            </div>
            <p className="text-lg font-bold text-ink leading-none">
              {stat.value}
            </p>
            <p className="text-xs text-muted">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Review */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink">Savollar tahlili</h2>
          <span className="chip">
            {result.questions.length} ta savol
          </span>
        </div>

        {result.questions.map((q, idx) => {
          const status =
            q.is_correct === true
              ? { label: "To'g'ri", cls: "bg-success-soft text-success border-success", Icon: CheckCircle2 }
              : q.is_correct === false
                ? { label: "Noto'g'ri", cls: "bg-danger-soft text-danger border-danger", Icon: XCircle }
                : { label: "Javobsiz", cls: "bg-warning-soft text-warning border-warning", Icon: HelpCircle };

          return (
            <motion.div
              key={q.question_id}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              className="card-surface p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-bold text-ink leading-relaxed">
                  <span className="text-primary">{idx + 1}.</span> {q.text}
                </h3>
                <span
                  className={`chip shrink-0 !border ${status.cls}`}
                >
                  <status.Icon className="h-3.5 w-3.5" />
                  {status.label}
                </span>
              </div>

              <div className="space-y-2">
                {q.options.map((opt) => {
                  const isSelected = q.selected_option_id === opt.id;
                  const isCorrect = q.correct_option_id === opt.id;
                  let cls = "border-line bg-card-2 text-muted";
                  if (isCorrect)
                    cls = "border-success bg-success-soft text-ink font-medium";
                  else if (isSelected && !isCorrect)
                    cls = "border-danger bg-danger-soft text-ink font-medium";
                  return (
                    <div
                      key={opt.id}
                      className={`px-4 py-2.5 rounded-xl border text-sm flex items-center justify-between gap-2 ${cls}`}
                    >
                      <span>{opt.text}</span>
                      {isCorrect && (
                        <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                      )}
                      {isSelected && !isCorrect && (
                        <XCircle className="h-4 w-4 text-danger shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <p className="text-xs sm:text-sm text-ink bg-primary-soft border border-line rounded-xl p-3 leading-relaxed">
                  <span className="font-semibold text-primary">Izoh: </span>
                  {q.explanation}
                </p>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
