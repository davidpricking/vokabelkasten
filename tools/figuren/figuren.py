"""Baut welt/figuren.json aus zwei frei lizenzierten Low-Poly-Figuren (Sketchfab, CC BY, razvansavescu):
   Low-poly Man 7b93db2d…, Low-poly Woman 752778128b…. Eingabe: per fig.html/fig.js ausgelesene Dreiecke in Ruhepose (Idle, t=0).
   Je Dreieck: Körperteil aus dem stärksten Knochen (0 Rumpf, 1 Bein links(+x), 2 Bein rechts, 3 Arm links, 4 Arm rechts),
   Farbklasse aus Material (Frau) bzw. Texturfarbe (Mann). Ausgabe: je Figur und Klasse indizierte Geometrie (Int16, 1/4000 m)."""
import json, sys, base64, struct
def teil(b):
    s = "L" if b.startswith("L") else "R" if b.startswith("R") else ""
    if any(k in b for k in ("upperLeg", "lowerLeg", "foot", "Foot", "Toes")): return 1 if s == "L" else 2
    if any(k in b for k in ("upperArm", "lowerArm", "hand", "finger")): return 3 if s == "L" else 4
    return 0
def klasse_mann(t):
    r, g, b = t["c"]
    if r > 190 and g > 190 and b > 190: return "oben"
    if r > 150 and g > 120 and b < 170: return "haut"
    if r > g + 12: return "schuh"
    return "unten"
KL_FRAU = {"skin": "haut", "blouse": "oben", "shorts": "unten", "material": "schuh", "hair": "haar"}
def bau(datei, hoehe, frau):
    d = json.load(open(datei)); T = d["tris"]; top = max(max(t["p"][1::3]) for t in T); s = hoehe / top
    B = {k: [v * s for v in p] for k, p in d["bones"].items()}
    bn = lambda pre, key: next(v for k, v in B.items() if k.startswith(pre) and key in k)
    piv = {"legL": bn("L", "upperLeg"), "legR": bn("R", "upperLeg"), "armL": bn("L", "upperArm"), "armR": bn("R", "upperArm")}
    kl = {}; kopf = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]
    for t in T:
        tl = max(set(t["b"]), key=t["b"].count); tt = teil(tl); c = KL_FRAU.get(t["m"], "oben") if frau else klasse_mann(t)
        P = [v * s for v in t["p"]]
        if c == "haut" and any("head" in b or "neck" in b for b in t["b"]):
            for k in range(3): x, y, z = P[3*k:3*k+3]; kopf = [min(kopf[0], x), max(kopf[1], x), min(kopf[2], y), max(kopf[3], y), min(kopf[4], z), max(kopf[5], z)]
        e = kl.setdefault(c, {"v": {}, "p": [], "t": [], "i": []})
        for k in range(3):
            key = (round(P[3*k] * 4000), round(P[3*k+1] * 4000), round(P[3*k+2] * 4000), tt)
            if key not in e["v"]: e["v"][key] = len(e["p"]) // 3; e["p"] += key[:3]; e["t"].append(tt)
            e["i"].append(e["v"][key])
    b64 = lambda fmt, a: base64.b64encode(struct.pack("<%d%s" % (len(a), fmt), *a)).decode()
    out = {"piv": {k: [round(x, 4) for x in v] for k, v in piv.items()}, "kopf": [round((kopf[0] + kopf[1]) / 2, 4), round(kopf[3], 4), round((kopf[4] + kopf[5]) / 2, 4), round((kopf[1] - kopf[0]) / 2, 4)], "klassen": {}}
    for c, e in kl.items(): out["klassen"][c] = {"p": b64("h", e["p"]), "t": b64("B", e["t"]), "i": b64("H", e["i"])}
    print(datei, {c: (len(e["p"]) // 3, len(e["i"]) // 3) for c, e in kl.items()}, out["kopf"], file=sys.stderr)
    return out
if __name__ == "__main__":
    mann, frau, ziel = sys.argv[1:4]
    json.dump({"quelle": ["Low-poly Man – razvansavescu (Sketchfab), CC BY 4.0", "Low-poly Woman – razvansavescu (Sketchfab), CC BY 4.0"],
               "figuren": [bau(mann, 1.80, False), bau(frau, 1.75, True)]}, open(ziel, "w"), separators=(",", ":"))
