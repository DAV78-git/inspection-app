// Service worker : l'application s'ouvre même sans réseau (sous-sol, zone blanche).
// Il ne garde que la page de l'application ; les données (clients, plans,
// inspections, photos) restent dans le stockage de la tablette (IndexedDB).
// Réseau d'abord (toujours la dernière version), copie locale si pas de réseau
// ou si le réseau met plus de 4 s à répondre.
const VERSION = 'inspection-v1';
const FICHIERS = ['./', './index.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FICHIERS.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cle = req.mode === 'navigate' ? './index.html' : req;
    try {
      const rep = await Promise.race([fetch(req), new Promise((_, r) => setTimeout(() => r(new Error('lent')), 4000))]);
      if (rep && rep.ok) cache.put(cle, rep.clone());
      return rep;
    } catch {
      const copie = await cache.match(cle) || await cache.match('./');
      if (copie) return copie;
      return new Response('Hors connexion : ouvrez l’application une première fois avec du réseau.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
