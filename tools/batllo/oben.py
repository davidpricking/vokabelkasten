exec(open('/tmp/ba/rein.py').read().split("# 0)")[0].split("# 1)")[0])
R=np.load('/tmp/ba/R1.npy').astype(np.float32);S=R.copy();rng=np.random.default_rng(5)
def unten(g,a,b):t=np.mod(g-a,2*(b-a));return a+np.minimum(t,2*(b-a)-t)
mos=warp(S,-.35+unten(gx,0,1.6),np.clip(gy,14,30));mos2=warp(S,.1+unten(gx+.5,0,1.2),14.4+unten(gy,0,7))
def fuell(x0,x1,y0,y1,w0,w1,a,b):
  """Platz hinter einem Balkon: Mosaik seitlich, Fenster samt Laden aus den Zeilen a..b darüber"""
  global R
  R=mix(R,mos2,maske(x0,x1,y0,y1,.12));R=mix(R,warp(S,gx,np.where(gy<a,a+unten(gy,0,b-a),gy)),maske(w0,w1,y0,y1,.04))
fuell(-6.2,-3.5,15.9,17.95,-5.55,-3.85,18,18.5)
fuell(-2.95,-.3,15.75,17.7,-2.6,-.66,17.75,18.3);fuell(1.3,3.8,15.55,17.35,1.64,3.47,17.4,17.9);fuell(4.35,6.75,15.4,17.1,4.74,6.42,17.15,17.7)
fuell(-3.0,-.25,12.35,14.2,-2.57,-.66,14.25,14.8);fuell(1.3,3.95,12.15,13.95,1.66,3.5,14,14.5)
fuell(4.3,6.75,18.6,20.4,4.58,6.27,20.5,21)
# dreifacher Balkon links oben: Mosaik, dahinter Fenster von Spalte 2
R=mix(R,mos2,maske(-6.95,-3.0,19.85,21.9,.12));R=mix(R,warp(S,-2.62+(gx+5.75)*1.0,gy-.05),maske(-5.72,-3.7,19.9,22.15,.05))
R=mix(R,mos2,maske(-.25,1.25,21.8,24.0,.12));R=mix(R,np.full_like(R,30.),poly([(.2,22.6),(.2,24),(.45,24.2),(.7,24),(.7,22.6)],5))
# Eisenarme an der Wand bleiben im Bild. Baumlaub rechts
b,g,r=[cv2.GaussianBlur(R[...,i],(0,0),2) for i in range(3)];k=(g-np.maximum(b,r)*1.02>8)&(gx>6.35)&(gy>12)&(gy<18);k=cv2.dilate(k.astype(np.uint8),np.ones((17,17)))[...,None]
J=mix(mos2,warp(S,np.minimum(gx,6.3)-(gx-6.3),gy),maske(6,8,10,15.1,.05));R=mix(R,J,cv2.GaussianBlur(k.astype(np.float32),(0,0),4)[...,None])
np.save('/tmp/ba/R2.npy',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/ba/R2.png',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/m/q2.jpg',np.clip(R[800:],0,255).astype(np.uint8))
# letzte Reste: Laub links, Pfeiler links unten, Spiegelungen im Glas
R=np.load('/tmp/ba/R2.npy').astype(np.float32);S=R.copy()
R=mix(R,mos2,poly([(-7.5,16.4),(-7.5,18.2),(-6.0,18.2),(-6.0,16.4)],10)*(np.clip((gx+6.86)*14,0,1)[...,None]))
R=mix(R,warp(S,gx,15.4+unten(gy,0,.8)),poly([(-7.5,16.2),(-7.5,18.4),(-6.84,18.4),(-6.84,16.2)],6))
R=mix(R,warp(S,gx,gy+.75),poly([(-7.3,9.8),(-7.3,10.45),(-6.6,10.45),(-6.6,9.8)],8))
b,g,r=[cv2.GaussianBlur(R[...,i],(0,0),1.5) for i in range(3)];k=(g-np.maximum(b,r)*1.01>3)&(((gx>5.2)&(gx<6.2)&(gy>8.9)&(gy<9.75))|((gx<-6.6)&(gy>9)&(gy<11.5))|((gx>-4)&(gx<-3.5)&(gy<3.3)))
R=cv2.inpaint(np.clip(R,0,255).astype(np.uint8),cv2.dilate(k.astype(np.uint8),np.ones((13,13))),6,cv2.INPAINT_TELEA).astype(np.float32)
st=R[int(Y(3.1)):int(Y(2.55)),int(X(-3.35)):int(X(-3.2))].mean((0,1))
# Glas im Erdgeschoss: dunkel, unten warmes Licht aus dem Laden
for x0,x1,yt in((-2.72,-1.08,3.75),(-.43,1.03,3.95),(1.83,3.08,3.75),(4.55,6.98,3.8)):
  m=poly([(x0+.06,0),(x0+.06,2.9)]+[((x0+x1)/2-(x1-x0-.12)/2*np.cos(t),2.9+(yt-2.9)*np.sin(t)) for t in np.linspace(0,np.pi,14)]+[(x1-.06,2.9),(x1-.06,0)],5)
  f=np.exp(-((gy-1.9)/1.1)**2)[...,None];G=np.array([30,30,32.])+f*np.array([10,24,40.])*(.75+.25*np.sin(gx*9)[...,None]);R=mix(R,G,m)
  for x in(x0+.1,(x0+x1)/2,x1-.1):R=mix(R,np.full_like(R,1)*np.array([82,96,80.]),maske(x-.035,x+.035,0,yt-.15,.02)*m.clip(0,1)**.3)
  R=mix(R,np.array([82,96,80.])*np.ones_like(R),maske(x0+.05,x1-.05,2.62,2.7,.02))
# Steinkorn auf geglättete Stellen: echte Körnung vom Stein links oben
T=warp(S,-6.98+unten(gx,0,.38),11.75+unten(gy,0,.9));T=T-cv2.GaussianBlur(T,(0,0),14);sat=R.max(2)-R.min(2);stein=(sat<34)&(R.mean(2)>62)&(R.mean(2)<175)&((gy<3.25)|((gx<-6.2)&(gy<7.8)&(gy>4)))
w=cv2.GaussianBlur(stein.astype(np.float32),(0,0),3)[...,None];R=R+T*w*.9
np.save('/tmp/ba/R2.npy',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/ba/R2.png',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/m/q2.jpg',np.clip(R[1900:],0,255).astype(np.uint8))
