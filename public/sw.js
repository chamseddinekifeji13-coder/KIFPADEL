/**
 * Kifpadel PWA service worker (v14)
 *
 * Stratégie de cache :
 * - Cache-first : icônes, manifest, chunks /_next/static, offline.html, pwa-boot.html
 * - Network-first (accueil /fr|/en uniquement) : HTML SSR jamais mis en cache
 * - Pas d'interception : auth, profil, club, admin, réservation, wallet, API, RSC
 *
 * Booking / paiement restent online-first (aucune mise en cache des disponibilités).
 */

const CACHE_NAME = "kifpadel-static-v14";
const NETWORK_TIMEOUT_MS = 8000;
const BOOT_RETRY_HEADER = "X-Kifpadel-Boot-Retry";

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/pwa-boot.html",
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon-maskable-512.png",
];

const SENSITIVE_SEGMENTS = new Set([
  "auth",
  "profile",
  "messages",
  "onboarding",
  "admin",
  "club",
  "book",
  "bookings",
  "wallet",
  "matches",
  "invite",
]);

function isLocalDevHost(url) {
  return url.hostname === "localhost" || url.hostname === "127.0.0.1";
}

function normalizePathname(pathname) {
  const trimmed = pathname.replace(/\/$/, "");
  return trimmed || "/";
}

function isShellHomePath(pathname) {
  const normalized = normalizePathname(pathname);
  return normalized === "/fr" || normalized === "/en";
}

function isSensitivePath(pathname) {
  if (pathname.startsWith("/api/")) {
    return true;
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return false;
  }

  const localeOffset = segments[0] === "fr" || segments[0] === "en" ? 1 : 0;
  const segment = segments[localeOffset];
  return segment ? SENSITIVE_SEGMENTS.has(segment) : false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  // An existing client decides when to activate the update.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("kifpadel-static-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  if (isLocalDevHost(requestUrl)) {
    return;
  }

  if (event.request.mode === "navigate") {
    const pathname = requestUrl.pathname;
    if (isSensitivePath(pathname)) {
      return;
    }
    if (event.request.headers.get(BOOT_RETRY_HEADER) === "1") {
      return;
    }
    if (isShellHomePath(pathname)) {
      event.respondWith(networkFirstShellNavigation(event.request));
      return;
    }
    event.respondWith(networkFirstSafeNavigation(event.request));
    return;
  }

  if (requestUrl.searchParams.has("_rsc") || requestUrl.searchParams.has("_nextDataReq")) {
    return;
  }

  if (isSensitivePath(requestUrl.pathname)) {
    return;
  }

  const pathname = requestUrl.pathname;

  if (pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event.request));
    return;
  }

  if (
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/pwa-boot.html" ||
    pathname === "/offline.html" ||
    pathname === "/sw.js"
  ) {
    event.respondWith(cacheFirst(event.request));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirstShellNavigation(request) {
  const bootShell = await caches.match("/pwa-boot.html");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);

  try {
    const response = await fetch(request, {
      credentials: "same-origin",
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (response.ok) {
      return response;
    }
  } catch {
    clearTimeout(timeoutId);
  }

  if (bootShell) {
    return bootShell;
  }

  return offlineFallback();
}

async function networkFirstSafeNavigation(request) {
  try {
    const response = await fetch(request, { credentials: "same-origin" });
    if (response.ok) {
      return response;
    }
  } catch {
    // hors ligne
  }

  return offlineFallback();
}

async function offlineFallback() {
  const offlinePage = await caches.match("/offline.html");
  if (offlinePage) {
    return offlinePage;
  }

  return new Response("Kifpadel — connexion requise", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
