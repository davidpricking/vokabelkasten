import numpy as np,cv2
A=cv2.imread('/tmp/ba/A100.png').astype(np.float32);B=cv2.imread('/tmp/ba/B100.png').astype(np.float32);M=100;H,W=A.shape[:2]
X=lambda x:(np.asarray(x)+7.3)*M
Y=lambda y:(32-np.asarray(y))*M
gx,gy=np.meshgrid(np.arange(W)/M-7.3,32-np.arange(H)/M)
def warp(I,mx,my):return cv2.remap(I,X(mx).astype(np.float32),Y(my).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
def maske(x0,x1,y0,y1,f=.1):
  m=np.minimum.reduce([(gx-x0)/f,(x1-gx)/f,(gy-y0)/f,(y1-gy)/f]);return np.clip(m+.5,0,1)[...,None]
def poly(P,f=12):
  m=np.zeros((H,W),np.float32);cv2.fillPoly(m,[np.int32([(X(x),Y(y)) for x,y in P])],1);return cv2.GaussianBlur(m,(0,0),f/2)[...,None]
def mix(I,J,m):return I*(1-m)+J*m
ip=np.interp
# 0) rechte untere Ecke der Galerie (Laterne) aus der linken Ecke
Z=warp(A,.85-(gx-.85)*4.2/3.4,gy);A=mix(A,Z,poly([(3.84,4.75),(3.84,5.5),(4.5,5.5),(4.5,4.75)],8))
# Person hinter dem Fenster durch das Nachbarfenster ersetzen
Z=warp(A,gx+.55,gy);A=mix(A,Z,poly([(2.22,5.15),(2.22,6.5),(2.6,6.5),(2.6,5.15)],8)*.0);q=poly([(2.24,5.75),(2.24,6.5),(2.62,6.5),(2.62,5.75)],10);A=mix(A,np.full_like(A,38.),q*.85);q=poly([(2.42,5.05),(2.42,5.72),(2.62,5.72),(2.62,5.05)],6);A=mix(A,np.full_like(A,40.),q*.85)
R=A.copy()
# 1) Baum vor der Galerie: rechte Hälfte gespiegelt
mx=ip(gx,[-3.9,-3.35,-1.4,.4,.85,1.25],[4.8,4.25,2.85,1.25,.85,.4]);J=warp(A,mx,gy-.02*(gx<.85));
m=poly([(-3.15,4.7),(-2.9,5.6),(-2.4,6.6),(-1.75,7.3),(-1.6,7.75),(-.95,7.85),(-.5,7.3),(.15,6.9),(.72,6.9),(.8,5.9),(.72,4.75)],10);R=mix(R,J,m)
# 2) Kranz unter der Galerie und Bögen: aus Foto 3 (Farbe angeglichen), an A eingepasst
fx=ip(gx,[-3.4,-2.75,-1.1,-.45,1.05,1.8,3.1,3.9],[-3.3,-2.35,-.85,-.35,1.3,1.75,3.2,3.6]);fy=ip(gy,[1,2.2,3.85,4.3,4.9,6],[1.25,2.35,3.75,4.3,4.95,6.1])
J=warp(B,fx,fy)
def stat(I,m):
  v=I[m];return v.mean(0),v.std(0)
ra=(gy>4.25)&(gy<4.7)&(gx>1.5)&(gx<3.4);a,sa=stat(A,ra);b,sb=stat(J,ra);l=J.mean(2,keepdims=True);J=l+(J-l)*.35;b,sb=stat(J,ra);J=np.clip((J-b)*(sa/sb).mean()*.62+a,0,255)
m=poly([(-3.3,1),(-3.3,3.3),(-3.1,4),(-3.15,4.85),(.8,4.85),(1.5,4.5),(3.45,4.45),(3.5,5.33),(4.05,5.38),(4.3,5),(4.3,4.4),(3.6,4.2),(3.6,1)],12);m=m*(np.clip((gx+3.3)*5,0,1)*np.clip((np.where(gy>4.3,4.4,3.55)-gx)*6,0,1))[...,None];R=mix(R,J,m)
# 3) rechts oben: linker Erker gespiegelt
J=warp(A,1.15-gx,gy+.38);m=poly([(5.35,10.1),(4.95,11),(5.0,12.2),(5.6,12.95),(6.05,13.3),(6.4,13.6),(7.5,13.9),(7.5,8.9),(6.55,8.95),(5.9,9.2)],12);R=mix(R,J,m)
J=warp(A,1.15-gx,gy+.3);m=poly([(6.3,13.2),(6.2,14.6),(6.9,15.1),(7.5,15.5),(7.5,13.0)],10);R=mix(R,J,m)
# Ränder
J=warp(A,1.25-gx,gy+.35);m=poly([(6.42,7.2),(6.42,8.0),(6.2,8.75),(6.35,9.3),(7.5,9.3),(7.5,7.2)],10);R=mix(R,J,m)
J=warp(A,1.15-gx,gy+.38);m=poly([(5.15,9.55),(5.0,10.2),(5.5,10.2),(6.1,9.9),(7.5,9.9),(7.5,9.0),(6.2,9.0),(5.8,9.2)],8);R=mix(R,J,m)
R=mix(R,warp(R,-6.85-(gx+6.85),gy),poly([(-7.5,8.7),(-7.5,17.6),(-6.86,17.6),(-6.86,8.7)],6))
J=warp(R,-6.3-(gx+6.3)*.62-.5,gy);m=poly([(-6.72,.5),(-6.72,7.75),(-6.1,7.75),(-6.25,7.2),(-6.22,5.6),(-6.1,5.1),(-6.1,4.2),(-6.45,3.3),(-6.45,.5)],10);R=mix(R,J,m)
m=poly([(-7.5,1),(-7.5,5.2),(-6.7,5.2),(-6.7,1)],10);J=warp(R,-3.6+(gx+7.3)*.45,np.maximum(gy,2.5));R=mix(R,J,m*(gy<3.2)[...,None])
m=poly([(-7.5,3.1),(-7.5,5.2),(-6.68,5.2),(-6.68,3.1)],10);J=warp(R,-6.68+.0*gx,gy);J=warp(R,8.0+gx*0+(-7.3-gx)*.3-1,gy+.0);R=mix(R,warp(A,1.0-gx-.5,gy),m)
LA=warp(R,-3.05-(gx-3.95)*.75,gy);m=poly([(3.6,1),(3.6,5.0),(4.32,5.0),(4.32,1)],8);R=mix(R,LA,m)
# 4) Erdgeschoss: unter 2,45 m stehen Leute; Pfeiler und Türen nach unten gespiegelt fortsetzen
J=warp(R,ip(gx,[4.1,4.5,7,7.3],[1.5,1.8,3.1,3.3]),ip(gy,[1,2.4,3.85,4.3],[1,2.4,3.78,4.3]));m=poly([(4.45,1),(4.45,2.6),(4.7,3.3),(5.3,3.75),(6.1,3.85),(6.7,3.6),(7.0,3.1),(7.1,1)],8);R=mix(R,J,m)
for x0,x1 in((-2.6,-1.05),(.05,.75),(1.85,3.05),(4.6,6.95)):
  a=R[int(Y(2.87)):int(Y(2.4)),int(X(x0)):int(X(x1))];k=cv2.GaussianBlur(R[int(Y(3.05)):int(Y(2.95)),int(X(x0)):int(X(x1))].mean(0,keepdims=True).repeat(len(a),0),(0,0),9);a[:]=k+np.random.default_rng(3).normal(0,1.5,a.shape[:2])[...,None]
def unten(g,a,b):t=np.mod(a-g,2*(b-a));return a+np.minimum(t,2*(b-a)-t)
tuer=(gx>-6.5)&(gx<-3.62);yy=np.where(tuer,np.where(gy<1.5,unten(gy,1.5,2.2),gy),np.where(gy<2.5,unten(gy,2.5,2.95),gy));J=warp(R,gx,yy);R=np.where((gy<2.6)[...,None],J,R)
R=mix(R,warp(R,-3.05-(gx+3.6)*.3-.55,np.maximum(gy,2.5)),poly([(-3.78,1),(-3.78,3.15),(-3.1,3.15),(-3.1,0),(-3.78,0)],6)*.0)
st=R.copy()
R=mix(R,warp(st,-3.64+(-6.08-gx)*.33,gy)*np.array([.9,.95,1.]),poly([(-7.05,5.1),(-7.05,7.75),(-6.13,7.75),(-6.22,7.1),(-6.28,6),(-6.12,5.3),(-6.12,5.1)],7))
R=mix(R,warp(st,-3.95+(-6.4-gx)*.55,np.clip(gy,4.25,5.2)),poly([(-6.95,3.2),(-6.95,5.2),(-6.0,5.2),(-6.0,4.25),(-6.35,3.7),(-6.45,3.2)],7))
pf=lambda a,b,c=-1.0,d=-.5:warp(st,c+(gx-a)/(b-a)*(d-c),2.55+np.minimum(np.mod(gy-2.55,1.),1-np.mod(gy-2.55,1.)))*np.array([.80,.86,.9])
R=mix(R,pf(-3.72,-2.85),poly([(-3.72,0),(-3.72,3.0),(-3.2,3.2),(-2.85,3.0),(-2.85,0)],8))
R=mix(R,pf(3.2,4.55),poly([(3.2,0),(3.25,2.9),(3.6,3.3),(4.2,3.25),(4.5,2.9),(4.5,0)],8))
R=mix(R,pf(-7.4,-6.5),poly([(-7.5,0),(-7.5,3.75),(-6.95,3.75),(-6.55,3.1),(-6.5,0)],8))
R=mix(R,warp(st,3.3+(gx-3.3)*-.0+(.85-gx)*0,gy)*0+warp(st,.85-(gx-.85)*4.2/3.4,gy),poly([(3.55,4.95),(3.55,5.3),(4.35,5.3),(4.35,4.9)],8)*0)
R=mix(R,warp(st,gx-3.6,gy-.05)*0+np.array([108,116,122.]),poly([(3.5,4.72),(3.5,5.12),(3.95,5.14),(4.4,5.28),(4.4,4.72)],14)*.85)
R=mix(R,warp(st,gx-1.7,gy+.02)*1,poly([(3.5,4.82),(3.5,5.12),(3.95,5.16),(4.35,5.1),(4.35,4.82)],6)*0)
b,g,r=[cv2.GaussianBlur(R[...,i],(0,0),2) for i in range(3)];gr=(g-np.maximum(b,r)*1.05>4)&(((gx>5.15)&(gy>8.8)&(gy<9.95))|((gx<-6.6)&(gy>8.5)&(gy<11)))
k=cv2.dilate(gr.astype(np.uint8),np.ones((15,15)));u=np.clip(R,0,255).astype(np.uint8);R=cv2.inpaint(u,k,7,cv2.INPAINT_TELEA).astype(np.float32)
q=(gx>-6.1)&(gx<-4.6)&(gy<2.35);R=np.where(cv2.GaussianBlur(q.astype(np.float32),(0,0),6)[...,None]>.5,np.array([22,18,20.]),R)
np.save('/tmp/ba/R1.npy',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/m/q1.jpg',np.clip(R[1700:],0,255).astype(np.uint8))
