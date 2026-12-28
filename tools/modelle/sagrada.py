#!/usr/bin/env python3
"""Sagrada Família für welt/barcelona: freies CAD-Modell -> kompaktes Netz mit Farben je Punkt ("VKM2", liest loadVKM in welt/stadt.js).
Vorlage: "Sagrada Familia" von wareFLO, Sketchfab 1e6a870501584df28a328d127..., CC BY 4.0 (kein Scan, keine KI). Maße auf 172,5 m Turmhöhe gebracht,
Farben (heller neuer Stein, brauner Stein der Geburtsfassade, bunte Turmspitzen, weißes Kreuz) und Schatten in den Winkeln gerechnet.
  blender -b -P tools/modelle/sagrada.py -- <m.glb> <ausgabe.vkm>
Achsen der Ausgabe: x = Geburtsfassade, y = oben, -z = Apsis; Meter."""
import bpy, sys, math, struct, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = [o for o in bpy.data.objects if o.type == 'MESH'][0]; bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply()
def ed(f): bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); f(); bpy.ops.object.mode_set(mode='OBJECT')
ed(lambda: (bpy.ops.mesh.remove_doubles(threshold=.004), bpy.ops.mesh.quads_convert_to_tris()))
ed(lambda: bpy.ops.mesh.normals_make_consistent(inside=False))
V0 = np.array([v.co[:] for v in o.data.vertices]); top = V0[V0[:, 2].argmax()]; BODEN = 9.0; S = 172.5 / (V0[:, 2].max() - BODEN)
for v in o.data.vertices: v.co = ((v.co.x - top[0]) * S, (v.co.y - top[1]) * S, (v.co.z - BODEN) * S)
o.data.update(); bvh = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
for e in ('e',): m = o.modifiers.new('e', 'EDGE_SPLIT'); m.split_angle = math.radians(38); bpy.ops.object.modifier_apply(modifier='e')
me = o.data; P = np.array([v.co[:] for v in me.vertices]); N = np.array([v.normal[:] for v in me.vertices]); F = np.array([p.vertices[:] for p in me.polygons])
# Turmspitzen: Punkte über 60 m, die im Umkreis von 6 m die höchsten sind
sp = []
for i in np.argsort(-P[:, 2]):
    if P[i, 2] < 60: break
    if all(math.hypot(P[i, 0] - q[0], P[i, 1] - q[1]) > 6 for q in sp): sp.append(P[i])
sp = np.array(sp); print('SPITZEN', [tuple(round(float(c)) for c in q) for q in sp])
H = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
NEU, ALT, PASS, PLATZ, WEISS, ROT, GELB, GRUEN, ZIEGEL, STERN = map(H, ('#DDCBA6', '#B99C74', '#D3C2A2', '#C9C0AF', '#F6F4EC', '#B23A2E', '#E3B23C', '#5F8A56', '#C98F5E', '#F7EDC4'))
C = np.zeros_like(P)
random.seed(1); D = []
while len(D) < 40:
    d = Vector([random.gauss(0, 1) for _ in range(3)]); d.length and D.append(d.normalized())
for i, (p, n) in enumerate(zip(P, N)):
    x, y, z = p; d = np.hypot(sp[:, 0] - x, sp[:, 1] - y); k = d.argmin(); t = sp[k]
    c = ALT if x > 18 and abs(y) < 26 else PASS if x < -18 else NEU
    if z < 6 and n[2] > .8: c = PLATZ
    if d[k] < 6:
        u = t[2] - z
        if t[2] > 165: c = WEISS if u < 21 else NEU                       # Jesusturm mit weißem Kreuz
        elif t[2] > 118 and y > 20: c = STERN if u < 13 else NEU          # Marienturm mit Stern
        elif t[2] > 80:
            if u < 2.5: c = WEISS
            elif u < 6: c = ROT
            elif u < 9: c = GELB
    elif 24 < z < 62 and n[2] > .15 and len(sp) and abs(x) < 40: c = NEU * .97
    nv = Vector(n); q = Vector(p) + nv * .08; frei = ges = 0
    for r in D:
        w = r.dot(nv)
        if w < 0: r = -r; w = -w
        ges += w
        if bvh.ray_cast(q, r, 14)[0] is None: frei += w
    C[i] = c * (.52 + .48 * (frei / ges) ** .8)
Q = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); lo, hi = Q.min(0), Q.max(0)
with open(out, 'wb') as f:
    f.write(b'VKM2' + struct.pack('<II', len(Q), F.size) + struct.pack('<6f', *lo, *hi))
    f.write(np.round((Q - lo) / (hi - lo) * 65535).astype('<u2').tobytes()); f.write(b'\0' * ((-(36 + len(Q) * 6)) % 4)); f.write(F.astype('<u4').tobytes()); f.write(np.clip(C, 0, 255).astype('u1').tobytes())
print('FERTIG', len(Q), 'Punkte', len(F), 'Dreiecke', lo.round(1), hi.round(1))
