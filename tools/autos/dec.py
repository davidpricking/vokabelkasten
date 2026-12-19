import bpy,sys
a=sys.argv[sys.argv.index('--')+1:]; src,dst,ziel=a[0],a[1],int(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
tot=sum(len(o.data.polygons) for o in ms)
for o in ms:
    for p in o.data.polygons: pass
tri=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in ms)
r=min(1,ziel/max(1,tri))
for o in ms:
    m=o.modifiers.new('d','DECIMATE'); m.ratio=r; m.use_collapse_triangulate=True
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_apply=True)
print('TRI',tri,'->',round(tri*r))
