# Tiermodell vorbereiten: zusammenfügen, verkleinern (Decimate), auf Zielgröße skalieren, Füße auf 0, Textur verkleinern, als glb (JPEG) speichern
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--')+1:]; src, out, tris, laenge, tex = a[0], a[1], int(a[2]), float(a[3]), int(a[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in bpy.context.scene.objects: o.select_set(False)
# Armaturen/Modifier anwenden
for o in ms:
  bpy.context.view_layer.objects.active=o
  for m in list(o.modifiers):
    try: bpy.ops.object.modifier_apply(modifier=m.name)
    except Exception as e: print('mod',e)
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.join(); o=bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for x in list(bpy.context.scene.objects):
  if x!=o: bpy.data.objects.remove(x, do_unlink=True)
n=sum(len(p.vertices)-2 for p in o.data.polygons)
if n>tris:
  d=o.modifiers.new('d','DECIMATE'); d.ratio=tris/n; bpy.ops.object.modifier_apply(modifier='d')
bpy.context.view_layer.update()
bb=[o.matrix_world@mathutils.Vector(c) for c in o.bound_box]
mn=mathutils.Vector([min(v[i] for v in bb) for i in range(3)]); mx=mathutils.Vector([max(v[i] for v in bb) for i in range(3)])
s=laenge/(mx.y-mn.y)
o.location=(-(mn.x+mx.x)/2*s, -(mn.y+mx.y)/2*s, -mn.z*s); o.scale=(s,s,s)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for mat in bpy.data.materials:
  if not mat.use_nodes: continue
  nt=mat.node_tree
  for l in list(nt.links):
    if l.to_socket.name not in ('Base Color','Surface') : nt.links.remove(l)
  for nd in list(nt.nodes):
    if nd.type=='TEX_IMAGE' and not any(l.from_node==nd for l in nt.links): nt.nodes.remove(nd)
for img in list(bpy.data.images):
  if img.users==0: bpy.data.images.remove(img); continue
  if img.size[0]>tex: img.scale(tex, tex)
print('TRI', sum(len(p.vertices)-2 for p in o.data.polygons), 'MATS', len(o.data.materials))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=80, export_animations=False, export_skins=False, export_morph=False)
