// SoleVault offline helper.
// Pages and files come from the network whenever there is signal, so an update shows up
// right away; the saved copy is used only when offline. Data (Firebase) never goes through here.
const CACHE = 'solevault-shell-v3';
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const CDN = /^(cdnjs\.cloudflare\.com|www\.gstatic\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  const ours = url.origin === self.location.origin && url.pathname.startsWith(scopePath);
  if (!ours && !CDN.test(url.hostname)) return; // everything else goes straight to the network
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() =>
      caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : null))
        .then(r => r || Response.error())
    )
  );
});
