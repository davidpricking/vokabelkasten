// Offline-Cache: Die App lädt beim ersten Besuch alle Dateien und läuft danach ohne Internet.
// Bei jeder Änderung an einer Datei VERSION erhöhen, damit Geräte die neue Fassung holen.
const VERSION = "v111";
// 3D-Welten (London und Paris): große Dateien, die erst beim ersten Öffnen der Welt geladen werden, in einem eigenen Speicher.
// So lädt niemand three.js, Karten und Fotos vorab, der die Welt nie öffnet.
// Nur erhöhen, wenn sich etwas unter welt/ (welt.js, camden.json, fotos/, stadt.js, paris*, london*) oder vendor/ (three und Zusätze) ändert.
const WELT = "welt-paris-w23";
// Ganz-Paris-Kacheln (welt/paris/kacheln/, Bodenbilder): eigener Speicher, bleibt bei neuer Welt-Fassung erhalten. Nur erhöhen, wenn sich die Kacheln ändern.
const KACHELN = "paris-kacheln-1", KACH = /\/welt\/paris\/(kacheln\/|boden-)/;
// Ganz-London-Kacheln (welt/london/kacheln/, Bodenbilder): genauso, eigener Speicher
const KACHELN_L = "london-kacheln-1", KACH_L = /\/welt\/london\/(kacheln\/|boden-)/;
const LAZY = /\/(welt\/|vendor\/(three\.module|OrbitControls|MapControls|GLTFLoader|meshopt_decoder|BufferGeometryUtils))/;
const FILES = [
  "./", "index.html", "style.css", "grammar.js", "grammatik-fr.js", "verbs.js", "verbes-fr.js", "sprachen.js", "klassenarbeit.js", "wortangaben.js", "lernlogik.js", "speicher.js", "app.js", "manifest.webmanifest", "vendor/qrcode.js",
  "fonts/bricolage.woff2", "fonts/kalam-400.woff2", "fonts/kalam-700.woff2", "fonts/atkinson-400.woff2", "fonts/atkinson-700.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  // cache: "reload" holt jede Datei frisch vom Server, nicht aus dem Browser-Zwischenspeicher (sonst landet ein altes app.js im neuen Cache)
  // Übergang: Bis v101 kannte die App das „skip“ noch nicht. Kommt das Gerät von dort, sofort übernehmen wie früher.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => caches.keys()).then(keys => { if (keys.some(k => /^v\d+$/.test(k) && +k.slice(1) <= 101)) self.skipWaiting(); }));
});
// Die neue Fassung übernimmt erst, wenn die App „skip“ schickt (auf der Startseite, keine Runde offen).
// Ohne offene App übernimmt sie beim nächsten Start ohnehin von selbst.
self.addEventListener("message", e => { if (e.data === "skip") self.skipWaiting(); });

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== WELT && k !== KACHELN && k !== KACHELN_L).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const lazy = LAZY.test(new URL(e.request.url).pathname);
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
      // Welt-Dateien beim ersten Laden ablegen: danach läuft die Welt auch ohne Internet
      if (lazy && r.ok) { const c = r.clone(); caches.open((pa => KACH.test(pa) ? KACHELN : KACH_L.test(pa) ? KACHELN_L : WELT)(new URL(e.request.url).pathname)).then(ca => ca.put(e.request, c)); }
      // Sticker-Bilder werden beim ersten Anzeigen gespeichert, danach gehen sie auch offline
      if (r.ok && e.request.url.includes("/stickers/")) { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); }
      return r;
    }))
  );
});
