# Farbiges Relief aus einem freien Foto (Portale, Königsgalerie): Foto auf Meter entzerren, Tiefe = bekannter Trichter + Feinheiten aus dem Tiefennetz.
# Aufruf: python3 portal.py <name …>, Angaben je Bild in portale.py. Ergebnis: aus/<name>.webp (Farbe) und aus/<name>.png (Rot/Grün = Höhe 16 Bit, Blau = Maske)
import sys, os, json, hashlib, numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as ni
from skimage.feature import SIFT, match_descriptors
from skimage.measure import ransac
from skimage.transform import ProjectiveTransform, warp
from skimage.draw import polygon2mask

auf = lambda p: ImageOps.exif_transpose(Image.open(p))
def lade(p, b=None, H=1400):
    im = auf(p).convert('L'); b = b or (0, 0) + im.size; im = im.crop(b); s = min(H / im.size[1], 2600 / im.size[0], 3); im = im.resize((round(im.size[0] * s), round(im.size[1] * s)), 3); return np.asarray(im) / 255., s, b
def merk(a):
    d = SIFT(n_octaves=6); d.detect_and_extract(a); return d.keypoints[:, ::-1], d.descriptors
def paar(q, z, bz=None, bq=None, thr=8):                      # gleiche Stellen in zwei Fotos -> Abbildung q -> z
    k = 'cache/' + hashlib.md5(repr((q, z, bz, bq, thr, os.path.getsize(q))).encode()).hexdigest() + '.json'
    if os.path.exists(k): return np.array(json.load(open(k)))
    A, sa, ba = lade(q, bq); B, sb, bb = lade(z, bz); ka, da = merk(A); kb, db = merk(B); m = match_descriptors(da, db, max_ratio=.85, cross_check=True)
    p = ka[m[:, 0]] / sa + ba[:2]; r = kb[m[:, 1]] / sb + bb[:2]; M, i = ransac((p, r), ProjectiveTransform, min_samples=4, residual_threshold=thr / sb, max_trials=12000, rng=0)
    print(os.path.basename(q)[:40], '->', os.path.basename(z)[:30], len(m), 'Paare', int(i.sum()), 'passend'); json.dump(M.params.tolist(), open(k, 'w')); return M.params
def spitz(x, w, y0, ys, k=.92, n=24):
    r = w / 2; R = w * k; m = R - r; W = np.arccos(m / R); P = [(x - r, y0), (x + r, y0)]
    P += [(x - m + np.cos(W * i / n) * R, ys + np.sin(W * i / n) * R) for i in range(n + 1)]; P += [(x + m - np.cos(W * i / n) * R, ys + np.sin(W * i / n) * R) for i in range(n - 1, -1, -1)]; return P
def tiefe(im, H=1022):
    import onnxruntime as ort
    w, h = im.size; W = max(14, round(w * H / h / 14) * 14); H = round(H / 14) * 14
    x = np.asarray(im.resize((W, H), 3), np.float32) / 255; x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
    s = ort.InferenceSession('small.onnx', providers=['CPUExecutionProvider']); d = s.run(None, {s.get_inputs()[0].name: x})[0][0]; return (d - d.min()) / (d.max() - d.min())
def glatt(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)

def baue(name, o):
    x0, x1, y0, y1 = o['feld']; pm = o['pm']; W, H = round((x1 - x0) * pm), round((y1 - y0) * pm)
    M = np.linalg.inv(np.array([[pm, 0, -x0 * pm], [0, -pm, y1 * pm], [0, 0, 1.]]))                      # Bild-Pixel -> Meter
    bild = hs0 = None
    if 'scan' in o: import scan; bild, hs0, _ = scan.flaeche(o['scan'], o['feld'], pm)                    # echter 3D-Scan: Farbe und Höhe zusammen
    for quelle in o.get('fotos', []):                                                                            # spätere Fotos überdecken frühere, wo ihre Maske es sagt
        f, G = quelle['foto'], np.eye(3)
        if 'paare' in quelle: G = ProjectiveTransform.from_estimate(np.array([p for p, _ in quelle['paare']], float), np.array([z for _, z in quelle['paare']], float)).params      # Paare von Hand, wenn Tag- und Nachtfoto nicht zueinander finden
        elif 'an' in quelle: G = paar(f, quelle['an'], quelle.get('bz'), quelle.get('bq'), quelle.get('thr', 8))
        a = np.array(o['px'] if 'an' in quelle or 'paare' in quelle or 'px' not in quelle else quelle['px'], float); b = np.array(o['m'] if 'px' not in quelle or 'paare' in quelle else quelle['m'], float); T = ProjectiveTransform.from_estimate(b, a)      # Meter -> Bezugsfoto
        K = np.linalg.inv(G) @ T.params @ M; src = np.asarray(auf(f).convert('RGB')) / 255.; s = np.linalg.norm((K @ [W / 2 + 1, H / 2, 1])[:2] / (K @ [W / 2 + 1, H / 2, 1])[2] - (K @ [W / 2, H / 2, 1])[:2] / (K @ [W / 2, H / 2, 1])[2])
        print(name, os.path.basename(f)[:40], 'Fotopunkte je Bildpunkt %.2f' % s)
        if s > 1.6: src = ni.gaussian_filter(src, (s * .4, s * .4, 0))
        n = warp(src, ProjectiveTransform(K), output_shape=(H, W), order=1, mode='edge')
        if bild is None: bild = n
        else:
            m = sum(polygon2mask((H, W), [((y1 - y) * pm, (x - x0) * pm) for x, y in q]).astype(float) for q in quelle['wo']).clip(0, 1); m = ni.gaussian_filter(m, quelle.get('naht', .04) * pm)[..., None]
            gl = lambda v: ni.gaussian_filter(v, (.5 * pm, .5 * pm, 0)); n = np.clip(n * gl(bild) / (gl(n) + 1e-3), 0, 1) if quelle.get('ton', 1) else n; bild = bild * (1 - m) + n * m
    if o.get('spiegel'):                                                                                 # verdeckte Stelle durch die gespiegelte Gegenseite ersetzen
        for P in o['spiegel']: m = ni.gaussian_filter(polygon2mask((H, W), [((y1 - y) * pm, (x - x0) * pm) for x, y in P]).astype(float), .03 * pm)[..., None]; bild = bild * (1 - m) + bild[:, ::-1] * m
    for a, b, c, d, e, f in o.get('kopie', []):                                                          # Feld x a..b, y c..d (Meter) aus x·e[0]+e[1], y·f[0]+f[1] nehmen
        yy, xx = np.mgrid[0:H, 0:W]; X = xx / pm + x0; Y = y1 - yy / pm; m = (X >= a) & (X <= b) & (Y >= c) & (Y <= d); sx, sy = e; X2 = sx * X + sy; sx, sy = f; Y2 = sx * Y + sy
        n = np.stack([ni.map_coordinates(bild[..., i], [(y1 - Y2) * pm, (X2 - x0) * pm], order=1, mode='nearest') for i in range(3)], -1); w = ni.gaussian_filter(m.astype(float), .02 * pm)[..., None]; bild = bild * (1 - w) + n * w
        if hs0 is not None: hs0 = np.where(m, ni.map_coordinates(hs0, [(y1 - Y2) * pm, (X2 - x0) * pm], order=1, mode='nearest'), hs0)
    Image.fromarray((np.clip(bild, 0, 1) * 255).astype(np.uint8)).save('aus/' + name + '_roh.jpg', quality=92)
    pk = lambda P: polygon2mask((H, W), [((y1 - y) * pm, (x - x0) * pm) for x, y in P])
    A = pk(o['aussen'])
    if hs0 is not None: h = hs0
    else:
        # Tiefe: Trichter zwischen Umriss und Türwand, dazu die feinen Formen aus dem Netz
        kd = 'cache/' + hashlib.md5(bild.astype(np.float16).tobytes()).hexdigest() + '.npy'
        if not os.path.exists(kd): np.save(kd, tiefe(Image.fromarray((np.clip(bild, 0, 1) * 255).astype(np.uint8)), o.get('netz', 1022)))
        d = np.load(kd); d = ni.zoom(d, (H / d.shape[0], W / d.shape[1]), order=1)
        da = ni.distance_transform_edt(A) / pm; grund = np.zeros((H, W)); I = np.zeros((H, W), bool)
        if o.get('innen'):
            for P in o['innen']: I |= pk(P)
            di = ni.distance_transform_edt(~I) / pm; t = np.where(I, 1, da / (da + di + 1e-6)); r = o.get('stufen', 0); g = t if not r else (np.floor(t * r) + glatt((t * r % 1 - .25) / .5)) / r; g = np.clip(g, 0, 1); grund = -o['tief'] * g * A
        for P, z in o.get('flach', []): m = ni.gaussian_filter(pk(P).astype(float), .015 * pm); grund = grund * (1 - m) + z * m
        for P, k, r in o.get('rund', []): m = pk(P); dd = np.minimum(ni.distance_transform_edt(m) / pm / r, 1); grund = grund + k * np.sqrt(np.clip(1 - (1 - dd) ** 2, 0, 1)) * m      # rund vortreten (Säulen, Figuren): Höhe k, Randbreite r
        sg = o.get('sigma', .3) * pm; f = np.minimum(d - ni.gaussian_filter(d, sg), 1); f = f / (np.percentile(np.abs(f), 98) + 1e-6); fein = o.get('amp', .12) * np.clip(f, -1.3, 1.6)
        hell = bild.mean(2); hf = ni.gaussian_filter(hell, .012 * pm) - ni.gaussian_filter(hell, .06 * pm); fein += o.get('korn', .10) * np.clip(hf, -.25, .25)
        for P, k in o.get('ruhig', []): m = ni.gaussian_filter(pk(P).astype(float), .02 * pm); fein *= 1 - m * (1 - k)
        h = grund + fein * ni.gaussian_filter(A.astype(float), .03 * pm)
    # Farbe: grobe Helligkeit ausgleichen (Schatten im Foto kommen im Spiel noch einmal), Stein auf den Ton des Modells ziehen, rote Türen getrennt
    L = bild @ [.3, .59, .11]; rot = glatt(((bild[..., 0] - bild[..., 1]) / np.maximum(L, .03) - .5) / .35)[..., None] if o.get('rot') else np.zeros((H, W, 1)); stein = A & (rot[..., 0] < .1)
    eisen = np.zeros((H, W, 1)); sat = ni.gaussian_filter((bild[..., 0] - bild[..., 1]) / np.maximum(L, .03), .8)
    for P in o.get('tuer', []): m = pk(P); w = ni.gaussian_filter(m.astype(float), .012 * pm)[..., None]; rot = np.maximum(rot, w); eisen = np.maximum(eisen, w * (1 - glatt((sat / np.median(sat[m]) - .4) / .35))[..., None])      # Beschläge sind grauer als die Farbe
    G = ni.gaussian_filter(L, o.get('licht', .9) * pm); ziel = np.median(G[stein]); L2 = L * (ziel / np.maximum(G, .1)) ** np.where(G > ziel, max(.85, o.get('ausgleich', .55)), o.get('ausgleich', .55)); L2 = L2 / np.median(L2[stein])
    C = bild / np.maximum(L, .02)[..., None]; C = (C / np.median(C[stein], 0)) ** o.get('bunt', .4); t = np.array(o.get('ton', [.77, .705, .615])); s = L2[..., None] * C * t
    if o.get('rot'): r = np.array(o['rot']); s = s * (1 - rot) + rot * (1 - eisen) * bild / np.median(bild[A & (rot[..., 0] > .9)], 0) * r + rot * eisen * (L / np.median(L[A & (rot[..., 0] > .9)]) * .1)[..., None] * [1, 1, 1.05]
    M2 = s.max(2); bild = np.clip(s * (np.where(M2 > .76, .76 + .2 * np.tanh((M2 - .76) / .2), M2) / np.maximum(M2, 1e-3))[..., None], 0, 1)
    Image.fromarray((bild * 255).astype(np.uint8)).save('aus/' + name + '.webp', quality=o.get('q', 80), method=6)
    g = o['netzweite']; nx, ny = round((x1 - x0) / g) + 1, round((y1 - y0) / g) + 1; yy, xx = np.meshgrid(np.linspace(0, H - 1, ny), np.linspace(0, W - 1, nx), indexing='ij'); hs = ni.gaussian_filter(h, .3 * g * pm)
    z = ni.map_coordinates(hs, [yy, xx], order=1); mk = ni.map_coordinates(ni.binary_dilation(A, iterations=max(1, int(o.get('rand', .12) * pm))).astype(float), [yy, xx], order=0); lo, hi = o.get('z', (-o['tief'] - .25, .35)); z = np.clip(z, lo, hi); v = np.round((z - lo) / (hi - lo) * 65535).astype(int)
    Image.fromarray(np.stack([v >> 8, v & 255, (mk > .5) * 255], -1).astype(np.uint8)).save('aus/' + name + '.png', optimize=True)
    Image.fromarray(((h - h.min()) / np.ptp(h) * 255).astype(np.uint8)).save('aus/' + name + '_tiefe.jpg'); print(name, W, H, 'Netz', nx, ny, 'z', round(lo, 3), round(hi, 3), [os.path.getsize('aus/' + name + e) // 1024 for e in ('.webp', '.png')], 'KB'); return dict(feld=o['feld'], z=[round(lo, 3), round(hi, 3)])

if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from portale import BILDER
    for n in sys.argv[1:]: print(json.dumps({n: baue(n, BILDER[n])}))
