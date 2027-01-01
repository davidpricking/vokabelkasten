"""Macht aus den freien Fotos die Stoffbilder für welt/london/stpauls.js: entzerrt (Kameras aus kamera_*.py), Denkmal, Laternen, Baum und Menschen durch die gleiche Stelle der anderen Seite ersetzt, ein Steinton.
Aufruf: python3 stoffe.py <ordner mit kw/ks/kk.json> <ordner mit Fotos> <zielordner> [west sued kuppel turm]"""
import json, sys, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, median_filter, binary_opening, binary_dilation, label, sum as nsum, distance_transform_edt
import kamera_west, kamera_kuppel, kamera_sued, fassade_sued
from fassade_west import ortho, tiefe as tw
K, Q, Z = sys.argv[1:4]; was = sys.argv[4:] or ['west', 'sued', 'kuppel', 'turm', 'quader']
J = lambda n: json.load(open(f'{K}/{n}.json')); foto = lambda n: np.asarray(Image.open(f'{Q}/{n}.jpg').convert('RGB'), np.float32)
ZIEL = np.array([[96, 90, 80], [188, 181, 166], [230, 225, 213]], float)          # Schatten, mittlerer und heller Portlandstein
def ton(a, m=None, z=ZIEL, nur=None):
    s = (a if m is None else a[m]).reshape(-1, 3); s = s[(s[:, 2] < s[:, 0] + 8) & (s.sum(1) > 130)]; k = np.percentile(s, [12, 55, 92], axis=0); o = np.empty_like(a)
    for i in range(3): o[..., i] = np.interp(a[..., i], [0, *k[:, i], 255], [0, *z[:, i], 250])
    return o
def aus(a, n, M=40, von=60, q=80):
    im = Image.fromarray(a.clip(0, 255).astype('uint8')); im = im.resize((round(im.width * M / von), round(im.height * M / von)), Image.LANCZOS) if M != von else im; im.save(f'{Z}/stpauls-{n}.webp', quality=q, method=6); print(n, im.size)
def misch(a, zx0, zx1, zy0, zy1, src, w=10):
    """src (gleiche Größe) weich in den Ausschnitt setzen"""
    h, b = zy1 - zy0, zx1 - zx0; r = np.minimum(1, (np.arange(b) + 1) / w); t = np.minimum(1, (np.arange(h) + 1) / w); t = t if zy1 >= a.shape[0] else t * t[::-1]; m = ((r * r[::-1])[None] * t[:, None])[..., None]
    a[zy0:zy1, zx0:zx1] = a[zy0:zy1, zx0:zx1] * (1 - m) + src * m
def himmel(a, hell=150, d=3):      # Himmel am Rand durch den nächsten Stein ersetzen, damit keine Kante weiß wird
    l = gaussian_filter(a, (1, 1, 0)); m = (l[..., 2] > l[..., 0] + d) & (l.mean(2) > hell); m = binary_opening(m, iterations=2); g, c = label(m); gr = nsum(m, g, range(1, c + 1)); m = binary_dilation(np.isin(g, 1 + np.flatnonzero(gr > 1500)), iterations=3); ix = distance_transform_edt(m, return_distances=False, return_indices=True); return a[ix[0], ix[1]]
if 'west' in was:
    c = J('kw')['kamera']; f = foto('01-westfassade-04'); M = 60; X0, X1, Y0, Y1 = -28.8, 27.6, 2.4, 38.4; a = ortho(f, c, X0, X1, Y0, Y1, M, tw); H = a.shape[0]
    px = lambda x: int(round((x - X0) * M)); py = lambda y: int(round((Y1 - y) * M)); T = (-20.6, 19.45)
    # Nischen unten: Laternen verdecken die Mitte; saubere Hälfte ist links der Achse im linken Turm
    l = a[py(12.6):, px(T[0] - 3.1):px(T[0] + .12)]; d = l.shape[1]; voll = np.concatenate([l, l[:, ::-1]], 1)[:, :px(T[0] + 3.1) - px(T[0] - 3.1)]
    for t in T: misch(a, px(t - 3.1), px(t - 3.1) + voll.shape[1], py(12.6), H, voll)
    # Rückwand der Vorhallen: Strahl zur Kamera geht an den Säulen vorbei oder nicht
    s = J('kw')['saeulen']; m0 = s[0]; XC = np.array([m0 + q * v for v in s[1:] for q in (-1, 1)]); HX, HY0, HY1 = 15, 2.6, 29; b = ortho(f, c, m0 - HX, m0 + HX, HY0, HY1, M, lambda X, Y: np.full_like(X, 77.3)); X = m0 - HX + (np.arange(b.shape[1]) + .5) / M
    frei = lambda z, r: np.min(np.abs(X + (c[1] - X) * (z - 77.3) / (c[3] - 77.3) - XC[:, None]), 0) > r; ok = frei(85.58, .88); gut = np.tile(ok, (b.shape[0], 1)); yy = HY1 - (np.arange(b.shape[0]) + .5) / M
    gut[(yy < 11.8)[:, None] & (X < -4.3)[None]] = False; gut[(yy < 6.8)[:, None] & ((X > 2.5) & (X < 4.8))[None]] = False
    sp = b[:, ::-1]; gs = gut[:, ::-1]; n = np.where(gut[..., None], b, np.where(gs[..., None], sp, 0)); g2 = gut | gs; print('Rückwand frei', g2.mean().round(2))
    for i in range(n.shape[0]):
        j = np.flatnonzero(g2[i]); k = np.arange(n.shape[1]); r = np.searchsorted(j, k).clip(1, len(j) - 1); L, R = j[r - 1], j[r]; q = np.where(k - L < R - k, 2 * L - k, 2 * R - k).clip(0, n.shape[1] - 1); q = np.where(g2[i][q], q, np.where(k - L < R - k, L, R)); n[i] = np.where(g2[i][:, None], n[i], n[i][q])
    d = foto('04-seiten-01'); S = J('ks'); pil = ortho(d, S['kamera'], S['mitte'] - 18.9, S['mitte'] - 16.7, 3.6, 15.4, M, lambda X, Y: np.full_like(X, 37.9), kamera_sued.proj); pil = ton(pil) * .8; n = ton(n, z=ZIEL * .9); py2 = lambda y: int(round((HY1 - y) * M))
    for q in (-1, 1): x = int((HX + q * 9.45 - 1.1) * M); misch(n, x, x + pil.shape[1], py2(15.4), py2(15.4) + pil.shape[0], pil if q < 0 else pil[:, ::-1], 4); x = sorted((int((HX + q * 10.75) * M), int((HX + q * 14.99) * M))); n[py2(6.9):, x[0]:x[1]] = [26, 23, 20]
    aus(ton(himmel(a)), 'west'); aus(n, 'halle', 30)
if 'sued' in was:
    D = J('ks'); f = foto('04-seiten-01'); M = 60; m = D['mitte']; a = ortho(f, D['kamera'], m - 19.5, m + 19.5, 3.6, 37.6, M, lambda X, Y: fassade_sued.tiefe(X - m, Y), kamera_sued.proj); W = a.shape[1]; h = a.shape[0]; mi = W // 2; y = int((37.6 - 16.6) * M); x = mi + int(.9 * M); g = np.clip((np.arange(W) - x) / 12, 0, 1)[None, :, None]; a[y:] = a[y:] * (1 - g) + a[y:, ::-1] * g; aus(ton(a), 'sued')
if 'kuppel' in was:
    D = J('kk'); c = D['kamera']; f = foto('03-kuppel-01'); M = 42; ACH = np.pi / 4; ph = c[7]; B = 704
    def rund(prof, w0, w1, b, hell=1, MM=M):
        """Mantel einer Drehfläche abwickeln: prof = [(r, y), …] von unten nach oben, Winkel w0…w1 (0 = mittlere Achse)"""
        p = np.array(prof, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; h = int(round(s[-1] * MM)); q = s[-1] - (np.arange(h) + .5) / MM; r, y = np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1]); w = ph + w0 + (np.arange(b) + .5) / b * (w1 - w0)
        W, R = np.meshgrid(w, r); Y = np.repeat(y[:, None], b, 1); u, v = kamera_kuppel.proj(c, (R * np.sin(W), Y, R * np.cos(W))); return np.stack([map_coordinates(f[..., i], [v - .5, u - .5], order=1, mode='nearest') for i in range(3)], -1)
    DOM = [(16.85, 65), (16.3, 66), (15.9, 67), (15.7, 68), (15.55, 69), (15.3, 70), (15.05, 71), (14.75, 72), (14.4, 73), (13.95, 74), (13.45, 75), (12.9, 76), (12.25, 77), (11.5, 78), (10.65, 79), (9.6, 80), (8.45, 81)]
    stein = np.array([[70, 68, 64], [150, 145, 134], [212, 206, 193]], float); blei = np.array([[62, 68, 74], [128, 138, 146], [205, 212, 217]], float); h = ACH / 2
    def t2(a, z):
        a = median_filter(a, (3, 3, 1)); l = a @ [.3, .59, .11]; k = np.percentile(l, [8, 50, 95]); zl = z @ [.3, .59, .11]; n = np.interp(l, [0, *k, 255], [18, *zl, 246]); t = np.stack([np.interp(n, [0, *zl, 255], [z[0][i] * .2, *z[:, i], 250]) for i in range(3)], -1); f = gaussian_filter(a - l[..., None], (2, 2, 0)); return t + (f - np.median(f.reshape(-1, 3), axis=0)) * .55
    T = {'dom': t2(rund(DOM, -h, h, B), blei), 'attika': t2(rund([(16.85, 57.4), (16.85, 62.7), (17.5, 63.5), (17.45, 64.1), (17, 65)], -h, h, B), stein), 'kranz': t2(rund([(21.2, 52.45), (21.3, 53.6), (22.2, 54.45), (21.1, 55), (21.15, 57.3)], -h, h, B), stein), 'fuss': t2(rund([(21.6, 38.6), (21.6, 40.2), (22.07, 40.6), (21.9, 41)], .02, h * 1.9, B), stein)}
    nis = rund([(20.6, 41), (20.6, 52.45)], -h - np.pi / 32, -h + np.pi / 32, 176); off = rund([(16.7, 41), (16.7, 52.45)], -np.pi / 32, np.pi / 32, 150); sa = np.arcsin(.62 / 21.4); col = rund([(21.4, 41), (21.4, 52.45)], np.pi / 32 - sa, np.pi / 32 + sa, 56)
    mitte = np.concatenate([t2(nis, stein), t2(off, stein * .72), t2(col, stein * 1.06)], 1); la = f[20:1000, 1215:1605]; mh = binary_dilation((la[..., 2] - la[..., 0] > 60) & (la[..., 2] > 130), iterations=1); ix = distance_transform_edt(mh, return_distances=False, return_indices=True); la = la[ix[0], ix[1]]
    q = T['kranz']; z0 = int(2.33 * M); q[z0:z0 + int(1.28 * M)] = q[z0 - 8:z0 - 3].mean(0)[None] * .97 + np.random.default_rng(1).normal(0, 4, (int(1.28 * M), 1, 1))
    hh = [T[k].shape[0] for k in ('dom', 'attika', 'kranz', 'fuss')]; print({k: v.shape for k, v in T.items()}, mitte.shape); H = sum(hh); im = np.full((H, B + 392, 3), 128.); y = 0
    for k in ('dom', 'attika', 'kranz', 'fuss'): im[y:y + T[k].shape[0], :B] = T[k]; print(k, y, T[k].shape[0]); y += T[k].shape[0]
    L = np.array([[62, 60, 56], [140, 136, 126], [214, 208, 196]], float); im[:980, B + 2:] = np.where((la[..., :1] > la[..., 2:] * 1.35), la * 1.15, t2(la, L)); im[H - mitte.shape[0]:, B + 2:B + 2 + mitte.shape[1]] = mitte; print('gesamt', im.shape); aus(im, 'kuppel', 1, 1, 84)
if 'turm' in was:
    f = foto('01-westfassade-04'); a = f[0:1330, 2420:3290]; print(a.shape); m = (a[..., 2] < a[..., 0] + 4); v = himmel(a, 204, -7); aus(ton(v, v[..., 2] < v[..., 0] + 4), 'turm', 1, 1, 82)
if 'quader' in was:      # verwitterte Quader der Hofmauer (Foto 04-seiten-01), gespiegelt wiederholbar; grobe Helligkeitsunterschiede heraus
    a = foto('04-seiten-01')[3482:3582, 560:1184]; l = a.mean(2, keepdims=True); g = gaussian_filter(l, (30, 60, 0), mode='reflect'); a = a * (l.mean() / g); a = np.asarray(Image.fromarray(a.clip(0, 255).astype('uint8')).resize((1024, 256), Image.LANCZOS), np.float32); l = a.mean(2, keepdims=True); d = gaussian_filter(a - l, (4, 4, 0)); n = np.interp(l, [0, *np.percentile(l, [5, 50, 96]), 255], [98, 132, 171, 198, 212]); aus(n * np.array([1.025, 1, .945]) + (d - d.mean((0, 1))) * .35, 'quader', 1, 1, 82)
