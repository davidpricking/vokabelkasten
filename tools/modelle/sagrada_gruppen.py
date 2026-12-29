#!/usr/bin/env python3
"""Figurengruppen der Geburts- und der Passionsfassade als Relief aus freien Fotos (Wikimedia Commons, Urheber in FOTOS und in stadt.json):
Tiefe mit Depth Anything V2 Small (siehe tools/foto-relief), Farbe an den Stein angeglichen, Ränder laufen in die Fassade.
  python3 tools/modelle/sagrada_gruppen.py <foto-ordner> <small.onnx> <teile-ordner> <ziel ohne Endung> [passion]
Danach sagrada_bau.py. Die Fotos selbst kommen nicht ins Repo."""
import sys, os, struct, unicodedata
import numpy as np
from PIL import Image, ImageOps
from scipy.ndimage import gaussian_filter as weich, label, zoom
FO, ONNX, TEILE, ZIEL = sys.argv[1:5]; PASSION = sys.argv[5:] == ["passion"]; PX = 118 if PASSION else 180; N = 2048; STEIN = np.array([208, 176, 132.])
# Name, Datei (Commons), Urheber und Lizenz, Ausschnitt (Anteile), Mitte y, unten z, Breite m, hinten, Tiefe m
FOTOS = [
 ('Flucht nach Ägypten', 'nativity-links/Sagrada_Familia,_Nativity_facade_(21)_(30489537433).jpg', (.20, .06, .985, .985), -13.4 - 3.42, 4.95, 3.5, .8, 1.45),
 ('Kindermord', 'nativity-links/Evil_Roman_(5835278526).jpg', (0, .07, 1, .995), -13.4 + 3.4, 4.95, 2.85, .8, 1.4),
 ('Josef mit Jesus', 'nativity-links/Eixample_-_Sagrada_Família_-_20150828143354.jpg', (.29, .1, .71, 1), -13.4, 6.75, 2.6, -.3, 1.2),
 ('Vermählung', 'nativity-links/Templo_Expiatorio_de_la_Sagrada_Familia,_Barcelona,_2.jpg', (.29, .2, .73, .97), -13.4, 15.1, 3.9, .3, 1.5),
 ('Heimsuchung', 'nativity-rechts/Sagrada_Familia,_Nativity_facade_(4)_(31134078362).jpg', (.06, .1, .985, .985), 13.4 - 3.4, 4.95, 3.5, .8, 1.4),
 ('Jesus in der Werkstatt', 'nativity-rechts/Sagrada_Familia,_Nativity_facade_(7)_(31133738972).jpg', (.15, .06, .99, .985), 13.4 + 3.42, 4.95, 3.55, .8, 1.4),
 ('Darstellung im Tempel', 'nativity-rechts/Presentation_of_Jesus_Sagrada_Família_-_panoramio_-_roadmap_(9).jpg', (.2, .2, .93, .72), 13.4, 15.0, 3.9, .3, 1.5),
 ('Jesus im Tempel', 'nativity-rechts/Sagrada_Familia,_Nativity_facade_(8)_(30910335860).jpg', (.425, .4, .578, .86), 13.4, 6.75, 1.95, -.3, 1.2)]
FOTOS = [next(f for f in FOTOS if f[0].startswith(a)) for a in ('Verm', 'Kinder', 'Josef', 'Darst', 'Jesus im', 'Flucht', 'Jesus in', 'Heim')]      # hohe zuerst, damit alles in ein Bild passt
FOTOS = [(*f, 37.4, 1, None, None) for f in FOTOS]
# Passionsfassade (Seite -1): y von vorn gesehen nach links; die Wand hinter den Figuren fällt weg (Schwelle in der Tiefe), dafür steht in sagrada_bau.py eine Steinplatte. Zuletzt Ebene x, Seite, Schwelle, flacher Ausschnitt
PF = 'passion-figuren/'
if PASSION: FOTOS = [
 ('Kreuzigung', PF + 'Barcelona_2015_10_12_0257_(23160434376).jpg', (.12, .035, .76, .985), .3, 11.95, 5.3, 0, .9, 37.4, -1, .38, None),
 ('Geißelung', PF + 'Basílica_de_la_Sagrada_Familia_(19).jpg', (.3, .05, .74, .74), 0, 1.5, 1.75, 0, .8, 40.6, -1, .5, None),
 ('Ecce homo', PF + 'Detalle_da_Sagrada_Familia_Gaudi_Barcelona_B13.jpg', (.09, .165, .89, .985), -14.2, .95, 3.0, 0, 1.0, 39.65, -1, None, None),
 ('Judaskuss', PF + 'Sagrada_Familia_July_2022_10.jpg', (.31, .07, .845, .985), 7.25, .95, 3.47, 0, 1.0, 39.65, -1, .3, (.064, .43, .33, .69)),
 ('Veronika', PF + 'Barcelona_-_Sagrada_Familia_-_Detalle_2017-12-27.jpg', (.06, .06, .985, .985), 0, 7.1, 8.6, 0, 1.3, 39.2, -1, .33, None),
 ('Longinus', PF + 'Eixample_-_Sagrada_Família_-_20150828104159.jpg', (.3, .37, .71, .915), 7.1, 7.35, 4.2, 0, 1.0, 39.65, -1, None, None),
 ('Soldaten', PF + 'Eixample_-_Sagrada_Família_-_20150828104159.jpg', (.38, .035, .7, .33), 7.1, 12.2, 3.6, 0, .9, 39.65, -1, None, None),
 ('Grablegung', PF + '2019_03_16_AIDA_Barcelona_(142).jpg', (.25, .13, .93, .83), -7.1, 12.2, 4.5, 0, 1.0, 39.65, -1, None, None),
 ('Verleugnung', PF + 'Exterior_of_the_Sagrada_Família_14.jpg', (.1, .22, .88, .99), -7.1, .95, 4.0, 0, 1.0, 39.65, -1, None, None),
 ('Abendmahl', PF + 'Eixample_-_Sagrada_Família_-_20150828104053.jpg', (.13, .1, .94, .97), 14.2, .95, 4.6, 0, 1.0, 39.65, -1, None, None),
 ('Krönung', 'nativity-oben/Sagrada_Familia,_Nativity_facade_(28)_(31182005391).jpg', (.18, .2, .82, .8), 0, 27.7, 3.9, 0, 1.5, 38.2, 1, .28, None)]
def datei(pf):
    ordner, name = pf.split('/'); alle = sorted(os.listdir(f'{FO}/{ordner}')); norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s).lower() if c.isascii() and c.isalnum())
    t = [a for a in alle if norm(name.rsplit('.', 1)[0])[-28:] in norm(a) or norm(name) in norm(a)]; assert len(t) == 1, (pf, t); return f'{FO}/{ordner}/{t[0]}'
import onnxruntime as ort
ort_s = ort.InferenceSession(ONNX, providers=['CPUExecutionProvider'])
def tiefe(im, H=686):
    w, h = im.size; f = (H * H / (w * h)) ** .5; W, H2 = round(w * f / 14) * 14, round(h * f / 14) * 14; x = np.asarray(im.resize((W, H2), Image.BICUBIC), np.float32) / 255; x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32); return ort_s.run(None, {ort_s.get_inputs()[0].name: x})[0][0]
farbe = np.zeros((N, N, 3), np.float32) + STEIN; form = np.zeros((N, N, 3), np.float32) + [255, 128, 128]; V, T, F, NN, G = [], [], [], [], {}; n = 0; x0 = y0 = 4; reihe = 0
st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
for name, pf, (l, o, r, u), ym, zu, br, hinten, dick, X0, seite, grenze, platte in FOTOS:
    im = ImageOps.exif_transpose(Image.open(datei(pf))).convert('RGB'); w, h = im.size; im = im.crop((int(l * w), int(o * h), int(r * w), int(u * h))); W = int(br * PX); H = int(W * im.size[1] / im.size[0]); d = tiefe(im); d = zoom(d, (H / d.shape[0], W / d.shape[1]), order=1)[:H, :W]; H, W = d.shape
    yy, xx = np.mgrid[0:H, 0:W] / [[[H]], [[W]]]; A = np.c_[xx.ravel(), yy.ravel(), np.ones(H * W)]; m = np.ones(H * W, bool)      # Rückwand als Ebene suchen und abziehen (Blick von unten)
    for _ in range(6): k = np.linalg.lstsq(A[m][::7], d.ravel()[m][::7], rcond=None)[0]; re = d.ravel() - A @ k; m = re < np.percentile(re, 55)
    d = re.reshape(H, W); d = np.clip((d - np.percentile(d, 3)) / (np.percentile(d, 99.3) - np.percentile(d, 3)), -.08, 1.08); wand = PASSION and grenze is None
    if wand: d = np.clip((d - np.percentile(d, 12)) / (1.05 - np.percentile(d, 12)), -.02, 1.1)
    c = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32); L = c.mean(2); gross = weich(L, W / 5); L2 = L / np.maximum(gross, 12) * 150 * (.55 + .45 * gross / gross.mean()); tief = np.clip(d, 0, 1); L2 = np.clip(L2, 18, 245); ton = c / np.maximum(L, 8)[..., None]; ton = 1 + (ton / ton.reshape(-1, 3).mean(0) - 1) * (.5 if seite > 0 else .3); fa = (STEIN if seite > 0 else np.array([196, 179, 147.])) * (L2 / 158)[..., None] ** .8 * ton
    fein = L2 - weich(L2, 5); hh = hinten + dick * weich(d, 1.2) + .0009 * np.clip(fein, -40, 40); fa *= np.minimum(1, 236 / fa.max(2))[..., None]; rand = np.minimum(np.minimum(xx, 1 - xx) * br, np.minimum(yy, 1 - yy) * br * H / W); hh -= .75 * (1 - st(0, .16, rand)) ** 1.5 if not wand else hh * (1 - st(.02, .5, rand + .25 * d)) + .06 * (1 - st(0, .05, rand)); da = np.ones((H, W))
    if grenze is not None:
        da = st(grenze - .07, grenze + .05, weich(d, 1.5)) * (yy > 1.6 * (abs(xx - .5) - .1) if name == 'Krönung' else 1); art, nr = label(da > .3); gr = np.bincount(art.ravel()); da = da * np.isin(art, [k for k in range(1, nr + 1) if gr[k] > .006 * H * W]); da = weich(da, .8); hh = da * hh - (1 - da) * .45
        if platte: l2, o2, r2, u2 = platte; q = (xx > l2) & (xx < r2) & (yy > o2) & (yy < u2); da = np.where(q, 1, da); hh = np.where(q, .07 + .0012 * np.clip(fein, -30, 30), hh)
    if wand: q = st(.0, .45, rand + .3 * np.clip(d, 0, 1))[..., None]; fa = fa * q + np.array([200, 184, 153]) * (.9 + .002 * np.clip(fein, -40, 40))[..., None] * (1 - q)
    if grenze is not None or PASSION:
        if os.environ.get('SCHAU'): Image.fromarray(np.concatenate([fa, np.repeat(da[..., None] * 200 * (.3 + .7 * np.clip(d, 0, 1))[..., None], 3, 2)], 1).clip(0, 255).astype('u1')).save(f"{os.environ['SCHAU']}/{name}.jpg")
    if x0 + W + 4 > N: x0 = 4; y0 += reihe + 8; reihe = 0
    assert y0 + H < N, 'Bild voll'; fa, hz, da = fa[::-1], hh[::-1], da[::-1]; farbe[y0:y0 + H, x0:x0 + W] = fa; gz, gy = np.gradient(weich(hz, .8), 1 / PX); nn = np.stack([np.ones_like(gz), -gz, gy], 2); nn /= np.linalg.norm(nn, axis=2, keepdims=True); nn = nn * [seite, 1, seite]; form[y0:y0 + H, x0:x0 + W] = 127.5 + 127.5 * nn
    for s, ziel in ((9, 0), (26, 1)):
        J, I = np.meshgrid(np.r_[0:H - 1:s, H - 1], np.r_[0:W - 1:s, W - 1], indexing='ij'); nj, ni = J.shape; hg = weich(hz, s / 4)[J, I]; P = np.stack([seite * (X0 + hg), ym + seite * ((I + .5) / PX - br / 2), zu + (J + .5) / PX], 2).reshape(-1, 3); a = (np.arange(nj - 1)[:, None] * ni + np.arange(ni - 1)).ravel(); q = np.stack([a, a + 1, a + ni + 1, a + ni], 1); hq = P[q][:, :, 0]; dg = (abs(hq[:, 0] - hq[:, 2]) > abs(hq[:, 1] - hq[:, 3]))[:, None]; fc = np.concatenate([np.where(dg, q[:, [0, 1, 3]], q[:, [0, 1, 2]]), np.where(dg, q[:, [1, 2, 3]], q[:, [0, 2, 3]])]); fc = fc[da[J, I].ravel()[fc].max(1) > .02]
        if ziel: k = len(G) // 3; G.update({f'V{k}': P, f'F{k}': fc, f'C{k}': weich(fa, (6, 6, 0))[J, I].reshape(-1, 3)})
        else: V.append(P); T.append(np.stack([(x0 + I.ravel() + .5) / N, 1 - (y0 + J.ravel() + .5) / N], 1)); NN.append(nn[J, I].reshape(-1, 3)); F.append(fc + n); n += len(P)
    print(name, W, H, 'm hoch', round(H / PX, 2)); x0 += W + 8; reihe = max(reihe, H)
np.savez_compressed(TEILE + ('/passion.npz' if PASSION else '/gruppen.npz'), **G); V, T, F, NN = map(np.concatenate, (V, T, F, NN)); P = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); lo, hi = P.min(0), P.max(0)
with open(ZIEL + '.vkm', 'wb') as f: f.write(b'VKM3' + struct.pack('<II', len(P), F.size) + struct.pack('<6f', *lo, *hi)); f.write(((P - lo) / (hi - lo) * 65535).round().astype('<u2').tobytes()); f.write((T * 65535).round().astype('<u2').tobytes()); f.write(b'\0' * ((-(36 + len(P) * 10)) % 4)); f.write(F.astype('<u4').tobytes()); f.write(np.clip(NN * 127, -127, 127).round().astype('i1').tobytes())
Image.fromarray(farbe.clip(0, 238).astype('u1')).save(ZIEL + '.webp', quality=84, method=4); Image.fromarray(form.clip(0, 255).astype('u1')).save(ZIEL + '-n.webp', quality=86, method=4); print('GRUPPEN', len(P), len(F), 'bis Zeile', y0 + reihe)
