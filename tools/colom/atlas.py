# Mirador de Colom: Sammelbild und Netze (nach freistellen.py): welt/barcelona/colom.webp, colom.bin
# Kolumbus selbst: 3D-Scan „Cristòfol Colom, Museu d’Art de Cerdanyola“ (giravolt, CC BY 4.0), das Gipsmodell desselben Bildhauers (Rafael Atché, 1883/84), als /tmp/colom/a.glb
import cv2,numpy as np,os,struct,onnxruntime as ort,fast_simplification as fs
from PIL import Image
D='/tmp/cb/tmp-fotos-barcelona/kolumbus-saeule/';Z='/tmp/co/';O=os.path.dirname(os.path.abspath(__file__))+'/../../welt/barcelona/'
A=np.zeros((2048,2048,3),np.float32)+(60,90,120);al=np.full((2048,2048),255,np.uint8);hell=lambda a,g,k=1:255*np.clip(a*k/255.,0,1)**g
s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider'])
def tief(q,w,hh):x=cv2.resize(q[...,::-1].astype(np.float32),(w,hh),interpolation=cv2.INTER_CUBIC)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]))
def fein(a,r,m=None):
  h,w=a.shape[:2];k=14*max(14,round(518/14*h/max(h,w)));l=14*max(14,round(518/14*w/max(h,w)));d=tief(a,l,k);u=(m if m is not None else np.ones((h,w))).astype(np.float32);b=cv2.GaussianBlur(d*u,(0,0),r)/np.maximum(cv2.GaussianBlur(u,(0,0),r),.01);d=(d-b)*u;q=d[u>0];return d/(np.percentile(q,97)-np.percentile(q,3))
def satz(a,x,y,m=None):
  h,w=a.shape[:2];A[y:y+h,x:x+w]=a
  if m is not None:al[y:y+h,x:x+w]=m*255
T=[]
def teil(V,G,UV,C):T.append((V.astype(np.float32),G,UV,C))
def einfach(V,F,ziel):V,G=fs.simplify(V.astype(np.float32),F.astype(np.int32),target_count=min(ziel,len(F)-2),agg=5);return V,G
# Löwe: Umriss von der Seite und Breite von vorn zusammen ergeben den Körper, Gesicht und Brust tragen das Bild von vorn (04-loewen-04, CC0)
def loewenkoerper(m,S,x,y,w,h):
  from skimage.measure import marching_cubes as mc
  from scipy.ndimage import gaussian_filter,distance_transform_edt
  a=cv2.imread(D+'04-loewen-04.jpg')[200:3560,1388-640:1388+640];a=cv2.resize(a,(240,630),interpolation=cv2.INTER_AREA);gm=np.full(a.shape[:2],cv2.GC_BGD,np.uint8);gm[5:622,38:200]=cv2.GC_PR_BGD;gm[20:300,48:190]=cv2.GC_PR_FGD;gm[300:610,60:175]=cv2.GC_PR_FGD;gm[80:300,80:160]=cv2.GC_FGD;cv2.setRNGSeed(1);cv2.grabCut(a,gm,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK);f=((gm==1)|(gm==3)).astype(np.uint8);f=cv2.erode(cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((5,5))),np.ones((3,3)));_,ix=distance_transform_edt(1-f,return_indices=True);a=a[ix[0],ix[1]];q=a.mean(2,keepdims=True).astype(np.float32);satz((q*1.05+20)*np.array([1.02,1.,1.03]),840,1412);cv2.imwrite('/tmp/m/lv.jpg',np.hstack([a,cv2.cvtColor(f*255,cv2.COLOR_GRAY2BGR)]))
  e=.02;nx,ny,nz=int(w/S/e)+8,int(h/S/e)+8,46;gx=(np.arange(nx)-4)*e-w/S/2;gy=(np.arange(ny)-4)*e;gz=(np.arange(nz)-nz/2+.5)*e;M_=cv2.warpAffine(m.astype(np.float32),np.float32([[S*e,0,w/2+gx[0]*S],[0,-S*e,h-gy[0]*S]]),(nx,ny),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP)
  dt=distance_transform_edt(M_>.5)*e;B=np.interp(gy,[0,.5,.8,1,1.45,1.6,1.8,2.05],[.27,.25,.27,.33,.36,.29,.25,.2])[:,None]*np.ones(nx);hinten=np.clip((-gx-.1)/.3,0,1);B=B*(1-hinten)+.31*hinten;k=np.interp(gy,[.7,1],[.1,.3])[:,None];zz=B*np.sqrt(np.clip(1-(1-np.clip(dt/k,0,1))**2,0,1));bein=np.clip((.78-gy)/.1,0,1)[:,None]
  vol=(zz[...,None]-np.abs(gz))/e;innen=(np.abs(gz)-.045-.05*hinten[None,:,None])/e;vol=np.where(bein[...,None]>.5,np.minimum(vol,innen),vol);vol=np.where((M_>.3)[...,None],np.clip(vol,-2,2),-2.);vol=gaussian_filter(vol,.9)
  V,F,_,_=mc(vol,0);V=np.stack([gx[0]+V[:,1]*e,gy[0]+V[:,0]*e,gz[0]+V[:,2]*e],1)
  for zi in(6000,1100):
    W,G=einfach(V,F,zi);n=np.cross(W[G[:,1]]-W[G[:,0]],W[G[:,2]]-W[G[:,0]])
    if (n*(W[G].mean(1)-[0,1.1,0])).sum()<0:G=G[:,::-1];n=-n
    n/=np.linalg.norm(n,axis=1)[:,None]+1e-9;v=(n[:,0]>.62)&(W[G].mean(1)[:,0]>.25);US=np.stack([(x+.5+W[:,0]*S+w/2)/2048,1-(y+.5+h-W[:,1]*S)/2048],1);UF=np.stack([(840+120-W[:,2]*1500/1280*240)/2048,1-(1412+(3500-200-W[:,1]/2.05*3240)/3360*630)/2048],1);a1,G1=np.unique(G[~v],return_inverse=True);a2,G2=np.unique(G[v],return_inverse=True);N_=np.vstack([W[a1],W[a2]]);teil(N_,np.vstack([G1.reshape(-1,3),G2.reshape(-1,3)+len(a1)]),np.vstack([US[a1],UF[a2]]).clip(0,1),np.full((len(N_),3),255))
  print('Löwe',len(V))
# ---------- Figuren: aufgeblasene Körper aus der freigestellten Form, vorn und hinten ----------
px=[640,0,0]
def koerper(n,H,dick,det,ziele,voll=None,x=None,y=None,loewe=False,knick=0,sitz=0):
  global px
  a=cv2.imread(Z+n+'.png',-1);m=(a[...,3]>127).astype(np.uint8);b=a[...,:3].astype(np.float32);himmel=((b[...,0]>b[...,2]+28)&(b.sum(2)>300))
  if n in('sieg1','sieg2','adler'):m&=(~himmel).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3)))
  nn,lb,st,_=cv2.connectedComponentsWithStats(m);m=(lb==1+np.argmax(st[1:,4])).astype(np.uint8)
  if loewe:   # die hinteren Beine sind im Foto nur Fetzen: weg damit, das Modell spiegelt die vordere Hälfte
    h,w=m.shape;Y,X=np.mgrid[:h,:w];X=X/w;Y=Y/h;kt,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);m=cv2.drawContours(np.zeros_like(m),kt,-1,1,-1);m[((X<.15)&(Y>.78))|((X<.12)&(Y>.72))|((X>.795)&(Y>.72)&(Y<.885))]=0
    nn,lb,st,_=cv2.connectedComponentsWithStats(m);m=(lb==1+np.argmax(st[1:,4])).astype(np.uint8);b=cv2.inpaint(b.astype(np.uint8),((a[...,3]<128)&(m>0)).astype(np.uint8),5,cv2.INPAINT_TELEA).astype(np.float32)
  elif n in('sieg1','sieg2','siegv','adler','bug','drache','medaille'):   # helle Himmelsreste zwischen den Flügeln schließen
    gr=cv2.dilate(((b.mean(2)>150)&(m>0)).astype(np.uint8),np.ones((7,7)));b=cv2.inpaint(b.astype(np.uint8),gr,5,cv2.INPAINT_TELEA).astype(np.float32);q=b.mean(2,keepdims=True);q=q*np.minimum(1,105/np.maximum(cv2.GaussianBlur(q,(0,0),5)[...,None],1));b=q*1.25*np.array([.9,1.03,.87])+14
  elif not loewe:b=(b.mean(2,keepdims=True)*.6*np.array([.86,1.02,1.14])+b*.4);b=b*np.minimum(1.9,np.array([110,135,153])/np.median(b[m>0],0))   # alle Steinfiguren im gleichen Steinton
  if not loewe and n in('moench','koenigin','fackel','paar'):md=np.median(b[m>0],0);b=md+(b-md)*.9*np.where(b>md,.55,.8);b=np.minimum(b,md*1.3)
  if loewe:q=b.mean(2,keepdims=True);b=(q*.72+22)*np.array([1.02,1.0,1.03])
  h,w=m.shape;f=cv2.GaussianBlur(b*m[...,None],(0,0),4)/np.maximum(cv2.GaussianBlur(m.astype(np.float32),(0,0),4),.05)[...,None];b2=np.where(m[...,None]>0,b,f);satz(b2,x,y,cv2.dilate(m,np.ones((3,3))))
  S=h/H;dt=cv2.distanceTransform(m,cv2.DIST_L2,5)/S;R=dick;z=dick*np.sqrt(np.clip(1-(1-np.clip(dt/R,0,1))**2,0,1))+fein(b,h/9,m)*det*np.clip(dt/(.25*dick),0,1);z=np.maximum(z,0)
  if loewe:return loewenkoerper(m,S,x,y,w,h)
  for st_,zi in zip((4,9),ziele):
    xs=np.arange(0,w,st_);ys=np.arange(0,h,st_);X,Y=np.meshgrid((xs-w/2)/S,(h-ys)/S);zz=cv2.GaussianBlur(z.astype(np.float32),(0,0),st_*.35)[ys][:,xs];mm=cv2.dilate(m,np.ones((st_+1,st_+1)))[ys][:,xs].ravel()>0;c=np.zeros_like(zz);rz=-zz*.8
    nx=len(xs);i=(np.arange(len(ys)-1)[:,None]*nx+np.arange(nx-1)).ravel();Fq=np.concatenate([np.stack([i,i+nx+1,i+1],1),np.stack([i,i+nx,i+nx+1],1)]);F=Fq[mm[Fq].all(1)];zahl=np.bincount(F.ravel(),minlength=len(mm));mi_=zahl>=6;zz=(zz.ravel()*mi_);hi_=-zz*.8   # am Rand liegen vorn und hinten aufeinander
    bg=(knick*np.maximum(0,np.abs(X)-.28)-sitz*(np.clip((.5*H-Y)/(.16*H),0,1)-.35)).ravel();P=np.stack([X.ravel(),Y.ravel()],1);n0=len(P);V=np.vstack([np.c_[P,zz-bg],np.c_[P,hi_-bg]]);hin=np.arange(n0);hin=np.where(mi_,hin+n0,hin);F=np.vstack([F,hin[F][:,::-1]]);u=np.unique(F);r=np.zeros(len(V),int);r[u]=np.arange(len(u));V,G=einfach(V[u],r[F],zi)
    UV=np.stack([(x+.5+V[:,0]*S+w/2)/2048,1-(y+.5+h-V[:,1]*S)/2048],1).clip(0,1);teil(V,G,UV,np.full((len(V),3),255))
  print(n,w,h)
# Reihenfolge wie in colom.js
koerper('sieg1',4.6,.3,.14,(6000,900),x=0,y=0,knick=.45);koerper('siegv',3.9,.3,.14,(6000,900),x=250,y=0,knick=.6);koerper('adler',1.85,.38,.14,(3000,500),x=570,y=0,knick=.6);koerper('bug',2.1,.55,.25,(6000,800),x=740,y=0);koerper('drache',2.9,.35,.18,(4000,600),x=1092,y=0);koerper('medaille',4.7,.16,.1,(4000,600),x=1336,y=0)
koerper('moench',3.2,.42,.16,(5000,700),x=1516,y=0);koerper('koenigin',4.0,.7,.3,(6000,800),x=1706,y=0,sitz=.55);koerper('fackel',4.2,.7,.3,(7000,900),x=0,y=540,sitz=.6);koerper('paar',3.3,.5,.25,(7000,900),x=370,y=572);koerper('loewe',2.05,.46,.07,(4500,700),x=790,y=540,loewe=True)
# ---------- Kapitell, Krone und Kuppel: ein Viertel rundum aus dem Foto abgewickelt ----------
k=cv2.imread(D+'03-kapitell-figur-03.jpg');HK=[(210,49.7),(385,48.6),(470,47.3),(640,45.5),(735,44.6),(965,43.25),(1050,42.6),(1440,39.1),(1690,37.2)]
RK=[(210,118),(260,122),(300,100),(360,95),(392,128),(430,195),(475,238),(520,246),(600,262),(640,268),(665,248),(735,222),(800,200),(900,186),(955,140),(975,148),(1000,205),(1050,210),(1110,200),(1200,190),(1300,176),(1400,160),(1440,172),(1470,162),(1560,163),(1660,168),(1690,160)]
Wk,Hk=480,1040;h_=np.linspace(49.7,37.2,Hk);yd=np.interp(-h_,[-b for a,b in HK],[a for a,b in HK]);Rp=np.interp(yd,*zip(*RK));th=np.linspace(-np.pi/4,np.pi/4,Wk);X=(1561-1000)*.72+Rp[:,None]*np.sin(th)[None]*1.0;Y=yd[:,None]+.27*Rp[:,None]*(1-np.cos(th))[None]
K=cv2.remap(k,(1000+X/.72).astype(np.float32),(1050+Y/.72).astype(np.float32),cv2.INTER_AREA if 0 else cv2.INTER_CUBIC).astype(np.float32)
hi=(K[...,0]>K[...,2]+35)&(K[...,0]>110);K=cv2.inpaint(K.astype(np.uint8),cv2.dilate(hi.astype(np.uint8),np.ones((5,5))),5,cv2.INPAINT_TELEA).astype(np.float32)
K=hell(K,.9,1.05);K=K.mean(2,keepdims=True)*.22+K*.78;li=cv2.GaussianBlur(K.mean(2),(0,0),sigmaX=70,sigmaY=60);zl=cv2.GaussianBlur(K.mean(2),(0,0),sigmaX=900,sigmaY=60);K*=np.clip(zl/li,.6,1.9)[...,None]   # Licht von links aus dem Foto herausrechnen, sonst wirken die vier Viertel wie Falten
satz(K,1550,440);dk=fein(K,30);dk-=cv2.GaussianBlur(dk,(0,0),sigmaX=12,sigmaY=70);rand=np.clip((np.pi/4-np.abs(th))/.06,0,1)[None];R=Rp/121.
ab=np.clip(np.minimum((h_-42.0)/.25,(43.3-h_)/.05),0,1)[:,None];vol=np.clip(np.minimum((h_-40.2)/1.4,(42.3-h_)/.3),0,1)[:,None];q=np.abs(th)[None]/(np.pi/4);r=R[:,None]*np.ones((1,Wk))+ab*(.95*q**2.2-.22)+vol*(.62*q**3-.1);ob=np.clip((h_-43.2)/.4,0,1)[:,None];r=r+dk*(.17*(1-ob)*rand+.1*ob*np.clip((np.pi/4-np.abs(th))/.2,0,1)[None])
for z_ in(47.8,46.4,45):print(z_,r[np.abs(h_-z_).argmin()][::48].round(2))
for st_,zi in((5,16000),(12,3000)):
  xs=np.r_[np.arange(0,Wk-1,st_),Wk-1];ys=np.r_[np.arange(0,Hk-1,st_),Hk-1];rr=cv2.GaussianBlur(r.astype(np.float32),(0,0),st_*.3)[ys][:,xs];TT,HH=np.meshgrid(th[xs],h_[ys]);nx=len(xs);i=(np.arange(len(ys)-1)[:,None]*nx+np.arange(nx-1)).ravel();F=np.concatenate([np.stack([i,i+nx+1,i+1],1),np.stack([i,i+nx,i+nx+1],1)])
  V=np.stack([np.sin(TT)*rr,HH,np.cos(TT)*rr],-1).reshape(-1,3);V,G=einfach(V,F,zi);t=np.arctan2(V[:,0],V[:,2]).clip(-np.pi/4,np.pi/4);UV=np.stack([(1550.5+(t+np.pi/4)/(np.pi/2)*(Wk-1))/2048,1-(440.5+(49.7-V[:,1])/12.5*(Hk-1))/2048],1);teil(V,G,UV,np.full((len(V),3),255))
# ---------- Kolumbus: Scan vom Gipsmodell, Farbe wie die Bronze oben ----------
v=np.load('/tmp/colom/v.npz');V,F,c,N=v['V'],v['F'],v['c'].astype(float),v['N'];M=10.05;fu=.1605;V=(V-[0,fu,0])*M;F=F[(V[F][:,:,1]>.085).all(1)];u=np.unique(F);r_=np.zeros(len(V),int);r_[u]=np.arange(len(u));V=V[u];N=N[u];c=c[u];F=r_[F]
from scipy.spatial import cKDTree
_,e0,inv=np.unique(np.round(V,3),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();V=V[e0];N=N[e0];c=c[e0];F=inv[F];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
V-=[(V[V[:,1]<.5][:,0]).mean(),0,(V[V[:,1]<.5][:,2]).mean()];tr=cKDTree(V);ix=np.random.default_rng(1).choice(len(V),40000,replace=False);d,nb=tr.query(V,k=60,workers=-1);hohl=((V[nb].mean(1)-V)*N).sum(1);hohl=np.clip(hohl/np.percentile(np.abs(hohl),96),-1,1);lum=c.mean(1);lum=lum/np.median(lum);f=np.clip(.82-.5*hohl,.3,1.25)*np.clip(lum,.5,1.6)**.35;oben=np.clip(N[:,1],0,1)
far=np.array([122,116,96])*(1-oben[:,None]*.5)+np.array([150,160,140])*oben[:,None]*.5;C=np.clip(far*f[:,None],0,255)
for zi in(26000,3500):
  W,G=einfach(V,F,zi);_,j=tr.query(W,k=4);teil(W,G,np.tile([[1540.5/2048,1-1700.5/2048]],(len(W),1)),C[j].mean(1))
satz(np.full((40,40,3),255.),1520,1680)
# ---------- Schaft, Stein, Relieftafeln, Wappen, Stern ----------
g=cv2.imread(D+'01-ganz-03.jpg')
hs=np.linspace(37.2,17.9,630);yo=350+3.15*(955-16.214*hs)/(1+.0125*hs);t=np.linspace(-1.05,1.05,256);rs=np.interp(hs,[20.9,37],[85.5,73]);xm=np.interp(hs,[20.9,37],[1384.5,1405]);I=cv2.remap(g,(xm[:,None]+rs[:,None]*np.sin(t)[None]).astype(np.float32),np.repeat(yo[:,None],256,1).astype(np.float32),cv2.INTER_CUBIC).astype(np.float32)
kann=I[(hs<35.8)&(hs>29.6)];nu=int((hs<20.7).sum());I[-nu:]=kann[np.arange(nu)%len(kann)];I[hs>35.9]=kann[:int((hs>35.9).sum())];I=cv2.GaussianBlur(I,(0,0),.8);I=I.mean(2,keepdims=True)*.45+I*.55*np.array([.85,1,1]);I=I*np.array([.86,.92,1.0])   # unter den Siegesgöttinnen und am Ring: Kannelierung wiederholt
satz(hell(I,.9),1250,1414)
b=lambda q,w,hh:cv2.warpPerspective(g,cv2.getPerspectiveTransform((np.array(q)+[880,2000]).astype(np.float32),np.float32([[0,0],[w,0],[w,hh],[0,hh]])),(w,hh),flags=cv2.INTER_CUBIC).astype(np.float32)
ta=b([(562,1158),(850,1164),(872,1256),(562,1252)],512,160);ta=cv2.GaussianBlur(ta,(0,0),1.1);satz(ta.mean(2,keepdims=True)*np.array([.95,1.05,.9])*1.15+np.array([26,32,26]),0,1400);satz(b([(340,1078),(450,1078),(450,1272),(340,1272)],160,280),520,1400);satz(b([(464,1074),(546,1074),(546,1166),(464,1166)],110,124),690,1400)
# Quaderstein nahtlos: Farbe aus der Fassade des Sockels, Fugen nachgezogen
q=b([(495,690),(610,690),(610,860),(495,860)],256,256);mi=np.median(q.reshape(-1,3),0)*.2+np.array([138,174,201])*.8;print('Stein',mi);rg=np.random.default_rng(4);B=np.zeros((512,512,3));ko=cv2.GaussianBlur(rg.normal(0,1,(512,512)),(0,0),2)*60+cv2.GaussianBlur(rg.normal(0,1,(512,512)),(0,0),14)*190
for j in range(8):
  for i in range(4):x=(i*128+(j%2)*64+np.arange(128))%512;B[j*64:j*64+64,x]=mi*(.93+.13*rg.random())*np.array([1,1,1.02+.05*rg.random()])
B+=ko[...,None]*np.array([.8,.9,1]);fu=np.zeros((512,512))
for j in range(8):
  fu[j*64:j*64+3]=1;fu[j*64+3:j*64+5]=-.5
  for i in range(4):x=(i*128+(j%2)*64)%512;fu[j*64:j*64+64,x:x+3]=1
B=B*(1-.42*np.clip(fu,0,1))[...,None]*(1+.16*np.clip(-fu,0,1))[...,None];satz(B,0,1530)
Image.fromarray(np.dstack([np.clip(A,0,255).astype(np.uint8)[:,:,::-1],al])).save(O+'colom.webp',quality=84,method=6);z=A.clip(0,255).astype(np.uint8).copy();z[al==0]=(200,0,200);cv2.imwrite('/tmp/m/q.jpg',z)
ra=b''
for V,G,UV,C in T:
  nv,nt=len(V),len(G);assert nv<65536;pad=lambda b:b+b'\0'*(-len(b)%4);ra+=struct.pack('<II',nv,nt)+pad(np.round(V*500).astype('<i2').tobytes())+pad(np.round(UV.clip(0,1)*65535).astype('<u2').tobytes())+pad(np.clip(C,0,255).astype('u1').tobytes())+pad(G.astype('<u2').tobytes());print(nt,end=' ')
open(O+'colom.bin','wb').write(ra);print('\n',len(T),len(ra)//1024,'KB',os.path.getsize(O+'colom.webp')//1024,'KB')
