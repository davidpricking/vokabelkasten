# Prüfung: Modell über alle Fotos legen, Umriss-Übereinstimmung (IoU) je Foto und Mittel
import numpy as np,sys; sys.path.insert(0,'/tmp/fit')
from common import load_views, iou, place
Vs=load_views(maxdim=420); q=np.load('/tmp/fit/rigid3.npy')
res={}
for fn in sys.argv[1:]:
    d=np.load(fn); X=d['X']; f=d['f']
    tri=X[f]; P=np.r_[X, tri.mean(1)]                    # Ecken + Flächenmitten
    P=P[np.random.RandomState(0).permutation(len(P))[:250000]]
    Q=place(P,q); s=[iou(V,Q) for V in Vs]; res[fn]=s
    print(fn,'Mittel',round(float(np.mean(s)),3),'schlechteste',sorted(zip(np.round(s,2),[V['name'] for V in Vs]))[:3])
if len(res)==2:
    a,b=list(res.values()); dlt=np.array(b)-np.array(a); print('Änderung Mittel',round(float(dlt.mean()),4),'schlechter >0,02 in',int((dlt<-0.02).sum()),'Fotos')
