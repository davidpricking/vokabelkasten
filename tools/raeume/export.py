import bpy, os, sys
OUT = sys.argv[1]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(os.path.join(OUT, "gebacken.blend")))
S = bpy.context.scene
OBJS = [o for o in S.objects if o.type == "MESH"]
# Platzhalter-Material mit kleinem Bild je Ziel, damit gltfpack die UV behält
PH = {}
for k in ["atlas", "tafel", "zeitung", "bild", "strasse"]:
    m = bpy.data.materials.new("m_" + k); m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage")
    im = bpy.data.images.new("ph_" + k, 4, 4); im.pixels.foreach_set([1.0] * 64); im.pack(); t.image = im
    nt.links.new(t.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"]); PH[k] = m
# ---------------- Ausgabe: GLB nur mit Geometrie (+ UV "bake"), Bilder liegen als WebP daneben ----------------
for o in OBJS:
    me = o.data
    for uvl in list(me.uv_layers):
        if uvl.name != "bake": me.uv_layers.remove(uvl)
    me.materials.clear(); me.materials.append(PH[o["own"] or "atlas"])
    for p in me.polygons: p.material_index = 0
# gleiche Wörter/Bilder zusammenfügen: wenige Objekte, wenige Draw-Calls
groups = {}
for o in OBJS: groups.setdefault((o.get("w", ""), o["own"], o.get("inst", 0) if o.get("w") else 0), []).append(o)
bpy.ops.object.select_all(action="DESELECT")
for (wd, own, inst), objs in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; j.name = (wd or "raum") + ("_" + own if own else "") + ("%d" % inst if inst else ""); j["w"] = wd; j["own"] = own
for o in list(S.objects):
    if o.type != "MESH": bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "cafe.glb"), export_format="GLB", export_extras=True, export_materials="EXPORT", export_image_format="WEBP", export_normals=False, export_texcoords=True, export_apply=True)
print("fertig", OUT)
