"use client";

import { useEffect } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isStandaloneDisplay } from "@/lib/pwa/platform";

/**
 * En PWA iOS standalone, rafraîchit la session Supabase au retour en premier plan
 * pour limiter les déconnexions après mise en arrière-plan.
 */
export function PwaSessionGuard() {
  useEffect(() => {
    if (!isStandaloneDisplay()) {
      return;
    }

    const supabase = createSupabaseBrowserClient();

    const onVisible = () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      void supabase.auth.getSession().catch(() => {
        // silencieux — le middleware serveur gère le refresh cookie
      });
    };

    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return null;
}
