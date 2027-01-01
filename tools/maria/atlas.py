# Sammelbild und Relief von Santa Maria del Mar (nach entzerren.py): welt/barcelona/maria.webp und maria.bin
import cv2,numpy as np,os,struct,onnxruntime as ort,fast_simplification as fs
from PIL import Image
O=os.path.dirname(os.path.abspath(__file__))+'/../../welt/barcelona/';R=lambda n:cv2.imread(f'/tmp/ma/a_{n}.png').astype(np.float32);S=40;Z=np.array([138,163,184.]);W,H=1328,1320
A=np.zeros((2048,2048,3),np.float32)+Z;al=np.full((2048,2048),255,np.uint8)
def ton(a,k=.85):q=np.median(a[a.sum(2)>250].reshape(-1,3),0);return np.clip(a*(1-k+k*Z/q),0,250)
def glas(a):b=np.clip((a[...,0]-a[...,2]*.98)/14,0,1);b=cv2.GaussianBlur(b,(0,0),1)[...,None];return a*(1-b)+b*a.mean(2,keepdims=True)*.42*np.array([1.2,1.02,.9])
def satz(a,x,y):A[y:y+a.shape[0],x:x+a.shape[1]]=a
f=R('front');satz(f,0,0);satz(ton(R('g1')),1336,0);satz(ton(R('g2')),1524,0);satz(ton(R('g3')),1712,0)
g=ton(R('gal'));satz(g,1336,520);loch=g.sum(2)<185;loch=cv2.morphologyEx(loch.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)));al[520:644,1336:1576][loch>0]=0
def licht(a,s=70,k=.75):return a*(Z/np.maximum(cv2.GaussianBlur(np.where(a.sum(2,keepdims=True)>150,a,Z),(0,0),s),40))**k
u=ton(glas(R('unten')));satz(licht(u),0,1328)
ob=ton(glas(R('oben')));satz(licht(ob),608,1328);fe=ton(glas(R('fen')));yy,xx=np.mgrid[:400,:640].astype(np.float32);d=np.abs(xx-292);y=np.maximum(yy-50,0);q=cv2.remap(fe,195-y/400*62+d,y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);k=((d<118)&(yy>56)).astype(np.float32);k=cv2.GaussianBlur(k,(0,0),3)[...,None];satz(licht(ob*(1-k)+q*k),1256,1328)
# Quadermauer nahtlos aus der Fassade: 3,2 m mal 3,2 m, Ränder überblendet
x0,y0=int((16.6+12.9)*S),int((33-15.6)*S);n,r=128,18;a=f[y0:y0+n+r,x0:x0+n+r].copy();w=np.linspace(0,1,r)[None,:,None];a[:,:r]=a[:,:r]*w+a[:,n:n+r]*(1-w);w=w.transpose(1,0,2);a[:r]=a[:r]*w+a[n:n+r]*(1-w);satz(cv2.resize(a[:n,:n],(256,256),interpolation=cv2.INTER_CUBIC),1336,700)
g=np.random.default_rng(3);B=np.zeros((256,256,3))
for j in range(16):
  for i in range(8):c=np.array([92,118,160.])*(.86+.24*g.random());x=(i*32+(j%2)*16);B[j*16:j*16+15,np.arange(x,x+31)%256]=c+g.normal(0,5,(15,31,1))
B[B.sum(2)==0]=(74,92,114);satz(B,1600,700)
Image.fromarray(np.dstack([np.clip(A,0,255).astype(np.uint8)[:,:,::-1],al])).save(O+'maria.webp',quality=84,method=6);print(os.path.getsize(O+'maria.webp')//1024,'KB');cv2.imwrite('/tmp/m/q.jpg',A.clip(0,255).astype(np.uint8))
# ---------- Tiefe: Formen, die man kennt (Portal, Pfeiler), plus Feinheiten aus dem Bild (Depth Anything V2 Small) ----------
s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider'])
def tief(q,w,hh):x=cv2.resize(q[...,::-1],(w,hh),interpolation=cv2.INTER_CUBIC)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]))
def eben(d,r=90):
  yy=np.arange(len(d))/len(d)*2-1;k=np.polyfit(yy,np.median(d,1),1);d=d-np.polyval(k,yy)[:,None];d=d-cv2.GaussianBlur(d,(0,0),r)*.8;return d/(np.percentile(d,97)-np.percentile(d,3))
t,hh=np.meshgrid((np.arange(W)+.5)/S-16.6,33-(np.arange(H)+.5)/S);u=np.abs(t);f2=f.copy();f2[(u>12.8)&(hh>18.2)]=Z
D=eben(tief(f2,938,924))*.3;w0=np.zeros(D.shape);E=np.zeros(D.shape)
for x in(0,314,628):
  for y in(0,310,620):d=eben(tief(f2[y:y+700,x:x+700],700,700),60);g0=np.outer(np.sin(np.linspace(.05,3.09,700)),np.sin(np.linspace(.05,3.09,700)));E[y:y+700,x:x+700]+=d*g0;w0[y:y+700,x:x+700]+=g0
D+=E/w0*.5;y=np.maximum(hh-8,0);K=.545;w=(K*u+np.sqrt(K*K*u*u+(1+2*K)*(t*t+y*y)))/(1+2*K);D-=2.2*np.clip((4.5-w)/2.6,0,1)*(hh<15)
auf=lambda c,b:np.clip((b-np.abs(u-c))/.1,0,1);D+=.9*auf(7.45,.78)*(hh>10.9)+.9*np.clip((8.5-u)/.1,0,1)*np.clip((11.05-hh)/.1,0,1)-.3*np.clip((4.2-np.hypot(t,hh-25.05))/.3,0,1)+.9*np.clip((4.95*(18-hh)/7.1-u)/.12,0,1)*np.clip((hh-10.95)/.1,0,1)
D=np.clip(cv2.bilateralFilter(D.astype(np.float32),7,.15,3),-3,1.9);D=np.where(u>12.4,np.minimum(D,.12),D)
def netz(Zt,s_,ziel,oben):
  xs=np.r_[np.arange(0,W-1,s_),W-1];ys=np.r_[np.arange(0,H-1,s_),H-1];h=cv2.GaussianBlur(Zt,(0,0),s_*.35);X,Y=np.meshgrid(xs/S-16.6,(H-1-ys)/S);z=h[ys][:,xs].copy();E=np.interp(np.abs(X),*zip(*oben));z=np.where(Y>E,0,z);Y=np.minimum(Y,E)
  V=np.stack([X,Y,z],-1).reshape(-1,3).astype(np.float32);n=len(xs);a=(np.arange(len(ys)-1)[:,None]*n+np.arange(n-1)).ravel();F=np.concatenate([np.stack([a,a+n+1,a+1],1),np.stack([a,a+n,a+n+1],1)]);q=V[F];fl=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);F=F[fl>1e-7]
  u,inv=np.unique(np.round(V,4),axis=0,return_inverse=True);F=inv.reshape(-1)[F];V,G=fs.simplify(u.astype(np.float32),F.astype(np.int32),target_count=ziel,agg=5);print(len(F),'->',len(G),len(V),V.min(0),V.max(0));return V,G
ob=[(0,31.9),(6.6,31.9),(6.75,32.6),(8.15,32.6),(8.3,30.9),(12.62,27.8),(12.7,18.15),(17,18.15)];ra=b''
for V,G in(netz(D,4,52000,ob),netz(D,12,6000,ob)):ra+=struct.pack('<II',len(V),len(G))+np.round(V*1000).astype('<i2').tobytes()+(b'\0\0' if len(V)%2 else b'')+G.astype('<u2').tobytes()+(b'\0\0' if len(G)%2 else b'')
open(O+'maria.bin','wb').write(ra);print(len(ra)//1024,'KB');cv2.imwrite('/tmp/m/q2.jpg',np.hstack([cv2.resize(A.clip(0,255).astype(np.uint8),(1100,1100)),cv2.cvtColor(cv2.resize(np.clip((D+3)*50,0,255).astype(np.uint8),(1000,1100)),cv2.COLOR_GRAY2BGR)]))
