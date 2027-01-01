#!/usr/bin/env python3
"""Mauerstein-Kacheln für Tower und Tower Bridge aus echten Fotos (nahtlos in beide Richtungen).
python3 stein.py <02-nah-01.jpg: The White Tower, August 2014 (4), Richard Nevell, CC BY-SA 3.0> <04-turm-nah-06.jpg: Puente de la Torre, Londres, DD 082, Diego Delso, CC BY-SA 4.0> <zielordner>
burg-stein.webp: Bruchstein, 4,8 m x 4,8 m. bruecke-granit.webp: Bruchgranit, 7,3 m x 3,2 m."""
import sys
import numpy as np
from PIL import Image
rng = np.random.default_rng(7)
lade = lambda f: Image.open(f).convert("RGB")


def schnitt(e):
    """Weg kleinster Abweichung von oben nach unten durch die Fehlerkarte e; True = altes Bild bleibt."""
    c = e.copy()
    for i in range(1, len(c)):
        v = np.pad(c[i - 1], 1, constant_values=1e9)
        c[i] += np.minimum(np.minimum(v[:-2], v[1:-1]), v[2:])
    j = int(c[-1].argmin()); m = np.zeros(e.shape, bool)
    for i in range(len(c) - 1, -1, -1):
        if i < len(c) - 1:
            a = max(0, j - 1); j = a + int(c[i, a:j + 2].argmin())
        m[i, :j] = True
    return m


def quilt(quellen, n, b, o):
    """Kachel n x n aus Stücken b x b mit Überlappung o, an den Rändern umlaufend."""
    s = b - o; k = n // s; n = k * s; Z = np.zeros((n, n, 3), np.float32); da = np.zeros((n, n), bool); weg = []
    for r in range(k):
        for c in range(k):
            ix = np.ix_(np.arange(r * s, r * s + b) % n, np.arange(c * s, c * s + b) % n); alt, hat = Z[ix], da[ix]; best = None
            for _ in range(700):
                w = int(rng.choice(len(quellen), p=GEW)); q = quellen[w]; y = rng.integers(q.shape[0] - b + 1); x = rng.integers(q.shape[1] - b + 1); p = q[y:y + b, x:x + b]
                f = (((p - alt) ** 2).sum(2) * hat).sum() * (1 + 3 * sum(v == w and abs(y - a) < b * .7 and abs(x - d) < b * .7 for v, a, d in weg)) + (1e12 if (w, y, x) in weg else 0)
                if best is None or f < best[0]: best = (f, p, (w, y, x))
            p = best[1]; weg.append(best[2]); e = ((p - alt) ** 2).sum(2); m = np.zeros((b, b), bool)
            if hat[b // 2, :o].all(): m[:, :o] |= schnitt(e[:, :o])
            if hat[b // 2, -o:].all(): m[:, -o:] |= schnitt(e[:, -o:][:, ::-1])[:, ::-1]
            if hat[:o, b // 2].all(): m[:o] |= schnitt(e[:o].T).T
            if hat[-o:, b // 2].all(): m[-o:] |= schnitt(e[-o:][::-1].T).T[::-1]
            m &= hat; Z[ix] = np.where(m[..., None], alt, p); da[ix] = True
    return Z


def ton(a, ziel, kontrast=1.0):
    m = a.reshape(-1, 3).mean(0); return np.clip((a - m) * kontrast * np.mean(ziel) / m.mean() + np.array(ziel), 0, 255).astype(np.uint8)


def main(burg, bruecke, ziel):
    c = lade(burg); s = 4.8; Q = []
    for x0, y0, x1, y1 in [(31, 50, 143, 250), (31, 337, 143, 470), (660, 97, 798, 163), (192, 83, 360, 145), (425, 306, 580, 347)]:
        a = np.asarray(c.crop([int(v * s) for v in (x0, y0, x1, y1)]), np.float32); Q.append(a * (136 / a.mean()))
    global GEW; GEW = np.array([q.shape[0] * q.shape[1] for q in Q], float); GEW /= GEW.sum(); Z = quilt(Q, 768, 176, 48); Image.fromarray(ton(Z, (182, 176, 164), .92)).resize((1024, 1024), Image.LANCZOS).save(ziel + "/burg-stein.webp", quality=72, method=6)
    g = np.asarray(lade(bruecke).crop((1257, 1848, 2553, 2169)), np.float32); R = []
    for y0, y1 in [(115, 186), (186, 231), (231, 290)]:
        a = g[y0:y1, 45:1275]; o = 50; L = a.shape[1] - o; e = ((a[:, :o] - a[:, L:]) ** 2).sum(2); m = schnitt(e)
        z = a[:, :L].copy(); z[:, :o] = np.where(m[..., None], a[:, L:], a[:, :o]); R.append(z)
    T = np.concatenate([np.roll(r if k != 1 else r[:, ::-1], int(k * 410 + i * 37), 1) for k in range(3) for i, r in enumerate(R)])
    Image.fromarray(ton(T, (172, 161, 150), 1.0)).resize((1024, 512), Image.LANCZOS).save(ziel + "/bruecke-granit.webp", quality=72, method=6)


if __name__ == "__main__":
    main(*sys.argv[1:])
