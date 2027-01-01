# Palau de la Música: Hauptfassade (01-fassade-ecke-01), Seitenfeld (01-fassade-ecke-09) und Eckfigur (01-fassade-ecke-03) entzerren. Ergebnis /tmp/pm/a_*.png
import cv2,numpy as np,os
D='/tmp/cb/tmp-fotos-barcelona/palau-musica/';os.makedirs('/tmp/pm',exist_ok=True);L=lambda n:cv2.imread(D+n+'.jpg');K0=2000/1932
def gitter(t0,t1,h0,h1,S):W,H=round((t1-t0)*S),round((h1-h0)*S);return np.meshgrid(t0+(np.arange(W)+.5)/S,h1-(np.arange(H)+.5)/S)
def nimm(a,x,y,f):return cv2.remap(a,(x*f).astype(np.float32),(y*f).astype(np.float32),cv2.INTER_CUBIC)
s_=lambda n,I:cv2.imwrite(f'/tmp/pm/a_{n}.png',I)
# Schauseite: senkrechte Linien im Foto sind schon senkrecht, Fluchtpunkt rechts; t ab linker Hausecke, h ab Platz
a=L('01-fassade-ecke-01');V,K,A,E,Y0=2430,5.81e4,.0385,1.32,1765;fr=lambda t,h:(V-K/(t+K/(V-57)),Y0-A*(K/(t+K/(V-57)))*(h-E))
def front(t,h):return nimm(a,*fr(t,h),2588/1347*K0)
S=80;t,h=gitter(0,17,0,5.9,S);u=front(t,h).astype(np.float32)
def setze(I,x0,x1,y0,y1,Q,w=3):
  k=np.zeros(I.shape[:2],np.float32);k[y0:y1,x0:x1]=1;k=cv2.GaussianBlur(k,(0,0),w)[...,None];I[:]=I*(1-k)+Q*k
# Leute: linke Hälfte des Mittelpfeilers und rechter Pfeiler aus der sauberen rechten Hälfte des Mittelpfeilers
c=8.3;setze(u,int(7.25*S),int(8.32*S),int((5.9-1.45)*S),int(5.9*S),front(2*c+.02-t,h));setze(u,int(13.55*S),int(17*S),int((5.9-2.3)*S),int(5.9*S),front(np.where(t<15.25,9.45-(t-13.7)*.75,8.28+(t-15.25)*.75),h))
setze(u,int(11.95*S),int(13.45*S),int((5.9-2.2)*S),int(5.9*S),front(t-7.35,h));
# Passanten und Aufsteller: gleiche dunkle Öffnung an anderer Stelle
setze(u,int(9.56*S),int(10.02*S),int((5.9-1.85)*S),int(5.9*S),front(t-7.72,h));setze(u,int(13.3*S),int(13.62*S),int((5.9-1.85)*S),int(5.9*S),front(t-6.55,h));setze(u,int(2.15*S),int(2.95*S),int((5.9-1.5)*S),int(5.9*S),front(t+3.9,h));s_('unten',u)
t,h=gitter(0,17,16.3,23.2,S);s_('mosaik',front(t,h));t,h=gitter(5.05,7.03,13.9,16.85,S);q=front(t,h);s_('bogen',np.hstack([q[:,::-1],q]))
t,h=gitter(.25,2.35,10.6,15.4,S);s_('ziegel',front(t,h))
for i,(c,r,h0,h1) in enumerate([(2.72,.2,7.35,9.6),(4.72,.21,7.35,9.6),(6.75,.2,7.35,9.6),(8.78,.21,7.35,9.6),(10.85,.25,7.35,9.6),(12.74,.24,7.35,9.6),(4.8,.62,12.9,15.3),(8.87,.68,12.9,15.45),(12.9,.62,12.8,15.35),(.9,.75,17.9,20.05)]):t,h=gitter(c-r,c+r,h0,h1,160);s_(f's{i}',front(t,h))
# Seitenfeld: von unten in der Mitte aufgenommen
b=L('01-fassade-ecke-09');f=2560/650*K0
def seite(t,h):y=(722+409)/(1+(h-7.3)/16)-409;return nimm(b,1617-1350/K0+t/2.05*215*(y+409)/1131,y,f)
t,h=gitter(-4.1,4.1,6.2,18.6,80);s_('seite',seite(np.where(t<-2.3,-t,t),h))
# Eckfigur
c=L('01-fassade-ecke-03');f=2880/750*K0
t,h=gitter(-3.6,3.6,3.2,15.2,80);y=(890+480)/(1+h/17.9)-480;s_('figur',nimm(c,353+t*54*(y+480)/1360,y,f))
y,x=np.mgrid[:420,:256].astype(np.float32);x=(x+.5)/256;y=(y+.5)/420;s_('pfeiler',nimm(c,(300-14*y)+x*(106+31*y),640+y*255-10*np.cos((x-.5)*np.pi)*(1-y*2.2),f))
