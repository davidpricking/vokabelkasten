// Baut die Daten eines Stadtteils für welt/stadt.js aus einer Overpass-Antwort (OpenStreetMap, "out geom").
//   node tools/stadt-osm.mjs tools/staedte/paris-montmartre.json osm-montmartre.json [ausgabe.json|-] [hoehe-montmartre.json] [hoehe-fein-montmartre.json]
// Die feine Höhendatei (1 m) gilt nur für ihren Ausschnitt, z. B. den Hügel; außen bleibt das grobe Raster.
// Die Höhen (IGN RGE ALTI, Licence Ouverte Etalab 2.0) lädt tools/welt-daten-laden.ps1 auf dem eigenen PC.
// Die Abfrage steht neben der Einstellungsdatei (tools/paris-montmartre.overpassql).
// Daten © OpenStreetMap-Mitwirkende, ODbL 1.0. Die erzeugte Datei ist eine abgeleitete Datenbank und steht ebenfalls unter der ODbL.
import { readFileSync, writeFileSync } from "node:fs";

const [, , cfgFile, inFile, outArg, demFile, fineFile] = process.argv;
const strip = t => t.replace(/^\uFEFF/, "");
if (!cfgFile || !inFile) { console.error("Aufruf: node tools/stadt-osm.mjs <einstellungen.json> <overpass.json> [ausgabe.json]"); process.exit(1); }
const cfg = JSON.parse(readFileSync(cfgFile, "utf8"));
// mehrere OSM-Dateien mit Komma: Elemente werden zusammengelegt (z. B. Grunddaten + Straßenmöbel)
const osm = { elements: inFile.split(",").flatMap(f => JSON.parse(strip(readFileSync(f, "utf8"))).elements) };
const outFile = outArg && outArg !== "-" ? outArg : cfg.out;

const [LAT0, LON0] = cfg.origin;
const KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 110540;
const R = cfg.radius;
const ll = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];      // x nach Osten, z nach Süden (Meter)
const xy = p => ll(p.lat, p.lon);
const q = v => Math.round(v * 10);                                      // Dezimeter als ganze Zahlen
const flat = pts => pts.flatMap(([x, z]) => [q(x), q(z)]);
const segDist = ([ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, -(ax * dx + az * dz) / l)); return Math.hypot(ax + t * dx, az + t * dz); };
const inside = pts => pts.some((p, i) => Math.hypot(...p) < R || (i && segDist(pts[i - 1], p) < R));
const area = pts => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return a / 2; };
const centroid = pts => { let x = 0, z = 0; pts.forEach(p => { x += p[0]; z += p[1]; }); return [x / pts.length, z / pts.length]; };

// Linien vereinfachen (Douglas-Peucker), Flächen ohne gerade Zwischenpunkte
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  let dmax = 0, idx = 0; const [a, b] = [pts[0], pts.at(-1)];
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist([pts[i][0] - a[0], pts[i][1] - a[1]], [b[0] - a[0], b[1] - a[1]]); if (d > dmax) { dmax = d; idx = i; } }
  if (dmax <= eps) return [a, b];
  return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)];
}
function ring(geom, eps = .35) {
  let pts = geom.map(xy);
  if (pts.length > 2) { const [a, b] = [pts[0], pts.at(-1)]; if (a[0] === b[0] && a[1] === b[1]) pts.pop(); }
  pts = pts.filter((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const cross = (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);
    return Math.abs(cross) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) > eps; });
  if (area(pts) < 0) pts.reverse();
  return pts;
}
// Teilstücke (Wege einer Relation) an gleichen Endpunkten zu geschlossenen Ringen verbinden
function stitch(segs) {
  const key = p => p.lat.toFixed(7) + "," + p.lon.toFixed(7), left = segs.map(g => g.slice()), rings = [];
  while (left.length) { let cur = left.shift();
    for (let guard = 0; guard < 5000 && key(cur[0]) !== key(cur.at(-1)); guard++) {
      const i = left.findIndex(g => key(g[0]) === key(cur.at(-1)) || key(g.at(-1)) === key(cur.at(-1))); if (i < 0) break;
      const g = left.splice(i, 1)[0]; cur = cur.concat(key(g[0]) === key(cur.at(-1)) ? g.slice(1) : g.slice().reverse().slice(1)); }
    rings.push(cur); }
  return rings;
}
// Löcher (Höfe) in einen Ring einbinden: je Hof vom Punkt mit größtem x zum nächsten Außenpunkt, Hof gegenläufig, zurück zum selben Außenpunkt
function keyhole(outer, holes) {
  let o = outer.slice(); const ins = (h, p) => { let c = false; for (let i = 0, j = h.length - 1; i < h.length; j = i++) if ((h[i][1] > p[1]) !== (h[j][1] > p[1]) && p[0] < (h[j][0] - h[i][0]) * (p[1] - h[i][1]) / (h[j][1] - h[i][1]) + h[i][0]) c = !c; return c; };
  for (const h0 of holes.filter(h => ins(outer, h[0])).sort((a, b) => Math.max(...b.map(p => p[0])) - Math.max(...a.map(p => p[0])))) {
    const h = h0.slice().reverse(); let hi = 0; h.forEach((p, i) => { if (p[0] > h[hi][0]) hi = i; });
    let oi = 0, bd = Infinity; o.forEach((p, i) => { const d = Math.hypot(p[0] - h[hi][0], p[1] - h[hi][1]); if (d < bd) { bd = d; oi = i; } });
    const hr = h.slice(hi).concat(h.slice(0, hi)); o = [...o.slice(0, oi + 1), ...hr, hr[0], o[oi], ...o.slice(oi + 1)]; }
  return o;
}
function height(t) {
  const h = parseFloat(t.height || t["building:height"]);
  if (h > 2 && h < 150) return h;
  const lv = parseFloat(t["building:levels"]);
  if (lv > 0 && lv < 40) return lv * 3.1 + (t["roof:levels"] ? 1.5 : .8);
  if (/^(garage|garages|shed|kiosk|hut|roof|carport|service)$/.test(t.building)) return 3;
  return null;                              // wird im Browser geschätzt
}
const KIND = { house: 1, terrace: 1, residential: 1, apartments: 1, detached: 1, semidetached_house: 1,
  retail: 2, commercial: 2, office: 2, supermarket: 2, kiosk: 2, train_station: 3, transportation: 3,
  church: 4, chapel: 4, cathedral: 4, basilica: 4, school: 5, college: 5, university: 5, industrial: 6, warehouse: 6, garage: 6, garages: 6, shed: 6 };
const ROAD_W = { primary: 18, secondary: 13, tertiary: 10, unclassified: 8, residential: 8, living_street: 6,
  service: 5, pedestrian: 7, footway: 2.5, path: 2.2, cycleway: 2.5, steps: 3, trunk: 20, primary_link: 9, secondary_link: 8 };
const CAR_ROAD = /^(primary|secondary|tertiary|unclassified|residential|trunk)$/;

// Läden und Cafés (Punkte): geben Häusern eine Ladenart, damit man hineingehen kann
const SHOPS = [];
const shopKind = t => t.shop === "bakery" || t.shop === "pastry" || t.shop === "confectionery" ? 1 : /^(cafe|restaurant|bar)$/.test(t.amenity) ? 2 : t.shop === "art" ? 3 : t.shop ? 4 : 0;

const plazas = [], water = [], buildings = [], roads = [], green = [], rail = [], funi = [], trees = [], lamps = [], names = [], walls = [], benches = [], fountains = [], street = [], river = [], bridges = [];
const flussRinge = [];   // Ringe von Fluss und Hafenbecken in Metern (nur für cfg.waterLevelM: Gelände dort unter den Wasserspiegel legen)
// Mauern, Stützmauern, Zäune/Geländer, Hecken: [Art (0 Mauer, 1 Stützmauer, 2 Zaun/Geländer, 3 Hecke), Höhe dm (0 = Regel), x0, z0, …]
const WALL = { wall: 0, city_wall: 0, retaining_wall: 1, fence: 2, railing: 2, handrail: 2, guard_rail: 2, hedge: 3 };
const nameIdx = n => { let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } return i; };

for (const el of osm.elements) {
  const t = el.tags || {};
  if (el.type === "node") {
    const p = xy(el); if (Math.hypot(...p) > R) continue;
    if (t.natural === "tree") trees.push(q(p[0]), q(p[1]));
    else if (t.highway === "street_lamp") lamps.push(q(p[0]), q(p[1]));
    else if (t.amenity === "bench") benches.push(q(p[0]), q(p[1]));
    else if (t.amenity === "fountain" || t.amenity === "drinking_water") fountains.push(q(p[0]), q(p[1]), t.amenity === "fountain" ? 1 : 0);
    // Straßenmöbel: [x, z, Art] mit 0 Métro-/U-Bahn-Eingang, 1 Litfaßsäule (Colonne Morris), 2 Kiosk, 3 Telefonzelle, 4 Briefkasten, 5 Bushaltestelle
    else if (t.railway === "subway_entrance") street.push(q(p[0]), q(p[1]), 0);
    else if (t.advertising === "column") street.push(q(p[0]), q(p[1]), 1);
    else if (t.shop === "kiosk" || t.amenity === "kiosk") street.push(q(p[0]), q(p[1]), 2);
    // London: rote Telefonzellen (K2/K6), Briefkästen (Pillar Box), Bushaltestellen
    else if (t.amenity === "telephone" && /^(K2|K6|booth)$/.test(t.booth || t.covered || "")) street.push(q(p[0]), q(p[1]), 3);
    else if (t.amenity === "post_box") street.push(q(p[0]), q(p[1]), 4);
    else if (t.highway === "bus_stop") street.push(q(p[0]), q(p[1]), 5);
    else if (shopKind(t)) SHOPS.push({ p, k: shopKind(t), name: t.name || "" });
    continue;
  }
  // Flüsse und Seen (z. B. die Seine): Ringe aus den Teilstücken einer Relation zusammensetzen; Inseln als innere Ringe
  if (t.natural === "water" || t.waterway === "riverbank") {
    if (cfg.wasserdoppelt?.includes(el.id)) continue;      // dieselbe Fläche ist zweimal in der Karte: zusammen heben sich die Ringe auf und das Meer fehlt
    const parts = el.type === "way" ? (el.geometry ? [{ role: "outer", geometry: el.geometry }] : []) : (el.members || []).filter(m => m.geometry && /^(outer|inner)$/.test(m.role));
    for (const role of ["outer", "inner"]) for (const g of stitch(parts.filter(m => m.role === role).map(m => m.geometry))) {
      const offen = g.length > 3 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon ? g.slice(0, -1) : g;   // geschlossene Wege offen vereinfachen (sonst fällt der Ring zusammen)
      const pts = simplify(offen.map(xy), .8); if (pts.length < 3 || !pts.some(p => Math.hypot(...p) < R + 300)) continue;
      river.push([role === "inner" ? 1 : 0, ...flat(pts)]);
      if (t.water === "river" || t.tidal === "yes" || t.waterway === "riverbank" || t.water === "dock" || t.waterway === "dock" || cfg.hafenbecken?.includes(el.id)) flussRinge.push(pts); }
    continue;
  }
  const outers = el.type === "way" ? (el.geometry ? [el.geometry] : [])
    : stitch((el.members || []).filter(m => m.role === "outer" && m.geometry).map(m => m.geometry));
  // Innenhöfe (innere Ringe einer Gebäude-Relation) werden über einen schmalen Schlitz in den Umriss eingebunden: ein einziger Ring, Wände auch zum Hof
  const holes = el.type === "relation" && t.building ? stitch((el.members || []).filter(m => m.role === "inner" && m.geometry).map(m => m.geometry)).map(g => ring(g)).filter(h => h.length >= 3 && Math.abs(area(h)) > 20) : [];
  for (const g of outers) {
    if (g.length < 2) continue;
    if (t.building && t.building !== "no" && !t.location?.startsWith("under")) {
      if (/^(wall|roof|ruins|construction|bridge|carport|no)$/.test(t.building) || t["building:part"] || t.layer < 0) continue;
      let pts = ring(g); if (pts.length < 3 || !inside(pts) || Math.abs(area(pts)) < 15) continue;
      if (holes.length) pts = keyhole(pts, holes);
      const per = pts.reduce((s, p, i) => s + Math.hypot(p[0] - pts[(i + 1) % pts.length][0], p[1] - pts[(i + 1) % pts.length][1]), 0);
      if (2 * Math.abs(area(pts)) / per < 1.6) continue;                    // schmale Streifen (Mauern, Durchgänge) sind keine Häuser
      buildings.push({ pts, h: height(t), k: KIND[t.building] || 0, name: t.name || "", c: centroid(pts), a: Math.abs(area(pts)),
        min: parseFloat(t.min_height) || (parseFloat(t["building:min_level"]) * 3.1) || 0, shop: shopKind(t) });
    } else if ((t.area === "yes" && /^(pedestrian|footway)$/.test(t.highway)) || /^(pedestrian|footway|steps|traffic_island)$/.test(t["area:highway"])) {
      const pts = ring(g, .2); if (pts.length < 3 || !inside(pts)) continue; plazas.push(flat(pts));             // Plätze und Fußgängerflächen als Fläche
    } else if (t.amenity === "fountain" && el.type === "way" && g.length > 3) {
      const pts = ring(g, .15); if (pts.length < 3 || !inside(pts)) continue; water.push(flat(pts));            // Brunnenbecken in echter Form
    } else if (t.highway && ROAD_W[t.highway] && !t.tunnel && t.indoor !== "yes" && !(parseFloat(t.level) < 0)) {   // Wege in Gebäuden und Krypten nicht
      const pts = simplify(g.map(xy), .6); if (!inside(pts)) continue;
      const w = parseFloat(t.width) > 1 ? parseFloat(t.width) : ROAD_W[t.highway];
      const kind = cfg.busRoads?.includes(t.name) && CAR_ROAD.test(t.highway) ? 3 : CAR_ROAD.test(t.highway) && t.oneway !== "-1" ? (cfg.mainRoads?.includes(t.name) ? 2 : 1) : t.highway === "steps" ? 4 : 0;
      if (t.bridge && t.bridge !== "no") bridges.push(roads.length);                   // Brücken: Höhe nicht vom Gelände (darunter liegt der Fluss)
      roads.push([Math.round(w * 10), kind, ...flat(pts)]);
    } else if (/^(park|garden|playground|pitch|common)$/.test(t.leisure) || /^(grass|recreation_ground|village_green|meadow|cemetery|allotments|vineyard)$/.test(t.landuse)) {
      const pts = ring(g); if (pts.length < 3 || !inside(pts)) continue;
      green.push([t.landuse === "cemetery" ? 1 : t.landuse === "vineyard" ? 2 : 0, ...flat(pts)]);
    } else if (t.barrier in WALL) {
      const pts = simplify(g.map(xy), .3); if (!inside(pts)) continue;
      walls.push([WALL[t.barrier], Math.round((parseFloat(t.height) > 0 && parseFloat(t.height) < 15 ? parseFloat(t.height) : 0) * 10), ...flat(pts)]);
    } else if (t.amenity === "fountain" && el.type === "way") {
      const pts = ring(g); if (pts.length < 3 || !inside(pts)) continue; const c = centroid(pts); fountains.push(q(c[0]), q(c[1]), 1);
    } else if (/^(tree_row)$/.test(t.natural)) {
      const pts = g.map(xy); for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); for (let d = 0; d < l; d += 8) { const f = d / l; trees.push(q(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f), q(pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f)); } }
    } else if (t.railway === "funicular") {
      funi.push(flat(g.map(xy)));
    } else if (/^(rail|light_rail)$/.test(t.railway) && !t.tunnel) {
      const pts = simplify(g.map(xy), .8); if (!inside(pts)) continue;
      rail.push(flat(pts));
    }
  }
}

// Wahrzeichen: Häuser am Ort eines selbst gebauten Wahrzeichens fallen weg
const marks = cfg.landmarks.map(m => ({ ...m, xz: ll(m.lat, m.lon) }));
// clearKlein [Radius, Fläche]: nur kleine Bauten im weiteren Umkreis (z. B. die kleinen Pyramiden; der Louvre-Palast bleibt)
const kept = buildings.filter(b => !marks.some(m => (m.clear && Math.hypot(b.c[0] - m.xz[0], b.c[1] - m.xz[1]) < m.clear) ||
  (m.weg || []).some(([dx, dz, r]) => Math.hypot(b.c[0] - m.xz[0] - dx, b.c[1] - m.xz[1] - dz) < r) ||   // weitere Stellen, die das Modell selbst baut (Abstand zum Wahrzeichen in Metern)
  (m.clearKlein && b.a < m.clearKlein[1] && Math.hypot(b.c[0] - m.xz[0], b.c[1] - m.xz[1]) < m.clearKlein[0])));
// Läden auf die Häuser verteilen, in denen sie liegen (nächstes Haus bis 12 m)
for (const s of SHOPS) { let best = null, bd = 12; for (const b of kept) { const d = Math.hypot(b.c[0] - s.p[0], b.c[1] - s.p[1]) - Math.sqrt(b.a / Math.PI); if (d < bd) { bd = d; best = b; } } if (best && !best.shop) { best.shop = s.k; if (s.name && !best.name) best.name = s.name; } }
// Reihenfolge: von der Mitte nach außen (das Spiel verteilt danach auf die Viertel)
kept.sort((a, b) => Math.hypot(...a.c) - Math.hypot(...b.c));

const out = {
  attribution: "© OpenStreetMap-Mitwirkende, ODbL 1.0 – openstreetmap.org/copyright",
  name: cfg.name, stadt: cfg.stadt, origin: cfg.origin, radius: R, scale: .1,
  hill: cfg.hill ? { ...cfg.hill, xz: ll(cfg.hill.lat, cfg.hill.lon).map(v => Math.round(v)) } : null,
  districts: cfg.districts.map(([n, lat, lon, bonus]) => [n, ...ll(lat, lon).map(v => Math.round(v)), bonus]),
  landmarks: marks.map(({ name, type, d, at, rot, bau, ziegel, clear, xz }) => ({ name, type, d, at, rot: rot || 0, ...(bau ? { bau } : {}), ...(ziegel ? { ziegel } : {}), ...(clear ? { clear } : {}), x: Math.round(xz[0] * 10) / 10, z: Math.round(xz[1] * 10) / 10 })),
  names,
  // je Gebäude: [Höhe dm (0 = unbekannt), Art, Name-Index (-1), Laden (0 keiner, 1 Bäckerei, 2 Café, 3 Atelier, 4 Laden), Sockel dm, x0, z0, x1, z1, …]
  b: kept.map(b => [b.h ? Math.round(b.h * 10) : 0, b.k, b.name ? nameIdx(b.name) : -1, b.shop || 0, Math.round(b.min * 10), ...flat(b.pts)]),
  // Straßen: [Breite dm, Art (0 Fußweg, 1 Gasse, 2 Hauptstraße, 3 Busstraße, 4 Treppe), x0, z0, …]
  roads, green, rail, funi, trees, lamps, walls, benches, fountains, plazas, water, street, river, bridges
};
// Echtes Gelände (IGN): Raster in Metern rund um die Mitte, Höhen in dm über dem tiefsten Punkt
if (demFile) {
  const sampler = D => { const Z = D.z; return (x, z) => { const lon = LON0 + x / KX, lat = LAT0 - z / KZ, fc = (lon - D.west) / D.dLon, fr = (D.nord - lat) / D.dLat;
    const c = Math.max(0, Math.min(D.spalten - 2, Math.floor(fc))), r = Math.max(0, Math.min(D.zeilen - 2, Math.floor(fr))), u = Math.max(0, Math.min(1, fc - c)), v = Math.max(0, Math.min(1, fr - r));
    const g = (rr, cc) => { const h = Z[rr * D.spalten + cc]; return h > -100 ? h : null; };
    const a = g(r, c), b = g(r, c + 1), cc2 = g(r + 1, c), d = g(r + 1, c + 1), vals = [a, b, cc2, d];
    if (vals.some(h => h === null)) { const ok = vals.filter(h => h !== null); return ok.length ? ok.reduce((s2, h) => s2 + h, 0) / ok.length : 0; }
    return (a * (1 - u) + b * u) * (1 - v) + (cc2 * (1 - u) + d * u) * v; }; };
  const D = JSON.parse(strip(readFileSync(demFile, "utf8"))), at = sampler(D), STEP = 4, EXT = R + 260, N = Math.round(2 * EXT / STEP) + 1;
  const hs = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hs.push(at(-EXT + i * STEP, -EXT + j * STEP));
  // cfg.waterLevelM (London): fester Wasserspiegel in m. Im LiDAR liegt die Themse nicht immer am tiefsten Punkt (Gezeiten, gefüllte Wasserflächen),
  // darum wird das Gelände in den OSM-Flussflächen unter den Spiegel gelegt und Land außerhalb knapp darüber (sonst stünde Land unter Wasser).
  const nass = (x0, z0, st, nx, nz) => { const m = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) { const z = z0 + j * st, xs = [];
      for (const R2 of flussRinge) for (let k = 0, l = R2.length - 1; k < R2.length; l = k++) { const [ax, az] = R2[l], [bx, bz] = R2[k];
        if ((az > z) !== (bz > z)) xs.push(ax + (z - az) / (bz - az) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / st)); i < nx && x0 + i * st <= xs[k + 1]; i++) m[j * nx + i] = 1; }
    return m; };
  const WLM = cfg.waterLevelM, setzen = (arr, m) => { for (let k = 0; k < arr.length; k++) arr[k] = m[k] ? Math.min(arr[k], WLM - 2) : Math.max(arr[k], WLM + .6); };
  if (WLM != null) setzen(hs, nass(-EXT, -EXT, STEP, N, N));
  const base = Math.floor(hs.reduce((m, h) => Math.min(m, h), Infinity));
  out.dem = { quelle: D.quelle, x0: -EXT, z0: -EXT, step: STEP, n: N, base, h: hs.map(h => Math.round((h - base) * 10)) };
  out.hill = null;
  if (cfg.river) {      // Fluss aus dem Gelände: die Wasserfläche ist im LiDAR der tiefste, ganz flache Teil (Seine in Paris ca. 26,5 m)
    const hist = new Map(); hs.forEach(h => { const k = Math.round(h * 2) / 2; hist.set(k, (hist.get(k) || 0) + 1); });
    const lows = [...hist.entries()].filter(([, c]) => c > hs.length * .01).sort((a, b) => a[0] - b[0]);
    const wl = WLM != null ? WLM : lows[0][0] + .6; out.waterLevel = Math.round((wl - base) * 10);
    console.log(`Wasserspiegel ${wl.toFixed(1)} m (${hs.filter(h => h < wl).length} Rasterpunkte Wasser)`);
  }
  if (fineFile) {       // feines Raster (1 m) im eigenen Ausschnitt, gleiche Grundhöhe
    const F = JSON.parse(strip(readFileSync(fineFile, "utf8"))), atF = sampler(F);
    const [xa, za] = ll(F.nord, F.west), [xb, zb] = ll(F.nord - (F.zeilen - 1) * F.dLat, F.west + (F.spalten - 1) * F.dLon);
    const SF = cfg.fineStep || 1;   // Rasterweite in m (größer = kleinere Datei)
    const x0 = Math.ceil(xa) + 1, z0 = Math.ceil(za) + 1, nx = Math.floor((xb - x0) / SF) - 1, nz = Math.floor((zb - z0) / SF) - 1, h = [];
    const hf = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hf.push(atF(x0 + i * SF, z0 + j * SF));
    if (WLM != null) setzen(hf, nass(x0, z0, SF, nx + 1, nz + 1));
    hf.forEach(v => h.push(Math.round((Math.max(v, base) - base) * 10)));
    out.demf = { x0, z0, step: SF, nx: nx + 1, nz: nz + 1, h };
    console.log(`Feines Gelände ${nx + 1}×${nz + 1} m ab (${x0}, ${z0})`);
  }
}
writeFileSync(outFile, JSON.stringify(out));
console.log(`${plazas.length} Plätze, ${water.length} Becken, ${walls.length} Mauern/Zäune/Hecken, ${benches.length / 2} Bänke, ${fountains.length / 3} Brunnen, ${street.length / 3} Métro/Säulen/Kioske, ${river.length} Wasserringe, ${bridges.length} Brücken${out.dem ? `, Gelände ${out.dem.n}×${out.dem.n} Punkte (IGN)` : ""}`);
const kb = Math.round(Buffer.byteLength(JSON.stringify(out)) / 1024);
console.log(`${kept.length} Gebäude (${buildings.length - kept.length} unter Wahrzeichen), ${roads.length} Straßen, ${green.length} Grünflächen, ${funi.length} Standseilbahn, ${trees.length / 2} Bäume, ${lamps.length / 2} Laternen, ${SHOPS.length} Läden → ${outFile} (${kb} KB)`);
