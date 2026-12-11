"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  FileQuestion,
  Loader2,
  Play,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import type { SubjectDetail } from "@/types";

export default function SubjectSessionsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useApp();
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    api
      .getSubject(Number(params.id))
      .then(setSubject)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [params?.id]);

  const handleStart = async (sessionId: number) => {
    try {
      setStartingId(sessionId);
      const attempt = await api.startAttempt(sessionId);
      router.push(`/test/${attempt.attempt_id}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Testni boshlashda xatolik");
      setStartingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="skeleton h-8 w-40 rounded-lg" />
        <div className="skeleton h-32 rounded-3xl" />
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !subject) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <div className="h-14 w-14 rounded-2xl bg-danger-soft text-danger flex items-center justify-center mx-auto">
          <FileQuestion className="h-7 w-7" />
        </div>
        <p className="text-danger font-semibold">{error || "Fan topilmadi"}</p>
        <Link href="/" className="btn btn-secondary text-sm inline-flex">
          <ArrowLeft className="h-4 w-4" />
          Bosh sahifaga qaytish
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-primary transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.allSubjects}</span>
      </Link>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-line bg-card p-7 sm:p-9 shadow-card"
      >
        <div className="orb orb-primary h-40 w-40 -top-16 right-0 opacity-50" />
        <div className="relative flex items-start gap-4 sm:gap-5">
          <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-glow shrink-0">
            <BookOpen className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              {subject.name}
            </h1>
            {subject.description && (
              <p className="text-muted leading-relaxed">{subject.description}</p>
            )}
            <span className="chip mt-1">
              {subject.sessions.length} {t.sessionsCount}
            </span>
          </div>
        </div>
      </motion.section>

      {subject.sessions.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mx-auto">
            <BookOpen className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-ink">
              Test sessiyalari mavjud emas
            </h3>
            <p className="text-sm text-muted">
              Ushbu fan uchun hali nashr qilingan test sessiyalari yo&apos;q.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {subject.sessions.map((session, idx) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className="card-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-line-strong hover:shadow-glow"
            >
              <div className="space-y-2.5 min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="h-9 w-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <FileQuestion className="h-[18px] w-[18px]" />
                  </span>
                  <h2 className="text-lg font-bold text-ink">{session.title}</h2>
                </div>
                {session.description && (
                  <p className="text-sm text-muted leading-relaxed">
                    {session.description}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip">
                    <FileQuestion className="h-3.5 w-3.5 text-primary" />
                    {session.question_count} {t.questionsCount}
                  </span>
                  <span className="chip">
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    {session.duration_minutes} {t.minutes}
                  </span>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleStart(session.id)}
                disabled={
                  startingId === session.id || session.question_count === 0
                }
                className="btn btn-primary shrink-0 self-start sm:self-auto"
              >
                {startingId === session.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
                <span>
                  {startingId === session.id
                    ? "Yuklanmoqda..."
                    : t.startTest}
                </span>
                {startingId !== session.id &&
                  session.question_count !== 0 && (
                    <ArrowRight className="h-4 w-4" />
                  )}
              </motion.button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
