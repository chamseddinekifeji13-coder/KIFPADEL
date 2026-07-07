"use client";

import { useEffect, useState } from "react";
import { Share, Smartphone, SquarePlus, X } from "lucide-react";

import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils/cn";
import {
  dismissIosInstallBanner,
  isIosInstallBannerDismissed,
} from "@/lib/pwa/dismiss-storage";
import { isIosSafariBrowser, isStandaloneDisplay } from "@/lib/pwa/platform";
import type { PwaInstallLabels } from "@/components/features/pwa/pwa-install-panel";

type Props = {
  labels: PwaInstallLabels & {
    installAppBannerLater: string;
  };
  className?: string;
};

export function PwaInstallBanner({ labels, className }: Props) {
  const [visible, setVisible] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    if (!isIosSafariBrowser() || isStandaloneDisplay() || isIosInstallBannerDismissed()) {
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 2500);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) {
    return null;
  }

  const dismiss = () => {
    dismissIosInstallBanner();
    setVisible(false);
  };

  return (
    <>
      <div
        role="region"
        aria-label={labels.installAppTitle}
        className={cn(
          "fixed inset-x-3 z-[60] mx-auto max-w-lg rounded-2xl border border-[var(--gold)]/30 bg-[var(--surface)] p-4 shadow-premium",
          "bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))]",
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--gold)]/15 text-[var(--gold)]">
            <Smartphone className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-bold text-foreground">{labels.installAppTitle}</p>
            <p className="text-xs text-[var(--foreground-muted)]">{labels.installAppSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="tap-target -mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--foreground-muted)]"
            aria-label={labels.installAppBannerLater}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setIosGuideOpen(true)}
            className="tap-target min-h-11 flex-1 rounded-xl bg-[var(--gold)] px-3 text-sm font-bold text-white"
          >
            {labels.installAppCta}
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="tap-target min-h-11 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--foreground-muted)]"
          >
            {labels.installAppBannerLater}
          </button>
        </div>
      </div>

      <Dialog isOpen={iosGuideOpen} onClose={() => setIosGuideOpen(false)} title={labels.installAppIosTitle}>
        <ol className="space-y-4 text-sm text-slate-200">
          <li className="flex gap-3">
            <Share className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gold)]" aria-hidden />
            <span>{labels.installAppIosStep1}</span>
          </li>
          <li className="flex gap-3">
            <SquarePlus className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gold)]" aria-hidden />
            <span>{labels.installAppIosStep2}</span>
          </li>
          <li className="flex gap-3">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gold)]" aria-hidden />
            <span>{labels.installAppIosStep3}</span>
          </li>
        </ol>
        <button
          type="button"
          onClick={() => {
            setIosGuideOpen(false);
            dismiss();
          }}
          className="tap-target mt-6 w-full min-h-11 rounded-xl border border-white/15 bg-slate-100 text-sm font-bold text-foreground touch-manipulation"
        >
          {labels.installAppClose}
        </button>
      </Dialog>
    </>
  );
}
