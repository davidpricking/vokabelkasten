#!/usr/bin/env python3
"""Aufruf: london-themse.py <viertel.json> <osm.json mit der ganzen Themse> <ordner mit dtm/dtm_E_N.tif>
Nacharbeit an welt/london/stpauls.json nach tools/stadt-osm.mjs: Im Kartenausschnitt des Viertels fehlt das Flussstück zwischen Blackfriars und Tower Bridge.
Der unvollständige Ring ließ die Themse dort trocken und zog dafür einen falschen Kanal quer durch Southwark.
Die ganze Fläche (Relationen 28934 und 70347) steht im Ausschnitt für das Viertel tower. Im Fluss liegt das Gelände danach 2 m unter dem Spiegel, im falschen Kanal stehen wieder die Laserhöhen (Environment Agency, DTM 1 m)."""
import json, math, sys
import numpy as np
from PIL import Image
from pyproj import Transformer
p, osm, ras = sys.argv[1:4]
s = json.load(open(p)); d = s["dem"]; la, lo = s["origin"]; kx = 111320 * math.cos(math.radians(la)); wl = s["waterLevel"]; n, st = d["n"], d["step"]; R = []
for e in json.load(open(osm))["elements"]:
    for m in e.get("members", []) if e["type"] == "relation" and e["id"] in (28934, 70347) else [e] if e["id"] == 879884782 else []:   # Themse, Pool of London und das Hafenbecken Queenhithe
        g = [q for q in m.get("geometry") or [] if q]
        if g and (g[0]["lat"], g[0]["lon"]) == (g[-1]["lat"], g[-1]["lon"]): R.append([((q["lon"] - lo) * kx, -(q["lat"] - la) * 110540) for q in g])
nass = np.zeros((n, n), bool)
for r in R:
    for j in range(n):
        z = d["z0"] + j * st; xs = sorted(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(r, r[1:]) if (a[1] > z) != (b[1] > z))
        for a, b in zip(xs[::2], xs[1::2]): nass[j, max(0, math.ceil((a - d["x0"]) / st)):max(0, math.floor((b - d["x0"]) / st) + 1)] = True
h = np.array(d["h"]).reshape(n, n); falsch = (h < wl) & ~nass
j, i = np.nonzero(falsch); x = d["x0"] + i * st; z = d["z0"] + j * st
E, N = Transformer.from_crs(4326, 27700, always_xy=True).transform(x / kx + lo, la - z / 110540); T = {}; neu = np.full(len(x), np.nan)
for k, (a, b) in enumerate(zip(E, N)):
    c = int(a // 500 * 500), int(b // 500 * 500)
    if c not in T: T[c] = np.array(Image.open(f"{ras}/dtm/dtm_{c[0]}_{c[1]}.tif"), float)
    q = T[c]; f = q.shape[0] / 500; neu[k] = q[min(q.shape[0] - 1, int((c[1] + 500 - b) * f)), min(q.shape[1] - 1, int((a - c[0]) * f))]
neu = np.where(np.isfinite(neu) & (neu > -50), neu, wl / 10 + d["base"] + .6)
h[j, i] = np.maximum(np.round((neu - d["base"]) * 10), wl + 6).astype(int); unter = nass & (h > wl - 20); h[unter] = wl - 20
d["h"] = h.ravel().tolist(); json.dump(s, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(R)} Ringe, {int(unter.sum())} Punkte unter Wasser gelegt, {len(x)} Punkte des falschen Kanals wieder Land")
