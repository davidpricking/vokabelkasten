# Umriss der Statue aus Fototiefe (Depth Anything, ../foto-relief/tiefe.py): Statue = mittlere Tiefe, Zweige davor/dahinter fallen per Öffnen weg
# python3 -I maske.py foto.jpg x0 y0 x1 y1   (Ausschnitt in Originalpixeln) -> a_crop.png, a_depth.npy, a_m0.42.npy
import sys, subprocess, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, box = sys.argv[1], tuple(map(int, sys.argv[2:6]))
Image.open(src).convert("RGB").crop(box).save("a_crop.png")
w, h = Image.open("a_crop.png").size
subprocess.run(["python3", "-I", "../foto-relief/tiefe.py", "a_crop.png", "a_depth", "1008", "0", "0", str(w), str(h)], check=True)
d = np.load("a_depth.npy"); a = np.asarray(Image.open("a_crop.png").resize(d.shape[::-1])).astype(float)
m = (d > .42) & ~(a[..., 2] - a[..., 0] > 18)
y, x = np.ogrid[-5:6, -5:6]; disk = x * x + y * y <= 25
m = nd.binary_opening(m, structure=disk); lab, n = nd.label(m); m = lab == np.argmax(nd.sum(m, lab, range(1, n + 1))) + 1
m = nd.binary_closing(m, structure=disk)
hl = nd.binary_fill_holes(m) & ~m; lab, n = nd.label(hl); sz = nd.sum(hl, lab, range(1, n + 1)); m |= np.isin(lab, 1 + np.where(sz < 400)[0])
np.save("a_m0.42.npy", m)
