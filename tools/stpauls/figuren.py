"""St Paul's: Dachfiguren (Apostel und Evangelisten, Francis Bird) als runde Körper aus freien Fotos. Umriss gegen den Himmel, Rundung aus dem Umriss (Poisson).
Aufruf: python3 figuren.py <ordner mit Fotos> <zielordner>   ->  stpauls-figuren.webp (Farbe) und stpauls-figuren.png (Dicke, Umriss), gleiche Anordnung"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import csr_matrix, diags
from scipy.sparse.linalg import spsolve
Q, Z = sys.argv[1:3]; W1, S1 = '01-westfassade-04', '04-seiten-01'
# Name: Foto, Ausschnitt, Pixel je Meter, (Himmelsschwelle)
FIG = [('paulus', W1, (1716, 832, 1842, 1008), 57), ('links', W1, (1222, 1050, 1342, 1235), 57), ('rechts', W1, (2244, 1060, 2348, 1232), 57), ('sitz1', W1, (3106, 1160, 3204, 1302), 57), ('sitz2', S1, (253, 1888, 360, 2000), 49.5), ('sitz3', S1, (1852, 1876, 1990, 1992), 49.5)]
def rund(m, h):
    nr = -np.ones(m.shape, int); nr[m] = np.arange(m.sum()); n = m.sum(); I, J = [], []
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): q = np.roll(nr, (-dy, -dx), (0, 1)); k = m & (q >= 0); I.append(nr[k]); J.append(q[k])
    I, J = np.concatenate(I), np.concatenate(J); u = np.zeros(m.shape); u[m] = spsolve((diags(np.full(n, 4.)) - csr_matrix((np.ones(len(I)), (I, J)), (n, n))).tocsc(), np.full(n, h * h)); return np.sqrt(np.maximum(u, 0) * 2)
P = 200; A = np.zeros((300, P * len(FIG), 3)); B = np.zeros((300, P * len(FIG), 3), np.uint8)
for i, (n, f, b, M) in enumerate(FIG):
    a = np.asarray(Image.open(f'{Q}/{f}.jpg').convert('RGB').crop(b), float); h, w = a.shape[:2]; l = nd.gaussian_filter(a, (1, 1, 0)); him = (l[..., 2] > l[..., 0] + (4 if f == W1 else 1.5)) & (l.mean(2) > (150 if f == W1 else 110)) & (nd.gaussian_gradient_magnitude(a.mean(2), 1.2) < 14)
    g, c = nd.label(np.pad(him, 1, constant_values=False)[1:-1, 1:-1]); gr = nd.sum(him, g, range(1, c + 1)); him = np.isin(g, 1 + np.flatnonzero(gr > 60)); m = nd.binary_opening(~him, iterations=1); g, c = nd.label(m); m = g == 1 + np.argmax(nd.sum(m, g, range(1, c + 1))); m[:, :1] = m[:, -1:] = m[:1] = False
    t = rund(np.pad(m, ((1, 0), (1, 1))), 1 / M)[1:, 1:-1]; t = np.minimum(t, .62 * np.tanh(t / .62 * 1.15)); hl = nd.gaussian_filter(a.mean(2), 1.5) - nd.gaussian_filter(a.mean(2), 9); t = np.where(m, t + np.clip(hl / 60, -.6, .6) * .13 * np.clip(t / .25, 0, 1), 0)
    ix = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=2), return_distances=False, return_indices=True); k = a[ix[0], ix[1]]; L = k.mean(2, keepdims=True); k = np.interp(L, [0, *np.percentile(L[m], [10, 55, 93]), 255], [20, 84, 168, 222, 248]) * (.45 * k / np.maximum(L, 1) + .55 * np.array([1.03, 1, .93]))
    A[300 - h:, i * P:i * P + w] = k; B[300 - h:, i * P:i * P + w, 0] = np.clip(t * 200, 0, 255); B[300 - h:, i * P:i * P + w, 2] = m * 255; print(n, (w, h), M, 'Anteil', m.mean().round(2), 'dick', t.max().round(2))
Image.fromarray(A.clip(0, 255).astype('uint8')).save(f'{Z}/stpauls-figuren.webp', quality=82, method=6); Image.fromarray(B).save(f'{Z}/stpauls-figuren.png', optimize=True)
