import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(p):
    bpy.ops.wm.obj_import(filepath=p, forward_axis='Y', up_axis='Z'); return bpy.context.selected_objects[0]
col=imp('/tmp/cloth/col.obj'); cl=imp('/tmp/cloth/cloth.obj')
m=col.modifiers.new('c','COLLISION'); col.collision.thickness_outer=0.012; col.collision.cloth_friction=8
pin=np.load('/tmp/cloth/pin.npy'); vg=cl.vertex_groups.new(name='pin'); vg.add([int(i) for i in np.nonzero(pin)[0]],1.0,'REPLACE')
c=cl.modifiers.new('cloth','CLOTH'); s=c.settings
s.quality=15; s.mass=0.3; s.tension_stiffness=15; s.compression_stiffness=15; s.shear_stiffness=5; s.bending_stiffness=1.0
s.air_damping=2; s.vertex_group_mass='pin'
c.collision_settings.collision_quality=4; c.collision_settings.distance_min=0.01; c.collision_settings.use_self_collision=True; c.collision_settings.self_distance_min=0.006
sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=120; c.point_cache.frame_end=120
for fr in range(1,121): sc.frame_set(fr)
dg=bpy.context.evaluated_depsgraph_get(); ev=cl.evaluated_get(dg); me=ev.to_mesh()
V=np.array([v.co[:] for v in me.vertices]); FF=np.array([[*p.vertices] for p in me.polygons]); np.save('/tmp/cloth/outf.npy',FF); np.save('/tmp/cloth/out.npy',V); print('OK',V.shape)
