# Ansicht von vorn als Netz mit echten Tiefen: jeder Bildpunkt des Frontfotos (Foto 32) liegt auf seinem Sichtstrahl dort, wo der Strahl das
# Seitenmodell trifft (louis13.png + Beine), plus feines Relief aus der Fototiefe; Rückseite etwas dahinter, Ränder geschlossen.
# Ausgabe louis13-vorn.png (shapeMesh: Punkte, Dreiecke, UV) + louis13-vorn-tex.jpg. Gezeigt nur bei Blick von vorn (stadt.js viewSwap).
# python3 -I vorn3d.py <reliefs> <fit.json> <foto.jpg> <maske.npy> <maske_x0,y0> <x0,y0,x1,y1> <tiefe.npy> [gitter_px] [ausschluss ex,ey]
import sys, json, numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
R,FIT,FOTO,MK,MB,BX,DEP=sys.argv[1:8]; G=int(sys.argv[8]) if len(sys.argv)>8 else 12   # Ausgabe-Name über Umgebung NAME (Standard louis13-vorn)
mbx,mby=map(int,MB.split(',')); x0,y0,x1,y1=map(int,BX.split(','))
C0=np.array([2.1,1.9,0.]); OFF=np.array([-2.12,.23,0])
Fq=json.load(open(FIT)); q=np.array(Fq['q'],float); im=Image.open(FOTO).convert('RGB'); q[4:]*=im.size[0]/Fq['w']
az,el,roll,ld,s,u0,v0=q; dist=np.exp(ld); f=s*dist; d=np.array([np.cos(el)*np.sin(az),np.sin(el),-np.cos(el)*np.cos(az)]); E=C0+dist*d; fw=-d
r=np.cross(fw,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,fw); cr,sr=np.cos(roll),np.sin(roll); r,u=cr*r+sr*u,-sr*r+cr*u
def ray(U,V): D=fw[None]+((U-u0)/f)[:,None]*r[None]-((V-v0)/f)[:,None]*u[None]; return D/np.linalg.norm(D,axis=1,keepdims=True)
# Seitenmodell als Belegung (Raster 1,5 cm)
S=.015; xs=np.arange(-.1,4.4,S); ys=np.arange(-.1,4.0,S); zs=np.arange(-1.,1.,S)
occ=np.zeros((len(xs),len(ys),len(zs)),bool)
def add(png,zsg=1):
    a=np.asarray(Image.open(R+'/'+png)).astype(np.int64); H,IW,_=a.shape; W=IW//2; ST=.025
    zf=(a[:,:W,0]*256+a[:,:W,1])/65535*2-1; zb=(a[:,W:,0]*256+a[:,W:,1])/65535*2-1; ins=a[:,:W,2]>=128
    X,Y=np.meshgrid(xs,ys,indexing='ij'); fi=X/ST; fj=(H-1)-Y/ST
    Fz=nd.map_coordinates(zf,[fj,fi],order=1,mode='nearest')*zsg; Bz=nd.map_coordinates(zb,[fj,fi],order=1,mode='nearest')*zsg
    I=nd.map_coordinates(ins.astype(float),[fj,fi],order=1,mode='constant')>.5; lo=np.minimum(Fz,Bz); hi=np.maximum(Fz,Bz)
    global occ; occ|=I[:,:,None]&(zs[None,None,:]>=lo[:,:,None])&(zs[None,None,:]<=hi[:,:,None])
add('louis13.png'); add('louis13-bein.png',1); add('louis13-bein.png',-1)
occ=nd.binary_dilation(occ,iterations=1)
# Gitter über dem Ausschnitt
mk=np.load(MK)[y0-mby:y1-mby, x0-mbx:x1-mbx]
from scipy.spatial.transform import Rotation
def stueck(png,step,quat,pos):    # Punkte eines photoStatue-Stücks in Modellkoordinaten
    a=np.asarray(Image.open(R+'/'+png)).astype(np.int64); H,IW,_=a.shape; W=IW//2; jj,ii=np.where(a[:,:W,2]>=128); P=[]
    for k in (0,1): z=(a[jj,ii+k*W,0]*256+a[jj,ii+k*W,1])/65535*2-1; P.append(np.c_[ii*step,(H-1-jj)*step,z])
    return Rotation.from_quat(quat).apply(np.concatenate(P))+np.array(pos)-OFF
ST_=[   # Kopf und Oberkörper (kopf3d.py, Lage wie in stadt.js)
    ("louis13-kopf.png",.01,[-0.1788,-0.5043,-0.0959,0.8394],[-0.45,3.578,-0.046]),("louis13-rumpf.png",.015,[-0.1788,-0.5043,-0.0959,0.8394],[-0.851,2.919,-0.289])]
ex=np.zeros(mk.shape,bool)
for png,step,qq_,pp in ST_:
    P=stueck(png,step,qq_,pp)
    ii_=np.round((P-[xs[0],ys[0],zs[0]])/S).astype(int); okk=np.all((ii_>=0)&(ii_<occ.shape),axis=1); occ[tuple(ii_[okk].T)]=True   # Reiter gehört auch zum Treffer-Modell
    Q=P-E; zc=Q@fw; U=u0+f*(Q@r)/zc-x0; Vv=v0-f*(Q@u)/zc-y0; ok=(U>=0)&(U<mk.shape[1])&(Vv>=0)&(Vv<mk.shape[0]); ex[Vv[ok].astype(int),U[ok].astype(int)]=True
ex=nd.binary_erosion(nd.binary_fill_holes(nd.binary_closing(ex,iterations=6)),iterations=4)
import os
if not os.environ.get('NOEX'): mk&=~ex       # NOEX=1: Reiter aus diesem Foto (Kopf/Oberkörper-Stücke werden dann ausgeblendet)
if os.environ.get('CUT'): mk[int(float(os.environ['CUT'])*mk.shape[0]):]=False   # Sockel unten weg
if len(sys.argv)>9: exx,eyy=map(float,sys.argv[9].split(',')); mk[:int(eyy*mk.shape[0]), int(exx*mk.shape[1]):]&=False   # oben rechts nichts (Arm kommt eigens)
gu=np.arange(0,x1-x0,G); gv=np.arange(0,y1-y0,G); GU,GV=np.meshgrid(gu,gv); h,w=GU.shape
sdm=nd.distance_transform_edt(mk)-nd.distance_transform_edt(~mk); sdg=nd.map_coordinates(sdm,[GV,GU],order=1)
core=sdg>0; inside=core|nd.binary_dilation(core)&(sdg>-G)
gy_,gx_=np.gradient(nd.gaussian_filter(sdm,2)); gxs=nd.map_coordinates(gx_,[GV,GU],order=1); gys=nd.map_coordinates(gy_,[GV,GU],order=1); gl=np.hypot(gxs,gys)+1e-6
mv=np.where(sdg<0,-sdg,0); GUf=GU+gxs/gl*mv; GVf=GV+gys/gl*mv
D=ray((GUf+x0).ravel(),(GVf+y0).ravel())
# Strahl gegen Belegung: erster Treffer (die Statue steht C0 ± 2,5 m)
ts=np.arange(dist-3.2,dist+1.0,.01); hit=np.full(len(D),np.nan)
for t in ts:
    P=E[None]+D*t-OFF[None]*0; i=np.round((P[:,0]-xs[0])/S).astype(int); j=np.round((P[:,1]-ys[0])/S).astype(int); k=np.round((P[:,2]-zs[0])/S).astype(int)
    ok=(i>=0)&(i<len(xs))&(j>=0)&(j<len(ys))&(k>=0)&(k<len(zs))&np.isnan(hit); o2=np.zeros(len(D),bool); o2[ok]=occ[i[ok],j[ok],k[ok]]; hit[o2]=t
T=hit.reshape(h,w); miss=inside&np.isnan(T); print('Treffer',(inside&~np.isnan(T)).sum(),'ohne',miss.sum())
# Lücken füllen (nächster Treffer) und glätten, nur innerhalb der Maske
have=~np.isnan(T)&inside; _,(iy,ix)=nd.distance_transform_edt(~have,return_indices=True); T2=T[iy,ix]
wgt=inside.astype(float); sm=lambda a,s: nd.gaussian_filter(a*wgt,s)/np.maximum(nd.gaussian_filter(wgt,s),1e-6)
T2=nd.median_filter(T2,3); T2=sm(T2,.8)
# feines Relief aus der Fototiefe (näher = heller), bis 3 cm
mfull=np.load(MK).shape; dp=np.load(DEP); dp=nd.zoom(dp,(mfull[0]/dp.shape[0],mfull[1]/dp.shape[1]),order=1)[y0-mby:y1-mby, x0-mbx:x1-mbx]; dg=nd.map_coordinates(dp,[GV,GU],order=1)
hp=dg-sm(dg,4); T2=T2-np.clip(hp*.25,-.03,.03)
# Dicke nach hinten: Poisson-artig aus dem Randabstand, 4–18 cm
ed=nd.distance_transform_edt(inside)*G*dist/f; thick=np.clip(np.sqrt(ed)*.35,.04,.18)
Pf=E[None]+D*T2.reshape(-1,1); Pb=Pf+fw[None]*thick.reshape(-1,1)
# Dreiecke
vid=-np.ones((h,w),int); vid[inside]=np.arange(inside.sum()); n=inside.sum()
F=[]
for (a,b,c,dd) in [((0,0),(0,1),(1,1),(1,0))]:
    A=vid[:-1,:-1]; B=vid[:-1,1:]; Cc=vid[1:,1:]; Dd=vid[1:,:-1]
    for t1 in [(A,B,Cc),(A,Cc,Dd)]:
        ok=(t1[0]>=0)&(t1[1]>=0)&(t1[2]>=0); tri_=np.c_[t1[0][ok],t1[1][ok],t1[2][ok]]
        tv=T2[inside][tri_]; tri_=tri_[(tv.max(1)-tv.min(1))<.6]; F.append(tri_)
F=np.concatenate(F)
Vf=(Pf.reshape(h,w,3))[inside]; Vb=(Pb.reshape(h,w,3))[inside]
# Ausrichtung: Vorderseite zur Kamera
nrm=np.cross(Vf[F[:,1]]-Vf[F[:,0]],Vf[F[:,2]]-Vf[F[:,0]]); 
if (nrm@fw).mean()>0: F=F[:,::-1]
mesh=trimesh.Trimesh(np.r_[Vf,Vb],np.r_[F,F[:,::-1]+n],process=False)
# Randwände
ed_=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1); un,cnt=np.unique(ed_,axis=0,return_counts=True); bnd=un[cnt==1]
# Richtung der Randkanten aus den Dreiecken übernehmen
dire={}
for t in F:
    for a,b in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])): dire[(min(a,b),max(a,b))]=(a,b)
W_=[]
for a,b in bnd: a,b=dire[(a,b)]; W_+= [[b,a,a+n],[b,a+n,b+n]]
Fall=np.r_[F,F[:,::-1]+n,np.array(W_)]
UVf=np.c_[GUf[inside]/(x1-x0-1),1-GVf[inside]/(y1-y0-1)]; UV=np.r_[UVf,UVf]
V=np.r_[Vf,Vb]   # Modellkoordinaten des Seitenmodells (gleiche Lage wie louis13.png)
lo2=V.min(0); scl=(V.max(0)-lo2).max()/65535; qq=np.round((V-lo2)/scl).astype('<u2'); Ix=Fall.astype('<u2' if len(qq)<65536 else '<u4')
uvq=np.round(np.clip(UV,0,1)*65535).astype('<u2')
hdr=np.array([len(qq),len(Ix),(4 if Ix.dtype.itemsize==4 else 2)|32],'<u4').tobytes()+np.r_[lo2,scl].astype('<f4').tobytes()
b=np.frombuffer(hdr+qq.tobytes()+Ix.tobytes()+uvq.tobytes(),np.uint8); Wp=1024; out=np.zeros(Wp*((len(b)+Wp-1)//Wp),np.uint8); out[:len(b)]=b
import os; NAME=os.environ.get('NAME','louis13-vorn')
Image.fromarray(out.reshape(-1,Wp),'L').save(NAME+'.png',optimize=True)
g=np.asarray(im.crop((x0,y0,x1,y1)).convert('L')).astype(float); g=np.clip(g/np.percentile(g[mk],92)*218,0,255)
Image.fromarray(g.astype(np.uint8)).resize(((x1-x0)//2,(y1-y0)//2),Image.LANCZOS).save(NAME+'-tex.jpg',quality=88)
print('Punkte',len(V),'Dreiecke',len(Fall))
