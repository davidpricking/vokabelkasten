# Tiefenrelief + Feinheiten aus dem Foto: Höhe (16 bit R/G) = Tiefe (Ebene abgezogen) + etwas Hochpass der Helligkeit; B = Helligkeits-Feinbild für die Farbe
import sys, numpy as np
from PIL import Image
from scipy import ndimage
name, photo, x0, y0, x1, y1, kh = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:7]), float(sys.argv[7])
d = np.load(name + '.npy').astype(np.float64)
P = np.asarray(Image.open(photo).convert('L').crop((x0, y0, x1, y1)), np.float64) / 255; H, W = P.shape
d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((W, H), Image.BICUBIC), np.float64)
ys, xs = np.mgrid[0:H, 0:W]; m = (d > np.percentile(d, 35)) & (d < np.percentile(d, 75))
for it in range(4):
    A = np.c_[xs[m], ys[m], np.ones(m.sum())]; c, *_ = np.linalg.lstsq(A, d[m], rcond=None); pl = c[0] * xs + c[1] * ys + c[2]
    r = d - pl; s = np.std(r[m]); m = np.abs(r) < 1.2 * s
rel = d - pl; lo, hi = np.percentile(rel, .5), np.percentile(rel, 99.8); rel = np.clip((rel - lo) / (hi - lo), 0, 1)
print('Wand bei', round(float(np.median(rel[m])), 3))
hp = P - ndimage.gaussian_filter(P, 3); sd = np.sqrt(ndimage.gaussian_filter(hp * hp, 20)) + .02; det = np.clip(hp / sd / 2.5, -1, 1)
hgt = np.clip(rel + kh * det, 0, 1)
a = (hgt * 65535).astype(np.uint32); rgb = np.zeros((H, W, 3), np.uint8); rgb[..., 0] = a >> 8; rgb[..., 1] = a & 255; rgb[..., 2] = np.clip(128 + 110 * det, 30, 255).astype(np.uint8)
if len(sys.argv) > 8:   # Türen: tief, dunkel, unten -> B = 5 (Holz)
    Pc = np.asarray(Image.open(photo).convert('RGB').crop((x0, y0, x1, y1)), np.float64) / 255; dm = (rel < float(sys.argv[8])) & (P < .32) & (ys > H * .745)
    dm = ndimage.binary_opening(dm, iterations=3); lab, nl = ndimage.label(dm); dm2 = np.zeros_like(dm)
    for sl in ndimage.find_objects(lab):
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if hh * ww > 2500 and hh > ww: dm2[sl[0].start + 2:sl[0].stop, sl[1].start + 2:sl[1].stop - 2] = True     # je Türflügel ein sauberes Rechteck
    dm = dm2; rgb[dm, 2] = 5; print('Tür-Anteil', round(float(dm.mean()), 3))
Image.fromarray(rgb).save('hm_' + name + '.png', optimize=True); Image.fromarray((hgt * 255).astype(np.uint8)).save('prev_' + name + '.png'); print(W, H)
