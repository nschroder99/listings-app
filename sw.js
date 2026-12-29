// Keeps the app on this device so it opens instantly and without signal. Listings are never stored here.
// Opens the saved copy, checks for a newer one in the background, and tells the page when it has it.
const CACHE = 'app-1', SHELL = ['./', 'vendor.js', 'qr.js', 'manifest.webmanifest', 'icons/favicon-32.png', 'icons/favicon-192.png'];
const get = u => fetch(u, { cache: 'no-cache' });
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(async c => { await Promise.all(SHELL.map(async u => { const r = await get(u); if (!r.ok) throw new Error(u); await c.put(u, r); })); self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function refresh() {
  const c = await caches.open(CACHE), fresh = await Promise.all(SHELL.map(get));
  if (fresh.some(r => !r.ok)) return;   // all or nothing, so the page never gets mismatched files
  let changed = false;
  await Promise.all(SHELL.map(async (u, i) => { const old = await c.match(u); if (!old || await old.text() !== await fresh[i].clone().text()) { changed = true; await c.put(u, fresh[i]); } }));
  if (changed) (await self.clients.matchAll()).forEach(w => w.postMessage('new-version'));
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const page = e.request.mode === 'navigate';
  if (page) e.waitUntil(new Promise(r => setTimeout(r, 1500)).then(refresh).catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(page ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
