"""Macht aus den entzerrten Fotos (fassade.py) die Bilder für die App: gleicher Steinton, Wachhäuschen herausgerechnet, 50 Punkte je Meter.
Aufruf: python3 stoffe.py <kameras.json> <ordner mit o_*.jpg> <zielordner>"""
import json,sys,numpy as np
from PIL import Image
D=json.load(open(sys.argv[1]));Q,Z=sys.argv[2:4];A,B=D['welt'][3:5];lade=lambda n:np.asarray(Image.open(f'{Q}/o_{n}.jpg').convert('RGB'),np.float32)
ZIEL=np.array([[112,104,92],[196,188,172],[232,226,212]],float)          # Schatten, mittlerer und heller Stein (P12, P55, P92)
def ton(a,m=None,z=ZIEL):
    s=a.reshape(-1,3) if m is None else a[m];s=s[(s[:,2]<s[:,0]+12)&(s.sum(1)>120)];k=np.percentile(s,[12,55,92],axis=0);o=np.empty_like(a)
    for i in range(3):o[...,i]=np.interp(a[...,i],[0,*k[:,i],255],[0,*z[:,i],250])
    return o
def aus(a,n,M=50,von=60,q=80):
    im=Image.fromarray(a.clip(0,255).astype('uint8'));im=im.resize((round(im.width*M/von),round(im.height*M/von)),Image.LANCZOS);im.save(f'{Z}/palast-{n}.webp',quality=q,method=6);print(n,im.size)
m=lade('mitte');aus(ton(m),'mitte')
f=lade('fluegel');h=f.shape[0];x=lambda X:int(round((X-9.3)*60));b3=A+2*B;y0=h-int(4.15*60);l,r=x(b3+.55),x(b3+2.68);v=x(b3+.55-B);s=f[y0:,v:v+r-l].copy();w=np.ones(r-l);w[:8]=np.linspace(0,1,8);w[-8:]=np.linspace(1,0,8);f[y0:,l:r]=f[y0:,l:r]*(1-w[None,:,None])+s*w[None,:,None]
aus(ton(f)[:,:x(A+3*B+.15)],'fluegel')
aus(ton(lade('eck')),'eck');aus(ton(lade('seite')),'seite')
t=lade('tor');g=t.copy();mm=np.ones(t.shape[:2],bool);mm[330:690,110:970]=0;k=np.percentile(t[mm],[12,55,92],axis=0)
for i in range(3):g[...,i]=np.interp(t[...,i],[0,*k[:,i],255],[0,*(ZIEL[:,i]*[.9,1,1]),250])
aus(g,'tor',1,1,82)
