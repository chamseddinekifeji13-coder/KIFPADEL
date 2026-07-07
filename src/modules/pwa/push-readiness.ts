/**
 * Préparation notifications Web Push (non implémentées).
 *
 * Prérequis iOS 16.4+ :
 * - PWA installée sur l'écran d'accueil (standalone)
 * - HTTPS
 * - Service worker actif
 * - Permission demandée après un geste utilisateur explicite
 *
 * Usage futur :
 * ```ts
 * import { isPushEnvironmentReady, subscribeToPush } from "@/modules/pwa/push-readiness";
 * if (await isPushEnvironmentReady()) {
 *   const sub = await subscribeToPush(registration);
 * }
 * ```
 */

export type PushReadinessIssue =
  | "unsupported"
  | "insecure"
  | "no_service_worker"
  | "not_standalone_ios"
  | "permission_denied";

export type PushReadinessResult =
  | { ready: true }
  | { ready: false; issue: PushReadinessIssue };

function isSecureContext(): boolean {
  return typeof window !== "undefined" && window.isSecureContext;
}

export function isStandaloneIosPwa(): boolean {
  if (typeof window === "undefined") return false;
  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIos) return true;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export async function getPushReadiness(): Promise<PushReadinessResult> {
  if (typeof window === "undefined") {
    return { ready: false, issue: "unsupported" };
  }

  if (!("Notification" in window) || !("PushManager" in window)) {
    return { ready: false, issue: "unsupported" };
  }

  if (!isSecureContext()) {
    return { ready: false, issue: "insecure" };
  }

  if (!("serviceWorker" in navigator)) {
    return { ready: false, issue: "no_service_worker" };
  }

  if (!isStandaloneIosPwa()) {
    return { ready: false, issue: "not_standalone_ios" };
  }

  if (Notification.permission === "denied") {
    return { ready: false, issue: "permission_denied" };
  }

  return { ready: true };
}

export async function isPushEnvironmentReady(): Promise<boolean> {
  const result = await getPushReadiness();
  return result.ready;
}

/**
 * Stub — brancher ici l'enregistrement serveur (VAPID) quand le backend sera prêt.
 */
export async function subscribeToPush(
  registration: ServiceWorkerRegistration,
): Promise<PushSubscription | null> {
  const readiness = await getPushReadiness();
  if (!readiness.ready) {
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return null;
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    console.info("[push-readiness] NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY non configurée.");
    return null;
  }

  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
  });
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}
