"""Baut die zwei Objekte der Eselsbrücke „ladder → Leder → Leiter“ als GLB für three.js.

Aufruf (Cloud-Container: Blender 4.0, auf Davids PC: Blender 5.3, beide gehen):
  blender -b --factory-startup -P leder_leiter_glb.py -- ../beispiele/leder-leiter.glb

Zeigt das Muster für jedes eigene Objekt:
  1. Form aus Grundkörpern + Modifikatoren (Bevel = runde Kanten fangen Licht, das wirkt sofort echter).
  2. Texturen als BILD (numpy → PNG), weil prozedurale Blender-Knoten NICHT ins GLB exportiert werden.
     Farbbild + Normalenbild (Narbung, Maserung) + Rauheit im Principled BSDF.
  3. Modifikatoren anwenden, Maßstab in Metern, Ursprung unten Mitte, Namen setzen (three.js findet sie per Name).
  4. Export glTF binär, +Y oben, nur ausgewählte Objekte, Texturen eingebettet.
Lieber echte Scans nehmen, wenn es sie gibt (Sketchfab CC BY/CC0, Smithsonian CC0, Poly Haven CC0) und nur
nachbauen, was es nicht gibt. Dreiecke: je Objekt ≤ 20 000 fürs Handy.
"""
import bpy, bmesh, sys, os, math, tempfile
import numpy as np

ziel = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
tmp = tempfile.mkdtemp()
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(7)


def rausch(n, oktaven=5, start=4):
    """Kachelbares Wertrauschen n×n (0…1), mehrere Oktaven, ohne Zusatzpakete."""
    out = np.zeros((n, n))
    for o in range(oktaven):
        k = start * 2 ** o
        g = rng.random((k, k))
        x = np.linspace(0, k, n, endpoint=False)
        i0 = np.floor(x).astype(int); f = x - i0; f = f * f * (3 - 2 * f); i1 = (i0 + 1) % k
        a = g[np.ix_(i0, i0)] * (1 - f)[None, :] + g[np.ix_(i0, i1)] * f[None, :]
        b = g[np.ix_(i1, i0)] * (1 - f)[None, :] + g[np.ix_(i1, i1)] * f[None, :]
        out += (a * (1 - f)[:, None] + b * f[:, None]) / 2 ** o
    return (out - out.min()) / (out.max() - out.min())


def bild(name, rgb):
    """numpy (h, w, 3) 0…1 → Blender-Bild, als PNG gepackt (landet im GLB)."""
    h, w, _ = rgb.shape
    im = bpy.data.images.new(name, w, h, alpha=False)
    px = np.concatenate([rgb, np.ones((h, w, 1))], axis=2)[::-1].astype(np.float32).ravel()
    im.pixels.foreach_set(px)
    p = os.path.join(tmp, name + '.png'); im.filepath_raw = p; im.file_format = 'PNG'; im.save(); im.pack()
    return im


def normalen(hoehe, staerke):
    gy, gx = np.gradient(hoehe * staerke)
    n = np.dstack([-gx, -gy, np.ones_like(hoehe)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def material(name, farbe, normal, rau, glanz=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = farbe; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = normal; tn.image.colorspace_settings.name = 'Non-Color'
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rau
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = glanz   # Blender 4.x/5.x
    return m


N = 512
# ---------- Leder: Narbung (Zellmuster) + Flecken, warmes Braun ----------
nar = rausch(N, 6, 16); flecken = rausch(N, 3, 3)
poren = (rausch(N, 2, 64) > 0.72) * 0.25
h_leder = 0.6 * nar + 0.4 * rausch(N, 4, 8) - poren
braun = np.array([0.34, 0.15, 0.06]); hell = np.array([0.58, 0.31, 0.12])
farbe_leder = (braun[None, None] * (1 - flecken[..., None]) + hell[None, None] * flecken[..., None]) * (0.85 + 0.25 * h_leder[..., None])
m_leder = material('leder', bild('leder_farbe', np.clip(farbe_leder, 0, 1)), bild('leder_normal', normalen(h_leder, 6)), 0.55, 0.4)

# ---------- Holz: Maserung entlang v ----------
v = np.linspace(0, 1, N)[:, None]; u = np.linspace(0, 1, N)[None, :]
mas = np.sin((u * 40 + rausch(N, 3, 4) * 6) * math.pi) * 0.5 + 0.5
h_holz = 0.7 * mas + 0.3 * rausch(N, 5, 8)
holz_d = np.array([0.42, 0.25, 0.12]); holz_h = np.array([0.72, 0.50, 0.30])
farbe_holz = holz_d[None, None] * (1 - mas[..., None]) + holz_h[None, None] * mas[..., None]
farbe_holz = farbe_holz * (0.9 + 0.15 * rausch(N, 3, 2)[..., None])
m_holz = material('holz', bild('holz_farbe', np.clip(farbe_holz, 0, 1)), bild('holz_normal', normalen(h_holz, 3)), 0.6, 0.3)


def anwenden(ob):
    bpy.context.view_layer.objects.active = ob
    for mod in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=mod.name)


# ---------- Leder: gewölbtes, weich gefaltetes Stück 0,38 × 0,5 m, 6 mm dick ----------
bpy.ops.mesh.primitive_grid_add(x_subdivisions=40, y_subdivisions=56, size=1)
leder = bpy.context.object; leder.name = 'leder'
for vtx in leder.data.vertices:
    x, y = vtx.co.x * 0.38, vtx.co.y * 0.5
    wnk = math.atan2(y, x + 1e-6)
    rand = 1 - 0.025 * math.cos(5 * wnk + 1) - 0.02 * math.cos(3 * wnk)  # leicht unregelmäßiger Rand wie bei einer Haut
    vtx.co.x, vtx.co.y = x * rand, y * rand
    vtx.co.z = 0.05 * math.sin(y * 5.0) + 0.03 * x * x * 8           # weiche Welle + hochgezogene Ränder
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.unwrap(); bpy.ops.object.mode_set(mode='OBJECT')
leder.modifiers.new('dicke', 'SOLIDIFY').thickness = 0.006
bv = leder.modifiers.new('kante', 'BEVEL'); bv.width = 0.002; bv.segments = 2
anwenden(leder)
leder.rotation_euler = (math.radians(-90), 0, 0)                     # hochkant stellen (Blender z → three.js y)
leder.data.materials.append(m_leder)
bpy.ops.object.shade_smooth()

# ---------- Leiter: 2 Holme 1,8 m + 7 Sprossen ----------
teile = []
for sx in (-0.22, 0.22):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(sx, 0, 0.9)); h = bpy.context.object
    h.scale = (0.045, 0.03, 1.8); teile.append(h)
for i in range(7):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.016, depth=0.44, location=(0, 0, 0.18 + i * 0.24), rotation=(0, math.radians(90), 0))
    teile.append(bpy.context.object)
for t in teile:
    bpy.context.view_layer.objects.active = t; bpy.ops.object.transform_apply(scale=True, rotation=True)
bpy.ops.object.select_all(action='DESELECT')
for t in teile: t.select_set(True)
bpy.context.view_layer.objects.active = teile[0]; bpy.ops.object.join()
leiter = bpy.context.object; leiter.name = 'leiter'
bv = leiter.modifiers.new('kante', 'BEVEL'); bv.width = 0.004; bv.segments = 2; bv.limit_method = 'ANGLE'
anwenden(leiter)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.cube_project(cube_size=0.4); bpy.ops.object.mode_set(mode='OBJECT')
leiter.data.materials.append(m_holz)
bpy.ops.object.shade_smooth()

# Ursprung unten Mitte, Dreiecke zählen
for ob in (leder, leiter):
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.transform_apply(rotation=True)
    ys = [v.co.y for v in ob.data.vertices]; zs = [v.co.z for v in ob.data.vertices]
    tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    print(ob.name, 'Dreiecke', tri)

bpy.ops.object.select_all(action='DESELECT'); leder.select_set(True); leiter.select_set(True)
bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_yup=True,
                          export_apply=True, export_image_format='JPEG')   # JPEG-Texturen halten das GLB klein
print('geschrieben', ziel, os.path.getsize(ziel) // 1024, 'KB')
