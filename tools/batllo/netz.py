import numpy as np,cv2,fast_simplification as fs
D=np.load('/tmp/ba/D.npy').astype(np.float32);M=100;H,W=D.shape;gx,gy=np.meshgrid(np.arange(W)/M-7.3,32-np.arange(H)/M);ip=np.interp
K=[(-7.3,22.9),(-6.3,23.1),(-5.3,23.6),(-4.4,24),(-3.9,24.4),(-2.7,24.9),(-2,25.1),(-1.2,25.5),(-.5,25.85),(.1,25.95),(.8,25.85),(1.4,25.6),(2,25.2),(2.7,24.7),(3.4,24.3),(4.2,24.05),(5.2,23.75),(5.9,23.3),(6.6,22.6),(7.3,22.1)]
ref=ip(gy,[3,5,8,10.3,11.8,13.3,14.8,16.3,17.8,19.3,20.8,22.3,26],[-.25,-.33,-.33,-.31,-.23,-.14,-.07,-.02,-.02,-.08,-.14,-.21,-.3])
t=ip(gy,[5,10,14,19.6],[.012,.016,.03,.045]);Z=(D-ref+t*(gx-.4))*1.75
ob=np.clip((gy-13.9)/.5,0,1);Z=Z*(1-ob*.45)
def box(x0,x1,y0,y1,f=.03):return np.clip(np.minimum.reduce([(gx-x0)/f,(x1-gx)/f,(gy-y0)/f,(y1-gy)/f]),0,1)
# Scheiben zurück, Türen im Erdgeschoss tief
for x0,x1,y0,y1 in((-5.3,-4.2,20.4,22),(-2.2,-1.03,20.35,21.95),(1.88,2.95,20,21.6),(4.98,5.84,18.8,21.4),(-5.28,-4.3,16.1,19),(-2.15,-1.15,15.9,18.9),(2.05,3.02,15.7,18.4),(5,5.87,15.6,18.2),(-5.42,-4.4,14.6,15.65),(-2.15,-1.15,12.5,15.5),(2.07,2.97,12.3,15.2),(5.02,5.95,14.2,15),(-2.35,-1.15,9.8,12),(2,3,9.9,11.85)):
  m=box(x0,x1,y0,y1);Z=Z*(1-m)+np.minimum(Z,-.22)*m
Z=np.where(gy<4,np.minimum(Z,.72),Z)
for x0,x1,yt in((-2.72,-1.08,3.75),(-.43,1.03,3.95),(1.83,3.08,3.75),(4.55,6.98,3.8)):
  c,r=(x0+x1)/2,(x1-x0)/2;i=(np.abs(gx-c)<r)&(gy<2.9+(yt-2.9)*np.sqrt(np.clip(1-((gx-c)/r)**2,0,1)));m=cv2.GaussianBlur(i.astype(np.float32),(0,0),2.5);Z=Z*(1-m)-.35*m
i=(gx>-6.1)&(gx<-4.55)&(gy<2.35);Z=np.where(i,-.5,Z);Z=np.where((gy<3.2)&((gx<-6.5)|((gx>-3.72)&(gx<-2.85))|((gx>3.2)&(gx<4.45))|(gx>7.05)),.62,Z)
Z=cv2.bilateralFilter(Z.astype(np.float32),9,.15,3);Z=np.clip(Z,-.55,1.3);Z[(gy<5)&(gy>4)]=np.maximum(Z[(gy<5)&(gy>4)],.45)
np.save('/tmp/ba/Z.npy',Z);cv2.imwrite('/tmp/m/q1.jpg',cv2.resize(np.clip((Z[600:]+.55)*135,0,255),None,fx=.5,fy=.5))
def netz(s,ziel,name):
  xs=np.arange(10,1450,s);ys=np.arange(0,2600,s);h=cv2.GaussianBlur(Z,(0,0),s*.3)
  X,Y=np.meshgrid(xs/M-7.3,ys/M);E=ip(X,*zip(*K));z=h[np.clip((3199-ys),0,H-1)][:,xs].copy();oben=Y>=E-.02;Y=np.minimum(Y,E-.02)
  for a in range(len(ys)):
    o=oben[a]
    if o.any():z[a][o]=z[a-1][o]
  P=np.stack([X,Y,z],-1).reshape(-1,3).astype(np.float32);n=len(xs);a=(np.arange(len(ys)-1)[:,None]*n+np.arange(n-1)).ravel()
  F=np.concatenate([np.stack([a,a+1,a+n+1],1),np.stack([a,a+n+1,a+n],1)]);q=P[F];fl=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);ex=np.ptp(q[...,1],1);F=F[(fl>1e-7)&(ex>1e-4)]
  u,inv=np.unique(np.round(P,4),axis=0,return_inverse=True);F=inv[F];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
  V,G=fs.simplify(u.astype(np.float32),F.astype(np.int32),target_count=ziel,agg=5);print(name,len(F),'->',len(G),len(V),V.min(0),V.max(0));return V,G
import struct
ra=b''
for V,G in(netz(5,34000,'nah'),netz(12,5200,'fern')):
  assert len(V)<65536;ra+=struct.pack('<II',len(V),len(G))+np.round(V*1000).astype('<i2').tobytes()+(b'\0\0' if len(V)%2 else b'')+G.astype('<u2').tobytes()+(b'\0\0' if len(G)%2 else b'')
open('/home/user/bdata/west/welt/barcelona/batllo.bin','wb').write(ra);print(len(ra))
R=cv2.imread('/tmp/ba/R2.png');A=cv2.imread('/tmp/ba/A100.png')
cv2.imwrite('/tmp/ba/front.png',R[3200-2620:]);cv2.imwrite('/tmp/ba/oben.png',A[:1020])
