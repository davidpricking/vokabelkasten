import bpy,sys,numpy as np,bmesh
p,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p)
V=[];F=[];o_=0
dg=bpy.context.evaluated_depsgraph_get()
for o in bpy.context.scene.objects:
    if o.type!='MESH': continue
    me=o.evaluated_get(dg).to_mesh(); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(me)
    M=o.matrix_world; v=np.array([(M@x.co)[:] for x in me.vertices]); f=np.array([[*t.vertices] for t in me.polygons])
    V.append(v);F.append(f+o_);o_+=len(v)
V=np.concatenate(V);V=np.c_[V[:,0],V[:,2],-V[:,1]]; np.savez(out,X=V,f=np.concatenate(F)); print('OK',V.shape)
