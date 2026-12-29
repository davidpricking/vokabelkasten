"""Kleine Bausteine für gebaute Wahrzeichen: sammelt Dreiecke mit Farben je Punkt (Meter, z nach oben).
Benutzt von sagrada_bau.py; netz_packen.py macht daraus die Datei für die App."""
import math
import numpy as np
import mapbox_earcut as earcut

def H(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
def zufall(*a):
    s = sum((i + 1) * 12.9898 * float(v) for i, v in enumerate(a)); return (math.sin(s) * 43758.5453) % 1

class Netz:
    def __init__(self): self.V, self.F, self.C, self.n, self.fern, self.M = [], [], [], 0, False, []      # fern = True: diese Teile ersetzt in der Nähe ein feines Netz
    def dazu(self, V, F, c):
        V = np.asarray(V, float).reshape(-1, 3); F = np.asarray(F, int).reshape(-1, 3); c = np.asarray(c, float)
        self.V.append(V); self.F.append(F + self.n); self.C.append(np.broadcast_to(c, (len(V), 3)).copy()); self.M.append(np.full(len(F), self.fern)); self.n += len(V)
    def fertig(self): return np.concatenate(self.V), np.concatenate(self.F), np.concatenate(self.C), np.concatenate(self.M)
    def netz(self, andere, f=lambda V: V):
        V, F, C = andere; self.dazu(f(V), F, C)

    # Viereck a b c d, von außen gesehen gegen den Uhrzeigersinn
    def viereck(self, a, b, c, d, farbe): self.dazu([a, b, c, d], [[0, 1, 2], [0, 2, 3]], farbe)
    def dreieck(self, a, b, c, farbe): self.dazu([a, b, c], [[0, 1, 2]], farbe)

    # Drehkörper: profil = [(Radius, Höhe)], n Seiten; farbe fest oder Funktion(Ring); rx/ry strecken den Grundriss
    def dreh(self, x, y, profil, n, farbe, phase=0, glatt=True, rx=1, ry=1, deckel=True):
        w = [phase + 2 * math.pi * k / n for k in range(n)]; f = farbe if callable(farbe) else (lambda i: farbe)
        P = [[(x + r * math.cos(a) * rx, y + r * math.sin(a) * ry, z) for a in w] for r, z in profil]
        if glatt:
            V = [p for R in P for p in R]; C = [f(i) for i in range(len(P)) for _ in w]
            F = [t for i in range(len(P) - 1) for k in range(n) for t in ([i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n], [i * n + k, (i + 1) * n + (k + 1) % n, (i + 1) * n + k])]
            self.dazu(V, F, C)
        else:
            for i in range(len(P) - 1):
                for k in range(n): self.viereck(P[i][k], P[i][(k + 1) % n], P[i + 1][(k + 1) % n], P[i + 1][k], f(i))
        if deckel and profil[-1][0] > .05:
            self.dazu(P[-1] + [(x, y, profil[-1][1])], [[k, (k + 1) % n, n] for k in range(n)], f(len(P) - 1))

    # Stab von p nach q (Radius r0 nach r1), n Ecken; zwischen = Radien an Zwischenstellen für knochenförmige Säulen
    def stab(self, p, q, r0, r1, n, farbe, zwischen=(), glatt=True):
        p, q = np.asarray(p, float), np.asarray(q, float); d = q - p; L = np.linalg.norm(d); d /= L
        u = np.cross(d, [0, 0, 1.]) if abs(d[2]) < .99 else np.array([1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u)
        S = [(0, r0), *zwischen, (1, r1)]; R = [[p + d * L * t + (u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * r for k in range(n)] for t, r in S]
        F = [t for i in range(len(S) - 1) for k in range(n) for t in ([i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n], [i * n + k, (i + 1) * n + (k + 1) % n, (i + 1) * n + k])]
        V = [w for ring in R for w in ring]
        if glatt: self.dazu(V, F, farbe)
        else:
            for t in F: self.dazu([V[i] for i in t], [[0, 1, 2]], farbe)
        if r1 > .05: self.dazu(R[-1] + [q], [[k, (k + 1) % n, n] for k in range(n)], farbe)

    # Kasten um die Mitte unten (x, y, z), Größe (a, b, c), um die Hochachse gedreht; oben um `keil` schmaler
    def kasten(self, x, y, z, a, b, c, farbe, w=0, keil=1):
        ca, sa = math.cos(w), math.sin(w); E = lambda i, j, zz, s: (x + i * a / 2 * s * ca - j * b / 2 * s * sa, y + i * a / 2 * s * sa + j * b / 2 * s * ca, zz)
        U = [E(i, j, z, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; O = [E(i, j, z + c, keil) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for k in range(4): self.viereck(U[k], U[(k + 1) % 4], O[(k + 1) % 4], O[k], farbe)
        self.viereck(*O, farbe)

    def kugel(self, x, y, z, r, farbe, n=8, m=5, hoch=1): self.dreh(x, y, [(r * math.sin(math.pi * (.02 + .96 * i / m)), z - r * hoch * math.cos(math.pi * i / m)) for i in range(m + 1)], n, farbe, deckel=False)

    # Wand von a nach b (Außenseite rechts der Laufrichtung). umriss und löcher in (u, z): u Meter entlang der Wand.
    # Jedes Loch bekommt eine Leibung der Tiefe t und dahinter Glas; glas = Farbe oder Funktion(u, z)
    def wand(self, a, b, umriss, loecher, farbe, glas=None, t=.45, leibung=None):
        a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); d = (b - a) / L; nn = np.array([d[1], -d[0], 0.])
        P3 = lambda u, z, tief=0: np.array([a[0] + d[0] * u, a[1] + d[1] * u, z]) - nn * tief
        ringe = [np.asarray(umriss, float)] + [np.asarray(l, float) for l in loecher]; alle = np.concatenate(ringe); enden = np.cumsum([len(r) for r in ringe]).astype(np.uint32)
        self._flaeche([P3(u, z) for u, z in alle], earcut.triangulate_float64(alle, enden).reshape(-1, 3), nn, farbe)
        for l in ringe[1:]:
            fl = sum(l[i][0] * l[(i + 1) % len(l)][1] - l[(i + 1) % len(l)][0] * l[i][1] for i in range(len(l))); q = l if fl > 0 else l[::-1]
            for i in range(len(q)): (u0, z0), (u1, z1) = q[i], q[(i + 1) % len(q)]; self.viereck(P3(u0, z0), P3(u1, z1), P3(u1, z1, t), P3(u0, z0, t), (leibung if leibung is not None else farbe))
            if glas is not None:
                m = q.mean(0); g = glas(*m) if callable(glas) else glas
                self._flaeche([P3(u, z, t) for u, z in q], earcut.triangulate_float64(q, np.array([len(q)], np.uint32)).reshape(-1, 3), nn, g)
    def _flaeche(self, V, F, nn, farbe):
        V = np.asarray(V); F = np.asarray(F, int)
        if not len(F): return
        k = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) @ nn < 0; F[k] = F[k][:, ::-1]; self.dazu(V, F, farbe)

# ---------- Fensterformen in Wandkoordinaten ----------
def rechteck(u0, u1, z0, z1): return [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]
def giebel(u0, u1, z0, z1, z2): return [(u0, z0), (u1, z0), (u1, z1), ((u0 + u1) / 2, z2), (u0, z1)]
def lanzette(u, z0, b, h, n=4):
    s = z0 + h - b * .95; k = [(u + b / 2 * math.cos(math.pi / 2 * i / n * .96), s + b * .95 * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]
    return [(u - b / 2, z0), (u + b / 2, z0)] + k[:-1] + [(u, z0 + h)] + [(2 * u - x, z) for x, z in k[:-1][::-1]]
def oval(u, z, a, b, n=8, w=0): return [(u + a * math.cos(t) * math.cos(w) - b * math.sin(t) * math.sin(w), z + a * math.cos(t) * math.sin(w) + b * math.sin(t) * math.cos(w)) for t in (2 * math.pi * k / n for k in range(n))]
def rosette(u, z, R, n=10):
    return [oval(u, z, .30 * R, .30 * R, 10)] + [oval(u + .69 * R * math.cos(w), z + .69 * R * math.sin(w), .27 * R, .15 * R * 10 / n, 7, w) for w in (math.pi / 2 + 2 * math.pi * k / n for k in range(n))]
