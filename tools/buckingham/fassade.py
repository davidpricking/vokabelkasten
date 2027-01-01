"""Entzerrt die freien Fotos der Ostfront (Kameras aus kameras.py) zu Stoffbildern: jeder Punkt der Wand bekommt die Farbe, die das Foto an seiner Stelle im Raum zeigt.
Aufruf: python3 fassade.py <kameras.json> <ordner mit Fotos> <zielordner>   (numpy, scipy, Pillow)"""
import json,sys,os,numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from kameras import proj
D=json.load(open(sys.argv[1]));Q,Z=sys.argv[2:4];ZW,ZR,ZP,A,BB,CW,PM,PW=D['welt'];FOTO=['03-mitte-nah-01','03-mitte-nah-02','01-ostfront-frontal-04','02-schraeg-02'];_F={}
def foto(k):
    if k not in _F:
        a=Image.open(f'{Q}/{FOTO[k]}.jpg').convert('RGB');a=a.rotate(-90,expand=True) if k==1 else a;_F[k]=np.asarray(a,np.float32)
    return _F[k]
def ortho(k,x0,x1,y0,y1,M,tiefe):
    """M Pixel je Meter; tiefe(X,Y) liefert z je Bildpunkt"""
    w,h=int(round((x1-x0)*M)),int(round((y1-y0)*M));X,Y=np.meshgrid(x0+(np.arange(w)+.5)/M,y1-(np.arange(h)+.5)/M);T=np.broadcast_to(np.asarray(tiefe(X,Y),float),X.shape);P=np.stack([X.ravel(),Y.ravel(),T.ravel()])
    u,v=proj(D['kameras'][k],k,P);a=foto(k);return np.stack([map_coordinates(a[...,i],[v-.5,u-.5],order=1,mode='nearest') for i in range(3)],1).reshape(h,w,3)
if __name__=='__main__':
    sp=lambda a,n:Image.fromarray(a.clip(0,255).astype('uint8')).save(f'{Z}/o_{n}.jpg',quality=93)
    # Giebel der Mitte: Spitze und Neigung aus dem Foto
    f,cx,cy,cz=D['kameras'][0][:4];iv=lambda u,v,z=.6:((u*2.5604-1080.5)/f*(cz-z)+cx,(1920-v*2.5604)/f*(cz-z)+cy);GX,GY=iv(361,47);e=iv(662,157);GS=(GY-e[1])/(e[0]-GX);print('Giebelspitze',GX,GY,'Neigung',GS,'Ende',e,'Attika',iv(361,33,ZR-.6),iv(630,33,ZR-.6))
    def tm(X,Y):
        x=np.abs(X);z=np.zeros_like(X);z[(x<4.3)&(Y>7.9)&(Y<19.35)]=ZR;z[(np.abs(x-1.78)<.62)&(Y>7.9)&(Y<19.35)]=0;z[x>9.45]=ZW;r=GY-GS*x;z[(Y>20.8)&(Y<r)&(x<10.6)]=.6;z[(Y>20.8)&(Y>=r)&(x<9.6)]=ZR-.6;return z
    sp(ortho(0,-10.8,10.8,0,27.8,60,tm),'mitte')
    M4=A+3*BB;sp(ortho(1,9.3,M4+4,0,23.8,60,lambda X,Y:np.where((Y>20.9)&(Y<22),ZW+.6,ZW)),'fluegel')
    sp(ortho(3,39.4,54.2,0,26.6,60,lambda X,Y:np.where((Y>7.9)&(Y<19.35)&(np.abs(X-PM)<PW*1.5)&(np.abs(np.abs(X-PM)-PW/2)>.55),ZP,np.where((Y>20.8)&(Y<22),ZP+1.3,ZP+.7))),'eck')
    # ---------- Seitenwand (Foto 02-schraeg-07): vier Achsen, spiegelgleich; gebraucht wird die rechte Hälfte ohne Autos ----------
    from scipy.optimize import least_squares
    H=D['hoehen'];P=[];L=21.9;SEI=[(662,1020,1145,680,770,875),(838,990,1118,850,725,833),(995,965,1100,1005,680,800),(1235,920,1072,1238,622,750)]
    for i,(u,t,b,u2,t2,b2) in enumerate(SEI):P+=[(u,t,i,'at'),(u,b,i,'ab'),(u2,t2,i,'bt'),(u2,b2,i,'bb')]
    def hom(h,X,Y):w=h[6]*X+h[7]*Y+1;return (h[0]*X+h[1]*Y+h[2])/w,(h[3]*X+h[4]*Y+h[5])/w
    SK=np.array([40,1,1000,1,-40,1200,.001,.001])
    def re(q):
        h=q[:8]*SK;r=[];c=[-q[9],-q[8],q[8],q[9]]
        for u,v,i,y in P:U,V=hom(h,c[i],H[y]);r+=[U-u,V-v]
        for u,y in((1386,7),(1392,19.5)):r.append((hom(h,L/2,y)[0]-u))
        r.append(hom(h,-L/2,19.5)[0]-592);r.append((hom(h,L/2,0)[1]-1545));return r
    q=least_squares(re,[1,0,1,0,1,1,0,0,2.3,7.5]).x;print('Seite: Achsen',q[8:],'Fehler',np.abs(re(q)).mean().round(1))
    w,h=int(L/2*60)+30,int(27*60);X,Y=np.meshgrid((np.arange(w)+.5)/60,27-(np.arange(h)+.5)/60);U,V=hom(q[:8]*SK,X,Y);a=np.asarray(Image.open(f'{Q}/02-schraeg-07.jpg').convert('RGB'),np.float32)
    sp(np.stack([map_coordinates(a[...,i],[V-.5,U-.5],order=1,mode='nearest') for i in range(3)],-1),'seite')
