#!/usr/bin/env python3
"""Macht aus IGN-LiDAR-HD-Kacheln (MNT, Float32-TIFF, Lambert-93, aus tools/welt-daten-laden.ps1 bzw. dem LiDAR-Block)
eine Höhendatei im Format von hoehe-*.json (Raster in Länge/Breite), die tools/stadt-osm.mjs liest.
Quelle: IGN LiDAR HD, Licence Ouverte Etalab 2.0 (kommerziell erlaubt, Quelle „IGN“ nennen).
  python3 tools/lidar-hoehe.py <ordner-mit-tif> <ausgabe.json> <süd> <nord> <west> <ost> <schritt_m>
Braucht numpy, Pillow und pyproj (nur beim Bauen, nicht in der App)."""
import sys, os, re, json, math
import numpy as np
from PIL import Image
from pyproj import Transformer

d, out, s, n, w, e, step = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:8])
tiles = {}
for f in os.listdir(d):
    m = re.match(r"mnt_(\d+)_(\d+)\.tif$", f)
    if m: tiles[(int(m[1]), int(m[2]))] = os.path.join(d, f)
xs = sorted({k[0] for k in tiles}); ys = sorted({k[1] for k in tiles}); T = 500; PX = 1000; R = T / PX
X0, Y1 = xs[0], ys[-1] + T
mos = np.full((len(ys) * PX, len(xs) * PX), np.nan, np.float32)
for (x, y), f in tiles.items():
    a = np.array(Image.open(f), dtype=np.float32); a[a < -1000] = np.nan
    r0 = int((Y1 - (y + T)) / R); c0 = int((x - X0) / R); mos[r0:r0 + PX, c0:c0 + PX] = a
dLat = step / 110540; dLon = step / (111320 * math.cos((s + n) / 2 * math.pi / 180))
rows = int((n - s) / dLat) + 1; cols = int((e - w) / dLon) + 1
lat = n - np.arange(rows) * dLat; lon = w + np.arange(cols) * dLon
LON, LAT = np.meshgrid(lon, lat)
ex, ny = Transformer.from_crs(4326, 2154, always_xy=True).transform(LON, LAT)
fc = (ex - X0) / R - .5; fr = (Y1 - ny) / R - .5                      # Pixelmitte
c = np.clip(np.floor(fc).astype(int), 0, mos.shape[1] - 2); r = np.clip(np.floor(fr).astype(int), 0, mos.shape[0] - 2)
u = np.clip(fc - c, 0, 1); v = np.clip(fr - r, 0, 1)
z = (mos[r, c] * (1 - u) + mos[r, c + 1] * u) * (1 - v) + (mos[r + 1, c] * (1 - u) + mos[r + 1, c + 1] * u) * v
z = np.where(np.isnan(z), np.nanmean(z), z)
json.dump({"quelle": "IGN LiDAR HD (MNT 50 cm), Licence Ouverte Etalab 2.0", "nord": n, "west": w, "dLat": dLat, "dLon": dLon,
           "zeilen": rows, "spalten": cols, "z": [round(float(v), 2) for v in z.ravel()]}, open(out, "w"))
print(f"{rows}×{cols} Punkte, {np.nanmin(z):.1f}–{np.nanmax(z):.1f} m → {out}")
