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
SPITZE = np.load(os.path.join(TEILE, 'spitze.npz')); SPITZE = (SPITZE['V'], SPITZE['F'], SPITZE['C'])     # Höhe 1, Mitte 0
def glockenturm(x, y, hoch, stein, rippe, fuss=0, dreh=0):
    hs = 25.; z1 = hoch - hs; R = lambda z: 3.75 - .1 * max(0, z - 20) / 20 if z < 40 else 3.65 - 1.75 * ((z - 40) / (z1 - 40)) ** 1.7   # Umriss: unten gerade, oben paraboloid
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
    g.netz(SPITZE, lambda V: V * hs * np.array([1.05, 1.05, 1]) @ np.array([[math.cos(dreh), math.sin(dreh), 0], [-math.sin(dreh), math.cos(dreh), 0], [0, 0, 1]]) + [x, y, z1 + .2])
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
J = 7.5; YJ = [-54 + J * k for k in range(6)]
gross = lambda L: [lanzette(L / 2 - 1.55, 4.5, 1.5, 6.2), lanzette(L / 2 + 1.55, 4.5, 1.5, 6.2), oval(L / 2, 12.2, .95, .95, 10)] + rosette(L / 2, 25.2, 2.3, 10) + [lanzette(L / 2 + q, 15, 1.15, 6.6) for q in (-1.9, 0, 1.9)] + [oval(L / 2, 30.6, .7, 1.1, 8)]
hochsch = lambda L: rosette(L / 2, 53.6, 2.5, 12) + [lanzette(L / 2 + q, 46.6, 1.0, 3.6) for q in (-1.7, 0, 1.7)] + [oval(L / 2, 59.4, .75, 1.3, 8)]
for sg in (1, -1):
    for k in range(5):
        y0, y1 = YJ[k], YJ[k + 1]; xa = 22.5 * sg; a, b = ((xa, y0), (xa, y1)) if sg > 0 else ((xa, y1), (xa, y0)); a2 = [(p[0], p[1]) for p in (a, b)]
        giebelwand(a2[0], a2[1], 0, 30, 35.5, gross, NEU, glas(sg), k + (0 if sg > 0 else 3)); dachkeil(a2[0], a2[1], 9.5, 30, 35.5, NEU * .93)
        xh = 9.2 * sg; a3 = ((xh, y0), (xh, y1)) if sg > 0 else ((xh, y1), (xh, y0)); giebelwand(a3[0], a3[1], 34, 58, 64, hochsch, NEU, glas(sg)); dachkeil(a3[0], a3[1], 9.2, 58, 64, NEU * .95)
        for yy in ([y0] if k else [y0 + .2]) + ([y1 - .2] if k == 4 else []):                          # Strebepfeiler mit Fialen, Strebebögen
            g.kasten(xa + .5 * sg, yy, 0, 1.7, 1.1, 33, NEU2, keil=.8); g.dreh(xa + .5 * sg, yy, [(.75, 33), (.5, 36), (.75, 36.6), (.08, 41)], 6, NEU, glatt=False)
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
def figur(x, y, z, h, farbe, w=0, arm=0):                                                               # Gewandfigur mit Kopf, Blick nach w
    c, s = math.cos(w), math.sin(w); g.dreh(x, y, [(.23 * h, z), (.17 * h, z + .45 * h), (.2 * h, z + .72 * h), (.07 * h, z + .83 * h)], 7, farbe, w, rx=.85); g.kugel(x + c * .03 * h, y + s * .03 * h, z + .91 * h, .085 * h, farbe * 1.04, 7, 5)
    for sg in (1, -1): g.stab((x - s * .17 * h * sg, y + c * .17 * h * sg, z + .72 * h), (x + c * .2 * h - s * .1 * h * sg, y + s * .2 * h + c * .1 * h * sg, z + (.52 + arm * .3) * h), .05 * h, .035 * h, 5, farbe)
S = np.load(os.path.join(TEILE, 'portal.npz')); g.fern = True; g.netz((S['V'], S['F'], S['C'])); g.fern = False                        # Portal der Liebe, schon in Kirchen-Koordinaten
XG = 36.4
g.wand((XG - 2.2, -19.5), (XG - 2.2, 19.5), [(0, 0), (39, 0), (39, 22), (30, 33), (19.5, 46), (9, 33), (0, 22)], [rechteck(16.7, 22.3, .1, 6.6)], ALT * .9, H('#3E4A3C'), 1.6)
for sg, samen in ((1, 1.7), (-1, 4.2)):                                                                 # Portal des Glaubens und Portal der Hoffnung
    ym = 13.4 * sg; tropfstein(ym - 5.2, ym + 5.2, 0, 15, 29, XG + 1.35, 2.4, 34, 62, ALT, samen, lambda y, z: abs(y - ym) < 1.95 * (1 if z < 5.6 else max(0, 1 - (z - 5.6) / 3.2)) and z < 8.8)
    g.wand((XG + 1.42, ym - 2.6), (XG + 1.42, ym + 2.6), lanzette(2.6, 0, 5, 9.4), [rechteck(1.0, 2.35, .1, 4.8), rechteck(2.85, 4.2, .1, 4.8)] + rosette(2.6, 6.6, .95, 8), ALT * .92, H('#39463A'), .06)
    for q, z, h in ((-3.3, 6, 2.6), (3.3, 6, 2.6), (-1.1, 9.6, 2.5), (1.1, 9.6, 2.5), (0, 13.6, 2.4), (-2.6, 11.2, 2), (2.6, 11.2, 2), (0, 18.2, 2)): figur(XG + 3.5, ym + q, z, h, NEU * .98, 0, zufall(q, z)); g.dreh(XG + 3.4, ym + q, [(.3, z - .8), (.75, z - .1), (.75, z)], 7, ALT)
    for q in (-2.7, 2.7): g.stab((XG + 3.2, ym + q, 0), (XG + 3.2, ym + q, 6.2), .42, .36, 8, ALT2, ((.06, .55), (.12, .4), (.92, .4), (.97, .6)))
    g.dreh(XG - .2, ym, [(.8, 28), (.5, 30.5), (1.1, 31.5), (.1, 34)], 7, NEU, glatt=False)
tropfstein(-7.8, 7.8, 22.6, 27, 42, XG + 1.2, 2.6, 44, 52, ALT, 2.9)
for sg in (1, -1):
    for k in range(4): figur(XG + 3.3, sg * (1.9 + .3 * k), 26.5 + 0 * k + k * 2.2, 1.7, NEU, 0, 1)      # Engelchor
figur(XG + 3.4, -.8, 31.5, 2.6, NEU, .5); figur(XG + 3.4, .9, 31.5, 2.5, NEU, -.5)                      # Krönung Marias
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
def kantig(x, y, z, h, farbe, w=pi, geb=0):                                                             # Figuren von Subirachs: harte Kanten, eckige Köpfe
    c, s = math.cos(w), math.sin(w); g.kasten(x, y, z, .34 * h, .42 * h, .5 * h, farbe, w, .82); g.kasten(x + c * geb * h, y + s * geb * h, z + .48 * h, .3 * h, .46 * h, .32 * h, farbe * 1.03, w, .7); g.kasten(x + c * geb * 1.6 * h, y + s * geb * 1.6 * h, z + .8 * h, .17 * h, .16 * h, .2 * h, farbe * 1.06, w, .85)
    for sg in (1, -1): g.stab((x - s * .23 * h * sg, y + c * .23 * h * sg, z + .74 * h), (x + c * .16 * h - s * .2 * h * sg, y + s * .16 * h + c * .2 * h * sg, z + .4 * h), .06 * h, .05 * h, 4, farbe, glatt=False)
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
