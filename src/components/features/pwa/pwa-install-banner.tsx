"use client";

import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";

import { IosInstallGuide } from "@/components/features/pwa/ios-install-guide";
import { cn } from "@/lib/utils/cn";
import {
  dismissIosInstallBanner,
  isIosInstallBannerDismissed,
} from "@/lib/pwa/dismiss-storage";
import { isIosDevice, isStandaloneDisplay } from "@/lib/pwa/platform";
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
    if (!isIosDevice() || isStandaloneDisplay() || isIosInstallBannerDismissed()) {
      return;
    }
    const hideInstalled = () => {
      if (isStandaloneDisplay()) { setVisible(false); setIosGuideOpen(false); }
    };
    const mode = window.matchMedia("(display-mode: standalone)");
    mode.addEventListener("change",hideInstalled);
    window.addEventListener("pageshow",hideInstalled);
    const timer = window.setTimeout(() => { if (!isStandaloneDisplay()) setVisible(true); }, 2500);
    return () => { window.clearTimeout(timer);mode.removeEventListener("change",hideInstalled);window.removeEventListener("pageshow",hideInstalled); };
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
            {labels.installAppIosCta}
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

      <IosInstallGuide open={iosGuideOpen} onClose={() => {
        setIosGuideOpen(false);
        dismiss();
      }} labels={labels} />
    </>
  );
}
