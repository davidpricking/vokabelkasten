#!/usr/bin/env python3
"""Schneidet die Grundfläche selbst gebauter Wahrzeichen aus großen OSM-Häusern heraus.

Manche Wahrzeichen liegen in einem riesigen OSM-Gebäude (z. B. die Conciergerie im Palais de Justice).
Das Abstandskriterium „clear“ in stadt-osm.mjs würde dann den ganzen Block löschen. Dieses Skript
zieht stattdessen ein Rechteck in Wahrzeichen-Koordinaten ab („cut“: [x0, x1, z0, z1] in m, in der
Stadt-Konfiguration beim Wahrzeichen) und schreibt die Reststücke als eigene Häuser zurück.

Aufruf nach stadt-osm.mjs und den LiDAR-Schritten:
  python3 tools/wahrzeichen-aussparen.py tools/staedte/paris-cite.json
Braucht: pip install shapely
"""
import json, math, sys
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

cfg = json.load(open(sys.argv[1], encoding="utf-8"))
out = cfg["out"]; D = json.load(open(out, encoding="utf-8"))
cuts = []
for c in cfg["landmarks"]:
    if not c.get("cut"): continue
    m = next(l for l in D["landmarks"] if l["name"] == c["name"]); th = m.get("rot", 0)
    x0, x1, z0, z1 = c["cut"]
    w = lambda lx, lz: (m["x"] + lx * math.cos(th) + lz * math.sin(th), m["z"] - lx * math.sin(th) + lz * math.cos(th))   # wie three.js rotation.y
    cuts.append(Polygon([w(x0, z0), w(x1, z0), w(x1, z1), w(x0, z1)]))
# „nehmen“: OSM-Häuser mit diesen Namen gehen ganz an das Wahrzeichen über (Grundriss in Wahrzeichen-Koordinaten, Höhe),
# das Wahrzeichen baut sie dann selbst mit eigener Fassade (z. B. Palais de Chaillot am Trocadéro)
taken = 0
for c in cfg["landmarks"]:
    if not c.get("nehmen"): continue
    m = next(l for l in D["landmarks"] if l["name"] == c["name"]); m["type"] = c["type"]; th = m.get("rot", 0); polys = []; keep = []
    for b in D["b"]:
        nm = D["names"][b[2]] if b[2] >= 0 else ""
        if nm in c["nehmen"]:
            p = b[5:]; loc = []
            for k in range(0, len(p), 2):
                dx, dz = p[k] / 10 - m["x"], p[k + 1] / 10 - m["z"]
                loc += [round((dx * math.cos(th) - dz * math.sin(th)) * 10), round((dx * math.sin(th) + dz * math.cos(th)) * 10)]
            polys.append([b[0]] + loc); taken += 1
        else: keep.append(b)
    m["polys"] = polys; D["b"] = keep
if not cuts and not taken: sys.exit("keine Wahrzeichen mit „cut“ oder „nehmen“")
cut = unary_union(cuts) if cuts else Polygon()
nb, changed = [], 0
for b in D["b"]:
    p = b[5:]; poly = Polygon([(p[k] / 10, p[k + 1] / 10) for k in range(0, len(p), 2)])
    if not poly.is_valid: poly = poly.buffer(0)
    if cut.is_empty or not poly.intersects(cut): nb.append(b); continue
    rest = poly.difference(cut); changed += 1
    # Löcher (Wahrzeichen ganz im Inneren eines Blocks) gibt es im Datenformat nicht: solche Stücke an der Lochmitte senkrecht teilen
    parts, todo = [], list(getattr(rest, "geoms", [rest]))
    while todo:
        q = todo.pop()
        if q.geom_type != "Polygon": continue
        if not q.interiors: parts.append(q); continue
        hx = q.interiors[0].centroid.x; x0, z0, x1, z1 = q.bounds
        for half in (box(x0 - 1, z0 - 1, hx, z1 + 1), box(hx, z0 - 1, x1 + 1, z1 + 1)):
            r = q.intersection(half); todo += list(getattr(r, "geoms", [r]))
    for part in parts:
        if part.geom_type != "Polygon" or part.area < 20: continue
        ring = list(part.exterior.coords)[:-1]
        nb.append(b[:5] + [v for x, z in ring for v in (round(x * 10), round(z * 10))])
D["b"] = nb
json.dump(D, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"{taken} Häuser übernommen, {changed} Häuser beschnitten, jetzt {len(nb)} Häuser → {out}")
