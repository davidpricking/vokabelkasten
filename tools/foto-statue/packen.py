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
# Reiterbein steht seitlich ab
leg=box(2.05,3.0,1.25,2.3)&(X-2.05>(2.3-Y)*.25)
ts=ts+.11*sm(leg,.05)*(ts>0)
# Beine seitlich versetzt: vorn erhoben + hinten vorn = nah (-z), sonst fern (+z)
near=((Y<1.25)&(X>2.72+np.clip(1.15-Y,0,.75)*.17)&(X<3.8)) | ((Y<1.25)&(X>.75)&(X<1.5))
far=((Y<1.25)&~near&((X<.75)|((X>2.2)&(X<2.95))))
fade=np.clip((1.4-Y)/.4,0,1)
c=-OFF*sm(near,.03)*fade+OFF*sm(far,.03)*fade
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
