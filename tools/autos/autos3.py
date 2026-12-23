"""Baut welt/autos3.json (Fassung 3): feine Autos mit weichen Rundungen (Sketchfab, CC BY 4.0), je Auto zwei Stufen (nah, fern).
   Aufruf: blender -b -P autos3.py -- <ordner> <ziel.json>   (<ordner>/<name>/scene.gltf, Namen siehe AUTOS)
   Teile nach Material: lack (wird je Auto eingefärbt), glas (dunkel, glänzt), licht (leuchtet nachts), rad (dreht sich), rest.
   Front +z, Boden y = 0, Positionen in mm (int16), Normalen int8, Farben uint8 je Ecke; Innenraum und Schriftzüge fallen weg (Scheiben sind dunkel)."""
import bpy, sys, json, math, base64
import numpy as np
from mathutils import Vector
src, ziel = sys.argv[sys.argv.index("--") + 1:][:2]
#        Name (Datei)        Länge  Dreiecke nah, fern
AUTOS = [("urban", "gelaendewagen", 4.3, 5200, 1300), ("ace", "kleinwagen", 3.84, 5200, 1300), ("kiri10", "limousine", 4.36, 5200, 1300),
         ("milano", "kompakt", 3.85, 5200, 1300), ("kiri94", "stufenheck", 4.54, 5200, 1300), ("van", "lieferwagen", 4.3, 5200, 1300)]
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

def klasse(m, objekt=""):
    n = m.lower(); ob = objekt.lower()
    if any(w in n for w in ("badges", "interior", "shadow")): return None
    if "transperent" in n and any(w in ob for w in ("headl", "taill", "brakel", "blinker", "light_glass", "lights_glass")): return "licht"   # Streuscheiben der Lampen, sonst grau
    if "transperent" in n or "glass" == n.split(".")[0] or "void" in n: return "glas"
    if "lights" in n or "light" in n: return "licht"
    if "tire" in n or "rim" in n: return "rad"
    if "bodymat" in n or "body" == n.split(".")[0]: return "lack"
    return "rest"

BILD = {}
def farbe_von(mat):
    """Bild (Zeilen von unten) und Grundfarbe eines Stoffs"""
    if mat.name in BILD: return BILD[mat.name]
    img, f = None, (1, 1, 1)
    b = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if b:
        s = b.inputs["Base Color"]; f = tuple(s.default_value)[:3]
        t = next((n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and any(l.to_node == b and l.to_socket == s or l.to_node.type in ("MIX", "MIX_RGB") for o in n.outputs for l in o.links)), None)
        if t and t.image and s.is_linked:
            w, h = t.image.size; a = np.empty(w * h * 4, np.float32); t.image.pixels.foreach_get(a); img = a.reshape(h, w, 4)[:, :, :3]; f = (1, 1, 1)
    BILD[mat.name] = (img, f); return BILD[mat.name]

def lin2srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - .055)

def bauen(name, titel, laenge, stufen):
    bpy.ops.wm.read_factory_settings(use_empty=True); BILD.clear()
    bpy.ops.import_scene.gltf(filepath=f"{src}/{name}/scene.gltf"); bpy.context.view_layer.update()
    ms = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.data.materials and klasse(o.data.materials[0].name, o.name)]
    # Welt → Auto: Länge auf z, Boden auf 0; vorn ist dort, wo Scheinwerfer sind (Name "headl"), sonst gegenüber den Rückleuchten
    P = np.array([o.matrix_world @ v.co for o in ms for v in o.data.vertices]); lo, hi = P.min(0), P.max(0); lang = 0 if hi[0] - lo[0] > hi[1] - lo[1] else 1
    mitte = lambda w: np.mean([np.mean([(o.matrix_world @ v.co)[lang] for v in o.data.vertices]) for o in w])
    v = [o for o in ms if "headl" in o.name.lower() or "front" in o.name.lower()]; h = [o for o in ms if "brakel" in o.name.lower() or "taill" in o.name.lower() or "rear" in o.name.lower()]
    vz = 1 if (mitte(v) - (lo + hi)[lang] / 2 if v else (lo + hi)[lang] / 2 - mitte(h) if h else FRONT.get(name, 1)) > 0 else -1
    s = laenge / (hi - lo)[lang]; q = 1 - lang; cx, cy = (lo + hi)[q] / 2, (lo + hi)[lang] / 2
    # rechtshändig: (x, y, z) = (quer, hoch, längs)
    qs = -vz if lang == 1 else vz
    ax = np.array([[0, 0, 0], [0, 0, s], [0, 0, 0]], float); ax[0][q] = s * qs; ax[2][lang] = s * vz
    assert np.linalg.det(ax) > 0, name
    um = lambda p: (p - np.array([cx if q == 0 else cy, cx if q == 1 else cy, lo[2]])) @ ax.T
    gruppen = {}
    for o in ms: gruppen.setdefault(klasse(o.data.materials[0].name, o.name), []).append(o)
    rad = um(np.array([o.matrix_world @ v.co for o in gruppen["rad"] for v in o.data.vertices])); achsen = []
    for vorn in (True, False):
        r = rad[(rad[:, 2] > 0) == vorn]; a, b = r.min(0), r.max(0); achsen.append([round(float((a[1] + b[1]) / 2), 3), round(float((a[2] + b[2]) / 2), 3), round(float((b[1] - a[1]) / 2), 3)])
    tri = lambda l: sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in l)
    voll = {k: tri(l) for k, l in gruppen.items()}; out = []
    for ziel_n in stufen:
        # Karosserie behält am meisten; alles Übrige teilt sich den Rest
        anteil = {"lack": .46, "rad": .28, "rest": .12, "glas": .08, "licht": .06}; teile = {}
        for k, l in gruppen.items():
            ratio = min(1, ziel_n * anteil[k] / voll[k]); V, N, F, I = [], [], [], []; seen = {}
            for o in l:
                m = o.modifiers.new("d", "DECIMATE"); m.ratio = ratio; m.use_collapse_triangulate = True
                e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); me.calc_normals_split()
                uv = me.uv_layers.active.data if me.uv_layers.active else None; img, f = farbe_von(o.data.materials[0]); mw = np.array(o.matrix_world); nm = np.linalg.inv(mw[:3, :3]).T
                for t in me.loop_triangles:
                    for li in t.loops:
                        vi = me.loops[li].vertex_index; p = um((mw @ np.array([*me.vertices[vi].co, 1]))[:3]); n = ax @ (nm @ np.array(me.loops[li].normal)); n /= np.linalg.norm(n) or 1
                        if img is not None and uv:
                            u0, v0 = uv[li].uv
                            if k == "rad" or k == "licht" or k == "glas":   # etwas zur Flächenmitte rücken, sonst greift die Ecke in den Nachbarn im Bild
                                us = [uv[j].uv for j in t.loops]; mu, mv = sum(a[0] for a in us) / 3, sum(a[1] for a in us) / 3; u0, v0 = u0 * .75 + mu * .25, v0 * .75 + mv * .25
                            H, W = img.shape[:2]; y0, x0 = int(v0 % 1 * H) % H, int(u0 % 1 * W) % W; c = img[max(0, y0 - 2):y0 + 3, max(0, x0 - 2):x0 + 3].mean((0, 1))
                        else: c = lin2srgb(np.array(f))
                        if k == "lack": c = np.array([.92] * 3) if img is None or c.max() > .25 else c
                        if k == "licht" and p[2] > 0 and c.max() - c.min() < .2: c = np.maximum(c, [.74, .77, .8])   # Scheinwerfer hell, auch wenn das Bild dort dunkel ist
                        if k == "glas": c = np.array([.09, .11, .14])
                        key = (*np.round(p * 1000).astype(int), *np.round(n * 12).astype(int), *np.round(np.clip(c, 0, 1) * 16).astype(int))
                        j = seen.get(key)
                        if j is None: j = seen[key] = len(V); V.append(p); N.append(n); F.append(c)
                        I.append(j)
                e.to_mesh_clear(); o.modifiers.remove(m)
            V, N, F = np.array(V), np.array(N), np.array(F)
            teile[k] = {"p": b64(np.round(V * 1000).astype("<i2")), "n": b64(np.round(N * 127).astype("i1")), "c": b64(np.round(np.clip(F, 0, 1) * 255).astype("u1")), "i": b64(np.array(I, "<u2"))}
            print("TEIL", titel, k, voll[k], "->", len(I) // 3, "Ecken", len(V))
        out.append(teile)
    a, b = um(P).min(0), um(P).max(0); print("AUTO", titel, "Maße", np.round(b - a, 2), "Achsen", achsen, "vorn", vz)
    return {"name": titel, "hoehe": round(float(b[1]), 3), "achsen": achsen, "nah": out[0], "fern": out[1]}

FRONT = {"van": 1}
A = [bauen(n, t, l, (a, b)) for n, t, l, a, b in AUTOS]
quelle = [f"{t} – Daniel Zhabotinsky (Sketchfab), CC BY 4.0" for t in ("Urban '10", "Ace '11", "Kiri '10", "Milano '95", "Kiri '94", "French delivery van")]
json.dump({"quelle": quelle, "autos": A}, open(ziel, "w"), separators=(",", ":"), ensure_ascii=False)
