/* Varaq service worker: the app opens offline; every build gets its own cache name; files shared to the app wait in a small cache until the page picks them up */
const V = 'varaq-fcdfd5fd4e', SHARE = 'varaq-share', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== SHARE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.method === 'POST' && u.pathname.endsWith('/share-target')) { // “Share → Varaq” from another app
    e.respondWith((async () => {
      try {
        const fd = await r.formData(), files = fd.getAll('files').filter(f => f && f.name), c = await caches.open(SHARE);
        await Promise.all(files.map((f, i) => c.put('share/' + i + '/' + encodeURIComponent(f.name), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) } }))));
        return Response.redirect('./?shared=' + files.length, 303);
      } catch (err) { return Response.redirect('./', 303); }
    })());
    return;
  }
  if (r.method !== 'GET') return;
  e.respondWith(caches.open(V).then(async c => { const hit = await c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true }); if (hit) return hit; const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; }));
});
