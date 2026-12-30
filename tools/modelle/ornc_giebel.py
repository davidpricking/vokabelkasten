#!/usr/bin/env python3
"""Zwei Giebelreliefs für das Old Royal Naval College (London): Nelson-Giebel als Relief aus einem freien Foto (Tiefe mit Depth Anything V2 Small, siehe
tools/foto-relief), Giebel vom King Charles Building aus einem freien 3D-Scan (Sketchfab 0be56e7d8fc542f6a4fad534b5ca6380, PhilHudson, CC BY 4.0).
  python3 tools/modelle/ornc_giebel.py <Nelson_Pediment_close-up.jpg> <small.onnx> <scan.glb> welt/london/modelle/ornc-1.vkm
Ergebnis VKM2: Nelson bei y 0…3 (17 m breit), King Charles bei y 100… (10 m breit); welt/london/bauten.js trennt beide. Foto und Scan kommen nicht ins Repo."""
import sys, struct
import numpy as np, trimesh, onnxruntime as ort, fast_simplification
from PIL import Image
from scipy.ndimage import gaussian_filter as weich, map_coordinates as holen
FOTO, ONNX, SCAN, ZIEL = sys.argv[1:5]; STEIN = np.array([238, 230, 212.])
im = Image.open(FOTO).convert('RGB').crop((0, 240, 1600, 620)); a = np.asarray(im, np.float32); S = ort.InferenceSession(ONNX, providers=['CPUExecutionProvider'])
def tiefe(b): W, H = round(b.size[0] * 770 / b.size[1] / 14) * 14, 770; x = (np.asarray(b.resize((W, H), Image.BICUBIC), np.float32) / 255 - [.485, .456, .406]) / [.229, .224, .225]; d = S.run(None, {S.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype('f4')})[0].squeeze(); return np.asarray(Image.fromarray(d).resize(b.size, Image.BICUBIC))
# in überlappenden Stücken, damit die Figuren fein bleiben; jedes Stück ohne seine schräge Grundfläche
D = np.zeros(a.shape[:2]); G = np.zeros(a.shape[:2])
for x0 in range(0, 1601 - 400, 200):
    d = tiefe(im.crop((x0, 0, x0 + 400, 380))); yy, xx = np.mgrid[0:380, 0:400]; oben = yy + 240 > 588 - 300 * (1 - abs(xx + x0 - 808) / 800) + 12; m = oben & (yy < 335); A = np.c_[xx.ravel(), yy.ravel(), np.ones(d.size)]; w = m.ravel().copy()
    for _ in range(6): k = np.linalg.lstsq(A[w][::5], d.ravel()[w][::5], rcond=None)[0]; r = d.ravel() - A @ k; w = m.ravel() & (r < np.percentile(r[m.ravel()], 45))
    r = r.reshape(d.shape); q = r[m]; r = np.clip((r - np.percentile(q, 8)) / (np.percentile(q, 98.5) - np.percentile(q, 8)), -.05, 1.15); g = np.minimum(xx + 20, 420 - xx); D[:, x0:x0 + 400] += r * g; G[:, x0:x0 + 400] += g
D /= np.maximum(G, 1e-6); L = a.mean(2); fein = L - weich(L, 7)
NX, NY = 760, 150; X, Y = np.meshgrid(np.linspace(-1, 1, NX), np.linspace(0, 1, NY)); hy = 1 - np.abs(X); px = 808 + X * 800; py = 588 - Y * hy * 296 - 240 - 2       # Dreieck: Reihen laufen oben zusammen
z = .85 * weich(holen(weich(D, 3), [py, px], order=1, mode='nearest'), .6) + .0005 * np.clip(holen(weich(fein, 1.2), [py, px], order=1, mode='nearest'), -45, 45); z = np.clip(z, -.04, 1)
c = np.stack([holen(a[..., k], [py, px], order=1, mode='nearest') for k in range(3)], -1); l = c.mean(2, keepdims=True); gr = weich(l[..., 0], 25)[..., None]; c = STEIN * np.clip(1.02 * (l / np.maximum(gr, 30)) ** 1.25, .22, 1.12) * (.96 + .04 * c / np.maximum(l, 20))
V = np.stack([X * 8.5, Y * hy * 3.15, z], -1).reshape(-1, 3); C = c.reshape(-1, 3); i = np.arange(NX * NY).reshape(NY, NX); F = np.concatenate([np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 3)])
def klein(V, F, C, n):
    from scipy.spatial import cKDTree
    v, f = fast_simplification.simplify(V.astype('f4'), F.astype('i4'), target_count=n); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; return v.astype(float), f, C[cKDTree(V).query(v)[1]]
teile = [klein(V, F, C, 34000)]
m = trimesh.load(SCAN, file_type='glb').to_geometry(); t = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), np.float32); uv = m.visual.uv; h, w = t.shape[:2]; c = t[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
l = c.mean(1, keepdims=True); c = STEIN * np.clip(.72 + .28 * l / np.median(l), .5, 1.1); m2 = trimesh.Trimesh(m.vertices, m.faces, process=False); V = m2.vertices.copy(); w = .0711; V = np.c_[V[:, 0], V[:, 1] * np.cos(w) + V[:, 2] * np.sin(w), V[:, 2] * np.cos(w) - V[:, 1] * np.sin(w)]; V -= [(V[:, 0].min() + V[:, 0].max()) / 2, V[:, 1].min(), V[:, 2].min()]; print('Scan', V.max(0), V.min(0))
u, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); inv = inv.ravel(); cc = np.zeros((len(u), 3)); np.add.at(cc, inv, c); cc /= np.bincount(inv)[:, None]; v, f, c = klein(u, inv[m2.faces], cc, 24000); v[:, 1] += 100; teile.append((v, f, c))
o = 0; VV, FF, CC = [], [], []
for v, f, c in teile: VV.append(v); FF.append(f + o); CC.append(c); o += len(v)
V, F, C = map(np.concatenate, (VV, FF, CC)); a, b = V.min(0), V.max(0); assert o < 65536 or True
with open(ZIEL, 'wb') as o2: o2.write(b'VKM2' + struct.pack('<II', len(V), F.size) + struct.pack('<6f', *a, *b)); o2.write(np.round((V - a) / (b - a) * 65535).astype('<u2').tobytes()); o2.write(b'\0' * ((-(36 + len(V) * 6)) % 4)); o2.write(F.astype('<u4').tobytes()); o2.write(np.clip(C, 0, 255).astype('u1').tobytes()); o2.write(struct.pack('<I', F.size))
print('FERTIG', len(V), len(F), a.round(2), b.round(2))
