#!/usr/bin/env python3
"""Figurengruppen der Seitenportale als Relief aus freien Fotos (Wikimedia Commons, Urheber in FOTOS und in stadt.json):
Tiefe mit Depth Anything V2 Small (siehe tools/foto-relief), Farbe an den Stein angeglichen, Ränder laufen in die Fassade.
  python3 tools/modelle/sagrada_gruppen.py <foto-ordner> <small.onnx> <teile-ordner> <ziel ohne Endung>
Danach sagrada_bau.py. Die Fotos selbst kommen nicht ins Repo."""
import sys, os, struct, unicodedata
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as weich, zoom
FO, ONNX, TEILE, ZIEL = sys.argv[1:5]; PX = 180; X0 = 37.4; N = 2048; STEIN = np.array([208, 176, 132.])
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
def datei(pf):
    ordner, name = pf.split('/'); alle = sorted(os.listdir(f'{FO}/{ordner}')); norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s).lower() if c.isascii() and c.isalnum())
    t = [a for a in alle if norm(name.rsplit('.', 1)[0])[-28:] in norm(a) or norm(name) in norm(a)]; assert len(t) == 1, (pf, t); return f'{FO}/{ordner}/{t[0]}'
import onnxruntime as ort
ort_s = ort.InferenceSession(ONNX, providers=['CPUExecutionProvider'])
def tiefe(im, H=686):
    w, h = im.size; f = (H * H / (w * h)) ** .5; W, H2 = round(w * f / 14) * 14, round(h * f / 14) * 14; x = np.asarray(im.resize((W, H2), Image.BICUBIC), np.float32) / 255; x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32); return ort_s.run(None, {ort_s.get_inputs()[0].name: x})[0][0]
farbe = np.zeros((N, N, 3), np.float32) + STEIN; form = np.zeros((N, N, 3), np.float32) + [255, 128, 128]; V, T, F, NN, G = [], [], [], [], {}; n = 0; x0 = y0 = 4; reihe = 0
st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
for name, pf, (l, o, r, u), ym, zu, br, hinten, dick in FOTOS:
    im = Image.open(datei(pf)).convert('RGB'); w, h = im.size; im = im.crop((int(l * w), int(o * h), int(r * w), int(u * h))); W = int(br * PX); H = int(W * im.size[1] / im.size[0]); d = tiefe(im); d = zoom(d, (H / d.shape[0], W / d.shape[1]), order=1)[:H, :W]; H, W = d.shape
    yy, xx = np.mgrid[0:H, 0:W] / [[[H]], [[W]]]; A = np.c_[xx.ravel(), yy.ravel(), np.ones(H * W)]; m = np.ones(H * W, bool)      # Rückwand als Ebene suchen und abziehen (Blick von unten)
    for _ in range(6): k = np.linalg.lstsq(A[m][::7], d.ravel()[m][::7], rcond=None)[0]; re = d.ravel() - A @ k; m = re < np.percentile(re, 55)
    d = re.reshape(H, W); d = np.clip((d - np.percentile(d, 3)) / (np.percentile(d, 99.3) - np.percentile(d, 3)), -.08, 1.08)
    c = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32); L = c.mean(2); gross = weich(L, W / 5); L2 = L / np.maximum(gross, 12) * 150 * (.55 + .45 * gross / gross.mean()); tief = np.clip(d, 0, 1); L2 = np.clip(L2, 18, 245); ton = c / np.maximum(L, 8)[..., None]; ton = 1 + (ton / ton.reshape(-1, 3).mean(0) - 1) * .5; fa = STEIN * (L2 / 158)[..., None] ** .8 * ton
    fein = L2 - weich(L2, 5); hh = hinten + dick * weich(d, 1.2) + .0009 * np.clip(fein, -40, 40); rand = np.minimum(np.minimum(xx, 1 - xx) * br, np.minimum(yy, 1 - yy) * br * H / W); hh -= .75 * (1 - st(0, .16, rand)) ** 1.5
    if x0 + W + 4 > N: x0 = 4; y0 += reihe + 8; reihe = 0
    assert y0 + H < N, 'Bild voll'; fa, hz = fa[::-1], hh[::-1]; farbe[y0:y0 + H, x0:x0 + W] = fa; gz, gy = np.gradient(weich(hz, .8), 1 / PX); nn = np.stack([np.ones_like(gz), -gz, gy], 2); nn /= np.linalg.norm(nn, axis=2, keepdims=True); form[y0:y0 + H, x0:x0 + W] = 127.5 + 127.5 * nn
    for s, ziel in ((9, 0), (26, 1)):
        J, I = np.meshgrid(np.r_[0:H - 1:s, H - 1], np.r_[0:W - 1:s, W - 1], indexing='ij'); nj, ni = J.shape; hg = weich(hz, s / 4)[J, I]; P = np.stack([X0 + hg, ym - br / 2 + (I + .5) / PX, zu + (J + .5) / PX], 2).reshape(-1, 3); a = (np.arange(nj - 1)[:, None] * ni + np.arange(ni - 1)).ravel(); q = np.stack([a, a + 1, a + ni + 1, a + ni], 1); hq = P[q][:, :, 0]; dg = (abs(hq[:, 0] - hq[:, 2]) > abs(hq[:, 1] - hq[:, 3]))[:, None]; fc = np.concatenate([np.where(dg, q[:, [0, 1, 3]], q[:, [0, 1, 2]]), np.where(dg, q[:, [1, 2, 3]], q[:, [0, 2, 3]])])
        if ziel: k = len(G) // 3; G.update({f'V{k}': P, f'F{k}': fc, f'C{k}': weich(fa, (6, 6, 0))[J, I].reshape(-1, 3)})
        else: V.append(P); T.append(np.stack([(x0 + I.ravel() + .5) / N, 1 - (y0 + J.ravel() + .5) / N], 1)); NN.append(nn[J, I].reshape(-1, 3)); F.append(fc + n); n += len(P)
    print(name, W, H, 'm hoch', round(H / PX, 2)); x0 += W + 8; reihe = max(reihe, H)
np.savez_compressed(TEILE + '/gruppen.npz', **G); V, T, F, NN = map(np.concatenate, (V, T, F, NN)); P = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); lo, hi = P.min(0), P.max(0)
with open(ZIEL + '.vkm', 'wb') as f: f.write(b'VKM3' + struct.pack('<II', len(P), F.size) + struct.pack('<6f', *lo, *hi)); f.write(((P - lo) / (hi - lo) * 65535).round().astype('<u2').tobytes()); f.write((T * 65535).round().astype('<u2').tobytes()); f.write(b'\0' * ((-(36 + len(P) * 10)) % 4)); f.write(F.astype('<u4').tobytes()); f.write(np.clip(NN * 127, -127, 127).round().astype('i1').tobytes())
Image.fromarray(farbe.clip(0, 238).astype('u1')).save(ZIEL + '.webp', quality=84, method=4); Image.fromarray(form.clip(0, 255).astype('u1')).save(ZIEL + '-n.webp', quality=86, method=4); print('GRUPPEN', len(P), len(F), 'bis Zeile', y0 + reihe)
