# Kellner aus Quaternius "Universal Base Characters" (CC0): Pose, Kleidung, Licht eingebrannt.
# bl/bin/python kellner.py <ubc-ordner> <aus-ordner> [samples] [tex]
import bpy, bmesh, sys, math
from mathutils import Matrix, Vector
UBC, OUT = sys.argv[-4], sys.argv[-3]
SPP, TEX = int(sys.argv[-2]), int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=UBC + "/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf")
for n in ["Hair_SimpleParted", "Hair_Beard"]:
    bpy.ops.import_scene.gltf(filepath=UBC + f"/Hairstyles/Origin at 0/glTF (Godot)/{n}.gltf")
for o in list(bpy.data.objects):
    if o.name.startswith("Icosphere"): bpy.data.objects.remove(o)
ARM = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
BODY = bpy.data.objects["SuperHero_Male"]

def mat(name, col, rough=.6, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m
def srgb(h): return tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4))
M_SHIRT, M_VEST, M_PANTS, M_SHOE = mat("hemd", srgb("F4F1EA"), .7), mat("weste", srgb("1B1B20"), .5), mat("hose", srgb("15151A"), .6), mat("schuh", srgb("0C0C0E"), .25)
M_APRON, M_BOW, M_TRAY, M_CUP = mat("schuerze", srgb("FBFAF6"), .8), mat("fliege", srgb("101012"), .4), mat("tablett", srgb("C9CCD2"), .25, 1), mat("tasse", srgb("F6F3EC"), .2)

# ---- Kleidung: Kopie des Körpers, geglättet (keine Muskeln) und etwas aufgeblasen
vg = {g.index: g.name for g in BODY.vertex_groups}
def dom(v):
    if not v.groups: return ""
    g = max(v.groups, key=lambda g: g.weight); return vg[g.group]
CL = BODY.copy(); CL.data = BODY.data.copy(); CL.name = "kleidung"; S.collection.objects.link(CL)
me = CL.data; me.materials.clear()
# Ruhelage merken: Weste/Hose/Hemd werden im Shader daraus berechnet (saubere Kanten statt Flächen-Treppen)
at = me.attributes.new("ruhe", "FLOAT_VECTOR", "POINT")
for i, v in enumerate(me.vertices): at.data[i].vector = v.co
KL = bpy.data.materials.new("kleid"); KL.use_nodes = True; nt = KL.node_tree; bs = nt.nodes["Principled BSDF"]
A = nt.nodes.new("ShaderNodeAttribute"); A.attribute_name = "ruhe"; X = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(A.outputs["Vector"], X.inputs[0])
def M(op, a, b=None):
    n = nt.nodes.new("ShaderNodeMath"); n.operation = op
    for k, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[k].default_value = v
        else: nt.links.new(v, n.inputs[k])
    return n.outputs[0]
# Ruhelage nur grob (Arm oder Rumpf), die Kanten aus der Endlage: Glätten verschiebt Punkte seitlich
TC = nt.nodes.new("ShaderNodeTexCoord"); F = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(TC.outputs["Object"], F.inputs[0])
rax = M("ABSOLUTE", X.outputs[0]); x, y, z = F.outputs[0], F.outputs[1], F.outputs[2]; ax = M("ABSOLUTE", x)
hose = M("LESS_THAN", z, 1.0)
rumpf = M("MULTIPLY", M("MULTIPLY", M("GREATER_THAN", z, .999), M("LESS_THAN", z, 1.43)), M("MULTIPLY", M("LESS_THAN", ax, .2), M("LESS_THAN", rax, .21)))
vee = M("MULTIPLY", M("LESS_THAN", y, -.02), M("LESS_THAN", ax, M("MULTIPLY", M("MAXIMUM", M("SUBTRACT", z, 1.17), 0), .42)))
weste = M("MULTIPLY", rumpf, M("SUBTRACT", 1, vee))
schwarz = M("MAXIMUM", hose, weste)
mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (*srgb("F4F1EA"), 1); mx.inputs["B"].default_value = (*srgb("17171C"), 1)
nt.links.new(schwarz, mx.inputs["Factor"]); nt.links.new(mx.outputs["Result"], bs.inputs["Base Color"])
ro = nt.nodes.new("ShaderNodeMapRange"); nt.links.new(schwarz, ro.inputs[0]); ro.inputs[3].default_value = .75; ro.inputs[4].default_value = .45; nt.links.new(ro.outputs[0], bs.inputs["Roughness"])
me.materials.append(KL)
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
dl = bm.verts.layers.deform.active
def dname(v):
    d = v[dl];
    if not d: return ""
    k = max(d.items(), key=lambda kv: kv[1])[0]; return vg[k]
kill = []
for v in bm.verts:
    n = dname(v); z = v.co.z
    if n in ("Head", "neck_01") or n.startswith(("hand_", "index", "middle", "ring", "pinky", "thumb")): kill.append(v)
bmesh.ops.delete(bm, geom=kill, context="VERTS")
# Ärmel etwas über dem Handgelenk enden lassen (Manschette)
bm.to_mesh(me); bm.free()
ZIEL = BODY.copy(); ZIEL.data = BODY.data.copy(); ZIEL.name = "ziel"; S.collection.objects.link(ZIEL)
for m in list(ZIEL.modifiers): ZIEL.modifiers.remove(m)
# Haut unter der Kleidung entfernen: nichts kann mehr durchstechen
bm = bmesh.new(); bm.from_mesh(BODY.data); dl = bm.verts.layers.deform.active
def bdn(v):
    d = v[dl]
    return vg[max(d.items(), key=lambda kv: kv[1])[0]] if d else ""
cover = lambda n: n and not (n in ("Head", "neck_01") or n.startswith(("hand_", "index", "middle", "ring", "pinky", "thumb")))
bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(cover(bdn(v)) for v in f.verts)], context="FACES")
bm.to_mesh(BODY.data); bm.free()
ZIEL.parent = None; ZIEL.matrix_world = BODY.matrix_world.copy(); ZIEL.hide_render = True
sm = CL.modifiers.new("glatt", "SMOOTH"); sm.factor = 1; sm.iterations = 20
sw = CL.modifiers.new("drueber", "SHRINKWRAP"); sw.target = ZIEL; sw.wrap_method = "NEAREST_SURFACEPOINT"; sw.wrap_mode = "OUTSIDE_SURFACE"; sw.offset = .012
CL.modifiers.move(CL.modifiers.find("glatt"), 0); CL.modifiers.move(CL.modifiers.find("drueber"), 1)

# Haare dunkelbraun (die Textur ist grau, die Farbe kommt sonst aus Quaternius' Shader)
for m in bpy.data.materials:
    if "Hair" in m.name and m.use_nodes:
        nt = m.node_tree; b = [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"][0]; li = b.inputs["Base Color"].links
        if li:
            mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1
            nt.links.new(li[0].from_socket, mx.inputs["A"]); mx.inputs["B"].default_value = (*srgb("3A2618"), 1); nt.links.new(mx.outputs["Result"], b.inputs["Base Color"])
# ---- Pose: linker Arm hängt (winkt in der App), rechter Arm trägt Tablett
bpy.context.view_layer.objects.active = ARM; bpy.ops.object.mode_set(mode="POSE")
def rot(bn, axis, deg):
    pb = ARM.pose.bones[bn]; h = (ARM.matrix_world @ pb.head).copy()
    R = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h)
    pb.matrix = ARM.matrix_world.inverted() @ R @ ARM.matrix_world @ pb.matrix; bpy.context.view_layer.update()
rot("upperarm_l", "Y", 76); rot("lowerarm_l", "X", -12)
rot("upperarm_r", "Y", -78); rot("upperarm_r", "X", -14); rot("lowerarm_r", "X", -82)
rot("hand_r", "Y", -80)
for f in ("index", "middle", "ring", "pinky"):
    for s in ("01", "02", "03"): rot(f"{f}_{s}_l", "Y", 18)
bpy.ops.object.mode_set(mode="OBJECT")
hand_r = ARM.matrix_world @ ARM.pose.bones["hand_r"].head; pivot = ARM.matrix_world @ ARM.pose.bones["upperarm_l"].head
print("PIVOT", tuple(pivot), "HAND", tuple(hand_r))

# ---- Schürze, Fliege, Tablett mit Tasse
co = [ZIEL.matrix_world @ v.co for v in ZIEL.data.vertices]
hip = [c for c in co if .95 < c.z < 1.0 and abs(c.x) < .25]; hx = max(abs(c.x) for c in hip); hy = min(c.y for c in hip)
neck = [c for c in co if 1.47 < c.z < 1.50 and abs(c.x) < .03]; ny = min(c.y for c in neck)
print("HUEFTE", hx, hy, "HALS", ny)
def apron():
    bm = bmesh.new(); rows = []
    for i in range(9):
        t = i / 8; z = 1.02 - t * .58; w = hx * (1.02 + .25 * t); d = -hy + .03 + .05 * t; row = []
        for j in range(13):
            a = math.radians(-80 + 160 * j / 12); row.append(bm.verts.new((math.sin(a) * w, -math.cos(a) * d * 1.0 - .0, z)))
        rows.append(row)
    for i in range(8):
        for j in range(12): bm.faces.new((rows[i][j], rows[i][j+1], rows[i+1][j+1], rows[i+1][j]))
    me = bpy.data.meshes.new("schuerze"); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new("schuerze", me); S.collection.objects.link(o)
    o.data.materials.append(M_APRON); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = .006; o.modifiers.new("sub", "SUBSURF").levels = 1
    # Bund
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.02, location=(0, 0, 1.03)); b = bpy.context.object
    b.scale = (hx * 1.04, -hy + .035, .5); b.data.materials.append(M_APRON); b.name = "bund"
apron()
bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=.03, depth=.05, location=(.026, ny - .015, 1.485), rotation=(0, math.radians(-90), 0)); bpy.context.object.data.materials.append(M_BOW)
bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=.03, depth=.05, location=(-.026, ny - .015, 1.485), rotation=(0, math.radians(90), 0)); bpy.context.object.data.materials.append(M_BOW)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.012, location=(0, ny - .018, 1.485)); bpy.context.object.data.materials.append(M_BOW)
tz = hand_r.z + .035
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.17, depth=.012, location=(hand_r.x + .02, hand_r.y - .06, tz)); bpy.context.object.data.materials.append(M_TRAY)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.035, depth=.06, location=(hand_r.x + .06, hand_r.y - .1, tz + .036)); bpy.context.object.data.materials.append(M_CUP)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.06, depth=.006, location=(hand_r.x + .06, hand_r.y - .1, tz + .009)); bpy.context.object.data.materials.append(M_CUP)

# ---- alles zu festen Netzen machen (Pose + Modifikatoren anwenden), Armgruppe merken
for o in [o for o in S.objects if o.type == "MESH" and o is not ZIEL]:
    o.select_set(True)
bpy.context.view_layer.objects.active = BODY
bpy.ops.object.convert(target="MESH")
bpy.data.objects.remove(ZIEL)
bpy.context.view_layer.objects.active = BODY; BODY.select_set(True)
bpy.ops.object.join()
K = bpy.context.object; K.name = "kellner"
bpy.data.objects.remove(ARM)
# Netz aufräumen
bm = bmesh.new(); bm.from_mesh(K.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(K.data); bm.free()

# ---- Licht und Einbrennen (wie das Café: warm von oben/vorn)
S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = SPP
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("C9B9A2"), 1); W.node_tree.nodes["Background"].inputs[1].default_value = .55
def light(t, loc, e, col="FFE8C8", size=2):
    d = bpy.data.lights.new(t, "AREA"); d.energy = e; d.size = size; d.color = srgb(col); o = bpy.data.objects.new(t, d); o.location = loc; S.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
light("haupt", (1.2, -2.2, 3.0), 260); light("fill", (-2, -1.5, 1.8), 70, "DDE6FF"); light("rand", (0, 2, 2.6), 90)
uv = K.data.uv_layers.new(name="bake"); K.data.uv_layers.active = uv
bpy.context.view_layer.objects.active = K; K.select_set(True)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004); bpy.ops.object.mode_set(mode="OBJECT")
img = bpy.data.images.new("kellner", TEX, TEX)
for m in K.data.materials:
    m.use_nodes = True; n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; n.select = True; m.node_tree.nodes.active = n
    # Texturknoten der Originale an die erste UV binden
    for t in m.node_tree.nodes:
        if t.type == "TEX_IMAGE" and t is not n:
            u = m.node_tree.nodes.new("ShaderNodeUVMap"); u.uv_map = K.data.uv_layers[0].name; m.node_tree.links.new(u.outputs[0], t.inputs[0])
S.render.bake.margin = 6
bpy.ops.object.bake(type="COMBINED")
img.filepath_raw = OUT + "/kellner-roh.png"; img.file_format = "PNG"; img.save()
# alte UV weg, nur Einbrenn-UV bleibt
while len(K.data.uv_layers) > 1:
    K.data.uv_layers.remove(K.data.uv_layers[0])
bpy.ops.wm.save_as_mainfile(filepath=OUT + "/kellner.blend")
open(OUT + "/pivot.txt", "w").write("%f %f %f" % tuple(pivot))
print("FERTIG")
