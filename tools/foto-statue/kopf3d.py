# Kopf als eigene Vollplastik aus einem Frontfoto (Foto 6): Umriss (isnet), Rundung (Poisson), Gesichtsrelief (Fototiefe), Textur = Foto ohne Zweige
# python3 -I kopf3d.py foto.jpg x0 y0 x1 y1 mpp  -> louis13-kopf.png (photoStatue-Format) + louis13-kopf-tex.jpg
import sys, numpy as np, subprocess
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import diags, csr_matrix
from scipy.sparse.linalg import spsolve
sys.path.insert(0, sys.argv[7] if len(sys.argv) > 7 else '.')
src=sys.argv[1]; box=tuple(int(float(v)) for v in sys.argv[2:6]); mpp=float(sys.argv[6])
im=Image.open(src).convert('RGB').crop(box).transpose(Image.FLIP_LEFT_RIGHT); W,H=im.size;   # gespiegelt: Vorderseite (−z) liest sich von vorn richtig
im.save('k_crop.png')
from seg import seg
pm=seg(im)/255.
# Fototiefe (Depth Anything, ../foto-relief/tiefe.py)
subprocess.run(['python3','-I','/home/user/vokabelkasten/tools/foto-relief/tiefe.py','k_crop.png','k_depth','700','0','0',str(W),str(H)],check=True,cwd='.')
d=np.load('k_depth.npy'); d=nd.zoom(d,(H/d.shape[0],W/d.shape[1]),order=1)[:H,:W]
A=np.asarray(im).astype(float); lum=A.mean(-1)
# Maske: Statue ohne Zweige (dünne Strukturen fallen beim Öffnen weg)
TH=float(sys.argv[12]) if len(sys.argv)>12 else .45
m=(d>TH)|(pm>.5)&(d>TH*.8)
r=max(3,int(.012*W)); yy,xx=np.ogrid[-r:r+1,-r:r+1]; disk=xx*xx+yy*yy<=r*r
m=nd.binary_opening(m,structure=disk); lab,n=nd.label(m); m=lab==(np.argmax(nd.sum(m,lab,range(1,n+1)))+1)
m=nd.binary_fill_holes(nd.binary_closing(m,structure=disk))
import os
if os.environ.get('MASKE'):   # fertige Maske (npy, ungespiegelt, Ausschnitt MASKE_BOX x0,y0 im Foto) statt der eigenen
    mk=np.load(os.environ['MASKE']); bx,by=map(int,os.environ['MASKE_BOX'].split(',')); m=mk[box[1]-by:box[3]-by,box[0]-bx:box[2]-bx][:,::-1].copy()
# unten (Mantel/Schultern) abschneiden: nur Kopf + Haar + Hals
cut=int(float(sys.argv[8])*H) if len(sys.argv)>8 else H
m[cut:]=False
if len(sys.argv)>15:
    ex0,ey0=float(sys.argv[14]),float(sys.argv[15])
    if len(sys.argv)>16 and sys.argv[16]=='ol': m[:int(ey0*H),:int(ex0*W)]=False   # oben links weg (Reiter neben dem Pferd)
    else: m[int(ey0*H):,int(ex0*W):]=False   # z. B. Pferdehals neben dem Rumpf
# Zweige vor der Statue aus der Textur entfernen
Lc=nd.grey_closing(lum,size=(13,13)); Lo=nd.grey_opening(lum,size=(13,13))
dk=((Lc-lum)>48)|((lum-Lo)>55); dk=dk&~nd.binary_opening(dk,iterations=5)
yc,xc=np.mgrid[0:H,0:W]; face=((xc-W*.5)/(W*.2))**2+((yc-H*.45)/(H*.2))**2<1   # Gesicht nicht anfassen (Augen, Bart)
br=nd.binary_dilation(dk,iterations=2)&m&~face
if len(sys.argv)>13 and sys.argv[13]=='ohne': br[:]=False   # Zweige liegen hinter dem Kopf: nichts entfernen
L=A.copy(); w=(m&~br).astype(float); todo=br.copy()
for s in [2,4,8,16,32]:
    for c in range(3):
        num=nd.gaussian_filter(L[...,c]*w,s); den=nd.gaussian_filter(w,s); fill=num/np.maximum(den,1e-6); sel=todo&(den>.2); L[...,c][sel]=fill[sel]
    sel=todo&(nd.gaussian_filter(w,s)>.2); w[sel]=1; todo&=~sel
g=L.mean(-1); tex=np.clip(g/np.percentile(g[m],92)*218,0,255); tex[~m]=218
# Rundung: Poisson-Querschnitt (Kopf ist etwa so tief wie breit)
f=2; mh=m[::f,::f]; hh,ww=mh.shape; idx=-np.ones(mh.shape,int); n=mh.sum(); idx[mh]=np.arange(n); yy_,xx_=np.where(mh); R=[];C=[]
for dy,dx in [(1,0),(-1,0),(0,1),(0,-1)]:
    ny,nx=yy_+dy,xx_+dx; nb=idx[np.clip(ny,0,hh-1),np.clip(nx,0,ww-1)]; ok=(nb>=0)&(ny>=0)&(ny<hh)&(nx>=0)&(nx<ww); R+=list(idx[yy_[ok],xx_[ok]]); C+=list(nb[ok])
Am=csr_matrix((np.ones(len(R)),(R,C)),shape=(n,n))-4*diags(np.ones(n)); h=np.zeros(mh.shape); h[mh]=spsolve(Am.tocsc(),-4*np.ones(n))
t=np.sqrt(np.maximum(h,0))*f*mpp; t=nd.zoom(t,(H/hh,W/ww),order=1)[:H,:W]
T=float(sys.argv[9]) if len(sys.argv)>9 else .95
S=t*T                                           # halbe Dicke
# Gesichtsrelief: Hochpass der Fototiefe, vorn (−z) aufgesetzt
w2=m.astype(float); lp=nd.gaussian_filter(d*w2,W*.06)/np.maximum(nd.gaussian_filter(w2,W*.06),1e-3)
hp=nd.gaussian_filter(d-lp,1.0)*m
DK=float(sys.argv[10]) if len(sys.argv)>10 else .25
edge=np.clip(nd.distance_transform_edt(m)/(W*.03),0,1)
front=-(S+DK*hp*edge*np.clip(S/.05,0,1)); back=S*.92
sd=nd.distance_transform_edt(nd.gaussian_filter(m.astype(float),1.2)>.5)-nd.distance_transform_edt(~(nd.gaussian_filter(m.astype(float),1.2)>.5))
# Gitter 1 cm
STEP=float(sys.argv[11]) if len(sys.argv)>11 else .01
cs=STEP/mpp; gw=int(W/cs); gh=int(H/cs)
YY,XX=np.meshgrid(np.arange(gh)*cs,np.arange(gw)*cs,indexing='ij'); smp=lambda a: nd.map_coordinates(a,[YY,XX],order=1,mode='nearest')
Fz=smp(front); Bz=smp(back); SD=smp(sd)/cs
enc=lambda z: np.clip(np.round((z+1)/2*65535),0,65535).astype(np.uint32); B=np.clip(np.round(128+SD*40),0,255).astype(np.uint8)
img=np.zeros((gh,2*gw,3),np.uint8)
for k,z in enumerate([Fz,Bz]):
    e=enc(z); img[:,k*gw:(k+1)*gw,0]=e>>8; img[:,k*gw:(k+1)*gw,1]=e&255; img[:,k*gw:(k+1)*gw,2]=B
Image.fromarray(img).save('louis13-kopf.png',optimize=True)
x1=(gw-1)*cs; y1=(gh-1)*cs
Image.fromarray(tex.astype(np.uint8)).crop((0,0,int(x1),int(y1))).resize((512,int(512*y1/x1)),Image.LANCZOS).save('louis13-kopf-tex.jpg',quality=88)
Image.fromarray((m*255).astype(np.uint8)).save('k_mask.png')
print('Gitter',gw,gh,'Breite %.2f m Höhe %.2f m'%(gw*STEP,gh*STEP),'S max %.2f'%S.max(),'hp %.3f'%(DK*hp[m]).std())
