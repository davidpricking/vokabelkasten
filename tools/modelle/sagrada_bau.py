#!/usr/bin/env python3
"""Sagrada Família, von Hand gebaut: Türme, Fassaden, Kirchenschiff, Apsis (Meter, Mitte = Vierung).
Lage und Höhe der Türme aus OpenStreetMap (building:part), Formen nach Fotos und Plänen; keine KI, kein fremdes Gesamtmodell.
Eingesetzt werden zwei freie Teile (vorbereitet mit sagrada_teile.py, CC BY 4.0): der 3D-Scan des Geburtsportals (vmiguel, Sketchfab 6a490c23eceb4d8c978215e9963e6a82)
und die Turmspitze Sant Maties (mercieralzina, Sketchfab 55a51d00a2c14fb9a25e1ffe05da41d6).
  python3 tools/modelle/sagrada_bau.py <teile-ordner> <ausgabe.npz>      danach netz_packen.py
Achsen: x zur Geburtsfassade (Nordost), y zur Apsis (Nordwest), z nach oben."""
import math, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from netz import Netz, H, zufall, rechteck, giebel, lanzette, oval, rosette
TEILE, AUS = sys.argv[1:3]
g = Netz(); pi = math.pi

NEU, NEU2, ALT, ALT2, PASS, INNEN = map(H, ('#DCCAA6', '#CDB98F', '#CDB188', '#BEA077', '#D2C2A3', '#4A3D31'))      # neuer Stein, Rippen, Geburtsfassade, Passionsfassade, dunkles Inneres
WEISS, GOLD, ROT, GRUEN, ZYP, BLAU = map(H, ('#F4F1E6', '#DDAE3A', '#B4342A', '#6E8F4E', '#3F6B40', '#7FA6C4'))
OBST = [H(c) for c in ('#E0762B', '#C9302C', '#E9B72F', '#7FA33A', '#7A3E78', '#D9572B')]
KALT = [H(c) for c in ('#2F6FB0', '#3FA39B', '#4E9A55', '#8CBF4A', '#2C4F9E', '#59B5C9')]; WARM = [H(c) for c in ('#D8502A', '#E58A2B', '#C22F3A', '#F0B93A', '#A8264A', '#E56B2F')]
# Buntglas wie innen: zur Morgenseite blau und grün, zur Abendseite rot und gold; oben heller
def glas(seite, hell=.75):
    pal = KALT if seite > 0 else WARM
    return lambda u, z: pal[int(zufall(round(u, 1), round(z, 1)) * len(pal))] * hell

# ---------- Glockentürme: zwölf Rippen, dazwischen schräge Schallbretter in Spiralen, bunte Spitze ----------
SCHRIFT = {'H': [(0, 0, 0, 1), (1, 0, 1, 1), (0, .5, 1, .5)], 'O': [(0, .1, 0, .9), (1, .1, 1, .9), (.05, 0, .95, 0), (.05, 1, .95, 1)], 'S': [(0, 0, .9, 0), (1, .08, 1, .45), (.1, .5, .9, .5), (0, .55, 0, .92), (.1, 1, 1, 1)],
 'A': [(0, 0, 0, .9), (1, 0, 1, .9), (.05, 1, .95, 1), (0, .45, 1, .45)], 'N': [(0, 0, 0, 1), (1, 0, 1, 1), (0, 1, 1, 0)], 'E': [(0, 0, 0, 1), (0, 0, 1, 0), (0, .5, .8, .5), (0, 1, 1, 1)], 'X': [(0, 0, 1, 1), (0, 1, 1, 0)],
 'C': [(0, .08, 0, .92), (.05, 0, 1, 0), (.05, 1, 1, 1)], 'L': [(0, 0, 0, 1), (0, 0, 1, 0)], 'I': [(.5, 0, .5, 1)], 'U': [(0, .08, 0, 1), (1, .08, 1, 1), (.05, 0, .95, 0)], 'T': [(.5, 0, .5, 1), (0, 1, 1, 1)]}   # Striche (u0, v0, u1, v1) je Buchstabe
def wort(P, text, b, h, dick, farbe):
    """Buchstaben untereinander; P(u, v) liefert den Punkt auf der Tafel, v zählt von oben"""
    for i, c in enumerate(text):
        for u0, v0, u1, v1 in SCHRIFT[c]:
            p, q = np.array([(u0 - .5) * b, (i + .5 - (v0 - .5) * .74) * h]), np.array([(u1 - .5) * b, (i + .5 - (v1 - .5) * .74) * h]); d = q - p; L = np.linalg.norm(d); d /= L; k = np.array([-d[1], d[0]]) * dick / 2; p, q = p - d * dick / 2, q + d * dick / 2
            E = [P(*x) for x in (p - k, q - k, q + k, p + k)]; g.dazu(E, [[0, 2, 1], [0, 3, 2]], farbe)
ROSA, ORANGE, WEIN, SCHIEFER, SCHWARZ = map(H, ('#E58E86', '#E9854A', '#A5303C', '#8D8580', '#2B2725'))
def turmspitze(x, y, z, w, bunt, r0=2.35):
    """Spitze aus venezianischem Glasmosaik nach Fotos: Sternkranz, sechs Tafeln mit Hosanna / Excelsis, Zackenhelm, Ring mit runden Öffnungen, Bischofsschild mit Kreuz und Kugeln (25 m)"""
    E = lambda a, r, h: np.array([x + r * math.cos(w + a), y + r * math.sin(w + a), z + h]); t6 = pi / 3; f1, f2 = ((ROSA, H('#F1C4B4')) if bunt else (ORANGE, ROSA))
    R = lambda h: float(np.interp(h, (0, .8, 9, 12, 14.4, 15, 16.6, 17.2, 20.4), (r0, r0, 1.42, 1.1, .98, 1.14, 1.12, .82, .56)))
    for k in range(12): p = E(k * pi / 6, r0 + .22, .35); c = (WEIN, H('#5E9CC2'), GOLD, GRUEN)[k % 4]; g.kugel(*p, .36, c, 7, 4); [g.stab(p, p + (E(k * pi / 6 + .001, r0 + .23, .35) - E(k * pi / 6, r0 + .22, .35)) * 0 + (np.cross([math.cos(w + k * pi / 6), math.sin(w + k * pi / 6), 0], [0, 0, 1]) * math.cos(j * 1.2566) + np.array([0, 0, 1]) * math.sin(j * 1.2566)) * .52, .16, .03, 4, WEISS) for j in range(5)]
    pal = [H(c) for c in (('#C98F86', '#B9A48E', '#D9B7A6', '#A9A48F') if bunt else ('#B7B59A', '#9FAF93', '#CFC3A6', '#C08E7C'))]
    for k in range(6):                                                                                  # Sechseck-Kegel, Fischgrätmosaik in den Feldern
        a0, a1 = (k - .5) * t6, (k + .5) * t6; Q = lambda u, h: E(a0, R(h), h) * (1 - u) + E(a1, R(h), h) * u
        for j in range(13):
            for i in range(4):
                h0, h1 = .8 + 8.2 * j / 13, .8 + 8.2 * (j + 1) / 13; z0, z1 = ((.26, 0) if i % 2 else (0, .26)); u0, u1 = i / 4, (i + 1) / 4; F = lambda u, h, e: Q(u, max(.8, min(9, h + e))); g.viereck(F(u0, h0, z0), F(u1, h0, z1), F(u1, h1, z1), F(u0, h1, z0), pal[(j + (i // 2) * 2) % 4])
        m = k * t6 + t6 / 2; bb = lambda h: .5 if h < 4 else .44; c, s_ = math.cos(w + m), math.sin(w + m); quer = np.array([-s_, c, 0])   # Tafel auf der Kante mit Schriftzug, unten dicker
        T = lambda u, v, d=.34: E(m, R(9 - v) + d + .1 * v / 8, 9 - v) + quer * u
        for (u0, d0), (u1, d1) in (((-.5, -.3), (-.5, .3)), ((-.5, .3), (.5, .3)), ((.5, .3), (.5, -.3))): g.viereck(T(u0, 7.9, d0), T(u1, 7.9, d1), T(u1, -.5, d1), T(u0, -.5, d0), SCHIEFER * 1.1)
        g.viereck(T(-.5, -.5, .3), T(.5, -.5, .3), T(.5, -.5, -.3), T(-.5, -.5, -.3), WEISS); wort(T, 'HOSANNA' if k % 2 else 'EXCELSIS', .56, 7.5 / (7 if k % 2 else 8), .17, WEISS)
        # Zackenhelm: weiße Dreiecke über den Kanten, dazwischen Wein und Schiefer
        b0, b1 = m - t6 / 2, m + t6 / 2; A, B, C = E(b0, R(9) + .16, 9), E(b1, R(9) + .16, 9), E(m, R(12) + .1, 12.2); M0 = E(m, R(9) + .2, 9); D0, D1 = E(b0, R(12) + .1, 12.2), E(b1, R(12) + .1, 12.2)
        g.dreieck(A, M0, D0, SCHWARZ * 1.6); g.dreieck(M0, C, D0, WEISS); g.dreieck(M0, D1, C, WEISS); g.dreieck(M0, B, D1, SCHWARZ * 1.6)
        A2, B2, C2 = E(b0, 1.3, 10.9), E(b1, 1.3, 10.9), E(m, 1.2, 12.3); U0, U1 = E(b0, 1.1, 14.4), E(b1, 1.1, 14.4); g.viereck(D0, C, E(m, 1.05, 14.4), U0, WEISS); g.viereck(C, D1, U1, E(m, 1.05, 14.4), WEISS); P0 = E(b0 + .12, 1.32, 12.5); g.dreieck(P0, E(b1 - .12, 1.32, 12.5), E(m, 1.2, 13.9), f1 * .95 if k % 2 else WEIN)
        for j in range(9): t = j / 8; g.dreh(*(M0 * (1 - t) + D0 * t)[:2], [(.02, M0[2] * (1 - t) + D0[2] * t - .11), (.12, M0[2] * (1 - t) + D0[2] * t), (.02, M0[2] * (1 - t) + D0[2] * t + .11)], 4, SCHWARZ, w + m, deckel=False); g.dreh(*(M0 * (1 - t) + D1 * t)[:2], [(.02, M0[2] * (1 - t) + D1[2] * t - .11), (.12, M0[2] * (1 - t) + D1[2] * t), (.02, M0[2] * (1 - t) + D1[2] * t + .11)], 4, SCHWARZ, w + m, deckel=False)
        for j in range(14): h = 12.4 + j * .56; p = E(b0, R(h) + .1, h); g.dreh(p[0], p[1], [(.02, p[2] - .1), (.11, p[2]), (.02, p[2] + .1)], 4, SCHWARZ, w + b0, deckel=False)
    g.dreh(x, y, [(1.0, z + 14.2), (1.3, z + 14.7), (1.36, z + 15.6), (1.28, z + 16.5), (.86, z + 17.1)], 18, f1, w); 
    for k in range(18): p = E(k * pi / 9, 1.37, 14.6 + .1 * (k % 2)); g.kugel(*p, .15, f2 if k % 2 else WEIN, 5, 3); p = E(k * pi / 9, 1.3, 16.65); g.kugel(*p, .13, WEIN if k % 2 else f2, 5, 3)
    for k in range(4):                                                                                  # runde Öffnungen, golden gefasst
        a = pi / 4 + k * pi / 2; n = np.array([math.cos(w + a), math.sin(w + a), 0]); q = np.array([-n[1], n[0], 0]); M = E(a, 1.36, 15.6); K = lambda r, d: [M + n * d + (q * math.cos(j * pi / 6) + np.array([0, 0, 1]) * math.sin(j * pi / 6)) * r for j in range(12)]; A, B = K(.62, .06), K(.46, .2)
        for j in range(12): g.viereck(A[j], A[(j + 1) % 12], B[(j + 1) % 12], B[j], GOLD)
        g.dazu(K(.47, .12) + [M + n * .12], [[j, (j + 1) % 12, 12] for j in range(12)], GOLD * 1.05 if k == 0 else SCHWARZ)
    for k in range(6):                                                                                  # Hals mit schrägen Farbstreifen
        a0, a1 = (k - .5) * t6, (k + .5) * t6
        for j in range(8): h0, h1 = 16.9 + .44 * j, 16.9 + .44 * (j + 1); g.viereck(E(a0, R(h0), h0), E(a1, R(h0), h0 + .3), E(a1, R(h1), h1 + .3), E(a0, R(h1), h1), WEISS if (j + k) % 2 else (f1 if j % 4 < 2 else f2))
    g.dreh(x, y, [(.56, z + 20.3), (.8, z + 20.7), (.62, z + 21.3), (.5, z + 21.9)], 10, GOLD, w)
    n = np.array([math.cos(w), math.sin(w), 0]); q = np.array([-n[1], n[0], 0]); e = np.array([0, 0, 1.]); M = np.array([x, y, z + 23.0]); K = lambda r, d, m=24: [M + n * d + (q * math.cos(j * 2 * pi / m) + e * math.sin(j * 2 * pi / m)) * r for j in range(m)]
    for sg in (1, -1):                                                                                  # Schild: auf beiden Seiten rot mit goldenem Kreuz aus vier Trichtern
        R0, R1 = K(1.62, .0), K(1.5, .3 * sg)
        for j in range(24): (g.viereck(R0[j], R0[(j + 1) % 24], R1[(j + 1) % 24], R1[j], WEIN) if sg > 0 else g.viereck(R0[(j + 1) % 24], R0[j], R1[j], R1[(j + 1) % 24], WEIN))
        g.dazu(R1 + [M + n * .36 * sg], [[j, (j + 1) % 24, 24][::sg] for j in range(24)], WEIN * 1.08)
        for j in range(4):
            d = q * math.cos(j * pi / 2) + e * math.sin(j * pi / 2); v = np.cross(n * sg, d); O = lambda l, b, h: M + d * l + v * b + n * sg * h; A = [O(.25, -.16, .44), O(1.36, -.46, .4), O(1.36, .46, .4), O(.25, .16, .44)]; I = [O(.3, 0, .5), O(1.3, -.2, .62), O(1.3, .2, .62)]
            g.dazu(A + I, [[0, 1, 5], [0, 5, 4], [4, 5, 6], [4, 6, 3], [6, 2, 3], [1, 2, 6], [1, 6, 5]], GOLD * 1.08); g.viereck(O(.2, -.1, .64), O(1.0, -.05, .64), O(1.0, .05, .64), O(.2, .1, .64), GOLD * .6)
        g.stab(M + n * sg * .3 - e * 1.9, M + n * sg * .56 + e * .1, .3, .2, 6, WEISS)
    for j in range(15): a = pi / 2 + 2 * pi * j / 15; r = .36 if j == 0 else .3 if j % 2 else .24; g.kugel(*(M + (q * math.cos(a) + e * math.sin(a)) * (1.72 + r * .55)), r, WEISS, 8, 5)
    g.dreh(x + n[0] * .1, y + n[1] * .1, [(.52, z + 20.9), (.6, z + 21.4), (.3, z + 22)], 6, WEIN, w)
def falten(x, y, z, h, farbe, w=0, arm=.3, samen=0., haupt=1, eckig=False, beug=0.):
    """stehende Gewandfigur: Kleid mit Falten, Standbein, umgelegter Mantel, Ärmel, Hände, Kopf mit Haar, Bart oder Tuch (haupt 1, 2, 3); eckig = harte Kanten wie bei Subirachs"""
    c, s = math.cos(w), math.sin(w); sw = lambda t: .035 * math.sin(2.6 * t + samen); D = lambda p: np.array([x + h * (c * (p[0] + beug * p[2] ** 2) - s * (p[1] + sw(p[2]))), y + h * (s * (p[0] + beug * p[2] ** 2) + c * (p[1] + sw(p[2]))), z + h * p[2]]); n = 9 if eckig else 22
    def netz(P, nn, C, zu=True):
        P = np.array(P).reshape(-1, nn, 3); C = np.broadcast_to(np.asarray(C, float), (P.size // 3, 3)).reshape(-1, nn, 3); m = len(P) - 1; F = [f for i in range(m) for k in range(nn if zu else nn - 1) for f in ([i * nn + k, i * nn + (k + 1) % nn, (i + 1) * nn + (k + 1) % nn], [i * nn + k, (i + 1) * nn + (k + 1) % nn, (i + 1) * nn + k])]
        P, C = P.reshape(-1, 3), C.reshape(-1, 3)
        if eckig: F = np.array(F); P, C, F = P[F].reshape(-1, 3), C[F].reshape(-1, 3), np.arange(F.size).reshape(-1, 3)
        g.dazu(P, F, C)
    PR = [(0, .145, .165), (.03, .145, .175), (.14, .125, .155), (.27, .112, .14), (.42, .108, .13), (.55, .1, .128), (.66, .108, .145), (.74, .1, .158), (.785, .08, .135), (.815, .05, .075), (.835, .04, .046), (.87, .037, .042)]; V, C = [], []
    for t, a, b in PR:
        fa = max(0, 1 - t / .76) ** .55
        for k in range(n): q = 2 * pi * k / n; r = 1 + (.03 if eckig else 1) * fa * (.13 * math.sin(7 * q + samen + 3 * t) + .07 * math.sin(11 * q + 2 * samen - 5 * t)); knie = .035 * math.exp(-((t - .33) / .13) ** 2) * max(0, math.cos(q - .6 * math.cos(samen * 5))); V.append(D((a * r * math.cos(q) + knie, b * r * math.sin(q), t))); C.append(farbe * (.76 + .26 * min(1, max(0, (r - .86) * 3.4))))
    netz(V, n, C)
    if not eckig or haupt == 3:                                                                         # Mantel: offene Schale um Rücken und Schultern, vorn schräg gerafft
        V, C, m, sg = [], [], 17, 1 if math.sin(samen * 9) > 0 else -1
        for i in range(8):
            t = .1 + .69 * i / 7; a, b = (float(np.interp(t, [p[0] for p in PR], [p[e] for p in PR])) for e in (1, 2)); auf = .55 + .75 * (1 - i / 7)
            for k in range(m): q = pi + (k / (m - 1) * 2 - 1) * (pi - auf * (1 if (k > m / 2) == (sg > 0) else .35)); f = 1.13 + .07 * math.sin(6 * q + 4 * t + samen) * (1 - t) + .05 * (1 - t); V.append(D((a * f * math.cos(q), b * f * math.sin(q), t + .05 * math.cos(q) * (1 - t)))); C.append(farbe * (.84 + .1 * math.sin(6 * q + 4 * t + samen)))
        netz(V, m, C, False); netz([v for i in range(8) for v in V[i * m:(i + 1) * m][::-1]], m, farbe * .55, False)
    kn = .02 * math.sin(samen); K = lambda dx, dy, dz, a, b, e, f, nn=10, m=7: netz([D((dx + a * math.sin(pi * i / m) * math.cos(2 * pi * k / nn), dy + b * math.sin(pi * i / m) * math.sin(2 * pi * k / nn), dz - e * math.cos(pi * i / m))) for i in range(m + 1) for k in range(nn)], nn, f)
    e = dict(nn=5, m=4) if eckig else {}
    K(.016, kn, .912, .058, .05, .074, farbe * 1.05, **e); K(.072, kn, .908, .012, .011, .022, farbe * 1.05, 5, 4)      # Gesicht, Nase
    if haupt == 3: K(-.016, kn, .915, .078, .076, .1, farbe * .92, **e)                                   # Kopftuch
    else: K(-.016, kn, .93, .066, .064, .074, farbe * .8, **e)
    if haupt == 2: K(.052, kn, .862, .034, .036, .052, farbe * .86, **e)
    for sg in (1, -1):
        ho = arm if sg > 0 else arm * .4 + .05; a, b, e = D((0, .145 * sg, .745)), D((.06, .18 * sg, .58 + ho * .12)), D((.17, .05 * sg, .6 + ho * .3)); k = 5 if eckig else 8; g.stab(a, b, .056 * h, .054 * h, k, farbe * .97, glatt=not eckig); g.stab(b, e, .056 * h, .046 * h, k, farbe, glatt=not eckig); g.stab(e, e + (e - b) * .3, .024 * h, .014 * h, 5, farbe * 1.07)
        if not eckig: g.stab((b + e) / 2, (b + e) / 2 + (0, 0, -.17 * h), .052 * h, .01 * h, 6, farbe * .9)
def glockenturm(x, y, hoch, stein, rippe, fuss=0, dreh=0):
    hs = 25.; z1 = hoch - hs; R = lambda z: 3.75 - .1 * max(0, z - 20) / 20 if z < 40 else 3.65 - 1.45 * ((z - 40) / (z1 - 40)) ** 1.7   # Umriss: unten gerade, oben paraboloid
    zs = [fuss, 14, 26, 34, 42, 50, 58, 66, 74, *([82] if z1 > 84 else []), z1]
    g.dreh(x, y, [(R(z) - .62, z) for z in zs], 12, INNEN, pi / 12 + dreh)
    g.dreh(x, y, [(R(fuss) + .05, fuss), (R(24) + .05, 24), (R(24) - .6, 24.4)], 12, stein, pi / 12 + dreh, glatt=False, deckel=False)
    for k in range(12):
        w = dreh + 2 * pi * k / 12; c, s = math.cos(w), math.sin(w); q = np.array([-s, c, 0]); d = np.array([c, s, 0]); M = np.array([x, y, 0])
        zz = [24, 34, 42, 50, 58, 66, 74, *([82] if z1 > 84 else []), z1]
        for z0, z2 in zip(zz, zz[1:]):                                                                  # Rippen
            P = lambda z, a, r: M + d * r + q * a * (.42 - .16 * (z - 24) / (z1 - 24)) + np.array([0, 0, z])
            for (a0, r0), (a1, r1) in (((1, -.6), (1, .12)), ((-1, .12), (-1, -.6)), ((1, .12), (0, .34)), ((0, .34), (-1, .12))):
                A, B = P(z0, a0, R(z0) + r0), P(z0, a1, R(z0) + r1); C, D = P(z2, a1, R(z2) + r1), P(z2, a0, R(z2) + r0); g.viereck(B, A, D, C, rippe)
        wm = w + pi / 12; dm = np.array([math.cos(wm), math.sin(wm), 0]); qm = np.array([-math.sin(wm), math.cos(wm), 0]); z = 26 + 1.7 * (k % 6) / 6   # Schallbretter steigen als Spirale
        while z < z1 - 1.4:
            br = R(z) * math.tan(pi / 12) * 1.02; a = M + dm * (R(z) * .985 - .02); b = M + dm * (R(z) - .66); e = np.array([0, 0, 1.])
            A, B, C, D = a - qm * br + e * z, a + qm * br + e * z, b + qm * br * .9 + e * (z + .95), b - qm * br * .9 + e * (z + .95)
            g.viereck(A, B, C, D, stein); g.viereck(A - e * .22, B - e * .22, B, A, stein * 1.04); z += 1.7 if z < 60 else 1.45
    for z in (24, 46, 62, z1 - .7): g.dreh(x, y, [(R(z) - .1, z - .3), (R(z) + .42, z), (R(z) + .42, z + .45), (R(z) - .1, z + .75)], 24, stein * 1.03, deckel=False)
    g.dreh(x, y, [(R(z1), z1), (1.6, z1 + 1.2)], 12, stein)
    turmspitze(x, y, z1 + .3, dreh, hoch > 100 if x > 0 else hoch < 110, R(z1) + .3)
GT = [(33.9, -15.3, 98), (33.9, -8.0, 107), (33.9, 7.4, 107), (33.9, 14.9, 98)]; PT = [(-35.8, -14.3, 107), (-35.8, -7.2, 112), (-35.8, 6.9, 112), (-35.8, 14.1, 107)]
for i, (x, y, h) in enumerate(GT): glockenturm(x, y, h, ALT * 1.04, ALT2 * 1.02, dreh=pi / 2 * (0 if i < 2 else 2))
for i, (x, y, h) in enumerate(PT): glockenturm(x, y, h, PASS, NEU2, dreh=pi / 2 * (0 if i < 2 else 2))

# ---------- Mitteltürme: Vieleck mit Reihen dreieckiger Fenster ----------
def dreieckturm(x, y, profil, n, reihe, stein, glasf, phase=0, rand=.17):
    zs = [p[1] for p in profil]; R = lambda z: float(np.interp(z, zs, [p[0] for p in profil])); z = zs[0]; i = 0
    while z < zs[-1] - .5:
        h = min(reihe * (.62 + .38 * R(z) / R(zs[0])), zs[-1] - z); z2 = zs[-1] if zs[-1] - z - h < 1.2 else z + h
        for k in range(n):
            w0, w1 = (phase + 2 * pi * (k + j) / n for j in (0, 1)); E = lambda w, r, zz: np.array([x + r * math.cos(w), y + r * math.sin(w), zz])
            A, B, C, D = E(w0, R(z), z), E(w1, R(z), z), E(w1, R(z2), z2), E(w0, R(z2), z2); m = (w0 + w1) / 2; tief = np.array([math.cos(m), math.sin(m), 0]) * min(.55, R(z) * .12)
            L = lambda u, v: (A * (1 - u) + B * u) * (1 - v) + (D * (1 - u) + C * u) * v
            T = [L(rand, .12), L(1 - rand, .12), L(.5, .9)] if (i + k) % 2 == 0 else [L(.5, .1), L(1 - rand, .88), L(rand, .88)]
            if (i + k) % 2 == 0: g.dazu([A, B, C, D, *T], [[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 6], [3, 0, 4], [3, 4, 6]], stein)
            else: g.dazu([A, B, C, D, *T], [[0, 1, 4], [1, 2, 5], [1, 5, 4], [2, 3, 6], [2, 6, 5], [3, 0, 4], [3, 4, 6]], stein)
            I = [t - tief for t in T]
            for j in range(3): g.viereck(T[j], T[(j + 1) % 3], I[(j + 1) % 3], I[j], stein * .9)
            g.dreieck(*I, glasf(k * 3.1 + i, z))
        z = z2; i += 1
    for k in range(n):                                                                                  # Kanten als feine Grate
        w = phase + 2 * pi * k / n; P = [(x + (R(a) + .12) * math.cos(w), y + (R(a) + .12) * math.sin(w), a) for a in np.linspace(zs[0], zs[-1], 7)]
        for a, b in zip(P, P[1:]): g.stab(a, b, .16, .16, 3, stein * 1.05)
DUNKEL = lambda u, z: H('#53636E') * (.8 + .5 * zufall(u, z))
# Jesusturm 172,5 m
dreieckturm(0, 0, [(10.2, 58), (10.0, 80), (9.4, 100), (8.4, 120), (7.0, 138), (5.3, 150)], 12, 6.4, NEU, DUNKEL, pi / 12)
g.dreh(0, 0, [(5.3, 150), (6.0, 150.6), (6.0, 151.6), (4.7, 152), (3.6, 154.5)], 12, lambda i: WEISS, pi / 12, glatt=False)
for k in range(12): w = 2 * pi * k / 12; g.stab((5.6 * math.cos(w), 5.6 * math.sin(w), 151.4), (5.9 * math.cos(w), 5.9 * math.sin(w), 154.2), .42, .05, 5, BLAU if k % 2 else WEISS)
KREUZ = H('#F7F6F0'); KG = H('#BFD6E2')
def kreuzarm(p, q, r):                                                                                  # viereckig in der Mitte, achteckig am Ende (Gaudís doppelte Drehung), mit Glasstreifen
    g.stab(p, q, r * .72, r * 1.12, 8, KREUZ, ((.25, r * .62), (.8, r)), glatt=False); p, q = np.array(p, float), np.array(q, float); d = (q - p) / np.linalg.norm(q - p); g.stab(q, q + d * .5, r * 1.12, r * .7, 8, KG, glatt=False)
kreuzarm((0, 0, 154), (0, 0, 171.9), 1.75)
for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): kreuzarm((d[0] * .9, d[1] * .9, 164.8), (d[0] * 6.2, d[1] * 6.2, 164.8), 1.5)
# vier Evangelistentürme 135 m mit ihren Zeichen: Engel, Löwe, Stier, Adler
def fluegel(x, y, z, w, l, farbe):
    c, s = math.cos(w), math.sin(w); M = np.array([x, y, z])
    for sg in (1, -1):
        q = np.array([-s * sg, c * sg, 0]); d = np.array([c, s, 0])
        for j in range(5): a = .25 + .28 * j; u = M + q * .5 + d * .08 * j; v = u + (q * math.sin(a) + np.array([0, 0, 1]) * math.cos(a)) * l * (1 - .07 * j); g.stab(u, v, .34, .1, 4, farbe * (1 - .03 * j), ((.6, .42),))
def zeichen(x, y, z, art, w):
    c, s = math.cos(w), math.sin(w); F = WEISS; g.dreh(x, y, [(1.5, z), (1.9, z + .5), (1.2, z + 1.2)], 8, GOLD)
    if art == 'engel': g.dreh(x, y, [(1.15, z + 1.1), (.8, z + 3), (.95, z + 4.6), (.3, z + 5.3)], 8, F); g.kugel(x, y, z + 5.9, .62, F); fluegel(x, y, z + 3.8, w + pi, 4.4, F)
    elif art == 'adler': g.dreh(x, y, [(.7, z + 1.1), (1.25, z + 3), (1.0, z + 4.6), (.4, z + 5.4)], 8, F, rx=1.05); g.kugel(x + c * .3, y + s * .3, z + 5.8, .6, F); g.stab((x + c * .7, y + s * .7, z + 5.8), (x + c * 1.5, y + s * 1.5, z + 5.4), .26, .04, 5, GOLD); fluegel(x, y, z + 3.4, w + pi, 4.9, F)
    else:
        g.stab((x - c * 1.4, y - s * 1.4, z + 2.3), (x + c * 1.1, y + s * 1.1, z + 3.1), .95, 1.1, 8, F)
        for a, b in ((-1.1, .55), (-1.1, -.55), (.9, .6), (.9, -.6)): g.stab((x + c * a - s * b, y + s * a + c * b, z + 1), (x + c * a - s * b, y + s * a + c * b, z + 2.6), .3, .42, 6, F)
        hx, hy, hz = x + c * 1.8, y + s * 1.8, z + 4.3; g.kugel(hx, hy, hz, .85, F)
        if art == 'loewe': g.dreh(hx - c * .5, hy - s * .5, [(.5, hz - 1.2), (1.3, hz - .4), (1.35, hz + .4), (.5, hz + 1.2)], 9, F * .95)
        else:
            for sg in (1, -1): g.stab((hx - s * .5 * sg, hy + c * .5 * sg, hz + .5), (hx - s * 1.2 * sg, hy + c * 1.2 * sg, hz + 1.5), .2, .04, 5, GOLD)
        g.stab((hx, hy, hz - .1), (hx + c * 1.1, hy + s * 1.1, hz - .4), .55, .42, 7, F); fluegel(x, y, z + 3, w + pi, 4.6, F)
for x, y, art in ((-11.1, -10.8, 'engel'), (10.8, 11, 'stier'), (-10.9, 11.1, 'loewe'), (10.9, -10.8, 'adler')):
    dreieckturm(x, y, [(4.9, 52), (4.8, 66), (4.4, 84), (3.7, 102), (2.7, 116), (1.7, 126)], 8, 5, NEU * .99, DUNKEL, pi / 8)
    g.dreh(x, y, [(1.7, 126), (2.1, 126.4), (2.1, 127.2), (1.3, 127.8)], 8, WEISS, pi / 8, glatt=False); zeichen(x, y, 127.6, art, math.atan2(y, x))
# Marienturm 138 m mit Stern und Krone
dreieckturm(-.4, 23.3, [(8.7, 46), (8.4, 62), (7.6, 78), (6.2, 94), (4.3, 108), (2.6, 116)], 12, 5.6, NEU, DUNKEL, 0)
g.dreh(-.4, 23.3, [(2.6, 116), (3.3, 116.5), (3.3, 117.6), (2.0, 118.4), (1.5, 122), (1.9, 123), (1.2, 124), (.75, 129), (.3, 133.5)], 12, lambda i: BLAU if i in (3, 4, 5) else WEISS, glatt=False)
for k in range(12): w = 2 * pi * k / 12; g.stab((-.4 + 3 * math.cos(w), 23.3 + 3 * math.sin(w), 117.4), (-.4 + 3.4 * math.cos(w), 23.3 + 3.4 * math.sin(w), 119.8), .26, .22, 5, GOLD); g.kugel(-.4 + 3.4 * math.cos(w), 23.3 + 3.4 * math.sin(w), 120, .33, GOLD, 6, 4)
STERN = H('#FFF3C9'); phi = (1 + 5 ** .5) / 2; ST = [np.array(v) / math.hypot(1, phi) for s in (1, -1) for t in (phi, -phi) for v in ((0, s, t), (s, t, 0), (t, 0, s))]
for v in ST: m = np.array([-.4, 23.3, 133.8]); g.stab(m + v * .8, m + v * 3.75, 1.1, .02, 5, STERN, glatt=False)

# ---------- Fruchtkörbe und Ährenbündel auf den Giebeln ----------
def frucht(x, y, z, k, gr=1.):
    if k % 3 == 2:                                                                                      # Weizenähre / Hostie
        g.dreh(x, y, [(.5 * gr, z), (.32 * gr, z + 1.4 * gr)], 6, NEU); g.dreh(x, y, [(.35 * gr, z + 1.2 * gr), (1.0 * gr, z + 2 * gr), (.85 * gr, z + 3.2 * gr), (.1, z + 4.6 * gr)], 8, GOLD, glatt=False); return
    c = OBST[k % len(OBST)]; g.dreh(x, y, [(.45 * gr, z), (1.25 * gr, z + 1.1 * gr), (1.3 * gr, z + 1.4 * gr)], 8, NEU2)
    for j in range(9): w = 2 * pi * j / 6; r = .8 if j < 6 else .35; f = c * (.85 + .3 * zufall(k, j)); g.kugel(x + r * gr * math.cos(w), y + r * gr * math.sin(w), z + (1.75 if j < 6 else 2.6) * gr, .52 * gr, np.minimum(f, 250), 6, 4)
    g.kugel(x, y, z + 3.2 * gr, .45 * gr, GRUEN, 6, 4)

# ---------- Kirchenschiff: fünf Joche, Seitenschiffe mit zwei Fensterreihen, Hochschiff mit Rosetten und Lichttürmchen ----------
def giebelwand(a, b, z0, traufe, spitze, oeffn, stein, gl, obst=None, gr=.9):
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); g.wand(a, b, giebel(0, L, z0, traufe, spitze), oeffn(L), stein, gl)
    d = (b - a) / L; m = (a + b) / 2; n = np.array([d[1], -d[0]])
    for q in (a, b): p = q + n * .25; g.stab((*p, traufe - .6), (*(m + n * .25), spitze + .15), .3, .3, 5, stein * 1.05)      # Giebelkante als Wulst
    if obst is not None: frucht(*(m - n * .3), spitze - .2, obst, gr)
def dachkeil(a, b, tiefe, traufe, spitze, farbe):                                                      # Satteldach hinter einem Giebel
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); n = np.array([d[1], -d[0]]) * -tiefe; m = (a + b) / 2
    A, B, M = (*a, traufe), (*b, traufe), (*m, spitze); A2, B2, M2 = (*(a + n), traufe), (*(b + n), traufe), (*(m + n), spitze); g.viereck(A, M, M2, A2, farbe); g.viereck(M, B, B2, M2, farbe)
BLAUGLAS = lambda u, z: H('#2F7FA6') * (.75 + .4 * zufall(round(u, 1), round(z, 1)))                      # von außen wirken die Fenster der Morgenseite blau
J = 7.5; YJ = [-54 + J * k for k in range(6)]
klein = lambda L, z, q, r=.34: [oval(L / 2 + k * q, z, r, r, 8) for k in (-1, 1)]
gross = lambda L: [lanzette(L / 2 - 1.55, 3.6, 1.5, 6.2), lanzette(L / 2 + 1.55, 3.6, 1.5, 6.2)] + [lanzette(L / 2 + q, 13.6, .74, 3.7) for q in (-2.75, -1.45, 1.45, 2.75)] + [oval(L / 2, 23.4, 1.15, 2.0, 16)] + klein(L, 20.4, 2.35) + klein(L, 25.8, 2.0, .28) + [oval(L / 2, 31.4, .5, .9, 8)]
hochsch = lambda L: [oval(L / 2, 51.6, 1.25, 2.2, 16)] + klein(L, 47.2, 2.45, .4) + [lanzette(L / 2 + q, 39.6, 1.0, 3.8) for q in (-.95, .95)] + [[(L / 2 - .85, 60.2), (L / 2 + .85, 60.2), (L / 2, 65.2)]]
def flaeche(a, b):                                                                                      # Wandkoordinaten: P(u, z, vor)
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); n = np.array([d[1], -d[0]]); return lambda u, z, t=0: np.array([*(a + d * u + n * t), z])
def bluete(P, u, z, a, b, n, lang, dick, farbe):
    """steinerne Blütenblätter rings um ein ovales Fenster: je Blatt ein Keil mit Grat"""
    for ring, (l, m, dr) in enumerate(((lang, n, 0), (lang * .6, n, .5))):
        for k in range(m):
            w = pi / 2 + 2 * pi * (k + dr) / m; dw = pi / m * (1.02 if ring == 0 else .8); K = lambda ww, f, t: P(u + (a + f) * math.cos(ww), z + (b + f) * math.sin(ww), t); L = l * (1 + .22 * math.sin(w)); I0, I1, S0, S1, G, T = K(w - dw, .06, .1), K(w + dw, .06, .1), K(w - dw * .8, L * .72, .03), K(w + dw * .8, L * .72, .03), K(w, L * .55, dick * (1 - .3 * ring)), K(w, L, dick * .5)
            g.dazu([I0, I1, S0, S1, G, T], [[0, 4, 1], [0, 2, 4], [2, 5, 4], [4, 5, 3], [4, 3, 1]], farbe * (1.03 if ring == 0 else .93))
def gewunden(x, y, z0, z1, r, farbe, n=12, m=22, gang=3):                                              # gedrehte Säule mit Kapitell
    V = [(x + r * (1 + .26 * math.cos(3 * (2 * pi * k / n) - gang * 2 * pi * i / m)) * math.cos(2 * pi * k / n), y + r * (1 + .26 * math.cos(3 * (2 * pi * k / n) - gang * 2 * pi * i / m)) * math.sin(2 * pi * k / n), z0 + (z1 - z0) * i / m) for i in range(m + 1) for k in range(n)]
    g.dazu(V, [f for i in range(m) for k in range(n) for f in ([i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n], [i * n + k, (i + 1) * n + (k + 1) % n, (i + 1) * n + k])], farbe); g.dreh(x, y, [(r, z0 - .1), (r * 1.7, z0 + .3), (r * 1.1, z0 + .8)], 8, farbe); g.dreh(x, y, [(r * 1.05, z1 - 1), (r * 1.8, z1 - .1), (r * 1.8, z1 + .3)], 8, farbe)
def sprossen(P, u, z, a, b, farbe):
    for q in (-.36, .36): g.stab(P(u + q * a, z - b * .92, -.38), P(u + q * a, z + b * .92, -.38), .05, .05, 4, farbe)
    for q in (-.5, 0, .5): g.stab(P(u - a * .86, z + q * b, -.38), P(u + a * .86, z + q * b, -.38), .05, .05, 4, farbe)
for sg in (1, -1):
    for k in range(5):
        y0, y1 = YJ[k], YJ[k + 1]; xa = 22.5 * sg; a, b = ((xa, y0), (xa, y1)) if sg > 0 else ((xa, y1), (xa, y0)); a2 = [(p[0], p[1]) for p in (a, b)]
        giebelwand(a2[0], a2[1], 0, 30, 37.5, gross, NEU, BLAUGLAS if sg > 0 else glas(sg), k + (0 if sg > 0 else 3)); dachkeil(a2[0], a2[1], 9.5, 30, 37.5, NEU * .93); P = flaeche(*a2); bluete(P, J / 2, 23.4, 1.15, 2.0, 12, 1.9, .5, NEU * 1.03); sprossen(P, J / 2, 23.4, 1.15, 2.0, NEU2)
        p = P(J / 2, 13.1, .75); falten(*p, 3.6, NEU * 1.04, 0 if sg > 0 else pi, zufall(k, sg), k * 2.1 + sg, 1 + k % 2); g.dreh(p[0], p[1], [(.2, 11.9), (.75, 12.9), (.75, 13.15)], 8, NEU2); q = P(J / 2, 18, .5); g.dreh(q[0], q[1], [(.85, 17.1), (.6, 17.7), (.1, 18.9)], 6, NEU2, glatt=False)      # Heiliger mit Baldachin
        for e in (-1, 1):
            for t in (.12, .32, .52, .72): g.kugel(*P(J / 2 + e * J / 2 * (1 - t), 29.7 + 7.8 * t, .5), .42, NEU * .97, 6, 4)      # Knollen auf den Giebelkanten
        for u in np.arange(.5, J, .93): g.dreh(*P(u, 12.1, .06)[:2], [(.02, 11.85), (.2, 12.1), (.02, 12.35)], 6, H('#5A5A55'), deckel=False)
        xh = 9.2 * sg; a3 = ((xh, y0), (xh, y1)) if sg > 0 else ((xh, y1), (xh, y0)); giebelwand(a3[0], a3[1], 34, 56, 68.5, hochsch, NEU, BLAUGLAS if sg > 0 else glas(sg)); dachkeil(a3[0], a3[1], 9.2, 56, 68.5, NEU * .95); P = flaeche(*a3); bluete(P, J / 2, 51.6, 1.25, 2.2, 14, 2.3, .7, NEU * 1.06); sprossen(P, J / 2, 51.6, 1.25, 2.2, NEU2)
        for yy in ([y0] if k else [y0 + .2]) + ([y1 - .2] if k == 4 else []):                          # Strebepfeiler mit Fialen, Strebebögen
            g.kasten(xa + .5 * sg, yy, 0, 1.7, 1.1, 11.6, NEU2, keil=.95); gewunden(xa + .75 * sg, yy, 11.6, 30.4, .55, NEU2); g.dreh(xa + .5 * sg, yy, [(.75, 30.6), (.5, 34), (.75, 34.6), (.08, 40)], 6, NEU, glatt=False)
            P = [(xa - .4 * sg, 31.5), (17 * sg, 38), (12.5 * sg, 42.5), (9.4 * sg, 45)]
            for (p0, z0), (p1, z1) in zip(P, P[1:]): g.stab((p0, yy, z0), (p1, yy, z1), .5, .5, 5, NEU2)
            g.stab((9.35 * sg, yy, 34), (9.35 * sg, yy, 60), .55, .4, 6, NEU2); g.dreh(9.35 * sg, yy, [(.5, 60), (.65, 61), (.05, 65)], 6, NEU, glatt=False)
    # Dachfläche der Seitenschiffe
    q = [(22.4 * sg, -54, 30.6), (22.4 * sg, -16.5, 30.6), (9.2 * sg, -16.5, 38), (9.2 * sg, -54, 38)]; g.viereck(*(q if sg > 0 else q[::-1]), NEU * .9)
for k in range(5):                                                                                      # Lichttürmchen auf dem First, unten Stein, oben weißes Mosaik
    y = (YJ[k] + YJ[k + 1]) / 2; g.dreh(0, y, [(3.1, 60), (2.6, 64), (1.5, 68.5), (1.75, 69.2), (.9, 70)], 8, lambda i: WEISS if i > 1 else NEU, pi / 8, glatt=False)
    for w in range(4): c, s = math.cos(w * pi / 2 + pi / 4), math.sin(w * pi / 2 + pi / 4); g.stab((1.3 * c, y + 1.3 * s, 69.4), (1.7 * c, y + 1.7 * s, 71), .22, .03, 4, GOLD)
# Südostwand (die Glorienfassade ist noch nicht gebaut): schlichte Stirnwand mit großer Rose
g.wand((-22.5, -54), (22.5, -54), [(0, 0), (45, 0), (45, 31), (32, 38), (32, 58), (22.5, 66), (13, 58), (13, 38), (0, 31)], rosette(22.5, 50, 4, 14) + [lanzette(22.5 + q, 24, 2, 11) for q in (-6, -3, 0, 3, 6)] + [lanzette(22.5 + q, 0.2, 3, 8) for q in (-12, -6, 0, 6, 12)] + [lanzette(22.5 + q, 12, 1.6, 7) for q in (-17, -14, 14, 17)], NEU * .97, glas(-1, .6), .8)

# ---------- Querschiff und Vierung ----------
quer = lambda L: rosette(L / 2, 52, 2.4, 12) + [lanzette(L / 2 + q, 43.5, 1.1, 5) for q in (-1.8, 0, 1.8)] + [oval(L / 2, 58, .7, 1.2, 8)]
unten = lambda L: [lanzette(L / 2, 6, 2.2, 12)] + rosette(L / 2, 25, 1.9, 9)
for sx in (1, -1):
    for sy in (1, -1):
        for k in range(3):
            x0, x1 = 9.5 + 7.2 * k, 9.5 + 7.2 * (k + 1); p, q = (x0 * sx, 9.2 * sy), (x1 * sx, 9.2 * sy); a, b = (p, q) if sx * sy < 0 else (q, p); giebelwand(a, b, 30, 58, 63.5, quer, NEU, glas(sx)); dachkeil(a, b, 9.2, 58, 63.5, NEU * .95)
            g.stab((x1 * sx, 9.4 * sy, 30), (x1 * sx, 9.4 * sy, 59.5), .5, .4, 6, NEU2); g.dreh(x1 * sx, 9.4 * sy, [(.5, 59.5), (.65, 60.4), (.05, 64)], 6, NEU, glatt=False)
        p, q = (22.5 * sx, 15.6 * sy), (30.6 * sx, 15.6 * sy); a, b = (p, q) if sx * sy < 0 else (q, p); giebelwand(a, b, 0, 30, 35, unten, NEU, glas(sx), 1 + sx + sy); g.viereck((22 * sx, 9 * sy, 37), (31 * sx, 9 * sy, 37), (31 * sx, 15.7 * sy, 30.5), (22 * sx, 15.7 * sy, 30.5), NEU * .9)
    for x in (13, 20.2, 27.4): g.dreh(x * sx, 0, [(3, 59.5), (2.5, 63.5), (1.4, 68), (1.65, 68.7), (.85, 69.5)], 8, lambda i: WEISS if i > 1 else NEU, pi / 8, glatt=False)
for sx in (1, -1):                                                                                      # Stirnwände des Querschiffs hinter den Glockentürmen
    a, b = ((31 * sx, -9.2 * sx), (31 * sx, 9.2 * sx)); giebelwand(a, b, 28, 58, 66, lambda L: rosette(L / 2, 53, 3, 12) + [lanzette(L / 2 + q, 43, 1.3, 6) for q in (-3, -1, 1, 3)], NEU * .97, glas(sx, .6))
g.kasten(0, 14.6, 0, 44.3, 10, 29.6, NEU * .95); g.kasten(0, -13, 0, 44.3, 7.6, 29.6, NEU * .95)            # Mauer zwischen Querschiff, Apsis und Seitenschiffen
g.kasten(0, 0, 40, 25, 25, 18, NEU * .95); g.dreh(0, 0, [(15.5, 56), (13, 60), (10.2, 63)], 12, NEU * .97, pi / 12, glatt=False, deckel=False)

# ---------- Apsis: sieben Kapellen, darüber der Fensterkranz um den Marienturm ----------
AP = [pi * (k / 7) for k in range(8)]; ax, ay = 0, 19.5
kap = lambda L: [lanzette(L / 2 + q, 5, 1.7, 10.5) for q in (-2.4, 0, 2.4)] + rosette(L / 2, 20.2, 2.0, 10) + [oval(L / 2, 25.2, .6, 1, 7)]
kr = lambda L: [lanzette(L / 2 + q, 34, 1.2, 8) for q in (-1.6, 0, 1.6)] + rosette(L / 2, 45.2, 1.5, 9)
for k in range(7):
    w0, w1 = AP[k], AP[k + 1]; P = lambda r, w: (ax + r * math.cos(w), ay + r * .98 * math.sin(w)); a, b = P(22.5, w0), P(22.5, w1); m = (w0 + w1) / 2; sx = 1 if m < pi / 2 else -1
    giebelwand(a, b, 0, 25, 31, kap, NEU, glas(sx, .7)); dachkeil(a, b, 9, 25, 31, NEU * .92); a2, b2 = P(12.6, w0), P(12.6, w1); giebelwand(a2, b2, 27, 47.5, 52, kr, NEU, glas(sx)); dachkeil(a2, b2, 6, 47.5, 52, NEU * .94)
    c = P(17.5, m); g.dreh(*c, [(3.4, 29.5), (2.6, 33), (.9, 40)], 7, NEU * .97, glatt=False); g.dreh(*c, [(.7, 39.6), (.9, 40.6), (.08, 43)], 6, [GRUEN, GOLD, H('#8FA864')][k % 3], glatt=False)
    for w, h in ((w0, 1), (m, 0)):                                                                      # Fialen mit Blattknospen, auf ihnen Echsen und Schnecken als Wasserspeier (vereinfacht)
        q = P(23.1, w); z = 27 if h else 31
        if h: g.stab((*q, 0), (*q, 29), 1.0, .7, 6, NEU2, glatt=False)
        g.dreh(*q, [(.55, z), (.4, z + 5), (.85, z + 6.4), (.6, z + 8), (.06, z + 9.6)], 6, lambda i: GRUEN * 1.05 if i > 1 else NEU, glatt=False)
        if h: r = P(24.9, w); g.stab((*q, 22), (*r, 21.6), .4, .22, 5, NEU2)
g.dreh(ax, ay, [(22, 25.5), (13, 30)], 14, NEU * .9, glatt=False, deckel=False)

# ---------- Kreuzgang ringsum (nordöstlich und nordwestlich fertig) und Sakristei ----------
def kreuzgang(a, b, n, seite, z=8.4):
    a, b = np.array(a, float), np.array(b, float)
    for k in range(n):
        p, q = a + (b - a) * k / n, a + (b - a) * (k + 1) / n; L = np.linalg.norm(q - p); d = (q - p) / L; nn = np.array([d[1], -d[0]])
        giebelwand(p, q, 0, z, z + 3.6, lambda L: [lanzette(L / 2 + s, 2.2, L * .17, 4.6) for s in (-L * .23, 0, L * .23)] + [oval(L / 2, 8.7, .7, .7, 9)], NEU * .98, glas(seite, .5)); dachkeil(p, q, 5.5, z, z + 3.6, NEU * .9); g.wand(q - nn * 5.5, p - nn * 5.5, giebel(0, L, 0, z, z + 3.6), [], NEU * .95)
        g.stab((*(p + nn * .25), 0), (*(p + nn * .25), z + 1.2), .5, .4, 6, NEU2); g.dreh(*(p + nn * .25), [(.45, z + 1.2), (.6, z + 2), (.05, z + 4.6)], 6, NEU, glatt=False)
kreuzgang((36, 21), (36, 46), 5, 1); kreuzgang((36, 49), (-20, 49), 9, 1); kreuzgang((36, -50), (36, -20), 6, 1); kreuzgang((-36, 32), (-36, 20), 2, -1); kreuzgang((-36, -20), (-36, -44), 4, -1)
SX, SY = -30.2, 42.7                                                                                    # Sakristei: zwölfeckige Kuppel aus Paraboloiden mit Dreiecksfenstern
g.dreh(SX, SY, [(9.4, 0), (9.4, 12)], 12, NEU, glatt=False, deckel=False); dreieckturm(SX, SY, [(9.4, 12), (9.1, 18), (8, 26), (5.8, 34), (2.6, 41)], 12, 4.6, NEU, glas(-1, .6)); g.dreh(SX, SY, [(2.6, 41), (2.9, 41.5), (1.2, 43), (1.4, 44), (.1, 47)], 8, lambda i: WEISS if i > 1 else NEU, glatt=False)

# ---------- Geburtsfassade: in der Mitte der echte Scan, daneben zwei Portale, darüber der Lebensbaum ----------
def tropfstein(y0, y1, z0, ztrauf, zspitz, x, tief, ny, nz, farbe, samen, loch=None):
    """Giebel, der aussieht wie geschmolzener Stein: Raster mit Zapfen und Höhlen (Höhe nur aus Rechenfunktionen)"""
    ym = (y0 + y1) / 2; hb = (y1 - y0) / 2; V, C = [], []
    for j in range(nz + 1):
        v = j / nz; z = z0 + (zspitz - z0) * v; br = hb if z < ztrauf else hb * max(.04, 1 - (z - ztrauf) / (zspitz - ztrauf)) ** .8
        for i in range(ny + 1):
            u = 2 * i / ny - 1; y = ym + br * u; rand = max(0, 1 - abs(u) ** 6)
            s = .5 * math.sin(y * 1.9 + samen + 1.3 * math.sin(z * .8)) + .35 * math.sin(y * 4.3 + 2 * samen + math.sin(z * 1.7) * 1.4) + .3 * math.sin(z * 1.35 + samen + math.sin(y * 1.2) * 1.8); zapf = max(0, math.sin(y * 5.1 + samen * 3)) ** 3 * (.5 + .5 * math.sin(z * 2.2 + y))
            t = tief * rand * (.55 + .32 * s + .4 * zapf); V.append((x + t - 3.6 * abs(u) ** 7, y, z)); C.append(farbe * (.82 + .2 * min(1, max(0, .5 + .5 * s))))
    F = []
    for j in range(nz):
        for i in range(ny):
            a = j * (ny + 1) + i; mi = np.mean([V[q] for q in (a, a + 1, a + ny + 1, a + ny + 2)], 0)
            if loch and loch(mi[1], mi[2]): continue
            F += [[a, a + 1, a + ny + 2], [a, a + ny + 2, a + ny + 1]]
    g.dazu(V, F, C)
figur = lambda x, y, z, h, farbe, w=0, arm=0: falten(x, y, z, h, farbe, w, arm, 1.7 * y + z, 1 + int(z) % 2)
S = np.load(os.path.join(TEILE, 'portal.npz')); g.fern = True; g.netz((S['V'], S['F'], S['C'])); g.fern = False                        # Portal der Liebe, schon in Kirchen-Koordinaten
XG = 36.4
g.wand((XG - 2.2, -19.5), (XG - 2.2, 19.5), [(0, 0), (39, 0), (39, 22), (30, 33), (19.5, 46), (9, 33), (0, 22)], [rechteck(16.7, 22.3, .1, 6.6)], ALT * .9, H('#3E4A3C'), 1.6)
RL = np.load(os.path.join(TEILE, 'seiten.npz'))                                                         # Seitenportale und Giebel aus sagrada_relief.py: hier grob, in der Nähe fein
g.fern = True
for k in range(3): g.netz((RL[f'V{k}'] - [.06, 0, 0], RL[f'F{k}'], RL[f'C{k}']))
g.fern = False
def vorn(k, y, z):                                                                                      # vorderster Punkt des Reliefs an einer Stelle
    h, o = RL[f'h{k}'], RL[f'o{k}']; i, j = int((y - o[0]) / .1), int((z - o[1]) / .1); return 37.4 + float(h[min(max(j, 0), len(h) - 1), min(max(i, 0), h.shape[1] - 1)])
FS = H('#F0DCB2'); GRUENSPAN = H('#4F8E78')
def kind(x, y, z, h): falten(x, y, z, h, FS * 1.03, 0, .2, y)
def esel(x, y, z, r, farbe):                                                                            # Blick entlang y in Richtung r
    g.stab((x, y - .75 * r, z + 1.12), (x, y + .6 * r, z + 1.16), .36, .33, 9, farbe, ((.3, .42), (.7, .4)))
    for a in (-.65, .5):
        for b in (-.17, .17): g.stab((x + b, y + a * r, z + 1.0), (x + b * 1.1, y + (a + .06) * r, z), .14, .07, 6, farbe, ((.5, .08),))
    g.stab((x, y + .55 * r, z + 1.25), (x + .06, y + 1.02 * r, z + 1.75), .25, .17, 7, farbe); g.stab((x + .06, y + .95 * r, z + 1.82), (x + .1, y + 1.45 * r, z + 1.5), .19, .1, 7, farbe * 1.04)
    for b in (-.1, .12): g.stab((x + b, y + .95 * r, z + 1.9), (x + b * 1.8, y + .84 * r, z + 2.3), .07, .02, 5, farbe)
    g.stab((x, y - .74 * r, z + 1.3), (x, y - .95 * r, z + .6), .05, .04, 4, farbe)
def posaune(x, y, z, r):                                                                                # Engel mit langer Bronzeposaune
    falten(x, y, z, 2.7, FS, .5 * r, .9, y); fluegel(x - .1, y, z + 1.9, pi, 1.3, FS * .97); g.stab((x + .25, y + .1 * r, z + 2.42), (x + 1.6, y + 3.0 * r, z + 2.9), .045, .06, 6, GRUENSPAN); g.stab((x + 1.6, y + 3.0 * r, z + 2.9), (x + 1.78, y + 3.35 * r, z + 2.95), .07, .22, 8, GRUENSPAN)
def sockel(k, y, z, b=.55): x = vorn(k, y, z) ; g.dreh(x + .1, y, [(.06, z - .75), (.2, z - .6), (.24, z - .42), (b * .8, z - .2), (b, z - .12), (b, z)], 12, ALT * .96); return x + .15
for ym in (-13.4, 13.4): g.wand((XG + 1.5, ym - 2.3), (XG + 1.5, ym + 2.3), lanzette(2.3, 0, 4.6, 6.0), [rechteck(.75, 2.2, .1, 3.5), rechteck(2.4, 3.85, .1, 3.5)] + rosette(2.3, 4.4, .6, 8), ALT * .85, H('#4F7052'), .06)      # Türen, grün wie das bronzene Efeulaub
# Portal der Hoffnung (links): Flucht nach Ägypten, Josef mit dem Kind, der Soldat des Herodes, oben Josef im Boot der Kirche
ym = -13.4; zb = 5.28; xb = 39.15
esel(xb + .35, ym - 3.0, zb, -1, ALT * 1.06); falten(xb + .3, ym - 2.95, zb + 1.0, 1.75, FS, .1, .3, 1, 3); kind(xb + .55, ym - 2.95, zb + 1.75, .7); falten(xb + .55, ym - 1.75, zb + .1, 2.45, FS, .3, .5, 2, 2); falten(xb + .3, ym - 4.55, zb, 2.5, FS, .5, .5, 5)
falten(xb + .3, ym + 3.75, zb, 2.75, FS, -.4, .9, 3); g.stab((xb + .85, ym + 3.6, zb + 2.0), (xb + 1.0, ym + 2.85, zb + 1.1), .035, .02, 4, H('#5C5A55')); falten(xb + .5, ym + 2.45, zb - .75, 2.3, FS, .7, .8, 4, 3); kind(xb + .6, ym + 3.1, zb - .1, .8)
falten(38.6, ym - .3, 6.85, 2.7, FS, .3, .35, 6, 2); kind(38.75, ym + .42, 6.95, 1.75)
for q, z in ((-2.75, 9.9), (2.75, 9.9)): falten(sockel(0, ym + q, z), ym + q, z, 2.3, FS, -.3 * np.sign(q), .4, q, 2 if q < 0 else 1)
def boot(x, y, z):
    n = 12; V, F = [], []
    for i in range(n + 1): t = 2 * i / n - 1; b = .75 * (1 - abs(t) ** 2.4); hh = .95 + .55 * abs(t) ** 3; V += [(x - b, y + 1.75 * t, z + hh), (x, y + 1.55 * t, z), (x + b, y + 1.75 * t, z + hh)]
    for i in range(n): a = 3 * i; F += [[a, a + 1, a + 4], [a, a + 4, a + 3], [a + 1, a + 2, a + 5], [a + 1, a + 5, a + 4], [a, a + 3, a + 5], [a, a + 5, a + 2]]
    g.dazu(V, F, ALT * 1.05)
boot(39.0, ym, 15.35); falten(38.9, ym - .5, 16.0, 2.4, FS, .3, .5, 9, 2); g.stab((39.1, ym + .7, 16.0), (39.1, ym + .7, 19.2), .06, .04, 5, ALT)
# Portal des Glaubens (rechts): Heimsuchung, Jesus in der Werkstatt, Jesus im Tempel, oben die Darstellung im Tempel
ym = 13.4
falten(xb + .3, ym - 3.7, zb, 2.45, FS, .5, .6, 1, 3); falten(xb + .3, ym - 2.75, zb, 2.4, FS, -.5, .55, 2, 3); falten(xb + .2, ym - 4.6, zb, 2.4, FS, .3, .2, 3, 2)
falten(xb + .3, ym + 3.5, zb, 2.5, FS, .3, .9, 4); g.kasten(xb + .6, ym + 2.6, zb, .5, .9, .8, ALT * 1.05); g.stab((xb + .5, ym + 3.2, zb + 1.7), (xb + .5, ym + 2.8, zb + 1.35), .04, .03, 4, ALT2); falten(xb + .2, ym + 4.6, zb, 2.3, FS, -.3, .2, 5)
kind(38.75, ym, 7.6, 2.0); g.dreh(38.75, ym, [(.62, 6.8), (.5, 7.0), (.5, 7.5), (.6, 7.6)], 9, ALT); falten(38.55, ym - .85, 6.9, 2.4, FS, .5, .3, 7, 2); falten(38.55, ym + .85, 6.9, 2.4, FS, -.5, .3, 8, 2)
for q, z in ((-2.75, 9.9), (2.75, 9.9)): falten(sockel(1, ym + q, z), ym + q, z, 2.3, FS, -.3 * np.sign(q), .5, q + 1, 1)
falten(38.8, ym + .1, 15.4, 3.0, FS, .1, .55, 2, 2); kind(39.25, ym + .1, 17.0, .85); falten(38.7, ym - .8, 15.4, 2.6, FS, .4, .2, 4, 3); falten(38.75, ym - 1.45, 15.4, 2.5, FS, .7, .5, 5, 2); falten(39.0, ym + 1.35, 14.75, 2.4, FS, -1.0, .8, 6, 3)
# Giebel: Krönung Marias, davor Engelchor; an den Seiten Engel mit Posaunen
falten(38.9, -.75, 27.2, 2.7, FS, .7, .8, 1, 2); falten(38.9, .75, 26.7, 2.5, FS, -.7, .5, 2, 3); falten(38.6, 1.75, 27.2, 2.4, FS, -.5, .3, 3, 2)
for sg in (1, -1):
    for y, z in ((1.6, 24.0), (3.0, 24.5), (4.4, 25.0)): falten(sockel(2, sg * y, z, .5), sg * y, z, 1.8, FS, -.25 * sg, .8, y * sg)
    posaune(sockel(2, sg * 6.3, 26.2, .6) + .1, sg * 6.3, 26.2, sg); posaune(sockel(0 if sg < 0 else 1, sg * 9.3, 14.6, .6) + .1, sg * 9.3, 14.6, -sg)
for sg in (1, -1): g.dreh(XG - .2, 13.4 * sg, [(.8, 28), (.5, 30.5), (1.1, 31.5), (.1, 34)], 7, NEU, glatt=False)
g.dreh(XG + .6, 0, [(1.1, 40), (1.5, 41), (1.9, 42), (.9, 43)], 9, NEU)                                 # Pelikan-Sockel, darüber die Zypresse mit Tauben und rotem Tau-Kreuz
def zypresse(x, y, z, h, r, n, m):
    V, C = [], []
    for i in range(m + 1):
        t = i / m; rr = r * (math.sin(pi * min(1, .12 + t * .95)) ** .7 if t < .97 else .1)
        for k in range(n): w = 2 * pi * k / n + i * .28; q = rr * (1 + .17 * (1 if (k + i) % 2 else -1)); V.append((x + q * math.cos(w), y + q * math.sin(w), z + h * t)); C.append(ZYP * (.85 + .35 * ((k + i) % 2)))
    g.dazu(V, [t for i in range(m) for k in range(n) for t in ([i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n], [i * n + k, (i + 1) * n + (k + 1) % n, (i + 1) * n + k])], C)
zypresse(XG + .6, 0, 42.4, 14, 2.5, 14, 22)
for k in range(16): w = k * 2.4; t = .1 + .75 * k / 16; r = 2.6 * math.sin(pi * min(1, .12 + t * .95)) ** .7; p = np.array([XG + .6 + r * math.cos(w), r * math.sin(w), 42.4 + 14 * t]); g.kugel(*p, .34, WEISS, 6, 4); g.stab(p, p + [.65 * math.cos(w), .65 * math.sin(w), .3], .2, .03, 4, WEISS)
g.kasten(XG + .6, 0, 56, .5, .5, 2.6, ROT); g.kasten(XG + .6, 0, 58.2, .5, 2.6, .5, ROT); g.stab((XG + .9, 0, 58.6), (XG + .9, 0, 60.2), .3, .1, 6, WEISS)
for z in (47, 53): g.wand((XG - 3, -5), (XG - 3, 5), [(0, z - .5), (10, z - .5), (10, z + 1.4), (5, z + 2.6), (0, z + 1.4)], [oval(2 + 2 * i, z + .4, .55, .55, 8) for i in range(4)], ALT, None, .8)   # Brücken zwischen den Türmen

# ---------- Passionsfassade: sechs schräge Stützen wie Sehnen, Vordach, achtzehn Knochensäulen, Giebel ----------
XP = -36.; g.wand((XP - .2, 19), (XP - .2, -19), [(0, 0), (38, 0), (38, 30), (24, 40), (19, 44), (14, 40), (0, 30)], [rechteck(16.2, 18.6, .1, 6.4), rechteck(19.4, 21.8, .1, 6.4), rechteck(6.4, 9.2, .1, 5.6), rechteck(28.8, 31.6, .1, 5.6)] + rosette(19, 16, 2.6, 12) + [oval(19 + s, 24, 1, 2.2, 8) for s in (-9, -5.5, 5.5, 9)], PASS, lambda u, z: H('#6E6350') if z < 7 else WARM[int(u) % 6] * .7, 1.1)
BRONZE = H('#6B5C40')                                                                                   # Bronzetüren mit Zeilen wie aus einem aufgeschlagenen Buch
for u0, u1, h in ((16.2, 18.6, 6.4), (19.4, 21.8, 6.4), (6.4, 9.2, 5.6), (28.8, 31.6, 5.6)):
    y0, y1 = 19 - u0, 19 - u1; g.wand((XP - .1, y0), (XP - .1, y1), rechteck(0, u1 - u0, .1, h), [], BRONZE)
    for k in range(int((h - .5) / .27)):
        a = y0 - .15
        while a > y1 + .3: l = .16 + .4 * zufall(k, a, u0); b = max(a - l, y1 + .15); g.kasten(XP - .12, (a + b) / 2, .35 + k * .27, .07, a - b, .15, BRONZE * (1.55 if zufall(a, k) > .93 else 1.2)); a = b - .09
VD = [(-3.4, 17.6), (-8.5, 18.8), (-13.5, 22.5)]
for y0, y1 in ((-2.6, -5.0), (2.6, 5.0), (-7.4, -11.2), (7.4, 11.2), (-12.2, -17.6), (12.2, 17.6)):
    ax2 = XP - 11.2 + abs(y1) * .16; g.stab((ax2, y1, 0), (XP - 5.2, y0, 17.6 - abs(y0) * .12), 1.05, .8, 9, PASS, ((.08, .72), (.5, .56), (.9, .62)))
def prisma(y0, y1, x0, x1, z0, z1, zf, farbe):                                                         # flaches Giebeldach über y
    ym = (y0 + y1) / 2; U = [(x0, y0, z0), (x0, ym, zf - (z1 - z0)), (x0, y1, z0)]; O = [(x0, y0, z1), (x0, ym, zf), (x0, y1, z1)]; f = lambda P: [(x1, p[1], p[2]) for p in P]; U2, O2 = f(U), f(O)
    for i in (0, 1): g.viereck(O[i], O[i + 1], O2[i + 1], O2[i], farbe); g.viereck(U[i + 1], U[i], U2[i], U2[i + 1], farbe * .85); g.viereck(U[i], O[i], O[i + 1], U[i + 1], farbe); g.viereck(O2[i], U2[i], U2[i + 1], O2[i + 1], farbe)
prisma(-14.6, 14.6, XP - 7.2, XP, 15.6, 17.2, 21.4, PASS * 1.02)
for k in range(18):                                                                                     # Säulen aus Knochen, zur Mitte höher
    y = -13.6 + 1.6 * k; zf = 17.3 + 4.1 * (1 - abs(y) / 14.6); zo = 26 + 10.5 * (1 - abs(y) / 14.6); g.stab((XP - 5.4, y, zf), (XP - 5.4, y, zo), .5, .52, 7, PASS * 1.03, ((.12, .3), (.5, .24), (.88, .3)))
prisma(-15.2, 15.2, XP - 7, XP + .5, 25.6, 27.2, 38.4, PASS * 1.02)
for k in range(17): y = -13.6 + 1.7 * k; z = 27.2 + 11.2 * (1 - abs(y) / 15.2); g.stab((XP - 6.6, y, z - .2), (XP - 6.9, y, z + 1.9 + .9 * (1 - abs(y) / 15)), .45, .08, 5, PASS * 1.05, ((.5, .5),))
g.kasten(XP - 3.4, 0, 38.2, .7, .9, 7.4, KREUZ); g.kasten(XP - 3.4, 0, 42.4, .7, 5, .9, KREUZ)              # Kreuz auf dem Giebel
kantig = lambda x, y, z, h, farbe, w=pi, geb=0: falten(x, y, z, h * 1.08, farbe, w + .5 * math.sin(3 * y + z), .2 + .6 * zufall(y, z), 2.3 * y + z, 1 + int(3 * zufall(z, y)), True, geb * 1.6)      # Figuren von Subirachs: harte Kanten, eckige Köpfe
FP = H('#C8BBA0'); xf = XP - 1.9
for y, z, h, geb in ((-10.4, 1.2, 2.3, 0), (-9.4, 1.2, 2.2, .06), (-11.6, 1.2, 2.2, 0), (0, .9, 2.6, .08), (9.6, 1.2, 2.3, .05), (10.8, 1.2, 2.3, 0), (12, 1.2, 2.1, .1), (-6, 7.6, 2.2, 0), (-4.8, 7.6, 2.2, .05), (-7.2, 7.6, 2.2, 0), (-1.3, 7.8, 2.3, .08), (0, 7.8, 2.6, 0), (1.3, 7.8, 2.3, .05), (6, 7.6, 2.2, .07), (7.3, 7.6, 2.2, 0), (8.6, 7.6, 2.2, 0), (-3, 11.9, 2, .1), (3, 11.9, 2, .06), (4.4, 11.9, 2, 0)): kantig(xf - (3.4 if abs(y) > 4.5 else 0), y, z, h, FP, pi, geb)
for y, b, z in ((-10.5, 5, .7), (10.8, 5, .7), (-6, 5, 7.1), (0, 4.6, 7.3), (7.3, 5, 7.1), (3.6, 4, 11.4), (-3, 2.6, 11.4)): g.kasten(xf + .4 - (3.4 if abs(y) > 4.5 else 0), y, z, 2.4, b, .5, PASS * .97)
g.stab((xf, 0, 12.4), (xf, 0, 15.6), .22, .22, 4, H('#6A4A38')); g.stab((xf, -1.6, 14.7), (xf, 1.6, 14.7), .2, .2, 4, H('#6A4A38')); g.stab((xf - .3, 0, 12.6), (xf - .3, 0, 14.8), .26, .34, 6, FP * 1.06); g.kugel(xf - .4, 0, 15.1, .28, FP * 1.08, 6, 4); g.stab((xf - .3, -1.4, 14.7), (xf - .3, 1.4, 14.7), .12, .12, 5, FP * 1.06)   # Kreuzigung
g.kasten(XP + 1.4, 0, 58, 1.6, 11, 1.2, PASS); figur(XP + .5, 0, 59.2, 4.4, GOLD, pi, 0)                 # Brücke mit dem goldenen Auferstandenen
for sg in (1, -1): g.kasten(XP + .8, sg * 10.6, 40, 3, 1.2, 2, PASS)

# ---------- Platz und Stufen ----------
PL = H('#CBBFA8')
for x, y, a, b, h in ((41, 0, 9, 42, .12), (41, 0, 6, 20, .3), (-45, 0, 14, 40, .35), (-42, 0, 8, 34, .7)): g.kasten(x, y, -4, a, b, 4 + h, PL)
g.kasten(0, 0, -6, 74, 106, 6.04, PL * .97); g.kasten(-32, 42.7, -6.1, 26, 26, 6.17, PL * .97)
V, F, C, M = g.fertig(); np.savez_compressed(AUS, V=V, F=F, C=np.clip(C, 0, 255), M=M); print(len(V), 'Punkte', len(F), 'Dreiecke', V.min(0).round(1), V.max(0).round(1))
