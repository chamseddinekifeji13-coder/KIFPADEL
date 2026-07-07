"use client";

import { useEffect, useState } from "react";

export function PwaUpdateNotifier() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    const onControllerChange = () => {
      window.location.reload();
    };

    const trackRegistration = (registration: ServiceWorkerRegistration) => {
      if (registration.waiting) {
        setWaitingWorker(registration.waiting);
      }

      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) {
          return;
        }

        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            setWaitingWorker(registration.waiting ?? installing);
          }
        });
      });
    };

    void navigator.serviceWorker.getRegistration().then((registration) => {
      if (registration) {
        trackRegistration(registration);
      }
    });

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (!waitingWorker) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[100] mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-premium"
    >
      <p className="text-sm font-medium text-foreground">Une mise à jour est disponible.</p>
      <button
        type="button"
        className="tap-target shrink-0 rounded-xl bg-[var(--gold)] px-3 py-2 text-xs font-bold text-white"
        onClick={() => {
          waitingWorker.postMessage({ type: "SKIP_WAITING" });
        }}
      >
        Actualiser
      </button>
    </div>
  );
}
