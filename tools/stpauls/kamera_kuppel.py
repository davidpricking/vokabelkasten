"""St Paul's, Kuppel: Kamera des freien Fotos 03-kuppel-01 (Acabashi, CC BY-SA 4.0). Jeder Ring der Kuppel erscheint als flache Ellipse: vorderster Punkt und die beiden Ränder legen die Kamera fest,
die 32 Säulen die Drehung. Achsen: Ursprung Kuppelmitte, y über der Straße im Westen, Kamera auf der z-Achse.   python3 kamera_kuppel.py <ziel.json>"""
import json, sys, numpy as np
from scipy.optimize import least_squares
# Name: Höhe, Halbmesser (Start), vorn v, links (u, v), rechts (u, v)
RING = {'sockel': (40.8, 21.6, 2765, (445, 2818), (2343, 2825)), 'gesims': (52.6, 22.3, 2078, (458, 2206), (2338, 2214)), 'brust': (57, 21.3, 1957, (508, 2067), (2290, 2083)), 'attika': (63.5, 17.9, 1682, (672, 1808), (2133, 1798)), 'wulst1': (65, 17.3, 1628, (700, 1755), (2106, 1757)), 'galerie': (83.5, 4.6, 955, (1210, 1000), (1607, 1006))}
FEST = {'brust': (57.3, 21.3)}
SAEULE = [575, 681, 810, 965, 1154, 1332, 1535, 1759, 1906, 2035, 2150, 2238]; VS = 2500
def proj(c, P):
    f, D, h, nick, roll, px, py = c[:7]; x, y, z = P; Y = y - h; Z = D - z; cb, sb = np.cos(nick), np.sin(nick); q1 = Y * cb - Z * sb; q2 = Z * cb + Y * sb; u, v = f * x / q2, -f * q1 / q2; return px + u * np.cos(roll) - v * np.sin(roll), py + u * np.sin(roll) + v * np.cos(roll)
def rand(c, r, y): a = np.arccos(r / c[1]); return r * np.sin(a), y, r * np.cos(a)
def rest(p):
    c = p[:8]; R = []
    for i, (n, (y0, r0, v, l, r)) in enumerate(RING.items()):
        y, rr = p[8 + 2 * i:10 + 2 * i]; a = rand(c, rr, y); R += [proj(c, (0, y, rr))[1] - v]
        for s, q in ((-1, l), (1, r)): U, V = proj(c, (s * a[0], a[1], a[2])); R += [U - q[0], (V - q[1]) * .5]
        if n in FEST: R += [(y - FEST[n][0]) * 60, (rr - FEST[n][1]) * 60]
    for i, u in enumerate(SAEULE):
        t = np.radians((i - 5.5) * 11.25) + p[7]; x, z = p[-1] * np.sin(t), p[-1] * np.cos(t); R.append((proj(c, (x, 46, z))[0] - u) * .7)
    R += [(c[2] - 42) * .5, (c[5] - 1536) * .03, (c[6] - 1920) * .03, (p[-1] - 20) * 20]
    return np.array(R)
if __name__ == '__main__':
    p0 = [3800, 90, 40, 0, 0, 1400, 2400, 0] + [w for q in RING.values() for w in q[:2]] + [20]; p = least_squares(rest, p0, x_scale=[300, 10, 5, .05, .02, 100, 300, .02] + [1, .5] * len(RING) + [.5], max_nfev=4000).x
    print('Kamera', p[:8].round(3), 'Säulenkreis', p[-1].round(2)); print({n: (p[8 + 2 * i:10 + 2 * i]).round(2).tolist() for i, n in enumerate(RING)}); print(rest(p).round(1))
    json.dump({'kamera': p[:8].tolist(), 'ringe': {n: p[8 + 2 * i:10 + 2 * i].tolist() for i, n in enumerate(RING)}, 'saeulen': p[-1]}, open(sys.argv[1], 'w'))
