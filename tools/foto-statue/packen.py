import numpy as np, json, sys
from PIL import Image
from scipy import ndimage as nd
t=np.load("t.npy"); sd=np.load("sd.npy"); d=np.load("a_depth.npy")[:, ::-1]; m=np.load("a_m0.42.npy")[:, ::-1]
g=json.load(open("geo.json")); mpp=g["mpp"]
P=dict(a.split("=") for a in sys.argv[1:]); f=lambda k,v: float(P.get(k,v))
STEP=f("step",.025); DK=f("dk",.5); OFF=f("off",.17)
H,W=m.shape
Y=(g["y1"]-np.arange(H))[:,None]*mpp+0*m; X=(np.arange(W)[None,:]-g["x0"])*mpp+0*m
sm=lambda a,s=.05: nd.gaussian_filter(a.astype(float),s/mpp)
box=lambda x0,x1,y0,y1: (X>=x0)&(X<=x1)&(Y>=y0)&(Y<=y1)
# halbe Breite (Obergrenze) je Bereich
cap=np.full((H,W),.42)
cap[box(3.35,5,1.45,2.4)]=.17                  # Kopf
cap[box(2.65,3.35,1.9,2.7)]=.24                # Hals
cap[box(0,.5,1.0,2.4)]=.13                     # Schweif
cap[Y<1.2]=.11                                 # Beine
cap[box(1.5,2.2,0,1.3)]=.27                    # Stütze (Baumstumpf)
cap[box(1.3,2.45,2.4,3.4)]=.3                  # Oberkörper Reiter
cap[box(2.45,3.2,2.65,3.2)]=.075               # Arm
cap[Y>3.35]=.15                                # Kopf Reiter
cap=sm(cap,.06)
ts=cap*np.tanh(t/cap)
# Reiterbeine hängen seitlich am Pferd (Frontfoto: Füße etwa ±0,62 m), Oberschenkel ±0,45
from PIL import ImageDraw
pl=[(2.0,2.32),(2.62,2.28),(2.74,2.1),(2.8,1.5),(2.99,1.28),(2.9,1.19),(2.45,1.28),(2.4,1.5),(2.43,2.04),(2.0,1.96)]
li=Image.new("L",(W,H),0); ImageDraw.Draw(li).polygon([(g["x0"]+px/mpp,g["y1"]-py/mpp) for px,py in pl],fill=1)
leg=np.asarray(li)>0
sleg=.45+.17*np.clip((2.1-Y)/.8,0,1)
# Fuß unterhalb des Bauchs gehört nur zur Bein-Ebene (eigenes Netz je Seite)
cut=leg&(Y<1.47)
# rechter Arm mit Hand kommt als eigenes 3D-Netz (arm.py -> louis13-arm.bin), hier aus dem Umriss nehmen
armcut=box(2.37,3.3,2.80,3.14)|box(2.45,3.3,2.66,3.14)
# Kopf kommt als eigene Vollplastik aus dem Frontfoto (kopf3d.py -> louis13-kopf.png)
armcut|=box(1.7,2.5,3.36,4.5)
# Oberkörper mit Mantel und linker Hand ebenso (louis13-rumpf.png)
armcut|=box(1.72,2.45,2.62,3.4)
mm=m&~cut&~armcut; msm=nd.gaussian_filter(mm.astype(float),1.5)>.5
sd=nd.distance_transform_edt(msm)-nd.distance_transform_edt(~msm)
# Beine seitlich versetzt: vorn erhoben + hinten vorn = nah (-z), sonst fern (+z)
near=((Y<1.25)&(X>2.72+np.clip(1.15-Y,0,.75)*.17)&(X<3.8)) | ((Y<1.25)&(X>.75)&(X<1.5))
far=((Y<1.25)&~near&((X<.75)|((X>2.2)&(X<2.95))))
fade=np.clip((1.4-Y)/.4,0,1)
c=-OFF*sm(near,.03)*fade+OFF*sm(far,.03)*fade
# Arm weist nach vorn und nach rechts (+z), Kopf des Pferdes nach rechts gewandt (Frontfotos)
arm=box(2.3,3.3,2.7,3.2); c=c+sm(arm,.03)*(.06+.36*np.clip((X-2.35)/.75,0,1))
hd=box(2.85,5,1.4,2.75)&~box(0,2.75,0,5); c=c+sm(hd,.06)*.22*np.clip((X-2.95)/.6,0,1)
# Feinform aus Fototiefe (nur innen tiefpassen)
w=m.astype(float); lp=nd.gaussian_filter(d*w,16)/np.maximum(nd.gaussian_filter(w,16),1e-3)
hp=nd.gaussian_filter(d-lp,1.0)*m
edge=np.clip(sd/12,0,1)
s=np.maximum(ts+DK*hp*edge,0)*(sd>0)
pad=6
x0,x1,y0,y1=g["x0"]-pad,g["x1"]+pad,g["y0"]-pad,g["y1"]+1
cs=STEP/mpp; gw=int((x1-x0)/cs)+1; gh=int((y1-y0)/cs)+1
YY,XX=np.meshgrid(y0+np.arange(gh)*cs,x0+np.arange(gw)*cs,indexing="ij")
smp=lambda a: nd.map_coordinates(a,[YY,XX],order=1,mode="nearest")
S=smp(s); C=smp(c); SD=smp(sd)/cs
enc=lambda z: np.clip(np.round((z+1)/2*65535),0,65535).astype(np.uint32)
B=np.clip(np.round(128+SD*40),0,255).astype(np.uint8)
img=np.zeros((gh,2*gw,3),np.uint8)
for k,z in enumerate([C-S,C+S]):
  e=enc(z); img[:,k*gw:(k+1)*gw,0]=e>>8; img[:,k*gw:(k+1)*gw,1]=e&255; img[:,k*gw:(k+1)*gw,2]=B
Image.fromarray(img).save(P.get("out","louis13.png"),optimize=True)
print(gw,gh,"smax %.2f"%S.max(),"hp std %.3f"%(DK*hp[m]).std())

# Bein-Ebene: Kreisquerschnitt aus Poisson auf der Beinmaske, seitlich versetzt (nah = -z; die rechte Seite ist dieselbe Ebene gespiegelt)
from scipy.sparse import diags, csr_matrix
from scipy.sparse.linalg import spsolve
lm=nd.gaussian_filter(leg.astype(float),1.5)>.5
idx=-np.ones(lm.shape,int); n=lm.sum(); idx[lm]=np.arange(n); yy,xx=np.where(lm); R=[];Cc=[]
for dy,dx in [(1,0),(-1,0),(0,1),(0,-1)]:
  ny,nx=yy+dy,xx+dx; nb=idx[np.clip(ny,0,H-1),np.clip(nx,0,W-1)]; ok=nb>=0; R+=list(idx[yy[ok],xx[ok]]); Cc+=list(nb[ok])
Am=csr_matrix((np.ones(len(R)),(R,Cc)),shape=(n,n))-4*diags(np.ones(n)); hl=np.zeros(lm.shape); hl[lm]=spsolve(Am.tocsc(),-4*np.ones(n))
tl=np.minimum(np.sqrt(np.maximum(hl,0))*mpp,.13)
tl=np.maximum(tl+DK*hp*np.clip(tl/.04,0,1),0)*lm
sdl=nd.distance_transform_edt(lm)-nd.distance_transform_edt(~lm)
cl=-(.3+.24*np.clip((2.25-Y)/.55,0,1))
Sl=smp(tl); Cl=smp(cl); SDl=smp(sdl)/cs
Bl=np.clip(np.round(128+SDl*40),0,255).astype(np.uint8)
img=np.zeros((gh,2*gw,3),np.uint8)
for k,z in enumerate([Cl-Sl,Cl+Sl]):
  e=enc(z); img[:,k*gw:(k+1)*gw,0]=e>>8; img[:,k*gw:(k+1)*gw,1]=e&255; img[:,k*gw:(k+1)*gw,2]=Bl
Image.fromarray(img).save(P.get("bein","louis13-bein.png"),optimize=True)
print("bein smax %.2f"%Sl.max())
