#!/usr/bin/env python3
"""Mittellinie der Seine aus city.fluss (welt/paris/stadt.json) für die Ausflugsschiffe.
Senkrechte Schnitte alle 15 m (Länge), je Schnitt die Mitte des breitesten Wasserstücks; geglättet und vereinfacht.
Schreibt "seine": [[lat, lon], ...] in stadt.json.   python3 tools/seine-mittellinie.py"""
import json, math
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely.ops import unary_union
P = 'welt/paris/stadt.json'; raw = open(P, encoding='utf-8').read(); S = json.loads(raw)
LAT0, LON0 = 48.86, 2.33; KX = math.cos(LAT0 * math.pi / 180) * 111320; KZ = 110540
polys = []
for r in S['fluss']:
    lo, la, pts = r[1], r[2], []
    for k in range(1, len(r), 2):
        if k > 1: lo += r[k]; la += r[k + 1]
        pts.append(((lo / 1e5 - LON0) * KX, -(la / 1e5 - LAT0) * KZ))
    if len(pts) >= 3: polys.append(Polygon(pts).buffer(0))
W = unary_union(polys)
# Verfolgen: von der Pont des Arts aus flussab und flussauf, alle 15 m Querschnitt, Mitte des Wasserstücks unter dem Punkt
from shapely.geometry import Point
def trace(p, d, steps=1200):
    out = []
    for _ in range(steps):
        q = (p[0] + d[0] * 15, p[1] + d[1] * 15); n = (-d[1], d[0])
        cut = LineString([(q[0] - n[0] * 300, q[1] - n[1] * 300), (q[0] + n[0] * 300, q[1] + n[1] * 300)]).intersection(W)
        segs = [g for g in getattr(cut, 'geoms', [cut]) if g.length > 0]
        if not segs: break
        g = min(segs, key=lambda g: g.distance(Point(q)))
        if g.distance(Point(q)) > 60 or g.length > 450: break
        m = g.interpolate(.5, normalized=True); m = (m.x, m.y)
        nd = (m[0] - p[0], m[1] - p[1]); L = math.hypot(*nd) or 1; nd = (nd[0] / L, nd[1] / L)
        d = ((d[0] * .5 + nd[0] * .5), (d[1] * .5 + nd[1] * .5)); L = math.hypot(*d); d = (d[0] / L, d[1] / L); p = m; out.append(p)
    return out
s0 = ((2.3375 - LON0) * KX, -(48.8583 - LAT0) * KZ)
west = trace(s0, (-1, 0)); east = trace(s0, (1, 0))
sm = west[::-1] + [s0] + east
sm = [(sum(q[0] for q in sm[max(0, i - 4):i + 5]) / len(sm[max(0, i - 4):i + 5]), sum(q[1] for q in sm[max(0, i - 4):i + 5]) / len(sm[max(0, i - 4):i + 5])) for i in range(len(sm))]
print(len(west), len(east))
line = LineString(sm).simplify(3)
S2 = [[round(LAT0 - z / KZ, 6), round(LON0 + x / KX, 6)] for x, z in line.coords]
print(len(S2), 'Punkte', round(line.length), 'm')
import re
txt = json.dumps(S2, separators=(',', ':'))
raw = re.sub(r'\n  "seine": \[[^\n]*\],', '', raw)
raw = raw.replace('\n  "kacheln": "kacheln/",', '\n  "kacheln": "kacheln/",\n  "seine": ' + txt + ',', 1)
json.loads(raw); open(P, 'w', encoding='utf-8').write(raw)
