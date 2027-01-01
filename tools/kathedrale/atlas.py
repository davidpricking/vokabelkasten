# Sammelbild und Relief der Kathedrale von Barcelona (nach entzerren.py): welt/barcelona/kathedrale.webp und kathedrale.bin
import cv2,numpy as np,os,sys,struct,onnxruntime as ort,fast_simplification as fs
from PIL import Image
O='/home/user/bdata/west/welt/barcelona/';R=lambda n:cv2.imread(f'/tmp/ka/a_{n}.png').astype(np.float32);P=lambda a,w,h:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA if a.shape[1]>w else cv2.INTER_CUBIC)
A=np.zeros((2048,2048,3),np.float32)+np.array([128,150,170.]);al=np.full((2048,2048),255,np.uint8);S=40;Z=np.array([140,164,184.])
f=R('front');A[:1088,:1640]=f;X=lambda t:int((t+20.5)*S);Y=lambda h:int((27.2-h)*S)
def ton(a,k=.9):q=np.median(a[a.sum(2)>260].reshape(-1,3),0);return np.clip(a*(1-k+k*Z/q),0,250)
def blau(a):return np.clip((a[...,0]-a[...,2]*1.12)/25,0,1)
def satz(a,x,y):A[y:y+a.shape[0],x:x+a.shape[1]]=a
q=ton(R('kuppel'));b=blau(q)[...,None];q=q*(1-b)+Z*.8*b;satz(q,1648,0)
satz(ton(R('turm')),1816,392)
# Stein nahtlos aus der rechten Mauer, Dachterrasse aus Ziegelplatten
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../tower');import stein
def quilt(Q,n,b,o,name):
  z=f'/tmp/ka/q_{name}.npy'
  if not os.path.exists(z):stein.GEW=np.ones(len(Q))/len(Q);np.save(z,stein.quilt(Q,n,b,o))
  return np.load(z)
flach=lambda a:a-cv2.GaussianBlur(a,(0,0),25)+Z
gr=lambda a:cv2.resize(a,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC)
# Quadermauer: Lagen und Fugen gebaut, Farbton und Korn aus dem Foto (Foto-Kacheln wurden hier wellig)
g=np.random.default_rng(5);korn=f[Y(9):Y(6.6),X(12.1):X(13.7)];korn=cv2.resize(korn-cv2.GaussianBlur(korn,(0,0),5),(128,128));korn=np.vstack([np.hstack([korn,korn[:,::-1]]),np.hstack([korn[::-1],korn[::-1,::-1]])]);Q=np.zeros((256,256,3),np.float32)
for j,(y0,y1) in enumerate(zip([0,34,62,98,128,164,192,226],[34,62,98,128,164,192,226,256])):
  br=g.uniform(.7,1.4,5);kx=np.r_[0,np.cumsum(br/br.sum()*256)].astype(int);o=int(g.integers(0,50))
  for a,b in zip(kx,kx[1:]):
    c=Z*(1.07+.1*(g.random()-.5))*np.array([1+.05*(g.random()-.5),1,1+.04*(g.random()-.5)]);ix=(np.arange(a,b)+o)%256;h_,w_=y1-y0,b-a;r=np.minimum.reduce([np.arange(h_)[:,None].repeat(w_,1),np.arange(h_)[::-1,None].repeat(w_,1),np.arange(w_)[None].repeat(h_,0),np.arange(w_)[None,::-1].repeat(h_,0)])
    Q[y0:y1][:,ix]=c*(.72+.28*np.clip(r/1.6,0,1))[...,None]*(1+.05*(np.linspace(.5,-.5,h_))[:,None,None])
fl_=np.fft.ifft2(np.fft.fft2(g.normal(0,1,(256,256)))/(1+(np.hypot(*np.meshgrid(np.fft.fftfreq(256)*256,np.fft.fftfreq(256)*256))/3)**2)).real;Q=Q*(1+.07*fl_/fl_.std())[...,None]+korn*.8;satz(Q,0,1096)
g=np.random.default_rng(3);B=np.zeros((256,256,3))
for j in range(16):
  for i in range(8):c=np.array([88,112,158.])*(.86+.24*g.random());x=(i*32+(j%2)*16);B[j*16:j*16+15,np.arange(x,x+31)%256]=c+g.normal(0,5,(15,31,1))
B[B.sum(2)==0]=(70,88,112);satz(B,264,1096)
fe=f[Y(24.7):Y(6.1),X(9.25):X(13.55)];fe=fe*(.3+.7*Z*1.04/(cv2.GaussianBlur(np.where(fe.sum(2,keepdims=True)>240,fe,Z),(0,0),30)));satz(P(fe,168,736),528,1096);satz(np.hstack([f[Y(26.95):Y(25.55),X(-5.7):X(-2.7)]]*2+[f[Y(26.95):Y(25.55),X(-5.7):X(-2.7)]]*2)[:, :480],0,1360)
# Helm: Maßwerk mit runden Öffnungen, oben schmaler durch die Form des Dreiecks
h=P(A[1096:1352,0:256],128,128).copy();yy,xx=np.mgrid[:128,:128];L=np.full((128,128),255,np.uint8)
for cx,cy,r in((64,32,21),(64,96,21),(20,64,11),(108,64,11),(20,0,11),(108,0,11),(20,128,11),(108,128,11)):
  d=np.hypot(xx-cx,yy-cy);w=np.arctan2(yy-cy,xx-cx);rr=r*(.84+.16*np.abs(np.cos(2*w)));h*=np.where((d>rr)&(d<rr+4),1.12,1.)[...,None];L[d<rr]=0;h[d<rr]*=.35
A[1096:1224,1144:1272]=h;al[1096:1224,1144:1272]=L
# Glockengeschoss der alten Türme
b2=cv2.imread('/tmp/cb/tmp-fotos-barcelona/kathedrale/03-tuerme-02.jpg').astype(np.float32);q=lambda x,y:((x*1.17-1640+620)/.35,(y*1.17+30)/.35)
M=cv2.getPerspectiveTransform(np.float32([q(1497,38),q(1628,16),q(1629,368),q(1478,392)]),np.float32([(0,0),(232,0),(232,560),(0,560)]));g2=ton(cv2.warpPerspective(b2,M,(232,560),flags=cv2.INTER_AREA));b=blau(g2)[...,None];satz(g2*(1-b)+np.array([52,46,42])*b,1816,800)
p=cv2.imread('/tmp/cb/tmp-fotos-barcelona/kathedrale/04-portale-01.jpg').astype(np.float32);satz(ton(P(p[250:2640,140:1980],432,561),.9),704,1096)
yy,xx=np.mgrid[0:561,0:432];al[1096:1657,704:1136][(np.abs(xx-202)<94)&((yy>313)|(((xx-202)/94)**2+((yy-313)/95)**2<1))]=0      # offenes Tor zum Kreuzgang
Image.fromarray(np.dstack([np.clip(A,0,255).astype(np.uint8)[:,:,::-1],al])).save(O+'kathedrale.webp',quality=84,method=6);print(os.path.getsize(O+'kathedrale.webp')//1024,'KB');cv2.imwrite('/tmp/m/q.jpg',A)
s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider'])
def tief(q,w,hh):x=cv2.resize(q[...,::-1],(w,hh),interpolation=cv2.INTER_CUBIC)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]))
def eben(d,r=90):
  yy=np.arange(len(d))/len(d)*2-1;k=np.polyfit(yy,np.median(d,1),1);d=d-np.polyval(k,yy)[:,None];d=d-cv2.GaussianBlur(d,(0,0),r)*.8;return d/(np.percentile(d,97)-np.percentile(d,3))
D=eben(tief(f,1148,770))*.5;w0=np.zeros(D.shape);E=np.zeros(D.shape)
for x in(0,410,820):
  for y in(0,388):d=eben(tief(f[y:y+700,x:x+820],700,602),70);g0=np.outer(np.sin(np.linspace(.05,3.09,700)),np.sin(np.linspace(.05,3.09,820)));E[y:y+700,x:x+820]+=d*g0;w0[y:y+700,x:x+820]+=g0
D+=E/w0*.6;t,hh=np.meshgrid((np.arange(1640)+.5)/S-20.5,27.2-(np.arange(1088)+.5)/S)
y=np.maximum(hh-7,0);K=.29;u=np.abs(t);w=(K*u+np.sqrt(K*K*u*u+(1+2*K)*(t*t+y*y)))/(1+2*K);D-=2.5*np.clip((6.4-w)/4.2,0,1)*(hh<16)
band=lambda c,b:np.clip((b-np.abs(u-c))/.18,0,1);D+=.8*band(np.interp(hh,[0,26],[8.25,7.55]),.95)+.75*band(np.where(t<0,15.55,np.interp(hh,[0,24],[15.5,14.7])),.8)*(hh<25)+.75*np.clip((u-18.9)/.2,0,1)
D=np.clip(cv2.bilateralFilter(D.astype(np.float32),7,.15,3),-3.2,1.9)
def netz(Zt,s_,ziel,oben):
  H,W=Zt.shape;xs=np.r_[np.arange(0,W-1,s_),W-1];ys=np.r_[np.arange(0,H-1,s_),H-1];h=cv2.GaussianBlur(Zt,(0,0),s_*.35);X,Y=np.meshgrid(xs/S-20.5,(H-1-ys)/S);z=h[ys][:,xs].copy();E=np.interp(np.abs(X),*zip(*oben));z=np.where(Y>E,0,z);Y=np.minimum(Y,E)
  V=np.stack([X,Y,z],-1).reshape(-1,3).astype(np.float32);n=len(xs);a=(np.arange(len(ys)-1)[:,None]*n+np.arange(n-1)).ravel();F=np.concatenate([np.stack([a,a+n+1,a+1],1),np.stack([a,a+n,a+n+1],1)]);q=V[F];fl=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);F=F[fl>1e-7]
  u,inv=np.unique(np.round(V,4),axis=0,return_inverse=True);F=inv.reshape(-1)[F];V,G=fs.simplify(u.astype(np.float32),F.astype(np.int32),target_count=ziel,agg=5);print(len(F),'->',len(G),len(V),V.min(0),V.max(0));return V,G
ob=[(0,26.9),(6.6,26.9),(6.8,26.0),(20.6,25.75)];ra=b''
for V,G in(netz(D,4,52000,ob),netz(D,12,6000,ob)):ra+=struct.pack('<II',len(V),len(G))+np.round(V*1000).astype('<i2').tobytes()+(b'\0\0' if len(V)%2 else b'')+G.astype('<u2').tobytes()+(b'\0\0' if len(G)%2 else b'')
open(O+'kathedrale.bin','wb').write(ra);print(len(ra)//1024,'KB');cv2.imwrite('/tmp/m/q2.jpg',np.clip((D+3.2)*50,0,255).astype(np.uint8))
