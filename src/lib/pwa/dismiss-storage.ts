const DISMISS_KEY = "kifpadel-ios-install-dismissed";
const DISMISS_DAYS = 7;

export function isIosInstallBannerDismissed(): boolean {
  if (typeof window === "undefined") {
    return true;
  }

  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) {
      return false;
    }
    const dismissedAt = Number.parseInt(raw, 10);
    if (!Number.isFinite(dismissedAt)) {
      return false;
    }
    const elapsedMs = Date.now() - dismissedAt;
    return elapsedMs < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function dismissIosInstallBanner(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore quota / private mode
  }
}
