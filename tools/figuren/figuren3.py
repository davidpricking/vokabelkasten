"""Baut welt/figuren3.json: Menschen aus der Nähe mit Gesicht, Händen, Schuhen und echter Gehbewegung.
   Vorlagen (Sketchfab, CC BY 4.0, als glTF entpackt nach <quelle>/<name>/scene.gltf):
     male, female  Low Poly Male / Low Poly Female – Loves_Art
     ordinary      Low poly ordinary man in shirt and pants – Agor_
     bart          Bearded man - Low poly animated – Agor_
   Aufruf: blender -b -P figuren3.py -- <quelle> <ziel.json>
   Je Figur: Punkte in Ruhelage (Meter, Füße auf 0, Blick nach +z), zwei Knochen je Punkt, Farbklasse je Punkt und je Bild der
   Gehbewegung eine Matrix je Knochen. Nach den Gehbildern folgen drei Haltungen: stehen, fotografieren, zeigen."""
import bpy, sys, json, base64, re, math
import numpy as np
from mathutils import Matrix, Vector
quelle, ziel = sys.argv[sys.argv.index("--") + 1:][:2]
KL = dict(haut=0, haar=1, oben=2, unten=3, schuh=4, weiss=5, schwarz=6, lippe=7)
BILDER, HOEHE = 20, 1.76
GR = ["hueft", "bauch", "brust", "hals", "kopf"] + [t + s for s in "LR" for t in ("schulter", "arm", "unterarm", "hand", "schenkel", "wade", "fuss", "zehe")]
b64 = lambda x: base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()

def gruppe(name):
    """Ordnet jeden Knochen der Vorlagen einem der 21 Knochen hier zu."""
    n = re.sub(r"^mixamorig:", "", name); s = "L" if re.search(r"Left|\.L|_l_", n) else "R"; k = n.lower()
    for muster, g in ((r"thumb|index|middle|ring|pinky|forefinger|hand|palm", "hand"), (r"forearm", "unterarm"), (r"clavicle|leftshoulder|rightshoulder", "schulter"), (r"leftarm|rightarm|^shoulder", "arm"),
                      (r"toe", "zehe"), (r"foot", "fuss"), (r"upleg|thigh|^hip\.", "schenkel"), (r"leg|calf", "wade")):
        if re.search(muster, k): return g + s
    if re.search(r"mouth|lip|brow|eye|teeth|head", k): return "kopf"
    if "neck" in k: return "hals"
    if re.search(r"spine[12]|chest|breast", k): return "brust"
    if re.search(r"spine|torso|belly", k): return "bauch"
    return "hueft"

def lade(name, akt):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f"{quelle}/{name}/scene.gltf")
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); a = next(x for x in bpy.data.actions if re.search(akt, x.name))
    for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
    arm.animation_data.action = a; return arm, a

def haltung(arm, W, drehungen):
    """Ruhelage, dann Knochen nacheinander um Weltachsen drehen: (Gruppe, Zielrichtung) richtet den Knochen auf sein Kind aus."""
    arm.animation_data.action = None
    for p in arm.pose.bones: p.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    for g, kind, ziel in drehungen:
        p, q = W[g], W[kind]; aw = arm.matrix_world; h = aw @ p.head; r = (aw @ q.head - h).normalized().rotation_difference(Vector(ziel).normalized()).to_matrix().to_4x4()
        p.matrix = aw.inverted() @ Matrix.Translation(h) @ r @ Matrix.Translation(-h) @ aw @ p.matrix; bpy.context.view_layer.update()

def bau(name, akt, frau=None):
    arm, a = lade(name, akt); aw = arm.matrix_world.copy(); W = {}
    for p in arm.pose.bones:                                                     # oberster Knochen je Gruppe führt
        g = gruppe(p.name)
        if g == "hueft" and not re.search(r"hips|pelvis", p.name.lower()): continue
        if g not in W: W[g] = p
    assert all(g in W for g in GR), [g for g in GR if g not in W]
    # Manche Vorlagen liegen in der Ruhelage; erst die Bewegung stellt sie auf. Q richtet die Ruhelage auf (auf 90° gerundet).
    a0, a1 = a.frame_range; a1 = a0 + (a1 - a0) / 2 if name == "male" else a1       # Vorlage male enthält zwei Doppelschritte
    bpy.context.scene.frame_set(int(a0)); bpy.context.view_layer.update(); g = W["hueft"]
    Q = Matrix([[round(x) for x in z] for z in ((aw @ g.matrix).to_3x3().normalized() @ (aw @ g.bone.matrix_local).to_3x3().normalized().inverted())]).to_4x4(); assert abs(Q.determinant() - 1) < .01, Q
    ruhe = {g: Q @ aw @ W[g].bone.matrix_local for g in GR}
    T = []                                                                       # Dreiecke: je Ecke Ort, Normale, Knochen, Klasse
    for o in [o for o in bpy.data.objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]:
        me = o.data; me.calc_loop_triangles(); me.calc_normals_split(); mw = Q @ o.matrix_world; nm = mw.to_3x3().inverted().transposed(); vg = {g.index: gruppe(g.name) for g in o.vertex_groups}
        bild = None; mat = me.materials[0].name.split(".")[0] if me.materials else ""
        if mat in ("Color_material", "toon"):
            im = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and "baseColor" in n.image.name or n.type == "TEX_IMAGE" and n.image.colorspace_settings.name == "sRGB"); w, h = im.size
            im.scale(1024, 1024); bild = np.array(im.pixels[:], "f4").reshape(1024, 1024, 4); uv = me.uv_layers.active.data
        for lt in me.loop_triangles:
            E = []; ges = {}
            for vi, li in zip(lt.vertices, lt.loops):
                v = me.vertices[vi]; w = {}
                for g in v.groups: w[vg[g.group]] = w.get(vg[g.group], 0) + g.weight
                for g, x in w.items(): ges[g] = ges.get(g, 0) + x
                w = [x for x in w.items() if x[1] > .01]; s = sum(x[1] for x in w) or 1
                E.append([mw @ v.co, (nm @ Vector(me.loops[li].normal)).normalized(), {GR.index(b): x / s for b, x in w}])
            g = max(ges, key=ges.get); teil = g.rstrip("LR")
            if bild is not None:
                m = sum((Vector(uv[l].uv) for l in lt.loops), Vector((0, 0))) / 3; r, gn, b = bild[int(m.y % 1 * 1023), int(m.x % 1 * 1023), :3]; hell = max(r, gn, b)
                blau = b > r * 1.05
                if teil in ("fuss", "zehe"): k = "schuh" if (name == "ordinary") == blau or hell < .1 else "unten"
                elif teil in ("schenkel", "wade"): k = "unten"
                elif teil == "hueft": k = "oben" if (name == "ordinary" and blau and hell > .28) or (name == "bart" and hell > .55) else "unten"
                elif teil in ("bauch", "brust", "schulter", "arm"): k = "haut" if r > b * 1.35 and hell > .5 else "oben"
                elif teil in ("unterarm", "hand"): k = "haut" if r > b * 1.2 else "oben"
                elif blau and hell > .15 and teil == "hals": k = "oben"
                elif min(r, gn, b) > .72: k = "weiss"
                elif hell < .12 and name == "ordinary": k = "schwarz"
                elif name == "ordinary": k = "haar" if r > .5 and gn < .4 else "haut" if r > .7 else "schwarz"
                else: k = "haut" if r > .75 and gn > .38 else "weiss" if b > .5 else "haar"
            else:
                k = dict(hair="haar", eyes="weiss", pupils="schwarz", pupil="schwarz", skin="haut", shoes="schuh", nails="haut", lips="lippe", makeup="haar").get(mat)
                if mat == "clothing": k = "unten" if teil in ("hueft", "schenkel", "wade", "fuss") else "oben"
                if frau and k == "haut":                                         # nur Sportkleidung in der Vorlage: hier richtig anziehen
                    k = "unten" if teil in ("hueft", "schenkel", "wade") else "oben" if teil in ("bauch", "brust", "schulter", "arm") else k
            T.append((E, KL[k]))
    P = np.array([e[0] for E, _ in T for e in E]); lo, hi = P.min(0), P.max(0); f = HOEHE * (.965 if frau else 1) / (hi[2] - lo[2])
    vorn = (ruhe["zeheL"].translation - ruhe["fussL"].translation); dreh = Matrix.Rotation(-math.atan2(vorn.x, -vorn.y), 4, "Z") if abs(vorn.x) > abs(vorn.y) else Matrix.Rotation(0 if vorn.y < 0 else math.pi, 4, "Z")
    mitte = (ruhe["schenkelL"].translation + ruhe["schenkelR"].translation) / 2
    S = Matrix.Rotation(-math.pi / 2, 4, "X") @ dreh @ Matrix.Scale(f, 4) @ Matrix.Translation((-mitte.x, -mitte.y, -lo[2])); Sn = S.to_3x3().normalized(); Si = (S @ Q).inverted()   # Blender (z oben, Blick −y) → Welt (y oben, Blick +z)
    mats = lambda st=Matrix(): {g: S @ st @ aw @ W[g].matrix @ (aw @ W[g].bone.matrix_local).inverted() @ Si for g in GR}
    def als_haltung(d): haltung(arm, W, [(g, k, Q.inverted().to_3x3() @ z) for g, k, z in d]); return mats(Q)
    R = lambda s, x, y, z: (dreh.inverted().to_3x3() @ Vector((x * s, y, z)))    # x nach außen, y nach hinten, z oben
    seite = {s: 1 if (S @ ruhe["arm" + s].translation).x > 0 else -1 for s in "LR"}
    haengt = [x for s in "LR" for x in (("arm" + s, "unterarm" + s, R(seite[s], .17, .03, -1)), ("unterarm" + s, "hand" + s, R(seite[s], .06, -.16, -1)))]
    foto = [x for s in "LR" for x in (("arm" + s, "unterarm" + s, R(seite[s], .22, -.62, -.62)), ("unterarm" + s, "hand" + s, R(seite[s], -.42, -.62, .78)))]
    zeigt = haengt[:2] + [("armR", "unterarmR", R(seite["R"], .5, -.6, .25)), ("unterarmR", "handR", R(seite["R"], .15, -.5, .9))]
    arm.animation_data.action = a; M = []
    for i in range(BILDER):
        t = a0 + (a1 - a0) * i / BILDER; bpy.context.scene.frame_set(int(t), subframe=t % 1); bpy.context.view_layer.update(); M.append(mats())
    # Vorwärtsbewegung herausnehmen, Schrittlänge messen (Weg des Standfußes unter dem Körper), Füße auf den Boden
    ort = lambda m, g: m[g] @ (S @ ruhe[g].translation)
    bpy.context.scene.frame_set(int(a1), subframe=a1 % 1); bpy.context.view_layer.update(); E1 = mats(); weg = ort(E1, "hueft") - ort(M[0], "hueft")
    for i, m in enumerate(M):
        v = weg * (i / BILDER)
        for g in GR: m[g] = Matrix.Translation((-v.x, 0, -v.z)) @ m[g]
    mx = sum(ort(m, "hueft").x for m in M) / BILDER; mz = sum(ort(m, "hueft").z for m in M) / BILDER
    V = 0
    for s in "LR":
        z = [ort(m, "fuss" + s).z for m in M]; y = [ort(m, "fuss" + s).y for m in M]; d = [(z[i] - z[(i + 1) % BILDER]) for i in range(BILDER)]; o = sorted(range(BILDER), key=lambda i: y[i] + y[(i + 1) % BILDER])[:7]; V += np.median([d[i] for i in o]) * BILDER / 2
    M += [als_haltung(haengt), als_haltung(foto), als_haltung(zeigt)]
    T = [([[S @ p, Sn @ n, w] for p, n, w in E], k) for E, k in T]
    if frau or name == "male": T = kleiden(T, frau)
    else: glaetten(T)
    B, N, K1, I, wo = [], [], [], [], {}
    for E, k in T:
        for q, m, w in E:
            w = sorted(w.items(), key=lambda x: -x[1])[:2]; b1, b2, w = w[0][0], w[-1][0], w[0][1] / sum(x[1] for x in w); key = (round(q.x, 4), round(q.y, 4), round(q.z, 4), round(m.x * 20), round(m.y * 20), round(m.z * 20), k)
            if key not in wo: wo[key] = len(B); B.append(q[:]); N.append(m[:]); K1.append((b1, b2, round(w * 255), k))
            I.append(wo[key])
    if frau: haare(frau, B, N, K1, I)
    B = np.array(B); K1 = np.array(K1, "u1"); I = np.array(I)
    # Sohle auf 0 je Bild
    H = np.hstack([B, np.ones((len(B), 1))]); X = []
    for i, m in enumerate(M):
        mm = np.array([np.array(m[g]) for g in GR]); q1 = np.einsum("nij,nj->ni", mm[K1[:, 0]], H)[:, :3]; q2 = np.einsum("nij,nj->ni", mm[K1[:, 1]], H)[:, :3]; w = K1[:, 2:3] / 255; q = q1 * w + q2 * (1 - w)
        mm[:, 1, 3] -= np.sort(q[:, 1])[8]; 
        if i < BILDER: mm[:, 0, 3] -= mx; mm[:, 2, 3] -= mz
        X.append(mm[:, :3, :])
    X = np.array(X); hd = [X[BILDER + 1][GR.index("hand" + s)] @ np.array([*(S @ ruhe["hand" + s].translation), 1]) for s in "LR"]
    kopf = B[K1[:, 0] == GR.index("kopf")]; print("FIGUR", name, frau, "Punkte", len(B), "Dreiecke", len(I) // 3, "Schritt", round(V, 2), "Klassen", np.bincount(K1[:, 3]).tolist(), "größte Zahl", round(float(np.abs(X).max()), 2), "Hand", np.round(np.mean(hd, 0), 2), "Maße", np.round(B.min(0), 2), np.round(B.max(0), 2))
    return {"name": name + (" " + frau if frau else ""), "frau": 1 if frau else 0, "schritt": round(float(abs(V)), 3), "hand": np.round(np.mean(hd, 0), 3).tolist(), "kopf": [round(float(x), 3) for x in (kopf[:, 1].max(), (kopf[:, 0].max() - kopf[:, 0].min()) / 2, (kopf[:, 2].max() + kopf[:, 2].min()) / 2)],
            "p": b64(np.round(B * 12000).astype("<i2")), "n": b64(np.round(np.array(N) * 127).astype("i1")), "k": b64(K1), "i": b64(I.astype("<u2")), "m": b64(np.round(X * 12000).clip(-32767, 32767).astype("<i2"))}

def schnitt(T, d, nur, drueber, drunter):
    """Schneidet Dreiecke der Klassen nur an der Fläche d(q) = 0, damit Säume gerade sind."""
    aus = []; nur = {KL[x] for x in nur}
    for E, k in T:
        if k not in nur: aus.append((E, k)); continue
        D = [d(e[0]) for e in E]
        for vz, kl in ((1, drueber), (-1, drunter)):
            poly = []
            for i in range(3):
                e, f, a, b = E[i], E[(i + 1) % 3], D[i] * vz, D[(i + 1) % 3] * vz
                if a >= 0: poly.append(e)
                if (a < 0) != (b < 0):
                    t = a / (a - b); poly.append([e[0].lerp(f[0], t), e[1].lerp(f[1], t).normalized(), {g: e[2].get(g, 0) * (1 - t) + f[2].get(g, 0) * t for g in {**e[2], **f[2]}}])
            for i in range(1, len(poly) - 1): aus.append(([poly[0], poly[i], poly[i + 1]], KL[kl] if kl else k))
    return aus

def kleiden(T, frau):
    """Zieht den Sport-Vorlagen Hemd und Hose an: gerade Säume, lockerer Stoff, schmalere Hüften bei der Frau."""
    bund, knie, aermel = (1.0, .5, .34 if frau == "lang" else .235) if frau else (.965, 0, .3)
    rumpf = lambda e: sum(e[2].get(GR.index(g), 0) for g in ("hueft", "bauch", "brust", "schenkelL", "schenkelR")) > .5
    fertig = []
    for E, k in T:
        for e in E:
            q = e[0]
            if frau and rumpf(e) and .55 < q.y < 1.2:
                a = min(1, (q.y - .55) / .2, (1.2 - q.y) / .1)
                if abs(q.x) > .12: q.x = math.copysign(.12 + (abs(q.x) - .12) * (1 - .55 * a), q.x)
                if q.z < -.06: q.z = -.06 + (q.z + .06) * (1 - .5 * a)
    arm = lambda E: all(max(e[2], key=e[2].get) in ARME for e in E); ARME = {GR.index(t + s) for s in "LR" for t in ("schulter", "arm", "unterarm")}
    A = [x for x in T if x[1] in (KL["oben"], KL["haut"]) and arm(x[0])]; R = [x for x in T if not (x[1] in (KL["oben"], KL["haut"]) and arm(x[0]))]
    if frau: A = schnitt(A, lambda q: abs(q.x) - aermel, ("oben", "haut"), "haut", "oben")
    R = schnitt(R, lambda q: q.y - bund, ("oben", "unten"), "oben", "unten")
    if frau == "kurz": R = schnitt(R, lambda q: q.y - knie, ("unten",), "unten", "haut")
    T = [([[q.copy(), n.copy(), w] for q, n, w in E], k) for E, k in A + R]
    for E, k in T:
        for q, n, w in E:
            if k == KL["oben"]:
                a = min(1, max(0, (1.33 - q.y) / .2)); t = min(1, max(0, (abs(q.x) - .14) / .14)); q += Vector((n.x, n.y * (.2 + .8 * t), n.z)) * (.004 + .022 * a * (1 - t) + .008 * t)   # fließend, sonst reißt die Schulternaht
                if q.y < bund + .08 and abs(q.x) < .25: q.y -= .05 * (1 - (q.y - bund) / .08)     # Hemd hängt über den Bund
            elif k == KL["unten"]: q += Vector((n.x, 0, n.z)) * (.012 if q.y < .75 else .004)
    return T

def glaetten(T):
    """Kantige Vorlagen weich schattieren: Normalen benachbarter Flächen unter 50° mitteln."""
    an = {}
    for E, k in T:
        fl = (E[1][0] - E[0][0]).cross(E[2][0] - E[0][0])
        for e in E: an.setdefault((round(e[0].x, 3), round(e[0].y, 3), round(e[0].z, 3)), []).append(fl)
    for E, k in T:
        fl = (E[1][0] - E[0][0]).cross(E[2][0] - E[0][0])
        if fl.length < 1e-9: continue
        f1 = fl.normalized()
        for e in E: e[1] = sum((x for x in an[(round(e[0].x, 3), round(e[0].y, 3), round(e[0].z, 3))] if x.length > 1e-9 and x.normalized().dot(f1) > .64), Vector()).normalized()

def haare(art, B, N, K1, I):
    """Frisur für die Frauen: aus Ellipsoiden am Kopf (Pferdeschwanz oder schulterlang)."""
    b = np.array(B); k = np.array(K1); kopf = b[(k[:, 0] == GR.index("kopf"))]; oben = kopf[:, 1].max(); rx = (kopf[:, 0].max() - kopf[:, 0].min()) / 2; z0, z1 = kopf[:, 2].min(), kopf[:, 2].max(); g = GR.index("kopf")
    def ell(c, r, schnitt=None, nu=14, nv=9):
        n0 = len(B); ok = {}
        for v in range(nv + 1):
            for u in range(nu):
                t, p = math.pi * v / nv, 2 * math.pi * u / nu; d = (math.sin(t) * math.sin(p), math.cos(t), math.sin(t) * math.cos(p)); q = [c[j] + d[j] * r[j] for j in range(3)]; n = np.array([d[j] / r[j] for j in range(3)]); n /= np.linalg.norm(n)
                if schnitt: q = schnitt(q, d)
                B.append(tuple(q)); N.append(tuple(n)); K1.append((g, g, 255, KL["haar"]))
        for v in range(nv):
            for u in range(nu):
                a, c1, d1, e = n0 + v * nu + u, n0 + v * nu + (u + 1) % nu, n0 + (v + 1) * nu + u, n0 + (v + 1) * nu + (u + 1) % nu
                if v: I.extend((a, d1, c1))
                if v < nv - 1: I.extend((c1, d1, e))
    zm = (z0 + z1) / 2; h = oben - .105
    def kappe(q, d):                                                              # Stirn und Gesicht frei lassen
        if d[2] > .25: q[1] = max(q[1], h + .035 + .03 * d[2]); q[2] = min(q[2], z1 - .012)
        return q
    ell((0, h, zm - .012), (rx * .98, .125, (z1 - z0) * .53), kappe)
    if art == "lang": ell((0, h + .02, z0 - .02), (.035, .035, .035), None, 8, 5); ell((0, h - .085, z0 - .045), (.034, .12, .032), None, 8, 7)
    else:
        def fall(q, d):
            if d[2] > 0: q[2] = zm - .02 + (q[2] - zm) * .25
            return q
        ell((0, h - .09, zm - .035), (rx * 1.08, .19, (z1 - z0) * .47), fall)

F = [bau("male", "walking"), bau("ordinary", r"\|walking"), bau("bart", r"^walk"), bau("female", "walking", "lang"), bau("female", "walking", "kurz")]
json.dump({"quelle": ["Low Poly Male, Low Poly Female – Loves_Art (Sketchfab), CC BY 4.0", "Low poly ordinary man in shirt and pants, Bearded man – Agor_ (Sketchfab), CC BY 4.0"],
           "knochen": len(GR), "bilder": BILDER, "figuren": F}, open(ziel, "w"), separators=(",", ":"), ensure_ascii=False)
