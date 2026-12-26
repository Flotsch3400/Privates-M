/* Tracky service worker: makes the app installable and lets it open instantly.
   The app shell is served from the cache right away (no waiting for the network on every start).
   The app is index.html + app.css + app.js (both with ?v=<version>, so old and new files never mix).
   A new version arrives as a new sw.js: it downloads the new files in the background, checks that they really are
   the new version, and takes over; the page notices (version.json / controllerchange) and reloads from the cache.
   Fonts are cached too; all other sites (prices, logos) are not touched. */
const CACHE = "tracky-v85";
const SHELL = ["manifest.webmanifest", "branding/favicon.svg", "branding/icon-192.png", "branding/icon-192.png?v=85", "branding/icon-512.png", "branding/apple-touch-icon.png"];
const FONTS = "tracky-fonts-1";

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    // fresh copies of page, styles and code, past every HTTP/CDN cache; only accept them when they carry this version
    const get = u => fetch(new Request(u, {cache: "no-store"}));
    const [page, css, js] = await Promise.all([get("index.html?sw=" + CACHE), get(`app.css?v=${CACHE}`), get(`app.js?v=${CACHE}`)]);
    const [pt, jt] = await Promise.all([page.clone().text(), js.clone().text()]);
    if (!page.ok || !css.ok || !js.ok || !pt.includes(`app.js?v=${CACHE}`) || !jt.includes(`const APP_VERSION = "${CACHE}"`)) throw new Error("stale files – try again later");
    const c = await caches.open(CACHE);
    await Promise.all([c.put("index.html", page), c.put(`app.css?v=${CACHE}`, css), c.put(`app.js?v=${CACHE}`, js)]);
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
