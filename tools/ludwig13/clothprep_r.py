import numpy as np,sys; sys.path.insert(0,'/tmp/fit')
from handpose import FW,LF,C0
from scipy.spatial import cKDTree
d=np.load('colbase.npz'); X=d['X']
P=X-C0; F=P@FW; L=P@LF; Y=P[:,1]
sel=(Y>0.42)&(Y<0.68)&(L<-0.04)&(F>-0.3)&(F<0.3); kd=cKDTree(np.c_[F[sel],-L[sel]]); Ys=Y[sel]
F0,F1=float(sys.argv[1]),float(sys.argv[2]); LB,LA=float(sys.argv[3]),float(sys.argv[4])
nf,nl=50,60; Fs=np.linspace(F0,F1,nf)
G=np.zeros((nf,nl,3)); pin=np.zeros((nf,nl),int)
for i,fv in enumerate(Fs):
  fn=2*(fv-F0)/(F1-F0)-1; lmax=LB+LA*max(0,1-abs(fn+0.15)/1.15)**1.2
  prev=None
  for j,lv in enumerate(np.linspace(0.15,lmax,nl)):
    idx=kd.query_ball_point([fv,lv],0.02)
    y=Ys[idx].max()+0.012 if idx else None
    if y is None or (prev is not None and y<prev-0.03): y=(prev if prev is not None else 0.6)-0.004
    prev=y; G[i,j]=C0+fv*FW-lv*LF+np.array([0,y,0])
    pin[i,j]= 1 if ((lv<0.20 or fv<F0+0.03) and len(idx)>0) else 0
S=4.0
def tb(p): p=p*S; return np.c_[p[:,0],-p[:,2],p[:,1]]
Fc=[[i*nl+j,(i+1)*nl+j,i*nl+j+1] for i in range(nf-1) for j in range(nl-1)]+[[i*nl+j+1,(i+1)*nl+j,(i+1)*nl+j+1] for i in range(nf-1) for j in range(nl-1)]
G=G.reshape(-1,3)
with open('/tmp/cloth_r/cloth.obj','w') as o:
    o.write(''.join(f'v {a:.5f} {b:.5f} {c:.5f}\n' for a,b,c in tb(G))); o.write(''.join(f'f {a+1} {b+1} {c+1}\n' for a,b,c in Fc))
np.save('/tmp/cloth_r/pin.npy',pin.ravel()); print(pin.sum())
