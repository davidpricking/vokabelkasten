// Offline-Cache: Die App lädt beim ersten Besuch alle Dateien und läuft danach ohne Internet.
// Bei jeder Änderung an einer Datei VERSION erhöhen, damit Geräte die neue Fassung holen.
const VERSION = "v100";
// Paris-Welt: große Dateien, die erst beim ersten Öffnen der Welt geladen werden, in einem eigenen Speicher.
// Nur erhöhen, wenn sich etwas unter welt/stadt.js, welt/paris* oder den three-Zusätzen ändert.
const WELT = "welt-paris-w13";
// Ganz-Paris-Kacheln (welt/paris/kacheln/, Bodenbilder): eigener Speicher, bleibt bei neuer Welt-Fassung erhalten. Nur erhöhen, wenn sich die Kacheln ändern.
const KACHELN = "paris-kacheln-1", KACH = /\/welt\/paris\/(kacheln\/|boden-)/;
const LAZY = /\/(welt\/(stadt\.js|paris\.js|paris\/)|vendor\/(GLTFLoader|meshopt_decoder|BufferGeometryUtils))/;
const FILES = [
  "./", "index.html", "style.css", "grammar.js", "grammatik-fr.js", "verbs.js", "verbes-fr.js", "sprachen.js", "klassenarbeit.js", "wortangaben.js", "app.js", "manifest.webmanifest", "vendor/qrcode.js",
  "fonts/bricolage.woff2", "fonts/kalam-400.woff2", "fonts/kalam-700.woff2", "fonts/atkinson-400.woff2", "fonts/atkinson-700.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "welt/welt.js", "welt/camden.json", "vendor/three.module.min.js", "vendor/OrbitControls.js", "vendor/MapControls.js",
  "welt/fotos/all-saints-cathedral.jpg", "welt/fotos/camden-lock-market.jpg", "welt/fotos/camden-road-station.jpg", "welt/fotos/camden-town-station.jpg", "welt/fotos/credits.json", "welt/fotos/crowndale-centre.jpg", "welt/fotos/dublin-castle.jpg", "welt/fotos/hawley-arms.jpg", "welt/fotos/jewish-museum.jpg", "welt/fotos/koko.jpg", "welt/fotos/mornington-crescent-station.jpg", "welt/fotos/roundhouse.jpg", "welt/fotos/st-michaels-church.jpg", "welt/fotos/stables-market.jpg"
];

self.addEventListener("install", e => {
  // cache: "reload" holt jede Datei frisch vom Server, nicht aus dem Browser-Zwischenspeicher (sonst landet ein altes app.js im neuen Cache)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== WELT && k !== KACHELN).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const lazy = LAZY.test(new URL(e.request.url).pathname);
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
      // Welt-Dateien beim ersten Laden ablegen: danach läuft die Welt auch ohne Internet
      if (lazy && r.ok) { const c = r.clone(); caches.open(KACH.test(new URL(e.request.url).pathname) ? KACHELN : WELT).then(ca => ca.put(e.request, c)); }
      // Sticker-Bilder werden beim ersten Anzeigen gespeichert, danach gehen sie auch offline
      if (r.ok && e.request.url.includes("/stickers/")) { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); }
      return r;
    }))
  );
});
