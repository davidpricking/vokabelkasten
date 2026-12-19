"""Baut welt/autos.json aus frei lizenzierten Low-Poly-Autos (Sketchfab, CC BY). Je Auto: Dreiecke mit flacher Farbe (aus der Textur),
   aufgeteilt in „lack“ (wird je Auto eingefärbt) und „rest“ (Scheiben, Reifen, Lampen behalten ihre Farbe). Ausrichtung: Front +z, Boden y=0."""
import json, sys, base64, struct, math, collections, colorsys
def lade(datei, wahl):
    T = json.load(open(datei)); return [t for t in T if wahl(t)]
def silber(T):
    """Die Datei hat zwei Autos (silbern + sandfarben mit Dachbox): k-Mittel auf den Grundriss, das grauere behalten."""
    m = lambda t: (sum(t["p"][0::3]) / 3, sum(t["p"][2::3]) / 3); c = [m(T[0]), m(T[-1])]
    for _ in range(12):
        g = [[], []]
        for t in T: x, z = m(t); g[0 if math.dist((x, z), c[0]) < math.dist((x, z), c[1]) else 1].append(t)
        c = [(sum(m(t)[0] for t in G) / len(G), sum(m(t)[1] for t in G) / len(G)) for G in g]
    sat = lambda G: sum(max(t["c"]) - min(t["c"]) for t in G) / len(G)
    return min(g, key=sat)
def norm(T, laenge, front, breite_max=1.9):
    # Grundriss-Hauptachse (Unterboden/Flanken) auf die Längsachse drehen: kleinstes umschließendes Rechteck über Winkel suchen
    pts = [(t["p"][3*k], t["p"][3*k+2]) for t in T for k in range(3)]
    best = min((a / 2 for a in range(0, 180)), key=lambda a: (lambda c, s: (max(x*c+z*s for x, z in pts) - min(x*c+z*s for x, z in pts)) * (max(-x*s+z*c for x, z in pts) - min(-x*s+z*c for x, z in pts)))(math.cos(math.radians(a)), math.sin(math.radians(a))))
    c, s_ = math.cos(math.radians(best)), math.sin(math.radians(best))
    for t in T:
        P = t["p"]
        for k in range(3): x, z = P[3*k], P[3*k+2]; P[3*k], P[3*k+2] = x*c + z*s_, -x*s_ + z*c
    print("gedreht um", best, "Grad", file=sys.stderr)
    xs = [v for t in T for v in t["p"][0::3]]; ys = [v for t in T for v in t["p"][1::3]]; zs = [v for t in T for v in t["p"][2::3]]
    dx, dz = max(xs) - min(xs), max(zs) - min(zs); cx, cz, y0 = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2, min(ys)
    swap = dx > dz; s = laenge / max(dx, dz)
    for t in T:
        P = t["p"]; Q = []
        for k in range(3):
            x, y, z = P[3*k] - cx, P[3*k+1] - y0, P[3*k+2] - cz
            if swap: x, z = -z, x
            if front < 0: x, z = -x, -z
            Q += [x * s, y * s, z * s]
        t["q"] = Q
    return T
def flaeche(q):
    a = [q[3]-q[0], q[4]-q[1], q[5]-q[2]]; b = [q[6]-q[0], q[7]-q[1], q[8]-q[2]]
    return math.dist((0, 0, 0), (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])) / 2
def auto(name, T, lack=None):
    cl = collections.Counter()
    for t in T:
        r, g, b = t["c"]
        if r + g + b > 150: cl[(r // 28, g // 28, b // 28)] += flaeche(t["q"])
    key = lack or cl.most_common(1)[0][0]
    pm = [0, 0, 0]; n = 0
    for t in T:
        if tuple(x // 28 for x in t["c"]) == tuple(key): pm = [pm[i] + t["c"][i] for i in range(3)]; n += 1
    pm = [x / max(1, n) for x in pm]; ph, ps, _ = colorsys.rgb_to_hsv(*[x / 255 for x in pm])
    out = {}
    for t in T:
        r, g, b = t["c"]; h, sa, va = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); dh = min(abs(h - ph), 1 - abs(h - ph))
        ist = (dh < .16 and sa > .45 and va > .3) if ps > .45 else math.dist(t["c"], pm) < 46
        k = "lack" if ist else "rest"; lu = lambda c: .3 * c[0] + .59 * c[1] + .11 * c[2]; c = [min(255, round(235 * lu(t["c"]) / max(1, lu(pm))))] * 3 if ist else t["c"]
        e = out.setdefault(k, {"p": [], "c": []}); e["p"] += [round(v * 1000) for v in t["q"]]; e["c"] += c
    b64 = lambda fmt, a: base64.b64encode(struct.pack("<%d%s" % (len(a), fmt), *a)).decode()
    print(name, {k: len(e["p"]) // 9 for k, e in out.items()}, "Lack", [round(x) for x in pm], file=sys.stderr)
    return {"name": name, "lack": [round(x) for x in pm], "teile": {k: {"p": b64("h", e["p"]), "c": b64("B", e["c"])} for k, e in out.items()}}
if __name__ == "__main__":
    d, ziel = sys.argv[1], sys.argv[2]; F = json.load(open(sys.argv[3]))   # F: Front-Vorzeichen je Auto
    A = []
    A.append(auto("kompakt", norm(lade(d + "/toon.json", lambda t: "Hatchback" in t["n"]), 4.0, F["kompakt"])))
    A.append(auto("limousine", norm(lade(d + "/toon.json", lambda t: "Car_Sedan" in t["n"]), 4.35, F["limousine"])))
    A.append(auto("stufenheck", norm(lade(d + "/sedan.json", lambda t: True), 4.4, F["stufenheck"])))
    json.dump({"quelle": ["4 Low Poly Toon City Cars – tselikov.viktor (Sketchfab), CC BY 4.0", "Lowpoly car pack – scailman (Sketchfab), CC BY 4.0"], "autos": A},
              open(ziel, "w"), separators=(",", ":"))
