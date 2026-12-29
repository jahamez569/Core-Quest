/* Core Quest offline helper. You should never need to edit this file.
   It opens the app instantly from a saved copy, then checks the website for a newer index.html. */
const CACHE = "corequest-2", PAGE = "./", FILES = [PAGE, "icon.png", "icon-180.png", "manifest.webmanifest"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))); });
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("corequest-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
async function refresh() {
  try {
    const r = await fetch(PAGE, { cache: "no-cache" }); if (!r.ok || r.redirected) return;
    const text = await r.clone().text(); if (!text.includes("<title>Core Quest</title>") || !text.includes("</html>")) return; // not our page, or cut off
    const c = await caches.open(CACHE), old = await c.match(PAGE); if (old && await old.text() === text) return;
    await c.put(PAGE, r);
    if (old) for (const w of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) w.postMessage("new-version");
  } catch (e) {} // no internet: keep using the saved copy
}
const wait = ms => new Promise(r => setTimeout(r, ms));
self.addEventListener("message", e => { if (e.data === "check") e.waitUntil(refresh()); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.waitUntil(wait(1500).then(refresh));
    e.respondWith(caches.open(CACHE).then(c => c.match(PAGE)).then(r => r || fetch(e.request)));
  } else e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(async r => { if (r.ok && hit) await c.put(e.request, r.clone()); return r; });
    if (!hit) return net; e.waitUntil(net.catch(() => {})); return hit;
  }));
});
