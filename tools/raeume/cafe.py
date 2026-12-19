# Pariser Bistro-Café für die Paris-Welt: Blender (bpy) baut Raum und Möbel, Cycles brennt das Licht ein,
# Ausgabe: GLB mit einer Licht-Textur (Atlas) + Detailbildern; in der App unbeleuchtet (MeshBasicMaterial) gezeigt.
# Koordinaten wie in welt/stadt.js (three.js, y oben): B() rechnet in Blender (z oben) um.
# Aufruf: bl/bin/python cafe.py <ausgabeordner> [samples] [atlas]
import bpy, bmesh, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else "out"
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 64
ATLAS = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
os.makedirs(OUT, exist_ok=True)
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def B(x, y, z): return Vector((x, -z, y))
FONT = "/usr/share/fonts/truetype/dejavu/"

# ---------------- Materialien ----------------
MATS = {}
def mat(name, col, rough=.5, metal=0., emit=None, estr=0., img=None, setup=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*col, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if img:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
        if emit: nt.links.new(t.outputs["Color"], p.inputs["Emission Color"])
    if setup: setup(nt, p)
    MATS[name] = m; return m

def checker(nt, p):   # Fliesen 30 cm, schwarz-weiß wie im Bistro
    tc = nt.nodes.new("ShaderNodeTexCoord"); ch = nt.nodes.new("ShaderNodeTexChecker"); ch.inputs["Scale"].default_value = 1 / .3 * .5 * 2
    ch.inputs["Color1"].default_value = (.82, .79, .72, 1); ch.inputs["Color2"].default_value = (.035, .035, .04, 1)
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / .6, 1 / .6, 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], ch.inputs["Vector"]); ch.inputs["Scale"].default_value = 2
    nt.links.new(ch.outputs["Color"], p.inputs["Base Color"])

def marble(nt, p):
    tc = nt.nodes.new("ShaderNodeTexCoord"); n = nt.nodes.new("ShaderNodeTexWave"); n.inputs["Scale"].default_value = 2.2; n.inputs["Distortion"].default_value = 9; n.inputs["Detail"].default_value = 6
    r = nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[0].color = (.55, .55, .56, 1); r.color_ramp.elements[1].position = .12; r.color_ramp.elements[1].color = (.93, .92, .9, 1)
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); nt.links.new(n.outputs["Fac"], r.inputs["Fac"]); nt.links.new(r.outputs["Color"], p.inputs["Base Color"])

def woodgrain(base):
    def f(nt, p):
        tc = nt.nodes.new("ShaderNodeTexCoord"); w = nt.nodes.new("ShaderNodeTexWave"); w.wave_type = "RINGS"; w.inputs["Scale"].default_value = 3; w.inputs["Distortion"].default_value = 6; w.inputs["Detail"].default_value = 3
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (*base, 1); mx.inputs["B"].default_value = (base[0] * .6, base[1] * .55, base[2] * .5, 1)
        nt.links.new(tc.outputs["Object"], w.inputs["Vector"]); nt.links.new(w.outputs["Fac"], mx.inputs["Factor"]); nt.links.new(mx.outputs["Result"], p.inputs["Base Color"])
    return f

WALNUT = mat("nuss", (.16, .075, .035), .45, setup=woodgrain((.16, .075, .035)))
OAK = mat("eiche", (.35, .19, .08), .5, setup=woodgrain((.35, .19, .08)))
PANEL = mat("taefelung", (.12, .05, .025), .4, setup=woodgrain((.12, .05, .025)))
PLASTER = mat("putz", (.78, .6, .38), .9)
CEIL = mat("decke", (.85, .78, .62), .9)
CREAM = mat("creme", (.86, .82, .72), .7)
ZINC = mat("zink", (.62, .63, .64), .28, 1.)
BRASS = mat("messing", (.8, .55, .22), .25, 1.)
CHROME = mat("chrom", (.9, .9, .92), .08, 1.)
BLACK = mat("schwarz", (.02, .02, .022), .4)
IRON = mat("gusseisen", (.03, .03, .03), .55, .6)
RED = mat("rotlack", (.5, .02, .03), .2)
GREEN = mat("gruen", (.02, .16, .08), .35)
WHITE = mat("porzellan", (.9, .9, .88), .15)
COFFEE = mat("kaffee", (.06, .025, .01), .1)
FLOOR = mat("fliesen", (.8, .8, .8), .25, setup=checker)
MARBLE = mat("marmor", (.9, .9, .88), .15, setup=marble)
CANE = mat("geflecht", (.55, .4, .2), .7)
OPAL = mat("opalglas", (.95, .9, .8), .3, emit=(1., .82, .55), estr=6.)
GOLD = mat("gold", (.85, .62, .25), .3, 1.)
LEAF = mat("blatt", (.06, .2, .05), .5)
POT = mat("terrakotta", (.45, .17, .08), .8)
CROISSANT = mat("croissant", (.62, .32, .08), .45)
CROISSANT2 = mat("croissant_dunkel", (.36, .15, .03), .5)
MIRROR = mat("spiegelglas", (.55, .6, .6), .06, .9)
GLASSES = [mat("flasche%d" % i, c, .1) for i, c in enumerate([(.05, .2, .05), (.3, .12, .02), (.5, .4, .1), (.08, .08, .12), (.4, .05, .05)])]

# ---------------- Bilder (Tafel, Zeitung, Bild, Straße) ----------------
def pil_to_img(name, im):
    im = im.convert("RGBA"); w, h = im.size; a = np.asarray(im, dtype=np.float32)[::-1] / 255.
    img = bpy.data.images.new(name, w, h, alpha=True); img.pixels.foreach_set(a.ravel()); img.pack(); return img

def tafel_bild():
    W, H = 900, 560; im = Image.new("RGB", (W, H), (28, 38, 34)); d = ImageDraw.Draw(im)
    rnd = np.random.default_rng(3); n = (rnd.random((H, W)) * 14).astype(np.uint8)
    im = Image.fromarray(np.clip(np.asarray(im).astype(int) + n[..., None] - 7, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    f1 = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf", 86); f2 = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf", 54)
    chalk = (236, 232, 220)
    d.text((W / 2, 80), "Menu", font=f1, fill=chalk, anchor="mm"); d.line((300, 140, 600, 140), fill=chalk, width=4)
    for k, (a, b) in enumerate([("café", "2,00"), ("chocolat", "3,00"), ("croissant", "1,50")]):
        y = 220 + k * 105; d.text((90, y), a, font=f2, fill=chalk, anchor="lm"); d.text((W - 90, y), b, font=f2, fill=(250, 214, 120), anchor="rm")
        for x in range(380, W - 250, 22): d.ellipse((x, y + 10, x + 5, y + 15), fill=(150, 160, 150))
    im = im.filter(ImageFilter.GaussianBlur(.8)); return im

def zeitung_bild():
    W, H = 600, 800; im = Image.new("RGB", (W, H), (236, 230, 214)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT + "DejaVuSerif-Bold.ttf", 78); f2 = ImageFont.truetype(FONT + "DejaVuSerif-Bold.ttf", 34)
    d.text((W / 2, 60), "LE JOURNAL", font=f, fill=(20, 20, 20), anchor="mm"); d.rectangle((24, 112, W - 24, 118), fill=(20, 20, 20))
    d.text((30, 150), "Paris fête le printemps", font=f2, fill=(20, 20, 20), anchor="lm")
    d.rectangle((30, 180, 330, 400), fill=(120, 126, 132)); d.polygon([(60, 400), (180, 230), (300, 400)], fill=(90, 96, 100))
    for c, (x0, y0, y1) in enumerate([(350, 185, 760), (30, 420, 760)]):
        for y in range(y0, y1, 16): d.rectangle((x0, y, x0 + (220 if c == 0 else 290), y + 6), fill=(110, 110, 110))
    for y in range(420, 760, 16): d.rectangle((340, y, 570, y + 6), fill=(110, 110, 110))
    return im

def bild_bild():   # gemaltes Bild: Seine-Ufer bei Abendlicht
    W, H = 600, 450; a = np.zeros((H, W, 3), np.float32); y = np.linspace(0, 1, H)[:, None]
    sky = np.array([.98, .7, .4]) * (1 - y) + np.array([.55, .45, .6]) * y
    a[:] = sky[:, None, :] if sky.ndim == 2 else sky
    im = Image.fromarray((a * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    d.rectangle((0, 300, W, H), fill=(60, 80, 110))
    for i in range(40): x = random.randint(0, W); d.line((x, 300 + random.randint(0, 140), x + 30, 300 + random.randint(0, 140)), fill=(250, 200, 140), width=2)
    d.polygon([(380, 300), (420, 40), (460, 300)], fill=(50, 40, 45)); d.line((395, 200, 445, 200), fill=(50, 40, 45), width=6)
    for x0 in range(0, 340, 60): h = random.randint(120, 190); d.rectangle((x0, 300 - h, x0 + 55, 300), fill=(120, 95, 90))
    im = im.filter(ImageFilter.GaussianBlur(2.5)); return im

def strasse_bild():   # Blick hinaus: Haussmann-Fassade gegenüber im Sonnenlicht
    W, H = 512, 640; im = Image.new("RGB", (W, H), (226, 206, 170)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 60), fill=(150, 190, 230))
    for r in range(5):
        y = 90 + r * 105
        d.rectangle((0, y - 14, W, y - 8), fill=(200, 180, 145))
        for c in range(4):
            x = 30 + c * 125; d.rectangle((x, y, x + 60, y + 78), fill=(70, 80, 95)); d.rectangle((x - 4, y - 4, x + 64, y), fill=(240, 225, 195))
            if r in (1, 4): d.rectangle((x - 10, y + 60, x + 70, y + 66), fill=(30, 30, 30))
    d.rectangle((0, 560, W, H), fill=(110, 105, 100))
    return im.filter(ImageFilter.GaussianBlur(1.2))

IMG_TAFEL = pil_to_img("tafel", tafel_bild()); IMG_ZEIT = pil_to_img("zeitung", zeitung_bild()); IMG_BILD = pil_to_img("bild", bild_bild()); IMG_STR = pil_to_img("strasse", strasse_bild())
TAFEL = mat("tafelbild", (1, 1, 1), .8, img=IMG_TAFEL); ZEIT = mat("zeitungbild", (1, 1, 1), .8, img=IMG_ZEIT); BILD = mat("bildbild", (1, 1, 1), .6, img=IMG_BILD)
STRASSE = mat("strassebild", (1, 1, 1), 1., emit=(1, 1, 1), estr=1.4, img=IMG_STR)

# ---------------- Bauteile ----------------
OBJS = []
INST = [0]   # mehrere gleiche Gegenstände (Tische, Stühle) bleiben getrennte Teile: das Schild zeigt auf den ersten
def finish(o, m, w=None, own=None, bevel=0.):
    if isinstance(m, list):
        for mm in m: o.data.materials.append(mm)
    else: o.data.materials.append(m)
    if w: o["w"] = w
    o["inst"] = INST[0]
    o["own"] = own or ""   # eigenes Bild statt Atlas
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
    OBJS.append(o); return o

def box(name, c, s, m, w=None, rot=0., bevel=.008):
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(*c)); o = bpy.context.object; o.name = name; o.scale = (s[0], s[2], s[1]); o.rotation_euler[2] = rot
    return finish(o, m, w, bevel=bevel)

def cyl(name, c, r, h, m, w=None, v=24, r2=None, rot=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=B(*c))
    else: bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h, location=B(*c))
    o = bpy.context.object; o.name = name
    if rot: o.rotation_euler = rot
    return finish(o, m, w)

def torus(name, c, R, r, m, w=None, rot=(0, 0, 0), maj=32, mn=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=mn, location=B(*c), rotation=rot)
    o = bpy.context.object; o.name = name; return finish(o, m, w)

def sphere(name, c, r, m, w=None, sc=(1, 1, 1), seg=16, ring=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r, location=B(*c)); o = bpy.context.object; o.name = name; o.scale = (sc[0], sc[2], sc[1])
    return finish(o, m, w)

def lathe(name, c, prof, m, w=None, v=28):   # Drehkörper aus Profil [(r, y)] in Metern
    me = bpy.data.meshes.new(name); bm = bmesh.new(); vs = [bm.verts.new((r, 0, y)) for r, y in prof]
    for a, b2 in zip(vs, vs[1:]): bm.edges.new((a, b2))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=v, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = B(*c)
    for p in me.polygons: p.use_smooth = True
    return finish(o, m, w)

def plane(name, c, s, m, normal="z", w=None, own=None):   # normal: Richtung in three-Koordinaten (+x, -x, +z)
    bpy.ops.mesh.primitive_plane_add(size=1, location=B(*c)); o = bpy.context.object; o.name = name; o.scale = (s[0], s[1], 1)
    if normal == "+z": o.rotation_euler = (math.pi / 2, 0, math.pi)        # zeigt zur Kamera (three +z = Blender -y)
    if normal == "+x": o.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    if normal == "-x": o.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    if normal == "+y": pass
    return finish(o, m, w, own)

# --- Raum 8 × 7 m, 3,4 m hoch (x −4…4, z −3,2…3,8)
box("boden", (0, -.05, .3), (8, .1, 7), FLOOR, bevel=0)
box("decke", (0, 3.45, .3), (8, .1, 7), CEIL, bevel=0)
box("wand_hinten", (0, 1.7, -3.25), (8, 3.4, .1), PLASTER, bevel=0)
box("wand_vorn", (0, 1.7, 3.85), (8, 3.4, .1), PLASTER, bevel=0)
box("wand_links", (-4.05, 1.7, .3), (.1, 3.4, 7), PLASTER, bevel=0)
# rechte Wand mit Fensteröffnung (z −1,5…−0,1, y 0,9…2,8)
for nm, c, s in [("wand_r1", (4.05, 1.7, 1.85), (.1, 3.4, 3.9)), ("wand_r2", (4.05, 1.7, -2.35), (.1, 3.4, 1.7)), ("wand_r3", (4.05, .45, -.8), (.1, .9, 1.4)), ("wand_r4", (4.05, 3.1, -.8), (.1, .6, 1.4))]:
    box(nm, c, s, PLASTER, bevel=0)
# Täfelung unten (bis 1,05 m) mit Kassetten, Handlauf, Stuckleiste oben
def taefel(axis, fixed, a0, a1, sign):
    L = a1 - a0; n = max(1, round(L / .9)); st = L / n
    def P(a, y, d): return (fixed + sign * d, y, a) if axis == "z" else (a, y, fixed + sign * d)
    def S(l, h, t): return (t, h, l) if axis == "z" else (l, h, t)
    box("taef_%s%.1f" % (axis, fixed), P((a0 + a1) / 2, .52, .02), S(L, 1.04, .04), PANEL, bevel=0)
    for i in range(n):
        a = a0 + st * (i + .5); box("kass", P(a, .55, .045), S(st - .18, .7, .02), PANEL, bevel=.01)
    box("handlauf", P((a0 + a1) / 2, 1.06, .05), S(L, .06, .06), OAK, bevel=.01)
    box("fussleiste", P((a0 + a1) / 2, .06, .05), S(L, .12, .03), OAK, bevel=.005)
    box("stuck", P((a0 + a1) / 2, 3.33, .05), S(L, .12, .1), CREAM, bevel=.02)
taefel("x", -3.2, -4, 4, 1); taefel("z", -4, -3.2, 3.8, 1); taefel("z", 4, .0, 3.8, -1); taefel("z", 4, -3.2, -1.55, -1)

# --- Fenster rechts mit Sprossen, Blick auf die Straße
for nm, c, s in [("fr_o", (3.98, 2.8, -.8), (.08, .08, 1.5)), ("fr_u", (3.98, .9, -.8), (.08, .08, 1.5)), ("fr_l", (3.98, 1.85, -1.53), (.08, 1.98, .08)), ("fr_r", (3.98, 1.85, -.07), (.08, 1.98, .08)),
                 ("fr_m", (3.98, 1.85, -.8), (.06, 1.9, .05)), ("fr_q1", (3.98, 1.5, -.8), (.06, .05, 1.42)), ("fr_q2", (3.98, 2.2, -.8), (.06, .05, 1.42))]:
    box(nm, c, s, CREAM, w="fenster", bevel=.006)
box("fensterbank", (3.88, .9, -.8), (.32, .06, 1.7), CREAM, w="fenster", bevel=.01)
plane("strasse", (5.3, 1.6, -.8), (9, 4.5), STRASSE, normal="-x", own="strasse")
for i in range(9):   # Markise draußen: rot-weiße Streifen
    box("markise%d" % i, (4.45, 2.95 - .02 * i, -1.55 + i * .19), (.7, .03, .18), RED if i % 2 == 0 else CREAM, bevel=0, rot=0)

# --- Theke: dunkles Holz mit Kassetten, Zinkplatte, Messing-Fußstange
box("theke", (.3, .53, -1.9), (4.6, 1.06, .8), PANEL, w="theke", bevel=.01)
for i in range(5): box("theke_k%d" % i, (-1.6 + i * .95, .55, -1.49), (.75, .7, .03), WALNUT, w="theke", bevel=.012)
box("theke_platte", (.3, 1.1, -1.88), (4.75, .05, .92), ZINC, w="theke", bevel=.012)
cyl("fussstange", (.3, .18, -1.38), .022, 4.5, BRASS, w="theke", v=12, rot=(0, math.pi / 2, 0))
# Barhocker vor der Theke
for x in (-1.2, 1.2):
    cyl("hocker_sitz", (x, .78, -1.05), .18, .05, OAK, v=24); torus("hocker_ring", (x, .3, -1.05), .17, .012, IRON)
    for k in range(4):
        a = k * math.pi / 2 + .5; o = cyl("hocker_bein", (x + math.cos(a) * .12, .39, -1.05 + math.sin(a) * .12), .016, .8, IRON, v=8)
        o.rotation_euler = (math.sin(a) * .12, math.cos(a) * .12, 0)

# --- Rückwand: großer Spiegel mit Goldrahmen und Schrift, Anrichte mit Flaschen und Tassen
box("spiegel", (.3, 2.2, -3.17), (3.2, 1.3, .02), MIRROR, w="spiegel", bevel=0)
for nm, c, s in [("sp_o", (.3, 2.88, -3.16), (3.4, .1, .05)), ("sp_u", (.3, 1.52, -3.16), (3.4, .1, .05)), ("sp_l", (-1.35, 2.2, -3.16), (.1, 1.46, .05)), ("sp_r", (1.95, 2.2, -3.16), (.1, 1.46, .05))]:
    box(nm, c, s, GOLD, w="spiegel", bevel=.015)
box("anrichte", (.3, .5, -2.95), (4.6, 1.0, .5), WALNUT, bevel=.01)
box("anrichte_platte", (.3, 1.02, -2.93), (4.7, .04, .56), MARBLE, bevel=.008)
box("regal", (.3, 1.42, -3.08), (4.4, .03, .26), OAK, bevel=.005)
for i in range(16):
    x = -1.7 + i * .25 + random.uniform(-.03, .03); hgt = random.uniform(.24, .34); g = GLASSES[i % 5]
    lathe("flasche", (x, 1.04, -2.98), [(0, 0), (.04, 0), (.042, .02), (.04, hgt * .62), (.016, hgt * .8), (.013, hgt), (0, hgt)], g, v=12)
for i in range(10):
    x = -1.6 + i * .32; lathe("tasse_regal", (x, 1.435, -3.06), [(0, 0), (.03, 0), (.045, .06), (.04, .065), (0, .065)], WHITE, v=12)
# --- Kaffeemaschine: rot lackiert, Chrom, zwei Brühgruppen, Manometer
M = (1.9, 1.13, -1.98)
box("masch_korpus", (M[0], M[1] + .26, M[2]), (.72, .5, .42), RED, w="maschine", bevel=.04)
box("masch_deckel", (M[0], M[1] + .53, M[2]), (.76, .05, .46), CHROME, w="maschine", bevel=.015)
box("masch_wanne", (M[0], M[1] + .02, M[2] + .16), (.66, .04, .22), CHROME, w="maschine", bevel=.01)
for dx in (-.17, .17):
    cyl("bruehgruppe", (M[0] + dx, M[1] + .3, M[2] + .25), .05, .12, CHROME, w="maschine", v=16, rot=(math.pi / 2, 0, 0))
    cyl("siebtraeger", (M[0] + dx, M[1] + .21, M[2] + .25), .045, .05, CHROME, w="maschine", v=16)
    o = cyl("griff", (M[0] + dx, M[1] + .21, M[2] + .38), .016, .2, BLACK, w="maschine", v=8, rot=(math.pi / 2 - .15, 0, 0))
    lathe("tasse_m", (M[0] + dx, M[1] + .04, M[2] + .25), [(0, 0), (.025, 0), (.035, .05), (0, .05)], WHITE, w="maschine", v=12)
cyl("manometer", (M[0], M[1] + .4, M[2] + .215), .05, .02, CHROME, w="maschine", v=20, rot=(math.pi / 2, 0, 0))
cyl("manometer_glas", (M[0], M[1] + .4, M[2] + .227), .04, .005, WHITE, w="maschine", v=20, rot=(math.pi / 2, 0, 0))
for i in range(6): lathe("tasse_oben", (M[0] - .25 + i * .1, M[1] + .555, M[2]), [(0, 0), (.025, 0), (.035, .055), (0, .055)], WHITE, w="maschine", v=12)
# Glasglocke mit Croissants auf der Theke
lathe("tortenplatte", (-.9, 1.13, -1.85), [(0, 0), (.06, 0), (.03, .1), (.2, .11), (.2, .125), (0, .125)], WHITE, v=28)

# --- Tafel (le tableau) links, Bild, Pflanze
box("tafel_rahmen", (-3.96, 2.0, -1.4), (.04, 1.05, 1.62), OAK, w="tafel", bevel=.01)
plane("tafel", (-3.93, 2.0, -1.4), (1.5, .93), TAFEL, normal="+x", w="tafel", own="tafel")
box("bild_rahmen", (-3.96, 2.05, 1.35), (.05, .86, 1.1), GOLD, bevel=.02)
plane("bild", (-3.93, 2.05, 1.35), (.96, .72), BILD, normal="+x", own="bild")
for PX, PZ in [(-3.55, -2.75), (3.55, -2.75), (-3.55, 3.3)]:
  cyl("topf", (PX, .25, PZ), .22, .5, POT, v=20, r2=.16)
  for i in range(26):
    a = random.uniform(0, 6.28); r = random.uniform(.05, .35); y = .55 + random.uniform(0, .9)
    o = sphere("blatt", (PX + math.cos(a) * r, y, PZ + math.sin(a) * r), .12, LEAF, sc=(1, .18, .45), seg=8, ring=5); o.rotation_euler = (random.uniform(-.6, .6), random.uniform(-.6, .6), a)

# --- Hängelampen (Messing, Opalglas)
for x, z in [(-1.8, .4), (1.2, .9), (.3, -1.7)]:
    cyl("lampenkabel", (x, 3.1, z), .006, .62, BLACK, v=6); cyl("lampenkappe", (x, 2.78, z), .05, .06, BRASS, v=16)
    sphere("lampenglas", (x, 2.66, z), .13, OPAL, seg=20, ring=12)

# --- Bistrotische (Marmor, Gusseisen) und Thonet-Stühle
def stuhl(x, z, ry):
    g = []
    g.append(cyl("stuhl_sitz", (x, .46, z), .21, .035, CANE, w="stuhl", v=24))
    g.append(torus("stuhl_sitzring", (x, .445, z), .21, .015, WALNUT, w="stuhl", maj=24, mn=6))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4; o = cyl("stuhl_bein", (x + math.cos(a) * .15, .22, z + math.sin(a) * .15), .016, .46, WALNUT, w="stuhl", v=8)
        o.rotation_euler = (math.sin(a) * .1, -math.cos(a) * .1 * -1, 0); g.append(o)
    g.append(torus("stuhl_beinring", (x, .17, z), .16, .01, WALNUT, w="stuhl", maj=24, mn=6))
    bx, bz = x + math.sin(ry) * .19, z + math.cos(ry) * .19
    for s in (-1, 1):
        g.append(cyl("stuhl_holm", (bx + math.cos(ry) * .15 * s, .7, bz - math.sin(ry) * .15 * s), .014, .5, WALNUT, w="stuhl", v=8))
    o = torus("stuhl_lehne", (bx, .86, bz), .17, .016, WALNUT, w="stuhl", rot=(math.pi / 2, 0, -ry), maj=28, mn=6); o.scale = (1, 1, .55); g.append(o)
    return g
def tisch(x, z):
    cyl("tisch_platte", (x, .755, z), .4, .03, MARBLE, w="tisch", v=40)
    torus("tisch_rand", (x, .755, z), .4, .016, BRASS, w="tisch", maj=40, mn=6)
    lathe("tisch_fuss", (x, 0, z), [(0, .74), (.04, .74), (.03, .66), (.022, .5), (.04, .36), (.022, .2), (.05, .06), (.07, .02), (0, .02)], IRON, w="tisch", v=16)
    for k in range(3):
        a = k * 2 * math.pi / 3; box("tisch_fuss_arm", (x + math.cos(a) * .15, .02, z + math.sin(a) * .15), (.3, .03, .04), IRON, w="tisch", rot=a, bevel=.006)
for ti, (x, z) in enumerate([(-1.8, .4), (1.2, .9)]):
    INST[0] = ti * 2 + 1; tisch(x, z)
    stuhl(x - .78, z, -math.pi / 2); INST[0] = ti * 2 + 2; stuhl(x + .78, z, math.pi / 2); INST[0] = ti * 2 + 1
    # Tasse mit Untertasse, Kaffee, Henkel
    cx = x + .12
    lathe("untertasse", (cx, .772, z), [(0, 0), (.05, 0), (.075, .012), (.072, .016), (0, .008)], WHITE, w="tasse", v=24)
    lathe("tasse", (cx, .78, z), [(0, 0), (.03, 0), (.042, .02), (.045, .075), (.041, .075), (.038, .02), (0, .02)], WHITE, w="tasse", v=24)
    cyl("kaffee", (cx, .845, z), .039, .004, COFFEE, w="tasse", v=20)
    torus("henkel", (cx + .055, .82, z), .02, .006, WHITE, w="tasse", rot=(math.pi / 2, 0, 0), maj=12, mn=6)
    INST[0] = 0

# --- Croissant auf Teller (linker Tisch): Metabälle entlang eines Bogens
lathe("teller", (-1.62, .772, .55), [(0, 0), (.07, 0), (.11, .012), (.108, .016), (0, .008)], WHITE, v=28)
mb = bpy.data.metaballs.new("croissant"); mo = bpy.data.objects.new("croissant", mb); bpy.context.collection.objects.link(mo); mb.resolution = .012; mb.threshold = .6
N = 9
for k in range(N):
    t = k / (N - 1); a = -1.25 + t * 2.5; r = .028 + .03 * math.sin(math.pi * t) ** .8
    e = mb.elements.new(); e.type = "ELLIPSOID"; p = B(math.cos(a) * .07, r * .75, math.sin(a) * .07); e.co = p; e.radius = r * 1.6; e.size_x = 1.0; e.size_y = 1.25; e.size_z = .8
    e.rotation = Matrix.Rotation(-a, 4, "Z").to_quaternion()
mo.location = B(-1.62, .79, .55); mo.rotation_euler[2] = .6
bpy.context.view_layer.objects.active = mo; mo.select_set(True); bpy.ops.object.convert(target="MESH"); co = bpy.context.object; co.name = "croissant"
dm = co.modifiers.new("d", "DECIMATE"); dm.ratio = .25; bpy.ops.object.modifier_apply(modifier="d")
co.data.materials.append(CROISSANT); co.data.materials.append(CROISSANT2)
for p in co.data.polygons:   # dunkle Rillen quer zum Bogen
    c = p.center; ang = math.atan2(c.y, c.x); p.material_index = 1 if (math.sin(ang * 14) > .55) else 0; p.use_smooth = True
co["w"] = "gebaeck"; co["own"] = ""; OBJS.append(co)

# --- Zeitung (rechter Tisch), leicht geknickt
for k, (dx, tilt) in enumerate([(-.11, .06), (.11, -.06)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=B(1.0 + dx, .773 + .004, 1.05)); o = bpy.context.object; o.name = "zeitung%d" % k
    o.scale = (.22, .3, 1); o.rotation_euler = (0, tilt, .35)
    finish(o, ZEIT, w="zeitung", own="zeitung")
    uv = o.data.uv_layers.active.data
    for li, l in enumerate(o.data.loops):
        u, v = uv[li].uv; uv[li].uv = ((u * .5 + (0 if k == 0 else .5)), v)

# ---------------- Licht ----------------
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs["Color"].default_value = (.12, .1, .08, 1); w.node_tree.nodes["Background"].inputs["Strength"].default_value = .25
def light(kind, c, energy, col, size=.1, rot=None):
    d = bpy.data.lights.new(kind, kind); d.energy = energy; d.color = col
    if kind in ("POINT", "SPOT"): d.shadow_soft_size = size
    if kind == "AREA": d.size = size
    if kind == "SUN": d.angle = .05
    o = bpy.data.objects.new(kind, d); S.collection.objects.link(o); o.location = B(*c)
    if rot: o.rotation_euler = rot
    return o
for x, z in [(-1.8, .4), (1.2, .9), (.3, -1.7)]: light("POINT", (x, 2.62, z), 55, (1., .78, .5), .12)
light("AREA", (0, 3.3, .5), 120, (1., .92, .8), 5, rot=(0, 0, 0))
sun = light("SUN", (7, 5, -.8), 3.2, (1., .9, .75)); sun.rotation_euler = (math.radians(55), 0, math.radians(-90 - 10))
sun.rotation_euler = Vector((0, 0, -1)).rotation_difference(Vector(B(-1, -.75, .15)).normalized()).to_euler()
light("AREA", (5.2, 1.9, -.8), 200, (.75, .85, 1.), 1.4, rot=Vector((0, 0, -1)).rotation_difference(Vector(B(-1, 0, 0))).to_euler())   # Himmelslicht durchs Fenster

# ---------------- Modifikatoren anwenden, UV für den Atlas ----------------
bpy.ops.object.select_all(action="DESELECT")
for o in OBJS:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
bpy.ops.object.select_all(action="DESELECT")
for o in OBJS: o.select_set(True)
bpy.context.view_layer.objects.active = OBJS[0]
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in OBJS); print("Dreiecke:", tris, "Objekte:", len(OBJS))

atlas_objs = [o for o in OBJS if not o["own"]]
for o in OBJS:
    if "bake" not in o.data.uv_layers: o.data.uv_layers.new(name="bake")
    o.data.uv_layers["bake"].active = True
bpy.ops.object.select_all(action="DESELECT")
for o in atlas_objs: o.select_set(True)
bpy.context.view_layer.objects.active = atlas_objs[0]
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004, area_weight=0., correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=.004, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")
for o in OBJS:
    if o["own"]:
        o.data.uv_layers["bake"].data.foreach_set("uv", np.array([x.uv[:] for x in o.data.uv_layers[0].data]).ravel())

# ---------------- Backen ----------------
S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = SAMPLES; S.cycles.use_denoising = False
S.render.bake.margin = 6; S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 4; S.cycles.glossy_bounces = 2
SIZES = {"": (ATLAS, ATLAS), "tafel": (768, 480), "zeitung": (512, 352), "bild": (512, 384), "strasse": (256, 320)}
def bake_pass(tag, kind, **kw):
    imgs = {k: bpy.data.images.new((k or "atlas") + "_" + tag, wd, ht, float_buffer=True) for k, (wd, ht) in SIZES.items()}
    for o in OBJS:
        o.data.uv_layers["bake"].active = True
        for m in o.data.materials:
            n = m.node_tree.nodes.get("BAKE") or m.node_tree.nodes.new("ShaderNodeTexImage"); n.name = "BAKE"; n.image = imgs[o["own"]]; n.select = True; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    for o in OBJS: o.select_set(True)
    bpy.context.view_layer.objects.active = OBJS[0]
    bpy.ops.object.bake(type=kind, uv_layer="bake", margin=8, **kw); return imgs
col = bake_pass("col", "COMBINED")
S.cycles.samples = 4
alb = bake_pass("alb", "DIFFUSE", pass_filter={"COLOR"})
S.render.bake.normal_space = "OBJECT"; nrm = bake_pass("nrm", "NORMAL")
for im in nrm.values():
    a = np.array(im.pixels[:], np.float32).reshape(-1, 4); a[:, :3] = a[:, :3] * 2 - 1; im.pixels.foreach_set(a.ravel())

def denoise(c, al, nr, path):
    W2, H2 = c.size
    ng = bpy.data.node_groups.new("comp", "CompositorNodeTree"); S.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    out = ng.nodes.new("NodeGroupOutput"); dn = ng.nodes.new("CompositorNodeDenoise")
    for im, sock in ((c, "Image"), (al, "Albedo"), (nr, "Normal")):
        n = ng.nodes.new("CompositorNodeImage"); n.image = im; ng.links.new(n.outputs["Image"], dn.inputs[sock])
    ng.links.new(dn.outputs[0], out.inputs[0])
    for o in OBJS: o.hide_render = True
    S.cycles.samples = 1; S.render.compositor_device = "CPU"; S.render.resolution_x = W2; S.render.resolution_y = H2; S.render.resolution_percentage = 100
    S.render.image_settings.file_format = "OPEN_EXR"; S.render.filepath = path
    bpy.ops.render.render(write_still=True)
    r = bpy.data.images.load(path); a = np.array(r.pixels[:], dtype=np.float32).reshape(H2, W2, 4); bpy.data.node_groups.remove(ng); return a

def save(a, path, q=82):
    a = a[::-1, :, :3] * 1.15; a = a * (1 + a / 6.) / (1 + a)          # weiche Schulter (Reinhard), danach sRGB
    a = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.clip(a, 0, None), 1 / 2.4) - .055)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(path, "WEBP", quality=q, method=6); return path
for k in SIZES:
    a = denoise(col[k], alb[k], nrm[k], os.path.abspath(os.path.join(OUT, (k or "atlas") + "_dn.exr")))
    save(a, os.path.join(OUT, (k or "atlas") + ".webp"))
for o in OBJS: o.hide_render = False
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(OUT, "gebacken.blend")))

# ---------------- Ausgabe: GLB nur mit Geometrie (+ UV "bake"), Bilder liegen als WebP daneben ----------------
for o in OBJS:
    me = o.data
    for uvl in list(me.uv_layers):
        if uvl.name != "bake": me.uv_layers.remove(uvl)
    me.materials.clear(); mm = bpy.data.materials.new("m_" + (o["own"] or "atlas")); me.materials.append(mm)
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
