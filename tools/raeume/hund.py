# Hund aus Quaternius "Animated Animal Pack" (CC0, ShibaInu.gltf): Ruhepose, Größe, Licht eingebrannt, GLB.
# bl/bin/python hund.py <ShibaInu.gltf> <aus-ordner> [samples] [tex]
import bpy, sys, math, os
from mathutils import Vector
SRC, OUT, SPP, TEX = sys.argv[-4], sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=SRC)
ARM = [o for o in S.objects if o.type == "ARMATURE"][0]
act = bpy.data.actions.get("Idle") or [a for a in bpy.data.actions if a.name.startswith("Idle")][0]
ARM.animation_data_create(); ARM.animation_data.action = act
for t in ARM.animation_data.nla_tracks: t.mute = True
S.frame_set(int(act.frame_range[0]) + 5)
ms = [o for o in S.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]
bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); H = bpy.context.object
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.data.objects.remove(ARM)
for o in [o for o in S.objects if o is not H]: bpy.data.objects.remove(o)
vs = [v.co for v in H.data.vertices]; lo = Vector([min(v[i] for v in vs) for i in range(3)]); hi = Vector([max(v[i] for v in vs) for i in range(3)])
s = .56 / (hi.z - lo.z); print("BOX", lo[:], hi[:], "SKALA", s)
for v in H.data.vertices: v.co = Vector(((v.co.x - (lo.x + hi.x) / 2) * s, (v.co.y - (lo.y + hi.y) / 2) * s, (v.co.z - lo.z) * s))
H.name = "h_koerper"
S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = SPP
def srgb(h): return tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4))
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("C9B9A2"), 1); W.node_tree.nodes["Background"].inputs[1].default_value = .55
def light(t, loc, e, col="FFE8C8", size=1.5):
    d = bpy.data.lights.new(t, "AREA"); d.energy = e; d.size = size; d.color = srgb(col); o = bpy.data.objects.new(t, d); o.location = loc; S.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, .25)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
light("haupt", (.8, -1.6, 2.0), 120); light("fill", (-1.4, -1, 1.0), 30, "DDE6FF"); light("rand", (0, 1.4, 1.6), 40)
bpy.ops.mesh.primitive_plane_add(size=6); F = bpy.context.object; F.name = "boden"   # Boden für Kontaktschatten, wird nicht ausgegeben
fm = bpy.data.materials.new("b"); fm.use_nodes = True; fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*srgb("B9B0A4"), 1); F.data.materials.append(fm)
uv = H.data.uv_layers.new(name="bake"); H.data.uv_layers.active = uv
bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = H; H.select_set(True)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.006); bpy.ops.object.mode_set(mode="OBJECT")
img = bpy.data.images.new("hund", TEX, TEX)
for m in H.data.materials:
    m.use_nodes = True; n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; n.select = True; m.node_tree.nodes.active = n
S.render.bake.margin = 6; bpy.ops.object.bake(type="COMBINED")
img.filepath_raw = OUT + "/hund-roh.png"; img.file_format = "PNG"; img.save()
bpy.data.objects.remove(F)
while len(H.data.uv_layers) > 1: H.data.uv_layers.remove(H.data.uv_layers[0])
pm = bpy.data.materials.new("m_hund"); pm.use_nodes = True; t = pm.node_tree.nodes.new("ShaderNodeTexImage")
im = bpy.data.images.new("ph", 4, 4); im.pixels.foreach_set([1.0] * 64); im.pack(); t.image = im
pm.node_tree.links.new(t.outputs["Color"], pm.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
H.data.materials.clear(); H.data.materials.append(pm)
for p in H.data.polygons: p.material_index = 0
H.vertex_groups.clear(); H["w"] = "tier"
for o in list(S.objects):
    if o.type != "MESH": bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "hund.glb"), export_format="GLB", export_extras=True, export_materials="EXPORT", export_normals=False, export_texcoords=True, export_apply=True)
print("FERTIG", len(H.data.vertices))
