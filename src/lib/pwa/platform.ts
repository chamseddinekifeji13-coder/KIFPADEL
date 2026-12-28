export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

export function isIosSafariBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  if (!isIosDevice() || isStandaloneDisplay()) {
    return false;
  }
  const ua = navigator.userAgent;
  // Exclut Chrome/Firefox/Edge iOS (CriOS, FxiOS, EdgiOS) — installation PWA fiable sur Safari.
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function isBeforeInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  return "prompt" in event && typeof (event as BeforeInstallPromptEvent).prompt === "function";
}

export type IosInstallContext = "safari" | "embedded" | "other";
/** Best-effort only: in-app user agents can change or look identical to Safari. */
export function iosInstallContext(userAgent: string): IosInstallContext {
  if (/FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|TikTok|Bytedance/i.test(userAgent)) return "embedded";
  if (/Safari/i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent)) return "safari";
  return "other";
}

/** Share only the public locale home, never auth tokens, private routes or query strings. */
export function iosInstallAddress(origin: string, pathname: string): string {
  return `${origin}/${/^\/en(?:\/|$)/.test(pathname) ? "en" : "fr"}`;
}
