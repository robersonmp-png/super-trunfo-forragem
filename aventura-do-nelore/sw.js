/* sw.js: guarda o jogo no aparelho para abrir sem internet. Mude V a cada atualização. */
const V = 'aventura-nelore-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/config.js', 'js/level.js', 'js/core.js', 'js/art.js', 'js/render.js', 'js/audio.js', 'js/input.js', 'js/storage.js', 'js/main.js',
  'img/nelore.png', 'img/placa.png', 'img/placa_ex.png', 'img/cigarra.png', 'img/fogo.png', 'img/carroca.png', 'img/rato.png',
  'img/mosca.png', 'img/onca.png', 'img/minotauro.png', 'img/cipo.png', 'img/barranco.png', 'img/logo-uff.png', 'img/logo-neeppp.png',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('aventura-nelore') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) {
    if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))
      e.respondWith(caches.open(V).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { c.put(e.request, n.clone()); return n; }))));
    return;
  }
  // páginas: rede primeiro (pega atualizações), cache se estiver sem internet
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(n => { const c = n.clone(); caches.open(V).then(x => x.put('index.html', c)); return n; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
