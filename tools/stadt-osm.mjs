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

const plazas = [], water = [], buildings = [], roads = [], green = [], rail = [], funi = [], trees = [], lamps = [], names = [], walls = [], benches = [], fountains = [], street = [];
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
    // Straßenmöbel: [x, z, Art] mit 0 Métro-Eingang, 1 Litfaßsäule (Colonne Morris), 2 Kiosk
    else if (t.railway === "subway_entrance") street.push(q(p[0]), q(p[1]), 0);
    else if (t.advertising === "column") street.push(q(p[0]), q(p[1]), 1);
    else if (t.shop === "kiosk" || t.amenity === "kiosk") street.push(q(p[0]), q(p[1]), 2);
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
    } else if ((t.area === "yes" && /^(pedestrian|footway)$/.test(t.highway)) || /^(pedestrian|footway|steps|traffic_island)$/.test(t["area:highway"])) {
      const pts = ring(g, .2); if (pts.length < 3 || !inside(pts)) continue; plazas.push(flat(pts));             // Plätze und Fußgängerflächen als Fläche
    } else if (t.amenity === "fountain" && el.type === "way" && g.length > 3) {
      const pts = ring(g, .15); if (pts.length < 3 || !inside(pts)) continue; water.push(flat(pts));            // Brunnenbecken in echter Form
    } else if (t.highway && ROAD_W[t.highway] && !t.tunnel) {
      const pts = simplify(g.map(xy), .6); if (!inside(pts)) continue;
      const w = parseFloat(t.width) > 1 ? parseFloat(t.width) : ROAD_W[t.highway];
      const kind = cfg.busRoads?.includes(t.name) ? 3 : CAR_ROAD.test(t.highway) && t.oneway !== "-1" ? (cfg.mainRoads?.includes(t.name) ? 2 : 1) : t.highway === "steps" ? 4 : 0;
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
  roads, green, rail, funi, trees, lamps, walls, benches, fountains, plazas, water, street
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
  const base = Math.floor(hs.reduce((m, h) => Math.min(m, h), Infinity));
  out.dem = { quelle: D.quelle, x0: -EXT, z0: -EXT, step: STEP, n: N, base, h: hs.map(h => Math.round((h - base) * 10)) };
  out.hill = null;
  if (fineFile) {       // feines Raster (1 m) im eigenen Ausschnitt, gleiche Grundhöhe
    const F = JSON.parse(strip(readFileSync(fineFile, "utf8"))), atF = sampler(F);
    const [xa, za] = ll(F.nord, F.west), [xb, zb] = ll(F.nord - (F.zeilen - 1) * F.dLat, F.west + (F.spalten - 1) * F.dLon);
    const x0 = Math.ceil(xa) + 1, z0 = Math.ceil(za) + 1, nx = Math.floor(xb - x0) - 1, nz = Math.floor(zb - z0) - 1, h = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) h.push(Math.round((atF(x0 + i, z0 + j) - base) * 10));
    out.demf = { x0, z0, step: 1, nx: nx + 1, nz: nz + 1, h };
    console.log(`Feines Gelände ${nx + 1}×${nz + 1} m ab (${x0}, ${z0})`);
  }
}
writeFileSync(outFile, JSON.stringify(out));
console.log(`${plazas.length} Plätze, ${water.length} Becken, ${walls.length} Mauern/Zäune/Hecken, ${benches.length / 2} Bänke, ${fountains.length / 3} Brunnen, ${street.length / 3} Métro/Säulen/Kioske${out.dem ? `, Gelände ${out.dem.n}×${out.dem.n} Punkte (IGN)` : ""}`);
const kb = Math.round(Buffer.byteLength(JSON.stringify(out)) / 1024);
console.log(`${kept.length} Gebäude (${buildings.length - kept.length} unter Wahrzeichen), ${roads.length} Straßen, ${green.length} Grünflächen, ${funi.length} Standseilbahn, ${trees.length / 2} Bäume, ${lamps.length / 2} Laternen, ${SHOPS.length} Läden → ${outFile} (${kb} KB)`);
