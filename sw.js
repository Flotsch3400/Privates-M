/* Tracky service worker: makes the app installable and lets it open instantly.
   The app shell is served from the cache right away (no waiting for the network on every start).
   A new version arrives as a new sw.js: it downloads the new page in the background, checks that it really is
   the new version, and takes over; the page notices (version.json / controllerchange) and reloads from the cache.
   Fonts are cached too; all other sites (prices, logos) are not touched. */
const CACHE = "tracky-v51";
const SHELL = ["manifest.webmanifest", "branding/favicon.svg", "branding/icon-192.png", "branding/icon-512.png", "branding/apple-touch-icon.png"];
const FONTS = "tracky-fonts-1";

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    // fresh copy of the page, past every HTTP/CDN cache; only accept it when it carries this version
    const res = await fetch(new Request("index.html?sw=" + CACHE, {cache: "no-store"}));
    const txt = await res.clone().text();
    if (!res.ok || !txt.includes(`const APP_VERSION = "${CACHE}"`)) throw new Error("stale page – try again later");
    const c = await caches.open(CACHE);
    await c.put("index.html", res);
    await c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const fromNetwork = url => fetch(new Request(url, {cache: "no-store", credentials: "same-origin"})).then(res => {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("index.html", copy)); }
  return res;
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/version.json")) return; // always straight from the network
  if (req.mode === "navigate" || url.pathname.endsWith("/index.html") || url.pathname.endsWith("/")) {
    // instant start from the cache; the network only when nothing is cached yet
    e.respondWith(caches.match("index.html").then(hit => hit || fromNetwork(url.href)).catch(() => fromNetwork(url.href)));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
