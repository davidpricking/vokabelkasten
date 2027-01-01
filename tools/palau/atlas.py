# Sammelbild und Reliefs vom Palau de la Música (nach entzerren.py): welt/barcelona/palau.webp und palau.bin
import cv2,numpy as np,os,struct,json,onnxruntime as ort,fast_simplification as fs
from PIL import Image
O=os.path.dirname(os.path.abspath(__file__))+'/../../welt/barcelona/';R=lambda n:cv2.imread(f'/tmp/pm/a_{n}.png').astype(np.float32);S=80
A=np.zeros((2048,2048,3),np.float32)+(70,82,140);al=np.full((2048,2048),255,np.uint8);ZI=np.array([98,112,164.])
def satz(a,x,y,m=None):
  A[y:y+a.shape[0],x:x+a.shape[1]]=a
  if m is not None:al[y:y+a.shape[0],x:x+a.shape[1]]=m
def hell(a,g,k=1):return 255*np.clip(a*k/255,0,1)**g
# nahtloser Ziegel, 1,6 m mal 1,6 m
z=R('ziegel');z=z*(ZI/np.maximum(cv2.GaussianBlur(z,(0,0),25),1));n,r=128,20;a=z[60:60+n+r,8:8+n+r].copy();w=np.linspace(0,1,r)[None,:,None];a[:,:r]=a[:,:r]*w+a[:,n:n+r]*(1-w);w=w.transpose(1,0,2);a[:r]=a[:r]*w+a[n:n+r]*(1-w);zk=a[:n,:n];satz(cv2.resize(zk,(256,256),interpolation=cv2.INTER_CUBIC),1368,1760)
un=hell(R('unten'),.8);satz(un,0,0);mo=hell(R('mosaik'),.9)
H,W=mo.shape[:2]
def flick(x0,x1,h0,h1,um):
  # Kragsäulen, die im Foto vor dem Mosaik stehen (sie sind eigene Körper), mit der Spiegelstelle um t=um überdecken
  a,b,c,d=int(x0*S),int(x1*S),int((23.2-h1)*S),int((23.2-h0)*S);q=mo[c:d,int(2*um*S)-b:int(2*um*S)-a][:,::-1];k=np.zeros((d-c,b-a),np.float32);k[:-1,5:-5]=1;k[:6]=0;k=cv2.GaussianBlur(k,(0,0),3)[...,None];mo[c:d,a:b]=mo[c:d,a:b]*(1-k)+q*k
flick(7.28,8.12,16.3,18.55,8.87);flick(11.6,12.78,16.3,18.75,12.78);t,h=np.meshgrid((np.arange(W)+.5)/S,23.2-(np.arange(H)+.5)/S)
bogen=np.hypot(t-8.85,(h-20.95)*1.0)<1.95;mm=((h<20.02)|((h<20.95)&(np.abs(t-8.85)<1.95))|(bogen&(h>=20.9)));satz(mo,0,480,(mm*255).astype(np.uint8))
# Seitenfeld: Ton an den Ziegel der Hauptfassade angleichen, Schattenflächen daneben durch Ziegel ersetzen
se=R('seite');Hs,Ws=se.shape[:2];ts,hs=np.meshgrid((np.arange(Ws)+.5)/S-4.1,18.6-(np.arange(Hs)+.5)/S);q=np.median(se[int(5*S):int(7*S),int(1.95*S-60):int(1.95*S-20)].reshape(-1,3),0);print('Ziegel Seite',q)
se=255*np.clip(se/255,0,1)**1.15*np.array([.86,.92,1.0]);gr=se.mean(2,keepdims=True);se=gr+(se-gr)*(.5+.5*np.clip(gr/130,0,1))+np.clip(60-gr,0,60)*.35;zz=np.tile(zk,(9,6,1))[:Hs,:Ws]
k=((np.abs(ts)>2.36)&(hs<15.55-.0*ts)).astype(np.float32);k=cv2.GaussianBlur(k,(0,0),2)[...,None];se=se*(1-k)+zz*k;satz(se,1368,0)
# Eckfigur: freistellen
fi=R('figur');fh=hell(fi,.72,1.25);Hf,Wf=fi.shape[:2];m=np.full((Hf,Wf),cv2.GC_BGD,np.uint8);po=lambda P,v:cv2.fillPoly(m,[np.array([[(x+3.6)*S,(15.2-y)*S] for x,y in P],np.int32)],v)
px=lambda P:[((x-1450)/60-3.6,15.2-y/60) for x,y in P]
po(px([(1655,85),(1690,85),(1750,90),(1772,90),(1765,125),(1740,190),(1775,270),(1785,330),(1830,400),(1850,470),(1800,480),(1790,540),(1740,560),(1720,600),(1745,700),(1600,700),(1610,600),(1560,540),(1550,500),(1500,500),(1520,380),(1535,310),(1565,260),(1610,190),(1630,110)]),cv2.GC_PR_FGD)
po(px([(1660,110),(1685,110),(1690,180),(1720,250),(1760,330),(1790,420),(1700,480),(1690,540),(1690,640),(1640,640),(1640,540),(1600,470),(1540,450),(1560,330),(1640,260),(1640,170)]),cv2.GC_FGD)
po(px([(1752,92),(1770,95),(1757,130),(1740,165),(1712,205),(1698,172),(1735,140)]),cv2.GC_FGD)
cv2.grabCut(fi.astype(np.uint8),m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK);mf=((m==1)|(m==3)).astype(np.uint8);mf=cv2.morphologyEx(mf,cv2.MORPH_CLOSE,np.ones((9,9)));nn,lb,st,_=cv2.connectedComponentsWithStats(mf);mf=(lb==1+np.argmax(st[1:,4])).astype(np.uint8)
satz(fh,0,1040,mf*255)
x=590
for i in range(6):
  c=R(f's{i}');c=c[int(.42*160):int(1.84*160)];c=cv2.resize(c[:,[11,9,4,9,3,3][i]:-3],(96,384),interpolation=cv2.INTER_CUBIC);f=cv2.GaussianBlur(c.mean(0,keepdims=True),(15,1),0);c=c*(c.mean()/np.maximum(f.mean(2,keepdims=True),30))**.8
  c=np.vstack([c,c[::-1]])[:768:2];satz(c,x,1040);x+=100
bu=[];x=590
for i,(w,hh) in((6,(198,384)),(7,(218,408)),(8,(198,408))):
  c=R(f's{i}');Hb,Wb=c.shape[:2];m=np.full((Hb,Wb),cv2.GC_PR_BGD,np.uint8);hx=c.sum(2)>250;m[hx]=cv2.GC_PR_FGD;m[:,:6]=0;m[:,-6:]=0;m[:10]=0
  if i==8:m[:150,:42]=0
  m[int(.68*Hb):,:int(.28*Wb)]=0;m[int(.68*Hb):,int(.72*Wb):]=0;m[int(.2*Hb):int(.9*Hb),int(.48*Wb):int(.54*Wb)]=1
  cv2.grabCut(c.astype(np.uint8),m,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK);mk=((m==1)|(m==3)).astype(np.uint8);nn,lb,st,_=cv2.connectedComponentsWithStats(mk);mk=(lb==1+np.argmax(st[1:,4])).astype(np.uint8);satz(c,x,1440,mk*255);bu.append((x,1440,Wb,Hb,mk,c));x+=Wb+8
c=R('s9');mk=((c[...,2]<c[...,0]*1.25)|(c.sum(2)>470)).astype(np.uint8);mk=cv2.morphologyEx(mk,cv2.MORPH_OPEN,np.ones((5,5)));mk[:40]=0;satz(c,1196,1040,mk*255)
satz(hell(R('pfeiler'),.72,1.3),1456,1040);satz(hell(R('bogen'),.7),1720,1040)
# Schuppen-Mosaik (Unterseite Balkon), Dachplatten, Kuppel aus bunten Scherben
g=np.random.default_rng(5);yy,xx=np.mgrid[:256,:256];B=np.zeros((256,256,3))+(86,150,190);z_=(yy//16);xo=(xx+(z_%2)*16)%32;B*=(.8+.25*g.random((16,8))[z_,((xx+(z_%2)*16)//32)%8])[...,None];B[np.abs(np.hypot(xo-16,yy%16)-15)<1.3]=(60,90,120);satz(B,1632,1760)
B=np.zeros((256,256,3));
for j in range(16):
  for i in range(8):xs=(i*32+(j%2)*16+np.arange(31))%256;B[j*16:j*16+15,xs]=np.array([78,105,160.])*(.86+.24*g.random())+g.normal(0,5,(15,31,1))
B[B.sum(2)==0]=(60,80,104);satz(B,1500,1480)
P=g.random((900,2))*256;d=np.full((256,256),1e9);e=d.copy();ix=np.zeros((256,256),int)
for i,p in enumerate(P):
  q=np.hypot((xx-p[0]+128)%256-128,(yy-p[1]+128)%256-128);b=q<d;e=np.where(b,d,np.minimum(e,q));ix[b]=i;d[b]=q[b]
T=np.array([[150,70,40],[175,110,60],[210,225,230],[195,205,205],[60,120,200],[70,80,170]],float);hh=P[ix,1];cl=np.where(hh<70,g.integers(4,6,900)[ix],np.where(hh<170,g.integers(2,5,900)[ix],g.integers(0,3,900)[ix]));B=T[cl]*(.85+.3*g.random(900)[ix])[...,None];B[e-d<1.3]=(150,160,165);satz(B,1760,1480)

Image.fromarray(np.dstack([np.clip(A,0,255).astype(np.uint8)[:,:,::-1],al])).save(O+'palau.webp',quality=85,method=6);print(os.path.getsize(O+'palau.webp')//1024,'KB')
b=A.clip(0,255).astype(np.uint8).copy();b[al==0]=(255,0,255);cv2.imwrite('/tmp/m/q.jpg',b)
# ---------- Tiefe ----------
s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider'])
def tief(q,w,hh):x=cv2.resize(q[...,::-1].astype(np.float32),(w,hh),interpolation=cv2.INTER_CUBIC)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]))
def eben(d,r=90):
  y=np.arange(len(d))/len(d)*2-1;k=np.polyfit(y,np.median(d,1),1);d=d-np.polyval(k,y)[:,None];d=d-cv2.GaussianBlur(d,(0,0),r)*.8;return d/(np.percentile(d,97)-np.percentile(d,3))
weich=lambda m,w=3:cv2.GaussianBlur(m.astype(np.float32),(0,0),w)
t,h=np.meshgrid((np.arange(un.shape[1])+.5)/S,5.9-(np.arange(un.shape[0])+.5)/S)
OE=lambda c,a,b,y:(np.abs(t-c)<a)&((h<y)|(((t-c)/a)**2+((h-y)/b)**2<1))
of=OE(4.47,2.64,2.05,2.6)|OE(11.56,2.0,2.05,2.6);Du=eben(tief(un,1358,476))*.35;Du=np.where(of,-1.35+eben(tief(un,1358,476),40)*.12,np.clip(Du,-.2,.4));Du+=.16*(h<1)*~of
Ds=eben(tief(se,658,994))*.3;u=np.abs(ts);Ds=np.clip(Ds,-.2,.3)
for m,d in(((u<1.85)&(u>.25)&(hs>7.3)&(hs<9.4),-.75),((u<1.75)&(u>.12)&(hs>9.75)&(hs<10.5),-.5),((u<1.75)&(u>.12)&(hs>10.8)&(hs<12.6)&(se.sum(2)<190),-.5),((np.hypot(ts,hs-14.05)<1.62)&(hs>14.05)&(u>.45),-.5),((hs>16.5)&(hs<18.2)&(u>.25)&(np.abs(u-1.95)>.3),-.55)):Ds=np.where(m,Ds*.3+d,Ds)
Ds=np.where((u>2.4)&(hs<15.5),0,Ds);ra=np.clip((4.1-u)/.15,0,1);Ds=Ds*ra
xf,yf=np.meshgrid((np.arange(Wf)+.5)/S-3.6,15.2-(np.arange(Hf)+.5)/S);br=np.interp(yf,[3.2,5.5,7,9,11,13.5,15],[1.3,1.5,2.8,3.3,2.4,1.2,.9]);vo=np.interp(yf,[3.2,5,6.5,8.5,10.5,13,15],[.5,.6,1.3,1.9,1.7,1.3,1.1]);cx=np.interp(yf,[3.2,12,15],[0,.05,.1])
ku=eben(tief(fh,574,966),120);Df=vo*np.clip(1-((xf-cx)/br)**2,0,1)**.8*.9+cv2.GaussianBlur(ku,(0,0),2)*.75
def netz(Zt,s_,ziel,x0,h1,m=None,Sk=S):
  H,W=Zt.shape;xs=np.r_[np.arange(0,W-1,s_),W-1];ys=np.r_[np.arange(0,H-1,s_),H-1];g=cv2.GaussianBlur(Zt.astype(np.float32),(0,0),s_*.35);X,Y=np.meshgrid((xs+.5)/Sk+x0,h1-(ys+.5)/Sk);V=np.stack([X,Y,g[ys][:,xs]],-1).reshape(-1,3).astype(np.float32);n=len(xs);a=(np.arange(len(ys)-1)[:,None]*n+np.arange(n-1)).ravel();F=np.concatenate([np.stack([a,a+n+1,a+1],1),np.stack([a,a+n,a+n+1],1)])
  if m is not None:k=cv2.dilate(m,np.ones((2*s_+1,2*s_+1)))[ys][:,xs].ravel()>0;F=F[k[F].all(1)];u=np.unique(F);r=np.zeros(len(V),int);r[u]=np.arange(len(u));V=V[u];F=r[F]
  V,G=fs.simplify(V,F.astype(np.int32),target_count=ziel,agg=5);print(len(F),'->',len(G),len(V),V.min(0),V.max(0));return V,G
ra=b'';teile=[(Du,0,5.9,None,S,26000,3000),(Ds,-4.1,18.6,None,S,15000,2200),(Df,-3.6,15.2,mf,S,26000,4000)]
for (x,y,w,hh,mk,c) in bu:d=eben(tief(c,(w//14)*14*2,(hh//14)*14*2),60);X=np.abs(np.arange(w)/w-.5)*2;teile.append((.45*np.sqrt(np.clip(1-X**2,0,1))[None]+d*.3,-w/320,hh/160,mk,160,5000,900))
for Z,x0,h1,m,Sk,na,fe in teile:
  for st,zi in((3,na),(8,fe)):V,G=netz(Z,st,zi,x0,h1,m,Sk);ra+=struct.pack('<II',len(V),len(G))+np.round(V*1000).astype('<i2').tobytes()+(b'\0\0' if len(V)%2 else b'')+G.astype('<u2').tobytes()+(b'\0\0' if len(G)%2 else b'')
open(O+'palau.bin','wb').write(ra);print(len(ra)//1024,'KB');v=lambda D:np.clip((D+1.5)*60,0,255).astype(np.uint8);q=np.zeros((1480,1360),np.uint8);q[:472]=v(Du);q[480:480+Hs//1,:Ws]=v(Ds)[:1000];q[480:480+Hf,700:700+Wf]=v(Df);cv2.imwrite('/tmp/m/q2.jpg',q)
