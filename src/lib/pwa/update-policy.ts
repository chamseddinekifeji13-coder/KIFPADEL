export const CHECK_UPDATE_EVENT = "kifpadel:check-update";
export const UPDATE_STATUS_EVENT = "kifpadel:update-status";
export type UpdateStatus = "checking" | "current" | "available" | "failed";

export function isSensitiveUpdatePath(path: string): boolean {
  return /^\/(fr|en)\/(?:auth|book|bookings|matches|messages|onboarding)(?:\/|$)/.test(path) ||
    /^\/(fr|en)\/profile\/(?:edit|verify-phone|wallet)(?:\/|$)/.test(path);
}
export function isNewAppVersion(current: string | undefined, response: unknown): boolean {
  if (!current || !response || typeof response !== "object") return false;
  const version = (response as { version?: unknown }).version;
  return typeof version === "string" && version.length > 0 && version !== current;
}

/** Observes an existing OR newly installed update; never activates or reloads. */
export function observeWorkerUpdate(registration: ServiceWorkerRegistration, onAvailable: () => void): () => void {
  const workers = new Set<ServiceWorker>();
  const inspect = (worker: ServiceWorker) => {
    if (worker.state === "installed" && navigator.serviceWorker.controller) onAvailable();
  };
  const onState = (event: Event) => inspect(event.target as ServiceWorker);
  const track = () => {
    const worker = registration.installing;
    if (!worker || workers.has(worker)) return;
    workers.add(worker);
    worker.addEventListener("statechange", onState);
    inspect(worker);
  };
  if (registration.waiting && navigator.serviceWorker.controller) onAvailable();
  track();
  registration.addEventListener("updatefound", track);
  return () => {
    registration.removeEventListener("updatefound", track);
    workers.forEach(worker => worker.removeEventListener("statechange", onState));
  };
}

/** Only invoked after a deliberate click (and any required confirmation). */
export async function activateUpdateAndReload(registration: ServiceWorkerRegistration | undefined, reload: () => void): Promise<void> {
  const worker = registration?.waiting;
  if (!worker) { reload(); return; }
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); navigator.serviceWorker.removeEventListener("controllerchange", changed); };
    const changed = () => { cleanup(); resolve(); };
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    const timer = setTimeout(() => { cleanup(); reject(new Error("UPDATE_TIMEOUT")); }, 10000);
    try { worker.postMessage({ type: "SKIP_WAITING" }); }
    catch (error) { cleanup(); reject(error); }
  });
  reload();
}
