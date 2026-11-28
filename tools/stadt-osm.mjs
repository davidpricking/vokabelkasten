// Baut die Daten eines Stadtteils für welt/stadt.js aus einer Overpass-Antwort (OpenStreetMap, "out geom").
//   node tools/stadt-osm.mjs tools/staedte/paris-montmartre.json osm-montmartre.json
// Die Abfrage steht neben der Einstellungsdatei (tools/paris-montmartre.overpassql).
// Daten © OpenStreetMap-Mitwirkende, ODbL 1.0. Die erzeugte Datei ist eine abgeleitete Datenbank und steht ebenfalls unter der ODbL.
import { readFileSync, writeFileSync } from "node:fs";

const [, , cfgFile, inFile, outArg] = process.argv;
if (!cfgFile || !inFile) { console.error("Aufruf: node tools/stadt-osm.mjs <einstellungen.json> <overpass.json> [ausgabe.json]"); process.exit(1); }
const cfg = JSON.parse(readFileSync(cfgFile, "utf8"));
const osm = JSON.parse(readFileSync(inFile, "utf8"));
const outFile = outArg || cfg.out;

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

const buildings = [], roads = [], green = [], rail = [], funi = [], trees = [], lamps = [], names = [];
const nameIdx = n => { let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } return i; };

for (const el of osm.elements) {
  const t = el.tags || {};
  if (el.type === "node") {
    const p = xy(el); if (Math.hypot(...p) > R) continue;
    if (t.natural === "tree") trees.push(q(p[0]), q(p[1]));
    else if (t.highway === "street_lamp") lamps.push(q(p[0]), q(p[1]));
    else if (shopKind(t)) SHOPS.push({ p, k: shopKind(t), name: t.name || "" });
    continue;
  }
  const outers = el.type === "way" ? (el.geometry ? [el.geometry] : [])
    : (el.members || []).filter(m => m.role === "outer" && m.geometry).map(m => m.geometry);
  for (const g of outers) {
    if (g.length < 2) continue;
    if (t.building && t.building !== "no" && !t.location?.startsWith("under")) {
      if (/^(wall|roof|ruins|construction|bridge|carport|no)$/.test(t.building) || t["building:part"] || t.layer < 0) continue;
      const pts = ring(g); if (pts.length < 3 || !inside(pts) || Math.abs(area(pts)) < 15) continue;
      const per = pts.reduce((s, p, i) => s + Math.hypot(p[0] - pts[(i + 1) % pts.length][0], p[1] - pts[(i + 1) % pts.length][1]), 0);
      if (2 * Math.abs(area(pts)) / per < 1.6) continue;                    // schmale Streifen (Mauern, Durchgänge) sind keine Häuser
      buildings.push({ pts, h: height(t), k: KIND[t.building] || 0, name: t.name || "", c: centroid(pts), a: Math.abs(area(pts)),
        min: parseFloat(t.min_height) || (parseFloat(t["building:min_level"]) * 3.1) || 0, shop: shopKind(t) });
    } else if (t.highway && ROAD_W[t.highway] && !t.tunnel) {
      const pts = simplify(g.map(xy), .6); if (!inside(pts)) continue;
      const w = parseFloat(t.width) > 1 ? parseFloat(t.width) : ROAD_W[t.highway];
      const kind = cfg.busRoads?.includes(t.name) ? 3 : CAR_ROAD.test(t.highway) && t.oneway !== "-1" ? (cfg.mainRoads?.includes(t.name) ? 2 : 1) : t.highway === "steps" ? 4 : 0;
      roads.push([Math.round(w * 10), kind, ...flat(pts)]);
    } else if (/^(park|garden|playground|pitch|common)$/.test(t.leisure) || /^(grass|recreation_ground|village_green|meadow|cemetery|allotments|vineyard)$/.test(t.landuse)) {
      const pts = ring(g); if (pts.length < 3 || !inside(pts)) continue;
      green.push([t.landuse === "cemetery" ? 1 : t.landuse === "vineyard" ? 2 : 0, ...flat(pts)]);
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
const kept = buildings.filter(b => !marks.some(m => m.clear && Math.hypot(b.c[0] - m.xz[0], b.c[1] - m.xz[1]) < m.clear));
// Läden auf die Häuser verteilen, in denen sie liegen (nächstes Haus bis 12 m)
for (const s of SHOPS) { let best = null, bd = 12; for (const b of kept) { const d = Math.hypot(b.c[0] - s.p[0], b.c[1] - s.p[1]) - Math.sqrt(b.a / Math.PI); if (d < bd) { bd = d; best = b; } } if (best && !best.shop) { best.shop = s.k; if (s.name && !best.name) best.name = s.name; } }
// Reihenfolge: von der Mitte nach außen (das Spiel verteilt danach auf die Viertel)
kept.sort((a, b) => Math.hypot(...a.c) - Math.hypot(...b.c));

const out = {
  attribution: "© OpenStreetMap-Mitwirkende, ODbL 1.0 – openstreetmap.org/copyright",
  name: cfg.name, stadt: cfg.stadt, origin: cfg.origin, radius: R, scale: .1,
  hill: cfg.hill ? { ...cfg.hill, xz: ll(cfg.hill.lat, cfg.hill.lon).map(v => Math.round(v)) } : null,
  districts: cfg.districts.map(([n, lat, lon, bonus]) => [n, ...ll(lat, lon).map(v => Math.round(v)), bonus]),
  landmarks: marks.map(({ name, type, d, at, rot, xz }) => ({ name, type, d, at, rot: rot || 0, x: Math.round(xz[0] * 10) / 10, z: Math.round(xz[1] * 10) / 10 })),
  names,
  // je Gebäude: [Höhe dm (0 = unbekannt), Art, Name-Index (-1), Laden (0 keiner, 1 Bäckerei, 2 Café, 3 Atelier, 4 Laden), Sockel dm, x0, z0, x1, z1, …]
  b: kept.map(b => [b.h ? Math.round(b.h * 10) : 0, b.k, b.name ? nameIdx(b.name) : -1, b.shop || 0, Math.round(b.min * 10), ...flat(b.pts)]),
  // Straßen: [Breite dm, Art (0 Fußweg, 1 Gasse, 2 Hauptstraße, 3 Busstraße, 4 Treppe), x0, z0, …]
  roads, green, rail, funi, trees, lamps
};
writeFileSync(outFile, JSON.stringify(out));
const kb = Math.round(Buffer.byteLength(JSON.stringify(out)) / 1024);
console.log(`${kept.length} Gebäude (${buildings.length - kept.length} unter Wahrzeichen), ${roads.length} Straßen, ${green.length} Grünflächen, ${funi.length} Standseilbahn, ${trees.length / 2} Bäume, ${lamps.length / 2} Laternen, ${SHOPS.length} Läden → ${outFile} (${kb} KB)`);
