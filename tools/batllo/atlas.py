import numpy as np,cv2
C='/tmp/cb/tmp-fotos-barcelona/casa-batllo/';ip=np.interp;O='/home/user/bdata/west/welt/barcelona/'
A=cv2.imread('/tmp/ba/A100.png');F=cv2.imread('/tmp/ba/front.png')
# heller Steinton wie an einem freundlichen Tag
def hell(I,g=.76,s=1.16):
  f=I.astype(np.float32)/255;l=f.mean(2,keepdims=True);return (np.clip((l+(f-l)*s),0,1)**g*255).clip(0,255).astype(np.uint8)
def web(n,I,q):
  from PIL import Image;Image.fromarray(I[:,:,::-1]).save(O+n,quality=q,method=6);import os;print(n,I.shape,os.path.getsize(O+n))
web('batllo-front.webp',hell(F),84)
T=A[:1020].copy();H,W=T.shape[:2];gx,gy=np.meshgrid(np.arange(W)/100-7.3,32-np.arange(H)/100)
w=lambda sx,sy:cv2.remap(T,((sx+7.3)*100).astype(np.float32),((32-sy)*100).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
# Dach für sich: hinter dem Turm aus dem Nachbarstück ergänzt, Himmel an den Rändern mit Schuppen gefüllt
R=(-7.3,-6,-5.3,-4.3,-3.9,-3.2,-2.7,-2.3,-1.6,-.8,0,.7,1.4,1.65,1.9,2.15,2.35,2.8,3.1,3.5,3.9,4.3,4.7,5,5.2,5.6,6.4,7.3),(24.7,25,25.4,25.7,25.9,26.6,28.2,28.75,28.95,29.05,28.9,28.6,28.2,27.6,27.1,26.6,26.1,26.05,26.25,26.05,25.7,25.35,25,24.7,24.2,23.8,23.3,22.3)
rk=ip(gx,*R);D=w(gx,np.minimum(gy,2*(rk-.22)-gy));
m=(gx>-4.45)&(gx<-1.72)&(gy>23);sp=np.where(gy<26.2,np.where(gx<-3.1,-4.5-(gx+4.45)*.7,-1.6-(gx+1.72)),-1.6-(gx+1.72));J=w(sp,np.minimum(gy,ip(sp,*R)-.25));mm=cv2.GaussianBlur(m.astype(np.float32),(0,0),5)[...,None];D=(D*(1-mm)+J*mm).astype(np.uint8)
# Turm, Haube und Kreuz für sich, darunter das Dach: beide nebeneinander
Tu=T[:,int(4.3*100-120):int(4.3*100+125)][:, :];Tu=Tu.copy()
im=np.concatenate([D[250:1020],cv2.resize(D[250:1020],(1,770)).repeat(0,1)],1)
web('batllo-dach.webp',hell(im),84)
# Turmbild: Himmel durch Randfarbe der Keramik ersetzen
Tu=Tu.astype(np.float32);h=Tu.shape[0];hs=cv2.cvtColor(Tu.astype(np.uint8),cv2.COLOR_BGR2HSV);gxx=np.arange(245)/100-1.2;y=32-np.arange(h)/100
r=ip(y,[21.8,26.9,27,27.3,27.7,28,28.5,29,29.3,29.5,29.8,30,30.3,30.4,30.9,31.3,31.6],[.95,.93,1.2,1.3,1.18,1,.6,.36,.33,.36,.3,.2,.2,.6,.66,.4,.2])*.9
for i in range(h):
  c=.0;v=np.clip(gxx,c-r[i],c+r[i]);Tu[i]=cv2.remap(Tu[i:i+1],((v+1.2)*100).astype(np.float32)[None],np.zeros((1,245),np.float32),cv2.INTER_LINEAR)[0]
# Rückseite aus Foto 03-dach-06
B=cv2.imread(C+'03-dach-06.jpg');k=1.824;X=np.linspace(7.3,-7.3,640);px=np.where(X>-2.5,ip(-X,[-6.3,-3.1,-2.35,-1.65,.8,2.5],[5,510,690,850,1060,1290]),ip(X,[-7.3,-2.5],[800,1290]));ry=ip(px,[0,170,290,410,510,590,680,740,790,850,890,1060,1170,1300,1430],[850,760,690,610,600,660,710,620,500,420,270,225,235,305,440]);v=np.linspace(0,1,320)[:,None]
bot=ip(px,[0,820,840,1430],[1330,1290,950,945]);Ba=cv2.remap(B,(np.broadcast_to(px,(320,640))*k).astype(np.float32),((ry+(bot-ry)*v)*k).astype(np.float32),cv2.INTER_AREA)
mo=cv2.resize(B[int(20*k):int(400*k),int(1600*k):int(1790*k)],(192,320));rot=cv2.resize(B[int(1400*k):int(1490*k),int(700*k):int(1100*k)],(192,48))
putz=cv2.resize(B[int(1180*k):int(1400*k),int(1530*k):int(1720*k)],(192,128))
at=np.zeros((1024,1024,3),np.uint8);at[:320,:640]=Ba;at[:320,640:832]=mo;at[:320,832:1024]=mo[::-1,::-1];at[320:320+700,:245*1]=cv2.resize(Tu.clip(0,255).astype(np.uint8),(245,700));at[320:368,256:448]=rot;at[320:368,448:640]=rot[:,::-1];at[368:416,256:640]=at[320:368,256:640][::-1]
at[:320,:30]=at[:320,30:60][:, ::-1]
at[420:548,256:448]=putz
pu=at[420:548,256:448].astype(np.float32);pu+=pu.mean((0,1))-cv2.GaussianBlur(pu,(0,0),9);pu+=cv2.resize(np.random.default_rng(1).normal(0,7,(9,13)),(192,128),interpolation=cv2.INTER_CUBIC)[...,None];at[420:548,256:448]=pu.clip(0,255)
rg=np.random.default_rng(4);bo=np.full((384,384,3),(78,92,112),np.float32)
for j in range(16):
  for i in range(-1,9):
    x=i*48+(j%2)*24;bo[j*24+1:j*24+23,max(0,x+1):max(0,x+47)]=np.array([72,88,138.])*rg.uniform(.9,1.07)+rg.normal(0,2,3)
bo+=cv2.resize(rg.normal(0,6,(24,24)),(384,384),interpolation=cv2.INTER_CUBIC)[...,None]+rg.normal(0,4,(384,384,1));at[330:714,640:1024]=bo.clip(0,255)
fe=F[2620-2190:2620-2000,int((-2.65+7.3)*100):int((-.6+7.3)*100)];at[560:780,256:456]=cv2.resize(fe,(200,220));web('batllo-teile.webp',hell(at),84);cv2.imwrite('/tmp/m/q1.jpg',np.concatenate([hell(at)[:, :],cv2.resize(hell(im),(1024,540))],0))
