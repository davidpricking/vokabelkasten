# python3 tools/buckingham/quader.py <01-ganz-09.jpg> <ziel.webp>   Marmorquader des Victoria Memorial als nahtlose Kachel (2,4 × 1,8 m, 4 Lagen): echte Steine aus dem Foto, auf einen Ton gebracht, echte Fugenbreite
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); K = 1.275; O = int(3840 * .6)
F = [(412, 838, 600, 950), (615, 838, 848, 955), (860, 840, 1098, 955), (1112, 838, 1325, 945), (762, 640, 965, 800), (985, 640, 1180, 800), (580, 640, 750, 790), (790, 295, 975, 372), (990, 295, 1155, 378), (620, 300, 778, 380)]
Z = np.array([214, 208, 195.]); B, H = 384, 144; T = np.zeros((4 * H, 2 * B, 3)); rng = np.random.default_rng(4)
for k in range(8):
    x0, y0, x1, y1 = F[k]; a = im[int(O + y0 * K):int(O + y1 * K), int(x0 * K):int(x1 * K)]; a = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((B, H), 3)).astype(float)
    g = a.mean(2, keepdims=True); tief = nd.gaussian_filter(g, (40, 90, 0)); a = Z * (1 + (a - a.mean((0, 1))) / a.mean((0, 1)) * .6) / (1 + .6 * (tief / g.mean() - 1)) * rng.uniform(.95, 1.04)
    d = np.minimum(np.minimum(*np.meshgrid(np.minimum(np.arange(B), np.arange(B)[::-1]), np.minimum(np.arange(H), np.arange(H)[::-1]))), 9); a *= (1 - .3 * np.exp(-d / 1.1) + .0)[..., None]
    r = k // 2; T[r * H:(r + 1) * H] += 0; x = (k % 2) * B + (r % 2) * B // 2
    for i in range(B): T[r * H:(r + 1) * H, (x + i) % (2 * B)] = a[:, i]
Image.fromarray(T.clip(0, 255).astype(np.uint8)).save(sys.argv[2], quality=80, method=6)
