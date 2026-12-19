"""Baut welt/autos.json (Fassung 2): bessere frei lizenzierte Autos (Sketchfab, CC BY), je Auto in Teile nach Material getrennt:
   lack (wird je Auto eingefärbt), glas (glänzt), licht (leuchtet nachts), rad (dreht sich um die Achse), rest.
   Eingabe: Dreiecklisten aus auto.html (decimiert mit Blender, siehe dec.py). Ausrichtung: Front +z, Boden y=0, Maße in mm (int16)."""
import json, sys, base64, struct, math, collections
sys.path.insert(0, __file__.rsplit("/", 1)[0]); from autos import norm, lade, auto as auto_alt
b64 = lambda fmt, a: base64.b64encode(struct.pack("<%d%s" % (len(a), fmt), *a)).decode()
def auto2(name, T, laenge, M, weg=()):
    T = [t for t in T if t["m"] not in weg]
    mz = lambda G: sum(sum(t["q"][2::3]) for t in G) / max(1, 3 * len(G))
    T = norm(T, laenge, 1)
    vz = M.get("front") or (1 if mz([t for t in T if t["m"] in M.get("vorn", ())]) > mz([t for t in T if t["m"] in M.get("hinten", ())]) else -1)
    if vz < 0:
        for t in T: t["q"] = [(-v if k % 3 != 1 else v) for k, v in enumerate(t["q"])]
    ys = [v for t in T for v in t["q"][1::3]]; xs = [v for t in T for v in t["q"][0::3]]; H, W = max(ys), max(xs) - min(xs)
    # Achsen aus den Reifen: je Seite (vorn/hinten) Mitte und Radius
    achsen = []
    for vor in (True, False):
        R = [t for t in T if t["m"] in M["reifen"] and (sum(t["q"][2::3]) > 0) == vor]
        if not R: continue
        y0, y1 = min(min(t["q"][1::3]) for t in R), max(max(t["q"][1::3]) for t in R); z0, z1 = min(min(t["q"][2::3]) for t in R), max(max(t["q"][2::3]) for t in R)
        achsen.append([round((y1 - y0) / 2 + y0, 3), round((z0 + z1) / 2, 3), round((y1 - y0) / 2, 3)])
    out = collections.defaultdict(lambda: {"p": [], "c": []}); lackfarbe = None
    for t in T:
        q, c = t["q"], t["c"]; ist_rad = False
        if t["m"] in M["reifen"]: ist_rad = True
        for cy, cz, r in achsen:
            if t["m"] in M.get("felge", ()) and all(math.hypot(q[3*k+1] - cy, q[3*k+2] - cz) < r * 1.02 for k in range(3)): ist_rad = True
        k = "rad" if ist_rad else "lack" if t["m"] in M["lack"] else "glas" if t["m"] in M.get("glas", ()) else "licht" if t["m"] in M.get("vorn", ()) + M.get("hinten", ()) else "rest"
        if k == "lack":
            lu = .3 * c[0] + .59 * c[1] + .11 * c[2]; lackfarbe = lackfarbe or c; c = [min(255, round(lu * 235 / max(1, .3 * lackfarbe[0] + .59 * lackfarbe[1] + .11 * lackfarbe[2])))] * 3
        if k == "licht": c = [255, 246, 214] if t["m"] in M.get("vorn", ()) else [230, 30, 24]
        out[k]["p"] += [round(v * 1000) for v in q]; out[k]["c"] += c
    print(name, {k: len(e["p"]) // 9 for k, e in out.items()}, "Achsen", achsen, "H", round(H, 2), "B", round(W, 2), file=sys.stderr)
    return {"name": name, "achsen": achsen, "teile": {k: {"p": b64("h", e["p"]), "c": b64("B", e["c"])} for k, e in out.items()}}
if __name__ == "__main__":
    d, ziel, alt = sys.argv[1], sys.argv[2], sys.argv[3]; FV, FS = int(sys.argv[4]), int(sys.argv[5])   # Front-Vorzeichen Lieferwagen, Limousine   # alt: Ordner mit sedan.json (stufenheck = Taxi) + front.json
    A = [auto2("kleinwagen", lade(d + "/small.json", lambda t: True), 3.75, {"lack": ("Chassis",), "glas": ("Windows",), "vorn": ("Front_lights",), "hinten": ("Brake_lights",), "reifen": ("Tire",), "felge": ("material",)}),
         auto2("kastenwagen", lade(d + "/cvan.json", lambda t: True), 4.3, {"lack": ("CarPaint",), "glas": ("Glass", "LightGlass"), "vorn": ("LightW",), "hinten": ("LightR",), "reifen": ("Rubber",), "felge": ("material",)}, weg=("Shadow",)),
         auto2("lieferwagen", lade(d + "/fvan.json", lambda t: True), 4.3, {"lack": ("body",), "glas": ("glass", "void"), "vorn": ("light",), "hinten": (), "reifen": ("tire",), "felge": ("rims",), "front": FV}, weg=()),
         auto2("limousine", lade(d + "/sedan.json", lambda t: True), 4.4, {"lack": ("C1colorbody1",), "glas": ("C1window1",), "reifen": ("C1greytire",), "front": FS})]
    F = json.load(open(alt + "/front.json")); st = auto_alt("stufenheck", norm(lade(alt + "/sedan_alt.json", lambda t: True), 4.4, F["stufenheck"])); st["achsen"] = []
    A.insert(2, st)   # Index 2 = Taxi
    json.dump({"quelle": ["Low Poly Small car – scailman (Sketchfab), CC BY 4.0", "Simple european Compact van – MaG80 (Sketchfab), CC BY 4.0",
                          "French delivery van - Low poly model – DanielZhabotinsky (Sketchfab), CC BY 4.0", "LowPoly Sedan – scudmorello (Sketchfab), CC BY 4.0",
                          "Lowpoly car pack – scailman (Sketchfab), CC BY 4.0"], "autos": A}, open(ziel, "w"), separators=(",", ":"))
