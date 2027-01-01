# Reiter (reiter.py) als kleine glb-Dateien in zwei Stufen packen: python3 reiter_glb.py <ordner mit jeanne.npz, louis.npz> <zielordner>; braucht trimesh und gltfpack
import os, subprocess, sys
import numpy as np, trimesh
quelle, ziel = sys.argv[1:3]
for name in ("jeanne", "louis"):
    d = np.load(f"{quelle}/{name}.npz"); m = trimesh.Trimesh(d["V"], d["F"], vertex_normals=d["N"], process=False)
    m.visual.vertex_colors = (np.c_[np.clip(d["C"], 0, 1), np.ones(len(d["V"]))] * 255).astype("u1"); roh = f"{quelle}/{name}.glb"; m.export(roh, include_normals=True)
    for stufe, anteil in (("", .16), ("-fern", .022)):
        aus = f"{ziel}/sc-{name}{stufe}.glb"; subprocess.run([os.environ.get("GLTFPACK", "gltfpack"), "-i", roh, "-o", aus, "-si", str(anteil), "-slb", "-cc", "-vp", "13", "-vn", "8", "-vc", "8"], check=True); print(aus, os.path.getsize(aus))
