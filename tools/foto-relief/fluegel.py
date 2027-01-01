# Flügelwand von Saint-Étienne-du-Mont aus dem Foto entzerren, Störendes (Mensch, Schilder, Banner, Himmel) durch Mauer daneben ersetzen
# python3 fluegel.py et-fluegel.webp et-stein.webp <Foto Église Saint Étienne Mont - Paris V (FR75) - 2026-09-06 - 1, Chabe01, CC BY-SA 4.0>
import sys,numpy as np
from PIL import Image,ImageOps
from scipy import ndimage as ni
from skimage.transform import ProjectiveTransform,warp
from skimage.draw import polygon2mask
im=np.asarray(ImageOps.exif_transpose(Image.open(sys.argv[3])).convert('RGB'))/255.
P=[(113,1105,1.225,9.7),(234,1103,2.775,9.7),(529,1085,6.575,9.9),(663,1080,8.325,9.9),(535,1593,6.575,4.1),(672,1592,8.425,4.1),(602,1293,7.5,7.125),(95,1500,1.1,5.25),(253,1500,3.1,5.25),(100,1798,1.1,1.28),(253,1803,3.1,1.28),(174,578,2.05,16.8),(838,1700,10.4,2.6)]
a=np.array([(3150+2*p[0],2500+2*p[1]) for p in P],float);b=np.array([p[2:] for p in P],float)
T=ProjectiveTransform.from_estimate(b,a);R=ProjectiveTransform.from_estimate(a,b)(a)-b;print(np.round(R,2).tolist())
X0,X1,Y0,Y1,pm=-.5,10.9,0,20.7,90;W,H=round((X1-X0)*pm),round((Y1-Y0)*pm);M=np.array([[1/pm,0,X0],[0,-1/pm,Y1],[0,0,1]])
s=ni.gaussian_filter(im,(.6,.6,0));o=warp(s,ProjectiveTransform(T.params@M),output_shape=(H,W),order=1,mode='edge')

mm=lambda P:polygon2mask((H,W),[((Y1-y)*pm,(x-X0)*pm) for x,y in P]);yy,xx=np.mgrid[0:H,0:W];X=xx/pm+X0;Y=Y1-yy/pm
def flick(o,x0,x1,y0,y1,f):                      # Feld aus einer anderen Stelle füllen, f(X,Y) -> Quelle
    m=((X>=x0)&(X<=x1)&(Y>=y0)&(Y<=y1)).astype(float);w=ni.gaussian_filter(m,.03*pm)[...,None];sx,sy=f(X,Y)
    n=np.stack([ni.map_coordinates(o[...,i],[(Y1-sy)*pm,(sx-X0)*pm],order=1,mode='nearest') for i in range(3)],-1);return o*(1-w)+n*w
o=flick(o,-1,12,-1,2.0,lambda x,y:(x,.98+np.clip(y,0,2)*.51))                       # im Foto fällt der Platz ab: Sockel bis zum Boden strecken
o=flick(o,8.75,9.75,3.12,3.75,lambda x,y:(x-.02,y-.75))                                      # Straßenschild
o=flick(o,6.3,8.1,-1,3.3,lambda x,y:(16.2-x+.05,y)); o=flick(o,4.6,6.32,-1,3.45,lambda x,y:(x+3.85,y)); o=flick(o,3.6,4.62,-1,3.0,lambda x,y:(x+5.0,y)); o=flick(o,4.25,5.95,3.3,4.2,lambda x,y:(x,y+1.0))      # Mensch, Tafeln, Geländer: Mauer rechts daneben
o=flick(o,-.6,.98,9.4,13.05,lambda x,y:(3.7+(x+.6),y)); o=flick(o,-.6,.2,0,8.8,lambda x,y:(.75-x*.4,y)); o=flick(o,-.6,.25,13.6,17.6,lambda x,y:(.55-x,y))
for a in ((1.06,3.12,1.2,4.95),(6.75,8.36,3.95,7.3)): m=((X>a[0])&(X<a[1])&(Y>a[2])&(Y<a[3]))[...,None]; o=np.where(m,.16,o)      # Tür und Gitterfenster baut die App
b_,r_=o[...,2],o[...,0]; himmel=(b_>r_*.965)&(o.mean(2)>.45)&(Y>13.5); aussen=himmel|((X>10.42)&(Y<14.9))|((X>9.98)&(Y>14.75))|((X>9.72)&(Y>15.6))|((X>9.3)&(Y>18.2))|(Y>19.2)&(X>5)
aussen=ni.binary_dilation(ni.binary_opening(aussen,iterations=2),iterations=5); w=ni.gaussian_filter(aussen.astype(float),1.5)[...,None]; o=o*(1-w)+np.array([.74,.70,.61])*w
L=o@[.3,.59,.11]; wand=(L>.35)&(Y<18); G=ni.gaussian_filter(L,1.6*pm); z=np.median(L[wand]); o=o*((z/np.maximum(G,.1))**.35)[...,None]
med=np.median(o[wand],0); print('Median',med.round(3)); o=np.clip(o,0,1)**.86; med=np.median(o[wand],0); ziel=np.array([.83,.785,.695]); o=o*(ziel/med); M2=o.max(2); o=o*(np.where(M2>.88,.88+.1*np.tanh((M2-.88)/.1),M2)/np.maximum(M2,1e-3))[...,None]
i=Image.fromarray((np.clip(o,0,1)*255).astype('u1')); i.resize((1024,2048),3).save(sys.argv[1],quality=80,method=6)

# Stein für die übrigen Mauern: sauberes Stück dieser Wand, große Flecken heraus, gleicher Ton
a=o[round((Y1-13.1)*pm):round((Y1-9.3)*pm),round((3.3-X0)*pm):round((5.0-X0)*pm)]; g=ni.gaussian_filter(a@[.3,.59,.11],.45*pm); a=a*(np.median(g)/g)[...,None]; med=np.median(a.reshape(-1,3),0); a=np.clip(med*(a/med)**1.7,0,1)
l=np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)**.85*np.array([1.24,1.18,1.17]); l=np.minimum(l,.86); a=np.where(l<.0031308,l*12.92,1.055*l**(1/2.4)-.055); Image.fromarray((np.clip(a,0,1)*255).astype('u1')).resize((256,512),3).save(sys.argv[2],quality=82,method=6); print('Stein',np.median(a.reshape(-1,3),0).round(2))
