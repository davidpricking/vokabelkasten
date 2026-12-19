"""Fotorealistisches Standbild oder Bildfolge eines GLB mit Cycles (läuft auch ohne Grafikkarte, im Container nur CPU).

  blender -b --factory-startup -P rendern.py -- modell.glb ausgabe.png [--breite 1280] [--hoehe 720] [--samples 64]
          [--hdri studio.hdr] [--drehen 60] [--entrauschen]   (--drehen N: N Bilder rundherum → ausgabe_0001.png …)

Wofür: Zielbild/Vorschau eines Modells, Hintergrundbilder, Standbilder für den Film. Für Bewegung im Film ist
three.js live im Browser meist besser (klein, Stimme wählbar, Spulen). Eevee/Workbench brauchen eine Grafikkarte
(im Cloud-Container: kein EGL, geht nicht) → dort immer Cycles. Zeitbedarf Container: 1280×720, 64 Samples ≈ 20–60 s.
Licht: HDRI (Poly Haven, CC0) gibt echte Spiegelungen; ohne HDRI: Himmel (Nishita) + Sonne + weiche Fülllampe.
"""
import bpy, sys, os, math, argparse
from mathutils import Vector
a = argparse.ArgumentParser(); a.add_argument('glb'); a.add_argument('aus'); a.add_argument('--breite', type=int, default=1280)
a.add_argument('--hoehe', type=int, default=720); a.add_argument('--samples', type=int, default=64)
a.add_argument('--hdri'); a.add_argument('--entrauschen', action='store_true'); a.add_argument('--drehen', type=int, default=0)
o = a.parse_args(sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(o.glb))
obs = [ob for ob in bpy.context.scene.objects if ob.type == 'MESH']
# alle Objekte nebeneinander auf den Boden stellen
x = 0
for ob in obs:
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    w = max(v.x for v in bb) - min(v.x for v in bb)
    ob.location.x += x - min(v.x for v in bb); ob.location.z -= min(v.z for v in bb); x += w + 0.3
bpy.context.view_layer.update()
pts = [ob.matrix_world @ Vector(c) for ob in obs for c in ob.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
mitte = (lo + hi) / 2; groesse = (hi - lo).length

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = o.samples
# Entrauschen: Davids Blender hat OpenImageDenoise, das Debian-Blender im Container nicht → dort mehr Samples
sc.cycles.use_denoising = o.entrauschen
sc.cycles.device = 'CPU'; sc.render.resolution_x = o.breite; sc.render.resolution_y = o.hoehe
sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
sc.view_settings.exposure = -1.0   # Sonne + Himmel sind hell; lieber etwas dunkler, Lichter nicht ausbrennen
welt = bpy.data.worlds.new('welt'); sc.world = welt; welt.use_nodes = True; nt = welt.node_tree; bg = nt.nodes['Background']
if o.hdri:
    env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.abspath(o.hdri)); nt.links.new(env.outputs['Color'], bg.inputs['Color'])
else:
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sun_elevation = math.radians(35); nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.15
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(35))); bpy.context.object.data.energy = 2.5; bpy.context.object.data.angle = math.radians(4)
    bpy.ops.object.light_add(type='AREA', location=mitte + Vector((-groesse, -groesse, groesse))); l = bpy.context.object
    l.data.energy = 60 * groesse ** 2; l.data.size = groesse; l.rotation_euler = (Vector((0, 0, 0)) - Vector((-1, -1, 1))).to_track_quat('-Z', 'Y').to_euler()
# Boden (fängt Schatten)
bpy.ops.mesh.primitive_plane_add(size=groesse * 8, location=(mitte.x, mitte.y, 0)); boden = bpy.context.object
mb = bpy.data.materials.new('boden'); mb.use_nodes = True; mb.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.25, 0.24, 0.23, 1)
mb.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8; boden.data.materials.append(mb)
# Kamera
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 35
ziel = bpy.data.objects.new('ziel', None); sc.collection.objects.link(ziel); ziel.location = mitte
t = cam.constraints.new('TRACK_TO'); t.target = ziel; t.track_axis = 'TRACK_NEGATIVE_Z'; t.up_axis = 'UP_Y'
def kamera(winkel):
    r = groesse * 2.0; cam.location = mitte + Vector((r * math.sin(winkel), -r * math.cos(winkel), groesse * 0.3))
if o.drehen:
    stamm, end = os.path.splitext(o.aus)
    for i in range(o.drehen):
        kamera(2 * math.pi * i / o.drehen); sc.render.filepath = f'{stamm}_{i + 1:04d}{end}'; bpy.ops.render.render(write_still=True)
else:
    kamera(math.radians(-25)); sc.render.filepath = os.path.abspath(o.aus); bpy.ops.render.render(write_still=True)
print('fertig', o.aus)
