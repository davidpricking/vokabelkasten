#!/usr/bin/env python3
"""Stadtring: die Häuser rund um ein Viertel als einfache Kästen (nur für den Blick in die Ferne).
Liest eine Overpass-Antwort mit „out tags bb“ (alle Häuser im weiten Umkreis) und schreibt in die Teil-Datei
„ring“: flache Liste [x, z, breite, tiefe, höhe] in dm, Mittelpunkt in Viertel-Koordinaten (x Ost, z Süd).
Nur Häuser außerhalb des Viertels (radius) bis radius + WEIT. Daten © OpenStreetMap-Mitwirkende (ODbL).
  python3 tools/stadtring.py <osm-ring.json> <teil.json> [weit=1500] [max=9000]"""
import sys, json, math, re
osm, teil = sys.argv[1], sys.argv[2]
WEIT = float(sys.argv[3]) if len(sys.argv) > 3 else 1500; MAXN = int(sys.argv[4]) if len(sys.argv) > 4 else 9000
D = json.load(open(teil, encoding="utf-8")); LAT0, LON0 = D["origin"]; R = D["radius"]
KX = math.cos(LAT0 * math.pi / 180) * 111320; KZ = 110540
def num(s):
    m = re.match(r"\s*([0-9]+(?:[.,][0-9]+)?)", str(s or "")); return float(m[1].replace(",", ".")) if m else None
out = []
for e in json.load(open(osm, encoding="utf-8"))["elements"]:
    b, t = e.get("bounds"), e.get("tags", {})
    if not b or t.get("building") in (None, "no", "roof", "construction") or t.get("tower:construction") == "lattice" or t.get("man_made") in ("tower", "mast"): continue
    x0 = (b["minlon"] - LON0) * KX; x1 = (b["maxlon"] - LON0) * KX; z0 = -(b["maxlat"] - LAT0) * KZ; z1 = -(b["minlat"] - LAT0) * KZ
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    r = math.hypot(cx, cz)
    if r < R - 10 or r > R + WEIT or w * d < 60 or max(w, d) > 160: continue
    h = num(t.get("height")) or ((num(t.get("building:levels")) or 0) * 3.1 + 2.5 if t.get("building:levels") else None) or 17
    s = .86 if w * d > 400 else .92                         # Umrisskasten etwas kleiner: schräge Häuser füllen ihn nicht ganz
    out.append((w * d, [round(cx * 10), round(cz * 10), round(w * s * 10), round(d * s * 10), round(min(h, 120) * 10)]))
out.sort(key=lambda a: -a[0]); out = out[:MAXN]
D["ring"] = [v for _, a in out for v in a]
json.dump(D, open(teil, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(out)} Häuser im Ring → {teil}")
