/* Mindi sem internet: busca a versão nova quando há conexão e usa a guardada quando não há. */
const CACHE = "mindi-v1";
const FILES = ["./", "manifest.webmanifest", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith("mindi-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  const page = e.request.mode === "navigate";
  if (page && url.href.split(/[?#]/)[0].replace(/index\.html$/, "") !== self.registration.scope) return;
  const key = page ? "./" : e.request;

  const net = fetch(e.request).then(async r => {
    if (r.ok && !r.redirected) { const c = await caches.open(CACHE); await c.put(key, r.clone()); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));

  e.respondWith((async () => {
    const saved = await caches.match(key);
    if (!saved) return net;
    if (!page) return saved;
    const slow = new Promise(ok => setTimeout(ok, 3000, saved));
    return Promise.race([net.then(r => r.ok ? r : saved, () => saved), slow]);
  })());
});