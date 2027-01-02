# Hauptfassade von Santa Maria del Mar aus zwei freien Fotos: 03-portal-01 (Portal, unten) und 01-hauptfassade-06 (Rosette, rechte Seite).
# Die Fotos sind über gemeinsame Punkte auf dieselbe Ebene gerechnet (40 Punkte je Meter). Ergebnis /tmp/ma/a_*.png
import cv2,numpy as np,os
D='/tmp/cb/tmp-fotos-barcelona/santa-maria-del-mar/';L=lambda n:cv2.imread(D+n+'.jpg');S=40;W0,H0=36*S,38*S;p=L('03-portal-01')
m=.01838*1.16/3.975;cx,cy=1793,3756;M0=np.array([[m*S,0,18*S-cx*m*S],[0,m*S,38*S-cy*m*S],[0,0,1.]]);A=cv2.warpPerspective(p,M0,(W0,H0),flags=cv2.INTER_AREA)
g=cv2.cvtColor(A,cv2.COLOR_BGR2GRAY);ms=np.zeros_like(g);ms[30:,180:1260]=255;sf=cv2.SIFT_create(12000);k0,d0=sf.detectAndCompute(g,ms)
a=L('01-hauptfassade-06');f=1600/max(a.shape);k1,d1=sf.detectAndCompute(cv2.cvtColor(cv2.resize(a,None,fx=f,fy=f),cv2.COLOR_BGR2GRAY),None)
q=[x for x,y in cv2.BFMatcher().knnMatch(d1,d0,k=2) if x.distance<.78*y.distance];cv2.setRNGSeed(1)
M,i=cv2.findHomography(np.float32([k1[x.queryIdx].pt for x in q]),np.float32([k0[x.trainIdx].pt for x in q]),cv2.USAC_MAGSAC,4,maxIters=50000,confidence=.9999);print(int(i.sum()),'gemeinsame Punkte')
B=cv2.warpPerspective(a,M@np.diag([f,f,1]),(W0,H0),flags=cv2.INTER_AREA).astype(np.float32);A=A.astype(np.float32)
W,H=int(33.2*S),33*S;t,h=np.meshgrid((np.arange(W)+.5)/S-16.6,33-(np.arange(H)+.5)/S);u=np.abs(t)
def hol(I,c,r):return cv2.remap(I,np.float32(c),np.float32(r),cv2.INTER_CUBIC)
R=(38-h)*S;weich=lambda m_,s=1.5:cv2.GaussianBlur(m_.astype(np.float32),(0,0),s)[...,None]
# Licht ausgleichen, jedes Foto für sich: überall derselbe warme, leicht gealterte Steinton
Z=np.array([138,163,184.])
def licht(I,k=.8):
  st=((I.sum(2)>170)&(I[...,0]<I[...,2]*1.06)).astype(np.float32);gl=lambda s_:cv2.GaussianBlur(I*st[...,None],(0,0),s_)/(cv2.GaussianBlur(st,(0,0),s_)[...,None]+1e-3);x=gl(45)*.5+gl(120)*.5;return np.where(x>1,I*(Z/np.maximum(x,25))**k,I)
A=licht(A);B=licht(B)
# oben Mitte: Rosette (Mitte im Foto bei 762, 518), außen die linke, sonnige Wand auch rechts
r=np.hypot(t,h-25.05);l=lambda u_:762-np.where(u_<5.2,u_,5.2+(u_-5.2)*.4)*S;wand_=hol(B,l(u),R);rose=hol(B,762+t*S,R);k=weich(r<4.45,4);o=rose*k+wand_*(1-k)
# Strebepfeiler und Seitenfelder aus der rechten Seite
pf=hol(B,970+(u-6.75)/1.45*60,R);k=weich((u>6.72)&(u<8.2),.6);o=o*(1-k)+pf*k;se=hol(B,1045+(u-8.2)/.022,R);k=weich(u>=8.2,.6);o=o*(1-k)+se*k
k=weich((u>11.85)&(h<27),2);o=o*(1-k)+hol(B,1045+(.1+np.clip(12.7-u,0,1))/.022,R)*k          # Schlagschatten der Türme
# unter der Kreuzblume des Wimpergs steht im Seitenfoto noch einmal dieselbe Blume (anderer Blickwinkel): Wand von daneben
k=weich((u<2.6)&(h<20.2)&(r>4.6),3);o=o*(1-k)+hol(B,762-(2.7+u*.9)*S,R)*k
# Quadermauer ohne Fenster für die Ecken und hinter den Schirmen, ohne Spiegeln wiederholt
def stein(v,hh):x=v%1.9;q=hol(B,1246+x*S,(38-hh)*S);return q
hh=np.where(h<7,h+8.6,np.where(h>16.3,h-1.45,h));w=stein(u+np.where(h<7,.9,0),hh);k=weich((u>12.75)&(h<17.95),3);o=o*(1-k)+w*k
k=weich((h<7)&(u>8),2);o=o*(1-k)+w*k;k=weich((h<6.62)&(h>6.2)&(u>8),.6);o=o*(1-k)+hol(B,1040+8+np.abs((u*S)%60-30),R)*k
# Portalbereich aus dem nahen Foto, die Frau vorn rechts und der überstrahlte Pfeiler links durch das Spiegelbild ersetzt
po=hol(A,(t+18)*S,R);sp=hol(A,(-t+18)*S,R);k=weich(((t>4.2)&(t<6)&(h<2.6))|((t<-6.1)&(h>10.95)),2);po=po*(1-k)+sp*k;k=weich(((u<8.48)&(h<18.35)&((h<10.9)|(u<8.25)))|((u<.75)&(h<19.5)),1.2);o=o*(1-k)+po*k
# Glas: helle Spiegelung des Himmels dunkel machen
b,_,rr=o[...,0],o[...,1],o[...,2];k=np.clip((b-rr*1.02)/18,0,1).astype(np.float32);k=cv2.GaussianBlur(k,(0,0),.8)[...,None];lum=o.mean(2,keepdims=True);o=o*(1-k)+k*lum*.42*np.array([1.2,1.02,.9])
os.makedirs('/tmp/ma',exist_ok=True);cv2.imwrite('/tmp/ma/a_front.png',o.clip(0,255));cv2.imwrite('/tmp/m/q2.jpg',o.clip(0,255))

# Türme (04-tuerme-05 und -03) und rechte Seitenwand (05-nordseite-03 unten, -02 oben); Ecken im Foto, verkleinert gemessen
def quad(n,P,w,h_):I=L(n).astype(np.float32);M=cv2.getPerspectiveTransform(np.float32(P),np.float32([(0,0),(w,0),(w,h_),(0,h_)]));return cv2.warpPerspective(cv2.GaussianBlur(I,(0,0),1),M,(w,h_),flags=cv2.INTER_AREA).clip(0,255)
K=2000/1932;q=lambda f_,ox,oy,*p:[((x*K-ox)/f_,(y*K-oy)/f_) for x,y in p]
T=lambda *p:q(.23913,900,0,*p);s_=lambda n,I:cv2.imwrite(f'/tmp/ma/a_{n}.png',I)
s_('g1',quad('04-tuerme-05',T((1106,590),(1190,585),(1188,744),(1107,752)),180,330));s_('g2',quad('04-tuerme-05',T((1106,330),(1192,326),(1190,556),(1107,562)),180,480));s_('g3',quad('04-tuerme-05',T((1113,112),(1177,108),(1176,275),(1114,280)),140,380))
s_('gal',quad('04-tuerme-03',q(.18229,1000,1500,(1236,1508),(1427,1508),(1427,1607),(1236,1607)),240,124))
s_('unten',quad('05-nordseite-03',q(.234375,1000,900,(1099,911),(1297,914),(1297,1134),(1099,1130)),600,680))
N=lambda *p:q(.28935,0,900,*p);s_('oben',quad('05-nordseite-02',N((256,966),(447,1015),(449,1168),(243,1133)),640,400));s_('fen',quad('05-nordseite-02',N((2,938),(104,962),(98,1110),(2,1096)),320,400))
c=np.zeros((1400,1600,3),np.uint8);x=0
for n in('g1','g2','g3','gal','unten'):I=cv2.imread(f'/tmp/ma/a_{n}.png');c[:I.shape[0],x:x+I.shape[1]]=I;x+=I.shape[1]+8
x=0
for n in('oben','fen'):I=cv2.imread(f'/tmp/ma/a_{n}.png');c[700:700+I.shape[0],x:x+I.shape[1]]=I;x+=I.shape[1]+8
I=cv2.resize(cv2.imread('/tmp/ma/a_front.png'),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);c[740:740+I.shape[0]][:,1000:1600]=I[:660,64:664][:c[740:].shape[0]];cv2.imwrite('/tmp/m/q2.jpg',c)
