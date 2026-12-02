/* يفتح التطبيق فوراً حتى مع إنترنت ضعيف، ويحدّث نفسه في الخلفية */
const V = 'glass-shell-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/i18n.js', 'js/api.js', 'js/labels.js', 'js/store.js', 'js/theme.js',
  'js/print.js', 'js/station.js', 'js/app.js', 'js/suggest.js', 'js/editor.js', 'js/printpage.js', 'js/chat.js', 'js/prep.js', 'js/settings.js', 'js/main.js',
  'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('glass-shell') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
