"""Schritt 2: Netz verdichten, neue Bildlage, Farbe aus dem vollen Scan backen. blender -b -P backen.py -- <ordner> <bildgröße> <dreiecke fein> <mittel> <fern>"""
import bpy, sys, numpy as np, time, glob
a = sys.argv[sys.argv.index('--') + 1:]; Z, S, ST = a[0], int(a[1]), [int(x) for x in a[2:]]; t0 = time.time(); d = np.load(Z + '/voll.npz'); bpy.ops.wm.read_factory_settings(use_empty=True)
V, F, U, T = d['V'], d['F'], d['U'], d['T']; me = bpy.data.meshes.new('voll'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i4')); me.polygons.foreach_set('loop_total', np.full(len(F), 3, 'i4'))
me.uv_layers.new(name='u').data.foreach_set('uv', U[F].ravel())
for i in range(len(glob.glob(Z + '/bild*.png'))):
    m = bpy.data.materials.new('b%d' % i); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{Z}/bild{i}.png'); e = nt.nodes.new('ShaderNodeEmission'); u = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], u.inputs[0]); me.materials.append(m)
me.polygons.foreach_set('material_index', T); me.update(); me.validate(); hi = bpy.data.objects.new('voll', me); sc = bpy.context.scene; sc.collection.objects.link(hi); print('VOLL', len(me.polygons), round(time.time() - t0))
def allein(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
lo = hi.copy(); lo.data = me.copy(); sc.collection.objects.link(lo); allein(lo)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.001); bpy.ops.object.mode_set(mode='OBJECT')
def duenn(o, n): m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(o.data.polygons)); allein(o); bpy.ops.object.modifier_apply(modifier='d')
duenn(lo, ST[0])
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0008); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth(); print('UV', len(lo.data.polygons), round(time.time() - t0))
mt = bpy.data.materials.new('z'); mt.use_nodes = True; lo.data.materials.clear(); lo.data.materials.append(mt); n = mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active = n
im = bpy.data.images.new('farbe', S, S); n.image = im; sc.render.engine = 'CYCLES'; sc.cycles.samples = 2; sc.cycles.use_denoising = False; bk = sc.render.bake; bk.use_selected_to_active = True; bk.cage_extrusion = .05; bk.max_ray_distance = .14; bk.margin = 5
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.object.bake(type='EMIT', use_selected_to_active=True); im.filepath_raw = Z + '/farbe.png'; im.file_format = 'PNG'; im.save(); print('FARBE', round(time.time() - t0)); aus = {'stufen': np.arange(len(ST))}; hi.select_set(False)
for s, k in enumerate(ST):
    if s: duenn(lo, k)
    q = lo.data; L = np.empty(len(q.loops), 'i4'); q.loops.foreach_get('vertex_index', L); v = np.empty(len(q.vertices) * 3, 'f4'); q.vertices.foreach_get('co', v); nn = np.empty(len(q.vertices) * 3, 'f4'); q.vertices.foreach_get('normal', nn); uu = np.empty(len(L) * 2, 'f4'); q.uv_layers[0].data.foreach_get('uv', uu)
    aus.update({f'V{s}': v.reshape(-1, 3), f'L{s}': L, f'U{s}': uu.reshape(-1, 2), f'N{s}': nn.reshape(-1, 3)}); print('STUFE', s, len(L) // 3, round(time.time() - t0))
np.savez(Z + '/netz.npz', **aus)
