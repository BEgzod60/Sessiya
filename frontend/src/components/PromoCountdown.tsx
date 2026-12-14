"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Megaphone, Play } from "lucide-react";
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
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-primary-soft to-card shadow-card p-6 sm:p-8">
        <div className="orb orb-primary h-40 w-40 -top-10 -right-10 animate-pulse-glow" />
        <div className="relative space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary-soft text-primary text-xs font-semibold border border-line">
            <Megaphone className="h-3.5 w-3.5" />
            Reklama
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
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card-2 border border-line text-sm font-semibold text-ink">
              <Clock className="h-4 w-4 text-primary" />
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
      </section>
    );
  }

  return (
    <div className="w-full bg-gradient-to-r from-primary via-brand-600 to-brand-700 text-white shadow-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Megaphone className="h-4 w-4 shrink-0" />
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
        <Link
          href={subjectHref}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-semibold transition-colors shrink-0"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Testni boshlash
        </Link>
      </div>
    </div>
  );
}