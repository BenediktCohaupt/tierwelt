// Offline-Start: App-Dateien zuerst aus dem Netz, ohne oder bei sehr langsamer Verbindung aus dem Cache.
// Bei JEDER Änderung die Version hochzählen, sonst sehen Geräte die alte App.
// Dieselbe Nummer steht in app.js (VERSION), in index.html (app.js?v=…) und unten in DATEIEN.
const PFX = 'tierwelt-', APP = PFX + 'app-v5', GEDULD = 3000;
const DATEIEN = ['./', 'index.html', 'app.js?v=1.4', 'manifest.webmanifest', 'icon-192.png', 'erde.jpg', 'geo.json', 'gebiete.json'];

// Fehlt eine Datei, bleibt die alte Version samt Cache in Betrieb und der Browser versucht es später erneut.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

// Nur eigene Caches aufräumen: Alle Apps unter derselben Adresse teilen sich den Speicher.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PFX) && k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  let fertig; // erst fertig, wenn die Datei ganz im Cache liegt
  const netz = fetch(req).then(res => {
    fertig = res.ok ? caches.open(APP).then(c => c.put(req, res.clone())).catch(() => {}) : null;
    return res;
  });
  e.waitUntil(netz.then(() => fertig).catch(() => {}));
  e.respondWith((async () => {
    const c = await caches.open(APP), da = await c.match(req) || (req.mode === 'navigate' && await c.match('index.html'));
    if (!da) return netz;
    return Promise.race([netz.then(async res => { await fertig; return res.ok ? res : da; }).catch(() => da), new Promise(r => setTimeout(r, GEDULD, da))]);
  })());
});
