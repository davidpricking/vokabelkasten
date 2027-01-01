# Gealterter Mauerstein für Saint-Étienne-du-Mont: ganze Steine aus der entzerrten Fassade (Foto Chabe01, CC BY-SA 4.0) neu verlegt, jeder mit eigenem Ton zwischen Grau und Ocker wie am Turm.
# Aufruf: python3 altstein.py <helle Kachel aus fluegel.py> <et-stein.webp>   (Kachel 3,4 m breit, 3,8 m hoch)
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
a = np.asarray(Image.open(sys.argv[1]).convert("RGB")) / 255.; R = np.random.default_rng(11); N = 1024
S = [[round(v / 1.953) for v in s] for s in [(4, 42, 258, 196), (278, 42, 496, 196), (104, 212, 382, 298), (4, 314, 234, 410), (304, 324, 496, 410), (106, 427, 496, 520), (4, 537, 234, 653), (254, 537, 446, 653), (4, 803, 320, 898), (340, 803, 496, 898), (80, 918, 496, 996)]]
Y = (np.cumsum([0, 1.15, .9, 1, 1.1, .85, 1.05, 1, .95, 1]) / 9 * N).round().astype(int); o = np.zeros((N, N, 3)); alt = -1
TON = np.array([(.90, .855, .75), (.88, .84, .745), (.92, .87, .755), (.86, .81, .705), (.90, .83, .70), (.82, .775, .68)]); P = [.3, .22, .2, .13, .08, .07]
for k in range(9):
    w = R.uniform(.7, 1.35, R.integers(4, 6)); X = (np.concatenate([[0], np.cumsum(w) / w.sum()]) * N).round().astype(int); bh = Y[k + 1] - Y[k]; reihe = np.zeros((bh, N, 3))
    for i in range(len(w)):
        j = R.choice([j for j in range(len(S)) if j != alt]); alt = j; x0, y0, x1, y1 = S[j]; b = a[y0:y1, x0:x1]; b = b[:, ::-1] if R.random() < .5 else b; b = b[::-1] if R.random() < .3 else b; bw = X[i + 1] - X[i]
        b = np.asarray(Image.fromarray((b * 255).astype("u1")).resize((bw, bh), 3)) / 255.; b = b / np.median(b.reshape(-1, 3), 0); m = b.mean(2, keepdims=True); b = m + (b - m) * .25; b = 1 - np.clip(1 - b, -.1, .6) * 1.7      # Flecken und Narben des Fotos kräftiger
        korn = ni.gaussian_filter(R.normal(0, 1, (bh, bw)), .8) * .035 + ni.gaussian_filter(R.normal(0, 1, (bh, bw)), (2, 7)) * .12; b = np.clip(b + korn[..., None], .35, 1.08) * TON[R.choice(6, p=P)] * R.normal(1, .025)
        yy, xx = np.mgrid[0:bh, 0:bw]; rand = np.minimum(np.minimum(xx, bw - 1 - xx), np.minimum(yy, bh - 1 - yy)) + ni.gaussian_filter(R.normal(0, 1, (bh, bw)), 5) * 13
        f = np.clip(1 - (rand - .4) / 2.2, 0, 1)[..., None]; b = b * (1 - f) + np.array([.69, .635, .54]) * f; reihe[:, X[i]:X[i + 1]] = b      # ausgebrochene, dunkle Fugen
    o[Y[k]:Y[k + 1]] = np.roll(reihe, int(R.integers(N)), 1)
Image.fromarray((np.clip(o * [1.03, .985, .985], 0, 1) * 255).astype("u1")).save(sys.argv[2], quality=74, method=6)
