#!/usr/bin/env python3
"""Bahnviadukt aus Ziegelbögen entlang der Gleise eines Viertels (Camden).
  python3 tools/bahnbogen.py <viertel.json> <ausgabe.json>
Die Mittellinien stehen unten (aus den OpenStreetMap-Gleisen des Viertels abgelesen, je zwei Gleise). Die Höhe folgt geglättet dem Gelände.
Ausgabe: v = je Strecke {n: Knoten [x, z, y] in Zehntelmetern, a: je Feld „b“ Bogen oder „t“ Stahlträger über einer Straße}, h = Häuser, die auf der Strecke stehen."""
import json, sys, math
from shapely.geometry import LineString, Polygon
LINIEN = [[(-559, -391.5), (-530, -383), (-485, -364), (-438, -341.5), (-365, -306), (-338, -296), (-315, -290.5), (-292, -287), (-263, -286), (-239, -287.5), (-204, -290.5), (-180, -295), (-147, -301.5), (-111, -307.5), (-76, -313), (-33, -317), (6, -319), (44, -319.5), (85, -319), (109, -317.5), (140, -314.5), (172, -311), (205, -305.5), (245, -298.5), (278, -292), (307, -286), (372, -271), (416, -264), (512, -244), (574, -233), (635, -222.5), (700, -217), (742, -216), (808, -215.5), (834, -215.5)],
          [(-224, -509), (-195, -450), (-163, -407), (-120, -370.5), (-90, -353), (-60, -339), (-37, -331.5), (-3, -325), (24, -322)]]
d = json.load(open(sys.argv[1])); m = d["dem"]
H = lambda x, z: m["h"][round((z - m["z0"]) / m["step"]) * m["n"] + round((x - m["x0"]) / m["step"])] / 10
P = lambda a, v: [(a[i] / 10, a[i + 1] / 10) for i in range(v, len(a) - 1, 2)]
def glatt(l):   # Ecken abrunden (Chaikin), damit die Bögen der Kurve folgen
    for _ in range(3): l = [l[0]] + [q for a, b in zip(l, l[1:]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))] + [l[-1]]
    return LineString(l)
strassen = [LineString(P(r, 2)).buffer(max(2.6, r[0] / 20), cap_style=2) for r in d["roads"] if r[1] in (1, 2, 3) and r[0] >= 45 and len(r) >= 6]
aus, weg = [], {}
for nr, roh in enumerate(LINIEN):
    l = glatt(roh); n = round(l.length / 9.2); pt = [l.interpolate(k / n, normalized=True) for k in range(n + 1)]
    g = [sorted(H(p.x + a, p.y + b) for a in (-8, 0, 8) for b in (-8, 0, 8))[4] for p in pt]
    y = [sum(g[max(0, i - 11):i + 12]) / len(g[max(0, i - 11):i + 12]) + 6.3 for i in range(n + 1)]; y = [max(sum(y[max(0, i - 6):i + 7]) / len(y[max(0, i - 6):i + 7]), g[i] + 5.2) for i in range(n + 1)]
    if nr: 
        ende = aus[0]["y"][min(range(len(aus[0]["y"])), key=lambda i: math.hypot(aus[0]["p"][i].x - pt[-1].x, aus[0]["p"][i].y - pt[-1].y))]; y = [v + (ende - y[-1]) * max(0, (i / n - .6) / .4) for i, v in enumerate(y)]
    art = ""
    for a, b in zip(pt, pt[1:]):
        f = LineString([a, b]).buffer(4.4, cap_style=2); art += "t" if any(s.intersects(f) and s.intersection(LineString([a, b])).length > 1 for s in strassen) else "b"
    aus.append({"p": pt, "y": y, "a": art}); fl = l.buffer(4.4, cap_style=2)
    for i, r in enumerate(d["b"]):
        q = Polygon(P(r, 5)).buffer(0); s = q.intersection(fl).area
        if s > 4: weg[i] = round(s / q.area, 2), round(q.area), r[0] / 10, round(q.centroid.x), round(q.centroid.y)
    print(round(l.length), "m", n, "Felder", art, [round(v, 1) for v in y[::12]])
print("Häuser auf der Strecke (Anteil, Fläche, Höhe, Ort):", weg)
json.dump({"quelle": "© OpenStreetMap-Mitwirkende, ODbL 1.0", "v": [{"n": [round(w * 10) for p, y in zip(o["p"], o["y"]) for w in (p.x, p.y, y)], "a": o["a"]} for o in aus]}, open(sys.argv[2], "w"), separators=(",", ":"), ensure_ascii=False)
