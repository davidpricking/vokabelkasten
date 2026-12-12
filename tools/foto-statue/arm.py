# Rechter Arm mit Zeigehand und linke Hand als echte 3D-Form (glatte Vereinigung von Kapseln), Lage aus Seitenfoto + Triangulation
import numpy as np, json, trimesh
from skimage import measure
V=lambda *a: np.array(a,float)
def nrm(v): return v/np.linalg.norm(v)
caps=[]   # (a, b, ra, rb, flatten-axis or None, flat factor)
def cap(a,b,ra,rb=None): caps.append((V(*a) if not isinstance(a,np.ndarray) else a, V(*b) if not isinstance(b,np.ndarray) else b, ra, ra if rb is None else rb))
S=V(2.22,3.03,.17); E=V(2.48,2.92,.27); W=V(2.93,2.90,.50)
cap(S,E,.085,.072)                      # Oberarm (im Ärmel)
cap(S+(E-S)*.15,S+(E-S)*.55,.098,.094)  # kurzer Tunika-Ärmel
cap(E,W,.066,.046)                      # Unterarm
cap(E+(W-E)*.05,E+(W-E)*.7,.074,.05)   # Unterarmmuskel
f=nrm(W-E); up=V(0,1,0); n=nrm(-(up-f*(up@f)))   # Handrücken oben, Handfläche unten
s=np.cross(f,n)                          # Seite
if s[2]<0: s=-s                          # s zeigt nach außen (+z) ; Daumen innen/oben
# Handfläche: abgeflacht, mehrere Kapseln quer
for t in (-.045,0,.045):
    cap(W+f*.02+s*t*.8, W+f*.12+s*t+n*.008, .038)
K=W+f*.14                              # Knöchellinie
# Zeigefinger gestreckt, leicht nach oben
fi=nrm(f+up*.7)
k1=K-s*.04; p1=k1+fi*.08; p2=p1+fi*.052; p3=p2+fi*.04
cap(k1,p1,.024,.022); cap(p1,p2,.022,.019); cap(p2,p3,.019,.015)
# drei Finger eingerollt (Faust unter der Handfläche)
for j,o in enumerate((.0,.04,.076)):
    k=K+s*o; a=k+f*.045+n*.014; b=a+n*.038-f*.022; c=b-f*.042+n*.004
    r=.023-.0025*j
    cap(k,a,r); cap(a,b,r*.95); cap(b,c,r*.85)
# Daumen nach oben
th0=W+f*.04-s*.05; th1=th0+nrm(f*.6+up*.8-s*.2)*.075; th2=th1+nrm(f*.4+up*1-s*.1)*.055
cap(th0,th1,.03,.025); cap(th1,th2,.025,.019)
# linke Hand vor dem Bauch (hält den Mantel), Unterarm ragt aus dem Mantel
LE=V(2.24,2.74,-.33); LW=V(2.40,2.75,-.14)
cap(LE,LW,.06,.048)
lf=nrm(LW-LE)
for o in (-.03,0,.03): cap(LW+lf*.01+V(0,o,0), LW+lf*.08+V(0,o*.8,0)+V(0,0,.02), .03)
cap(LW+lf*.02+V(0,.045,0), LW+lf*.075+V(0,.06,.03), .02)   # Daumen
pts=np.array([p for c in caps for p in (c[0],c[1])]); lo=pts.min(0)-.12; hi=pts.max(0)+.12
h=.0075; g=[np.arange(lo[i],hi[i],h) for i in range(3)]
X,Y,Z=np.meshgrid(*g,indexing='ij'); P=np.stack([X,Y,Z],-1)
def sdcap(P,a,b,ra,rb):
    ba=b-a; t=np.clip(((P-a)@ba)/(ba@ba),0,1); d=np.linalg.norm(P-a-t[...,None]*ba,axis=-1); return d-(ra+(rb-ra)*t)
k=.012; D=None
for a,b,ra,rb in caps:
    d=sdcap(P,a,b,ra,rb)
    if D is None: D=d
    else: hh=np.clip(.5+.5*(d-D)/k,0,1); D=d*(1-hh)+D*hh-k*hh*(1-hh)
v,fa,_,_=measure.marching_cubes(D,0); v=v*h+lo
m=trimesh.Trimesh(v,fa[:,::-1]); 
if m.volume<0: m.invert()
trimesh.smoothing.filter_taubin(m,iterations=6)
m2=m
print(len(m.faces),'->',len(m2.faces), m2.is_watertight)
lo2=m2.vertices.min(0); sc=(m2.vertices.max(0)-lo2).max()/65535
q=np.round((m2.vertices-lo2)/sc).astype('<u2'); I=m2.faces.astype('<u2' if len(q)<65536 else '<u4')
hdr=np.array([len(q),len(I),4 if I.dtype.itemsize==4 else 2],'<u4').tobytes()+np.r_[lo2,sc].astype('<f4').tobytes()
b=np.frombuffer(hdr+q.tobytes()+I.tobytes(),np.uint8); Wp=1024; a=np.zeros(Wp*((len(b)+Wp-1)//Wp),np.uint8); a[:len(b)]=b
from PIL import Image; Image.fromarray(a.reshape(-1,Wp),'L').save('louis13-arm.png',optimize=True)   # Bytes verlustfrei im Grauwert-PNG
