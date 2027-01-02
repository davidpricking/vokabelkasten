# Löwen vereinfachen und einpacken: welt/barcelona/loewen.bin, je Löwe nah und fern
import numpy as np,fast_simplification as fs,struct,trimesh,sys
from scipy.spatial import cKDTree
ra=b''
for k in('stehend','liegend'):
  d=np.load(f'/tmp/seg/{k}.npz');V,F,C,mx=d['V'],d['F'],d['C'],float(d['MX']);n0=trimesh.Trimesh(V,F,process=False).vertex_normals;V=V-[mx,0,0];t=cKDTree(V)
  for zi in(15000,1600):
    W,G=fs.simplify(V.astype(np.float32),F.astype(np.int32),target_count=zi,agg=3 if zi>5000 else 8);m=trimesh.Trimesh(W,G,process=True);m.update_faces(m.nondegenerate_faces());m.remove_unreferenced_vertices();te=sorted(m.split(only_watertight=False),key=lambda q:-len(q.faces));print(k,zi,len(m.faces),'Teile',[len(q.faces) for q in te],'dicht',te[0].is_watertight);m=te[0]
    W,G=m.vertices,m.faces;_,i=t.query(W);N=n0[i];c=C[i]
    nv,nt=len(W),len(G);pad=lambda b:b+b'\0'*(-len(b)%4)
    ra+=struct.pack('<II',nv,nt)+pad(np.round(W*8000).clip(-32767,32767).astype('<i2').tobytes())+pad(np.round(N*127).astype('i1').tobytes())+pad(c.clip(0,255).astype('u1').tobytes())+pad(G.astype('<u2').tobytes())
open(sys.argv[1],'wb').write(ra);print(len(ra)//1024,'KB')
