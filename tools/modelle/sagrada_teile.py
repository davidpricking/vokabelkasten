#!/usr/bin/env python3
"""Bereitet die zwei freien Teile für sagrada_bau.py vor (beide Sketchfab, CC BY 4.0): Scan des Geburtsportals (vmiguel) mit den Farben der Fotos je Punkt
und die Turmspitze Sant Maties (mercieralzina), nach Höhe eingefärbt.
  blender -b -P tools/modelle/sagrada_teile.py -- <portal.glb> <spitze.glb> <teile-ordner>"""
import bpy, sys, os, math
import numpy as np
portal, spitze, ZIEL = sys.argv[sys.argv.index('--') + 1:][:3]; os.makedirs(ZIEL, exist_ok=True)
def lade(datei):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=datei); M = [o for o in bpy.data.objects if o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
    for o in M: o.select_set(True)
    bpy.context.view_layer.objects.active = M[0]; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply()
    if len(M) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active
def verdichten(o, naht, ziel):
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=naht); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, ziel / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
# ---------- Portal: Farben aus den Fototexturen an die Punkte, Ränder ohne echte Daten weg ----------
o = lade(portal); me = o.data; nl = len(me.loops); uv = np.empty(nl * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); lv = np.empty(nl, int); me.loops.foreach_get('vertex_index', lv)
mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt); lm = np.repeat(mi, lt); F = np.zeros((nl, 3)); F[:] = 150
for i, m in enumerate(me.materials):
    t = [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']
    if not t: continue
    b = t[0].image; w, h = b.size; px = np.empty(w * h * 4, np.float32); b.pixels.foreach_get(px); px = px.reshape(h, w, 4)[:, :, :3]; s = lm == i; q = uv[s] % 1; F[s] = px[np.clip((q[:, 1] * h).astype(int), 0, h - 1), np.clip((q[:, 0] * w).astype(int), 0, w - 1)] * 255
cs = np.zeros((len(me.vertices), 3)); cn = np.zeros(len(me.vertices)); np.add.at(cs, lv, F); np.add.at(cn, lv, 1); cs /= np.maximum(cn, 1)[:, None]
a = me.color_attributes.new('f', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[cs / 255, np.ones(len(cs))].ravel().astype(np.float32)); me.color_attributes.active_color = a
# Ränder und vom Programm geschlossene Löcher (große, leere Dreiecke) zuerst weg, sonst verdirbt das Verdichten die Kanten; die Tür bleibt frei
import bmesh
b = bmesh.new(); b.from_mesh(me); weg = []
for f in b.faces:
    m = f.calc_center_median(); e = max(k.calc_length() for k in f.edges)
    if e > .45 and not (abs(m.y) < 3.2 and 4 < m.z < 15) and not (3 < abs(m.y) < 7.2 and m.z < 4 and e < 1.6) or abs(m.y) > 7.55 or m.z > 19.3 or (abs(m.y) < 3 and m.x < -3.6) or (abs(m.y) < 2.9 and m.z < 3.2 and m.x < -3) or m.x < -4: weg.append(f)
bmesh.ops.delete(b, geom=weg, context='FACES'); b.to_mesh(me); b.free(); print('PORTAL weg', len(weg)); verdichten(o, .0005, 66000); me = o.data
P = np.array([v.co[:] for v in me.vertices]); C = np.empty(len(P) * 4, np.float32); me.color_attributes['f'].data.foreach_get('color', C); C = C.reshape(-1, 4)[:, :3] * 255; D = np.array([p.vertices[:] for p in me.polygons])
u, inv = np.unique(D, return_inverse=True); P, C, D = P[u], C[u], inv.reshape(-1, 3)
# Farben beruhigen und an den Stein der Welt angleichen: Helligkeit aus dem Foto, Ton gemischt
hell = C.mean(1, keepdims=True); stein = np.array([201, 168, 124.]) / 164.3; blau = ((C[:, 2] > C[:, 0] + 6) & (abs(P[:, 1]) < 2.7) & (P[:, 0] < -1.9) & (P[:, 2] > 4))[:, None]; C = np.where(blau, C * 1.05, .16 * C + .84 * hell * stein); C = np.clip(C * 1.12, 40, 226)
V = np.stack([P[:, 0] * 1.12 + 38.6, P[:, 1] * 1.12, (P[:, 2] + 1.8) * 1.12 + .2], 1); np.savez_compressed(os.path.join(ZIEL, 'portal.npz'), V=V, F=D, C=C); print('PORTAL', len(V), len(D), V.min(0).round(1), V.max(0).round(1))
# ---------- Turmspitze: auf Höhe 1 ----------
o = lade(spitze); verdichten(o, .00002, 3400); P = np.array([v.co[:] for v in o.data.vertices]); D = np.array([p.vertices[:] for p in o.data.polygons]); lo, hi = P.min(0), P.max(0); mitte = (P[P[:, 2] < lo[2] + .02 * (hi[2] - lo[2])]).mean(0); P = (P - [mitte[0], mitte[1], lo[2]]) / (hi[2] - lo[2])
W = P[D]; z = W[:, :, 2].mean(1); r = np.hypot(W[:, :, 0].mean(1), W[:, :, 1].mean(1)); H = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float); f = np.zeros((len(D), 3))
for grenze, farbe in ((0, '#CDB98F'), (.33, '#B4342A'), (.43, '#DDAE3A'), (.47, '#B4342A'), (.59, '#E7E2D2'), (.67, '#C25A2C'), (.78, '#DDAE3A'), (.84, '#F4F1E6')): f[z >= grenze] = H(farbe)
f[(z > .84) & (r > .045)] = H('#F7F5EC'); f[(z > .84) & (r <= .035)] = H('#B4342A')
np.savez_compressed(os.path.join(ZIEL, 'spitze.npz'), V=W.reshape(-1, 3), F=np.arange(len(D) * 3).reshape(-1, 3), C=np.repeat(f, 3, 0)); print('SPITZE', len(D), P.min(0).round(3), P.max(0).round(3))
