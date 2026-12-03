# Sucht deckungsgleiche Flächen (gleiche Ebene, gleiche Blickrichtung, echte Überlappung) = Flackern
import json, sys, math
from collections import defaultdict
from shapely.geometry import Polygon
from shapely.strtree import STRtree
D = json.load(open(sys.argv[1])); ALL = {}; TOL = float(sys.argv[2]) if len(sys.argv) > 2 else 0.03
for name, tris in D.items():
    if name.startswith('info_'): continue
    planes = defaultdict(list)
    for t in tris:
        if None in t[:9]: continue
        a, b, c = t[0:3], t[3:6], t[6:9]
        u = [b[i]-a[i] for i in range(3)]; v = [c[i]-a[i] for i in range(3)]
        n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]; L = math.sqrt(sum(x*x for x in n))
        if L < 1e-6: continue
        n = [x/L for x in n]
        # nur fast achsparallele oder beliebige Ebenen: Schlüssel aus gerundeter Normale und Abstand
        d = sum(n[i]*a[i] for i in range(3))
        key = (round(n[0]*50), round(n[1]*50), round(n[2]*50))
        planes[key].append((d, t, n))
    hits = []
    for key, lst in planes.items():
        lst.sort(key=lambda e: e[0]); i = 0
        # Gruppen mit Abstand < TOL bilden
        groups = []; cur = [lst[0]]
        for e in lst[1:]:
            if e[0] - cur[-1][0] < TOL: cur.append(e)
            else: groups.append(cur); cur = [e]
        groups.append(cur)
        for g in groups:
            if len(g) < 2: continue
            n = g[0][2]; ax = max(range(3), key=lambda i: abs(n[i])); keep = [i for i in range(3) if i != ax]
            polys = []
            for d, t, _ in g:
                P = Polygon([(t[3*q+keep[0]], t[3*q+keep[1]]) for q in range(3)])
                if P.is_valid and P.area > 1e-4: polys.append((P, t, d))
            if len(polys) < 2: continue
            tree = STRtree([p for p, _, _ in polys])
            for i, (P, t, d) in enumerate(polys):
                for j in tree.query(P):
                    if j <= i: continue
                    Q, t2, d2 = polys[j]
                    if abs(d - d2) >= TOL: continue            # Kette über Zwischenflächen (Reliefnetze) ist kein echtes Zusammenfallen
                    I = P.intersection(Q); ar = I.area
                    if ar > 0.02:
                        rp = I.representative_point(); q = [0, 0, 0]; q[keep[0]] = rp.x; q[keep[1]] = rp.y
                        q[ax] = (d - n[keep[0]] * rp.x - n[keep[1]] * rp.y) / n[ax]
                        if n[1] < -.9 and q[1] < .5: continue          # Unterseiten am Boden sieht man nie
                        hits.append((ar, [round(x, 3) for x in q], n, round(abs(d - d2), 3), t[9], t2[9]))
    hits.sort(key=lambda h: -h[0])
    ALL.setdefault(name, [])
    for h in hits: ALL[name].append(h[1] + [round(x, 4) for x in h[2]] + [round(h[0], 3), D.get('info_' + name, {}).get(str(h[4])), D.get('info_' + name, {}).get(str(h[5]))])
    tot = sum(h[0] for h in hits)
    print(f"{name}: {len(tris)} Dreiecke, {len(hits)} Überlappungen, {tot:.1f} m²")
    seen = set()
    for h in hits[:400]:
        k = (round(h[1][0]), round(h[1][1]), round(h[1][2]))
        if k in seen: continue
        seen.add(k)
        if len(seen) > 25: break
        print("   ", round(h[0], 2), "m² bei", h[1], "Normale", [round(x, 2) for x in h[2]], "Abstand", h[3], "lv", h[4], h[5])

json.dump(ALL, open(sys.argv[1].replace('.json', '-hits.json'), 'w'))
