# Hauptfassade und Turmstücke der Kathedrale von Barcelona entzerren. Fotos: tools/staedte/fotos-kathedrale-quellen.tsv, Ergebnis /tmp/ka/a_*.png
import cv2,numpy as np
D='/tmp/cb/tmp-fotos-barcelona/kathedrale/';L=lambda n:cv2.imread(D+n+'.jpg').astype(np.float32);S=40;a=L('01-fassade-06')
W,H=41*S,int(27.2*S);T=(np.arange(W)+.5)/S-20.5;hz=27.2-(np.arange(H)+.5)/S
def hol(t,h):k=1+.0055*h;return cv2.remap(a,(600+2*(597+24.9*t/k)).astype(np.float32),(2*(1345-26.8*h/k)).astype(np.float32),cv2.INTER_CUBIC)
h=np.where(hz<1.8,.95+hz*(.85/1.8),hz)          # Leute am Fuß der Wand: die unterste Lage aus dem Stück darüber
t,hh=np.meshgrid(T,h);m=hol(t,hh)
# Baum links: Spiegelbild der rechten Seite; äußere Strebepfeiler: der nächste innere Pfeiler
sp=hol(-t,hh);k=np.clip((-t-16.15)/.15,0,1)*np.clip((15.2-hh)/.3,0,1);m=m*(1-k[...,None])+sp*k[...,None]
mitte=lambda y:np.interp(y,[0,24],[15.5,14.7]);pf=hol(mitte(hh)+(t-19.85),hh);k=(t>18.85).astype(float);k=cv2.GaussianBlur(k,(5,1),0)
m=m*(1-k[...,None])+pf*k[...,None];pf=hol(mitte(hh)-(-t-19.85),hh)
k=cv2.GaussianBlur((t<-18.95).astype(float),(5,1),0);m=m*(1-k[...,None])+pf*k[...,None]
# Himmel in den Scheiben: dunkles Glas
b,g,r=m[...,0],m[...,1],m[...,2];lum=m.mean(2,keepdims=True);q=(np.clip((b-r*1.75)/20,0,1)*np.clip((b-95)/25,0,1)*((hh>6)|(np.abs(t)<3))).astype(np.float32);q=cv2.GaussianBlur(q,(0,0),.8)[...,None]
# Licht ausgleichen: überall derselbe warme, leicht gealterte Steinton, Schatten der Nachbarhäuser heraus
st=((m.sum(2)>150)&(q[...,0]<.1)&~((np.abs(t)<2.5)&(hh<5.3))).astype(np.float32);gl=lambda s_:cv2.GaussianBlur(m*st[...,None],(0,0),s_)/(cv2.GaussianBlur(st,(0,0),s_)[...,None]+1e-3)
tief_=gl(70)*.5+gl(150)*.5;m=m*(np.array([140,164,184.])/tief_)**.85
m=m*(1-q)+q*(lum*.36*np.array([1.25,1.0,.88]))
cv2.imwrite('/tmp/ka/a_front.png',m.clip(0,255))
def quad(img,P,w,hh_,f=1):M=cv2.getPerspectiveTransform(np.float32(P),np.float32([(0,0),(w,0),(w,hh_),(0,hh_)]));return cv2.warpPerspective(img,M,(w,hh_),flags=cv2.INTER_AREA).clip(0,255)
F=lambda *p:[(600+2*x,2*y) for x,y in p]
cv2.imwrite('/tmp/ka/a_kuppel.png',quad(a,F((508,440),(656,440),(662,655),(502,655)),256,384))
cv2.imwrite('/tmp/ka/a_helm.png',quad(a,F((553,100),(588,100),(606,420),(540,420)),160,768))
cv2.imwrite('/tmp/ka/a_turm.png',quad(a,F((172,540),(236,540),(228,716),(156,716)),160,400))
cv2.imwrite('/tmp/ka/a_turm2.png',quad(a,F((927,566),(980,566),(992,726),(930,726)),160,400))
b2=L('03-tuerme-02');cv2.imwrite('/tmp/ka/b2.png',cv2.resize(b2,None,fx=.35,fy=.35));b3=L('03-tuerme-05');cv2.imwrite('/tmp/ka/b3.png',cv2.resize(b3,None,fx=.35,fy=.35))
