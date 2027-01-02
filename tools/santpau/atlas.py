# Sammelbild und Reliefs für das Hospital de Sant Pau (nach entzerren.py): welt/barcelona/santpau.webp und santpau.bin
import cv2,numpy as np,os,sys,struct,onnxruntime as ort,fast_simplification as fs
from PIL import Image
O='/home/user/bdata/west/welt/barcelona/';R=lambda n:cv2.imread(f'/tmp/sp/a_{n}.png').astype(np.float32);P=lambda a,w,h:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA if a.shape[1]>w else cv2.INTER_CUBIC)
A=np.zeros((2048,2048,3),np.float32)+np.array([92,110,150.]);m=cv2.imread('/tmp/sp/mitte.png').astype(np.float32);Z=np.array([84,104,160.])        # Ziegelton des Mittelbaus
def ton(a,box,k=1.0):x0,y0,x1,y1=box;q=np.median(a[y0:y1,x0:x1].reshape(-1,3),0);z=Z/q;z=z/z.mean()*np.clip(z.mean(),.6,1.28);z=.45*z+.55*z.mean();return np.clip(a*(1-k+k*z),0,250)
def himmel(a):b,g,r=a[...,0],a[...,1],a[...,2];return (b>r*1.18)&(b>95)&(b>g*1.04)
Z=np.array([100,128,182.])
mi=R('mitte');h=himmel(mi);hx,hy=np.meshgrid(np.arange(824)+356,np.arange(1305)+85);h&=hy<np.interp(hx,[356,372,420,596,634,768,886,930,1100,1180],[330,304,292,178,166,86,156,166,252,300]);mi[h]=(70,70,74);A[:1305,:824]=mi
fe=R('feld');fe[840:870]=fe[808:838];A[:870,840:1054]=fe      # Hecke am Fuß durch Mauersteine ersetzen
g=R('giebel');hg=himmel(g);hg[200:]=0;hg=cv2.dilate(hg.astype(np.uint8),np.ones((3,3)))>0;g=ton(g,(20,330,90,420),.85)
zw=np.clip((g[...,2:]/np.maximum(g[...,:1],1)-1.2)/.35,0,1);g=np.clip(g*(zw*np.array([1.21,1.035,1.02])+(1-zw)*np.array([.84,.97,.98])),0,250);li=g[:,:200].copy();schw=g.sum(2)<12;g[schw]=g[:,::-1][schw];g[hg]=Z*.9;A[:738,1070:1451]=g
r=ton(R('runde'),(2,120,16,200),.8);A[:640,1470:1726]=r
e=R('eingang');e[60:,65:175]=e[60:,175:285][:,::-1];e=ton(e,(330,300,370,420),.8);A[760:1400,1070:1838]=e
q=R('rund');A[1440:1696,1080:1336]=q
t=R('turm');t[himmel(t)]=(52,44,40);A[:682,1740:2048]=P(t,308,682)
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../tower');import stein
def quilt(Q,n,b,o,name):
  z=f'/tmp/sp/q_{name}.npy'
  if not os.path.exists(z):stein.GEW=np.ones(len(Q))/len(Q);np.save(z,stein.quilt(Q,n,b,o))
  return np.load(z)
flach=lambda a:a-cv2.GaussianBlur(a,(0,0),30)+a.mean((0,1))
A[1440:1696,0:256]=P(quilt([flach(m[716:800,1190:1385])*np.array([.84,.83,.9])],240,54,14,'ziegel'),256,256);A[1440:1696,256:512]=P(quilt([flach(m[1296:1356,1225:1392])],200,46,12,'bruch'),256,256)
# Dachschuppen: gelb mit dunkelroten Rauten, Farben vom Foto; rote Dachziegel
def schuppen(far,w=16,hh=12):
  yy,xx=np.mgrid[:256,:256];B=np.zeros((256,256,3));lag=np.full((256,256),-1e9)
  for j in range(-2,24):
    for i in range(18):
      cx,cy=(i+(j%2)*.5)*w,j*hh;dx=(xx-cx+128)%256-128;dy=yy-cy;u=hh*1.9*np.sqrt(np.clip(1-(dx/(w*.53))**2,0,1));q=(np.abs(dx)<w*.53)&(dy>-hh)&(dy<u)&(-cy>lag);lag[q]=-cy;B[q]=np.array(far(i%16,j%21))*(.72+.42*np.clip(dy[q]/hh/2+.4,0,1))[:,None]*(.94+.12*((i*7+j*13)%5)/5);B[q&(dy>u-1.6)]*=.55
  return B
A[1440:1696,520:776]=schuppen(lambda i,j:(44,40,104) if (abs((i%8)-4)+abs((j%10)-5))in(3,4) else (52,150,214))
A[1440:1696,784:1040]=schuppen(lambda i,j:(58,66,150) if (i+j)%5 else (64,84,176))
# Gesims- und Zinnenband aus dem Flügel, Kachelband blau
A[1700:1764,0:428]=np.hstack([R('feld')[0:64],R('feld')[0:64][:,::-1]]);A[1700:1764,440:696]=P(e[6:70,290:392] if 0 else R('runde')[18:60,20:236],256,64)
Image.fromarray(np.clip(A,0,255).astype(np.uint8)[:,:,::-1]).save(O+'santpau.webp',quality=84,method=6);print(os.path.getsize(O+'santpau.webp')//1024,'KB');cv2.imwrite('/tmp/m/q.jpg',A)
# ---------- Tiefe ----------
s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider'])
def tief(q,w,hh):
  x=cv2.resize(q[...,::-1],(w,hh),interpolation=cv2.INTER_CUBIC)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);d=cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]));yy=np.arange(len(d))/len(d)*2-1;k=np.polyfit(yy,np.median(d,1),1);d=d-np.polyval(k,yy)[:,None];xx=np.arange(d.shape[1])/d.shape[1]*2-1;k=np.polyfit(xx,np.median(d,0),1);d=d-np.polyval(k,xx)[None];d-=cv2.GaussianBlur(d,(0,0),150)*.6;return d/(np.percentile(d,97)-np.percentile(d,3))
def netz(Zt,M,s_,ziel,x0,oben=None):
  H,W=Zt.shape;xs=np.r_[np.arange(0,W-1,s_),W-1];ys=np.r_[np.arange(0,H-1,s_),H-1];h=cv2.GaussianBlur(Zt,(0,0),s_*.35);X,Y=np.meshgrid(xs/M+x0,(H-1-ys)/M);z=h[ys][:,xs].copy()
  if oben is not None:E=np.interp(X,*zip(*oben));z=np.where(Y>E,0,z);Y=np.minimum(Y,E)
  V=np.stack([X,Y,z],-1).reshape(-1,3).astype(np.float32);n=len(xs);a=(np.arange(len(ys)-1)[:,None]*n+np.arange(n-1)).ravel();F=np.concatenate([np.stack([a,a+n+1,a+1],1),np.stack([a,a+n,a+n+1],1)]);q=V[F];fl=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);F=F[fl>1e-7]
  u,inv=np.unique(np.round(V,4),axis=0,return_inverse=True);F=inv.reshape(-1)[F];V,G=fs.simplify(u.astype(np.float32),F.astype(np.int32),target_count=ziel,agg=5);print(len(F),'->',len(G),V.min(0),V.max(0));return V,G
mm=mi.copy();D=np.zeros(mm.shape[:2]);w0=D.copy();B=824
for y in(0,240,481):
  d=tief(mm[y:y+B],700,700);g0=np.sin(np.linspace(.05,3.09,B))[:,None];D[y:y+B]+=d*g0;w0[y:y+B]+=g0
D=D/w0*.95;gy,gx=np.mgrid[:1305,:824];px=gx+356;py=gy+85
def mulde(x0,x1,yt,yb,t,spitz=1.0):
  global D
  c,rr=(x0+x1)/2,(x1-x0)/2;i=(np.abs(px-c)<rr)&(py<yb)&(py>yt+rr*spitz*(1-np.sqrt(np.clip(1-((px-c)/rr)**2,0,1))));k=cv2.GaussianBlur(i.astype(np.float32),(0,0),1.6);D=D*(1-k)+np.minimum(D,t)*k
for a in((690,886,1100,1391,-1.3),(474,568,1125,1391,-1.3),(1000,1104,1130,1391,-1.3)):mulde(*a)
for a in((662,878,234,392,-.35),(455,580,375,530,-.35),(958,1092,352,520,-.35),(674,880,800,975,-.3),(462,576,820,985,-.3),(978,1096,800,965,-.3)):mulde(*a)
D=cv2.bilateralFilter(np.clip(D,-1.3,1.1).astype(np.float32),9,.15,3)
ob=[((a-356)/48,(1390-b)/48) for a,b in[(356,322),(372,300),(420,286),(596,172),(606,128),(634,160),(768,80),(886,150),(902,104),(930,160),(1100,246),(1160,256),(1180,290)]]
f=R('feld');F=tief(f,350,1400)*.5;F=np.clip(cv2.bilateralFilter(F.astype(np.float32),7,.15,3),-.4,.5);
# Ränder des Feldes auf gleiche Tiefe bringen, damit nebeneinander gesetzte Felder ohne Spalt zusammenpassen
k=np.clip(1-np.arange(F.shape[1])/14,0,1);k=k*k*(3-2*k);M=cv2.GaussianBlur(np.maximum(F[:,:1],F[:,-1:]),(1,9),0).reshape(-1,1);F=F*(1-k)+M*k;k=k[::-1];F=F*(1-k)+M*k
e2=tief(e,840,700)*.5;e2=np.clip(cv2.bilateralFilter(e2.astype(np.float32),7,.15,3),-.4,.5)
gt=tief(g,336,658)*.5;gt=np.clip(cv2.bilateralFilter(gt.astype(np.float32),7,.15,3),-.35,.5);gt[:150]=np.clip(gt[:150],-.05,.1);rt=tief(r,350,882)*.45;rt=np.clip(cv2.bilateralFilter(rt.astype(np.float32),7,.15,3),-.35,.45);gk=[(0,15.75),(1.05,15.8),(3.7,17.1),(4.0,17.15),(4.1,18.8),(6.05,18.8),(6.15,17.1),(6.5,17.05),(9.4,15.8),(10.6,15.75)]
ra=b''
for V,G in(netz(D,48,5,30000,-.58,ob),netz(D,48,12,4200,-.58,ob),netz(F,48,5,3200,0),netz(F,48,14,420,0),netz(e2,83.5,8,5200,0),netz(e2,83.5,24,600,0),netz(gt,36,4,5200,0,gk),netz(gt,36,12,600,0,gk),netz(F[-485:],48,5,2400,0),netz(F[-485:],48,16,260,0),netz(rt,81,7,2600,0),netz(rt,81,24,260,0)):
  ra+=struct.pack('<II',len(V),len(G))+np.round(V*1000).astype('<i2').tobytes()+(b'\0\0' if len(V)%2 else b'')+G.astype('<u2').tobytes()+(b'\0\0' if len(G)%2 else b'')
open(O+'santpau.bin','wb').write(ra);print(len(ra)//1024,'KB');cv2.imwrite('/tmp/m/q2.jpg',np.clip((D+1.3)*105,0,255))
