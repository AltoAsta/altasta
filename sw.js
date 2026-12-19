/* ALTO & ASTA Manager — service worker
   - app shell in cache: si apre anche senza rete
   - navigazione: rete prima, cache come riserva (gli aggiornamenti arrivano subito)
   - niente intercettazione delle chiamate a Supabase (altro dominio)
*/
const CACHE = 'altasta-shell-v6';
const SHELL = [
  './',
  './index.html',
  './ALTO-ASTA-Manager.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      // addAll fallisce se anche un solo file non esiste: aggiungiamo uno per uno
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(chiavi => Promise.all(chiavi.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // Supabase e servizi esterni: mai in cache

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
          return res;
        })
        .catch(() => caches.match(req).then(hit => {
          if(hit) return hit;
          // prima index.html (GitHub), poi il nome del pacchetto PWA
          return caches.match('./index.html').then(h => h || caches.match('./ALTO-ASTA-Manager.html')).then(h => h || caches.match('./'));
        }))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copia = res.clone();
      caches.open(CACHE).then(c => c.put(req, copia));
      return res;
    }))
  );
});
