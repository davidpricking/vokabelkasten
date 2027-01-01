#!/usr/bin/env python3
"""Victoria Memorial aus freien Fotos: gerade gezogener Marmor für die gebauten Teile und Figuren als runde Körper.
Figuren: Foto auf eine senkrechte Ebene entzerrt, Umriss von Hand und aus der Fototiefe, Rundung aus dem Umriss (Poisson), Feinform aus der Fototiefe (Depth Anything V2 Small).
Aufruf im Ordner mit small.onnx: python3 denkmal.py <fotos> <ziel> [figur …]     Anzeige: welt/london/victoria.js"""
import sys, subprocess, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import csr_matrix, diags
from scipy.sparse.linalg import spsolve
Q, Z = sys.argv[1:3]; TIEFE = os.path.dirname(os.path.abspath(__file__)) + '/../foto-relief/tiefe.py'
# Kamera von Foto 09 (Nikon D300, 18 mm): Brennweite aus den Bilddaten, Abstand und Neigung aus den Laserhöhen
F, D, AU, PH, U0, W0, H0 = 2929, 14.7, .9, np.radians(23.3), 1193, 2550, 3840
def strahl(x, y, z):      # Punkt (x, Höhe y, z) -> Bildpunkt im Foto
    h = D - z; v = y - AU; t = h * np.cos(PH) + v * np.sin(PH); return U0 + F * x / t, H0 / 2 - F * (v * np.cos(PH) - h * np.sin(PH)) / t
A9 = lambda x, y: (x * 3840 / 1400, y * 3840 / 1400)                    # Ablesekoordinaten (Ansicht 1400 hoch)
A5 = lambda x, y: (200 + (x - 1000) / .41176, 300 + y / .41176)
def probe(im, u, v): a = np.asarray(im).astype(float); return np.dstack([nd.map_coordinates(a[..., c], [v, u], order=1, mode='nearest') for c in range(3)])
M = 90      # Bildpunkte je Meter
# vier Ecken [links unten, rechts unten, rechts oben, links oben] (Foto) auf ein Feld in Metern
def eben(im, P, x0, x1, y0, y1, X, Y):
    R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; A = []
    for (x, y), (u, v) in zip(R, P): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    k = np.linalg.solve(np.array(A, float), np.array(P, float).ravel()); w = k[6] * X + k[7] * Y + 1; return (k[0] * X + k[1] * Y + k[2]) / w, (k[3] * X + k[4] * Y + k[5]) / w
def ton(a, m, ziel, k=.45):      # gemeinsamer Marmorton, Farbstich weg
    g = a.mean(2, keepdims=True); q = np.percentile(g[m], 85); g2 = g / q; f = (a / np.maximum(g, 1)) ** k; return np.clip(g2 * f * ziel, 0, 255)
MARMOR = np.array([226, 220, 208]); 
FIG = {
 'koenigin': dict(foto='01-ganz-09.jpg', ebene=2.6, feld=(-2.3, 2.3, 3.9, 9.9), dick=1.35, fein=1.5, umriss=[A9(*p) for p in [(436, 476), (460, 498), (466, 545), (500, 553), (522, 578), (547, 600), (547, 660), (555, 700), (574, 790), (568, 812), (545, 800), (520, 772), (500, 747), (470, 737), (430, 714), (352, 740), (330, 762), (300, 802), (253, 820), (262, 788), (290, 700), (300, 650), (303, 603), (330, 596), (340, 573), (375, 553), (395, 543), (406, 520), (408, 495)]]),
 'sieg': dict(foto='01-ganz-09.jpg', ebene=0, feld=(-2.5, 2.6, 14.4, 22.6), dick=.62, fein=.5, gold=1, umriss=[A9(*p) for p in [(380, 20), (410, 30), (420, 60), (460, 55), (545, 80), (545, 100), (480, 180), (515, 180), (515, 210), (535, 260), (535, 305), (500, 268), (435, 238), (385, 262), (345, 295), (345, 215), (400, 205), (355, 190), (360, 165), (375, 80)]]),
 'wahrheit': dict(foto='01-ganz-05.jpg', feld=(-2.1, 2.1, 3.9, 9.4), dick=.8, fein=1.3, eck=([A5(1208, 1078), A5(1492, 1078), A5(1492, 706), A5(1208, 706)], -2.1, 2.1, 3.9, 9.4), umriss=[A5(*p) for p in [(1225, 1077), (1220, 1005), (1250, 985), (1248, 930), (1268, 913), (1288, 930), (1300, 905), (1246, 860), (1262, 849), (1310, 888), (1323, 860), (1338, 840), (1323, 820), (1314, 752), (1345, 795), (1365, 803), (1378, 820), (1395, 788), (1466, 722), (1480, 730), (1477, 800), (1457, 870), (1470, 900), (1467, 1000), (1472, 1055), (1445, 1064), (1350, 1067), (1290, 1067), (1240, 1078)]]),
 'bug': dict(foto='01-ganz-05.jpg', feld=(-1.75, 1.75, .9, 3.6), dick=.95, fein=.8, eck=([A5(1395, 1314), A5(1632, 1314), A5(1632, 1131), A5(1395, 1131)], -1.75, 1.75, .9, 3.6), umriss=[A5(*p) for p in [(1503, 1138), (1520, 1143), (1535, 1175), (1555, 1165), (1590, 1210), (1622, 1290), (1605, 1305), (1545, 1301), (1500, 1306), (1440, 1302), (1406, 1296), (1410, 1270), (1430, 1240), (1438, 1195), (1460, 1184), (1476, 1195), (1492, 1170)]]),
}
# Umriss der Trommel, ein Viertel (Ecke, Bogen, Ecke), und ihr Profil [Vorsprung, Höhe]
def umriss(): R = 3.04; b = np.linspace(-.858, .858, 25); return [(-3.25, 3.25), (-2.55, 3.25), (-2.5, 2.75), *[(R * np.sin(t), 3.75 - R + R * np.cos(t)) for t in b], (2.5, 2.75), (2.55, 3.25), (3.25, 3.25)]
PROFIL = [(.55, -.1), (.55, .42), (.28, 1.15), (.3, 1.42), (.12, 1.8), (.04, 2.05), (0, 2.1), (0, 3.44), (.15, 3.55), (.35, 3.7), (.35, 3.95), (.1, 4.1), (-.2, 4.2)]
def tiefe(a, n): Image.fromarray(a.astype(np.uint8)).save('t_' + n + '.png'); H, W = a.shape[:2]; subprocess.run([sys.executable, TIEFE, 't_' + n + '.png', 'd_' + n, str(max(700, min(1260, H))), '0', '0', str(W), str(H)], check=True, stdout=subprocess.DEVNULL); d = np.load('d_' + n + '.npy'); return nd.zoom(d, (H / d.shape[0], W / d.shape[1]), order=1)
def rund(m, h):      # Poisson: -Δu = 1 im Umriss, Dicke = √u; h = Meter je Zelle
    nr = -np.ones(m.shape, int); nr[m] = np.arange(m.sum()); n = m.sum(); I, J = [], []
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): q = np.roll(nr, (-dy, -dx), (0, 1)); k = m & (q >= 0); I.append(nr[k]); J.append(q[k])
    I, J = np.concatenate(I), np.concatenate(J); L = diags(np.full(n, 4.)) - csr_matrix((np.ones(len(I)), (I, J)), (n, n)); u = np.zeros(m.shape); u[m] = spsolve(L.tocsc(), np.full(n, h * h)); return np.sqrt(np.maximum(u, 0) * 2)
for n in sys.argv[3:] or [*FIG, 'stein']:
    if n == 'stein':
        im = Image.open(Q + '/01-ganz-09.jpg').convert('RGB'); m5 = Image.open(Q + '/01-ganz-05.jpg').convert('RGB'); R = 80
        def decke(im, U, dil=14): g = Image.new('L', im.size, 0); [ImageDraw.Draw(g).polygon(q, fill=255) for q in U]; return np.asarray(g.resize((im.size[0] // 4, im.size[1] // 4))) > 90, dil
        def holen(im, u, v, U, kf=.35): a = probe(im, u, v); g = Image.new('L', im.size, 0); [ImageDraw.Draw(g).polygon(q, fill=255) for q in U]; b = nd.binary_dilation(nd.map_coordinates(np.asarray(g).astype(float), [v, u], order=0) > 99, iterations=5); a = ton(a, ~b, MARMOR, kf); w8 = nd.gaussian_filter(b.astype(float), 2)[..., None]; J, I = np.indices(b.shape); tri = lambda v, n: np.abs((v % (2 * n)) - n + .5).astype(int).clip(0, n - 1); return a * (1 - w8) + KACHEL[tri(J, KACHEL.shape[0]), tri(I, KACHEL.shape[1])] * (np.median(a[~b]) / np.median(KACHEL) if (~b).any() else 1) * w8, b
        X, Y = np.meshgrid(np.linspace(1364, 1430, 84), np.linspace(716, 764, 62)); KACHEL = ton(probe(m5, *A5(X, Y)), np.ones(X.shape, bool), MARMOR * .93, .12)      # sauberer Marmor vom Pfeiler, wo Figuren die Wand verdecken
        kk = np.concatenate([KACHEL, KACHEL[::-1]], 0); kk = np.concatenate([kk, kk[:, ::-1]], 1); Image.fromarray(kk.astype(np.uint8)).resize((336, 248), 3).save(Z + '/victoria-marmor.webp', quality=84, method=6)
        UV = [FIG['koenigin']['umriss'], [A9(*p) for p in [(330, 740), (505, 735), (520, 810), (320, 815)]]]
        # Pfeiler vorn (Nische), Gebälk, Attika mit Adler
        w, h = int(4.5 * R), int(10.9 * R); X, Y = np.meshgrid(-2.25 + (np.arange(w) + .5) / R, 14.9 - (np.arange(h) + .5) / R); ze = np.where(Y > 12.72, 1.2, np.where(Y > 12.35, 2.2, np.where(Y > 12, 2, np.where(Y > 11.2, 1.8, 1.72)))); u, v = strahl(X, np.where((Y > 11.2) & (Y < 12), 11.2 + (Y - 11.2) * .62, Y), ze); a, _ = holen(im, u, v, UV); pf = a
        # Seitenfläche mit Wappenkartusche aus Foto 05
        Y2 = np.minimum(Y, 11.25); u, v = eben(m5, [A5(1320, 1060), A5(1482, 1060), A5(1490, 587), A5(1328, 602)], -1.7, 1.7, 4.2, 11.6, np.clip(X, -1.66, 1.66), Y2); b, _ = holen(m5, u, v, [FIG['wahrheit']['umriss'], [A5(*p) for p in [(1440, 870), (1530, 870), (1530, 1080), (1440, 1080)]]], .12); sf = np.where((Y > 11.2)[..., None], pf, b); Image.fromarray(np.concatenate([pf, sf], 1).astype(np.uint8)).save(Z + '/victoria-pfeiler.webp', quality=84, method=6)
        # Trommel abgewickelt: ein Viertel von Ecke zu Ecke (gleicher Umriss wie in victoria.js)
        w, h = 800, 352; S, Y = np.meshgrid((np.arange(w) + .5) / w, 4.2 - (np.arange(h) + .5) / h * 4.3); q = np.array(umriss()); l = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; l /= l[-1]; x = np.interp(S, l, q[:, 0]); z = np.interp(S, l, q[:, 1]); o = np.interp(Y, [p[1] for p in PROFIL], [p[0] for p in PROFIL]); r = np.hypot(x, z); x = x * (1 + o / r); z = z * (1 + o / r); u, v = strahl(x, Y, z); f = Image.new('L', im.size, 0); a, _ = holen(im, u, v, [[A9(*p) for p in [(790, 1180), (900, 1180), (900, 1390), (770, 1390)]]]); i0, i1 = 130, 670
        ohne = a.copy(); ze = lambda y: int((4.2 - y) / 4.3 * h); hoch = ze(2.45) - ze(3.42); qv = ohne[ze(2.45):ze(2.08), i0:i1]; ohne[ze(3.42):ze(2.45), i0:i1] = np.concatenate([qv[::-1], qv, qv[::-1]])[-hoch:]; Image.fromarray(np.concatenate([a, ohne], 0).astype(np.uint8)).save(Z + '/victoria-trommel.webp', quality=84, method=6); continue
    s = FIG[n]; im = Image.open(Q + '/' + s['foto']).convert('RGB'); x0, x1, y0, y1 = s['feld']; w, h = round((x1 - x0) * M), round((y1 - y0) * M)
    X, Y = np.meshgrid(x0 + (np.arange(w) + .5) / M, y1 - (np.arange(h) + .5) / M); u, v = strahl(X, Y, s['ebene']) if 'ebene' in s else eben(im, *s['eck'], X, Y); a = probe(im, u, v)
    g = Image.new('L', im.size, 0); ImageDraw.Draw(g).polygon([tuple(p) for p in s['umriss']], fill=255); m = nd.map_coordinates(np.asarray(g).astype(float), [v, u], order=1) > 127; d = tiefe(a, n)
    if s.get('gold'): m &= (a[..., 0] - a[..., 2] > 22) | (a.mean(2) < 70) & (d > .25); m &= d > .18
    elif n == 'wahrheit': m &= ~(a[..., 2] - a[..., 0] > 5)
    if n == 'bug': i = int((A5(1513, 0)[0] - s['eck'][0][0][0]) / (s['eck'][0][1][0] - s['eck'][0][0][0]) * w); b = min(i, w - i); a = np.concatenate([a[:, i - b:i], a[:, i - b:i][:, ::-1]], 1); m = np.concatenate([m[:, i - b:i], m[:, i - b:i][:, ::-1]], 1); d = np.concatenate([d[:, i - b:i], d[:, i - b:i][:, ::-1]], 1); c = (w - 2 * b) // 2; P = ((0, 0), (c, w - 2 * b - c)); a = np.pad(a, P + ((0, 0),), 'edge'); m = np.pad(m, P); d = np.pad(d, P)      # eine Seite liegt im Schatten: die helle gespiegelt
    if n == 'wahrheit': m &= ~(nd.gaussian_filter(a.mean(2), 2) < 78) | nd.binary_erosion(m, iterations=34)      # Schlagschatten am Rand gehört nicht zur Figur
    m = nd.binary_opening(nd.binary_closing(np.pad(m, 4), iterations=3)[4:-4, 4:-4], iterations=1); l, c = nd.label(m); gr = nd.sum(m, l, range(1, c + 1)); m = np.isin(l, 1 + np.flatnonzero(gr > .01 * max(gr))); m = nd.binary_fill_holes(m) if not s.get('gold') else m
    st = 3; mk = m[::st, ::st]; t = rund(np.pad(mk, 1), st / M)[1:-1, 1:-1]; t = np.minimum(t, s['dick'] * np.tanh(t / s['dick'] * 1.15))
    dk = nd.gaussian_filter(d, 1.2)[::st, ::st]; w8 = mk.astype(float); gl = lambda f, sg: nd.gaussian_filter(f * w8, sg) / np.maximum(nd.gaussian_filter(w8, sg), 1e-3); hp = dk - gl(dk, 26 / st * 3); hp = hp / (np.abs(hp[mk]).max() + 1e-6); rand = np.clip(t / .25, 0, 1); zf = t + hp * s['fein'] * .5 * rand; zb = -t * .7 if s.get('gold') else -t * .35
    zf = np.where(mk, zf, 0); zb = np.where(mk, zb, 0); en = lambda z: np.clip((z + 2) / 6 * 65535, 0, 65535).astype(np.uint16); o = np.concatenate([np.dstack([en(z) >> 8, en(z) & 255, mk * 255]) for z in (zf, zb)], 1).astype(np.uint8); Image.fromarray(o).save(f'{Z}/victoria-{n}.png', optimize=True)
    c = np.clip(a * 1.12, 0, 255) if s.get('gold') else ton(a, m, MARMOR, .15 if '05' in s['foto'] else .45); ix = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=2), return_distances=False, return_indices=True); c = c[ix[0], ix[1]]; Image.fromarray(c.astype(np.uint8)).save(f'{Z}/victoria-{n}.webp', quality=82, method=6)
    print(n, mk.shape, 'Punkte', int(mk.sum()), 'z', zf.min().round(2), zf.max().round(2), os.path.getsize(f'{Z}/victoria-{n}.png') // 1024, 'KB', os.path.getsize(f'{Z}/victoria-{n}.webp') // 1024, 'KB')
