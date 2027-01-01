"""St Paul's, südliches Querhaus: Kamera des freien Fotos 04-seiten-01 (Diego Delso, CC BY-SA 4.0). Säulenordnungen ringsum gleich hoch wie im Westen, dazu die Ringe der Kuppel dahinter.
Achsen: X nach Osten, y über der Straße im Westen, Z nach Süden, Ursprung Kuppelmitte.   python3 kamera_sued.py <kamera_west.json> <ziel.json>"""
import json, sys, numpy as np
from scipy.optimize import least_squares
from kamera_west import proj
WAND = 37.6; A = [1.9, 7.3, 9.0, 15.4, 17.2]
U = [[787, 1413], [697, 1505], [353, 1858], [259, 1949]]                                    # Achsen der oberen Pilaster, v = 2450
US = [[789, 1412], [697, 1502], [347, 1862], [251, 1955]]                                     # untere Pilaster, v = 3050 (grob)
RING = [(57.3, 21.21, 1405, None), (83.9, 4.86, 888, None), (54.45, 22.2, 1497, (400, 1807, 1855)), (65.24, 16.85, 1218, (620, 1583, 1395))]
def rest(p):
    c = p[:11]; R = []; a = p[11:15]; m = p[15]
    hy = lambda x, v, z: np.interp(-v, [-proj(c, [x, y, z])[1] for y in (0, 15, 30, 45)], [0, 15, 30, 45])
    for i in range(4):
        for s, u in zip((-1, 1), U[i]): R.append((proj(c, [m + s * a[i], hy(m + s * a[i], 2450, WAND), WAND])[0] - u) / 2)
        for s, u in zip((-1, 1), US[i]): R.append((proj(c, [m + s * a[i], hy(m + s * a[i], 3050, WAND), WAND + .1])[0] - u) / 4)
    for y, v, z in ((H['kap1'], 2868, 37.7), (H['ges1'], 2728, 38.6), (H['fuss2'], 2685, 37.7), (H['kap2'], 2212, 37.7), (H['ges2'] + 1.1, 2105, 38.8)): R += [(proj(c, [-16, y, z])[1] - v) / 3, (proj(c, [16.3, y, z])[1] - v + 5) / 3]
    R.append((proj(c, [0, 111.3, 0])[1] - 325) / 3); R.append((proj(c, [m, 60, 0])[0] - 1106) / 2)
    for y, r, v, b in RING:
        R.append((proj(c, [0, y, r])[1] - v) / 3)
        if b:
            t = np.linspace(.9, 1.6, 40); q = proj(c, np.array([r * np.sin(t), 0 * t + y, r * np.cos(t)])); i = q[0].argmax(); R += [(q[0][i] - b[1]) / 3, (q[1][i] - b[2]) / 4]
            q = proj(c, np.array([-r * np.sin(t), 0 * t + y, r * np.cos(t)])); R.append((q[0].min() - b[0]) / 3)
    R += [(c[2] - 2.2) * 2, (p[14] - 17.45) * 15, m * .5, c[4] * 5, (c[7] - 1108) * .01, c[10] * 20, c[6] * 40, (c[9] - 1) * 10]
    return np.array(R)
if __name__ == '__main__':
    H = json.load(open(sys.argv[1]))['hoehen']; p = least_squares(rest, [3300, 0, 2.2, 107, 0, 0, 0, 1108, 3470, 1, 0, 7.3, 9, 15.4, 17.1, 0], x_scale=[300, 1, 1, 10, .05, .1, .02, 50, 300, .05, .02, 1, 1, 1, 1, 1], max_nfev=4000).x
    print('Kamera', p[:11].round(3), 'Pilaster', p[11:].round(2)); print(rest(p).round(1)); json.dump({'kamera': p[:11].tolist(), 'pilaster': p[11:15].tolist(), 'mitte': p[15]}, open(sys.argv[2], 'w'))
