#!/usr/bin/env python3
"""Liest aus LiDAR (Oberfläche DSM und Boden DTM, 1 m) die Dachform jedes Hauses eines Londoner Stadtteils:
Satteldach, Walmdach oder Grabendach (London: Rinne in der Mitte) mit Lage und Höhe des Firsts; sonst flach.
Wo das Raster zu grob ist (schmale Reihenhäuser mit Kaminen), kommt ein übliches Satteldach mit First längs der Straße auf die gemessene Höhe.
Quelle: Environment Agency LiDAR Composite DSM/DTM 1 m, Open Government Licence v3.0.
  python3 tools/dachformen.py <dtm-ordner> <dsm-ordner> <teil.json> <daecher-teil.json>
Ergebnis je Haus: 0 = nicht gemessen, [0, Höhe] großes Haus mit unklarem Dach, [1, Höhe] flach,
  sonst [Form, Winkel, t0, l0, R, First, Traufe, Neigung]: Form 2 Sattel, 3 Walm, 4 Graben; Winkel des Firsts in Grad; t0/l0/R (Querlage, Längslage, halbe Firstlänge) und
  First/Traufe über Boden in dm, bezogen auf den Eckpunkt-Mittelwert; Neigung in Prozent.
Braucht numpy, Pillow und pyproj (nur beim Bauen)."""
import sys, os, re, json, math
import numpy as np
from PIL import Image
from pyproj import Transformer

def kacheln(d):
    r = {}
    for f in os.listdir(d):
        m = re.match(r"d[ts]m_(\d+)_(\d+)\.tif$", f.lower())
        if m: r[(int(m[1]), int(m[2]))] = os.path.join(d, f)
    return r
KT, KS = kacheln(sys.argv[1]), kacheln(sys.argv[2])
D = json.load(open(sys.argv[3])); LAT0, LON0 = D["origin"]
KX = math.cos(math.radians(LAT0)) * 111320; KZ = 110540
tr = Transformer.from_crs(4326, 27700, always_xy=True)
e0, n0 = tr.transform(LON0, LAT0); R0 = D["radius"] + 400
X0 = int((e0 - R0) // 500 * 500); Y0 = int((n0 - R0) // 500 * 500); NX = int((e0 + R0 - X0) // 500 + 1); NY = int((n0 + R0 - Y0) // 500 + 1); Y1 = Y0 + NY * 500
def mosaik(K):
    a = np.full((NY * 500, NX * 500), np.nan, np.float32)
    for i in range(NX):
        for j in range(NY):
            f = K.get((X0 + i * 500, Y0 + j * 500))
            if not f: continue
            t = np.array(Image.open(f), np.float32); t[(t < -100) | (t > 1000)] = np.nan
            r = (NY - 1 - j) * 500; a[r:r + 500, i * 500:i * 500 + 500] = t
    return a
T, S = mosaik(KT), mosaik(KS); H, W = S.shape
def hol(A, x, z):   # bilinear
    e, n = tr.transform(LON0 + x / KX, LAT0 - z / KZ); c = np.clip(e - X0 - .5, 0, W - 1.01); r = np.clip(Y1 - n - .5, 0, H - 1.01)
    c0 = c.astype(int); r0 = r.astype(int); fc = c - c0; fr = r - r0
    return (A[r0, c0] * (1 - fc) + A[r0, c0 + 1] * fc) * (1 - fr) + (A[r0 + 1, c0] * (1 - fc) + A[r0 + 1, c0 + 1] * fc) * fr
def innen(px, pz, P):
    c = np.zeros(px.shape, bool); j = len(P) - 1
    for i in range(len(P)):
        (xi, zi), (xj, zj) = P[i], P[j]; c ^= ((zi > pz) != (zj > pz)) & (px < (xj - xi) * (pz - zi) / ((zj - zi) or 1e-9) + xi); j = i
    return c
def rand(px, pz, P):   # Abstand zum Umriss
    d = np.full(px.shape, 1e9)
    for i in range(len(P)):
        (ax, az), (bx, bz) = P[i - 1], P[i]; ux, uz = bx - ax, bz - az; l = ux * ux + uz * uz or 1e-9
        t = np.clip(((px - ax) * ux + (pz - az) * uz) / l, 0, 1); d = np.minimum(d, np.hypot(px - ax - t * ux, pz - az - t * uz))
    return d
def gerade(q, v):   # v = a - s*q, Schornsteine und Anbauten fallen als Ausreißer weg; Wertung: mittlere gekappte Abweichung
    ok = np.ones(len(v), bool); a = s = 0
    for tol in (2.5, 1.2, .8):
        if ok.sum() < 8: return None
        qm, vm = q[ok].mean(), v[ok].mean(); var = ((q[ok] - qm) ** 2).mean()
        if var < .05: return None
        s = -((q[ok] - qm) * (v[ok] - vm)).mean() / var; a = vm + s * qm; ok = np.abs(v - a + s * q) < tol
    return a, s, np.minimum(np.abs(v - a + s * q), 1.5).mean()
def form(P):
    P = np.array(P); cx, cz = P.mean(0); x0, z0 = P.min(0); x1, z1 = P.max(0); st = .5 if (x1 - x0) * (z1 - z0) < 4000 else 1
    gx, gz = np.meshgrid(np.arange(x0 + st / 2, x1, st), np.arange(z0 + st / 2, z1, st)); m = innen(gx, gz, P); gx, gz = gx[m], gz[m]
    if len(gx) < 20: return 0, None
    d = rand(gx, gz, P); m = d > .7
    if m.sum() < 20: return 0, None
    gx, gz = gx[m], gz[m]; v = hol(S, gx, gz) - np.nanmedian(hol(T, P[:, 0], P[:, 1])); m = ~np.isnan(v)
    if m.sum() < 20: return 0, None
    gx, gz, v = gx[m] - cx, gz[m] - cz, v[m]; hoch = np.median(v)
    if hoch < 2: return 0, None
    flach = np.minimum(np.abs(v - np.median(v)), 1.5).mean(); K = np.roll(P, -1, 0) - P; w0 = math.atan2(*K[np.argmax(np.hypot(*K.T))][::-1]); best = None
    for w in (w0, w0 + math.pi / 2):
        c, s = math.cos(w), math.sin(w); l = gx * c + gz * s; t = -gx * s + gz * c; t0_, t1_ = t.min(), t.max(); B = t1_ - t0_; l0 = (l.min() + l.max()) / 2; L = (l.max() - l.min()) / 2 + .7
        if B < 2.5: continue
        for t0 in np.arange(t0_ + B * .25, t1_ - B * .25 + .01, max(.4, B / 24)):
            q = np.abs(t - t0); f = gerade(q, v)
            if f and (best is None or f[2] < best[0]): best = (f[2], 2 if f[1] > 0 else 4, w, t0, l0, L, f[0], f[1])
            if L > B * .35:
                for R in (0, .25, .5, .7, .85):
                    f = gerade(np.maximum(q, np.abs(l - l0) - L * R), v)
                    if f and f[1] > 0 and f[2] < (best[0] if best else 9) - .04: best = (f[2], 3, w, t0, l0, L * R, f[0], f[1])
    if best:
        e, fo, w, t0, l0, R, a, s = best; c, si = math.cos(w), math.sin(w); q = np.abs(-gx * si + gz * c - t0)
        if fo == 3: q = np.maximum(q, np.abs(gx * c + gz * si - l0) - R)
        hub = abs(s) * np.percentile(q, 92)
        if a - abs(s) * np.percentile(q, 96) * (s > 0) > 2 and .18 < abs(s) < 2 and .9 < hub < 9 and e < .55 and e < flach * .72: return [fo, 0, w, t0, l0, R, a, a - s * (np.percentile(q, 96)), s], (flach, e)
    return (1 if flach < .5 else 0), (flach, best[0] if best else 9)
def flaeche(P):
    x, y = np.array(P).T; return abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2
def hoehen(P):
    P = np.array(P); x0, z0 = P.min(0); x1, z1 = P.max(0); gx, gz = np.meshgrid(np.arange(x0 + .25, x1, .5), np.arange(z0 + .25, z1, .5)); m = innen(gx, gz, P); gx, gz = gx[m], gz[m]
    if len(gx) < 8: return None
    v = hol(S, gx, gz) - np.nanmedian(hol(T, P[:, 0], P[:, 1])); v = v[~np.isnan(v)]; return v if len(v) > 7 else None
def ueblich(P, wand, v, graben):   # Satteldach quer zu den Brandmauern (Reihenhaus) oder längs der langen Seite
    P = np.array(P); Q = P - P.mean(0); K = np.roll(Q, -1, 0) - Q; w = wand + math.pi / 2 if wand is not None else math.atan2(*K[np.argmax(np.hypot(*K.T))][::-1])
    c, s = math.cos(w), math.sin(w)
    if wand is None and np.ptp(Q @ [c, s]) < np.ptp(Q @ [-s, c]): w += math.pi / 2; c, s = math.cos(w), math.sin(w)
    gx, gz = np.meshgrid(np.arange(Q[:, 0].min(), Q[:, 0].max(), .3), np.arange(Q[:, 1].min(), Q[:, 1].max(), .3)); m = innen(gx, gz, Q); l = (gx * c + gz * s)[m]; t = (-gx * s + gz * c)[m]
    if len(t) < 10: return None
    b = np.round(t / .3).astype(int); k = np.arange(b.min(), b.max() + 1); br = np.array([(b == q).sum() for q in k]); gut = k[br >= br.max() * .78] * .3   # Haupthaus ohne schmalen Anbau
    t0 = (gut.min() + gut.max()) / 2; hw = max(1.2, (gut.max() - gut.min()) / 2 + .15); hub = min(3.4, hw * .62); a = float(np.percentile(v, 80)) + (.3 if graben else hub * .25)
    if a - hub < 2.2: hub = max(.5, a - 2.2)
    return [4 if graben else 2, w, t0, 0, 0, a - hub if graben else a, a if graben else a - hub, hub / hw]
def packe(f):
    fo, w, t0, l0, R, a, tr_, s = f; deg = round(math.degrees(w)) % 180
    if round(math.degrees(w) / 180 - deg / 180) % 2: t0, l0 = -t0, -l0   # Drehung um 180° kehrt Quer- und Längslage um
    return [fo, deg, round(t0 * 10), round(l0 * 10), round(R * 10), round(a * 10), round(tr_ * 10), round(abs(s) * 100)]
if __name__ == "__main__":
    PP = [[(r[k] / 10, r[k + 1] / 10) for k in range(5, len(r) - 1, 2)] for r in D["b"]]; N = len(PP); A = [flaeche(p) for p in PP]; V = [hoehen(p) for p in PP]; F = [form(p)[0] for p in PP]
    # Nachbarn: gemeinsame Brandmauern
    C = np.array([np.mean(p, 0) for p in PP]); RR = np.array([max(math.hypot(x - c[0], z - c[1]) for x, z in p) for p, c in zip(PP, C)]); NB = [set() for _ in PP]; WA = [None] * N
    for i in range(N):
        nah = [j for j in np.nonzero(np.hypot(*(C - C[i]).T) < RR + RR[i] + 1)[0] if j != i]; sx = sz = 0
        for (ax, az), (bx, bz) in zip(PP[i], PP[i][1:] + PP[i][:1]):
            L = math.hypot(bx - ax, bz - az)
            if L < 2: continue
            mx, mz = np.array([(ax + bx) / 2]), np.array([(az + bz) / 2])
            for j in nah:
                if innen(mx, mz, PP[j])[0] or rand(mx, mz, PP[j])[0] < .5: NB[i].add(j); NB[j].add(i); w = 2 * math.atan2(bz - az, bx - ax); sx += L * L * math.cos(w); sz += L * L * math.sin(w); break
        if sx or sz: WA[i] = math.atan2(sz, sx) / 2
    aus = []; neu = set(); z = {}
    for i in range(N):
        f, v = F[i], V[i]
        if isinstance(f, list): f = [f[0]] + f[2:]
        elif v is None or np.median(v) < 1.8: f = 0
        elif f == 1: f = [1, float(np.median(v))]
        elif A[i] > 420: f = [0, max(2.5, float(np.percentile(v, 75)) - 1.5)]
        else:
            nb = [F[j][0] for j in NB[i] if isinstance(F[j], list)]; f = ueblich(PP[i], WA[i], v, len(nb) > 0 and nb.count(4) * 2 > len(nb)) or [1, float(np.median(v))]
            if len(f) > 2: neu.add(i)
        aus.append(f)
    # Reihen beruhigen: Firste benachbarter üblicher Dächer mit fast gleicher Höhe angleichen
    for _ in range(3):
        H0 = {i: aus[i][5] for i in neu}
        for i in neu:
            q = [H0[j] for j in NB[i] if j in neu and abs(H0[j] - H0[i]) < 1 and aus[j][0] == aus[i][0]]
            if q: d = np.mean(q + [H0[i]]) - H0[i]; aus[i][5] += d; aus[i][6] += d
    d = []
    for i, f in enumerate(aus):
        d.append(0 if f == 0 else [f[0], round(f[1] * 10)] if len(f) == 2 else packe(f)); k = "nichts" if f == 0 else ("groß unklar", "flach", "Sattel", "Walm", "Graben")[f[0]] + (" (üblich)" if i in neu else ""); z[k] = z.get(k, 0) + 1
    json.dump({"quelle": "Environment Agency LiDAR Composite DSM/DTM 1 m, Open Government Licence v3.0", "d": d}, open(sys.argv[4], "w"), separators=(",", ":"))
    print(z, os.path.getsize(sys.argv[4]))
