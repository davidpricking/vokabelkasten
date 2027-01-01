# Langseiten der Opéra Garnier aus einem einzigen Foto (Chabe01, „Façade ouest Palais Garnier Paris 1“, CC BY-SA 4.0): Kamera aus bekannten Punkten bestimmen (Maße IGN LiDAR HD),
# jede Wand in ihrer echten Ebene (die runde Ecke als Zylinder) entzerren, Säulen, Laternen und Menschen durch gleiche Achsen ersetzen, alles in ein Sammelbild legen.
# python3 seite.py <Foto, 3840 breit> <Zielordner>   -> op-seite.webp, op-seite.png (für sockel.py) und die Felder als JSON
import sys,os,json,numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.optimize import least_squares
foto,ziel=sys.argv[1:3];im=np.asarray(Image.open(foto).convert('RGB'))/255.
# v längs des Baus (nach Süden), h über dem Pflaster der Westseite, d Abstand von der Mittelachse
P=[((25.3,18.6,34.7),(3096,1292)),((38.2,18.6,34.7),(3666,1303)),((31.75,18.6,34.7),(3385,1297)),((25.3,9.47,34.7),(3131,1703)),((38.2,9.47,34.7),(3722,1705)),((31.75,9.47,34.7),(3428,1703)),((31.75,23.4,35.3),(3372,1091)),
((-1,9.3,50),(1920,1580)),((-1,24.5,50.3),(1920,740)),((15.9,9.2,46.9),(2880,1627)),((-17.7,9.2,46.9),(920,1627)),((15.9,24.6,47.2),(2840,847)),((-17.7,24.6,47.2),(977,820))]
X=np.array([p[0] for p in P],float);Y=np.array([p[1] for p in P],float)
def proj(c,X):
    q=X-[c[1],c[2],c[3]];x,y,z=q[:,0],q[:,1],-q[:,2]
    a,b=np.cos(c[4]),np.sin(c[4]);x,z=a*x-b*z,b*x+a*z;a,b=np.cos(c[5]),np.sin(c[5]);y,z=a*y-b*z,b*y+a*z;a,b=np.cos(c[6]),np.sin(c[6]);x,y=a*x-b*y,b*x+a*y;return np.c_[1920+c[0]*x/z,1280-c[0]*y/z]
def rest(c): Z=X.copy();Z[:7,0]+=c[7];Z[7:,2]+=c[8];return (proj(c,Z)-Y).ravel()
r=least_squares(rest,[3000,0,1.7,105,0,.2,.05,0,0],x_scale=[1000,10,1,30,.1,.1,.05,1,1],loss='soft_l1',f_scale=10);c=r.x;print('Kamera',c.round(2),'Fehler',np.median(abs(r.fun)).round(1))
def hol(v,h,d): s=np.broadcast(v,h,d).shape;Q=np.stack([np.broadcast_to(a,s).ravel() for a in(v,h,d)],1).astype(float);p=proj(c,Q);return np.stack([ni.map_coordinates(im[...,i],[p[:,1],p[:,0]],order=1,mode='nearest') for i in range(3)],-1).reshape(*s,3)
PM=48
class Feld:
    def __init__(f,x0,x1,y0,y1): f.r=(x0,x1,y0,y1);f.W,f.H=round((x1-x0)*PM),round((y1-y0)*PM);f.X,f.Y=np.meshgrid(x0+(np.arange(f.W)+.5)/PM,y1-(np.arange(f.H)+.5)/PM)
    def aus(f,x,y): return np.stack([ni.map_coordinates(f.o[...,i],[(f.r[3]-y)*PM-.5,(x-f.r[0])*PM-.5],order=1,mode='nearest') for i in range(3)],-1)
    def flick(f,x0,x1,y0,y1,g,n=.05): m=((f.X>=x0)&(f.X<=x1)&(f.Y>=y0)&(f.Y<=y1)).astype(float);w=ni.gaussian_filter(m,n*PM)[...,None];a,b=g(f.X,f.Y);f.o=f.o*(1-w)+f.aus(a,b)*w
zick=lambda t,l:abs((t%(2*l))-l)                                      # hin und her, damit keine Kante entsteht
# 1 Achsen der Langseite: zwei Fensterachsen (Segment- und Dreiecksgiebel), Mitte bei 25,7 und 32,15 m; darüber die Attika des Hauptbaus
A=Feld(0,13.5,0,30.3);v0=27.85-6.47*.0;v=A.X+27.85
A.o=hol(v,A.Y,np.where(A.Y>24.15,29.5,np.where(A.Y>22.9,35.3,34.7)))
# die Attika liegt weiter hinten, das Dach davor verdeckt ihren Fuß: glatte Wand nach unten verlängern
A.flick(-1,14,24.15,26.35,lambda x,y:(x,26.75+zick(y,.2)))
A.flick(-1,14,0,8.25,lambda x,y:(11.05-np.minimum(abs(x-4.35),np.minimum(abs(x-11.05),abs(x+1.89))),y),.02)      # Erdgeschoss: überall die linke Hälfte des zweiten Bogens, gespiegelt
A.flick(-1,14,-1,4.12,lambda x,y:(x,4.2+zick(y,.45)))
# 2 runder Eckbau mit halbem Flügel, abgewickelt; s = 0 Mitte der Rundung
R,V0,D0,WP=8.5,-1.,41.3,46.6;ph=np.arccos((WP-D0)/R);VS=R*np.sin(ph);bog=R*ph;L=10.35
B=Feld(0,bog+L,0,25.3);z=B.X<bog;vor=np.interp(B.Y,[0,20.9,21.2,22.9,23.6,24.1,25.3],[0,0,.5,.5,1.2,1.4,1.4]);pm_=np.arccos((WP+vor*.9-D0)/(R+vor));f=np.where(z,B.X/bog*pm_,0);B.o=hol(V0+np.where(z,(R+vor)*np.sin(f),(R+vor)*np.sin(pm_)+(B.X-bog)*(V0+VS+L-V0-(R+vor)*np.sin(pm_))/L),B.Y+np.interp(B.Y,[22.9,23.6],[0,.0]),np.where(z,D0+(R+vor)*np.cos(f),WP+vor*.9))
B.flick(5.35,8.0,3.25,6.3,lambda x,y:(x+5.02,y));B.flick(-1,1.3,3.25,8.15,lambda x,y:(11.66+x,y));B.flick(1.3,2.25,5.2,8.3,lambda x,y:(x+3.15,y));B.flick(1.3,2.25,3.2,5.3,lambda x,y:(x+3.15,5.3+zick(y,.5)))
B.flick(3.0,4.3,5.3,8.4,lambda x,y:(x,4.3+zick(y,.45)));B.flick(2.25,3.1,3.2,8.3,lambda x,y:(3.15+zick(x,.4),y))
B.flick(15.5,18.2,10.5,19.7,lambda x,y:(14.95+x%.35+.0,y));B.flick(15.35,18.2,19.6,21.9,lambda x,y:(14.65+zick(x-15.35,.65),y));B.flick(14.2,18.2,21.75,23.0,lambda x,y:(x,20.95+.25*(y-21.75)));B.flick(15.3,18.2,9.0,10.55,lambda x,y:(14.7+zick(x,.5),y));B.flick(14.05,18.2,3.3,9.0,lambda x,y:(14.75+zick(x,.5),7.5+zick(y,.65)));B.flick(13.0,14.1,3.2,6.2,lambda x,y:(13.3+zick(x,.3),6.6+zick(y,.5)))
B.flick(-1,19,-1,3.12,lambda x,y:(2.75+zick(x,1.2),2.12+(y%.74)*1.0))
# 3 Bühnenhaus: eine Achse mit Leier und Medaillon; 4 Eckpfeiler mit Adler
C=Feld(0,6.45,30.05,47.5);C.o=hol(C.X-34.65,C.Y,29.4)
D=Feld(0,4.2,31.4,47.5);D.o=hol(D.X-18.25,D.Y,29.9)
# 5 Dachfenster der runden Ecke: ein Achtel der Trommel
E=Feld(-3.05,3.05,24.75,31.8);f=E.X/7.7;zy=E.Y<27.55;E.o=hol(-.87+np.where(zy,7.7*np.sin(f),E.X),E.Y,np.where(zy,D0+7.7*np.cos(f),49.0))
# Licht angleichen, Stein auf den Ton der Schauseite bringen (dort hell und etwas grauer), dann ins Sammelbild
W,H=2048,1536;S=np.zeros((H,W,3));S[:]=[.72,.66,.57];orte={};x=0;y=0
for n,F,pos in(('achse',A,(0,0)),('rund',B,(650,0)),('buehne',C,(1520,0)),('pfeiler',D,(1520+322,0)),('gaube',E,(1520,860))):
    o=F.o;l=o@[.3,.59,.11];g=ni.gaussian_filter(l,1.5*PM);zi=np.median(g);o=o*((zi/np.maximum(g,.15))**.35)[...,None];l=o@[.3,.59,.11]
    st=(l>.4)&(o[...,0]>o[...,2]*1.05);m=np.median(o[st],0);k=np.array([.80,.745,.655])/m;k=1+(k-1)*(.9 if n!='gaube' else .6);gruen=np.clip((o[...,1]-o[...,0])*14+.2,0,1)[...,None];o=o*(k*(1-gruen)+gruen*k.mean());M=o.max(2);o=o*(np.where(M>.84,.84+.13*np.tanh((M-.84)/.13),M)/np.maximum(M,1e-3))[...,None]
    X0,Y0=pos;S[Y0:Y0+F.H,X0:X0+F.W]=o;orte[n]=dict(r=[round(float(q),3) for q in F.r],px=[X0,Y0,F.W,F.H])
B_=Image.fromarray((np.clip(S,0,1)*255).astype('u1'));B_.save(ziel+'/op-seite.webp',quality=82,method=6);B_.save(ziel+'/op-seite.png')
print(json.dumps(orte),[os.path.getsize(ziel+'/'+f)//1024 for f in('op-seite.webp',)])
