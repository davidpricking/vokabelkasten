#!/usr/bin/env python3
"""Macht aus IGN-LiDAR-HD-Kacheln (MNT, Float32-TIFF, Lambert-93, aus tools/welt-daten-laden.ps1 bzw. dem LiDAR-Block)
eine Höhendatei im Format von hoehe-*.json (Raster in Länge/Breite), die tools/stadt-osm.mjs liest.
Quelle: IGN LiDAR HD, Licence Ouverte Etalab 2.0 (kommerziell erlaubt, Quelle „IGN“ nennen).
  python3 tools/lidar-hoehe.py <ordner-mit-tif> <ausgabe.json> <süd> <nord> <west> <ost> <schritt_m> [epsg] [präfix] [quelle]
London: … 27700 dtm "Environment Agency LiDAR Composite DTM 2022 1 m, Open Government Licence v3.0" (Kacheln aus tools/london-laden)
Braucht numpy, Pillow und pyproj (nur beim Bauen, nicht in der App)."""
import sys, os, re, json, math
import numpy as np
from PIL import Image
from pyproj import Transformer

d, out, s, n, w, e, step = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:8])
EPSG = int(sys.argv[8]) if len(sys.argv) > 8 else 2154; PRE = sys.argv[9] if len(sys.argv) > 9 else "mnt"
QUELLE = sys.argv[10] if len(sys.argv) > 10 else "IGN LiDAR HD (MNT 50 cm), Licence Ouverte Etalab 2.0"
tiles = {}
for f in os.listdir(d):
    m = re.match(PRE + r"_(\d+)_(\d+)\.tif$", f, re.I)
    if m: tiles[(int(m[1]), int(m[2]))] = os.path.join(d, f)
xs = sorted({k[0] for k in tiles}); ys = sorted({k[1] for k in tiles}); T = 500; PX = Image.open(next(iter(tiles.values()))).size[0]; R = T / PX
X0, Y1 = xs[0], ys[-1] + T
mos = np.full((round((ys[-1] + T - ys[0]) / R), round((xs[-1] + T - xs[0]) / R)), np.nan, np.float32)
for (x, y), f in tiles.items():
    a = np.array(Image.open(f), dtype=np.float32); a[a < -1000] = np.nan
    r0 = int((Y1 - (y + T)) / R); c0 = int((x - X0) / R); mos[r0:r0 + PX, c0:c0 + PX] = a
dLat = step / 110540; dLon = step / (111320 * math.cos((s + n) / 2 * math.pi / 180))
rows = int((n - s) / dLat) + 1; cols = int((e - w) / dLon) + 1
lat = n - np.arange(rows) * dLat; lon = w + np.arange(cols) * dLon
LON, LAT = np.meshgrid(lon, lat)
ex, ny = Transformer.from_crs(4326, EPSG, always_xy=True).transform(LON, LAT)
fc = (ex - X0) / R - .5; fr = (Y1 - ny) / R - .5                      # Pixelmitte
c = np.clip(np.floor(fc).astype(int), 0, mos.shape[1] - 2); r = np.clip(np.floor(fr).astype(int), 0, mos.shape[0] - 2)
u = np.clip(fc - c, 0, 1); v = np.clip(fr - r, 0, 1)
z = (mos[r, c] * (1 - u) + mos[r, c + 1] * u) * (1 - v) + (mos[r + 1, c] * (1 - u) + mos[r + 1, c + 1] * u) * v
if np.isnan(z).any():                                                      # Lücken: Höhe des nächsten gemessenen Landes, sonst stünde am Rand der Kacheln eine Stufe
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~(z > 2.5), return_distances=False, return_indices=True); z = np.where(np.isnan(z), z[tuple(i)], z)
json.dump({"quelle": QUELLE, "nord": n, "west": w, "dLat": dLat, "dLon": dLon,
           "zeilen": rows, "spalten": cols, "z": [round(float(v), 2) for v in z.ravel()]}, open(out, "w"))
print(f"{rows}×{cols} Punkte, {np.nanmin(z):.1f}–{np.nanmax(z):.1f} m → {out}")
