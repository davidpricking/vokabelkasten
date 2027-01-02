# Aus linker und rechter Seite (stand.py) einen geschlossenen Körper bauen. Maß: 1 = 485 Bildpunkte, x nach vorn, y nach oben, z nach links
import numpy as np,cv2,fast_simplification as fs
from skimage.measure import marching_cubes as mc
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt as edt
from scipy.interpolate import RBFInterpolator
from stand import *
import sys;LIEG=len(sys.argv)>1;AB=.655 if LIEG else 0.   # liegend: Kopf, Mähne und Rumpf wie beim stehenden, um AB tiefer, dazu neue Beine
S=485.;e=.0105;X0=760.;Y0=1046.
body=cv2.morphologyEx(nL.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9)))>0
body=body&(gy<np.interp(gx,[0,380,420,560,730,1050,1160,1200,1400],[700,770,790,800,792,790,790,720,720]))
def feld(pts,s=0):
  q=np.array(pts,float);f=RBFInterpolator(q[:,:2],q[:,2],kernel='linear',smoothing=s);g=np.stack([gx[::16,::16].ravel(),gy[::16,::16].ravel()],1);return cv2.GaussianBlur(cv2.resize(f(g).reshape(H//16,-1).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC),(0,0),12)
# halbe Breite des Rumpfs an wichtigen Stellen (aus der Ansicht von vorn und schräg)
B=feld([(1325,150,.135),(1290,200,.15),(1290,120,.12),(1230,110,.16),(1230,190,.205),(1260,240,.15),(1170,90,.17),(1100,70,.2),(1100,120,.27),(1010,110,.23),(1150,220,.31),(1040,220,.33),(960,250,.24),(1200,330,.3),(1080,330,.29),(960,350,.2),(1260,420,.26),(1290,520,.24),(1100,450,.31),(930,420,.2),(1130,560,.325),(1240,650,.2),(1000,520,.29),(850,500,.28),(700,500,.25),(850,650,.32),(700,650,.3),(600,700,.29),(850,770,.26),(560,500,.26),(450,520,.25),(480,620,.31),(400,650,.24),(450,740,.3)])
K=feld([(1325,150,.07),(1290,200,.08),(1290,120,.09),(1230,110,.12),(1260,240,.07),(1100,60,.16),(960,250,.18),(1290,500,.2),(1240,690,.16),(850,440,.26),(600,450,.2),(850,780,.18),(400,600,.18),(1100,400,.3)])
def rund(m,k):dt=cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/S;return np.sqrt(np.clip(1-(1-np.clip(dt/k,0,1))**2,0,1)),dt
def relief(d,n,s):
  m=n.astype(np.float32);b=cv2.GaussianBlur(d*m,(0,0),s)/np.maximum(cv2.GaussianBlur(m,(0,0),s),.02);return np.where(n,d-b,0).astype(np.float32)
def hell(a,n):   # feine Haarsträhnen und Zehen aus der Helligkeit
  g=cv2.GaussianBlur(a.astype(np.float32).mean(2)/255.,(0,0),1.2)**.6;r=relief(g,n,9);return np.clip(r,-.12,.12)
pr,dtb=rund(body,K)
def seite(n,d,a,beine):
  n=n|body;d=d.astype(np.float32);da=cv2.inpaint((np.clip(d,0,1)*255).astype(np.uint8),((~(nL if beine[0]=='L' else nR))&n).astype(np.uint8),5,cv2.INPAINT_TELEA)/255.;da=np.where((nL if beine[0]=='L' else nR),d,da).astype(np.float32)
  r=relief(cv2.GaussianBlur(da,(0,0),2.2),n,60)*1.15;gr=np.exp(-(((gx-620)/170)**2+((gy-620)/200)**2));r=r*(1-gr)+cv2.GaussianBlur(r,(0,0),9)*gr if beine[0]=='R' else r;r=.1*np.tanh(r/.1);h_=hell(a,n)
  haar=cv2.GaussianBlur(((((gx>930)&(gy<430))|((gx>1130)&(gy<720)&(gx+.35*gy>1400))|(gy>985)|((gx>1010)&(gx<1060)&(gy>590)&(gy<700)))).astype(np.float32),(0,0),14);r=r+h_*.24*haar
  za=np.where(body,pr*B+r*np.clip(dtb/.06,0,1)*np.minimum(1,pr*1.3),-1.);zi=np.where(body,-.04*np.minimum(1,pr*1.5),9.)
  f=[(za,zi)]
  for mitte,poly_,t in beine[1:]:   # Beine: runder Querschnitt um ihre eigene Mitte
    q=n&poly(poly_);dt=cv2.distanceTransform(q.astype(np.uint8),cv2.DIST_L2,5);ax=cv2.dilate(dt,np.ones((91,91)))/S;ax=cv2.GaussianBlur(ax,(0,0),14);p=np.sqrt(np.clip(1-(1-np.clip(dt/S/np.maximum(ax,.02),0,1))**2,0,1))
    ob=min(q_[1] for q_ in poly_);p=p*np.clip((gy-ob-40)/130,0,1)**.5;zc=np.interp(gy,*mitte);th=np.interp(gy,*t);f.append((np.where(q,zc+p*th+r*np.clip(dt/S/.05,0,1),-1),np.where(q,zc-p*th*.95,9)))
  return f
fl=seite(nL,d3,a3,['L',(([600,800,1000,1090],[.17,.17,.185,.2]),[(1040,560),(1260,560),(1230,760),(1260,1100),(1050,1100)],([600,760,950,1040],[.15,.125,.1,.135])),(([650,800,950,1090],[.16,.19,.2,.2]),[(370,620),(620,600),(590,800),(470,880),(460,1110),(270,1110),(270,820)],([650,800,950,1080],[.14,.115,.085,.125]))])
fr=seite(nR,dR,aR,['R',(([600,800,1000,1090],[.17,.17,.185,.2]),[(1040,560),(1260,560),(1230,760),(1260,1100),(1050,1100)],([600,760,950,1040],[.15,.125,.1,.135])),(([650,800,950,1090],[.16,.17,.18,.18]),[(500,620),(760,620),(740,800),(830,1000),(830,1110),(660,1110),(540,930),(530,800)],([650,800,950,1080],[.14,.12,.085,.125]))])
xs=np.arange(-1.5,1.84,e);ys=np.arange(-.45,2.1,e);zs=np.arange(-.62,.62,e)
cx,cy=X0+xs*S,Y0-ys*S;GX,GY=np.meshgrid(cx,cy)
ab=lambda a:cv2.remap(cv2.GaussianBlur(a.astype(np.float32),(0,0),1.6),GX.astype(np.float32),GY.astype(np.float32),cv2.INTER_LINEAR)
V=np.full((len(ys),len(xs),len(zs)),-.2,np.float32)
def mx_(a,b,k=.045):h=np.maximum(k-np.abs(a-b),0)/k;return np.maximum(a,b)+h*h*k*.25   # weich verschmelzen
for f,v in((fl,1),(fr,-1)):
  for za,zi in (f[:1] if LIEG else f):
    _,ix=edt(za<-.5,return_indices=True);A_,I_=ab(za[ix[0],ix[1]]),ab(zi[ix[0],ix[1]]);mm=ab((za>-.5).astype(np.float32))
    z=zs*v;q=np.minimum(A_[...,None]-z,z-I_[...,None]);q=np.minimum(q,(mm[...,None]-.5)*.4);V=mx_(V,np.clip(q,-.2,.2)).astype(np.float32)
# Ansicht von vorn: Strähnen auf Brust und Gesicht
F=np.load('/tmp/seg/s4t.npz');fd=cv2.GaussianBlur(relief(F['d1'].astype(np.float32),F['m']>128,26)*1.5+hell(F['a'],F['m']>128)*.2,(0,0),1.8)
YG,XG,ZG=np.meshgrid(ys,xs,zs,indexing='ij')
# Schwanz: Kette aus Kugeln
T=np.array([[405,585,0,.075],[350,568,0,.062],[290,600,0,.056],[232,655,0,.052],[198,740,.0,.048],[200,820,-.02,.046],[240,880,-.03,.043],[300,915,-.03,.042],[360,920,-.03,.05],[410,908,-.03,.058],[448,900,-.03,.03]],float)
import scipy.interpolate as si
u=np.linspace(0,1,len(T));T=si.make_interp_spline(u,T)(np.linspace(0,1,70))
for x,y,z,r in (T if not LIEG else []):
  p=((x-X0)/S,(Y0-y)/S,z);i=[slice(max(0,int((q-r*2-a[0])/e)),int((q+r*2-a[0])/e)+2) for q,a in((p[1],ys),(p[0],xs),(p[2],zs))];i=tuple(i);dd=np.sqrt((XG[i]-p[0])**2+(YG[i]-p[1])**2+(ZG[i]-p[2])**2);V[i]=np.maximum(V[i],np.clip(r-dd,-.2,.2))
V=gaussian_filter(V,.9)
# ---------- Gesicht: Nase, Lefzen, Kinn, Brauen und Augen nach den Fotos von vorn und schräg ----------
def auf(x,y,z,r,k=.03,weg=False):
  global V
  c=((x-X0)/S,(Y0-y)/S,z);R_=max(r)+.12;i=tuple(slice(max(0,int((q-R_-a[0])/e)),int((q+R_-a[0])/e)+2) for q,a in((c[1],ys),(c[0],xs),(c[2],zs)))
  d_=np.sqrt(((XG[i]-c[0])/r[0])**2+((YG[i]-c[1])/r[1])**2+((ZG[i]-c[2])/r[2])**2);f=np.clip((1-d_)*min(r),-.2,.2);V[i]=-mx_(-V[i],f,k) if weg else mx_(V[i],f,k)
for s in(1,-1):
  auf(1290,186,s*.052,(.085,.062,.07),.02);auf(1235,175,s*.1,(.12,.075,.085),.05);auf(1183,128,s*.03,(.125,.085,.165),.05);auf(1224,108,s*.1,(.035,.018,.045),.03)
  auf(1243,124,s*.135,(.045,.024,.05),.02,True);auf(1231,124,s*.118,(.03,.024,.03),.008);auf(1233,114,s*.12,(.035,.009,.037),.01);auf(1233,134,s*.12,(.033,.008,.034),.01)
  auf(1334,158,s*.033,(.022,.016,.017),.008,True)
auf(1262,122,0,(.15,.045,.06),.04);auf(1322,146,0,(.035,.034,.062),.012);auf(1287,238,0,(.06,.042,.075),.025)
auf(1338,180,0,(.05,.045,.008),.01,True);auf(1300,214,0,(.1,.012,.16),.02,True);
# Ohren: Muschel mit Höhle
for s in(1,-1):auf(1100,92,s*.25,(.055,.075,.045),.035);auf(1113,97,s*.29,(.032,.048,.04),.015,True)
if LIEG:
  V=np.roll(V,-int(round(AB/e)),0);V[-int(round(AB/e)):]=-.2;AB=round(AB/e)*e
  def kette(P_,n=46,k=.05):
    q=np.array(P_,float);q=si.make_interp_spline(np.linspace(0,1,len(q)),q,k=min(3,len(q)-1))(np.linspace(0,1,n))
    for x,y,z,r in q:auf(X0+x*S,Y0-y*S,z,(r,r,r),k)
  auf(X0+.22*S,Y0-.47*S,0,(.52,.27,.25),.14);auf(X0+.35*S,Y0-.3*S,0,(.5,.3,.3),.1)
  for s in(1,-1):
    kette([(.5,.56,s*.15,.15),(.64,.47,s*.21,.155),(.84,.34,s*.25,.122),(1.08,.21,s*.275,.098),(1.3,.1,s*.28,.09)],40,.07)
    auf(X0+1.43*S,Y0-.085*S,s*.285,(.18,.105,.135),.03);auf(X0+.52*S,Y0-.4*S,s*.27,(.13,.17,.07),.05)
    auf(X0-.42*S,Y0-.25*S,s*.25,(.38,.29,.18),.13);auf(X0-.1*S,Y0-.29*S,s*.34,(.15,.19,.1),.1)
    kette([(-.05,.2,s*.38,.1),(-.25,.09,s*.41,.085),(-.45,.06,s*.41,.08)],24,.04);kette([(-.5,.05,s*.42,.075),(-.2,.05,s*.44,.075),(.04,.05,s*.44,.08)],24,.03);auf(X0+.12*S,Y0-.055*S,s*.43,(.13,.08,.09),.02)
  kette([(-.72,.38,0,.075),(-.93,.27,.03,.062),(-1.04,.14,.14,.055),(-1.0,.06,.3,.05),(-.82,.03,.42,.048),(-.66,.03,.49,.055),(-.56,.03,.5,.06),(-.48,.03,.5,.03)],70,.02)
# Zehen
for xt,zc in((1.58,.285),(1.58,-.285),(.22,.43),(.22,-.43)) if LIEG else((.985,.187),(.985,-.187),(-.67,.2),(.1,-.18)):
  for o_ in(-.056,0,.056):V-=.03*np.exp(-((ZG-zc-o_)/.011)**2)*np.clip((XG-xt+.17)/.06,0,1)*(XG<xt+.08)*np.clip((.19-YG)/.05,0,1)
V=gaussian_filter(V,.5)
# ---------- Bronzeplatte mit unebenem Boden: fest mit den Tatzen verschmolzen, damit nichts schweben kann ----------
rg=np.random.default_rng(3);ra_=sum(a_*q/np.abs(q).max() for a_,q in((.022,gaussian_filter(rg.normal(0,1,(len(xs),len(zs))),14)),(.009,gaussian_filter(rg.normal(0,1,(len(xs),len(zs))),5))))
MX=.28 if LIEG else 0.
bo=np.interp(xs-MX,[-1.47,-1.3,-.95,-.5,.1,.55,.8,1.05,1.3,1.5],[-.2,-.11,-.06,-.045,-.02,.005,.03,.03,-.06,-.2] if not LIEG else [-.2,-.09,-.0,.01,.01,.01,.01,.01,-.0,-.2])[None,:,None]
bo=bo-.16*np.clip((np.abs(zs)-(.46 if LIEG else .34))/(.08 if LIEG else .2),0,1)[None,None,:]**1.6+ra_[None]
V=mx_(V,np.clip(np.minimum.reduce([(bo-YG)*.85,1.47-np.abs(XG-MX),.54-np.abs(ZG),YG+.41]),-.2,.2),.03)
Ve,Fa,_,_=mc(V,0);P=np.stack([xs[0]+Ve[:,1]*e,ys[0]+Ve[:,0]*e,zs[0]+Ve[:,2]*e],1)
import trimesh
me=trimesh.Trimesh(P,Fa,process=False);te=me.split(only_watertight=False);me=max(te,key=lambda q:len(q.faces));print('Teile',[len(q.faces) for q in te if len(q.faces)>200])
n=me.vertex_normals
if me.volume<0:me.invert();n=me.vertex_normals
v=me.vertices.copy();v[:,1]+=AB;ro=np.interp(v[:,1],[0,.66,1.63,1.8],[F['a'].shape[0]*(1160-618)/580*.0+1290,820,240,150]);mi=np.interp(v[:,1],[0,.6,1.4,1.8],[300,295,285,300]);zk=np.interp(v[:,1],[0,.66,1.63],[640,620,560])
fr_=map_coordinates(fd,[ro,mi-v[:,2]*zk*.9],order=1,mode='constant');g=(np.abs(v[:,2])<(.5 if not LIEG else np.interp(v[:,1],[.75,1.1],[.12,.5])))*np.clip((n[:,0]-.35)/.4,0,1)*np.clip((v[:,1]-.62)/.1,0,1)*np.clip((1.62-v[:,1])/.08,0,1);v[:,0]+=np.clip(fr_*.55,-.028,.03)*g;hk=np.clip((-n[:,0]-.1)/.4,0,1)*np.clip((v[:,1]-1.25)/.12,0,1)*np.clip((v[:,0]-.25)/.05,0,1);st_=.011*(np.sin(v[:,2]*55+3.2*np.sin(v[:,1]*8+1))+.6*np.sin(v[:,2]*97+5*np.sin(v[:,1]*6)+v[:,1]*14));v+=n*(hk*st_)[:,None]
v[:,1]-=AB
me=trimesh.Trimesh(v,me.faces,process=False);trimesh.smoothing.filter_taubin(me,iterations=4)
# Farbe: dunkle Bronze, in Vertiefungen dunkler, auf Graten heller, wenig Grünspan
import scipy.sparse as sp
n=me.vertex_normals;A_=me.edges_sparse.astype(float);A_=sp.diags(1/np.maximum(A_.sum(1).A1 if hasattr(A_.sum(1),'A1') else np.asarray(A_.sum(1)).ravel(),1))@A_;s_=me.vertices.copy()
for _ in range(28):s_=A_@s_
h_=((me.vertices-s_)*n).sum(1);h_=np.clip(h_/np.percentile(np.abs(h_),95),-1,1);FA=np.array([86,80,76.])*(1+.42*h_)[:,None]
gp=np.clip((np.sin(me.vertices[:,0]*7+me.vertices[:,1]*5)+np.sin(me.vertices[:,2]*13+me.vertices[:,1]*9)-1.1),0,1)*np.clip(-h_+.3,0,1);FA=FA*(1-.3*gp[:,None])+np.array([88,116,104.])*.3*gp[:,None]
np.savez('/tmp/seg/'+('liegend' if LIEG else 'stehend')+'.npz',MX=MX,V=me.vertices,F=me.faces,C=np.clip(FA,0,255));print(len(me.faces),me.bounds.round(2))
