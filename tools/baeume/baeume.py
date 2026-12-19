# Erzeugt 6 Pariser Baumarten mit dem Blender-Baumgenerator (Sapling, GPL-Addon; erzeugte Geometrie ist frei) und schreibt
# je Art Äste (Dreiecke) und Blätterkarten (Vierecke) als JSON. Aufruf: blender -b -P baeume.py -- ziel.json
import bpy, addon_utils, sys, json, ast, math, bmesh, random
ziel = sys.argv[sys.argv.index("--") + 1]
P = ast.literal_eval(open("/usr/share/blender/scripts/addons/add_curve_sapling/presets/small_maple.py").read().split("\n", 4)[-1])
ARTEN = {
 "platane":    dict(seed=3, scale=14, shape='2', baseSize=.48, levels=3, branches=(0, 38, 14, 6), length=(1, .42, .55, .45), splitAngle=(14, 22, 18, 0), downAngle=(90, 55, 45, 45), leaves=10, leafScale=.75),
 "kastanie":   dict(seed=7, scale=12, shape='1', baseSize=.42, levels=3, branches=(0, 44, 14, 6), length=(1, .36, .5, .4), splitAngle=(10, 18, 18, 0), downAngle=(90, 62, 45, 45), leaves=11, leafScale=.72),
 "linde":      dict(seed=11, scale=15, shape='7', baseSize=.4, levels=3, branches=(0, 46, 12, 6), length=(1, .32, .45, .4), splitAngle=(6, 14, 16, 0), downAngle=(90, 58, 45, 45), leaves=10, leafScale=.7),
 "ahorn":      dict(seed=5, scale=11, shape='1', baseSize=.42, levels=3, branches=(0, 40, 13, 6), length=(1, .38, .5, .4), splitAngle=(12, 20, 18, 0), downAngle=(90, 50, 45, 45), leaves=11, leafScale=.7),
 "schnurbaum": dict(seed=9, scale=10, shape='2', baseSize=.46, levels=3, branches=(0, 30, 12, 6), length=(1, .5, .5, .45), splitAngle=(24, 30, 20, 0), downAngle=(90, 45, 45, 45), leaves=9, leafScale=.8, curveV=(20, 60, 40, 0)),
 "kirsche":    dict(seed=2, scale=7, shape='6', baseSize=.36, levels=3, branches=(0, 26, 12, 6), length=(1, .55, .5, .4), splitAngle=(20, 26, 18, 0), downAngle=(90, 35, 45, 45), leaves=10, leafScale=.6),
}
out = {}
DUENN = .2
for name, o in ARTEN.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable("add_curve_sapling", default_set=True)
    p = dict(P); p.update(o); p.update(showLeaves=True, leafShape='rect', bevel=True, bevelRes=1, resU=2, useArm=False, makeMesh=False, prune=False, scaleV=0.0)
    p = {k: v for k, v in p.items() if k not in ("presetName", "limitImport", "overwrite", "do_update", "chooseSet")}
    bpy.ops.curve.tree_add(**p)
    tree = [ob for ob in bpy.data.objects if ob.type == 'CURVE'][0]; leaves = [ob for ob in bpy.data.objects if ob.type == 'MESH'][0]
    # Äste selbst als schlanke Röhren aus den Kurvenpunkten bauen (wenige Seiten, dünne Zweige weg – die verdecken die Blätterkarten)
    cd = tree.data; bd = cd.bevel_depth; mw = tree.matrix_world; bp = []; rmax = 0
    import mathutils
    for k, sp in enumerate(cd.splines):
        pts = [(mw @ q.co, q.radius * bd) for q in sp.bezier_points]
        rmax = max([rmax] + [r for _, r in pts])
    for k, sp in enumerate(cd.splines):
        pts = [(mw @ q.co, q.radius * bd) for q in sp.bezier_points]
        if len(pts) < 2 or max(r for _, r in pts) < rmax * DUENN: continue
        pts = pts[::2] + ([pts[-1]] if (len(pts) - 1) % 2 else [])
        n = 6 if k == 0 else 4; rings = []
        for i, (c, r) in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)][0] - pts[max(i - 1, 0)][0]).normalized(); a1 = d.orthogonal().normalized(); a2 = d.cross(a1)
            rings.append([c + (a1 * math.cos(j * 2 * math.pi / n) + a2 * math.sin(j * 2 * math.pi / n)) * max(r, rmax * .012) for j in range(n)])
        for i in range(len(rings) - 1):
            for j in range(n):
                A, B, C2, D = rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n], rings[i + 1][j]
                for v in (A, B, C2, A, C2, D): bp += [v.x, v.z, -v.y]
    dg = bpy.context.evaluated_depsgraph_get()
    def tris(ob, uv=False):
        me = ob.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); mw = ob.matrix_world; uvl = me.uv_layers.active.data if (uv and me.uv_layers) else None
        P, U = [], []
        for t in me.loop_triangles:
            for li in t.loops:
                v = mw @ me.vertices[me.loops[li].vertex_index].co; P += [v.x, v.z, -v.y]
                if uvl: U += list(uvl[li].uv)
        return P, U
    lp, lu = tris(leaves, True)
    # Blätterkarten zu Büscheln zusammenfassen: nur jede 2. Karte behalten (Sapling setzt sehr viele kleine)
    allz = bp[1::3] + lp[1::3]; top = max(allz); s = 2.75 / top
    out[name] = {"ast": [round(v * s, 3) for v in bp], "blatt": [round(v * s, 3) for v in lp], "uv": [round(v, 3) for v in lu]}
    print("ART", name, "Astdreiecke", len(bp) // 9, "Blattdreiecke", len(lp) // 9, "Höhe", round(top, 2), file=sys.stderr)
json.dump(out, open(ziel, "w"))
