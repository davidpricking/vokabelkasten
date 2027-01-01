import numpy as np,cv2,os
from PIL import Image
exec(open('/tmp/mi/streifen.py').read().split("A=bild(")[0]);O='/home/user/bdata/west/welt/barcelona/'
R=np.load('/tmp/mi/S.npy').astype(np.float32);H,W=R.shape[:2];gx,gy=np.meshgrid(np.arange(W)/M+S0,Y1-np.arange(H)/M)
exec("w=lambda"+open('/tmp/mi/streifen.py').read().split("w=lambda")[1].split("# linke")[0].rsplit("R=A.copy()",1)[0])
def web(n,I,q):Image.fromarray(np.clip(I,0,255).astype(np.uint8)[:,:,::-1]).save(O+n,quality=q,method=6);print(n,I.shape,os.path.getsize(O+n)//1024)
# Inschriften: aus der Wand nehmen (rechte Haushälfte ist ein Spiegelbild), vorn als eigenes Stück wieder aufsetzen
Z=[(25.9,29.5,28.5,29.95),(46.1,49.45,27.75,29.0),(10.2,13.6,29.3,30.6)];SCH=[]
v=R.copy()
for i,(a,b,c,d) in enumerate(Z):
  SCH.append(cv2.resize(v[int((Y1-d)*M):int((Y1-c)*M),int((a-S0)*M):int((b-S0)*M)],(200,80)))
  m=poly([(a,c),(a,d-.25),(a+.5,d-.05),(b-.5,d-.05),(b,d-.3),(b,c)],16);hell=cv2.GaussianBlur(R,(0,0),30);J=w(R,43.2+np.mod(gx-a,1.9)*1.,25.75+(gy-c));Jh=cv2.GaussianBlur(J,(0,0),30);R=R*(1-m)+(J-Jh*.9+hell*.9)*m
# Licht im Schatten anheben, damit die Sonne der Welt bestimmt, wo es hell ist
f=(R/255).clip(0,1);l=cv2.GaussianBlur(f.mean(2),(0,0),60)[...,None];f=f*np.clip((.62/np.maximum(l,.2))**.45,.8,1.35);f=f**.95
# Lücken im Eisen der Balkone: heller Stein dahinter wird zu Schatten, sonst wirkt das Geländer aus der Nähe fleckig
V=f.mean(2)*255;dk=(V<112).astype(np.uint8);ei=cv2.morphologyEx(dk,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)));bx=np.zeros((H,W),np.uint8)
for x0,y0,x1,y1 in [(370,330,685,425),(358,515,628,610),(380,700,725,790),(360,895,850,1000),(1285,338,1585,450),(1335,550,1520,612),(1262,710,1575,805),(1278,880,1622,982),(1790,365,1949,440),(0,1160,405,1240),(662,1160,860,1240),(1080,1135,1315,1236),(1575,1135,1815,1236)]:bx[int(y0*1.25):int(y1*1.25),int(x0*1.25):int(x1*1.25)]=1
q0=cv2.GaussianBlur((ei*bx).astype(np.float32),(0,0),3)*np.clip((V-95)/60,0,1);f=f*(1-.4*q0[...,None]);g0=cv2.GaussianBlur((ei*bx).astype(np.float32),(0,0),3)[...,None]*.6;f=f*(1-g0)+f.mean(2,keepdims=True)*np.array([1.04,1.0,.97])*g0
web('mila-wand.webp',f*255,82);cv2.imwrite('/tmp/m/q1.jpg',cv2.resize((f*255).clip(0,255).astype(np.uint8),None,fx=.6,fy=.6))
a=np.zeros((1024,1024,3),np.float32);P=cv2.imread(F).astype(np.float32);q=lambda x0,y0,x1,y1:P[int(350+y0*2.0333):int(350+y1*2.0333),int(450+x0*2.0333):int(450+x1*2.0333)]
S=(f*255)
st=S[int((Y1-17.3)*M):int((Y1-15.7)*M),int((44.85-S0)*M):int((46.5-S0)*M)];st=cv2.resize(st,(256,256));st=st-cv2.GaussianBlur(st,(0,0),34);st=np.clip(st,-26,22)+np.array([176,190,199.]);a[:256,:256]=st;a[:256,256:512]=st[:,::-1];a[256:512,:512]=a[:256,:512][::-1]
# Bruchfliesen (Trencadís): echte Farben vom Foto, Muster gerechnet, nahtlos
def bruch(n,z,seed,far,fuge,streu):
  rg=np.random.default_rng(seed);p=rg.uniform(0,n,(z,2));yy,xx=np.mgrid[:n,:n];d=np.stack([np.hypot((yy-q[0]+n/2)%n-n/2,(xx-q[1]+n/2)%n-n/2) for q in p]);o=np.argsort(d,0)[:2];g=np.take_along_axis(d,o,0);k=np.exp(-((g[1]-g[0])/1.3)**2)[...,None];c=np.array(far)*rg.uniform(1-streu,1+streu,(z,1));return c[o[0]]*(1-k)+np.array(fuge)*k
a[:256,512:768]=bruch(256,330,3,(196,206,212),(120,132,140),.11);a[:256,768:1024]=a[:256,512:768]
pz=np.ones((256,256,3))*np.array([132,172,204.])
rg=np.random.default_rng(5)
for g,w0 in((6,7),(24,5),(90,3)):pz+=cv2.resize(rg.normal(0,w0,(g,g)),(256,256),interpolation=cv2.INTER_CUBIC)[...,None]
a[256:512,512:768]=pz;a[256:512,768:1024]=bruch(256,420,9,(206,214,216),(132,142,150),.09)
# Terrassenfliesen
rg=np.random.default_rng(2);t=np.full((256,256,3),(104,122,140),np.float32)
for j in range(8):
  for i in range(8):t[j*32+1:j*32+31,i*32+1:i*32+31]=np.array([128,156,186.])*rg.uniform(.9,1.08)+rg.normal(0,3,3)
t+=cv2.resize(rg.normal(0,8,(20,20)),(256,256),interpolation=cv2.INTER_CUBIC)[...,None]+rg.normal(0,4,(256,256,1));a[512:768,:256]=t
# Glas im Erdgeschoss: unregelmäßige Felder wie am echten Tor, und einfache Ladenfenster
def glas(h,wd,n,seed,rahmen,d):
  rg=np.random.default_rng(seed);yy,xx=np.mgrid[:h,:wd];pts=rg.uniform(0,1,(n,2))*[h,wd];g=np.sort(np.stack([np.hypot(yy-p[0],(xx-p[1])*1.1)/(.6+p[0]/h*.9) for p in pts]),0);k=np.exp(-((g[1]-g[0])/d)**2)[...,None];v=np.linspace(0,1,h)[:,None,None];G=np.array([34,36,38.])+np.array([26,46,66.])*np.exp(-((v-.55)/.3)**2);return G*(1-k)+np.array(rahmen)*k
a[512:768,256:512]=glas(256,256,26,7,(52,58,60),5)
L=np.ones((256,256,3))*np.array([44,44,44.])+np.array([14,30,44.])*np.exp(-((np.linspace(0,1,256)-.6)/.3)**2)[:,None,None]
for x in(0,62,125,188,250):L[:,x:x+6]=(74,80,82)
for y in(0,70,250):L[y:y+6]=(74,80,82)
a[512:768,512:768]=L
fe=S[int((Y1-25.5)*M):int((Y1-22.9)*M),int((31.7-S0)*M):int((34.2-S0)*M)];a[512:768,768:1024]=cv2.resize(fe,(256,256))
for i,s in enumerate(SCH):
  s=(s/255*1.0)**.95*255*1.1;a[772:852,4+i*204:204+i*204]=s
pu=np.ones((160,256,3))*np.array([176,198,212.])+cv2.resize(rg.normal(0,6,(10,16)),(256,160),interpolation=cv2.INTER_CUBIC)[...,None]+rg.normal(0,3,(160,256,1));a[856:1016,:256]=pu
# Steinrauten des Dachgeschosses: echte Farbtöne vom Foto, Muster gerechnet, nahtlos (4 mal 4 Rauten)
rg=np.random.default_rng(11);yy,xx=np.mgrid[:256,:256];p=(xx+yy)/64.;q=(xx-yy)/64.;i,j=np.floor(p).astype(int),np.floor(q).astype(int);ton=rg.uniform(0,1,(8,8));tt=np.zeros((256,256));kk={}
for y in range(256):
  for x in range(256):
    c=((i[y,x]+j[y,x])%8,(i[y,x]-j[y,x])%8);tt[y,x]=ton[c]
T0=np.array([150,178,196.]);T1=np.array([196,212,220.]);ra=T0+(T1-T0)*(tt**.7)[...,None];f=np.minimum(np.abs(p-np.round(p)),np.abs(q-np.round(q)))[...,None];ra=ra*(1-.2*np.exp(-(f/.03)**2))+cv2.resize(rg.normal(0,7,(40,40)),(256,256),interpolation=cv2.INTER_CUBIC)[...,None]+rg.normal(0,4,(256,256,1));a[768:1024,616:872]=ra
web('mila-teile.webp',a,86);cv2.imwrite('/tmp/m/q.jpg',a.clip(0,255).astype(np.uint8))
