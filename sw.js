/* BidVerse · service worker
   · Páginas, scripts y estilos: primero la red (así nunca se mezcla una versión vieja de la web con el servidor nuevo); sin red, lo guardado.
   · Fotos, fondos, dibujos de luchadores y sonidos (pics/, bg/, luchadores/, anime-sounds/): primero lo guardado (no cambian: la ?v= de cada URL es la huella del
     archivo que da el índice assets.json, así que si se sustituye uno la URL es otra). El índice en sí va primero por la red, como las páginas.
   · three.js (el 3D de combates y partidos) viene de jsDelivr con la versión fija en la URL, así que también va primero de lo guardado:
     con la app instalada se puede jugar contra la IA en 3D sin conexión.
   · Nunca toca /api/ ni /ws (cuentas, ranking y partidas online van siempre por la red), ni otros archivos de fuera (fuentes, fotos de Wikipedia). */
const V = 'bidverse-v6', SHELL = ['./', 'index.html', 'manifest.webmanifest', 'styles.css', 'ui.css', 'v2.css', 'site.css', 'ui.js', 'v2.js', 'site.js', 'engine.js', 'game.js', 'cpu.js', 'online.js', 'extras.js', 'admin.js',
  'data-anime.js', 'data-ufc.js', 'data-futbol.js', 'data-imgs.js', 'lang/en.js', 'lang/es.js', 'lang/online.js',
  'f3d/main.js', 'f3d/foot.js', 'f3d/anim.js', 'f3d/face.js', 'f3d/fx.js', 'f3d/hair.js', 'f3d/looks.js', 'f3d/model.js', 'f3d/paint.js', 'f3d/sprite.js', 'f3d/style.js', 'f3d/tech.js',
  'pics/logo-icon.png', 'pics/LogoBidVerse.png', 'pics/icon-192.png', 'pics/icon-512.png', 'pics/icon-maskable-512.png', 'pics/apple-touch-icon.png'];
const THREE_CDN = /^https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all([
    c.addAll(SHELL).catch(() => {}),
    c.add('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').catch(() => {})
  ])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'GET' && THREE_CDN.test(r.url)) return e.respondWith(cacheFirst(r));
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/ws') return;
  const media = /^\/(pics|bg|luchadores|anime-sounds)\//.test(u.pathname);
  e.respondWith(media ? cacheFirst(r) : networkFirst(r));
});
async function cacheFirst(r) {
  const c = await caches.open(V), hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok) c.put(r, res.clone()).catch(() => {});
  return res;
}
async function networkFirst(r) {
  const c = await caches.open(V);
  try {
    const res = await fetch(r);
    if (res.ok) c.put(r, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' && await c.match('index.html'));
    if (hit) return hit;
    throw err;
  }
}
