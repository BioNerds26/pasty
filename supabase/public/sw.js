/* Pasty service worker: a fast start for the app, and always-fresh data.

   - Page files (JS, CSS, images, fonts) are saved on the phone, so the app opens quickly.
   - The page itself (index.html) is fetched from the network first, so a new version of the site shows up
     straight away. The saved copy is only used when there is no internet.
   - Anything that is not on pasty's own address or Google Fonts (that includes ALL Supabase data and
     login calls) is never touched: it always goes straight to the network.

   To force every phone to drop its saved files after a big change, change VERSION. */

const VERSION = "pasty-v1";
const CACHE = `${VERSION}-static`;
const SHELL = ["/", "/manifest.json", "/logo.png"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function put(request, response) {
  if (!response || !(response.ok || response.type === "opaque")) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response.clone());
}

// Page loads: network first, saved copy when offline
async function pageRequest(request) {
  try {
    const response = await fetch(request);
    if (response.ok) put("/", response.clone()); // one shell for every route (the app is a single page)
    return response;
  } catch {
    return (await caches.match("/")) || Response.error();
  }
}

// Static files: show the saved copy now, refresh it in the background
async function staticRequest(request) {
  const cached = await caches.match(request);
  const refresh = fetch(request)
    .then((response) => {
      put(request, response);
      return response;
    })
    .catch(() => null);
  return cached || (await refresh) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.includes(url.hostname)) return; // Supabase and everything else: network only
  if (sameOrigin && url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(pageRequest(request));
    return;
  }
  event.respondWith(staticRequest(request));
});
