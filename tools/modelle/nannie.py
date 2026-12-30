#!/usr/bin/env python3
"""Galionsfigur „Nannie“ der Cutty Sark als Netz ("VKM2"), frei modelliert nach freien Fotos (Wikimedia Commons, nur angesehen).
  python3 tools/modelle/nannie.py <ausgabe.vkm>      braucht numpy, scikit-image, fast_simplification
Abstandsfeld aus weich verschmolzenen Formen: x nach vorn, y nach oben, z nach Steuerbord, Meter; Ursprung = Ansatz am Bug."""
import sys, struct
import numpy as np
from skimage import measure
import fast_simplification
H = .02; lo = np.array([-.35, -.45, -.62]); hi = np.array([2.95, 1.75, .62])
X, Y, Z = np.meshgrid(*[np.arange(a, b, H) for a, b in zip(lo, hi)], indexing='ij', sparse=False)
def kap(a, b, r0, r1, flach=1.):            # Kapsel mit wachsendem Radius, flach < 1 = schmaler in z
    a, b = np.array(a, float), np.array(b, float); d = b - a; z = Z / flach
    a = a * [1, 1, 1 / flach]; b = b * [1, 1, 1 / flach]; d = b - a
    t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return (np.sqrt((X - a[0] - t * d[0]) ** 2 + (Y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)) * min(1, flach)
def ell(c, r): k = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2); return (k - 1) * min(r)
def weich(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
# Kleid: vom Bug über Hüfte und Taille zur Brust, mit Falten entlang der Bahn
kleid = kap([.0, -.02, 0], [.62, .22, 0], .42, .36, .85); kleid = weich(kleid, kap([.62, .22, 0], [1.2, .68, 0], .36, .215, .95), .12)
s = (X * .82 + Y * .57); w = np.arctan2(Z, (Y * .82 - X * .57) + .1)
falten = .028 * np.sin(w * 11 + 1.6 * np.sin(s * 3.1)) * np.clip((1.45 - s) / .7, 0, 1) + .016 * np.sin(w * 19 + s * 5) * np.clip((1.3 - s) / .6, 0, 1)
kleid = kleid + falten
f = weich(kleid, kap([1.2, .68, 0], [1.44, .98, 0], .215, .235, 1.1), .1)
f = weich(f, ell([1.57, .92, .1], [.13, .13, .12]), .06); f = weich(f, ell([1.57, .92, -.1], [.13, .13, .12]), .06)      # Oberteil des Kleides
f = weich(f, kap([1.4, 1.1, -.2], [1.4, 1.1, .2], .1, .1), .1)                                                        # Schultern
guert = np.abs((X - 1.22) * .62 + (Y - .7) * .78) < .03; f = f - .012 * guert                                              # Gürtel
haut = kap([1.45, 1.12, 0], [1.6, 1.28, 0], .085, .08)                                                                   # Hals
# Kopf mit Gesicht nach vorn
kopf = ell([1.7, 1.4, 0], [.155, .185, .13]); kopf = weich(kopf, ell([1.745, 1.31, 0], [.1, .1, .085]), .05)
kopf = np.minimum(kopf, 1e9); kopf = weich(kopf, kap([1.835, 1.42, 0], [1.88, 1.355, 0], .018, .03), .03)               # Nase
kopf = weich(kopf, ell([1.845, 1.3, 0], [.028, .016, .04]), .02); kopf = weich(kopf, ell([1.825, 1.245, 0], [.04, .035, .04]), .03)      # Mund, Kinn
for z in (-.055, .055): kopf = np.maximum(kopf, -ell([1.86, 1.43, z], [.035, .022, .032]))                                  # Augenhöhlen
haut = weich(haut, kopf, .05)
# Backbord-Arm nach vorn gestreckt, Steuerbord-Arm am Kleid zurück
haut = weich(haut, kap([1.42, 1.1, -.24], [1.98, 1.1, -.25], .095, .07), .05); haut = weich(haut, kap([1.98, 1.1, -.25], [2.5, 1.42, -.16], .07, .045), .03)
haut = weich(haut, ell([2.57, 1.47, -.15], [.08, .06, .055]), .03)
for i, z in enumerate((-.185, -.16, -.135, -.115)): haut = weich(haut, kap([2.59, 1.51, z], [2.65, 1.455, z], .017, .017), .008)
haut = weich(haut, kap([1.4, 1.1, .24], [1.08, .74, .36], .095, .07), .05); haut = weich(haut, kap([1.08, .74, .36], [.72, .44, .38], .07, .05), .03); haut = weich(haut, ell([.64, .38, .38], [.1, .05, .05]), .03)
# Haar: wehende Strähnen nach hinten
haar = ell([1.655, 1.445, 0], [.195, .19, .175]) + .011 * np.sin(np.arctan2(Y - 1.42, Z) * 13 + 5 * X); haar = np.maximum(haar, (X - 1.775) + .3 * (1.5 - Y))   # Scheitel mit Strähnen, Gesicht frei
rng = np.random.default_rng(4)
for i in range(15):
    z = (i / 14 - .5) * .3; a = [1.6, 1.48 - .12 * abs(z) * 6 + rng.uniform(-.06, .05), z]; m = [1.25 + rng.uniform(-.05, .05), 1.4 + rng.uniform(-.09, .08), z * 1.4]; e = [.82 + rng.uniform(-.12, .16), 1.3 + rng.uniform(-.1, .12), z * 1.9 + rng.uniform(-.04, .04)]
    haar = weich(haar, weich(kap(a, m, .05, .045), kap(m, e, .045, .012), .03), .022)
# Pferdeschweif in der Hand
schweif = 1e9 * np.ones_like(X)
for i in range(11):
    dx, dz = rng.uniform(-.05, .05), rng.uniform(-.05, .05); schweif = weich(schweif, weich(kap([2.6, 1.42, -.15], [2.6 + dx * .8, 1.05, -.15 + dz * .8], .02, .03), kap([2.6 + dx * .8, 1.05, -.15 + dz * .8], [2.62 + dx * 1.6, .62 + rng.uniform(-.1, .12), -.15 + dz * 1.4], .03, .008), .02), .015)
T = np.stack([f, haut, haar, schweif]); D = weich(weich(f, haut, .025), haar, .02); D = np.minimum(D, schweif)
V, F, _, _ = measure.marching_cubes(D, 0, spacing=(H,) * 3); V = V + lo; F = F[:, ::-1]
V, F = fast_simplification.simplify(V.astype('f4'), F.astype('i4'), target_count=15000); V = V.astype(float)
n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); vol = np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum()
if vol < 0: F = F[:, ::-1]
i = tuple(np.clip(np.round((V - lo) / H).astype(int), 0, np.array(D.shape) - 1).T); wer = T[(slice(None),) + i].argmin(0)
# Schatten in den Falten: Abstandsfeld ein Stück vor der Fläche (kleiner als erwartet = Mulde)
gx, gy, gz = (np.gradient(D, H)[k][i] for k in range(3)); N = np.stack([gx, gy, gz], 1); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-6)[:, None]; ao = np.ones(len(V))
for d in (.05, .1, .18):
    j = tuple(np.clip(np.round((V + N * d - lo) / H).astype(int), 0, np.array(D.shape) - 1).T); ao -= np.clip(d - D[j], 0, d) / d * .24
C = np.array([[236, 234, 228], [240, 238, 232], [232, 229, 220], [58, 46, 36]], float)[wer]
s = V[:, 0] * .82 + V[:, 1] * .57
gold = (wer == 0) & ((np.abs(s - .62 - .05 * np.sin(V[:, 2] * 14)) < .035) | (np.abs(s - .16) < .05))                      # zwei goldene Borten
C[gold] = [214, 168, 48]; C *= np.clip(ao, .4, 1)[:, None]
a, b = V.min(0), V.max(0)
with open(sys.argv[1], 'wb') as o:
    o.write(b'VKM2' + struct.pack('<II', len(V), F.size) + struct.pack('<6f', *a, *b)); o.write(np.round((V - a) / (b - a) * 65535).astype('<u2').tobytes())
    o.write(b'\0' * ((-(36 + len(V) * 6)) % 4)); o.write(F.astype('<u4').tobytes()); o.write(np.clip(C, 0, 255).astype('u1').tobytes()); o.write(struct.pack('<I', F.size))
print('FERTIG', len(V), 'Punkte', len(F), 'Dreiecke', a.round(2), b.round(2))
