# Die beiden bronzenen Reiter vor der Sacré-Cœur (Hippolyte Lefebvre, 1927) als eigene Skulptur: weich verschmolzene Grundkörper, Haltung und Umriss nach freien Fotos (Quellen in stadt.json).
# Aufruf: python3 reiter.py <ausgabeordner>  ->  jeanne.obj, louis.obj (Meter; x nach vorn, y hoch, z zur rechten Seite des Reiters), Farbe je Punkt
import sys
import numpy as np
from skimage.measure import marching_cubes
SCHRITT = float(sys.argv[2]) if len(sys.argv) > 2 else .022
A = lambda *p: np.array(p, float)

class Form:
    def __init__(s, lo, hi):
        s.lo = A(*lo); n = np.ceil((A(*hi) - s.lo) / SCHRITT).astype(int)
        s.x, s.y, s.z = (np.arange(k, dtype=np.float32) * SCHRITT + a for k, a in zip(n, lo)); s.X, s.Y, s.Z = np.meshgrid(s.x, s.y, s.z, indexing="ij"); s.d = np.full(n, 9., np.float32)
    def dazu(s, d, k=.06, ziel=None):      # weich vereinigen, k = Breite der Kehle
        a = s.d if ziel is None else ziel; h = np.clip(.5 + .5 * (a - d) / max(k, 1e-4), 0, 1); r = a * (1 - h) + d * h - k * h * (1 - h)
        if ziel is None: s.d = r
        return r
    def kegel(s, a, b, ra, rb, fz=1.):      # Schlauchstück mit zwei Radien; fz < 1 drückt es in z flach
        a, b = A(*a), A(*b); v = b - a; px, py, pz = s.X - a[0], s.Y - a[1], s.Z - a[2]; t = np.clip((px * v[0] + py * v[1] + pz * v[2]) / max(v @ v, 1e-9), 0, 1)
        q = np.sqrt((px - t * v[0]) ** 2 + (py - t * v[1]) ** 2 + ((pz - t * v[2]) / fz) ** 2); return ((q - (ra + (rb - ra) * t)) * min(fz, 1)).astype(np.float32)
    def ei(s, m, r):
        q = np.sqrt(((s.X - m[0]) / r[0]) ** 2 + ((s.Y - m[1]) / r[1]) ** 2 + ((s.Z - m[2]) / r[2]) ** 2); return ((q - 1) * min(r)).astype(np.float32)
    def zug(s, P, k=.05, fz=1., in_=None):
        d = None
        for (a, ra), (b, rb) in zip(P, P[1:]): e = s.kegel(a, b, ra, rb, fz); d = e if d is None else s.dazu(e, .02, d)
        s.dazu(d, k); return d

def hand(f, m, achse):      # Faust um einen Griff
    m, a = A(*m), A(*achse); q = A(0, 0, 1) if abs(a[2]) < .5 else A(0, 1, 0); n = np.cross(a, q)
    for i in range(4): p = m + a * (i - 1.5) * .038; f.zug([(p - q * .06 - n * .01, .021), (p + n * .062 - q * .02, .023), (p + n * .055 + q * .045, .021), (p + q * .07, .018)], .006)
    f.zug([(m - a * .06 - q * .05, .026), (m + a * .03 - n * .055, .022)], .01)
def gesicht(f, c):
    for z in (-1, 1):
        f.d = np.maximum(f.d, -f.ei(c + A(.16, .012, z * .056), (.045, .026, .036))); f.dazu(f.ei(c + A(.118, .008, z * .055), (.025, .017, .024)), .004); f.dazu(f.kegel(c + A(.148, .05, z * .02), c + A(.125, .05, z * .09), .014, .012), .012); f.dazu(f.ei(c + A(.105, -.055, z * .065), (.04, .035, .035)), .02)
    f.dazu(f.kegel(c + A(.145, .045, 0), c + A(.196, -.045, 0), .014, .024), .012); f.dazu(f.kegel(c + A(.142, -.092, -.032), c + A(.142, -.092, .032), .012, .012), .005); f.dazu(f.kegel(c + A(.138, -.118, -.026), c + A(.138, -.118, .026), .014, .014), .005); f.dazu(f.ei(c + A(.12, -.165, 0), (.04, .035, .04)), .02)

def pferd(f, hals, kopf, beine, schweif):
    d = f.ei((-.98, 2.02, 0), (.66, .56, .5)); d = f.dazu(f.ei((-.1, 1.96, 0), (.95, .55, .51)), .2, d); d = f.dazu(f.ei((.86, 2.06, 0), (.56, .62, .47)), .2, d); d = f.dazu(f.ei((1.18, 2.02, 0), (.3, .4, .36)), .15, d)
    for z in (-.17, .17): d = f.dazu(f.ei((1.22, 1.88, z), (.25, .3, .19)), .08, d)
    f.d = d; rumpf = d.copy()
    n = f.zug(hals, .16, .62); f.zug(kopf[:3], .06, .72); m = kopf[2][0]
    f.dazu(f.ei((kopf[0][0][0] + .06, kopf[0][0][1] - .1, 0), (.2, .24, .14)), .08)                          # Ganaschen
    f.dazu(f.kegel((m[0] - .06, m[1] - .02, 0), (m[0] - .16, m[1] + .02, 0), .06, .09), .03)                    # Unterkiefer
    for z in (-1, 1):
        o = kopf[0][0]; f.dazu(f.kegel((o[0] - .03, o[1] + .14, z * .09), (o[0] + .03, o[1] + .43, z * .13), .07, .014), .02); f.d = np.maximum(f.d, -f.ei((o[0] + .06, o[1] + .24, z * .115), (.03, .09, .022)))
        a, b = kopf[0][0], kopf[1][0]; q = A(*a) * .55 + A(*b) * .45; f.dazu(f.ei((q[0] + .05, q[1] + .04, z * .135), (.05, .035, .03)), .02); f.d = np.maximum(f.d, -f.ei((m[0] + .06, m[1] + .02, z * .07), (.03, .028, .03)))
    for P in beine:
        f.zug(P[:-1], .07); h = P[-1][0]; v = P[-2][0]; f.dazu(f.kegel(v, (h[0] - .02, .13, h[2]), .085, .1), .04); q = np.hypot(f.X - h[0], f.Z - h[2]); f.dazu(np.maximum(q - (.155 - .3 * np.clip(f.Y, 0, .2)), np.maximum(f.Y - .17, -f.Y)).astype(np.float32), .015)
        k = P[-3][0]; f.dazu(f.ei(k, (.13, .14, .12)), .05)
    s = f.zug(schweif, .06); f.d = np.where(s < .06, f.d + .014 * np.sin(38 * (f.Z + .4 * f.X) + 9 * f.Y), f.d)
    # Mähne: Strähnen entlang des Halskamms, fallen nach rechts
    for i in range(16):
        t = i / 15; a = A(*hals[0][0]) * (1 - t) + A(*hals[-1][0]) * t; r = hals[0][1] * (1 - t) + hals[-1][1] * t; v = A(*hals[-1][0]) - A(*hals[0][0]); nr = A(-v[1], v[0], 0) / np.hypot(v[0], v[1]); g = a + nr * r * (1.02 - .25 * np.sin(np.pi * t))
        b = .62 * r
        for z in (-1, 1):
            w = .06 * np.sin(5.1 * i + z); f.zug([(g + nr * .03, .055), (g - nr * r * .42 + A(-.02 + w * .5, -.05, z * b * .9), .05), (g - nr * r * (.95 + w * 2) + A(-.05 + w, -.13, z * b * 1.08), .012)], .012)
    return rumpf, n

def band(f, koerper, wo, dick=.035, k=.012):      # aufgelegtes Band: Hülle um einen Körper, nur wo die Bedingung stimmt (Abstand, negativ = innen)
    f.dazu(np.maximum(koerper - dick, wo).astype(np.float32), k)

def gewand(f, m, y0, y1, r0, r1, falten, tiefe, vor=0., k=.05, zacken=0., fz=1., unten=None):      # Rock oder Mantel: Kegelmantel mit Falten; r = (x, z)-Halbmesser oben/unten
    t = np.clip((y1 - f.Y) / (y1 - y0), 0, 1); cx = m[0] + vor * t; w = np.arctan2(f.Z - m[1], f.X - cx); a = r0[0] + (r1[0] - r0[0]) * t; b = r0[1] + (r1[1] - r0[1]) * t
    q = np.sqrt(((f.X - cx) / a) ** 2 + ((f.Z - m[1]) / b) ** 2); fa = tiefe * t * (np.sin(falten * w) + .5 * np.sin(falten * 1.7 * w + 1.3 + 3 * t)); d = (q - 1) * np.minimum(a, b) + fa
    saum = y0 + zacken * np.abs(np.sin(falten * 1.5 * w)); d = np.maximum(d, np.maximum(saum - f.Y, f.Y - y1)); f.dazu(d.astype(np.float32), k); return d

def jeanne():
    f = Form((-2., 0, -1.05), (2.5, 5.85, 1.05))
    H = [((.95, 2.45, 0), .5), ((1.22, 2.92, 0), .4), ((1.45, 3.25, 0), .31), ((1.66, 3.42, 0), .23)]; K = [((1.72, 3.36, 0), .23), ((1.92, 3.0, 0), .165), ((2.08, 2.66, 0), .125)]
    B = [[((.72, 1.72, .27), .27), ((.58, 1.2, .29), .15), ((.42, .7, .29), .1), ((.24, .3, .29), .07), ((.34, 0, .29), 0)], [((1.0, 1.72, -.27), .27), ((1.06, 1.15, -.29), .145), ((1.03, .66, -.29), .1), ((.98, .28, -.29), .07), ((1.1, 0, -.29), 0)],
         [((-1.1, 1.86, .2), .36), ((-1.1, 1.28, .27), .2), ((-1.36, .8, .29), .115), ((-1.16, .3, .28), .078), ((-1.06, 0, .28), 0)], [((-1.0, 1.86, -.2), .36), ((-.88, 1.32, -.27), .2), ((-1.16, .82, -.29), .115), ((-1.42, .36, -.28), .078), ((-1.42, 0, -.28), 0)]]
    R, hals = pferd(f, H, K, B, [((-1.42, 2.35, 0), .12), ((-1.66, 2.25, 0), .14), ((-1.82, 1.85, .02), .16), ((-1.78, 1.45, .03), .12), ((-1.66, 1.2, .02), .04)])
    # Geschirr: Brustblatt mit Zacken und Lilie, Decke auf der Kruppe, Halsband, Zaum
    s = f.X * .8 + f.Y * .6; band(f, R, np.maximum(np.maximum(1.72 - f.X * .55 - f.Y * .8 + .55, 0) * 0 + np.abs(f.Y - 2.32 + .32 * (f.X - .4)) - .1 - .03 * np.abs(np.sin(9 * np.arctan2(f.Z, f.X - .8))), .3 - f.X), .045)
    band(f, R, np.maximum(np.abs(f.Y - 1.98 - .06 * np.sin(1)) - .035, f.X + .45), .035); band(f, R, np.maximum(np.maximum(1.94 + .07 * np.abs(np.sin(7 * f.X)) - f.Y, f.X + .4), -1.5 - f.X), .028); band(f, hals, np.abs((f.X - 1.28) * .45 + (f.Y - 2.8) * -.9) - .06 - .03 * np.abs(np.sin(8 * np.arctan2(f.Z, f.X - 1.2))), .05)
    f.dazu(f.kegel((1.52, 2.3, 0), (1.5, 2.02, 0), .035, .02), .01); [f.dazu(f.kegel((1.52, 2.1, 0), (1.54, 2.26, z * .11), .02, .03), .01) for z in (-1, 1)]
    for z in (-1, 1): f.zug([((1.7, 3.5, z * .15), .02), ((1.94, 3.05, z * .15), .02), ((2.02, 2.76, z * .12), .025)], .01); f.dazu(f.kegel((1.94, 2.98, 0), (1.94, 2.98, z * .15), .03, .025), .01)
    # Sattel, Reiterin
    f.zug([((-.42, 2.62, -.2), .1), ((-.46, 2.82, 0), .09), ((-.42, 2.62, .2), .1)], .05); f.dazu(f.ei((-.02, 2.5, 0), (.42, .16, .5)), .08)
    f.dazu(f.ei((0, 2.78, 0), (.27, .27, .3)), .06); f.dazu(f.kegel((0, 2.85, 0), (.03, 3.3, 0), .2, .27, 1.05), .08); f.dazu(f.ei((.06, 3.36, 0), (.25, .3, .32)), .08); f.dazu(f.kegel((.09, 3.6, 0), (.13, 3.86, 0), .1, .09), .05)
    for z in (-1, 1): f.zug([((.02, 2.72, z * .22), .2), ((.34, 2.42, z * .5), .15), ((.12, 1.94, z * .6), .105), ((.05, 1.72, z * .62), .075)], .05); f.zug([((0, 1.66, z * .62), .075), ((.3, 1.62, z * .66), .045)], .03); f.dazu(f.ei((.35, 2.42, z * .52), (.13, .13, .12)), .03); f.zug([((.1, 1.55, z * .55), .025), ((.1, 1.55, z * .72), .025), ((.08, 1.95, z * .68), .015)], .01)
    gewand(f, (-.06, 0), 1.74, 3.0, (.25, .28), (.5, .76), 11, .055, -.04, .025, .08); gewand(f, (.02, 0), 2.62, 3.02, (.25, .28), (.4, .46), 9, .03, .02, .02, .05)
    # Umhang im Rücken
    q = f.zug([((-.12, 3.62, 0), .16), ((-.32, 3.1, 0), .16), ((-.5, 2.6, 0), .14)], .06, 2.2); f.d = np.where((q < .05) & (f.X < -.12), f.d + .016 * np.sin(26 * f.Z), f.d)
    # rechter Arm mit Schwert, gezackte Ärmel; linker Arm mit Zügel
    f.zug([((.02, 3.58, .3), .13), ((.1, 3.86, .55), .1), ((.14, 4.0, .6), .085)], .05); f.zug([((.13, 3.98, .6), .088), ((.36, 4.36, .58), .06)], .02); f.dazu(f.ei((.4, 4.44, .57), (.08, .085, .075)), .02); gw = f.kegel((.0, 3.56, .34), (-.12, 3.34, .58), .1, .2); f.dazu(np.maximum(gw, 3.24 + .06 * np.abs(np.sin(14 * f.Z)) - f.Y).astype(np.float32), .04)
    f.dazu(f.kegel((.4, 4.25, .57), (.4, 4.62, .57), .026, .026), .01); f.dazu(f.ei((.4, 4.22, .57), (.05, .05, .05)), .01); f.dazu(f.kegel((.2, 4.6, .57), (.6, 4.58, .57), .028, .028), .01); f.zug([((.4, 4.6, .57), .046), ((.42, 5.3, .57), .034), ((.43, 5.76, .57), .014)], .01, .6)
    f.zug([((.02, 3.56, -.3), .13), ((.12, 3.2, -.5), .1), ((.16, 3.12, -.52), .09)], .05); f.zug([((.16, 3.12, -.52), .09), ((.52, 3.3, -.46), .06)], .02); f.dazu(f.ei((.6, 3.34, -.45), (.085, .075, .07)), .02); f.zug([((.6, 3.42, -.45), .03), ((.86, 3.2, -.35), .03), ((1.4, 2.8, -.36), .03), ((1.98, 2.78, -.13), .022)], .01); f.zug([((.6, 3.3, -.45), .03), ((1.1, 2.72, .1), .03), ((1.5, 2.72, .33), .03), ((1.98, 2.78, .13), .022)], .01)
    hand(f, (.4, 4.44, .57), (0, 1, 0)); hand(f, (.61, 3.35, -.45), (.7, 0, .7))
    # Kopf: Gesicht, Haar, Helm mit Lorbeer
    c = A(.17, 4.02, 0); f.dazu(f.ei(c, (.155, .19, .135)), .03); f.dazu(f.ei(c + A(.05, -.12, 0), (.1, .09, .085)), .04); gesicht(f, c)
    for z in (-1, 1): f.dazu(f.ei(c + A(-.03, -.08, z * .12), (.1, .17, .05)), .03)
    hl = np.maximum(f.ei(c + A(-.02, .07, 0), (.205, .2, .175)), c[1] + .06 - f.Y - .25 * (c[0] - f.X)); f.dazu(hl.astype(np.float32), .015); f.dazu(f.kegel(c + A(.05, .19, 0), c + A(.24, .14, 0), .05, .02), .03)
    for i in range(26):
        w = 2 * np.pi * i / 26; p = c + A(.2 * np.cos(w) - .02, .1 + .02 * (i % 2), .18 * np.sin(w)); q = p + A(.07 * np.cos(w) - .03, .11, .08 * np.sin(w)); f.dazu(f.kegel(p, q, .03, .008), .008)
    return f

def louis():
    f = Form((-2., 0, -1.05), (2.4, 5.6, 1.05))
    H = [((.95, 2.45, 0), .5), ((1.15, 2.95, 0), .4), ((1.3, 3.32, 0), .31), ((1.48, 3.52, 0), .23)]; K = [((1.54, 3.46, 0), .23), ((1.72, 3.1, 0), .165), ((1.86, 2.78, 0), .125)]
    B = [[((.86, 1.72, .27), .27), ((.84, 1.18, .29), .15), ((.86, .68, .29), .1), ((.84, .29, .29), .07), ((.94, 0, .29), 0)], [((.98, 1.72, -.27), .27), ((1.04, 1.16, -.29), .145), ((1.08, .67, -.29), .1), ((1.06, .28, -.29), .07), ((1.16, 0, -.29), 0)],
         [((-1.08, 1.86, .2), .36), ((-1.02, 1.3, .27), .2), ((-1.28, .8, .29), .115), ((-1.2, .32, .28), .078), ((-1.12, 0, .28), 0)], [((-1.0, 1.86, -.2), .36), ((-.88, 1.3, -.27), .2), ((-1.08, .8, -.29), .115), ((-.98, .32, -.28), .078), ((-.9, 0, -.28), 0)]]
    R, hals = pferd(f, H, K, B, [((-1.4, 2.38, 0), .13), ((-1.62, 2.36, 0), .15), ((-1.76, 1.95, 0), .17), ((-1.72, 1.5, 0), .13), ((-1.6, 1.15, 0), .05)])
    # Satteldecke mit Saum und Quasten, Brustriemen, Zaum
    band(f, R, np.maximum(np.maximum(1.9 + .025 * np.sin(22 * f.X) - f.Y, f.X - .45), -1.45 - f.X), .03); band(f, R, np.maximum(np.maximum(np.abs(f.Y - 2.02) - .03, f.X - .45), -1.45 - f.X), .045); band(f, R, np.maximum(np.maximum(np.abs(f.Y - 1.93) - .025, f.X - .45), -1.45 - f.X), .045)
    band(f, R, np.maximum(np.abs(f.Y - 2.3 + .2 * (f.X - .4)) - .09, .4 - f.X), .04); band(f, hals, np.abs((f.X - 1.2) * .4 + (f.Y - 2.85) * -.9) - .07, .04)
    for i in range(7):
        w = -1.2 + i * .4; r = A(1.0 + .52 * np.cos(w), 2.0, .5 * np.sin(w)); f.dazu(f.kegel(r, r - A(0, .22, 0), .022, .035), .01)
    for z in (-1, 1): f.zug([((1.52, 3.6, z * .15), .02), ((1.74, 3.14, z * .15), .02), ((1.82, 2.88, z * .12), .025)], .01); f.dazu(f.kegel((1.74, 3.08, 0), (1.74, 3.08, z * .15), .03, .025), .01); f.zug([((.6, 2.95, z * .1), .03), ((1.1, 2.86, z * .36), .035), ((1.5, 2.8, z * .3), .035), ((1.8, 2.88, z * .12), .025)], .01)
    f.dazu(f.ei((-.05, 2.5, 0), (.44, .18, .5)), .08)
    # König: Gewand bis zu den Füßen, Mantel, Haube und Bart
    f.dazu(f.kegel((-.05, 2.75, 0), (0, 3.3, 0), .26, .3, 1.1), .06); f.dazu(f.ei((.02, 3.4, 0), (.27, .3, .34)), .08)
    for z in (-1, 1): f.zug([((0, 2.7, z * .25), .24), ((.3, 2.5, z * .5), .2), ((.14, 2.0, z * .6), .16), ((.1, 1.72, z * .62), .14)], .05); f.zug([((.08, 1.66, z * .62), .075), ((.36, 1.6, z * .66), .05)], .03)
    gewand(f, (.02, 0), 1.72, 2.95, (.27, .3), (.42, .74), 13, .04, .08, .03, .0); w = np.arctan2(f.Z, f.X); band(f, f.kegel((-.05, 2.75, 0), (0, 3.3, 0), .26, .3, 1.1), np.abs(f.Y - 2.92) - .035, .05)
    q = f.zug([((-.1, 3.66, 0), .2), ((-.34, 3.2, 0), .22), ((-.62, 2.74, 0), .2), ((-.86, 2.6, 0), .1)], .05, 2.); f.d = np.where((q < .06) & (f.X < -.1), f.d + .02 * np.sin(20 * f.Z + 2 * f.Y), f.d); f.dazu(f.ei((.02, 3.62, 0), (.26, .13, .36)), .05)
    f.zug([((0, 3.56, .32), .15), ((-.06, 3.86, .52), .12), ((-.06, 4.02, .55), .1)], .05); f.zug([((-.06, 4.0, .55), .1), ((.02, 4.42, .54), .066)], .02); f.dazu(f.ei((.03, 4.52, .54), (.08, .09, .075)), .02); f.dazu(f.kegel((-.05, 3.86, .53), (-.14, 3.36, .46), .11, .15, .6), .03)
    f.dazu(f.kegel((.04, 3.5, .56), (.03, 5.3, .54), .024, .024), .01); f.dazu(f.kegel((-.17, 4.98, .54), (.23, 4.98, .54), .03, .03), .01); [f.dazu(f.ei(p, (.05, .05, .045)), .01) for p in ((-.18, 4.98, .54), (.24, 4.98, .54), (.03, 5.32, .54))]
    f.zug([((.02, 3.54, -.32), .15), ((.2, 3.16, -.5), .11), ((.24, 3.1, -.5), .1)], .05); f.zug([((.24, 3.1, -.5), .1), ((.58, 3.3, -.4), .062)], .02); f.dazu(f.ei((.64, 3.35, -.39), (.085, .075, .07)), .02)
    for i in range(22):                                                                                          # Dornenkrone
        w = 2 * np.pi * i / 22; p = A(.7 + .05 * np.sin(w), 3.55 + .17 * np.sin(w), -.4 + .17 * np.cos(w)); f.dazu(f.ei(p, (.035, .035, .035)), .02); f.dazu(f.kegel(p, p + A(.02 * (-1) ** i, .075 * np.sin(w), .075 * np.cos(w)), .014, .004), .004)
    c = A(.12, 4.02, 0); f.dazu(f.ei(c, (.155, .19, .135)), .03); f.dazu(f.kegel(c + A(.08, -.1, 0), c + A(.13, -.3, 0), .1, .035), .04); gesicht(f, c); [f.zug([(c + A(.165, -.072, z * .01), .018), (c + A(.13, -.1, z * .075), .012)], .008) for z in (-1, 1)]; [f.zug([(c + A(.12, -.13, z * .02), .03), (c + A(.15 - .01 * z * z, -.3, z * .022), .008)], .008) for z in (-2, -1, 0, 1, 2)]; hand(f, (.03, 4.52, .54), (0, 1, 0)); hand(f, (.66, 3.37, -.4), (0, .3, .95))
    for z in (-1, 1): f.dazu(f.ei(c + A(-.04, -.08, z * .12), (.12, .2, .055)), .03)
    hl = np.maximum(f.ei(c + A(-.03, .06, 0), (.21, .22, .185)), c[1] + .05 - f.Y - .3 * (c[0] - f.X)); f.dazu(hl.astype(np.float32), .015); f.d = np.where(np.abs(f.ei(c + A(-.03, .06, 0), (.21, .22, .185))) < .05, f.d, f.d); band(f, f.ei(c + A(-.03, .06, 0), (.21, .22, .185)), np.abs(f.Y - c[1] - .07) - .025, .02); f.dazu(f.kegel(c + A(-.05, -.18, 0), (0, 3.62, 0), .15, .19), .05)
    return f

def fertig(f, name, ziel):
    f.dazu(np.maximum(np.maximum(np.abs(f.X + .12) - 1.62, np.abs(f.Z) - .62), np.abs(f.Y - .02) - .05).astype(np.float32), .01)      # Bronzeplatte
    d = np.pad(f.d, 1, constant_values=1.); V, F, N, _ = marching_cubes(d, 0., spacing=(SCHRITT,) * 3); V = V - SCHRITT + f.lo
    from scipy import ndimage as ni
    g = np.stack(np.gradient(ni.gaussian_filter(d, 1.)), -1); at = lambda P: ni.map_coordinates(d, ((P - f.lo) / SCHRITT + 1).T, order=1, mode="nearest"); G = np.stack([ni.map_coordinates(g[..., i], ((V - f.lo) / SCHRITT + 1).T, order=1) for i in range(3)], 1); G /= np.linalg.norm(G, axis=1)[:, None] + 1e-9
    ao = np.mean([np.clip(at(V + G * h) / h, 0, 1) for h in (.05, .12, .25)], 0); kante = np.clip((at(V + G * .04) - .04) / .02 + 1, 0, 1)
    r = np.random.default_rng(3).normal(size=(40, 10, 24)); lauf = ni.map_coordinates(ni.gaussian_filter(r, .7), [(V[:, 0] - f.lo[0]) * 8 % 39, (V[:, 1]) * 1.6 % 9, (V[:, 2] - f.lo[2]) * 9 % 23], order=1); lauf = np.clip(.5 + lauf * 1.1, 0, 1); oben = np.clip(G[:, 1] * .5 + .5, 0, 1)
    hell, dunkel = A(.55, .82, .71), A(.10, .22, .19); k = np.clip(.06 + .74 * ao ** 1.7 + .26 * oben - .34 * lauf * (1 - oben * .5), 0, 1)[:, None]; C = dunkel * (1 - k) + hell * k
    with open(f"{ziel}/{name}.obj", "w") as o:
        np.savetxt(o, np.hstack([V, C]), "v %.4f %.4f %.4f %.3f %.3f %.3f"); np.savetxt(o, G, "vn %.3f %.3f %.3f"); np.savetxt(o, np.repeat((F[:, ::1] + 1)[:, :, None], 2, 2).reshape(-1, 6), "f %d//%d %d//%d %d//%d")
    np.savez_compressed(f"{ziel}/{name}.npz", V=V.astype("f4"), F=F.astype("i4"), N=G.astype("f4"), C=C.astype("f4")); print(name, len(V), len(F), V.min(0).round(2), V.max(0).round(2))

if __name__ == "__main__":
    for n, b in (("jeanne", jeanne), ("louis", louis)): fertig(b(), n, sys.argv[1])
