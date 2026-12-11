"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calculator, Delete, X } from "lucide-react";

export function CalculatorWidget() {
  const [open, setOpen] = useState(false);
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState<string | null>(null);

  const append = (val: string) => {
    setResult(null);
    setExpr((prev) => prev + val);
  };

  const clear = () => {
    setExpr("");
    setResult(null);
  };

  const backspace = () => {
    setResult(null);
    setExpr((prev) => prev.slice(0, -1));
  };

  const calculate = () => {
    try {
      const sanitized = expr.replace(/[^0-9+\-*/().%]/g, "");
      if (!sanitized) return;
      // eslint-disable-next-line no-new-func
      const val = Function(`"use strict"; return (${sanitized})`)();
      setResult(String(Number.isFinite(val) ? Number(val.toFixed(6)) : "Xato"));
    } catch {
      setResult("Xato");
    }
  };

  const buttons = [
    "7", "8", "9", "/",
    "4", "5", "6", "*",
    "1", "2", "3", "-",
    "0", ".", "(", "+",
    ")", "%",
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-card hover:bg-card-2 text-ink text-sm font-semibold transition"
      >
        <Calculator className="h-4 w-4 text-primary" />
        <span className="hidden sm:inline">Kalkulyator</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            className="fixed bottom-5 right-5 z-50 w-72 rounded-2xl bg-card border border-line shadow-card p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <Calculator className="h-4 w-4 text-primary" />
                <span>Kalkulyator</span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-faint hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-card-2 p-3 text-right space-y-1">
              <div className="text-xs text-muted truncate min-h-[16px]">
                {expr || "0"}
              </div>
              <div className="text-xl font-extrabold text-ink truncate">
                {result !== null ? result : expr || "0"}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                onClick={clear}
                className="col-span-2 py-2 rounded-xl bg-danger-soft text-danger text-sm font-bold hover:opacity-80"
              >
                C
              </button>
              <button
                onClick={backspace}
                className="py-2 rounded-xl bg-card-2 text-ink flex items-center justify-center hover:bg-primary-soft"
              >
                <Delete className="h-4 w-4" />
              </button>
              <button
                onClick={calculate}
                className="py-2 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-strong"
              >
                =
              </button>
              {buttons.map((b) => (
                <button
                  key={b}
                  onClick={() => append(b)}
                  className="py-2 rounded-xl bg-card-2 hover:bg-primary-soft text-ink text-sm font-semibold border border-line"
                >
                  {b}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
