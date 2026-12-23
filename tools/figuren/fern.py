"""Ergänzt welt/figuren-fern.json um eine einfache Stufe "fern" je Figur (für Menschen weiter weg, statt der Klötzchen).
   Eingabe ist die Ausgabe von figuren.py; die feinen Klassen fallen danach weg.
   Aufruf: blender -b -P fern.py -- welt/figuren-fern.json [Dreiecke je Figur]
   Jeder Körperteil (Rumpf, Bein, Arm) wird für sich verkleinert, damit Beine und Arme beweglich bleiben."""
import bpy, sys, json, base64
import numpy as np
a = sys.argv[sys.argv.index("--") + 1:]; datei = a[0]; N = int(a[1]) if len(a) > 1 else 420
d = json.load(open(datei)); u = lambda b, t: np.frombuffer(base64.b64decode(b), t); b64 = lambda x: base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()
for f in d["figuren"]:
    ges = sum(len(u(g["i"], "<u2")) // 3 for g in f["klassen"].values()); f["fern"] = {}; summe = 0
    for cls, g in f["klassen"].items():
        P = u(g["p"], "<i2").reshape(-1, 3) / 4000; T = u(g["t"], "u1"); I = u(g["i"], "<u2").reshape(-1, 3); V, TT, II = [], [], []
        for t in np.unique(T):
            tri = I[T[I[:, 0]] == t]; q, inv = np.unique(np.round(P[tri.reshape(-1)], 4), axis=0, return_inverse=True); fl = [x for x in inv.reshape(-1, 3).tolist() if len(set(x)) == 3]
            me = bpy.data.meshes.new("m"); me.from_pydata(q.tolist(), [], fl); o = bpy.data.objects.new("m", me); bpy.context.scene.collection.objects.link(o)
            m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, max(N / ges, 8 / len(fl))); m.use_collapse_triangulate = True
            e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n0 = len(V)
            V += [tuple(v.co) for v in e.vertices]; TT += [int(t)] * len(e.vertices); II += [n0 + j for lt in e.loop_triangles for j in lt.vertices]
        f["fern"][cls] = {"p": b64(np.round(np.array(V) * 4000).astype("<i2")), "t": b64(np.array(TT, "u1")), "i": b64(np.array(II, "<u2"))}; summe += len(II) // 3
    print("FERN", ges, "->", summe)
    del f["klassen"]                                                             # aus der Nähe: figuren3.py
json.dump(d, open(datei, "w"), separators=(",", ":"), ensure_ascii=False)
