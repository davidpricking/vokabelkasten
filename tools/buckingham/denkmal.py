#!/usr/bin/env python3
"""Victoria Memorial aus freien Fotos: gerade gezogener Marmor für die gebauten Teile und Figuren als runde Körper.
Figuren: Foto auf eine senkrechte Ebene entzerrt, Umriss von Hand und aus der Fototiefe, Rundung aus dem Umriss (Poisson), Feinform aus der Fototiefe (Depth Anything V2 Small).
Aufruf im Ordner mit small.onnx: python3 denkmal.py <fotos> <ziel> [figur …]     Anzeige: welt/london/victoria.js"""
import sys, subprocess, os
import numpy as np
from PIL import Image, ImageDraw, ImageOps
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
def patina(a, m):      # Bronze: Gegenlicht aufhellen, dunkler Grundton mit grünem Hauch aus dem Foto
    g = a.mean(2, keepdims=True); q0, q = np.percentile(g[m], [2, 97]); g2 = np.clip((g - q0) / (q - q0), 0, 1.15) ** .75; f = (a + 12) / (g + 12); return np.clip((56 + 140 * g2) * (f / f[m].mean(0)) ** .6 * np.array([.95, 1, .93]), 0, 255)
MARMOR = np.array([226, 220, 208]); 
FIG = {
 'koenigin': dict(foto='01-ganz-09.jpg', ebene=2.6, feld=(-2.3, 2.3, 3.9, 9.9), dick=1.35, fein=1.5, umriss=[A9(*p) for p in [(436, 476), (460, 498), (466, 545), (500, 553), (522, 578), (547, 600), (547, 660), (555, 700), (574, 790), (568, 812), (545, 800), (520, 772), (500, 747), (470, 737), (430, 714), (352, 740), (330, 762), (300, 802), (253, 820), (262, 788), (290, 700), (300, 650), (303, 603), (330, 596), (340, 573), (375, 553), (395, 543), (406, 520), (408, 495)]]),
 'sieg': dict(foto='01-ganz-09.jpg', ebene=0, feld=(-2.5, 2.6, 14.4, 22.6), dick=.62, fein=.5, gold=1, umriss=[A9(*p) for p in [(380, 20), (410, 30), (420, 60), (460, 55), (545, 80), (545, 100), (480, 180), (515, 180), (515, 210), (535, 260), (535, 305), (500, 268), (435, 238), (385, 262), (345, 295), (345, 215), (400, 205), (355, 190), (360, 165), (375, 80)]]),
 'wahrheit': dict(foto='01-ganz-05.jpg', feld=(-2.1, 2.1, 3.9, 9.4), dick=.8, fein=1.3, eck=([A5(1208, 1078), A5(1492, 1078), A5(1492, 706), A5(1208, 706)], -2.1, 2.1, 3.9, 9.4), umriss=[A5(*p) for p in [(1225, 1077), (1220, 1005), (1250, 985), (1248, 930), (1268, 913), (1288, 930), (1300, 905), (1246, 860), (1262, 849), (1310, 888), (1323, 860), (1338, 840), (1323, 820), (1314, 752), (1345, 795), (1365, 803), (1378, 820), (1395, 788), (1466, 722), (1480, 730), (1477, 800), (1457, 870), (1470, 900), (1467, 1000), (1472, 1055), (1445, 1064), (1350, 1067), (1290, 1067), (1240, 1078)]]),
 'bug': dict(foto='01-ganz-05.jpg', feld=(-1.75, 1.75, .9, 3.6), dick=.95, fein=.8, eck=([A5(1395, 1314), A5(1632, 1314), A5(1632, 1131), A5(1395, 1131)], -1.75, 1.75, .9, 3.6), umriss=[A5(*p) for p in [(1503, 1138), (1520, 1143), (1535, 1175), (1555, 1165), (1590, 1210), (1622, 1290), (1605, 1305), (1545, 1301), (1500, 1306), (1440, 1302), (1406, 1296), (1410, 1270), (1430, 1240), (1438, 1195), (1460, 1184), (1476, 1195), (1492, 1170)]]),
}
# Ablesekoordinaten in den Fotos der frei stehenden Gruppen
A4 = lambda x, y: (200 + x / .2794, 100 + y / .2794)
rechteck = lambda x0, y0, x1, M, H: (lambda b: ([(x0, y0), (x1, y0), (x1, y0 - H * M), (x0, y0 - H * M)], -b, b, 0, H))((x1 - x0) / 2 / M)      # Bildausschnitt: links, unten, rechts, Bildpunkte je Meter, Höhe in Metern
def gruppe(foto, x0, y0, x1, M, H, **k): e = rechteck(x0, y0, x1, M, H); return dict(foto=foto, eck=e, feld=e[1:], **k)
FIG.update({
 'gerechtigkeit': dict(foto='04-engel-gruppen-01.jpg', feld=(-2.1, 2.1, 3.9, 9.4), dick=.8, fein=1.3, eck=([(1146, 2310), (2802, 2310), (2802, 143), (1146, 143)], -2.1, 2.1, 3.9, 9.4), umriss=[A4(*p) for p in [(312, 28), (345, 40), (410, 95), (445, 140), (466, 175), (470, 160), (495, 150), (520, 155), (532, 180), (545, 160), (590, 90), (640, 35), (662, 18), (665, 50), (650, 120), (620, 190), (600, 230), (585, 255), (610, 270), (635, 300), (645, 345), (655, 370), (655, 400), (650, 430), (675, 440), (690, 465), (685, 490), (690, 525), (680, 560), (665, 580), (660, 612), (610, 612), (595, 625), (570, 605), (520, 612), (455, 612), (445, 606), (380, 612), (330, 612), (290, 600), (295, 560), (300, 500), (325, 450), (345, 420), (375, 395), (410, 395), (400, 370), (385, 360), (380, 330), (395, 280), (400, 255), (380, 200), (340, 100)]]),
 # Mutterschaft in der Nische zum Palast
 'mutter': gruppe('01-ganz-03.jpg', 540, 3165, 916, 165, 4, dick=.95, fein=1.2, hinten=.5, umriss=[(700, 2550), (730, 2516), (780, 2516), (814, 2550), (816, 2590), (800, 2620), (870, 2650), (900, 2700), (904, 2800), (880, 2830), (890, 2880), (880, 2960), (900, 3090), (880, 3150), (836, 3160), (790, 3110), (710, 3090), (630, 3100), (570, 3090), (560, 3000), (550, 2880), (580, 2840), (670, 2800), (660, 2760), (690, 2710), (730, 2680), (740, 2630), (710, 2616)]),
 # Bronzen auf den Sockeln der Treppen: Fortschritt, Frieden, Handwerk, Ackerbau, je mit Löwe
 'fortschritt': gruppe('05-bronze-loewen-01.jpg', 420, 2600, 2240, 571, 4, dick=.95, fein=.9, hinten=.95, bronze=105, umriss=[(430, 360), (2230, 360), (2230, 1150), (1700, 1500), (1650, 2000), (1640, 2300), (1690, 2420), (1700, 2590), (1600, 2560), (1400, 2480), (1250, 2455), (1100, 2465), (900, 2490), (760, 2480), (430, 2300)]),
 'frieden': gruppe('05-bronze-loewen-02.jpg', 270, 3340, 2410, 786, 3.75, dick=.95, fein=.9, hinten=.95, bronze=105, umriss=[(270, 420), (2400, 420), (2400, 2500), (1960, 3290), (1600, 3262), (1300, 3240), (1000, 3290), (700, 3325), (460, 3330), (480, 3260), (575, 2950), (600, 2650), (270, 1800)]),
 'handwerk': gruppe('05-bronze-loewen-03.jpg', 360, 2090, 2000, 554, 3.1, dick=.95, fein=.9, hinten=.95, bronze=100, umriss=[(370, 400), (1990, 400), (1990, 1300), (1830, 2000), (1790, 2085), (1620, 2005), (1500, 2000), (1350, 1940), (1220, 1882), (1000, 1902), (680, 1908), (500, 1700), (370, 1300)]),
 'ackerbau': gruppe('05-bronze-loewen-04.jpg', 520, 2460, 3120, 930, 2.5, dick=.95, fein=.9, hinten=.95, bronze=95, unten=.3, umriss=[[(520, 200), (3110, 200), (3110, 2040), (520, 2110)], [(920, 2000), (1860, 2000), (1865, 2465), (890, 2465)], [(1960, 2020), (2290, 2020), (2260, 2250), (2240, 2465), (2050, 2465), (1990, 2250)], [(2400, 1980), (2720, 2000), (2790, 2250), (2930, 2465), (2680, 2465), (2560, 2250)], [(2910, 1990), (3090, 1990), (3040, 2200), (2920, 2190)]]),
 # Leib des Löwen von der Seite: steht quer hinter den Gruppen, die es nur als Foto von vorn gibt
 'leib': gruppe('05-bronze-loewen-04.jpg', 1490, 2460, 2940, 930, 1.5, dick=.5, fein=.7, hinten=.95, bronze=95, unten=.3, umriss=[(1500, 1290), (1900, 1340), (2200, 1350), (2450, 1450), (2650, 1600), (2720, 2000), (2790, 2250), (2930, 2465), (2680, 2465), (2560, 2250), (2400, 2000), (2290, 2050), (2260, 2250), (2240, 2465), (2050, 2465), (1990, 2250), (1950, 2060), (1700, 2060), (1500, 2050)]),
 # Liegende Paare auf den Bögen über den Wasserbecken
 'paar-sued': gruppe('06-becken-brunnen-02.jpg', 0, 2500, 2546, 350, 2.9, dick=.75, fein=.9, hinten=.8, bronze=112, umriss=[(15, 2430), (180, 2350), (330, 2200), (450, 1960), (700, 1950), (800, 1520), (1120, 1520), (1120, 1700), (1470, 1720), (1480, 1510), (1700, 1500), (1760, 1900), (2100, 1940), (2260, 2130), (2400, 2300), (2545, 2440), (2545, 2485), (2350, 2432), (2100, 2352), (1700, 2272), (1250, 2240), (800, 2275), (500, 2335), (200, 2405), (20, 2465)]),
 'paar-nord': gruppe('01-ganz-11.jpg', 830, 1950, 2950, 300, 2.6, dick=.75, fein=.9, hinten=.8, bronze=255, umriss=[(858, 1899), (881, 1864), (985, 1852), (1055, 1794), (1170, 1679), (1228, 1632), (1332, 1651), (1402, 1598), (1483, 1482), (1564, 1389), (1587, 1355), (1564, 1308), (1545, 1239), (1610, 1204), (1668, 1216), (1703, 1274), (1691, 1355), (1784, 1401), (1853, 1447), (1876, 1482), (1911, 1436), (1981, 1424), (2050, 1401), (2119, 1355), (2108, 1285), (2119, 1239), (2189, 1227), (2258, 1262), (2254, 1355), (2212, 1401), (2247, 1447), (2305, 1528), (2351, 1470), (2432, 1454), (2501, 1494), (2501, 1575), (2571, 1586), (2640, 1621), (2686, 1725), (2744, 1818), (2837, 1852), (2925, 1899), (2883, 1915), (2802, 1910), (2698, 1852), (2536, 1794), (2305, 1748), (1911, 1725), (1633, 1748), (1332, 1818), (1124, 1875), (985, 1922), (893, 1929)]),
})
# Umriss der Trommel, ein Viertel (Ecke, Bogen, Ecke), und ihr Profil [Vorsprung, Höhe]
def umriss(): R = 3.04; b = np.linspace(-.858, .858, 25); return [(-3.25, 3.25), (-2.55, 3.25), (-2.5, 2.75), *[(R * np.sin(t), 3.75 - R + R * np.cos(t)) for t in b], (2.5, 2.75), (2.55, 3.25), (3.25, 3.25)]
PROFIL = [(.55, -.1), (.55, .42), (.28, 1.15), (.3, 1.42), (.12, 1.8), (.04, 2.05), (0, 2.1), (0, 3.44), (.15, 3.55), (.35, 3.7), (.35, 3.95), (.1, 4.1), (-.2, 4.2)]
def tiefe(a, n): Image.fromarray(a.astype(np.uint8)).save('t_' + n + '.png'); H, W = a.shape[:2]; subprocess.run([sys.executable, TIEFE, 't_' + n + '.png', 'd_' + n, str(max(700, min(1260, H))), '0', '0', str(W), str(H)], check=True, stdout=subprocess.DEVNULL); d = np.load('d_' + n + '.npy'); return nd.zoom(d, (H / d.shape[0], W / d.shape[1]), order=1)
def rund(m, h):      # Poisson: -Δu = 1 im Umriss, Dicke = √u; h = Meter je Zelle
    nr = -np.ones(m.shape, int); nr[m] = np.arange(m.sum()); n = m.sum(); I, J = [], []
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): q = np.roll(nr, (-dy, -dx), (0, 1)); k = m & (q >= 0); I.append(nr[k]); J.append(q[k])
    I, J = np.concatenate(I), np.concatenate(J); L = diags(np.full(n, 4.)) - csr_matrix((np.ones(len(I)), (I, J)), (n, n)); u = np.zeros(m.shape); u[m] = spsolve(L.tocsc(), np.full(n, h * h)); return np.sqrt(np.maximum(u, 0) * 2)
for n in sys.argv[3:] or [*FIG, 'stein', 'becken']:
    if n == 'becken':      # Bronzerelief an der Brunnenwand, ohne die Wasserstrahlen unten
        im = Image.open(Q + '/06-becken-brunnen-02.jpg').convert('RGB'); X, Y = np.meshgrid((np.arange(720) + .5) / 720, (np.arange(376) + .5) / 376); u, v = eben(im, [(652, 2825), (1972, 2818), (1988, 3390), (646, 3395)], 0, 1, 0, 1, X, Y); a = probe(im, u, v); Image.fromarray(patina(a, np.ones(X.shape, bool)).astype(np.uint8)).save(Z + '/victoria-becken.webp', quality=82, method=6); continue
    if n == 'stein':
        im = Image.open(Q + '/01-ganz-09.jpg').convert('RGB'); m5 = Image.open(Q + '/01-ganz-05.jpg').convert('RGB'); R = 80
        def decke(im, U, dil=14): g = Image.new('L', im.size, 0); [ImageDraw.Draw(g).polygon(q, fill=255) for q in U]; return np.asarray(g.resize((im.size[0] // 4, im.size[1] // 4))) > 90, dil
        def holen(im, u, v, U, kf=.35): a = probe(im, u, v); g = Image.new('L', im.size, 0); [ImageDraw.Draw(g).polygon(q, fill=255) for q in U]; b = nd.binary_dilation(nd.map_coordinates(np.asarray(g).astype(float), [v, u], order=0) > 99, iterations=5); a = ton(a, ~b, MARMOR, kf); w8 = nd.gaussian_filter(b.astype(float), 2)[..., None]; J, I = np.indices(b.shape); tri = lambda v, n: np.abs((v % (2 * n)) - n + .5).astype(int).clip(0, n - 1); return a * (1 - w8) + KACHEL[tri(J, KACHEL.shape[0]), tri(I, KACHEL.shape[1])] * (np.median(a[~b]) / np.median(KACHEL) if (~b).any() else 1) * w8, b
        X, Y = np.meshgrid(np.linspace(1364, 1430, 84), np.linspace(716, 764, 62)); KACHEL = ton(probe(m5, *A5(X, Y)), np.ones(X.shape, bool), MARMOR * .93, .12)      # sauberer Marmor vom Pfeiler, wo Figuren die Wand verdecken
        UV = [FIG['koenigin']['umriss'], [A9(*p) for p in [(330, 740), (505, 735), (520, 810), (320, 815)]]]
        # Pfeiler vorn (Nische), Gebälk, Attika mit Adler
        w, h = int(4.5 * R), int(10.9 * R); X, Y = np.meshgrid(-2.25 + (np.arange(w) + .5) / R, 14.9 - (np.arange(h) + .5) / R); ze = np.where(Y > 12.72, 1.2, np.where(Y > 12.35, 2.2, np.where(Y > 12, 2, np.where(Y > 11.2, 1.8, 1.72)))); u, v = strahl(X, np.where((Y > 11.2) & (Y < 12), 11.2 + (Y - 11.2) * .62, Y), ze); a, _ = holen(im, u, v, UV); pf = a
        # Seitenfläche mit Wappenkartusche aus Foto 05
        Y2 = np.minimum(Y, 11.25); u, v = eben(m5, [A5(1320, 1060), A5(1482, 1060), A5(1490, 587), A5(1328, 602)], -1.7, 1.7, 4.2, 11.6, np.clip(X, -1.66, 1.66), Y2); b, _ = holen(m5, u, v, [FIG['wahrheit']['umriss'], [A5(*p) for p in [(1440, 870), (1530, 870), (1530, 1080), (1440, 1080)]]], .12); sf = np.where((Y > 11.2)[..., None], pf, b); Image.fromarray(np.concatenate([pf, sf], 1).astype(np.uint8)).save(Z + '/victoria-pfeiler.webp', quality=84, method=6)
        # Trommel abgewickelt: ein Viertel von Ecke zu Ecke (gleicher Umriss wie in victoria.js)
        w, h = 800, 352; S, Y = np.meshgrid((np.arange(w) + .5) / w, 4.2 - (np.arange(h) + .5) / h * 4.3); q = np.array(umriss()); l = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; l /= l[-1]; x = np.interp(S, l, q[:, 0]); z = np.interp(S, l, q[:, 1]); o = np.interp(Y, [p[1] for p in PROFIL], [p[0] for p in PROFIL]); r = np.hypot(x, z); x = x * (1 + o / r); z = z * (1 + o / r); u, v = strahl(x, Y, z); f = Image.new('L', im.size, 0); a, _ = holen(im, u, v, [[A9(*p) for p in [(790, 1180), (900, 1180), (900, 1390), (770, 1390)]]]); i0, i1 = 130, 670
        ohne = a.copy(); ze = lambda y: int((4.2 - y) / 4.3 * h); hoch = ze(2.45) - ze(3.42); qv = ohne[ze(2.45):ze(2.08), i0:i1]; ohne[ze(3.42):ze(2.45), i0:i1] = np.concatenate([qv[::-1], qv, qv[::-1]])[-hoch:]; Image.fromarray(np.concatenate([a, ohne], 0).astype(np.uint8)).save(Z + '/victoria-trommel.webp', quality=84, method=6); continue
    s = FIG[n]; im = ImageOps.exif_transpose(Image.open(Q + '/' + s['foto'])).convert('RGB'); x0, x1, y0, y1 = s['feld']; w, h = round((x1 - x0) * M), round((y1 - y0) * M)
    X, Y = np.meshgrid(x0 + (np.arange(w) + .5) / M, y1 - (np.arange(h) + .5) / M); u, v = strahl(X, Y, s['ebene']) if 'ebene' in s else eben(im, *s['eck'], X, Y); a = probe(im, u, v)
    g = Image.new('L', im.size, 0); [ImageDraw.Draw(g).polygon([tuple(p) for p in U], fill=255) for U in (s['umriss'] if isinstance(s['umriss'][0], list) else [s['umriss']])]; m = nd.map_coordinates(np.asarray(g).astype(float), [v, u], order=1) > 127; d = tiefe(a, n)
    if s.get('gold'): m &= (a[..., 0] - a[..., 2] > 22) | (a.mean(2) < 70) & (d > .25); m &= d > .18
    elif s.get('bronze'): m &= (nd.gaussian_filter(a.mean(2), 1) < s['bronze']) & (nd.gaussian_filter(a[..., 1] - a[..., [0, 2]].max(2), 1) < 11)      # ohne Himmel und Laub
    elif n == 'mutter': m &= nd.gaussian_filter(a.mean(2), 1.5) > 52
    elif n == 'wahrheit': m &= ~(a[..., 2] - a[..., 0] > 5)
    if n == 'bug': i = int((A5(1513, 0)[0] - s['eck'][0][0][0]) / (s['eck'][0][1][0] - s['eck'][0][0][0]) * w); b = min(i, w - i); a = np.concatenate([a[:, i - b:i], a[:, i - b:i][:, ::-1]], 1); m = np.concatenate([m[:, i - b:i], m[:, i - b:i][:, ::-1]], 1); d = np.concatenate([d[:, i - b:i], d[:, i - b:i][:, ::-1]], 1); c = (w - 2 * b) // 2; P = ((0, 0), (c, w - 2 * b - c)); a = np.pad(a, P + ((0, 0),), 'edge'); m = np.pad(m, P); d = np.pad(d, P)      # eine Seite liegt im Schatten: die helle gespiegelt
    if n == 'wahrheit': m &= ~(nd.gaussian_filter(a.mean(2), 2) < 78) | nd.binary_erosion(m, iterations=34)      # Schlagschatten am Rand gehört nicht zur Figur
    m = nd.binary_opening(nd.binary_closing(np.pad(m, 4), iterations=3)[4:-4, 4:-4], iterations=1); l, c = nd.label(m); gr = nd.sum(m, l, range(1, c + 1)); m = np.isin(l, 1 + np.flatnonzero(gr > .01 * max(gr))); v = nd.binary_fill_holes(m) & ~m; l, c = nd.label(v); gr = nd.sum(v, l, range(1, c + 1)) if c else []; m = m if s.get('gold') else m | np.isin(l, 1 + np.flatnonzero(np.asarray(gr) < 260)) if s.get('bronze') else nd.binary_fill_holes(m)
    if s.get('unten'): k = round(s['unten'] * M); a, m, d = [np.concatenate([q, q[-2 * k - 4:-4][::-1][:k] if q is a else np.repeat(q[-3:-2], k, 0)]) for q in (a, m, d)]      # im Foto abgeschnittene Füße
    st = 3; mk = m[::st, ::st]; t = rund(np.pad(mk, 1), st / M)[1:-1, 1:-1]; t = np.minimum(t, s['dick'] * np.tanh(t / s['dick'] * 1.15))
    dk = nd.gaussian_filter(d, 1.2)[::st, ::st]; w8 = mk.astype(float); gl = lambda f, sg: nd.gaussian_filter(f * w8, sg) / np.maximum(nd.gaussian_filter(w8, sg), 1e-3); hp = dk - gl(dk, 26 / st * 3); hp = hp / (np.abs(hp[mk]).max() + 1e-6); rand = np.clip(t / .25, 0, 1); zf = t + hp * s['fein'] * .5 * rand; zb = -t * .7 if s.get('gold') else -t * s.get('hinten', .35)
    zf = np.where(mk, zf, 0); zb = np.where(mk, zb, 0); en = lambda z: np.clip((z + 2) / 6 * 65535, 0, 65535).astype(np.uint16); o = np.concatenate([np.dstack([en(z) >> 8, en(z) & 255, mk * 255]) for z in (zf, zb)], 1).astype(np.uint8); Image.fromarray(o).save(f'{Z}/victoria-{n}.png', optimize=True)
    c = np.clip(a * 1.12, 0, 255) if s.get('gold') else patina(a, m) if s.get('bronze') else ton(a, m, MARMOR, .15 if '05' in s['foto'] or '04-' in s['foto'] else .45)
    if n == 'gerechtigkeit': c = MARMOR * np.clip(c / MARMOR, 0, 1.1) ** .6      # Schattenseite aufhellen
    ix = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=2), return_distances=False, return_indices=True); c = c[ix[0], ix[1]]; Image.fromarray(c.astype(np.uint8)).save(f'{Z}/victoria-{n}.webp', quality=82, method=6)
    print(n, mk.shape, 'Punkte', int(mk.sum()), 'z', zf.min().round(2), zf.max().round(2), os.path.getsize(f'{Z}/victoria-{n}.png') // 1024, 'KB', os.path.getsize(f'{Z}/victoria-{n}.webp') // 1024, 'KB')
