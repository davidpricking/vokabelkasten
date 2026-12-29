"""Feines Geburtsportal: verdichtet den Scan auf N Dreiecke, backt Farbe und Feinform (Normalen) aus dem vollen Scan in Bilder. blender -b -P tools/modelle/portal_backen.py -- m.glb N groesse ordner"""
import bpy,bmesh,sys,os,numpy as np,time
q,N,S,Z=sys.argv[sys.argv.index('--')+1:][:4];N=int(N);S=int(S);os.makedirs(Z,exist_ok=True);t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=q)
M=[o for o in bpy.data.objects if o.type=='MESH'];[o.select_set(True) for o in M];bpy.context.view_layer.objects.active=M[0];bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply();bpy.ops.object.join() if len(M)>1 else 0
o=bpy.context.view_layer.objects.active;me=o.data
b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=.0004);weg=[]
for f in b.faces:
    m=f.calc_center_median();e=max(k.calc_length() for k in f.edges)
    if (e>.45 and not(abs(m.y)<3.2 and 4<m.z<15) and not(3<abs(m.y)<7.2 and m.z<4 and e<1.6)) or abs(m.y)>7.55 or m.z>19.3 or (abs(m.y)<3 and m.x<-3.6) or (abs(m.y)<2.9 and m.z<3.2 and m.x<-3) or m.x<-4: weg.append(f)
bmesh.ops.delete(b,geom=weg,context='FACES')
# lose Fetzen weg
b.verts.ensure_lookup_table();ges=set();kl=[]
for v in b.verts:
    if v in ges: continue
    st=[v];ges.add(v);gr=[]
    while st:
        w=st.pop();gr.append(w)
        for k in w.link_edges:
            x=k.other_vert(w)
            if x not in ges: ges.add(x);st.append(x)
    if len(gr)<4000: kl+=gr
bmesh.ops.delete(b,geom=kl,context='VERTS');b.to_mesh(me);b.free();print('SCAN',len(me.polygons),round(time.time()-t0))
lo=o.copy();lo.data=me.copy();bpy.context.collection.objects.link(lo);bpy.ops.object.select_all(action='DESELECT');lo.select_set(True);bpy.context.view_layer.objects.active=lo
m=lo.modifiers.new('d','DECIMATE');m.ratio=N/len(lo.data.polygons);bpy.ops.object.modifier_apply(modifier='d')
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='u');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.2,island_margin=.0015);bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.shade_smooth();print('UV',len(lo.data.polygons),round(time.time()-t0))
for mm in me.materials:
    nt=mm.node_tree;t=[x for x in nt.nodes if x.type=='TEX_IMAGE'][:1];out=[x for x in nt.nodes if x.type=='OUTPUT_MATERIAL'][0];e=nt.nodes.new('ShaderNodeEmission')
    if t: nt.links.new(t[0].outputs['Color'],e.inputs['Color'])
    nt.links.new(e.outputs[0],out.inputs['Surface'])
mt=bpy.data.materials.new('z');mt.use_nodes=True;lo.data.materials.clear();lo.data.materials.append(mt);n=mt.node_tree.nodes.new('ShaderNodeTexImage');mt.node_tree.nodes.active=n
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=1;s.cycles.use_denoising=False;s.cycles.device='CPU';bk=s.render.bake;bk.use_selected_to_active=True;bk.cage_extrusion=.06;bk.max_ray_distance=.15;bk.margin=6;o.select_set(True);lo.select_set(True);bpy.context.view_layer.objects.active=lo
for art in ('farbe','normal','ao'):
    im=bpy.data.images.new(art,S,S);im.colorspace_settings.name='sRGB' if art=='farbe' else 'Non-Color';n.image=im
    if art=='farbe': bpy.ops.object.bake(type='EMIT',use_selected_to_active=True)
    elif art=='normal': bk.normal_space='OBJECT';bpy.ops.object.bake(type='NORMAL',use_selected_to_active=True)
    else: s.cycles.samples=12;s.world=bpy.data.worlds.new('w');bpy.ops.object.bake(type='AO',use_selected_to_active=True)
    im.filepath_raw=f'{Z}/{art}.png';im.file_format='PNG';im.save();print(art,round(time.time()-t0))
me=lo.data;V=np.array([v.co[:] for v in me.vertices]);L=np.array([l.vertex_index for l in me.loops]);U=np.empty(len(L)*2);me.uv_layers[0].data.foreach_get('uv',U);nn=np.array([v.normal[:] for v in me.vertices]);np.savez_compressed(f'{Z}/netz.npz',V=V,L=L,U=U.reshape(-1,2),N=nn);print('FERTIG',len(V),len(L)//3)
