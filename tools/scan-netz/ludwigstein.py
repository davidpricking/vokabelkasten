"""Stein für Schaft, Gesims und Stufen unter Ludwig XIV.: genäht aus dem oberen Sockel, den der Scan scharf zeigt (Flechten, Regenspuren, Moos). So haben oben und unten dieselbe Farbe.
SCANS=<Ordner> python3 tools/scan-netz/ludwigstein.py   -> welt/paris/scans/ludwig-stein.webp (2,3 x 2,3 m, waagerecht ohne Naht; Höhe 0 = Pflaster)"""
import os, sys, numpy as np
H0 = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H0, H0 + '/../foto-relief']
import bau, scan, fuellstoff as fs
from PIL import Image
from scipy import ndimage as ni
o = bau.ludwig(); M = o['M']; L = [(v @ M[:, :3].T + M[:, 3], f, u, t) for v, f, u, t in scan.lade(o['kennung'])]
ans = lambda r, w: scan.backe(L, np.c_[scan.ansicht(r, (0, 1, 0)), [0, 0, 0]], (-w, w, 2.0, 2.7), 500, ss=1)[0].astype(float)
S, N, O = ans((0, 0, 1), 1.6), ans((0, 0, -1), 1.6), ans((1, 0, 0), 1.1); n, rand = 1150, 120
hell = [S[72:144, 500:1100], O[92:153, 10:890], N[92:166, 500:1095]]; moos = [S[150:244, 310:1290], O[170:226, 210:890], N[172:262, 500:1290]]
def naht(q, P, saat):
    a = fs.stoff(q, n, n + rand, P, 18, saat); t = np.linspace(0, 1, rand)[None, :, None]; a[:, :rand] = a[:, :rand] * t + a[:, n:] * (1 - t); return a[:, :n]
ziel = np.concatenate([q.reshape(-1, 3) for q in hell]).mean(0); gleich = lambda q, z: [fs.eben(b, 16).clip(.8, 1.3) * z for b in q]; gruen = np.concatenate([q.reshape(-1, 3) for q in moos]).mean(0); gruen = gruen * .55 + ziel * .45      # große Flecken heraus, sonst zeigen sich die Reihen der Stücke
a, b = naht(gleich(hell, ziel), 54, 3), naht(gleich(moos, gruen), 54, 5); wolke = ni.gaussian_filter(np.random.default_rng(6).normal(size=(n, n)), (40, 24), mode='wrap'); wolke = 1 + .07 * (wolke / wolke.std()).clip(-2, 2)[..., None]; a *= wolke; b *= wolke
# Moos dort, wo Wasser steht: oben auf dem Gesims, in Zungen darunter, am Fuß und auf den Stufen; die Grenze folgt einem weichen Rauschen
y = 2.3 - (np.arange(n) + .5) / n * 2.3; z = np.random.default_rng(4).normal(size=(n, n)); r = sum(ni.gaussian_filter(z, (s * 1.6, s), mode='wrap') * s * g for s, g in ((9, .3), (28, .55), (75, .8))); r /= r.std()
w = np.interp(y, [0, .2, .4, .55, .8, 1.25, 1.6, 1.85, 1.93, 2.05, 2.2, 2.3], [.3, .28, .34, .36, .1, 0, .06, .32, .5, .34, .58, .62])[:, None]; m = ni.gaussian_filter((1 / (1 + np.exp(-(w - .5 + r * .2) * 9))), 1.5)[..., None]
c = a * (1 - m) + b * m
# Regenspuren unter dem Gesims: schmale, dunklere Streifen, die nach unten auslaufen
g = np.random.default_rng(8).normal(size=n); g = ni.gaussian_filter1d(g, 3, mode='wrap') * 2 + ni.gaussian_filter1d(g, 11, mode='wrap') * 4; g = np.clip(g / g.std(), 0, 2); u = np.interp(y, [.72, 1.1, 1.72, 1.74], [0, .3, 1, 0]); c *= 1 - .13 * (g[None] * u[:, None])[..., None]
# Fugen der Steinblöcke
def fuge(x0, x1, y0, y1): c[y0:y1, x0:x1] *= .62; c[y1:y1 + 2, x0:x1] *= 1.1
p = n / 2.3
for h, v in ((1.05, 0.), (1.4, .5)):
    k = int((2.3 - h) * p); fuge(0, n, k, k + 2)
    for i in range(2): x = int(((i + v) * .5 + .14) % 1 * n); c[max(0, k - int(.33 * p)):k, x:x + 2] *= .68
Image.fromarray(c.clip(0, 255).astype('u1')).resize((1024, 1024), 3).save(H0 + '/../../welt/paris/scans/ludwig-stein.webp', quality=84, method=6); print(c.reshape(-1, 3).mean(0).round(), os.path.getsize(H0 + '/../../welt/paris/scans/ludwig-stein.webp') // 1024, 'KB')
