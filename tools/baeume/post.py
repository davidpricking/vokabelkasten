import json, random, math, sys
d = json.load(open(sys.argv[1])); N = int(sys.argv[3]) if len(sys.argv) > 3 else 320; ZIEL = float(sys.argv[4]) if len(sys.argv) > 4 else .5; TIEF = .95
out = {}
for name, a in d.items():
    L, U = a["blatt"], a["uv"]; q = len(L) // 18; rnd = random.Random(1); ok = [k for k in range(q) if sum(L[k*18+1:(k+1)*18:3]) / 6 > TIEF]; keep = sorted(rnd.sample(ok, min(N, len(ok)))); E = sorted(math.dist(L[k*18:k*18+3], L[k*18+3:k*18+6]) for k in range(q))[q // 2]; f = ZIEL / max(1e-4, E)
    nl, nu = [], []
    for k in keep:
        P = L[k*18:(k+1)*18]; cx, cy, cz = [sum(P[i::3]) / 6 for i in range(3)]
        for i in range(6): nl += [round(cx + (P[3*i] - cx) * f, 3), round(cy + (P[3*i+1] - cy) * f, 3), round(cz + (P[3*i+2] - cz) * f, 3)]
        nu += U[k*12:(k+1)*12]
    out[name] = {"ast": a["ast"], "blatt": nl, "uv": [round(x, 3) for x in nu]}
    print(name, "Äste", len(a["ast"]) // 9, "Karten", len(keep), "Faktor", round(f, 2), file=sys.stderr)
json.dump(out, open(sys.argv[2], "w"), separators=(",", ":"))
