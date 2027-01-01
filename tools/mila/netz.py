import numpy as np,cv2,struct,fast_simplification as fs
from scipy.spatial import cKDTree
z=np.load('/tmp/mi/kurve.npz');G,N,S=z['G'],z['n'],z['s'];M=56;S0,S1,Y0,Y1=6.,49.5,5.,33.;C=np.array([-180.,-256.]);ENDE=90.4
D=np.load('/tmp/mi/D.npy').astype(np.float32);H,W=D.shape;gy=(Y1-np.arange(H)/M)[:,None]
K=np.array([(10,30.55),(12,30.5),(14,30.05),(16,29.45),(18,28.75),(20,28.4),(22,28.35),(24,28.8),(26,29.65),(27.5,29.85),(29,29.35),(30,28.75),(31,28.2),(32,27.85),(34,27.6),(36,28.1),(37,28.75),(37.7,28.95),(38.4,28.75),(39.5,28.1),(41,27.7),(43,27.68),(45,28.15),(47,28.6),(49,28.6),(50,28.5)])
kant=lambda t:np.interp(np.where(t<9.95,19.9-t,t),K[:,0],K[:,1])
# Tiefe: grobe Wellen schwächer, Fenster und Balkone kräftig; oben gleicht ein Faktor aus, dass das Netz dort zu flach rechnet
fein=D-cv2.GaussianBlur(D,(0,0),45);grob=D-fein;f=np.interp(gy,[5,12,20,26],[2.3,2.5,3.4,3.9]);Z=grob*1.6+fein*f;Z=cv2.bilateralFilter(Z.astype(np.float32),7,.2,2.5)
# über dem Gesims nicht weiter nach hinten kippen
Z=Z-np.percentile(Z[int((33-26.5)*M)],60)*np.clip((gy-26)/1,0,1);Z=np.clip(Z,-1.5,1.5)
np.save('/tmp/mi/Z.npy',Z);print('Z',np.percentile(Z,[1,10,50,90,99]))
pos=lambda s,d:np.stack([np.interp(s,S,G[:,0])+np.interp(s,S,N[:,0])*d-C[0],np.interp(s,S,G[:,1])+np.interp(s,S,N[:,1])*d-C[1]],-1)
def netz(a,b,st,ziel,spiegel):
  s=np.arange(a,b+1e-6,st);t=99-s if spiegel else np.where(s<9.95,19.9-s,s);y=np.arange(5.15,31,st);h=cv2.GaussianBlur(Z,(0,0),st*M*.3);tt,yy=np.meshgrid(t,y);ss=np.broadcast_to(s,tt.shape);e=kant(t)[None]
  d=cv2.remap(h,((tt-S0)*M).astype(np.float32),((Y1-np.minimum(yy,e-.05))*M).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);yc=np.minimum(yy,e);d[0]=-1.5;yc[0]=5.22;yc[1]=5.1   # unterste Reihe: Decke über dem zurückliegenden Erdgeschoss
  xz=pos(ss,d);P=np.stack([xz[...,0],yc,xz[...,1]],-1).reshape(-1,3);n=len(s);i=(np.arange(len(y)-1)[:,None]*n+np.arange(n-1)).ravel();F=np.concatenate([np.stack([i,i+1,i+n+1],1),np.stack([i,i+n+1,i+n],1)])
  F=F[np.ptp(P[F][...,1],1)>1e-4];q=P[F];F=F[np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)>1e-7];V,X=fs.simplify(P.astype(np.float32),F.astype(np.int32),target_count=ziel,agg=5)
  V=np.asarray(V);X=np.asarray(X);be=np.unique(X);mp=np.full(len(V),-1);mp[be]=np.arange(len(be));V=V[be];X=mp[X]
  # Stelle im Bild: nächster Gitterpunkt, entlang der Kurve nachgerückt
  _,k=cKDTree(P).query(V);sn=ss.ravel()[k];nx,nz=np.interp(sn,S,N[:,0]),np.interp(sn,S,N[:,1]);dl=V-P[k];sn=sn+np.clip(-nz*dl[:,0]*-1*-1+nx*dl[:,2],-st,st)*-1
  tn=99-sn if spiegel else np.where(sn<9.95,19.9-sn,sn);uv=np.stack([(tn-S0)/(S1-S0),(V[:,1]-Y0)/(Y1-Y0)],1).clip(0,1);print(a,b,len(F),'->',len(X),len(V));return V,X,uv
from scipy.ndimage import gaussian_filter1d as gf
from scipy.spatial import Delaunay
import json,sys
sys.argv=['x']
OB=np.array([(10,30.9),(11,31.5),(13,31.8),(15,32.1),(17,31.9),(20,31.2),(23,31.2),(26,31.3),(28,31.2),(30,30.8),(32,30.7),(34,31.1),(36,31.7),(38,31.9),(40,31.8),(42,31.5),(44,31.1),(46,30.5),(47,30.2),(49.5,30.0)])
sk=np.arange(0,90.5,.5);tk=np.where(sk>49.5,99-sk,sk);tk=np.where(tk<10.7,21.4-tk,tk);tk=np.clip(tk,10.7,49.3);K0=kant(np.where(sk>49.5,99-sk,sk));o=gf(np.interp(tk,OB[:,0],OB[:,1]),1)
it=lambda A:np.interp(sk,S,A);Gx=it(gf(G[:,0],22,mode='nearest'))-C[0];Gz=it(gf(G[:,1],22,mode='nearest'))-C[1];tx,tz=np.gradient(Gx),np.gradient(Gz);l=np.hypot(tx,tz);mx,mz=-tz/l,tx/l
if (mx*it(N[:,0])+mz*it(N[:,1])).mean()<0:mx,mz=-mx,-mz
IM=np.load('/tmp/mi/S.npy').astype(int);o2=[]
for q,k in zip(tk,kant(tk)):
  x=int((q-S0)*M);y=k+.5;top=np.interp(q,OB[:,0],OB[:,1])
  while y<top:
    p=IM[max(0,int((Y1-y)*M)),max(0,x-12):x+12].mean(0)
    if p[0]>p[2]+12 or p.sum()<300 and y>k+1.6:break
    y+=.03
  o2.append(y-.16)
from scipy.ndimage import minimum_filter1d as mf
o2=gf(mf(np.array(o2),5),1.);print('Luft',np.round(o2[20:100:6]-K0[20:100:6],1))
T=np.stack([it(G[:,0])-C[0],it(G[:,1])-C[1],it(N[:,0]),it(N[:,1]),Gx,Gz,mx,mz,K0,o,tk,o2],1).astype('<f4')
ra=struct.pack('<I',len(sk))+T.tobytes()
# Dachterrasse: Fläche zwischen vorderer Dachkante und Rückseite, mit den beiden Höfen
U=np.array(json.load(open('/tmp/ba/mila.json')),float)-C;sel=np.arange(0,len(sk));vorn=np.stack([Gx-3.5*mx,Gz-3.5*mz],1)[sel];hv=(o+1.35)[sel];hint=np.concatenate([U[270:311],U[1:10]]);print('Ecken',vorn[0],vorn[-1],hint[0],hint[-1])
def innen(g):
  import re
  return None
exec(open('/tmp/mi/hoefe.py').read())
def eng(P,d):
  P=np.vstack([P]);o=[P[0]]
  for a,b in zip(P[:-1],P[1:]):
    n=max(1,int(np.hypot(*(b-a))/d+.5));o+=[a+(b-a)*(k+1)/n for k in range(n)]
  return np.array(o)
hint=eng(hint,1.);hof=[eng(np.vstack([h-C]),1.)[:-1] for h in HOF];ring=np.vstack([vorn,hint])
import cv2 as _c
class Path:
  def __init__(s,p):s.p=np.float32(p).reshape(-1,1,2)
  def contains_points(s,q):return np.array([_c.pointPolygonTest(s.p,(float(a),float(b)),False)>=0 for a,b in q])
pr=Path(ring);ph=[Path(h) for h in hof];tv=cKDTree(vorn);tr=cKDTree(np.vstack([ring]+hof));x0,z0=ring.min(0);x1,z1=ring.max(0);gg=np.stack(np.meshgrid(np.arange(x0,x1,1.1),np.arange(z0,z1,1.1)),-1).reshape(-1,2);gg=gg[pr.contains_points(gg)&~np.any([p.contains_points(gg) for p in ph],0)];gg=gg[tr.query(gg)[0]>.7]
Q=np.vstack([ring]+hof+[gg]);F=Delaunay(Q).simplices;c=Q[F].mean(1);F=F[pr.contains_points(c)&~np.any([p.contains_points(c) for p in ph],0)]
d,k=tv.query(Q);w=np.exp(-np.maximum(0,d-.8)/3.2);innen_h=30.9+.55*np.sin(Q[:,0]*.33+.6)+.45*np.sin(Q[:,1]*.38+Q[:,0]*.12);h=w*hv[k]+(1-w)*innen_h
n3=(Q[F[:,1]]-Q[F[:,0]]);n4=(Q[F[:,2]]-Q[F[:,0]]);F=np.where((n3[:,0]*n4[:,1]-n3[:,1]*n4[:,0]>0)[:,None],F[:,[0,2,1]],F)
V=np.stack([Q[:,0],h,Q[:,1]],1).astype('<f4');ra+=struct.pack('<IIIII',len(V),len(F),len(vorn),len(hint),len(hof[0]))+V.tobytes()+F.astype('<u4').tobytes();print('Dach',len(V),len(F),h.min(),h.max())
for a,b,sp in((.1,49.5,0),(49.35,ENDE,1)):
  for st,zi in((.08,46000),(.22,7000)):
    V,X,uv=netz(a,b,st,zi,sp);ra+=struct.pack('<II',len(V),len(X))+np.round(V*500).astype('<i2').tobytes()+np.round(uv*65535).astype('<u2').tobytes()+(b'\0\0' if len(V)*5%2 else b'')+X.astype('<u2').tobytes()+(b'\0\0' if len(X)*3%2 else b'')
open('/home/user/bdata/west/welt/barcelona/mila.bin','wb').write(ra);print(len(ra)//1024,'KB')
