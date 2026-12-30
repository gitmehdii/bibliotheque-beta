// garde l'appli utilisable sans connexion ; le reseau passe d'abord pour recevoir les mises a jour
const N = 'biblio-1';
const F = ['./', './app.js', './livres.js', './sons.js', './sprites.json', './manifest.webmanifest', ...['couche', 'dos', 'face', 'objets', 'mondes', 'ombres', 'masque', 'lumiere', 'vierges', 'ombres_vierges', 'fond_chene', 'fond_noyer', 'fond_blanc'].map(n => `./img/${n}.webp`), ...['rue_s', 'rue_o', 'foret_s', 'foret_o'].map(n => `./img/${n}.json`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(N).then(c => c.addAll(F))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== N).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || (u.origin !== location.origin && !/^fonts\./.test(u.hostname))) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(N).then(s => s.put(e.request, c))) } return r }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || Response.error())));
});
