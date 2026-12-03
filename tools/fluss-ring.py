#!/usr/bin/env python3
"""Fluss im Stadtring: Uferflächen (OSM-Multipolygone natural=water / water=river, z. B. „La Seine“) als Ringe
in die Stadt-Datei schreiben („fluss“: Liste von Ringen, je [rolle, lon0, lat0, dlon, dlat, …] in 1e-5 Grad).
Die Welt malt sie in den Boden rund um jedes Viertel. Daten © OpenStreetMap-Mitwirkende (ODbL).
  python3 tools/fluss-ring.py <stadt.json> <name> <osm1.json> [osm2.json …]   (Overpass „out geom“)"""
import sys, json, math, re
stadt, NAME, files = sys.argv[1], sys.argv[2], sys.argv[3:]
BB = (2.235, 48.825, 2.405, 48.915)                       # lon0, lat0, lon1, lat1 – weit genug für alle Viertel + Ring
rels = {}
for f in files:
    for e in json.load(open(f, encoding="utf-8"))["elements"]:
        t = e.get("tags", {})
        if e["type"] == "relation" and t.get("name") == NAME and t.get("natural") == "water": rels[e["id"]] = e
def join(ways):
    ways = [w[:] for w in ways if len(w) > 1]; rings = []
    while ways:
        r = ways.pop(0)
        while r[0] != r[-1]:
            for i, w in enumerate(ways):
                if w[0] == r[-1]: r += w[1:]; break
                if w[-1] == r[-1]: r += w[::-1][1:]; break
            else: break
            ways.pop(i)
        if r[0] == r[-1] and len(r) > 3: rings.append(r)
    return rings
def simplify(p, eps):                                      # Douglas-Peucker in Metern
    if len(p) < 3: return p
    a, b = p[0], p[-1]; dm, im = 0, 0
    for i in range(1, len(p) - 1):
        x, y = p[i]; dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1e-9
        d = abs(dy * (x - a[0]) - dx * (y - a[1])) / l if l > 1e-9 else math.hypot(x - a[0], y - a[1])
        if d > dm: dm, im = d, i
    return simplify(p[:im + 1], eps)[:-1] + simplify(p[im:], eps) if dm > eps else [a, b]
KX = math.cos(48.86 * math.pi / 180) * 111320; KZ = 110540
out = []
for r in rels.values():
    for role in ("outer", "inner"):
        ways = [[(round(g["lon"], 7), round(g["lat"], 7)) for g in m.get("geometry", [])] for m in r["members"] if m["type"] == "way" and m.get("role") == role]
        for ring in join(ways):
            if max(p[0] for p in ring) < BB[0] or min(p[0] for p in ring) > BB[2] or max(p[1] for p in ring) < BB[1] or min(p[1] for p in ring) > BB[3]: continue
            m = simplify([(lon * KX, lat * KZ) for lon, lat in ring], 1.5)
            q = [(round(x / KX * 1e5), round(y / KZ * 1e5)) for x, y in m]
            enc = [1 if role == "outer" else 0, q[0][0], q[0][1]]
            for (a0, b0), (a1, b1) in zip(q, q[1:]): enc += [a1 - a0, b1 - b0]
            out.append(enc)
txt = open(stadt, encoding="utf-8").read(); line = '  "fluss": ' + json.dumps(out, separators=(",", ":"))
if '\n  "fluss":' in txt: txt = re.sub(r'\n  "fluss": [^\n]*', lambda m: "\n" + line, txt)   # Zeile ersetzen, übrige Formatierung bleibt
else: txt = txt.rstrip().rstrip("}").rstrip() + ",\n" + line + "\n}\n"
json.loads(txt); open(stadt, "w", encoding="utf-8").write(txt)
print(f"{len(out)} Ringe, {sum(len(e) for e in out) // 2} Punkte → {stadt}")
