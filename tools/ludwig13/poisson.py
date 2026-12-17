import numpy as np, pymeshlab, sys, json
d=np.load(sys.argv[1]); X=d['L'].astype(np.float64); f=d['f'].astype(np.int32)
ms=pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(vertex_matrix=X,face_matrix=f))
ms.meshing_remove_duplicate_vertices(); ms.meshing_repair_non_manifold_edges(); ms.meshing_repair_non_manifold_vertices()
try:
    ms.meshing_close_holes(maxholesize=4000, newfaceselected=False)
except Exception as e: print('close fail',e)
ms.compute_normal_per_vertex()
ms.generate_surface_reconstruction_screened_poisson(depth=int(sys.argv[3]) if len(sys.argv)>3 else 10, pointweight=4, preclean=True)
m=ms.current_mesh(); V=m.vertex_matrix(); F=m.face_matrix()
# remove poisson blobs far from input
from scipy.spatial import cKDTree
dd=cKDTree(X).query(V)[0]; bad=dd>float(sys.argv[4]) if len(sys.argv)>4 else dd>0.02
import os
if os.environ.get('KEEP'):
    for q in json.loads(os.environ['KEEP']):
        bad&=~((np.linalg.norm(V-np.array(q[:3]),axis=1)<q[3])&(dd<q[4]))
fk=~bad[F].any(1); F=F[fk]
print(len(V),len(F))
if 'seam' in d.files and len(d['seam']):
    import trimesh
    near=cKDTree(d['seam']).query(V)[0]<0.007
    tm=trimesh.Trimesh(V,F,process=False)
    L=trimesh.smoothing.laplacian_calculation(tm,equal_weight=True)
    V2=V.copy()
    for it in range(12):
        V2[near]=(L@V2)[near]*0.6+V2[near]*0.4
    V=V2; print('seam smoothed',near.sum())
np.savez(sys.argv[2],L=V,f=F,X=V)
