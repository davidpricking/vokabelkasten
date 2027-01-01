# Dachfiguren der Opéra Garnier (goldene Gruppen, Apoll, Flügelpferde) aus demselben Foto: Umriss gegen den Himmel freistellen, Körper aus dem Abstand zum Rand
# und dem Tiefennetz runden. Ergebnis <name>.webp (Farbe mit Deckkraft) und <name>.png (Rot = halbe Dicke 0..1)
# python3 figuren.py <Foto> <Ordner mit small.onnx> <Zielordner>
import sys,os,numpy as np,onnxruntime as ort
from PIL import Image
from scipy import ndimage as ni
foto,netz,ziel=sys.argv[1:4];im=Image.open(foto).convert('RGB');S,CX,GY=24.753,1038.2,1175.9
s=ort.InferenceSession(netz+'/small.onnx',providers=['CPUExecutionProvider'])
for n,x0,x1,y0,y1 in(('op-gold-l',-25.9,-20.1,32.35,39.6),('op-gold-r',20.0,25.9,32.35,39.6),('op-apoll',-2.3,2.3,38.95,44.5),('op-pferd-l',-19.95,-16.5,31.0,34.7),('op-pferd-r',16.3,19.85,31.0,34.7)):
    k=4;w,h=round((x1-x0)*S*k),round((y1-y0)*S*k);a=im.transform((w,h),Image.AFFINE,(1/k,0,CX+x0*S,0,1/k,GY-y1*S),Image.BICUBIC);o=np.asarray(a)/255.
    r,g,b=o[...,0],o[...,1],o[...,2];grau=ni.gaussian_filter(b-r,2);d=np.clip(.5+(.115-grau)*9,0,1)
    if 'gold' not in n: d=np.clip(.5+((g-b)+.085-.0)*9,0,1);d=ni.gaussian_filter(d,1.6);d=np.clip(.5+(d-.5)*2.2,0,1)          # Grünspan: nur reiner Himmel ist deutlich blauer als grün
    m=d>.5;L,c=ni.label(ni.binary_closing(m,iterations=3));g_=ni.sum(m,L,range(1,c+1));m2=np.isin(L,[i+1 for i,v in enumerate(g_) if v>.02*max(g_)]);d=d*ni.binary_dilation(m2,iterations=2)
    inn=ni.distance_transform_edt(d>.5);col=o.copy();idx=ni.distance_transform_edt(inn<5,return_distances=False,return_indices=True);col=np.where((inn<5)[...,None],col[idx[0],idx[1]],col)          # kein Himmelsblau am Rand
    col=col**.8*1.05;col=np.clip(col,0,.97)
    t=np.asarray(a.resize((518,518),3),np.float32)/255;t=((t-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);z=s.run(None,{s.get_inputs()[0].name:t})[0][0];z=ni.zoom(z,(h/518,w/518),order=1);z=z-ni.gaussian_filter(z,S*k*.35);z/=np.percentile(abs(z),97)
    R=S*k*.62;e=np.sqrt(np.clip(1-(1-np.minimum(inn/R,1))**2,0,1));dick=np.clip(e*(.78+.22*np.clip(z,-1,1)),0,1);dick=ni.gaussian_filter(dick,2.5)*(d>.3)
    f=(w//2,h//2);Image.fromarray((np.dstack([col,d])*255).astype('u1')).resize(f,3).save(f'{ziel}/{n}.webp',quality=82,alpha_quality=80,method=6)
    Image.fromarray((dick*255).astype('u1')).resize((w//8,h//8),3).save(f'{ziel}/{n}.png',optimize=True);print(n,f,os.path.getsize(f'{ziel}/{n}.webp')//1024)
