#!/usr/bin/env python3
"""Macht aus einem gebauten Netz (.npz von sagrada_bau.py) die Datei für die App: Schatten in den Winkeln je Punkt, gleiche Punkte zusammengelegt, "VKM2".
  blender -b -P tools/modelle/netz_packen.py -- <netz.npz> <ausgabe.vkm>
Ausgabe: x wie im Netz, y = oben, z = -y; netzeLaden() in welt/stadt.js liest die Datei."""
import sys, math, struct, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ein, aus = sys.argv[sys.argv.index('--') + 1:][:2]; d = np.load(ein); V, F, C, M = d['V'], d['F'], d['C'].astype(float), d['M']
n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); l = np.linalg.norm(n, axis=1); ok = l > 1e-7; F, M, n = F[ok], M[ok], n[ok] / l[ok][:, None]
N = np.zeros_like(V); np.add.at(N, F.ravel(), np.repeat(n * l[ok][:, None], 3, 0)); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(map(int, f)) for f in F]); random.seed(1); D = []
while len(D) < 32:
    r = Vector([random.gauss(0, 1) for _ in range(3)]); r.length and D.append(r.normalized())
K = np.unique(np.c_[(V * 50).round(), (N * 4).round()].astype(int), axis=0, return_inverse=True)[1].ravel(); ao = {}
for i in range(len(V)):
    if K[i] in ao: continue
    nv = Vector(N[i]); q = Vector(V[i]) + nv * .06; frei = ges = 0
    for r in D:
        w = r.dot(nv)
        if w < 0: r, w = -r, -w
        ges += w
        if bvh.ray_cast(q, r, 12)[0] is None: frei += w
    ao[K[i]] = .55 + .45 * (frei / ges) ** .8 if ges else 1
C = C * np.array([ao[k] for k in K])[:, None]
# Punkte zusammenlegen, die gleich liegen, gleich gefärbt sind und fast gleich ausgerichtet (Kanten bleiben hart)
lo, hi = V.min(0), V.max(0); _, erst, inv = np.unique(np.c_[(V * 100).round(), (N * 6).round(), (C / 6).round()].astype(int), axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]; V, C = V[erst], C[erst]
ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F, M = F[ok], M[ok]; F = F[np.lexsort((F.min(1), M))]; rumpf = int((~M).sum()) * 3   # hinten die Teile, die in der Nähe feinen Netzen weichen
Q = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); lo, hi = Q.min(0), Q.max(0)
with open(aus, 'wb') as f:
    f.write(b'VKM2' + struct.pack('<II', len(Q), F.size) + struct.pack('<6f', *lo, *hi)); f.write(np.round((Q - lo) / (hi - lo) * 65535).astype('<u2').tobytes())
    f.write(b'\0' * ((-(36 + len(Q) * 6)) % 4)); f.write(F.astype('<u4').tobytes()); f.write(np.clip(C, 0, 255).astype('u1').tobytes()); f.write(struct.pack('<I', rumpf))
print('FERTIG', len(Q), 'Punkte', len(F), 'Dreiecke, davon immer', rumpf // 3, lo.round(1), hi.round(1))
