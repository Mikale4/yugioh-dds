// Service worker: lets the installed game (or a bookmarked page) start and play with no connection.
//  - The page (index.html) is always asked for fresh first, so a reload picks up a new version at once; with no
//    connection, or one that does not answer within a few seconds, the copy kept here is used.
//  - Everything else the game loads (scripts, data, art, fonts) carries a version tag in its address (?v=...), so a
//    kept copy is always right: it is served from here and only fetched the first time. index.html sends the list of
//    files it loaded (on the very first visit this worker was not running yet), and older copies of those files are
//    dropped.
//  - Music is kept a track at a time, the first time each one plays (the whole soundtrack is 23 MB). Audio players
//    ask for byte ranges, so a kept track is cut to the range asked for.
// Changing CACHE throws everything away and starts again (needed only if music or the icons are replaced).
const CACHE = "dds-1";
const PAGE = new URL("./index.html", self.registration.scope).href;
const PAGE_TIMEOUT = 4000;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => fetch(PAGE, { cache: "no-cache" }).then((r) => r.ok && c.put(PAGE, r))).catch(() => { }));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("dds-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function isPage(req, url) {
  return req.mode === "navigate" || url.pathname.endsWith("/index.html") || url.href === self.registration.scope;
}

// the page: fresh when the network answers in time, the kept copy otherwise
async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req.url.split("#")[0], { cache: "no-cache" }),
      new Promise((_, no) => setTimeout(() => no(new Error("slow")), PAGE_TIMEOUT)),
    ]);
    if (res.ok) {
      // a page that came through a redirect cannot answer a page load: hand over a plain copy
      const plain = res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res;
      cache.put(PAGE, plain.clone());
      return plain;
    }
    return (await cache.match(PAGE)) || res;
  } catch (err) {
    const kept = await cache.match(PAGE);
    if (kept) return kept;
    throw err;
  }
}

// a versioned file: the kept copy, or the network once (and kept from then on)
async function kept(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req.url);
  if (res.ok && res.status === 200) cache.put(req.url, res.clone());
  return res;
}

// a music track: fetched whole the first time, then served from here in the byte range the player asks for
async function track(req) {
  const cache = await caches.open(CACHE);
  let res = await cache.match(req.url);
  if (!res) {
    res = await fetch(req.url);
    if (!(res.ok && res.status === 200)) return res;
    await cache.put(req.url, res.clone());
  }
  const range = req.headers.get("range");
  if (!range) return res;
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start = 0, end = size - 1;
  if (m && m[1] !== "") { start = Number(m[1]); if (m[2] !== "") end = Math.min(size - 1, Number(m[2])); }
  else if (m && m[2] !== "") start = Math.max(0, size - Number(m[2]));   // "bytes=-N": the last N bytes
  if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: "Partial Content",
    headers: { "Content-Type": res.headers.get("Content-Type") || "audio/mpeg", "Content-Range": "bytes " + start + "-" + end + "/" + size, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" },
  });
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !req.url.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith("/sw.js")) return;
  if (isPage(req, url)) { e.respondWith(page(req)); return; }
  if (url.pathname.includes("/audio/")) { e.respondWith(track(req)); return; }
  e.respondWith(kept(req));
});

// index.html: "these are the files I loaded" - keep any not kept yet, and drop older versions of the same files
self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type !== "keep" || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const want = d.urls.filter((u) => typeof u === "string" && u.startsWith(self.registration.scope) && !u.includes("/audio/"));
    for (const u of want) {
      const url = new URL(u);
      if (isPage({ mode: "" }, url) || url.pathname.endsWith("/")) continue;      // the page keeps itself
      if (await cache.match(u)) continue;
      try { const res = await fetch(u); if (res.ok && res.status === 200) await cache.put(u, res); } catch (err) { }
    }
    const current = new Map(want.map((u) => { const x = new URL(u); return [x.pathname, x.search]; }));
    for (const req of await cache.keys()) {
      const x = new URL(req.url);
      if (current.has(x.pathname) && current.get(x.pathname) !== x.search) await cache.delete(req);
    }
  })());
});
