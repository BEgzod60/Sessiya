"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  FileText,
  FlaskConical,
  Globe,
  GraduationCap,
  Laptop,
  Sparkles,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import PromoCountdown from "@/components/PromoCountdown";
import type { Subject } from "@/types";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  BookOpen,
  Calculator,
  FlaskConical,
  Globe,
  Laptop,
  FileText,
  GraduationCap,
};

const featureIcons = [Zap, Clock, CheckCircle2, Sparkles];

export default function HomePage() {
  const { t } = useApp();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSubjects()
      .then(setSubjects)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const scrollToSubjects = () => {
    document.getElementById("subjects-section")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  const features = [
    { title: t.f1Title, desc: t.f1Desc },
    { title: t.f2Title, desc: t.f2Desc },
    { title: t.f3Title, desc: t.f3Desc },
    { title: t.f4Title, desc: t.f4Desc },
  ];

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 bg-[url('/main-bg.png')] bg-cover bg-center bg-no-repeat"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-white/60 dark:bg-[#11111f]/75"
        aria-hidden="true"
      />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-16">
      {/* Promo ad */}
      <PromoCountdown variant="card" />
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-4xl border border-line bg-card shadow-card"
      >
        <div className="orb orb-primary h-64 w-64 -top-16 -right-10 animate-pulse-glow" />
        <div className="orb orb-accent h-52 w-52 bottom-0 left-1/3 animate-float" />
        <div className="relative grid lg:grid-cols-2 gap-10 p-8 sm:p-12 lg:p-14 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-soft text-primary text-xs font-semibold border border-line">
              <Sparkles className="h-3.5 w-3.5" />
              {t.badge}
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-ink leading-[1.12]">
              {t.heroTitle1}
              <span className="gradient-text">Students Test</span>
              {t.heroTitle2}
            </h1>
            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
              {t.heroDesc}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                onClick={scrollToSubjects}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn btn-primary text-[15px] px-6 py-3.5"
              >
                <span>{t.startTest}</span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>
              {!loading && !error && (
                <span className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-muted">
                  <span className="h-2 w-2 rounded-full bg-success" />
                  {subjects.length} {t.subjects.toLowerCase()}
                </span>
              )}
            </div>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3">
            {features.map((item, i) => {
              const Icon = featureIcons[i] ?? Sparkles;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.07 }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl border border-line bg-card-2 p-4 shadow-soft"
                >
                  <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center mb-3">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-muted mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* Subjects */}
      <section id="subjects-section" className="space-y-6 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-ink">{t.subjectsTitle}</h2>
            <p className="text-sm text-muted mt-1">{t.subjectsDesc}</p>
          </div>
          {subjects.length > 0 && (
            <span className="chip">
              <BookOpen className="h-3.5 w-3.5" />
              {subjects.length} {t.subjects.toLowerCase()}
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-surface p-6 space-y-4">
                <div className="skeleton h-12 w-12 rounded-2xl" />
                <div className="skeleton h-5 w-1/2" />
                <div className="skeleton h-4 w-3/4" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="card-surface p-10 text-center space-y-2">
            <p className="text-danger font-semibold">{error}</p>
            <p className="text-sm text-muted">
              {t.backendError}
            </p>
          </div>
        ) : subjects.length === 0 ? (
          <div className="card-surface p-12 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mx-auto">
              <BookOpen className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-ink">{t.noSubjects}</h3>
              <p className="text-sm text-muted max-w-md mx-auto">
                {t.noSubjectsDesc}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {subjects.map((subject, idx) => {
              const IconComp = iconMap[subject.icon || "BookOpen"] || BookOpen;
              return (
                <motion.div
                  key={subject.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  whileHover={{ y: -4 }}
                  className="h-full"
                >
                  <Link
                    href={`/subjects/${subject.id}`}
                    className="group card-surface p-6 flex flex-col justify-between h-full hover:border-line-strong hover:shadow-glow"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary-soft-2 to-primary-soft text-primary flex items-center justify-center border border-line transition-transform group-hover:scale-105">
                          <IconComp className="h-6 w-6" />
                        </div>
                        <span className="chip">
                          {subject.session_count} {t.sessionsCount}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-ink group-hover:text-primary transition-colors">
                          {subject.name}
                        </h3>
                        {subject.description && (
                          <p className="text-sm text-muted mt-1 line-clamp-2 leading-relaxed">
                            {subject.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="pt-5 mt-5 border-t border-line flex items-center justify-between text-sm font-semibold text-primary">
                      <span>{t.viewSessions}</span>
                      <span className="h-8 w-8 rounded-xl bg-primary-soft flex items-center justify-center transition-transform group-hover:translate-x-1">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
