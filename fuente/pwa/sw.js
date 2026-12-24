// Guarda la página cifrada para poder abrirla sin conexión.
// Con conexión se pide siempre la versión nueva; la copia solo se usa si falla la red.
const CACHE = 'chessquest-v1';
const ARCHIVOS = ['./', 'app.webmanifest', 'icono-192.png', 'icono-512.png', 'icono-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('chessquest-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const clave = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(cache.put(clave, r.clone()));
      return r;
    } catch (error) {
      const copia = await cache.match(clave);
      if (copia) return copia;
      throw error;
    }
  })());
});
