"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, Megaphone, Play, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Subject } from "@/types";

// Session start: 7 days after 2026-12-14, midnight Uzbekistan time (UTC+5).
const TARGET_MS = new Date("2026-12-21T00:00:00+05:00").getTime();

function remainingParts(ms: number) {
  if (ms <= 0) return null;
  const total = Math.floor(ms / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    mins: Math.floor((total % 3600) / 60),
    secs: total % 60,
  };
}

type PromoCountdownProps = {
  variant?: "bar" | "card";
};

export default function PromoCountdown({ variant = "bar" }: PromoCountdownProps) {
  const [remaining, setRemaining] = useState<number>(TARGET_MS - Date.now());
  const [subjectHref, setSubjectHref] = useState<string>("/#subjects-section");
  const [open, setOpen] = useState<boolean>(true);

  useEffect(() => {
    api
      .getSubjects()
      .then((subs: Subject[]) => {
        const found = subs.find((s) => {
          const n = (s.name || "").toLowerCase();
          return n.includes("o'zbek") && n.includes("tarix");
        });
        if (found) setSubjectHref(`/subjects/${found.id}`);
      })
      .catch(() => {});

    const id = setInterval(() => setRemaining(TARGET_MS - Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const parts = remainingParts(remaining);
  const started = remaining <= 0;
  const countdownText = started
    ? "Sessiya boshlandi! Testni ishlashni boshlang."
    : parts
    ? `${parts.days} kun ${parts.hours} soat ${parts.mins} daqiqa ${parts.secs} soniya`
    : "Sessiya boshlandi! Testni ishlashni boshlang.";

  if (variant === "card") {
    return (
      <motion.section
        initial={{ opacity: 0, y: -24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative overflow-hidden rounded-3xl border p-6 sm:p-8 shadow-card
          bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 border-amber-200
          dark:bg-gradient-to-br dark:from-violet-950 dark:via-indigo-950 dark:to-blue-950 dark:border-violet-800"
      >
        <div className="orb orb-primary h-40 w-40 -top-10 -right-10 animate-pulse-glow" />
        <div className="relative space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border
            bg-gradient-to-r from-red-100 to-yellow-100 text-red-700 border-red-200
            dark:bg-violet-900/60 dark:text-violet-200 dark:border-violet-700">
            <Megaphone className="h-3.5 w-3.5" />
            Eslatma
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-ink">
            O&apos;zbekiston Yangi tarixi — 1-sessiya
          </h2>
          <p className="text-sm text-muted leading-relaxed max-w-2xl">
            {started
              ? "Sessiya boshlandi! Testni ishlashni boshlang va bilimingizni sinab ko'ring."
              : "Sessiya boshlanishiga yaqin qoldi. Testni esda tuting va tayyorlaning."}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold
              bg-white/70 border-amber-200 text-ink
              dark:bg-white/5 dark:border-violet-700 dark:text-violet-100">
              <Clock className="h-4 w-4 text-amber-600 dark:text-violet-300" />
              {started ? "Boshlandi" : `Qoldi: ${countdownText}`}
            </div>
            <Link
              href={subjectHref}
              className="btn btn-primary text-sm px-5 py-2.5"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Testni boshlash</span>
            </Link>
          </div>
        </div>
      </motion.section>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="promo-bar"
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="w-full text-white shadow-lg
            bg-gradient-to-r from-red-500 via-orange-500 to-yellow-400
            dark:from-violet-700 dark:via-indigo-700 dark:to-blue-700
            dark:shadow-[0_10px_34px_-10px_rgba(139,92,246,0.7)]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Megaphone className="h-4 w-4 shrink-0 animate-pulse" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  O&apos;zbekiston Yangi tarixi — 1-sessiya
                </p>
                <p className="text-xs opacity-95 flex items-center gap-1.5">
                  <Clock className="h-3 w-3 shrink-0" />
                  {started
                    ? "Sessiya boshlandi! Testni ishlashni boshlang."
                    : `Sessiya boshlanishiga ${countdownText} qoldi`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={subjectHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/25 hover:bg-white/35 text-xs font-semibold transition-colors"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Testni boshlash
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Eslatmani yopish"
                className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-white/20 hover:bg-white/35 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
