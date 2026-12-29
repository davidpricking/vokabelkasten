#!/usr/bin/env python3
"""Seitenportale und Giebel der Geburtsfassade als feines Relief: Bögen, Grotten, Tropfstein-Rollen und Palmsäule von Hand gesetzt (nach Fotos angesehen),
Blattwerk und Stein aus dem freien Portal-Scan (vmiguel, CC BY 4.0, Sketchfab 6a490c23eceb4d8c978215e9963e6a82) neu zusammengelegt.
  python3 tools/modelle/sagrada_relief.py <portal ohne Endung (VKM3)> <teile-ordner> <ziel ohne Endung>
Schreibt das feine Teil (VKM3 + zwei Bilder) und <teile-ordner>/seiten.npz: grobes Netz für die Ferne und Höhen zum Aufstellen der Figuren."""
import sys, os, math, struct
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as weich, zoom
Q, TEILE, ZIEL = sys.argv[1:4]; S = .02; rng = np.random.default_rng(7)

def ansicht():
    """Scan von vorn: Höhe x und Farbe je 2 cm"""
    b = open(Q + '.vkm', 'rb').read(); nv, ni = struct.unpack('<II', b[4:12]); bb = np.array(struct.unpack('<6f', b[12:36])); P = np.frombuffer(b, '<u2', nv * 3, 36).reshape(-1, 3) / 65535 * (bb[3:] - bb[:3]) + bb[:3]; T = np.frombuffer(b, '<u2', nv * 2, 36 + nv * 6).reshape(-1, 2) / 65535
    F = np.frombuffer(b, '<u4', ni, -(-(36 + nv * 10) // 4) * 4).reshape(-1, 3); im = np.asarray(Image.open(Q + '.webp').convert('RGB')); n = im.shape[0]; W, H = 870, 1210; u, v, X = (-P[:, 2] + 8.7) / S, P[:, 1] / S, P[:, 0]; D = np.full((H, W), -99., np.float32); C = np.zeros((H, W, 3), np.float32)
    for f in F:
        a, c, d = u[f], v[f], X[f]; den = (c[1] - c[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (c[0] - c[2])
        if abs(den) < 1e-9: continue
        i0, i1, j0, j1 = max(0, int(a.min())), min(W - 1, int(a.max()) + 1), max(0, int(c.min())), min(H - 1, int(c.max()) + 1)
        if i1 < i0 or j1 < j0: continue
        gx, gy = np.meshgrid(np.arange(i0, i1 + 1), np.arange(j0, j1 + 1)); l0 = ((c[1] - c[2]) * (gx - a[2]) + (a[2] - a[1]) * (gy - c[2])) / den; l1 = ((c[2] - c[0]) * (gx - a[2]) + (a[0] - a[2]) * (gy - c[2])) / den; l2 = 1 - l0 - l1; x = l0 * d[0] + l1 * d[1] + l2 * d[2]; q = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4) & (x > D[j0:j1 + 1, i0:i1 + 1])
        if q.any(): t = T[f]; D[j0:j1 + 1, i0:i1 + 1][q] = x[q]; tu, tv = ((l0 * t[0, k] + l1 * t[1, k] + l2 * t[2, k])[q] for k in (0, 1)); C[j0:j1 + 1, i0:i1 + 1][q] = im[((1 - tv) * n).astype(int).clip(0, n - 1), (tu * n).astype(int).clip(0, n - 1)]
    return D, C
D, FA = ansicht(); GR = 1210
# ---------- Blattwerk: Flicken ohne Figuren, je mit Höhe über der Umgebung; beim Legen gewinnt das höhere Blatt ----------
QUELLEN = [(130, 640, 25, 150), (105, 225, 215, 480), (540, 655, 190, 370), (560, 650, 385, 480)]       # Spalten, Zeilen von oben
def flicken(gr):
    for _ in range(200):
        a, b, c, d = QUELLEN[rng.integers(len(QUELLEN))]
        if b - a < gr or d - c < gr: continue
        i, j = rng.integers(a, b - gr + 1), rng.integers(c, d - gr + 1); y1 = GR - j; h = D[y1 - gr:y1, i:i + gr]; f = FA[y1 - gr:y1, i:i + gr]
        if h.min() < 0: continue
        y, x = np.mgrid[0:gr, 0:gr]; A = np.c_[x.ravel(), y.ravel(), np.ones(gr * gr)]; h = h - (A @ np.linalg.lstsq(A, h.ravel(), rcond=None)[0]).reshape(gr, gr); return h, f
def laub(H, W, gr=84):
    h = np.full((H + 200, W + 200), -9., np.float32); c = np.zeros((H + 200, W + 200, 3), np.float32); y, x = np.mgrid[-1:1:gr * 1j, -1:1:gr * 1j]; rand = np.clip((1 - np.maximum(abs(x), abs(y))) * 3.2, 0, 1); sch = gr * .52
    for y0 in np.arange(0, H + 100, sch):
        for x0 in np.arange(0, W + 100, sch):
            p, f = flicken(gr)
            if rng.random() < .5: p, f = p[:, ::-1], f[:, ::-1]
            i, j = int(x0 + rng.integers(-10, 11)) + 10, int(y0 + rng.integers(-10, 11)) + 10; z = np.clip(p, -.5, .9) - (1 - rand) * .7; o = h[j:j + gr, i:i + gr]; w = np.clip((z - o) / .06 + .5, 0, 1)[..., None]; c[j:j + gr, i:i + gr] = c[j:j + gr, i:i + gr] * (1 - w) + f * w; h[j:j + gr, i:i + gr] = np.maximum(o, z)
    return h[50:50 + H, 50:50 + W], c[50:50 + H, 50:50 + W]
STEIN = np.array([203, 172, 130.])
def rauschen(H, W, s, k=0): r = np.random.default_rng(k).standard_normal((H // 4 + 8, W // 4 + 8)); r = weich(r, s / 4); r = zoom(r / r.std(), 4, order=1); return r[:H, :W]
st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))

class Feld:
    """Höhenfeld über (u, z) in Metern; mitte = y der Kirche"""
    def __init__(s, u0, u1, z0, z1, mitte, samen):
        s.u0, s.z0, s.mitte, s.samen = u0, z0, mitte, samen; s.W, s.H = int((u1 - u0) / S), int((z1 - z0) / S); s.u, s.z = np.meshgrid(u0 + S * (np.arange(s.W) + .5), z0 + S * (np.arange(s.H) + .5)); s.h = np.zeros((s.H, s.W), np.float32); s.c = np.zeros((s.H, s.W, 3), np.float32) + STEIN; s.maske = np.ones((s.H, s.W), bool)
        s.lh, s.lc = laub(s.H, s.W); s.r1, s.r2 = rauschen(s.H, s.W, 36, samen), rauschen(s.H, s.W, 9, samen + 9)
    def grund(s, h, blatt):                                                                             # blatt 0..1: wie stark Blattwerk den Stein bedeckt
        ha = h + .07 * s.r1 + .018 * s.r2; hb = h + s.lh * 1.05 + .1; w = np.clip((hb * blatt + (ha - .6) * (1 - blatt) - ha) / .1 + .5, 0, 1) * (blatt > .02); s.h = ha * (1 - w) + np.maximum(ha, hb) * w; s.c = s.stein() * (1 - w[..., None]) + s.lc * w[..., None]
    def stein(s, f=1.): return (STEIN * f)[None, None] * (1 + .06 * s.r1 + .05 * s.r2)[..., None]
    def setze(s, m, h, c=None, max_=True):                                                              # m = Deckung 0..1
        w = (m > .5) & ((h > s.h) if max_ else True); s.h[w] = np.broadcast_to(h, s.h.shape)[w]
        if c is not None: s.c[w] = np.broadcast_to(c, s.c.shape)[w]
    def rolle(s, pts, r, hoch, zapfen=0, fuge=1.25, f=1.02):
        """Steinwulst entlang einer Linie, in Blöcke gefugt, unten mit hängenden Zapfen"""
        pts = np.array(pts, float); L = 0.; best = np.full(s.h.shape, 9e9, np.float32); lauf = np.zeros_like(best)
        for p, q in zip(pts, pts[1:]):
            d = q - p; l = np.hypot(*d)
            if l < 1e-6: continue
            t = np.clip(((s.u - p[0]) * d[0] + (s.z - p[1]) * d[1]) / l ** 2, 0, 1); e = np.hypot(s.u - p[0] - d[0] * t, s.z - p[1] - d[1] * t); k = e < best; best[k] = e[k]; lauf[k] = (L + t * l)[k]; L += l
        fuge *= 1.55; best = best * (1 + .1 * s.r1) + .02 * s.r2; lauf = lauf + .16 * s.r1; blk = np.floor(lauf / fuge); ph = lauf / fuge - blk; rr = r * (1 + .16 * np.sin(lauf * 1.3 + s.samen) + .07 * np.sin(blk * 2.4) + .05 * np.sin(ph * math.pi)); q = np.clip(1 - (best / rr) ** 2, 0, 1); w = q > 0
        s.setze(w, hoch - r * .9 + 1.0 * r * np.sqrt(q) + .05 * np.sin(blk * 1.7) + .1 * np.sin(lauf * 2.1) + .07 * s.r1 + .02 * s.r2 - .07 * (np.minimum(ph, 1 - ph) * fuge < .02), s.stein(f) * (1 + .07 * np.sin(blk * 5.1))[..., None] * np.where(np.minimum(ph, 1 - ph) * fuge < .02, .72, 1)[..., None])
        if zapfen:
            la = 0.
            for p, q in zip(pts, pts[1:]):
                l = np.hypot(*(q - p)); n = max(1, int(l / .62))
                for i in range(n): a = p + (q - p) * (i + .5) / n; ln = zapfen * (.55 + .6 * rng.random()); b = .34 * (.8 + .5 * rng.random()); t = (a[1] - s.z) / ln; br = b * np.sqrt(np.clip(1 - np.clip(t, 0, 1) ** 1.7, 0, 1)); e = np.clip(1 - ((s.u - a[0]) / np.maximum(br, .01)) ** 2, 0, 1); m = (t > -.25) & (t < 1) & (e > 0); s.setze(m, hoch - .28 + .5 * np.sqrt(e) - .2 * np.clip(t, 0, 1) + .03 * s.r1, s.stein(f * 1.02))
    def grotte(s, u, z, b, hh, tief, spitz=1.5, glatt=.12):                                             # Nische mit spitzem Bogen
        t = (s.z - z) / hh; br = b * np.clip(1 - np.clip(t, 0, 1) ** spitz, 0, 1); d = np.minimum((br - abs(s.u - u)), (s.z - z) * 1.5); w = st(0, glatt, d) * (t < 1); ri = .05 * np.cos((s.u - u) * 11); s.h = s.h * (1 - w) + (tief + ri) * w; s.c = s.c * (1 - w[..., None]) + s.stein(.74) * w[..., None]
    def bogen(s, u, z, b, hh, spitz, breit, hoch, rillen=2, f=1.):                                     # profilierter Bogen um eine Nische
        t = np.clip((s.z - z) / hh, 0, 1.4); br = b * np.sign(1 - t) * abs(1 - t ** spitz); d = abs(s.u - u) - br; nz = np.gradient(br, S, axis=0); d = d / np.sqrt(1 + nz ** 2); o = (s.z >= z) & (d > 0) & (d < breit) & (t < 1.15); s.setze(o, hoch + .09 * np.cos(d / breit * 2 * math.pi * rillen), s.stein(f), False)
    def kugelkette(s, pts, r, hoch):
        pts = np.array(pts, float)
        for p, q in zip(pts, pts[1:]):
            n = max(1, int(np.hypot(*(q - p)) / (2.1 * r)))
            for i in range(n): a = p + (q - p) * i / n; e = 1 - ((s.u - a[0]) ** 2 + (s.z - a[1]) ** 2) / r ** 2; s.setze(e > 0, hoch + r * np.sqrt(np.clip(e, 0, 1)), s.stein(1.05))
    def palmwedel(s, u, z, l, w, hoch, kr=.5):
        c, si = math.cos(w), math.sin(w); a = (s.u - u) * c + (s.z - z) * si; b = -(s.u - u) * si + (s.z - z) * c + kr * (a / l) ** 2 * l * .3; t = a / l; br = .2 * l * np.sin(np.clip(t * .93 + .07, 0, 1) * math.pi) ** .6; m = (t > 0) & (t < 1) & (abs(b) < br); f = abs(np.sin((a - abs(b) * .9) * 24)); s.setze(m, hoch + .16 * f - .3 * (abs(b) / np.maximum(br, .01)) ** 2 + .12 * (abs(b) < .04), s.stein(1.0) * (.72 + .3 * f)[..., None])
    def fertig(s, dunkel=1.):
        hb = weich(s.h, 14); hc = weich(s.h, 4); ao = np.clip(1 - .75 * np.clip(hb - s.h, 0, 1.2) - .5 * np.clip(hc - s.h, 0, .5), .3, 1.08); s.c = np.clip(s.c * (ao * (1 + .12 * np.clip(s.h - hb, 0, .6)))[..., None], 0, 236)

def umriss(f, hb, trauf, spitz, aus=.8): v = np.clip((f.z - trauf) / (spitz - trauf), 0, 1); return hb * (1 - v) ** aus - abs(f.u + 0) + .12 * f.r1
def seitenportal(glaube):
    f = Feld(-5.4, 5.4 if glaube else 6.7, 0, 29.5, 13.4 if glaube else -13.4, 3 if glaube else 5); rand = umriss(f, 5.25, 14, 29.3); f.maske = rand > 0; f.rand = rand
    blatt = np.clip(st(1.8, 4, f.z) * st(17, 13.5, f.z) + st(20.5, 23, f.z) * .55 * st(29, 25, f.z), 0, 1); f.grund(.75 + .35 * st(4, 0, f.z) + .3 * st(12, 15, f.z) + .75 * st(16, 21, f.z), blatt)
    sock = (f.z < 3.1) & (abs(f.u) > 2.2); fu = np.minimum(abs((f.z / .62) % 1 - .0), 1 - (f.z / .62) % 1) * .62; ver = ((f.u + .55 * (np.floor(f.z / .62) % 2)) / 1.1) % 1; ver = np.minimum(ver, 1 - ver) * 1.1; f.setze(sock, .95 - .05 * ((fu < .018) | (ver < .018)) + .015 * f.r2, f.stein(.98) * np.where((fu < .018) | (ver < .018), .7, 1)[..., None], False)
    oben = np.where(f.u > 0, 7.4 if glaube else 8.6, 7.5); w = st(1.55, 1.75, abs(f.u)) * st(4.7, 5.0, f.z) * (1 - st(oben - .15, oben + .1, f.z)); f.h = f.h * (1 - w) + .6 * w      # Platz für die Figurengruppen
    # Türbogen mit drei Wülsten, darüber die Nische der Mittelgruppe mit Rillen und Perlenschnüren
    for k, b in enumerate((2.75, 2.42, 2.1)): f.bogen(0, -.01, b, 6.1 + k * -.35, 3.2, .34, 1.25 - .3 * k)
    f.grotte(0, 6.6, 1.55, 6.1, -.25, 2.2); f.bogen(0, 6.6, 1.55, 6.1, 2.2, .5, 1.15, 3)
    for sg in (1, -1):
        for q in (.55, 1.0): x = np.linspace(0, 1, 9); f.kugelkette(np.c_[sg * q * (1 - .1 * x), 11.3 - q * 1.2 - 2.6 * x], .085, -.12)
        f.kugelkette([(sg * 1.75, 7), (sg * 1.95, 9), (sg * 1.5, 11.6), (0, 13.3)][:4], .13, 1.35)
    # Rosette aus Muscheln und Sockel der Gruppen
    for u, z, b in ((0, 6.3, 1.75), (-3.3, 4.7, 1.95), (3.3, 4.7, 1.95)): e = np.clip(1 - ((f.u - u) / b) ** 2, 0, 1) * (abs(f.z - z) < .55); f.setze(e > 0, .9 + (1.0 if u == 0 else 1.75) * np.sqrt(e) * np.clip(1 - ((f.z - z - .2) / .8) ** 2, 0, 1) + f.lh * .35, f.lc * .5 + f.stein() * .5)
    # obere Grotte mit Tropfstein-Vorhang, dahinter Dunkel
    f.grotte(0, 15.2, 2.35, 6.6, .05, 1.35, .5); f.c[(f.h < .3) & (f.z > 15)] *= .42
    e = np.clip(1 - (f.u / 2.6) ** 2, 0, 1); m = (f.z > 14) & (f.z < 15.5) & (e > 0); f.setze(m, 1.2 + .8 * np.sqrt(e) * np.clip(1 - ((f.z - 14.9) / .95) ** 2, 0, 1) + f.lh * .5, f.lc)
    bog = [(2.75 * math.cos(t) * (1 if t < 9 else 1), 15.4 + 6.7 * math.sin(t)) for t in np.linspace(.04, math.pi - .04, 15)]; bog = [(2.65 * (1 - ((z - 15.4) / 6.9) ** 1.4) * (1 if u > 0 else -1) if z < 22 else 0, z) for u, z in bog]
    f.rolle(bog, .62, 2.35, 1.15, 1.2, 1.04); f.rolle([(p[0] * 1.42, p[1] + .7) for p in bog], .5, 2.0, 0, 1.4)
    for sg in (1, -1): f.rolle([(sg * 4.8, 9.3 if sg > 0 and not glaube else 8.1), (sg * 4.75, 10.5), (sg * 4.75, 14), (sg * 3.9, 18), (sg * 2.7, 22.3), (sg * 1.35, 26), (sg * .3, 28.8)], .5, 1.95, .7 if glaube else .5, 1.05, .98)
    for k in range(3): f.rolle([(-.9 + k * .9, 22.6), (-.45 + .45 * k, 25.5), (0, 28.3)], .42, 2.1, .6, 1.1)
    for u, z, l, w in ((-4.2, 12.0, 2.6, 2.5), (-4.0, 12.2, 2.4, 1.75), (4.2, 12.0, 2.6, .65), (4.0, 12.2, 2.4, 1.4), (-3.9, 12.0, 2.2, 3.5), (3.9, 12.0, 2.2, -.35)): f.palmwedel(u, z, l, w, 1.65)
    tuer = (abs(f.u) < 2.0 * (1 - np.clip(f.z / 5.35, 0, 1) ** 3.2)) & (f.z < 5.35); f.maske &= ~tuer
    if not glaube:                                                                                      # Palmsäule zwischen den Portalen: gespiegelt aus dem Scan
        p, c = D[0:690, 770:858][:, ::-1], FA[0:690, 770:858][:, ::-1]; i = f.W - 88; o = p > 39.6; f.h[:690, i:][o] = (p - 37.4)[o]; f.c[:690, i:][o] = c[o]; f.maske[:, int(10.7 / S):] = False; f.maske[:690, i:] |= o
    f.h -= 1.1 * (1 - st(0, .55, np.where(f.u > 5.2, 9, rand))); f.fertig(); return f
def giebelfeld():
    f = Feld(-7.9, 7.9, 22.4, 42.6, 0, 11); rand = umriss(f, 7.7, 27, 42.4, .9); f.maske = rand > 0; f.rand = rand; blatt = np.clip(st(40, 33, f.z) * .95, 0, 1); f.grund(1.5 + .55 * st(22, 27, f.z), blatt)
    f.grotte(0, 27.2, 2.5, 6.6, .3, 1.6, .5); f.c[(f.h < .55) & (f.z > 27)] *= .5
    e = np.clip(1 - (f.u / 2.9) ** 2, 0, 1); f.setze((e > 0) & (abs(f.z - 26.8) < .75), 1.9 + .95 * np.sqrt(e) * np.clip(1 - ((f.z - 27) / .95) ** 2, 0, 1) + f.lh * .5, f.lc)
    bog = [(sg * 3.0 * (1 - t ** 1.6), 27.6 + 6.7 * t) for sg, T in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for t in T]; f.rolle(bog, .66, 3.1, 1.25, 1.15, 1.05)
    for sg in (1, -1): f.rolle([(sg * 7.0, 23), (sg * 6.8, 27.5), (sg * 4.9, 32), (sg * 2.9, 36.4), (sg * .8, 41.6)], .58, 2.7, .9, 1.1, 1); f.rolle([(sg * 1.5, 35), (sg * .8, 38), (sg * .2, 41)], .42, 2.75, .6, 1)
    for sg in (1, -1):
        for u, z, w in ((5.4, 27.6, 1.9), (5.2, 27.4, 1.2), (5.4, 27.2, 2.6)): f.palmwedel(sg * u, z, 2.4, w if sg > 0 else math.pi - w, 2.5)
    f.h -= 1.3 * (1 - st(0, .6, rand)) + 1.2 * (1 - st(22.4, 23, f.z)) * (abs(f.u) > 5); f.fertig(); return f

FELDER = [seitenportal(False), seitenportal(True), giebelfeld()]; X0 = 37.4; N = 2048
farbe = np.zeros((N, N, 3), np.float32) + STEIN; form = np.zeros((N, N, 3), np.float32) + [255, 128, 128]; V, T, F, NN, grob = [], [], [], [], []; n = 0; x = 4; aus = {}
for k, f in enumerate(FELDER):
    y = 4; farbe[y:y + f.H, x:x + f.W] = f.c; hy, hu = np.gradient(weich(f.h, .7), S); nn = np.stack([np.ones_like(hy), -hy, hu], 2); nn /= np.linalg.norm(nn, axis=2, keepdims=True); form[y:y + f.H, x:x + f.W] = 127.5 + 127.5 * nn
    for schritt, ziel in ((6, 'fein'), (16, 'grob')):
        hg = weich(f.h, schritt / 3); J, I = np.meshgrid(np.arange(0, f.H, schritt), np.arange(0, f.W, schritt), indexing='ij'); ok = f.maske[J, I]; nj, ni = J.shape; uu = f.u[J, I].copy(); ra = f.rand[J, I]
        for j in range(nj):                                                                             # Randpunkte genau auf den Umriss schieben, sonst wird er treppig
            for i in (np.flatnonzero(ok[j])[[0, -1]] if ok[j].any() else []):
                if ra[j, i] < 3 * schritt * S and abs(uu[j, i]) < 8: uu[j, i] += np.sign(uu[j, i]) * max(0, ra[j, i] - .01)
        P = np.stack([X0 + hg[J, I], f.mitte + uu, f.z[J, I]], 2).reshape(-1, 3); a = (np.arange(nj - 1)[:, None] * ni + np.arange(ni - 1)).ravel(); q = np.stack([a, a + 1, a + ni + 1, a + ni], 1); o = ok.ravel()[q].all(1); q = q[o]; hq = P[q][:, :, 0]; dg = (abs(hq[:, 0] - hq[:, 2]) > abs(hq[:, 1] - hq[:, 3]))[:, None]; fa = np.concatenate([np.where(dg, q[:, [0, 1, 3]], q[:, [0, 1, 2]]), np.where(dg, q[:, [1, 2, 3]], q[:, [0, 2, 3]])]); u, inv = np.unique(fa, return_inverse=True); fa = inv.reshape(-1, 3)
        if ziel == 'fein': V.append(P[u]); T.append(np.stack([(x + I.ravel()[u] + .5) / N, 1 - (y + J.ravel()[u] + .5) / N], 1)); F.append(fa + n); n += len(u); ng = nn[J, I].reshape(-1, 3)[u]; NN.append(ng)
        else: fc = weich(f.c, (5, 5, 0))[J, I].reshape(-1, 3)[u]; aus.update({f'V{k}': P[u], f'F{k}': fa, f'C{k}': fc})
    aus.update({f'h{k}': weich(f.h, 3)[::5, ::5], f'o{k}': np.array([f.mitte + f.u0, f.z0])}); x += f.W + 8
np.savez_compressed(TEILE + '/seiten.npz', **aus)
V, T, F, NN = map(np.concatenate, (V, T, F, NN)); P = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); lo, hi = P.min(0), P.max(0); F = F[np.argsort(F.min(1))]
with open(ZIEL + '.vkm', 'wb') as d: d.write(b'VKM3' + struct.pack('<II', len(P), F.size) + struct.pack('<6f', *lo, *hi)); d.write(((P - lo) / (hi - lo) * 65535).round().astype('<u2').tobytes()); d.write((T * 65535).round().astype('<u2').tobytes()); d.write(b'\0' * ((-(36 + len(P) * 10)) % 4)); d.write(F.astype('<u4').tobytes()); d.write(np.clip(NN * 127, -127, 127).round().astype('i1').tobytes())
Image.fromarray(farbe.clip(0, 255).astype('u1')[::1]).save(ZIEL + '.webp', quality=82, method=4); Image.fromarray(form.clip(0, 255).astype('u1')).save(ZIEL + '-n.webp', quality=84, method=4); print('RELIEF', len(P), len(F), [len(aus[f'F{k}']) for k in range(3)], lo.round(1), hi.round(1), 'Breite', x)
