# Park Güell: Farben aus freien Fotos (tools/staedte/fotos-park-gueell-quellen.tsv) zu einem Sammelbild: Kachelwand, Bruchkacheln, Bruchstein, Sandstein, Gebälk, Mosaik, Drache von beiden Seiten.
import numpy as np,cv2,os,sys
from PIL import Image
D=sys.argv[1] if len(sys.argv)>1 else '/tmp/cb/tmp-fotos-barcelona/park-guell/';O='/home/user/bdata/west/welt/barcelona/'
L=lambda n:cv2.imread(D+n+'.jpg').astype(np.float32);rg=np.random.default_rng(4)
A=np.zeros((1792,2048,3),np.float32)+120
gr=lambda I,w,h:cv2.resize(I,(w,h),interpolation=cv2.INTER_AREA if I.shape[1]>w else cv2.INTER_CUBIC)
eben=lambda I,s,m=None:np.clip(I-cv2.GaussianBlur(I,(0,0),s)+(I.mean((0,1)) if m is None else np.array(m,float)),0,255)
def vier(I):return np.vstack([np.hstack([I,I[:,::-1]]),np.hstack([I,I[:,::-1]])[::-1]])
def gerade(I,q,w,h):return cv2.warpPerspective(I,cv2.getPerspectiveTransform(np.float32(q),np.float32([(0,0),(w,0),(w,h),(0,h)])),(w,h),flags=cv2.INTER_AREA)
K=L('05-kacheln-mauer-01');f=1/.45
# weiße Bruchkacheln: ein Feld, viermal gespiegelt
w=gr(K[int(95*f):int(385*f),int(165*f):int(455*f)],256,256);A[:512,:512]=eben(vier(w),40,(214,214,210))
# Kachelwand: sechs echte Musterkacheln im Wechsel mit Weiß, 3 Felder breit, 2 Reihen
T=lambda x0,y0,x1,y1,sp=0:(lambda q:np.hstack([q,q[:,::-1]]) if sp else q)(K[int(y0*f):int(y1*f),int(x0*f):int(x1*f)])
M=[T(238,412,582,752),T(1108,408,1447,742),T(668,757,998,1085),T(667,70,815,402,1),T(1540,55,1728,392,1),T(1540,757,1728,1088,1)];WE=[T(136,68,656,402),T(150,762,662,1088),T(1120,62,1524,396)]
for i in (3,4,5):        # Blitzlichtflecken im Foto ausbessern
  hell=cv2.dilate((M[i].min(2)>172).astype(np.uint8),np.ones((9,9),np.uint8));M[i]=cv2.inpaint(M[i].clip(0,255).astype(np.uint8),hell,7,cv2.INPAINT_TELEA).astype(np.float32)
kw=np.zeros((256,1024,3),np.float32)+np.array([178,196,208.])
for r in(0,1):
  for c in range(3):
    x=c*341+(0 if r==0 else 170);m=gr(M[(c+3*r)%6],124,120);we=gr(WE[(c+r)%3],208,120)*.97
    for X,I in((x+3,m),(x+131,we)):
      for k in range(I.shape[1]):kw[r*128+4:r*128+124,(X+k)%1023]=I[:,k]
kw[:,1023]=kw[:,1022];A[512:768,:1024]=kw
# Bruchstein der Häuser und Mauern
H=L('04-eingangshaeuser-von-oben-05');sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../tower');import stein
def quilt(Q,n,b,o):
  stein.GEW=np.array([q.shape[0]*q.shape[1] for q in Q],float);stein.GEW/=stein.GEW.sum();
  z='/tmp/gueell-quilt-%d-%d.npy'%(n,b)        # Zwischenspeicher, löschen nach Änderung der Ausschnitte
  if not os.path.exists(z):np.save(z,stein.quilt(Q,n,b,o))
  return np.load(z)
def flach(a,m,k=1.0):a=a-cv2.GaussianBlur(a,(0,0),45)+a.mean((0,1));g=a.mean(2,keepdims=True);return (a-a.mean((0,1)))*(36/max(1,g.std()))*k+np.array(m,float)
Q=[flach(H[300+y0:300+y1,1700+x0:1700+x1],(112,143,170)) for x0,y0,x1,y1 in [(480,862,632,1008),(636,885,790,985)]]
A[:512,512:1024]=gr(quilt(Q,336,72,24),512,512)
# Sandstein der Säulen
S=L('03-saeulenhalle-01');g=1.728;Q=[eben(S[int(y0*g):int(y1*g),int(x0*g):int(x1*g)],25,(160,184,204)) for x0,y0,x1,y1 in [(602,425,652,715)]]
sa=quilt(Q,320,64,18);A[:512,1024:1536]=gr((sa-sa.mean((0,1)))*.6+sa.mean((0,1)),512,512)
# Gebälk: halbes Feld von Säulenmitte zu Feldmitte, gespiegelt
ge=gerade(S,[(988*g,168*g),(1172*g,178*g),(1172*g,362*g),(988*g,372*g)],256,256);A[512:768,1024:1536]=np.hstack([ge,ge[:,::-1]])
# Bank von außen und innen
ba=gerade(S,[(690*g,118*g),(1290*g,118*g),(1290*g,188*g),(690*g,188*g)],512,128);A[512:640,1536:2048]=ba
B=L('04-eingangshaeuser-von-oben-01');inn=gerade(B,[(2400+740,1400+20),(2400+1100,1400+120),(2400+1220,1400+900),(2400+860,1400+960)],256,128)
A[640:768,1536:1792]=inn;A[640:768,1792:2048]=inn[:,::-1]
# Drache: Streifen vom Rücken zum Bauch, entlang des Körpers gerade gezogen
def streifen(I,sc,ob,un,w,h):
  ob,un=np.array(ob,float)*sc,np.array(un,float)*sc
  def teil(P,n):
    l=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];t=np.linspace(0,l[-1],n);return np.stack([np.interp(t,l,P[:,0]),np.interp(t,l,P[:,1])],1)
  a,b=teil(ob,w),teil(un,w);v=np.linspace(0,1,h)[:,None,None];m=(a[None]*(1-v)+b[None]*v).astype(np.float32);return cv2.remap(I,m[...,0],m[...,1],cv2.INTER_AREA)
dl=streifen(L('01-drache-02'),2.5,[(292,165),(420,168),(560,178),(640,160),(780,138),(880,150),(1000,160),(1130,105),(1250,102),(1340,80),(1430,52),(1530,55)],[(290,395),(400,432),(520,470),(640,590),(780,600),(890,520),(1000,455),(1090,420),(1200,370),(1300,300),(1400,225),(1530,190)],1024,512)
dr=streifen(L('01-drache-03'),f,[(1470,215),(1420,150),(1330,128),(1200,128),(1100,125),(1000,128),(930,120),(860,80),(760,84),(650,74),(560,30),(440,8),(250,6),(120,6)],[(1470,400),(1380,475),(1250,498),(1080,535),(900,640),(760,630),(660,520),(560,490),(450,400),(360,290),(300,230),(150,90)],1024,512)
A[768:1280,:1024]=dl;A[768:1280,1024:]=dr
fu=L('01-drache-07');A[1280:1536,:256]=eben(gr(fu[700:1500,1750:2450],256,256),60,(118,150,112))
# Zierbänder der Zinnen: vier Muster aus den Musterkacheln
for i in range(4):A[1280:1536,256+i*64:320+i*64]=gr(M[i][10:-10,int(M[i].shape[1]*.1):int(M[i].shape[1]*.4)],64,256)
# Pilzkappe rot mit weißen Punkten, Turm blau-weiß, Dachschuppen: gerechnet mit Farben vom Foto
def bruch(n,z,seed,far,fuge,streu):
  r=np.random.default_rng(seed);p=r.uniform(0,n,(z,2));yy,xx=np.mgrid[:n,:n];d=np.stack([np.hypot((yy-q[0]+n/2)%n-n/2,(xx-q[1]+n/2)%n-n/2) for q in p]);o=np.argsort(d,0)[:2];gg=np.take_along_axis(d,o,0);k=np.exp(-((gg[1]-gg[0])/1.2)**2)[...,None];c=np.array(far)*r.uniform(1-streu,1+streu,(z,1));return c[o[0]]*(1-k)+np.array(fuge)*k
ro=bruch(256,300,1,(34,30,120),(70,70,110),.25);yy,xx=np.mgrid[:256,:256]
for j in range(6):
  for i in range(8):
    x,y=(i+(j%2)*.5)*32+8,j*42+21;m=(np.hypot((xx-x+128)%256-128,(yy-y))<8);ro[m]=(214,216,220)
A[1280:1536,512:768]=ro
we,bl=bruch(256,420,2,(206,212,214),(150,160,168),.07),bruch(256,420,3,(150,78,28),(120,110,90),.3);ch=((xx//64+yy//64)%2==0)[...,None];A[1280:1536,768:1024]=np.where(ch,we,bl)
# Treppe: weiße Setzstufe mit heller Trittkante
tr=bruch(256,300,8,(196,206,214),(150,160,172),.06);tr[:60]=tr[:60]*.55+np.array([128,150,168.])*.45;A[1280:1536,1280:1536]=tr
# Pflaster und Kies
pf=bruch(256,500,12,(120,150,176),(104,126,146),.14);A[1280:1536,1536:1792]=pf
# Eisengitter am großen Fenster: dunkles Geflecht
ei=np.zeros((256,256,3))+np.array([26,28,30.]);z=(np.abs(((xx+yy)%24)-12)<2)|(np.abs(((xx-yy)%24)-12)<2);ei[z]=(70,80,84);A[1280:1536,1792:2048]=ei
# Dach: weiße und bunte Schuppen (Füllungen aus dem Foto des Daches), nach unten rund
fu=[H[690:770,2360:2440],H[575:650,2305:2380],H[590:650,2440:2500],H[700:740,2490:2560]]
fu=[eben(vier(gr(q,128,128)),50,m) for q,m in zip(fu,[(176,180,172),(128,150,162),(120,122,130),(150,160,188)])];dn=bruch(512,1300,5,(204,212,216),(168,176,184),.06);yy,xx=np.mgrid[:512,:512]
DA=dn.copy();lag=np.full((512,512),-1e9)
for j in range(-1,10):
  for i in range(5):
    cx,cy=(i+(j%2)*.5)*128+64,j*64;dx=(xx-cx+256)%512-256;dy=yy-cy;q=(np.abs(dx)<66)&(dy>-40)&(dy<100*np.sqrt(np.clip(1-(dx/66)**2,0,1)));q&=(-cy>lag)
    lag[q]=-cy;n=(i*3+(j%4)*5)%8;DA[q]=(fu[n//2][yy[q]%256,xx[q]%256] if n%2==0 and j%2==0 else dn[q])
    r=q&(dy>100*np.sqrt(np.clip(1-(dx/66)**2,0,1))-4);DA[r]=DA[r]*.72
A[:512,1536:2048]=DA
# Bank von außen: weiß mit tropfenförmigen bunten Feldern
b=bruch(512,1100,6,(206,214,216),(158,168,176),.07)[:128];yy,xx=np.mgrid[:128,:512]
for i,(x,r) in enumerate([(110,30),(360,24)]):
  q=((xx-x)/r)**2+((yy-88)/(74*(1-.0)))**2<1;p=gr(M[(i*2+1)%6],128,128);b[q]=p[yy[q]%128,(xx[q]-x)%128]*.95
A[512:640,1536:2048]=b
# Bank von innen: eigenes Muster aus echten Kacheln, in Feldern
b=bruch(512,900,7,(190,204,212),(140,150,160),.1)[:128]
for i in range(8):
  q=(np.abs(xx-(i*64+32))<30-6*np.sin(yy/128*3.1))&(yy>8);p=gr(M[(i*5)%6],128,128);b[q]=p[yy[q]%128,(xx[q]+i*17)%128]
A[640:768,1536:2048]=b
# Medaillon mit den vier Streifen, Fenster mit weißem Rahmen
me=S[1764-172:1764+172,1697-172:1697+172];A[1536:1792,:256]=gr(me,256,256);fe=gr(H[940:1152,2208:2358],256,256);gg=fe.mean(2,keepdims=True);A[1536:1792,256:512]=np.where(fe[...,:1]>fe[...,2:]*.98,gg*np.array([.98,1.0,1.03])*1.15,fe)
Image.fromarray(np.clip(A,0,255).astype(np.uint8)[:,:,::-1]).save(O+'gueell-stoffe.webp',quality=86,method=6);print(os.path.getsize(O+'gueell-stoffe.webp')//1024,'KB');cv2.imwrite('/tmp/m/q.jpg',A.clip(0,255).astype(np.uint8))
