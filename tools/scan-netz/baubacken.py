"""Ein Stück eines Baus verdichten und Farbe backen. blender -b -P baubacken.py -- <ordner> <stück | stadt>"""
import bpy, bmesh, sys, json, glob, time, numpy as np
Z, t = sys.argv[sys.argv.index('--') + 1:][:2]; t0 = time.time(); P = json.load(open(Z + '/plan.json')); d = np.load(Z + '/voll.npz'); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
V, F, U, T, G = d['V'], d['F'], d['U'], d['T'], d['G']; K = {k: v['k'] for k, v in P['teile'].items()}; ST = P['stadt'] if t == 'stadt' else dict(stufen=[P['teile'][t]['n']], bild=P['teile'][t]['bild'])
if t != 'stadt':                                                               # nur das Stück und 40 cm Rand darum
    m = V[F]; k = np.ones(len(F), bool)
    for i, (a, b) in enumerate(K[t]): k &= (m[:, :, i].max(1) > a - .4) & (m[:, :, i].min(1) < b + .4)
    F, T = F[k], T[k]; u, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); V, U, G = V[u], U[u], G[u]
me = bpy.data.meshes.new('voll'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i4')); me.polygons.foreach_set('loop_total', np.full(len(F), 3, 'i4'))
me.uv_layers.new(name='u').data.foreach_set('uv', U[F].ravel()); me.attributes.new('g', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', (G if G.ndim == 2 else np.repeat(G[:, None], 3, 1)).astype('f4').ravel())      # Helligkeit, auf Wunsch je Farbe
for i in range(len(glob.glob(Z + '/bild*.png'))):
    m = bpy.data.materials.new('b%d' % i); me.materials.append(m)
    if not (T == i).any(): continue
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); q = nt.nodes.new('ShaderNodeTexImage'); q.image = bpy.data.images.load(f'{Z}/bild{i}.png'); e = nt.nodes.new('ShaderNodeEmission'); a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'g'; u = nt.nodes.new('ShaderNodeOutputMaterial'); v = nt.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY'; nt.links.new(q.outputs[0], v.inputs[0]); nt.links.new(a.outputs['Vector'], v.inputs[1]); nt.links.new(v.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], u.inputs[0])
me.polygons.foreach_set('material_index', T); me.update(); me.validate(); hi = bpy.data.objects.new('voll', me); sc.collection.objects.link(hi)
def allein(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
lo = hi.copy(); lo.data = me.copy(); sc.collection.objects.link(lo); allein(lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.004 if t != 'stadt' else .02); bpy.ops.object.mode_set(mode='OBJECT')
def duenn(o, n): m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(o.data.polygons)); allein(o); bpy.ops.object.modifier_apply(modifier='d')
def ebenen(bm, kasten, weg):                                                   # genau an den Trennebenen teilen, was außen liegt fällt auf Wunsch weg
    for i, (a, b) in enumerate(kasten):
        for w, s in ((a, -1), (b, 1)):
            if abs(w) > 90: continue
            n = [0, 0, 0]; n[i] = s; c = [0, 0, 0]; c[i] = w; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=c, plane_no=n, clear_outer=weg)
def ohne(bm):                                                                  # ein Kasten im Stück, der ein eigenes Stück ist
    O = P['teile'].get(t, {}).get('ohne')
    if O: ebenen(bm, O, False); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(a < x < b for x, (a, b) in zip(f.calc_center_median(), O))], context='FACES')
duenn(lo, ST['stufen'][0] * (1 if t == 'stadt' else 1.12))
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
bm = bmesh.new(); bm.from_mesh(lo.data); ebenen(bm, [(-99, 99), (P['boden'], 99), (-99, 99)] if t == 'stadt' else [(a, b) if i != 1 else (max(a, P['boden']), b) for i, (a, b) in enumerate(K[t])], True); ohne(bm); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(lo.data); bm.free()
ACHSEN = np.array([[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]], float); RU = [((0, 0, -1), (0, 1, 0)), ((0, 0, 1), (0, 1, 0)), ((1, 0, 0), (0, 1, 0)), ((-1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 0, -1)), ((1, 0, 0), (0, 0, 1))]
def lese(q):
    L = np.empty(len(q.loops), 'i4'); q.loops.foreach_get('vertex_index', L); v = np.empty(len(q.vertices) * 3, 'f4'); q.vertices.foreach_get('co', v); return L.reshape(-1, 3), v.reshape(-1, 3).astype(float)
def richtung(q):
    """Jedes Dreieck bekommt eine der sechs Himmelsrichtungen, geglättet über die Nachbarn: So liegen Wand und Relief im Bild als großes, zusammenhängendes Stück"""
    L, v = lese(q); p = v[L]; n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; D = n @ ACHSEN.T; e = np.sort(np.r_[L[:, [0, 1]], L[:, [1, 2]], L[:, [2, 0]]], 1); f = np.tile(np.arange(len(L)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, f = e[o], f[o]; g = (e[1:] == e[:-1]).all(1); a, b = f[:-1][g], f[1:][g]
    W = np.maximum(D, 0) ** 2 * [1, 1, 1, 1, .7, .7]
    for _ in range(12): S = W * .35; np.add.at(S, a, X := (W[b] if _ == 0 else K1[b])); np.add.at(S, b, W[a] if _ == 0 else K1[a]); S[D < .12] = -1; k = S.argmax(1); K1 = np.eye(6)[k] * .8 + W * .4
    return k, L, v
allein(lo); lo.data.uv_layers.new(name='u'); kl, Lf, Vf = richtung(lo.data); uv = np.empty((len(Lf), 3, 2)); 
for i, (r, h) in enumerate(RU): m = kl == i; uv[m] = np.stack([Vf[Lf[m]] @ np.array(r, float), Vf[Lf[m]] @ np.array(h, float)], -1) + [200 * i, 0]
lo.data.uv_layers[0].data.foreach_set('uv', (uv / 2000).astype('f4').ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0007, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth(); print('UV', len(lo.data.polygons), round(time.time() - t0), flush=True)
mt = bpy.data.materials.new('z'); mt.use_nodes = True; lo.data.materials.clear(); lo.data.materials.append(mt); n = mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active = n
im = bpy.data.images.new('farbe', ST['bild'], ST['bild']); n.image = im; sc.render.engine = 'CYCLES'; sc.cycles.samples = 2 if t != 'stadt' else 4; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Standard'; bk = sc.render.bake; bk.use_selected_to_active = True; r = .06 if t != 'stadt' else .3; bk.cage_extrusion = r; bk.max_ray_distance = r * (2.6 if t != 'stadt' else 2); bk.margin = 5
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.object.bake(type='EMIT', use_selected_to_active=True); im.filepath_raw = f'{Z}/{t}.png'; im.file_format = 'PNG'; im.save(); print('FARBE', round(time.time() - t0), flush=True); aus = {}; hi.select_set(False)
def ab(q, g):
    L = np.empty(len(q.loops), 'i4'); q.loops.foreach_get('vertex_index', L); v = np.empty(len(q.vertices) * 3, 'f4'); q.vertices.foreach_get('co', v); uu = np.empty(len(L) * 2, 'f4'); q.uv_layers[0].data.foreach_get('uv', uu); aus.update({'V_' + g: v.reshape(-1, 3), 'L_' + g: L, 'U_' + g: uu.reshape(-1, 2)})
if t != 'stadt': ab(lo.data, 'l0')
else:
    for s, k in enumerate(ST['stufen']):
        if s: duenn(lo, k); ab(lo.data, 'fern'); break
        q = lo.data.copy(); L = np.empty(len(q.loops), 'i4'); bm = bmesh.new(); bm.from_mesh(q)
        for i in range(3):                                                     # an allen Trennebenen teilen
            for a in sorted({w for k in K.values() for w in k[i] if 0 <= abs(w) < 90 and not (i == 1 and w == 0)}): c = [0, 0, 0]; c[i] = a; no = [0, 0, 0]; no[i] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=c, plane_no=no)
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(q); bm.free(); ab(q, 'ganz'); V0, L0, U0 = (aus.pop(x + '_ganz') for x in 'VLU'); m = V0[L0.reshape(-1, 3)].mean(1); frei = np.ones(len(m), bool)
        for g, kk in K.items():
            w = frei.copy()
            for i, (a, b) in enumerate(kk): w &= (m[:, i] > a) & (m[:, i] < b)
            frei &= ~w; l = np.repeat(w, 3); u, inv = np.unique(L0[l], return_inverse=True); aus.update({'V_' + g: V0[u], 'L_' + g: inv.astype('i4'), 'U_' + g: U0[l]})
        print('OHNE STÜCK', frei.sum(), flush=True)
np.savez(f'{Z}/{t}.npz', **aus); print('FERTIG', t, {k[2:]: len(v) // 3 for k, v in aus.items() if k[0] == 'L'}, round(time.time() - t0))
