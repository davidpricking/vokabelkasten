#!/usr/bin/env python3
"""Kanal eines Viertels mit Schleusen: Wasserflächen auf verschiedenen Höhen, Ufermauern, Schleusentore.
  python3 tools/kanal.py <water.parquet aus tools/overture-osm.py> <viertel.json> <ausgabe.json> <breite> <länge>
Uferlinien und Schleusen: © OpenStreetMap-Mitwirkende, ODbL 1.0 (über Overture Maps). Wasserstände: aus dem Gelände der Viertel-Datei (dort ist der Kanal eben).
Ausgabe (Zehntelmeter): w = Wasserflächen [y, [Außenring, Inselring …]], u = Uferkanten [y, y der Mauerkrone oder 0, Art 0 Ufer / 1 Schleusenkammer / 2 Insel, x, z, x, z …], i = Inseln an Schleusen [y, x, z …], m = Fahrweg für Boote, t = Tore [x1, z1, x2, z2, y oben, y unten, 1 = zum Oberwasser]
Braucht pyarrow, shapely, numpy (nur beim Bauen, nicht in der App)."""
import json, sys, math, statistics
import numpy as np, pyarrow.parquet as pq, shapely
from shapely import wkb
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import split, unary_union

quelle, viertel, aus = sys.argv[1:4]; LAT, LON = map(float, sys.argv[4:6])
d = json.load(open(viertel)); m = d["dem"]; KX = 111320 * math.cos(math.radians(LAT)); KZ = 110540
hoch = lambda x, z: m["h"][round((z - m["z0"]) / m["step"]) * m["n"] + round((x - m["x0"]) / m["step"])] / 10
xy = lambda g: shapely.transform(g, lambda p: np.column_stack(((p[:, 0] - LON) * KX, -(p[:, 1] - LAT) * KZ)))
rahmen = box(m["x0"] + 6, m["z0"] + 6, -m["x0"] - 6, -m["z0"] - 6)
fl, schl, weg = [], [], []
for r in pq.read_table(quelle).to_pylist():
    g = wkb.loads(r["geometry"]); name = (r.get("names") or {}).get("primary") or ""
    if r.get("class") != "canal": continue
    if g.geom_type.endswith("Polygon"): fl.append(xy(g))
    elif "lock" in name.lower(): schl.append((name, xy(g)))
    if g.geom_type == "LineString": weg.append(xy(g))
fl = unary_union([f.buffer(.05) for f in fl]).intersection(rahmen).simplify(.12)
teile = list(fl.geoms) if fl.geom_type == "MultiPolygon" else [fl]
tore_l = []
for name, g in schl:
    a, b = np.array(g.coords[0]), np.array(g.coords[-1]); v = (b - a) / np.linalg.norm(b - a); n = np.array([-v[1], v[0]])
    for p in (a, b): tore_l.append((name, LineString([p - n * 14, p + n * 14])))
stuecke = teile
for _, l in tore_l: stuecke = [q for s in stuecke for q in split(s, l).geoms if q.geom_type == "Polygon" and q.area > .5]
def stand(p):
    k = p.buffer(-2.2); k = k if not k.is_empty else p.buffer(-1); b = k.bounds; v = [hoch(x, z) for x in np.arange(math.ceil(b[0] / 4) * 4, b[2], 4) for z in np.arange(math.ceil(b[1] / 4) * 4, b[3], 4) if k.contains(Point(x, z))]
    return round(min(statistics.mode(v), sorted(v)[len(v) * 3 // 10]), 1) if v else None   # die ebene Wasserfläche ist der häufigste Wert, das Ufer liegt darüber
kammer = [any(LineString(g).distance(s) < 12 and s.centroid.distance(g) < 16 and s.area < 260 for _, g in schl) for s in stuecke]
hoehe = [None if k else stand(s) for s, k in zip(stuecke, kammer)]
for i, s in enumerate(stuecke):   # Kammern: abwechselnd voll und leer, so sieht man, wie eine Schleuse arbeitet
    if kammer[i]:
        nb = sorted({hoehe[j] for j, t in enumerate(stuecke) if not kammer[j] and t.distance(s) < .3 and hoehe[j] is not None}); 
        if nb: hoehe[i] = nb[-1] if sum(kammer[:i]) % 2 else nb[0]
for s, k, h in zip(stuecke, kammer, hoehe): print("Kammer" if k else "Wasser", round(s.area), "m²", h, [round(v) for v in s.bounds])
Z = lambda pts: [round(v * 10) for p in pts for v in p[:2]]
w = [[round(h * 10), [Z(s.exterior.coords[:-1])] + [Z(i.coords[:-1]) for i in s.interiors]] for s, h in zip(stuecke, hoehe) if h is not None]
finde = lambda x, z: next((h for s, h in zip(stuecke, hoehe) if h is not None and s.distance(Point(x, z)) < .06), None)
inseln = [(Polygon(i), max([o for s, o, ka in zip(stuecke, hoehe, kammer) if o is not None and s.distance(Polygon(i)) < 1])) for t in teile for i in t.interiors if any(ka and s.distance(Polygon(i)) < 1 for s, ka in zip(stuecke, kammer))]
u = []; rand = rahmen.exterior.buffer(.3)
schnitt = unary_union([l for _, l in tore_l]) if tore_l else None
for t in teile:
    for ring in [t.exterior, *t.interiors]:
        r = shapely.geometry.polygon.orient(Polygon(ring), 1 if ring is t.exterior else -1).exterior   # Wasser liegt immer auf derselben Seite
        l = LineString(r.coords); st = list(split(l, schnitt).geoms) if schnitt is not None and l.intersects(schnitt) else [l]
        for q in st:
            p = [c for c in q.coords]; kette = []
            for a, b in zip(p, p[1:]):
                if rand.contains(LineString([a, b])):
                    if len(kette) > 1: u.append(kette)
                    kette = []; continue
                kette = kette or [a]; kette.append(b)
            if len(kette) > 1: u.append(kette)
ufer = []
for k in u:
    a, b = k[len(k) // 2 - 1], k[len(k) // 2]; mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; h = finde(mx, mz)
    oben = max([o for s, o, ka in zip(stuecke, hoehe, kammer) if not ka and o is not None and s.distance(Point(mx, mz)) < 40] + [h]) if any(ka and s.distance(Point(mx, mz)) < .1 for s, ka in zip(stuecke, kammer)) else h
    if h is not None: 
        ins = next((o for q, o in inseln if q.distance(Point(mx, mz)) < .2), None); ka = any(ka and s.distance(Point(mx, mz)) < .1 for s, ka in zip(stuecke, kammer))
        ufer.append([round(h * 10), round((ins or oben) * 10) if ins or ka else 0, 2 if ins else 1 if ka else 0] + Z(k))
t = []
for name, l in tore_l:
    q = l.intersection(fl); segs = [s for s in (q.geoms if hasattr(q, "geoms") else [q]) if s.geom_type == "LineString" and s.length > 2]
    for s in segs:
        (x1, z1), (x2, z2) = s.coords[0], s.coords[-1]; n = np.array([-(z2 - z1), x2 - x1]) / s.length; c = np.array([(x1 + x2) / 2, (z1 + z2) / 2])
        h1, h2 = finde(*(c + n * 1)), finde(*(c - n * 1))
        if h1 is None or h2 is None: continue
        nachbar = [h for st, h, k in zip(stuecke, hoehe, kammer) if not k and h is not None and st.distance(Point(c)) < 60]
        t.append([*Z([(x1, z1), (x2, z2)]), round(max(nachbar) * 10), round(min(h1, h2) * 10), 1 if h1 >= h2 else -1]); print("Tor", name, round(s.length, 1), "m", h1, h2)
from shapely.ops import linemerge
w_l = linemerge([g for g in weg if g.length > 60]); w_l = max(w_l.geoms if hasattr(w_l, "geoms") else [w_l], key=lambda g: g.intersection(rahmen).length).intersection(rahmen); w_l = max(w_l.geoms, key=lambda g: g.length) if hasattr(w_l, "geoms") else w_l
gross = max((s for s, k in zip(stuecke, kammer) if not k and s.distance(w_l) < 1), key=lambda s: s.intersection(w_l).length); weg_m = gross.buffer(-1).intersection(w_l); weg_m = max(weg_m.geoms, key=lambda g: g.length) if hasattr(weg_m, "geoms") else weg_m; print("Fahrweg", round(weg_m.length), "m", weg_m.coords[0], weg_m.coords[-1])
json.dump({"quelle": "© OpenStreetMap-Mitwirkende, ODbL 1.0", "w": w, "u": ufer, "t": t, "i": [[round(o * 10)] + Z(q.exterior.coords[:-1]) for q, o in inseln], "m": [round(finde(*weg_m.interpolate(.5, normalized=True).coords[0]) * 10)] + Z(weg_m.simplify(.4).coords)}, open(aus, "w"), separators=(",", ":"), ensure_ascii=False)
