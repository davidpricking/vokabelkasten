import numpy as np,sys,scipy.sparse as sp,scipy.sparse.csgraph as cg
d=np.load(sys.argv[1]); X=d['X']; f=d['f']; n=len(X)
r=np.r_[f[:,0],f[:,1],f[:,2]]; c=np.r_[f[:,1],f[:,2],f[:,0]]
k,lab=cg.connected_components(sp.coo_matrix((np.ones(len(r)),(r,c)),shape=(n,n)),directed=False)
cnt=np.bincount(lab[f[:,0]],minlength=k); keepc=cnt>=int(sys.argv[3]); f2=f[keepc[lab[f[:,0]]]]
print('Teile',k,'entfernt',int((~keepc).sum()),'Flächen',len(f)-len(f2))
np.savez(sys.argv[2],X=X,f=f2,L=X)
