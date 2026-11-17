/* Pasty service worker: a faster start, and always-fresh data.

   - Build files (/assets/*: JS, CSS, fonts and images made by the build) are saved on the phone and
     reused straight away. Their names change whenever their content changes, so this is safe.
   - The page itself (index.html) is fetched from the network first, so a new version of the site shows up
     immediately. The saved copy is only used when there is no internet.
   - Everything else is left alone, and that includes ALL Supabase requests (*.supabase.co):
     login, questions and answers always go straight to the network and are never saved here.

   To make every phone drop its saved files after a big change, change VERSION below. */

const VERSION = "pasty-v1";
const CACHE = `${VERSION}-static`;
const SHELL_KEY = "/index.html"; // the key the saved copy of the page is stored under

self.addEventListener("install", (event) => {
  event.waitUntil(
    // Save a copy of the page now, so the app can open offline on the very next visit.
    // Failing here (e.g. no internet) must not stop the worker from installing.
    caches
      .open(CACHE)
      .then(async (cache) => {
        const response = await fetch("/", { cache: "reload" });
        if (response.ok && !response.redirected) await cache.put(SHELL_KEY, response);
      })
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Page loads: network first; the saved page when the internet is down.
async function handleNavigation(request) {
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(SHELL_KEY, copy)).catch(() => {});
    }
    return response;
  } catch {
    const saved = await caches.match(SHELL_KEY);
    return saved || Response.error();
  }
}

// Build files: the saved copy first; download and save it the first time only.
async function handleAsset(request) {
  const saved = await caches.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never touch Supabase (or anything that is not Pasty's own address): the browser handles it normally.
  if (url.hostname.endsWith(".supabase.co") || url.hostname.endsWith(".supabase.in")) return;
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(handleAsset(request));
  }
  // anything else (sw.js, manifest.json, icons ...) is not intercepted
});
