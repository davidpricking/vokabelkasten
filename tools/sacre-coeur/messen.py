# Maße der Sacré-Cœur aus den Laserhöhen des IGN (LiDAR HD, Licence Ouverte 2.0): python3 messen.py [ausgabe.png]
# Holt Oberfläche (MNS) und Boden (MNT) als Raster, dreht sie in die Achsen des Baus (u rechts, v vorn, Ursprung unter der Hauptkuppel) und druckt Schnitte und Kuppellinien. Höhen über dem Vorplatz (125,3 m).
import json, math, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ni
la, lo = json.loads((Path(__file__).parents[2] / "welt/paris/montmartre.json").read_text())["origin"]
HALB, PX, PLATZ = 75, 600, 125.3
O, W = np.array([-5.12, 3.88]), math.radians(4.7)
U, V = np.array([math.cos(W), -math.sin(W)]), np.array([math.sin(W), math.cos(W)])

def raster(art):
    dl, db = HALB / (math.cos(math.radians(la)) * 111320), HALB / 110540
    q = dict(SERVICE="WMS", VERSION="1.3.0", REQUEST="GetMap", LAYERS=f"IGNF_LIDAR-HD_{art}_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93", STYLES="", CRS="EPSG:4326", BBOX=f"{la-db},{lo-dl},{la+db},{lo+dl}", WIDTH=PX, HEIGHT=PX, FORMAT="image/x-bil;bits=32")
    r = urllib.request.Request("https://data.geopf.fr/wms-r?" + urllib.parse.urlencode(q), headers={"User-Agent": "VokabelkastenWelt/1.0"})
    return np.frombuffer(urllib.request.urlopen(r, timeout=60).read(), "<f4").reshape(PX, PX)

def an(f, u, v):
    x, z = O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v
    return ni.map_coordinates(f, [(z + HALB) * PX / HALB / 2, (x + HALB) * PX / HALB / 2], order=1) - PLATZ

def main():
    s = raster("MNS"); r = np.arange(-30, 31, 2.)
    for v in range(-60, 42, 6): print(f"v {v:4d}", " ".join(f"{h:5.1f}" for h in an(s, r, np.full(len(r), v))))
    w = np.linspace(0, 2 * np.pi, 72, endpoint=False)
    for name, cu, cv, rr in (("Hauptkuppel", 0, 0, 13), ("kleine Kuppel", 14.5, 14.4, 7), ("Glockenturm", 0, -54, 8)):
        print(name, " ".join(f"{q:.1f}:{np.median(an(s, cu + q * np.cos(w), cv + q * np.sin(w))):.1f}" for q in np.arange(0, rr, .5)))
    if len(sys.argv) > 1:
        u, v = np.meshgrid(np.arange(-35, 35, .0625), np.arange(-66, 46, .0625))
        Image.fromarray((np.clip((an(s, u, v) + 3) / 84, 0, 1) ** .55 * 255).astype("u1")).save(sys.argv[1])

main()
