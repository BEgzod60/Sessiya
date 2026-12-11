"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  GraduationCap,
  Home,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";

const languages: Lang[] = ["uz", "ru", "en"];

export function Navbar() {
  const { lang, setLang, theme, toggleTheme, t } = useApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/", label: t.home, icon: Home },
    { href: "/#subjects-section", label: t.subjects, icon: BookOpen },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 glass-nav">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 text-white flex items-center justify-center shadow-glow transition-transform group-hover:scale-105">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div className="leading-none">
            <span className="text-lg font-bold tracking-tight text-ink">
              Students <span className="gradient-text">Test</span>
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {links.slice(0, 2).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                isActive(link.href)
                  ? "text-primary bg-primary-soft"
                  : "text-muted hover:text-ink hover:bg-primary-soft"
              }`}
            >
              <link.icon className="h-4 w-4" />
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Language */}
          <div className="hidden sm:inline-flex items-center rounded-xl bg-card-2 border border-line p-1">
            {languages.map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-label={`Language ${l}`}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase transition-colors ${
                  lang === l
                    ? "bg-surface text-primary shadow-soft"
                    : "text-muted hover:text-ink"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* Theme */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="relative h-10 w-10 rounded-xl border border-line bg-card text-muted hover:text-primary hover:border-line-strong transition-colors flex items-center justify-center overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ y: 14, opacity: 0, rotate: -30 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                exit={{ y: -14, opacity: 0, rotate: 30 }}
                transition={{ duration: 0.2 }}
                className="flex items-center justify-center"
              >
                {theme === "dark" ? (
                  <Sun className="h-[18px] w-[18px] text-amber-400" />
                ) : (
                  <Moon className="h-[18px] w-[18px]" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>



          {/* Mobile toggle */}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? t.close : t.menu}
            aria-expanded={open}
            className="md:hidden h-10 w-10 rounded-xl border border-line bg-card text-ink flex items-center justify-center"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="md:hidden overflow-hidden border-t border-line bg-surface backdrop-blur"
          >
            <div className="px-4 py-4 space-y-3">
              <div className="grid gap-1.5">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                      isActive(link.href) && link.href !== "/#subjects-section"
                        ? "bg-primary-soft text-primary"
                        : "text-muted hover:bg-primary-soft hover:text-ink"
                    }`}
                  >
                    <link.icon className="h-4 w-4" />
                    {link.label}
                  </Link>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-line">
                <span className="text-xs font-semibold uppercase tracking-wider text-faint">
                  {t.language}
                </span>
                <div className="inline-flex items-center rounded-xl bg-card-2 border border-line p-1">
                  {languages.map((l) => (
                    <button
                      key={l}
                      onClick={() => setLang(l)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors ${
                        lang === l
                          ? "bg-surface text-primary shadow-soft"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
