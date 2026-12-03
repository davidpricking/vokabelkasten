import sys, numpy as np
from PIL import Image
from scipy import ndimage
name, x0, y0, x1, y1, outw = sys.argv[1], *map(int, sys.argv[2:7]); f = float(sys.argv[7]) if len(sys.argv) > 7 else 1316 / 960
d = np.load(name + '.npy').astype(np.float64)
X0, Y0, X1, Y1 = [round(v * f) for v in (x0, y0, x1, y1)]
r = d[Y0:Y1, X0:X1]; ys, xs = np.mgrid[0:r.shape[0], 0:r.shape[1]]
m = np.ones_like(r, bool)
for it in range(5):
    A = np.c_[xs[m], ys[m], np.ones(m.sum())]; c, *_ = np.linalg.lstsq(A, r[m], rcond=None)
    pl = c[0] * xs + c[1] * ys + c[2]; m = r < pl + (0 if it < 4 else .0)
rel = r - pl; rel -= np.percentile(rel, 8); rel = np.clip(rel, 0, None); rel /= np.percentile(rel, 99.7); rel = np.clip(rel, 0, 1)
oh = round(outw * rel.shape[0] / rel.shape[1])
a = np.asarray(Image.fromarray((rel * 65535).astype(np.uint16)).resize((outw, oh), Image.BILINEAR)).astype(np.uint32)
rgb = np.zeros((oh, outw, 3), np.uint8); rgb[..., 0] = a >> 8; rgb[..., 1] = a & 255
Image.fromarray(rgb).save('hm_' + name + '.png', optimize=True); Image.fromarray((rel * 255).astype(np.uint8)).save('prev_' + name + '.png'); print(name, outw, oh, round(rel.shape[1] / rel.shape[0], 3))
