"""Baut welt/figuren4.json, figuren4.webp und figuren4-maske.webp: acht Menschen aus der Nähe mit echter Kleidung und echter Gehbewegung.
   Vorlagen (alle Sketchfab, Jungle Jim, CC BY 4.0), je als glTF entpackt nach <quelle>/<name>/scene.gltf:
     bgp    Background People add-on for Blender (90c6afc1f0374bed98ecf404d9ce228c)
     promo  Background People for Blender promo (ee74d352e49347658dd8675ffebf13eb)
     walk   Realistic woman walking (d1ce2b8009b8401481408aeecea903d0), nur die Gehbewegung
   Aufruf: python3 figuren4.py <quelle> <zielordner>   (numpy, Pillow; Blender verkleinert die Netze der promo-Figuren)
   Alle Vorlagen haben dieselben Knochen. In der Datei stehen sie mitten im Tanz; je Knochen wird darum die Drehung der Ruhelage
   herausgerechnet und die Drehung aus der Gehbewegung eingesetzt, die Gelenke behalten die Längen der Figur.
   Je Figur: Punkte in der Haltung der Vorlage (Meter), zwei Knochen je Punkt, Bildstelle, je Bild eine Matrix je Knochen.
   Nach den Gehbildern folgen die Haltungen: stehen, fotografieren, zeigen, stehen mit Gewicht links, stehen mit Gewicht rechts."""
import json, sys, base64, re, math, os, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
BILDER, ZELLE = 24, 512
CT = {5120: "i1", 5121: "u1", 5122: "i2", 5123: "u2", 5125: "u4", 5126: "f4"}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
b64 = lambda x: base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()

class Gltf:
    def __init__(s, d):
        s.d = d; s.g = json.load(open(d + "/scene.gltf")); s.b = [open(d + "/" + b["uri"], "rb").read() for b in s.g["buffers"]]; s.N = s.g["nodes"]
        s.par = {c: i for i, n in enumerate(s.N) for c in n.get("children", [])}; s.cache = {}
    def a(s, i):
        if i in s.cache: return s.cache[i]
        a = s.g["accessors"][i]; v = s.g["bufferViews"][a["bufferView"]]; n = NC[a["type"]]; t = np.dtype(CT[a["componentType"]]); o = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", t.itemsize * n)
        r = np.lib.stride_tricks.as_strided(np.frombuffer(s.b[v["buffer"]], t, offset=o, count=((a["count"] - 1) * st + t.itemsize * n) // t.itemsize), (a["count"], n), (st, t.itemsize)).copy()
        s.cache[i] = r.astype("f4") / np.iinfo(t).max if a.get("normalized") else r; return s.cache[i]
    def welt(s, t):
        """Lage aller Knoten zur Zeit t."""
        A = s.g["animations"][0]; ov = {}; W = {}
        for c in A["channels"]:
            p = A["samplers"][c["sampler"]]; T = s.a(p["input"])[:, 0]; V = s.a(p["output"]); i = int(np.clip(np.searchsorted(T, t) - 1, 0, max(0, len(T) - 2))); j = min(i + 1, len(T) - 1)
            f = 0 if i == j else np.clip((t - T[i]) / (T[j] - T[i]), 0, 1); x, y = V[i], V[j]; y = -y if V.shape[1] == 4 and x @ y < 0 else y; ov.setdefault(c["target"]["node"], {})[c["target"]["path"]] = x * (1 - f) + y * f
        def w(i):
            if i not in W:
                n = s.N[i]; o = ov.get(i, {})
                if "matrix" in n and not o: M = np.array(n["matrix"]).reshape(4, 4).T
                else: M = np.eye(4); M[:3, :3] = quat(np.array(o.get("rotation", n.get("rotation", [0, 0, 0, 1])))) * np.array(o.get("scale", n.get("scale", [1, 1, 1]))); M[:3, 3] = o.get("translation", n.get("translation", [0, 0, 0]))
                W[i] = (w(s.par[i]) if i in s.par else np.eye(4)) @ M
            return W[i]
        return w

def quat(q):
    x, y, z, w = q / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def rein(M): U, _, V = np.linalg.svd(M[:3, :3]); return U @ V
def richte(a, b):
    """Kürzeste Drehung von Richtung a nach b."""
    a = a / np.linalg.norm(a); b = np.array(b, float); b /= np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def achse(n, w): n = np.array(n, float); K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]]); return np.eye(3) + math.sin(w) * K + (1 - math.cos(w)) * K @ K

KN = ["Hip", "Waist", "Spine01", "Spine02", "NeckTwist01", "Head"] + [f"{s}_{k}" for s in "LR" for k in ("Clavicle", "Upperarm", "Forearm", "Hand", "Thigh", "Calf", "Foot")]
VATER = dict(Waist="Hip", Spine01="Waist", Spine02="Spine01", NeckTwist01="Spine02", Head="NeckTwist01", **{f"{s}_{k}": v for s in "LR" for k, v in (("Clavicle", "Spine02"), ("Upperarm", f"{s}_Clavicle"), ("Forearm", f"{s}_Upperarm"), ("Hand", f"{s}_Forearm"), ("Thigh", "Hip"), ("Calf", f"{s}_Thigh"), ("Foot", f"{s}_Calf"))})
def knochen(name):
    n = re.sub(r"^CC_Base_|_\d+$", "", name); s = n[:2] if n[:2] in ("L_", "R_") else ""
    if n in KN: return n
    if re.search("Toe", n): return s + "Foot"
    if re.search("Mid|Index|Ring|Pinky|Thumb", n): return s + "Hand"
    return "Head" if "Head" in n else "Hip"

def gang(g):
    """Drehung jedes Knochens (Welt) in einem Doppelschritt, Hub der Hüfte und Schrittlänge je Hüfthöhe."""
    ix = {}
    for i, n in enumerate(g.N):
        k = re.sub(r"^CC_Base_|_\d+$", "", n.get("name", ""))
        if n.get("name", "").startswith("CC_Base_") and k in KN: ix[k] = i
    assert len(ix) == len(KN), set(KN) - set(ix)
    fuss = lambda t: np.concatenate([g.welt(t)(ix[k])[:3, 3] for k in ("L_Foot", "R_Foot", "L_Hand", "R_Hand")]); t0 = .3; f0 = fuss(t0); T = min(np.arange(1.3, 1.75, .004), key=lambda d: np.abs(fuss(t0 + d) - f0).sum())
    R, H, F = [], [], []
    for i in range(BILDER):
        w = g.welt(t0 + T * i / BILDER); w2 = g.welt(t0 + T * (1 + i / BILDER)); a = 1 - i / BILDER     # letzte Bilder weich in den Anfang überblenden
        v = g.welt(t0 - T * (1 - i / BILDER)) if t0 - T * (1 - i / BILDER) > 0 else w
        R.append({k: rein(w(ix[k])) for k in KN}); H.append(w(ix["Hip"])[:3, 3]); F.append([w(ix[s + "_Foot"])[:3, 3] for s in "LR"])
    H, F = np.array(H), np.array(F); hh = H[:, 1].mean(); dz = [F[i, s, 2] - F[(i + 1) % BILDER, s, 2] for s in (0, 1) for i in np.argsort(F[:, s, 1])[:7]]
    # aufrechte Ruhe: Mittel aller Gehbilder, die Füße aus dem Bild, in dem sie flach unter dem Körper stehen
    ruhe = {k: rein(sum(r[k] for r in R)) for k in KN}
    for s, n in ((0, "L_Foot"), (1, "R_Foot")): ruhe[n] = R[min(range(BILDER), key=lambda i: (F[i, s, 1] - F[:, s, 1].min()) * 4 + abs(F[i, s, 2]))][n]
    print("Takt", round(float(T), 3), "Schritt je Hüfthöhe", round(float(np.median(dz)) * BILDER / hh, 2))
    return R, (H - H.mean(0)) / hh, float(np.median(dz)) * BILDER / hh, ruhe

def netz(g, mat):
    nd = next(n for n in g.N if "skin" in n and g.g["materials"][g.g["meshes"][n["mesh"]]["primitives"][0]["material"]]["name"] == mat)
    p = g.g["meshes"][nd["mesh"]]["primitives"][0]; q = p["attributes"]; sk = g.g["skins"][nd["skin"]]; B = np.linalg.inv(g.a(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1))
    G = [knochen(g.N[j]["name"]) for j in sk["joints"]]; J = {}
    for j, b, k in zip(sk["joints"], B, G):
        if re.sub(r"^CC_Base_|_\d+$", "", g.N[j]["name"]) == k and k not in J: J[k] = b
    V, N, UV, Jo, We = (g.a(q[x]).astype("f8") for x in ("POSITION", "NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0")); W = np.zeros((len(V), len(KN)))
    for c in range(4): np.add.at(W, (np.arange(len(V)), [KN.index(G[int(j)]) for j in Jo[:, c]]), We[:, c])
    tex = g.g["textures"][g.g["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]; bild = Image.open(g.d + "/" + g.g["images"][tex]["uri"]).convert("RGB")
    return V, N, UV, W, g.a(p["indices"]).reshape(-1, 3).astype(int), J, bild

def verkleinern(V, N, UV, W, I, ziel):
    """Blender fasst Dreiecke zusammen; Bildstellen und Knochen wandern mit."""
    d = tempfile.mkdtemp(); np.savez(d + "/a.npz", V=V, UV=UV, W=W, I=I, z=ziel / len(I)); open(d + "/b.py", "w").write(f"""
import bpy, numpy as np, bmesh
a = np.load({d + "/a.npz"!r}); me = bpy.data.meshes.new("m"); me.from_pydata(a["V"].tolist(), [], a["I"].tolist()); uv = me.uv_layers.new(); uv.data.foreach_set("uv", a["UV"][a["I"].ravel()].ravel())
o = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(o)
for k in range(a["W"].shape[1]):
    g = o.vertex_groups.new(name=str(k))
    for i in np.nonzero(a["W"][:, k])[0]: g.add([int(i)], float(a["W"][i, k]), "REPLACE")
b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.01); b.to_mesh(me)
m = o.modifiers.new("d", "DECIMATE"); m.ratio = float(a["z"]); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); e.calc_normals_split(); u = e.uv_layers[0].data
V, N, U, W, I, wo = [], [], [], [], [], dict()
for t in e.loop_triangles:
    for v, l in zip(t.vertices, t.loops):
        k = (v, round(u[l].uv[0], 4), round(u[l].uv[1], 4))
        if k not in wo:
            w = np.zeros(a["W"].shape[1]); wo[k] = len(V)
            for g in e.vertices[v].groups: w[g.group] = g.weight
            V.append(e.vertices[v].co[:]); N.append(e.vertices[v].normal[:]); U.append(u[l].uv[:]); W.append(w)
        I.append(wo[k])
np.savez({d + "/c.npz"!r}, V=V, N=N, UV=U, W=W, I=np.array(I).reshape(-1, 3))
"""); subprocess.run(["blender", "-b", "-P", d + "/b.py"], check=True, stdout=subprocess.DEVNULL); c = np.load(d + "/c.npz"); return tuple(c[k] for k in ("V", "N", "UV", "W", "I"))

def ohne_aufdruck(bild, UV, W, I):
    """Der Schriftzug auf dem T-Shirt verschwindet: auf der Brust alles, was nicht braun ist, aus der Umgebung füllen."""
    n = bild.size[0]; c = np.asarray(bild).astype("f4"); m = Image.new("L", bild.size); z = ImageDraw.Draw(m); br = [KN.index(k) for k in ("Waist", "Spine01", "Spine02")]
    for t in I:
        if all(W[j][br].sum() > .4 and W[j][KN.index("NeckTwist01")] < .5 for j in t): z.polygon([tuple(UV[j] * n) for j in t], fill=255)
    br = np.asarray(m) > 0; weg = br & ((c.max(2) > 118) | (np.abs(c - np.median(c[br], 0)).sum(2) > 75)); weg = np.asarray(Image.fromarray((weg * 255).astype("u1")).filter(ImageFilter.MaxFilter(13))) > 0
    gut = (br & ~weg).astype("f4"); w = np.zeros(gut.shape, "f4"); f = np.zeros_like(c); leer = weg.copy()
    for r in (6, 14, 30, 60, 120):
        def bl(x):                                                                # Mittel im Quadrat der Kantenlänge 2r+1
            for ax in (0, 1): y = np.cumsum(np.pad(x.astype("f8"), [(r + 1, r) if a == ax else (0, 0) for a in (0, 1)], mode="edge"), ax); x = (np.take(y, range(2 * r + 1, y.shape[ax]), ax) - np.take(y, range(0, y.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
            return x
        q = bl(gut); ok = leer & (q > .03)
        for k in range(3): f[..., k][ok] = (bl(c[..., k] * gut) / np.maximum(q, 1e-3))[ok]
        leer &= ~ok
    f[leer] = np.median(c[br & ~weg], 0); c[weg] = f[weg] + np.random.default_rng(1).normal(0, 2, f.shape)[weg]; return Image.fromarray(c.clip(0, 255).astype("u1"))

def maske(UV, W, I, bild, eins=False, kurz=False):
    """Rot = Oberteil, Grün = Hose: wo die Kleidung im Spiel eine andere Farbe bekommen darf. Haut, Haar und Schuhe nie."""
    n = ZELLE // 2; c = np.asarray(bild.resize((n, n), Image.LANCZOS).convert("RGB")).astype("f4") / 255; A = np.zeros((n, n, 2)); belegt = np.zeros((n, n), bool); mit = np.zeros((n, n, len(KN)), "f4")
    for t in I:
        p = (UV[t] % 1.00001) * n; x0, y0 = np.floor(p.min(0)).astype(int) - 1; x1, y1 = np.ceil(p.max(0)).astype(int) + 1
        if x1 - x0 > n * .7: continue
        X, Y = np.meshgrid(np.arange(max(0, x0), min(n, x1)) + .5, np.arange(max(0, y0), min(n, y1)) + .5); (ax, ay), (bx, by), (cx, cy) = p; D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(D) < 1e-6: continue
        u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / D; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / D; w = 1 - u - v; ok = (u > -.12) & (v > -.12) & (w > -.12); yy, xx = (Y[ok] - .5).astype(int), (X[ok] - .5).astype(int)
        mit[yy, xx] = np.clip(u[ok, None] * W[t[0]] + v[ok, None] * W[t[1]] + w[ok, None] * W[t[2]], 0, 1); belegt[yy, xx] = True
    k = mit.argmax(2); teil = np.array([0 if re.search("Head|Foot", x) else 2 if re.search("Thigh|Calf|Hip", x) else 1 for x in KN])[k]; r, g, b = c[..., 0], c[..., 1], c[..., 2]
    if eins: teil = np.where(teil == 2, 1, teil)                                   # Mantel, Hosenanzug: bis zum Saum ein Stück
    lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); haut = (r > .3) & (r > g * 1.22) & (g > b * 1.05) & (r - b > .12); aus = np.zeros((n, n, 3), "f4"); hell, farbe = [], []
    if kurz: teil = np.where(np.isin(k, [KN.index(s + x) for s in ("L_", "R_") for x in ("Forearm", "Hand")] + [KN.index("NeckTwist01")]), 0, teil)     # T-Shirt: Unterarme und Hals sind Haut
    huefte = np.isin(k, [KN.index(x) for x in ("Hip", "L_Thigh", "R_Thigh")])
    for t, nr in ((1, 0), (2, 1)):
        m = (teil == t) & belegt & ~haut
        if not m.any(): hell.append(1); farbe.append("#1B1B1F"); continue
        c0 = np.median(c[m], 0); h = c.mean(2); h0 = c0.mean(); rein_ = c / (h[..., None] + .04); d = np.abs(rein_ - c0 / (h0 + .04)).sum(2)       # gleiche Farbe, egal ob Falte oder Licht
        nah = np.clip(1.6 - d / .22, 0, 1) * np.clip(1.5 - np.abs(np.log((h + .03) / (h0 + .03))) / .9, 0, 1); aus[..., nr] = np.where(((teil == t) | (t == 1) & huefte & (d < .16)) & belegt & ~haut, nah, 0)     # der Saum der Jacke hängt schon an der Hüfte
        if nr: aus[..., 1] *= 1 - aus[..., 0]
        L = lin(c) @ np.array([.2126, .7152, .0722]); hell.append(round(float(np.average(L, weights=aus[..., nr] + 1e-6)), 4)); farbe.append("#%02X%02X%02X" % tuple(int(x * 255) for x in c0))
    rand = np.asarray(Image.fromarray((aus * 255).astype("u1")).filter(ImageFilter.MaxFilter(5))); aus = np.where(belegt[..., None], (aus * 255).astype("u1"), rand)     # über den Rand der Bildstücke hinaus, sonst blitzt die alte Farbe an den Nähten
    return np.asarray(Image.fromarray(aus).filter(ImageFilter.GaussianBlur(.8))), hell, farbe

def figur(g, mat, name, frau, gross, GANG, ziel=None):
    V, N, UV, W, I, J, bild = netz(g, mat); R, hub, schritt, ruheR = GANG
    if ziel: V, N, UV, W, I = verkleinern(V, N, UV, W, I, ziel)
    W /= W.sum(1, keepdims=True); rb = {k: rein(J[k]) for k in KN}; ort = {k: J[k][:3, 3] for k in KN}
    def stellen(rot, heb=(0, 0, 0)):
        """Gelenke der Reihe nach setzen: Lage = Lage des Vaters + gedrehter Abstand."""
        D = {k: rot[k] @ rb[k].T for k in KN}; P = {"Hip": np.array(heb, float)}
        for k in KN[1:]: v = VATER[k]; P[k] = P[v] + D[v] @ (ort[k] - ort[v])
        return np.array([np.hstack([D[k], (P[k] - D[k] @ ort[k])[:, None]]) for k in KN])
    H = np.hstack([V, np.ones((len(V), 1))]); haut = lambda M: np.einsum("nk,kij,nj->ni", W, M, H)
    def stehen(beine=0, armL=(.16, -1, .03), uL=(.05, -1, .16), armR=(-.16, -1, .03), uR=(-.05, -1, .16), kopf=0, neig=0):
        r = {k: ruheR[k].copy() for k in KN}
        def dreh(ks, M):
            for k in ks: r[k] = M @ r[k]
        zu = lambda k, c: r[k] @ rb[k].T @ (ort[c] - ort[k])                          # Richtung des Knochens in der jetzigen Haltung
        for s, v, a, u in (("L", 1, armL, uL), ("R", -1, armR, uR)):
            dreh([s + "_Upperarm", s + "_Forearm", s + "_Hand"], richte(zu(s + "_Upperarm", s + "_Forearm"), a)); dreh([s + "_Forearm", s + "_Hand"], richte(zu(s + "_Forearm", s + "_Hand"), u))
            dreh([s + "_Thigh"], richte(zu(s + "_Thigh", s + "_Calf"), (v * .05, -1, .03))); dreh([s + "_Calf"], richte(zu(s + "_Calf", s + "_Foot"), (v * .02, -1, -.05)))
        if beine:                                                                 # ein Bein locker nach vorn und außen, Hüfte leicht gekippt
            s = "L" if beine < 0 else "R"; z = achse((0, 0, 1), -beine * .05); dreh(["Hip"], z); dreh([s + "_Thigh"], achse((1, 0, 0), -.2) @ achse((0, 0, 1), beine * -.1)); dreh([s + "_Calf"], achse((1, 0, 0), .1)); dreh([s + "_Foot"], achse((0, 1, 0), beine * -.3))
        dreh(["NeckTwist01", "Head"], achse((0, 1, 0), kopf) @ achse((1, 0, 0), neig)); return r
    hoehe = lambda M: (lambda q: (q[:, 1].max() - np.sort(q[:, 1])[4]))(haut(M)); steht = stellen(stehen()); f = gross / hoehe(steht); beinl = f * (ort["Hip"][1] * 0 + np.linalg.norm(ort["L_Thigh"] - ort["L_Calf"]) + np.linalg.norm(ort["L_Calf"] - ort["L_Foot"]) + 12)
    if not frau:                                                                  # Männer: Füße breiter gesetzt, Hüfte ruhiger
        R = [dict(r) for r in R]
        for r in R:
            r["Hip"] = rein(r["Hip"] + ruheR["Hip"] * 1.2)
            for s, v in (("L", 1), ("R", -1)):
                for k, w in (("_Thigh", .085), ("_Calf", .06), ("_Foot", .02)): r[s + k] = achse((0, 0, 1), v * w) @ r[s + k]
    M = [stellen(R[i], hub[i] * beinl / f * np.array([.7 if not frau else 1, 1, 1])) for i in range(BILDER)]
    M += [stellen(x) for x in (stehen(), stehen(armL=(.22, -.62, .62), uL=(-.42, .78, .62), armR=(-.22, -.62, .62), uR=(.42, .78, .62), neig=-.05), stehen(armR=(-.5, .25, .6), uR=(-.15, .9, .5)), stehen(-1, kopf=.35, armR=(-.2, -1, .1), uR=(.1, -1, .42)), stehen(1, kopf=-.3, neig=.06))]
    S = np.diag([f, f, f, 1]); Si = np.diag([1 / f, 1 / f, 1 / f]); X = []
    for i, m in enumerate(M):                                                     # Füße auf den Boden, in Meter umrechnen; die Punkte selbst liegen danach auch in Metern
        q = haut(m); m = m.copy(); m[:, 1, 3] -= np.sort(q[:, 1])[4]; m[:, :, 3] *= f; X.append(m)
    mitte = V.mean(0) * f; X = np.array(X); P = V * f - mitte; X[:, :, :, 3] += np.einsum("bkij,j->bki", X[:, :, :, :3], mitte)     # Punkte um ihre Mitte, damit die Zahlen klein bleiben
    o2 = np.argsort(-W, 1)[:, :2]; w1 = W[np.arange(len(V)), o2[:, 0]]; w2 = W[np.arange(len(V)), o2[:, 1]]; K = np.stack([o2[:, 0], o2[:, 1], np.round(w1 / (w1 + w2) * 255), np.zeros(len(V))], 1).astype("u1")
    st = X[BILDER]; kp = np.einsum("nij,nj->ni", st[K[:, 0]], np.hstack([P, np.ones((len(P), 1))])); kopf = kp[K[:, 0] == KN.index("Head")]; fo = X[BILDER + 1]; hd = np.mean([fo[KN.index(s + "_Hand")] @ np.append(ort[s + "_Hand"] * f - mitte, 1) for s in "LR"], 0)
    print("FIGUR", name, "Punkte", len(V), "Dreiecke", len(I), "Größe", round(float(kp[:, 1].max()), 2), "Schritt", round(schritt * beinl, 2), "Hand", hd.round(2), "größte Zahl", round(float(max(np.abs(X).max(), np.abs(P).max())), 2))
    zg = X[BILDER + 2][KN.index("R_Hand")] @ np.append(ort["R_Hand"] * f - mitte, 1)
    return dict(name=name, frau=frau, zeigt=zg.round(3).tolist(), schritt=round(float(schritt * beinl), 3), hand=hd.round(3).tolist(), kopf=[round(float(x), 3) for x in (kopf[:, 1].max(), (kopf[:, 0].max() - kopf[:, 0].min()) / 2, (kopf[:, 2].max() + kopf[:, 2].min()) / 2)]), P, N, UV, K, I, X, bild, W

if __name__ == "__main__":
    quelle, ziel = sys.argv[1:3]; g = {n: Gltf(f"{quelle}/{n}") for n in ("bgp", "promo", "walk")}; GANG = gang(g["walk"])
    LISTE = [("bgp", "BuMan10_Bake", "hemd", 0, 1.78, None), ("promo", "Man_cheering", "parka", 0, 1.84, 2000), ("bgp", "Man11_Bake", "jacke", 0, 1.8, None), ("promo", "Man_talking", "shirt", 0, 1.79, 2000),
             ("promo", "Grandma", "mantel", 1, 1.63, 2000), ("bgp", "Woman10_Bake", "pulli", 1, 1.69, None), ("promo", "woman1.001", "bluse", 1, 1.66, 2000), ("bgp", "BuWoman13_800_Bake", "blazer", 1, 1.71, None)]
    FAERBEN = {"bluse": (0, 1), "parka": (1, 0), "jacke": (1, 0), "mantel": (1, 0), "blazer": (1, 0)}                                                     # Muster der Bluse bleibt, wie es ist
    HAUTHAAR = dict(hemd=["#E0B08C", "#15110F"], parka=["#C98F78", "#5A3A28"], jacke=["#E0AC90", "#5A3A28"], shirt=["#7A4A30", "#14100E"], mantel=["#DDB09A", "#DEDCD8"], pulli=["#E6BC9E", "#B99B6A"], bluse=["#9A5F3C", "#8A6A3E"], blazer=["#EBC0A0", "#3A2216"])
    SCHUH = ["#1A1A1C", "#5A3420", "#3A2418", "#B8B09C", "#1A1A1C", "#8A5A34", "#C8A888", "#141416"]                 # Farben für die einfachen Figuren in der Ferne
    atlas = Image.new("RGB", (4 * ZELLE, 2 * ZELLE)); mk = np.zeros((ZELLE, 2 * ZELLE, 3), "u1"); aus = []
    for i, (q, m, n, frau, gross, z) in enumerate(LISTE):
        d, P, N, UV, K, I, X, bild, W = figur(g[q], m, n, frau, gross, GANG, z); bild = ohne_aufdruck(bild, UV, W, I) if n == "shirt" else bild; sx, sy = i % 4, i // 4; atlas.paste(bild.resize((ZELLE, ZELLE), Image.LANCZOS), (sx * ZELLE, sy * ZELLE))
        m, hell, stoff = maske(UV, W, I, bild, n in ("mantel", "blazer"), n == "shirt"); m = m * np.array(FAERBEN.get(n, (1, 1)) + (0,)); mk[sy * ZELLE // 2:(sy + 1) * ZELLE // 2, sx * ZELLE // 2:(sx + 1) * ZELLE // 2] = m.astype("u1")
        uv = (np.clip(UV, .002, .998) + [sx, sy]) / [4, 2]
        aus.append(dict(d, hell=hell, farben=HAUTHAAR[n] + stoff + [SCHUH[i]], p=b64(np.round(P * 12000).astype("<i2")), n=b64(np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 127).astype("i1")), k=b64(K), u=b64(np.round(uv * 65535).astype("<u2")), i=b64(I.astype("<u2")), m=b64(np.round(X * 12000).clip(-32767, 32767).astype("<i2"))))
    Image.fromarray(mk).save(ziel + "/figuren4-maske.webp", quality=80, method=6); atlas.save(ziel + "/figuren4.webp", quality=86, method=6); json.dump(dict(quelle="Sketchfab, Jungle Jim, CC BY 4.0", knochen=len(KN), bilder=BILDER, figuren=aus), open(ziel + "/figuren4.json", "w"), separators=(",", ":"))
    print({f: os.path.getsize(f"{ziel}/{f}") // 1024 for f in ("figuren4.json", "figuren4.webp", "figuren4-maske.webp")}, "KB")
