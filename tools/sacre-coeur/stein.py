# Mauerstein der Sacré-Cœur (Kalkstein von Château-Landon) aus einem freien Foto entzerren: python3 stein.py <Foto Statue Louis IX 20180507, Hadrien Vial, CC BY 2.0> sc-stein.webp
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
from skimage.transform import ProjectiveTransform, warp
im = np.asarray(Image.open(sys.argv[1]).convert("RGB")) / 255.; W, H = 512, 1024
E = np.array([(404, 606), (735, 694), (766, 1441), (424, 1367)], float) * 2.6      # Ecken: neun Steinlagen (4,8 m) hoch, 2,4 m breit
T = ProjectiveTransform.from_estimate(np.array([(0, 0), (W, 0), (W, H), (0, H)], float), E); a = warp(im, T, output_shape=(H, W), order=1)
L = a @ [.3, .59, .11]; a *= (np.median(L) / ni.gaussian_filter(L, 90))[..., None]; m = np.median(a.reshape(-1, 3), 0); a = np.clip((a / m) ** .85 * np.array([.90, .885, .85]), 0, 1)
M = a.max(2); a *= (np.where(M > .92, .92 + .06 * np.tanh((M - .92) / .06), M) / M)[..., None]
# Große Kachel (4,8 m x 4,8 m) ohne sichtbares Muster: ganze Steine aus dem Foto zufällig neu verlegen, stark verwitterte weglassen
R = np.random.default_rng(7); S = [(135, 4, 375, 108), (80, 114, 435, 221), (138, 227, 377, 335), (138, 454, 379, 563), (82, 796, 436, 906), (137, 911, 379, 1022)]; N = 1024; o = np.zeros((N, N, 3)); Y = np.linspace(0, N, 10).round().astype(int); mitte = np.median(a.reshape(-1, 3), 0); alt = None
for k in range(9):
    w = R.permutation([.8, 1, 1.25, 1.1, .85]); X = (np.concatenate([[0], np.cumsum(w) / w.sum()]) * N).round().astype(int); reihe = np.zeros((Y[k + 1] - Y[k], N, 3))
    for i in range(5):
        j = R.choice([j for j in range(len(S)) if j != alt]); alt = j; x0, y0, x1, y1 = S[j]; b = a[y0:y1, x0:x1]; bw, bh = X[i + 1] - X[i], Y[k + 1] - Y[k]; b = b[:, :min(b.shape[1], int(bw * 1.15))] if R.random() < .5 else b[:, -min(b.shape[1], int(bw * 1.15)):]
        if R.random() < .5: b = b[:, ::-1]
        if R.random() < .3: b = b[::-1]
        b = np.asarray(Image.fromarray((np.clip(b, 0, 1) * 255).astype("u1")).resize((bw, bh), 3)) / 255.; mb = np.median(b.reshape(-1, 3), 0); b = b * (mitte / mb) ** .75 * (1 + R.normal(0, .012)); fuge = np.array([.66, .61, .54]); b[:2] = b[:2] * .35 + fuge * .65; b[:, :2] = b[:, :2] * .35 + fuge * .65; reihe[:, X[i]:X[i + 1]] = b
    o[Y[k]:Y[k + 1]] = np.roll(reihe, int(R.integers(N)), 1)
Image.fromarray((np.clip(o, 0, 1) * 255).astype("u1")).save(sys.argv[2], quality=76, method=6)
