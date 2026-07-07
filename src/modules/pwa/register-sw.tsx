"use client";

import { useEffect } from "react";
import { isIosDevice, isStandaloneDisplay } from "@/lib/pwa/platform";
import { ACTIVE_CACHE_PREFIX } from "@/modules/pwa/constants";

export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    // iOS Safari (onglet) : le SW peut gêner navigation/touches ; actif en PWA installée.
    if (isIosDevice() && !isStandaloneDisplay()) {
      return;
    }

    void (async () => {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("kifpadel-static-") && key !== ACTIVE_CACHE_PREFIX,
            )
            .map((key) => caches.delete(key)),
        );
      }

      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    })().catch(() => {
      // Keep registration failure silent for MVP UX.
    });
  }, []);

  return null;
}
