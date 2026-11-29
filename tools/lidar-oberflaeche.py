#!/usr/bin/env python3
"""Trägt Höhen aus IGN LiDAR HD in eine Stadtteil-Datei (welt/<stadt>/<teil>.json) ein:
Gebäudehöhe = Oberfläche (MNS) minus Boden (MNT) im Grundriss (oberes Viertel der Werte), Baumhöhe = höchster Punkt um den Baum.
Quelle: IGN LiDAR HD, Licence Ouverte Etalab 2.0.
  python3 tools/lidar-oberflaeche.py <mnt-ordner> <mns-ordner> <teil.json>
Braucht numpy, Pillow und pyproj (nur beim Bauen)."""
import sys, os, re, json, math
import numpy as np
from PIL import Image
from pyproj import Transformer

def mosaic(d):
    tiles = {}
    for f in os.listdir(d):
        m = re.match(r"mn[ts]_(\d+)_(\d+)\.tif$", f.lower())
        if m: tiles[(int(m[1]), int(m[2]))] = os.path.join(d, f)
    xs = sorted({k[0] for k in tiles}); ys = sorted({k[1] for k in tiles})
    X0, Y1 = xs[0], ys[-1] + 500
    a = np.full((len(ys) * 1000, len(xs) * 1000), np.nan, np.float32)
    for (x, y), f in tiles.items():
        t = np.array(Image.open(f), dtype=np.float32); t[t < -1000] = np.nan
        r0 = int((Y1 - (y + 500)) / .5); c0 = int((x - X0) / .5); a[r0:r0 + 1000, c0:c0 + 1000] = t
    return a, X0, Y1

mnt, X0, Y1 = mosaic(sys.argv[1]); mns, X0b, Y1b = mosaic(sys.argv[2])
assert (X0, Y1) == (X0b, Y1b) and mnt.shape == mns.shape, "Kacheln von Boden und Oberfläche passen nicht zusammen"
nh = mns - mnt                                                                # Höhe über Boden
D = json.load(open(sys.argv[3])); LAT0, LON0 = D["origin"]
KX = math.cos(LAT0 * math.pi / 180) * 111320; KZ = 110540
tr = Transformer.from_crs(4326, 2154, always_xy=True)
def pix(x, z):
    lon = LON0 + np.asarray(x) / KX; lat = LAT0 - np.asarray(z) / KZ; e, n = tr.transform(lon, lat)
    return ((Y1 - n) / .5).astype(int), ((e - X0) / .5).astype(int)
def inside(px, pz, poly):
    c = np.zeros(px.shape, bool); j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        c ^= ((zi > pz) != (zj > pz)) & (px < (xj - xi) * (pz - zi) / ((zj - zi) or 1e-9) + xi); j = i
    return c
H, W = nh.shape; done = 0
for row in D["b"]:
    pts = [(row[k] / 10, row[k + 1] / 10) for k in range(5, len(row) - 1, 2)]
    xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
    gx, gz = np.meshgrid(np.arange(min(xs), max(xs), .5), np.arange(min(zs), max(zs), .5))
    m = inside(gx, gz, pts); 
    if m.sum() < 6: continue
    r, c = pix(gx[m], gz[m]); ok = (r >= 0) & (r < H) & (c >= 0) & (c < W)
    if ok.sum() < 6: continue
    v = nh[r[ok], c[ok]]; v = v[~np.isnan(v)]
    if len(v) < 6: continue
    h = float(np.percentile(v, 75))
    if 2.5 < h < 90: row[0] = round(h * 10); done += 1
tp = D["trees"]; th = []
for k in range(0, len(tp) - 1, 2):
    x, z = tp[k] / 10, tp[k + 1] / 10
    gx, gz = np.meshgrid(np.arange(x - 2.5, x + 2.6, .5), np.arange(z - 2.5, z + 2.6, .5))
    r, c = pix(gx.ravel(), gz.ravel()); ok = (r >= 0) & (r < H) & (c >= 0) & (c < W)
    v = nh[r[ok], c[ok]] if ok.any() else np.array([])
    v = v[~np.isnan(v)] if len(v) else v
    th.append(round(float(np.clip(np.max(v), 3, 35)) * 10) if len(v) else 0)
D["treeH"] = th; D["lidar"] = "IGN LiDAR HD (MNS/MNT 50 cm), Licence Ouverte Etalab 2.0"
json.dump(D, open(sys.argv[3], "w"), separators=(",", ":"))
print(f"{done} von {len(D['b'])} Gebäuden mit LiDAR-Höhe, {len(th)} Bäume, mittlere Baumhöhe {np.mean([t for t in th if t]) / 10:.1f} m")
