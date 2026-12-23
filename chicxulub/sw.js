/* sw.js: guarda o jogo no aparelho para abrir sem internet. Mude V a cada atualização. */
const V = 'guerreiros-impacto-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'icon-180.png', 'icon-512.png',
  ...['config', 'rng', 'rig', 'fx', 'art', 'boss', 'hud', 'audio', 'input', 'storage', 'sim-run', 'sim-defense', 'sim-fight', 'view-run', 'view-defense', 'view-fight', 'story', 'main'].map(n => `js/${n}.js`),
  ...['daniel', 'aline', 'cheri', 'cheri_body', 'cheri_tail', 'cheri_arm', 'asteroide', 'terra', 'impacto', 'dinos', 'devastada', 'capa', 'portal', 'ufv', 'final'].map(n => `img/${n}.webp`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('guerreiros-impacto') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url);
  if (u.origin !== location.origin) { if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.open(V).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { c.put(e.request, n.clone()); return n; })))); return; }
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(n => { const k = n.clone(); caches.open(V).then(x => x.put('index.html', k)); return n; }).catch(() => caches.match('index.html'))); return; }
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
