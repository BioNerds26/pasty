/* Pasty service worker: a faster start, and never a stale app.

   - The page itself (index.html) is always fetched from the network, with the browser's own HTTP
     cache bypassed, and the saved copy is used only when the network really fails. A deploy
     therefore reaches a returning browser on its next page load, with nothing to clear.
   - Build files (/assets/*: JS, CSS, fonts and images made by the build) are saved and reused.
     Their names change whenever their content changes, and the whole cache is thrown away on
     every deploy, so a saved file can never be an old version of a file the page asks for.
   - Everything else is left alone, and that includes ALL Supabase requests (*.supabase.co):
     login, questions and answers always go straight to the network and are never saved here.

   VERSION is written by the build (see vite.config.js), not by hand: it is a hash of the files
   in that build, so the cache name changes on every deploy and old caches are deleted on
   activate. Do not replace it with a constant: that is what made a deployed fix invisible to a
   browser that had already loaded the site. */

const VERSION = "__BUILD_VERSION__";
const CACHE = `pasty-${VERSION}-static`;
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

// Page loads: the network, always, bypassing the browser's HTTP cache. The saved page is a
// fallback for a real network failure and nothing else. `cache: "reload"` is the important part:
// without it a navigation can be answered from the HTTP cache and the browser boots the shell it
// already had, which is exactly how a deployed fix stayed invisible.
async function handleNavigation(request) {
  try {
    const response = await fetch(request, { cache: "reload" });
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

// Build files: the saved copy first. Safe because their names carry a content hash and because the
// cache is per-build, so a name can only ever map to one version of the file.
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
