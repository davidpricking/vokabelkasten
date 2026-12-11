import numpy as np, sys, json
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import diags, csr_matrix
from scipy.sparse.linalg import spsolve
m=np.load("a_m0.42.npy"); d=np.load("a_depth.npy")
m=m[:, ::-1]; d=d[:, ::-1]          # spiegeln: Pferd schaut nach rechts (+x)
H,W=m.shape
ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max()
L=float(sys.argv[1]) if len(sys.argv)>1 else 4.2
mpp=L/(x1-x0)               # Meter je Pixel
STEP=float(sys.argv[2]) if len(sys.argv)>2 else .025
# weiche Maske -> SDF in Pixeln
ms=nd.gaussian_filter(m.astype(float),1.5)>.5
sd=nd.distance_transform_edt(ms)-nd.distance_transform_edt(~ms)
# Poisson auf halber Auflösung: Lap h = -4 innen, h=0 außen -> t = sqrt(h) (Kreisquerschnitt)
f=2; mh=ms[::f,::f]; hh,ww=mh.shape
idx=-np.ones(mh.shape,int); n=mh.sum(); idx[mh]=np.arange(n)
rows=[];cols=[];vals=[]
yy,xx=np.where(mh)
for dy,dx in [(1,0),(-1,0),(0,1),(0,-1)]:
  ny,nx=yy+dy,xx+dx; ok=(ny>=0)&(ny<hh)&(nx>=0)&(nx<ww)
  nb=np.full(len(yy),-1); nb[ok]=idx[ny[ok],nx[ok]]
  inn=nb>=0
  rows+=list(idx[yy[inn],xx[inn]]); cols+=list(nb[inn]); vals+=[1.0]*inn.sum()
A=csr_matrix((vals,(rows,cols)),shape=(n,n))-4*diags(np.ones(n))
b=-4*np.ones(n)*(1.0)  # Gitterweite 1 (halbe Pixel)
h=np.zeros(mh.shape); h[mh]=spsolve(A.tocsc(),b)
t=np.sqrt(np.maximum(h,0))*f*mpp   # Meter (Gitterweite f Pixel)
t=nd.zoom(t,(H/hh,W/ww),order=1)[:H,:W]
np.save("t.npy",t); np.save("sd.npy",sd); 
print("mpp",mpp,"tmax",t.max(),"Hm",(y1-y0)*mpp, "box",x0,x1,y0,y1)
json.dump(dict(mpp=mpp,x0=int(x0),x1=int(x1),y0=int(y0),y1=int(y1)),open("geo.json","w"))
