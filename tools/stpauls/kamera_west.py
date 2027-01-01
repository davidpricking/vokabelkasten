"""St Paul's, Westfront: Kamera des freien Fotos 01-westfassade-04 (Mike Peel, CC BY-SA 4.0) aus Säulenorten (OpenStreetMap) und Laserhöhen.
Achsen: x rechts (Süden), y über der Straße im Westen (16,3 m über dem Meer), z zum Betrachter (Westen), Ursprung Kuppelmitte.   python3 kamera_west.py <ziel.json>"""
import json, sys, numpy as np
from scipy.optimize import least_squares
XM = -.55; U = [2.15, 3.9, 8.25, 10.05, 14.4, 16.2]; CP = (1920, 2916)
B = []
for s, L in ((-1, (1640, 1540, None, 1214, 989, 892)), (1, (1895, 1996, 2214, 2319, 2544, 2650))):
    for d, u in zip(U, L):
        if u: B.append((u, 2500, (s, d), None, 85.58))
for s, L in ((-1, (1628, 1525, 1313, 1211)), (1, (1896, 1996, 2215, 2313))):       # obere Säulen, Mitte bei v = 1800
    for d, u in zip(U, L): B.append((u, 1800, (s, d), None, 85.58))
Y = ['stufe', 'kap1', 'ges1', 'fuss2', 'kap2', 'ges2', 'giebel', 'ges3', 'turmg', 'sgurt', 'pinie']
Y0 = [3, 14.5, 17.5, 19, 30, 32.5, 39, 33.5, 44, 53, 67]
B += [(None, 2857, XM, 'stufe', 86.5), (None, 2176, XM, 'kap1', 86.3), (None, 2014, XM, 'ges1', 87.3), (None, 1966, XM, 'fuss2', 86.3), (None, 1444, XM, 'kap2', 86.2), (None, 1334, XM, 'ges2', 87.2), (1776, 1020, XM, 'giebel', 87.2), (None, 765, 0, 111.3, 0)]
B += [(962, 52, -20.6, 'pinie', 77.36), (2732, 10, 19.45, 'pinie', 77.36), (482, 1042, None, 'turmg', 85.1), (3137, 998, None, 'turmg', 85.1)]
B += [(328, 2280, -27.4, None, 84.35), (3253, 2270, 26.25, None, 84.35), (385, 1600, -27.1, None, 84.35), (3222, 1600, 25.95, None, 84.35)]
# Turmachsen: Bogenfenster, Fenster, Uhr und Pinienzapfen stehen genau übereinander
B += [(721, 2549, -20.6, None, 84.35), (741, 1814, -20.6, None, 84.35), (774, 1141, -20.6, None, 84.1), (2857, 2534, 19.45, None, 84.35), (2845, 1788, 19.45, None, 84.35), (2830, 1107, 19.45, None, 84.1)]
def proj(c, P):
    f, X, Yy, Z, a, b, r, px, py, st, sch = c; ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(r), np.sin(r)
    R = np.array([[cc, sc, 0], [-sc, cc, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cb, sb], [0, -sb, cb]]) @ np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]); P = np.asarray(P, float); q = R @ (P - (np.array([X, Yy, Z])[:, None] if P.ndim > 1 else [X, Yy, Z]))
    return px - f * (q[0] + sch * q[1]) / q[2], py + f * st * q[1] / q[2]      # Foto ist entzerrt (fast keine Neigung), der Horizont liegt darum tief im Bild
N = 11
def welt(p): return p[:N], dict(zip(Y, p[N:N + len(Y)]))
de = lambda p, x: p[22] + x[0] * p[23 + U.index(x[1])] if isinstance(x, tuple) else x
def rest(p):
    c, L = welt(p); R = []
    for u, v, x, y, z in B:
        x = de(p, x)
        h = L[y] if isinstance(y, str) else y
        if h is None:      # Höhe egal: auf der Bildzeile v suchen
            a, b = -5., 75.
            for _ in range(30):
                m = (a + b) / 2
                if proj(c, [x, m, z])[1] > v: a = m
                else: b = m
            h = m
        U_, V_ = proj(c, [x if x is not None else 0, h, z])
        if u is not None and x is not None: R.append((U_ - u) / 3)
        if y is not None: R.append((V_ - v) / 3)
    R += list((p[23:29] - U) * [1, 1, 1, 1, 1, 6]) + [(p[22] - XM) * 3]
    R += [(L['giebel'] - 35.6) * 5, c[5] * 4, (L['pinie'] - 65.3) * .5, (L['stufe'] - 3.5) * .5, (c[2] - 1.9) * 5]
    return np.array(R)
if __name__ == '__main__':
    p = least_squares(rest, [2634, 0, 1.9, 134, 0, .0, 0, *CP, 1, 0] + Y0 + [XM] + U, loss='soft_l1', max_nfev=5000, x_scale=[300, 3, 1, 20, .1, .1, .03, 200, 300, .05, .03] + [3] * len(Y0) + [.3] * 7).x; c, L = welt(p); print('Säulen', p[22:].round(2)); print('Kamera', p[:N].round(3)); print({k: round(float(v), 2) for k, v in L.items()}); print('Fehler px', (rest(p)[:len(rest(p)) - 12] * 3).round(1))
    json.dump({'kamera': p[:N].tolist(), 'saeulen': p[22:].tolist(), 'hoehen': {k: float(v) for k, v in L.items()}}, open(sys.argv[1], 'w'))
