# Sockel und Eckpfeiler des runden Seitenbaus: Dort verdeckten Autos, Laternen und Menschen die Mauer im Foto.
# Statt gespiegelter Streifen liegt hier echtes Quaderwerk aus op-stein.webp (nord.py). Nach seite.py und nord.py laufen lassen.
# python3 sockel.py <op-seite.png aus seite.py> <Ordner mit op-stein.webp, dorthin auch op-seite.webp>
import sys,numpy as np
from PIL import Image
from scipy import ndimage as ni
quelle,ziel=sys.argv[1:3];PM,X0,OBEN=48,650,25.3
S=np.asarray(Image.open(quelle).convert('RGB')).astype(float)
t=Image.open(ziel+'/op-stein.webp').convert('RGB');t=np.asarray(t.resize((round(10.5*PM),round(6.9*PM)),3)).astype(float)
def feld(x0,x1,y0,y1,reihe,vx):                                        # Meter; reihe = Höhe in der Kachel, wo das Feld oben beginnt
    global S
    a,b=X0+round(x0*PM),min(X0+round(x1*PM),1519);o,u=round((OBEN-y1)*PM),round((OBEN-y0)*PM)
    k=t[(np.arange(u-o)+round(reihe*PM))%t.shape[0]][:,(np.arange(b-a)+round(vx*PM))%t.shape[1]]
    rand=S[o-26:o-8,a:b].reshape(-1,3) if reihe==1.95 else S[o+20:u-20,a+8:b-8].reshape(-1,3)
    k=k*(np.median(rand,0)/np.median(k.reshape(-1,3),0))**.6
    m=np.ones((u-o,b-a));m[:3]=np.array([.3,.6,.85])[:,None];m=m[...,None]
    S[o:u,a:b]=S[o:u,a:b]*(1-m)+k*m
feld(15.4,18.2,3.3,8.95,.9,3.1)
feld(0,18.2,0,3.42,1.95,0)
Image.fromarray(np.clip(S,0,255).astype('u1')).save(ziel+'/op-seite.webp',quality=82,method=6)
