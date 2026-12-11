"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Service worker registration failed silently
      });
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 rounded-2xl bg-card border border-line shadow-card p-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
          <Download className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">
            Ilovani o&apos;rnatish
          </p>
          <p className="text-xs text-muted">
            Students Test ilovasini telefonga o&apos;rnating
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-strong text-on-primary text-xs font-semibold transition"
        >
          O&apos;rnatish
        </button>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Yopish"
          className="p-1.5 rounded-lg text-faint hover:text-ink hover:bg-primary-soft"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
