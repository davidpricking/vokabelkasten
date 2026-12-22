# Kellner: Winkarm abtrennen (Drehpunkt Schulter), Platzhalter-Material, GLB ausgeben
import bpy, bmesh, os, sys
from mathutils import Vector
OUT = sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "kellner.blend")); S = bpy.context.scene
K = bpy.data.objects["kellner"]; me = K.data
piv = Vector(map(float, open(os.path.join(OUT, "pivot.txt")).read().split()))
names = {g.index: g.name for g in K.vertex_groups}
armg = {i for i, n in names.items() if n.endswith("_l") and not n.startswith(("thigh", "calf", "foot", "ball", "clavicle"))}
bm = bmesh.new(); bm.from_mesh(me); dl = bm.verts.layers.deform.active
sel = set()
for v in bm.verts:
    d = v[dl]; w = sum(x for k, x in d.items() if k in armg) if d else 0
    if w > .5: sel.add(v)
for f in bm.faces: f.select = all(v in sel for v in f.verts)
bm.to_mesh(me); bm.free()
bpy.context.view_layer.objects.active = K; K.select_set(True)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE"); bpy.ops.mesh.separate(type="SELECTED"); bpy.ops.object.mode_set(mode="OBJECT")
A = [o for o in S.objects if o.type == "MESH" and o is not K][0]
K.name = "k_koerper"; A.name = "k_arm"
S.cursor.location = piv; bpy.ops.object.select_all(action="DESELECT"); A.select_set(True); bpy.context.view_layer.objects.active = A
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
m = bpy.data.materials.new("m_kellner"); m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage")
im = bpy.data.images.new("ph", 4, 4); im.pixels.foreach_set([1.0] * 64); im.pack(); t.image = im
nt.links.new(t.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
for o in (K, A):
    o.vertex_groups.clear(); o["w"] = "person"
    for a in [a.name for a in o.data.attributes if a.name == "ruhe"]: o.data.attributes.remove(o.data.attributes[a])
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0
for o in list(S.objects):
    if o.type != "MESH": bpy.data.objects.remove(o)
print("ARM", len(A.data.vertices), "KOERPER", len(K.data.vertices), "PIVOT", tuple(A.location))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "kellner.glb"), export_format="GLB", export_extras=True, export_materials="EXPORT", export_image_format="WEBP", export_normals=False, export_texcoords=True, export_apply=True)
