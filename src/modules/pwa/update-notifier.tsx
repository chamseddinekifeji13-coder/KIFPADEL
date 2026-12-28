"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import fr from "@/i18n/locales/fr/player.json";
import en from "@/i18n/locales/en/player.json";
import { activateUpdateAndReload, CHECK_UPDATE_EVENT, isNewAppVersion, isSensitiveUpdatePath, observeWorkerUpdate, UPDATE_STATUS_EVENT, type UpdateStatus } from "@/lib/pwa/update-policy";

export function PwaUpdateNotifier() {
  const pathname = usePathname() ?? "/fr";
  const l = pathname.startsWith("/en") ? en : fr;
  const [available, setAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const dirty = useRef(false);
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const knownUpdate = useRef(false);
  const applying = useRef(false);

  useEffect(() => {
    let alive = true;
    let checking = false;
    let hadController = Boolean(navigator.serviceWorker?.controller);
    let stopObserver: (() => void) | undefined;
    let tracked: ServiceWorkerRegistration | undefined;
    let observerEpoch = 0;
    const controller = new AbortController();
    const status = (value: UpdateStatus) => window.dispatchEvent(new CustomEvent(UPDATE_STATUS_EVENT, { detail: value }));
    const markAvailable = () => {
      if (!alive) return;
      knownUpdate.current = true;
      setAvailable(true);
      status("available");
    };
    const attach = async () => {
      if (!("serviceWorker" in navigator)) return;
      const epoch = ++observerEpoch;
      const found = await navigator.serviceWorker.getRegistration();
      if (!alive || epoch !== observerEpoch || !found) return;
      registration.current = found;
      if (tracked !== found) { stopObserver?.(); tracked = found; stopObserver = observeWorkerUpdate(found, markAvailable); }
    };
    const check = async (manual: boolean) => {
      if (checking || (!manual && document.visibilityState === "hidden")) return;
      checking = true;
      if (manual) { setDismissed(false); setFailed(false); status("checking"); }
      try {
        // Also discovers a registration created after this component mounted.
        await attach().catch(() => undefined);
        void registration.current?.update().catch(() => undefined);
        const response = await fetch("/api/app-version", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("VERSION_UNAVAILABLE");
        const data: unknown = await response.json();
        if (!data || typeof data !== "object" || typeof (data as { version?: unknown }).version !== "string" || !(data as {version: string}).version.trim()) throw new Error("INVALID_VERSION");
        if (!alive) return;
        if (isNewAppVersion(process.env.NEXT_PUBLIC_APP_BUILD_ID, data)) markAvailable();
        else if (manual) status(knownUpdate.current ? "available" : "current");
      } catch {
        if (alive && manual) status(knownUpdate.current ? "available" : "failed");
      } finally { checking = false; }
    };
    const onInput = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input,textarea,select,[contenteditable=true]")) dirty.current = true;
    };
    const onControllerChange = () => {
      // Another tab, or an older auto-activating worker, may take control.
      // Never reload this tab from that event. Only the click handler can reload.
      if (!hadController) { hadController = true; return; }
      if (!applying.current) markAvailable();
    };
    const manual = () => void check(true);
    const focus = () => void check(false);
    void check(false);
    const timer = window.setInterval(focus, 5 * 60 * 1000);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    window.addEventListener(CHECK_UPDATE_EVENT, manual);
    window.addEventListener("focus", focus);
    navigator.serviceWorker?.addEventListener("controllerchange", onControllerChange);
    return () => {
      alive = false; controller.abort(); clearInterval(timer); stopObserver?.();
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
      window.removeEventListener(CHECK_UPDATE_EVENT, manual);
      window.removeEventListener("focus", focus);
      navigator.serviceWorker?.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (!available || dismissed) return null;
  return <aside role="status" className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[100] mx-auto max-w-lg space-y-3 rounded-2xl border border-border bg-surface p-4 text-foreground shadow-premium">
    <p className="font-bold">{l.appUpdateAvailable}</p>
    <p className="text-sm">{l.appUpdateHint}</p>
    {failed ? <p role="alert" className="text-sm">{l.appUpdateFailed}</p> : null}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} className="min-h-11 rounded-xl bg-gold px-4 text-sm font-bold text-black disabled:opacity-50" onClick={async () => {
        if (dirty.current || isSensitiveUpdatePath(pathname)) {
          if (!window.confirm(l.appUpdateConfirm)) return;
        }
        setPending(true); setFailed(false); applying.current = true;
        try { await activateUpdateAndReload(registration.current, () => window.location.reload()); }
        catch { applying.current = false; setPending(false); setFailed(true); }
      }}>{pending ? l.appUpdateApplying : l.appUpdateReload}</button>
      <button type="button" disabled={pending} className="min-h-11 rounded-xl border border-border px-4 text-sm" onClick={() => setDismissed(true)}>{l.appUpdateLater}</button>
    </div>
  </aside>;
}
