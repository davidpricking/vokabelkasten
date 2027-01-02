// Offline-Cache: Die App lädt beim ersten Besuch alle Dateien und läuft danach ohne Internet.
// Bei jeder Änderung an einer Datei VERSION erhöhen, damit Geräte die neue Fassung holen.
const VERSION = "v212";
// 3D-Welten (London, Paris und Barcelona): große Dateien, die erst beim ersten Öffnen der Welt geladen werden, in einem eigenen Speicher.
// So lädt niemand three.js, Karten und Fotos vorab, der die Welt nie öffnet.
// Nur erhöhen, wenn sich Programm-Dateien unter welt/ (*.js, stadt.json) oder vendor/ (three und Zusätze) ändern. Große Daten: DATEN (unten).
const WELT = "welt-paris-w101";
// Ganz-Paris-Kacheln (welt/paris/kacheln/, Bodenbilder): eigener Speicher, bleibt bei neuer Welt-Fassung erhalten. Nur erhöhen, wenn sich die Kacheln ändern.
const KACHELN = "paris-kacheln-3", KACH = /\/welt\/paris\/(kacheln\/|boden-)/;
// Ganz-London-Kacheln (welt/london/kacheln/, Bodenbilder): genauso, eigener Speicher
const KACHELN_L = "london-kacheln-1", KACH_L = /\/welt\/london\/(kacheln\/|boden-)/;
// Ganz-Barcelona-Kacheln (welt/barcelona/kacheln/, Bodenbilder): genauso, eigener Speicher
const KACHELN_B = "barcelona-kacheln-1", KACH_B = /\/welt\/barcelona\/(kacheln\/|boden-)/;
// Große Welt-Daten (Viertel-Dateien *.json, Bäume, Autos, Figuren, Modelle, Reliefs, Fotos; nicht *.js und nicht stadt.json):
// eigener Speicher, bleibt bei neuer Welt-Fassung erhalten (David 22.12.: sonst lädt jedes Update die ganze Welt neu). Nur erhöhen, wenn sich solche Daten ändern.
const DATEN = "welt-daten-6", DAT = /\/welt\/(?!.*\.js$)(?!.*\/stadt\.json$)/;
const LAZY = /\/(welt\/|vendor\/(three\.module|OrbitControls|MapControls|GLTFLoader|meshopt_decoder|BufferGeometryUtils))/;
const WELTSPEICHER = [WELT, DATEN, KACHELN, KACHELN_L, KACHELN_B];
// Speicher für eine Welt-Datei
const speicherFuer = pa => KACH.test(pa) ? KACHELN : KACH_L.test(pa) ? KACHELN_L : KACH_B.test(pa) ? KACHELN_B : DAT.test(pa) ? DATEN : WELT;
// Ältere Fassung desselben Speichers (z. B. welt-paris-w21 zu welt-paris-w22): Ohne Internet läuft die Welt nach einem Update damit weiter.
const art = k => k.replace(/\d+$/, ""), nummer = k => +(k.match(/(\d+)$/) || [0, 0])[1];
const FILES = [
  "./", "index.html", "style.css", "grammar.js", "grammatik-78.js", "grammatik-9.js", "grammatik-tippen.js", "grammatik-tippen-es.js", "grammatik-fr.js", "grammatik-es.js", "grammatik-es2.js", "verbs.js", "verbes-fr.js", "verbes-es.js", "sprachen.js", "klassenarbeit.js", "wortangaben.js", "lernlogik.js", "speicher.js", "app.js", "manifest.webmanifest", "vendor/qrcode.js",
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
    // Alte App-Speicher weg. Von den Welt-Speichern bleibt je Art die neueste ältere Fassung bis zum nächsten Update (Ersatz ohne Internet).
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== "welt-startbild" && !WELTSPEICHER.includes(k)).filter(k => {
      const neu = WELTSPEICHER.find(w => art(w) === art(k)); if (!neu || nummer(k) >= nummer(neu)) return true;
      return keys.some(j => j !== k && art(j) === art(k) && nummer(j) > nummer(k) && nummer(j) < nummer(neu));
    }).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const pa = new URL(e.request.url).pathname;
  if (LAZY.test(pa)) return e.respondWith(weltDatei(e.request, speicherFuer(pa)));
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true, cacheName: VERSION }).then(hit => hit || fetch(e.request).then(r => {
      // Sticker-Bilder werden beim ersten Anzeigen gespeichert, danach gehen sie auch offline
      if (r.ok && e.request.url.includes("/stickers/")) { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); }
      return r;
    }))
  );
});

// Welt-Dateien: aus dem eigenen Speicher, sonst aus dem Netz (und ablegen: danach läuft die Welt auch ohne Internet).
// Ohne Internet nach einem Update: die Datei aus der älteren Fassung nehmen, damit die Welt trotzdem aufgeht.
async function weltDatei(req, name) {
  const hit = await caches.match(req, { ignoreSearch: true, cacheName: name }); if (hit) return hit;
  // Übergang (einmalig): Bis w22 lagen die Daten mit im Welt-Speicher. Sie sind gleich geblieben, also übernehmen statt neu laden.
  if (name === DATEN && DATEN === "welt-daten-1") { const alt = await caches.match(req, { ignoreSearch: true, cacheName: "welt-paris-w22" });
    if (alt) { await (await caches.open(name)).put(req, alt.clone()); return alt; } }
  try {
    const r = await fetch(req);
    if (r.ok) { const c = r.clone(); caches.open(name).then(ca => ca.put(req, c)); }
    return r;
  } catch (err) {
    for (const k of (await caches.keys()).filter(k => k !== name && art(k) === art(name)).sort((a, b) => nummer(b) - nummer(a))) {
      const alt = await caches.match(req, { ignoreSearch: true, cacheName: k }); if (alt) return alt; }
    throw err;
  }
}
