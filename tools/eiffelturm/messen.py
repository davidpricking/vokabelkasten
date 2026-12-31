"""Misst den Eiffelturm in der Punktwolke des IGN (LiDAR HD, Licence Ouverte 2.0): halbe Breite in jeder Höhe und Frontansicht mit allen Querstreben.
Daraus stammen die Tabellen AUS, INN, UNTEN, MITTE und OBEN in welt/paris/eiffel.js.
Aufruf: python3 messen.py punkte.glb ansicht.png   (braucht numpy, pillow, trimesh)
punkte.glb: Ausschnitt um den Turm, y nach oben, Meter (z. B. sketchfab.com/3d-models/d2d3883a14fe4dbba7c7218f5f3d1511 von Ricardo Garnica, CC BY 4.0, oder aus der LAZ-Kachel des IGN)."""
import sys, numpy as np, trimesh
from PIL import Image
s = trimesh.load(sys.argv[1], process=False); P = []
for n in s.graph.nodes_geometry:
    M, g = s.graph[n]; P.append(trimesh.transform_points(s.geometry[g].vertices, M))
P = np.concatenate(P); lo, hi = P.min(0), P.max(0)
spitze = P[P[:, 1] > lo[1] + .9 * (hi[1] - lo[1])].mean(0); Q = P - [spitze[0], 0, spitze[2]]         # Achse durch die Spitze
boden = np.percentile(Q[np.hypot(Q[:, 0], Q[:, 2]) < 160][:, 1], 5); Q[:, 1] -= boden; H = Q[:, 1].max()
R = Q[(Q[:, 1] > .36 * H) & (Q[:, 1] < .8 * H) & (np.hypot(Q[:, 0], Q[:, 2]) < 40)]                    # Drehung: Der Turm ist dort am schmalsten, wo man gerade davorsteht
dreh = lambda q, a: (q[:, 0] * np.cos(a) + q[:, 2] * np.sin(a), -q[:, 0] * np.sin(a) + q[:, 2] * np.cos(a))
a = min(np.radians(np.arange(0, 90, .25)), key=lambda a: sum(np.percentile(abs(e), 99.5) for e in dreh(R, a)))
x, z = dreh(Q, a); T = np.c_[x, Q[:, 1], z]; print(f"Höhe {H:.1f} m, Drehung {np.degrees(a):.2f}°")
hoehen, breiten = [], []
for y in np.arange(2, H, 4):
    q = T[(abs(T[:, 1] - y) < 1.2) & (abs(T[:, 0]) < 66) & (abs(T[:, 2]) < 66)]
    if len(q) < 30: continue
    b = np.percentile(abs(q[:, [0, 2]]).max(1), 97); hoehen.append(y); breiten.append(b); print(f"{y:6.1f} m: halbe Breite {b:5.1f} m ({len(q)} Punkte)")
k, W = 10, 132; A = np.zeros((int(H * k) + 1, W * k))                                                  # Frontansicht: alle vier Seiten übereinander
for u, w in ((0, 2), (2, 0)):
    for v in (1, -1):
        q = T[:, w] * v; o = np.interp(T[:, 1], hoehen, breiten); m = (q > o - 2.2) & (q < o + 3) & (abs(T[:, u]) < W / 2 - .1) & (T[:, 1] >= 0)
        np.add.at(A, (((H - T[m, 1]) * k).astype(int), ((T[m, u] + W / 2) * k).astype(int)), 1)
Image.fromarray((255 * (1 - np.exp(-A * 1.2))).astype("u1")).save(sys.argv[2])
