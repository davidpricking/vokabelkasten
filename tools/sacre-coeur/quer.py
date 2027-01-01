# Stirnwand des Querhauses der Sacré-Cœur aus einem freien Foto entzerren: python3 quer.py <08-seiten-chor-01.jpg, Sami Mlouhi, CC BY-SA 4.0> <sc-stein.webp> <sc-quer.webp>; Maße der Fenster stehen in sacrecoeur.js (stirn)
import sys,numpy as np
from PIL import Image
from scipy import ndimage as ni
from skimage.transform import ProjectiveTransform,warp
im=np.asarray(Image.open(sys.argv[1]).convert('RGB'))/255.
P=[(425,245,-7.3,26),(1170,290,7.3,26),(290,585,-7.3,16.6),(1325,620,7.3,16.6)]
a=np.array([(p[0]*1.62,p[1]*1.62) for p in P],float);b=np.array([p[2:] for p in P],float)
T=ProjectiveTransform.from_estimate(b,a);X0,X1,Y0,Y1,pm=-11.5,11.5,8,33,64;W,H=round((X1-X0)*pm),round((Y1-Y0)*pm)
o=warp(im,ProjectiveTransform(T.params@np.array([[1/pm,0,X0],[0,-1/pm,Y1],[0,0,1]])),output_shape=(H,W),order=1);kachel=np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((round(4.8*pm),)*2,3))/255.;kachel=np.tile(kachel,(H//len(kachel)+1,W//len(kachel)+1,1))[:H,:W]
yy,xx=np.mgrid[0:H,0:W];X=xx/pm+X0;Y=Y1-yy/pm
giebel=32.4-np.abs(X)*.735; pfeiler=(np.abs(X)>7.3)&(np.abs(X)<10.7)&(Y<31.4)
innen=((np.abs(X)<7.5)&(Y<giebel))|pfeiler
hi=(o[...,2]>o[...,0]*1.0)&(o.mean(2)>.72); innen&=~ni.binary_opening(hi,iterations=3); innen&=(o.sum(2)>.02); innen=ni.binary_erosion(innen,iterations=2)
L=o@[.3,.59,.11]; st=innen&(L>.3); G=ni.gaussian_filter(np.where(innen,L,0),1.5*pm)/np.maximum(ni.gaussian_filter(innen.astype(float),1.5*pm),.02); z=np.median(L[st]); o=o*((z/np.maximum(G,.1))**.6)[...,None]
med=np.median(o[st],0); q=(o/med)**.78*np.array([.9,.885,.85]); w=ni.gaussian_filter((~innen).astype(float),1.2)[...,None]; q=q*(1-w)+kachel*w
g=q.mean(2,keepdims=True); warm=np.array([1.03,.99,.95])*g; k=np.clip((.75-g)/.35,0,1); q=q*(1-k)+warm*k; M=q.max(2); q=q*(np.where(M>.9,.9+.08*np.tanh((M-.9)/.08),M)/np.maximum(M,1e-3))[...,None]
q=q[:round((Y1-10)*pm)]; i=Image.fromarray((np.clip(q,0,1)*255).astype('u1')); i.resize((1024,1024),3).save(sys.argv[3],quality=78,method=6)
