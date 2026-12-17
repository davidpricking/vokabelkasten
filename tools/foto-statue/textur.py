import numpy as np, json
from PIL import Image
from scipy import ndimage as nd
g=json.load(open("geo.json"))
A=np.asarray(Image.open("a_kopf.png").convert("RGB")).astype(float)   # gespiegelt, Kopf aus Foto 43 eingesetzt (kopf.py)
Hh,Wh=A.shape[:2]; f=Wh/1134
up=lambda a: nd.zoom(a.astype(float),(Hh/a.shape[0],Wh/a.shape[1]),order=1)
m=np.load("a_m0.42.npy")[:, ::-1]; mh=up(m)>.5
lum=A.mean(-1)

Lc=nd.grey_closing(lum,size=(17,17)); Lo=nd.grey_opening(lum,size=(17,17))
dk=((Lc-lum)>24)|((lum-Lo)>50); dk=dk&~nd.binary_opening(dk,iterations=6)
yy_,xx_=np.mgrid[0:Hh,0:Wh]; ell=((xx_-1040)/135)**2+((yy_-160)/140)**2<1
br=nd.binary_dilation(dk,iterations=3)&mh&~ell
L=lum.copy(); w=(mh&~br).astype(float); todo=br.copy()
for s in [2,4,8,16,32,64]:
  num=nd.gaussian_filter(L*w,s); den=nd.gaussian_filter(w,s); fill=num/np.maximum(den,1e-6)
  sel=todo&(den>.2); L[sel]=fill[sel]; w[sel]=1; todo&=~sel
dens=nd.gaussian_filter(br.astype(float),25)
mpp=g["mpp"]/f; yy=(g["y1"]*f-np.arange(Hh))[:,None]*mpp; head=np.clip((yy-3.25)/.12,0,1)*np.ones((1,Wh))

wm=mh.astype(float); big=nd.gaussian_filter(L*wm,40)/np.maximum(nd.gaussian_filter(wm,40),1e-3)
L=L*(1-np.clip((dens-2)/.25,0,1))+big*np.clip((dens-2)/.25,0,1)
big2=nd.gaussian_filter(L*wm,60)/np.maximum(nd.gaussian_filter(wm,60),1e-3)
sh=.48+.52*np.clip(.62*L/np.maximum(big2,1)+.38*L/np.percentile(L[mh],90),0.3,1.2)
import sys
STEP=float(sys.argv[1]) if len(sys.argv)>1 else .025
pad=6; X0,X1,Y0,Y1=g["x0"]-pad,g["x1"]+pad,g["y0"]-pad,g["y1"]+1; cs=STEP/g["mpp"]
gw=int((X1-X0)/cs)+1; gh=int((Y1-Y0)/cs)+1
x0,y0=X0*f,Y0*f; x1,y1=(X0+(gw-1)*cs)*f,(Y0+(gh-1)*cs)*f
img=np.clip(sh*218,0,255); img[~mh]=218
full=Image.fromarray(img.astype(np.uint8))
full.crop((int(x0),int(y0),int(x1),int(y1))).resize((1024,1024),Image.LANCZOS).save("louis13-tex.jpg",quality=82)
full.resize((Wh//2,Hh//2)).save("tex_prev.jpg")
