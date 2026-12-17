import bpy,numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath='/tmp/tex/all.obj',forward_axis='Y',up_axis='Z'); o=bpy.context.selected_objects[0]
bpy.context.view_layer.objects.active=o
# Boden fuer AO
bpy.ops.mesh.primitive_plane_add(size=20,location=(0,0,o.bound_box[0][2]-0.01))
bpy.context.view_layer.objects.active=o; o.select_set(True)
o.data.color_attributes.new('ao','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=o.data.color_attributes['ao']
mat=bpy.data.materials.new('m'); mat.use_nodes=True; o.data.materials.append(mat)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48
sc.render.bake.target='VERTEX_COLORS'; sc.world=bpy.data.worlds.new('w'); sc.world.light_settings.distance=0.12
for ob in bpy.context.scene.objects: ob.select_set(ob==o)
bpy.ops.object.bake(type='AO')
a=o.data.color_attributes['ao'].data; v=np.array([c.color[0] for c in a]); np.save('/tmp/tex/ao.npy',v); print('OK',v.shape,v.min(),v.mean())
