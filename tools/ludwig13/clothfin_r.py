import numpy as np
from collections import Counter
V=np.load('/tmp/cloth_r/out.npy')/4.0; V=np.c_[V[:,0],V[:,2],-V[:,1]]
tri=[]
for p in np.load('/tmp/cloth_r/outf.npy'): tri+=[[p[0],p[1],p[2]]] + ([[p[0],p[2],p[3]]] if len(p)==4 else [])
Fc=np.array(tri)
import scipy.sparse as sp
nv=len(V); r=np.r_[Fc[:,0],Fc[:,1],Fc[:,2],Fc[:,1],Fc[:,2],Fc[:,0]]; c_=np.r_[Fc[:,1],Fc[:,2],Fc[:,0],Fc[:,0],Fc[:,1],Fc[:,2]]
A=sp.csr_matrix((np.ones(len(r)),(r,c_)),shape=(nv,nv)); A.data[:]=1; deg=np.asarray(A.sum(1)).ravel()
for _ in range(6): V=0.5*V+0.5*(A@V)/deg[:,None]
N=np.zeros_like(V); t=V[Fc]; fn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
for k in range(3): np.add.at(N,Fc[:,k],fn)
N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
n=len(V); th=0.0035; E=Counter()
for a,b,c in Fc:
  for e in ((a,b),(b,c),(c,a)): E[e]+=1
bd=[e for e in E if (e[1],e[0]) not in E]
F=np.r_[Fc,Fc[:,::-1]+n]
for a,b in bd: F=np.r_[F,[[b,a,a+n],[b,a+n,b+n]]]
np.savez('/tmp/cloth_r/drape.npz',X=np.r_[V+N*th,V-N*th],f=F)
