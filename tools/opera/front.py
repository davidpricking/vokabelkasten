# Schauseite der Opéra Garnier: Foto (Peter Rivera, „Paris Opera full frontal architecture, May 2009“, CC BY 2.0) auf Meter entzerren,
# Laternen, Menschen und Schilder durch gleiche Achsen daneben ersetzen, Licht angleichen; dazu das Höhenbild für die Reliefs (Tiefennetz small.onnx).
# python3 front.py <Foto> <Ordner mit small.onnx> <Zielordner>
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as ni
foto,netz,ziel=sys.argv[1:4]
im=np.asarray(Image.open(foto).convert('RGB'))/255.
S,CX,GY=24.753,1038.2,1175.9                                        # Bildpunkte je Meter, Mitte und Boden im Foto (Fassade fast genau von vorn)
X0,X1,Y0,Y1=-30.5,30.5,0,30.5;W,H=2048,1024;px,py=W/(X1-X0),H/(Y1-Y0)
yy,xx=np.mgrid[0:H,0:W];X=(xx+.5)/px+X0;Y=Y1-(yy+.5)/py
def hol(x,y,a): return np.stack([ni.map_coordinates(a[...,i],[GY-y*S,CX+x*S],order=3,mode='nearest') for i in range(3)],-1)
o=hol(X,Y,im)
def aus(o,x,y): return np.stack([ni.map_coordinates(o[...,i],[(Y1-y)*py-.5,(x-X0)*px-.5],order=1,mode='nearest') for i in range(3)],-1)
def flick(o,x0,x1,y0,y1,f,naht=.05):
    m=((X>=x0)&(X<=x1)&(Y>=y0)&(Y<=y1)).astype(float);w=ni.gaussian_filter(m,naht*px)[...,None];a,b=f(X,Y);return o*(1-w)+aus(o,a,b)*w
V=lambda d:(lambda x,y:(x+d,y))
o=flick(o,-9.6,-5.4,0,2.9,lambda x,y:(x+7.5,y))                                  # Türen der sauberen Achse neben der Mitte
o=flick(o,-17.75,-13.2,0,8.55,V(7.5));o=flick(o,-17.35,-15.2,8.3,11.5,V(7.5));o=flick(o,-13.2,-9.55,0,8.3,V(7.5))
o=flick(o,-26.75,-21.55,2.4,8.5,V(16.55));o=flick(o,-26.35,-21.85,8.3,17.45,V(16.55))
# rechte Hälfte: dieselben Achsen
o=flick(o,9.55,13.25,0,8.3,V(-15));o=flick(o,13.2,17.75,0,8.55,V(-22.5));o=flick(o,15.2,17.3,8.3,11.6,V(-22.5))
o=flick(o,21.3,26.35,2.4,8.5,V(-31.45));o=flick(o,21.35,26.15,8.3,17.45,V(-31.3))
# unterste zwei Meter: glatter Stein aus der Wand darüber (Sockel baut die App)
def quader(x,y):
    r=np.floor(y/.59);k=np.floor(x/1.3+.5*(r%2));u=(x/1.3+.5*(r%2))-k;h=np.modf(abs(np.sin(k*12.9+r*78.2)*437.5))[0];return -18.85+.72*np.where(h>.5,u,1-u),3.0+h*3.4+(y-r*.59)
o=flick(o,-31,31,0,2.42,quader)
fu=((Y<2.4)&((np.modf(Y/.59)[0]<.035)|(np.modf(np.modf(X/1.3+.5*(np.floor(Y/.59)%2)+50)[0])[0]<.018)));o=o*(1-.3*ni.gaussian_filter(fu.astype(float),.7))[...,None]
# Himmel an den Rändern durch Stein ersetzen
b=o[...,2]-o[...,0];hi=ni.binary_dilation((b>.03)&(o.mean(2)>.2)&((abs(X)>29.3)|(Y>29.6)),iterations=3);w=ni.gaussian_filter(hi.astype(float),1.2)[...,None]
gold=aus(o,np.clip(X,-29,29),np.minimum(Y,29.35));o=o*(1-w)+np.where((Y>28.9)[...,None],gold,aus(o,np.sign(X)*28.95,Y))*w
L=o@[.3,.59,.11];G=ni.gaussian_filter(L,1.3*px);z=np.median(G[(L>.3)]);o=o*((z/np.maximum(G,.16))**np.where(G<z,.28,.45))[...,None]      # großer Schatten der Gesimse etwas heller
M=o.max(2);o=np.clip(o,0,1)**.72*1.07;M=o.max(2);o=o*(np.where(M>.8,.8+.17*np.tanh((M-.8)/.17),M)/np.maximum(M,1e-3))[...,None]
os.makedirs(ziel,exist_ok=True);# Mauerkachel 6,5 x 3,54 m aus denselben Steinen, wiederholbar
tx,ty=np.meshgrid((np.arange(1024)+.5)/1024*6.5,(511.5-np.arange(512))/512*3.54);r=np.floor(ty/.59);q=tx/1.3+.5*(r%2);k=np.floor(q);u=q-k;k=k%5;h=np.modf(abs(np.sin(k*12.9+r*78.2)*437.5))[0];t=aus(o,-18.85+.72*np.where(h>.5,u,1-u),3.0+h*3.4+(ty-r*.59))
v=np.modf(ty/.59)[0];f=((v<.04)|(u<.02)).astype(float);t=t*(1-.3*ni.gaussian_filter(f,.7,mode='wrap'))[...,None];l=t@[.3,.59,.11];l=ni.gaussian_filter(l,40,mode='wrap');t=t*(l.mean()/l)[...,None]**.7;Image.fromarray((np.clip(t,0,1)*255).astype('u1')).save(ziel+'/op-stein.webp',quality=82,method=6)
B=Image.fromarray((o*255).astype('u1'));B.save(ziel+'/op-front.webp',quality=84,method=6);B.save(ziel+'/op-front.png')
import onnxruntime as ort
s=ort.InferenceSession(netz+'/small.onnx',providers=['CPUExecutionProvider']);D=np.zeros((H,W));N=np.zeros((H,W))
for x0 in (0,512,1024):                                                 # in drei Ausschnitten, damit die Figuren fein genug ankommen
    a=np.asarray(B.crop((x0,0,x0+1024,1024)).resize((1022,1022),3),np.float32)/255;a=((a-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
    d=s.run(None,{s.get_inputs()[0].name:a})[0][0];d=(d-d.min())/(d.max()-d.min());d=ni.zoom(d,(1024/d.shape[0],1024/d.shape[1]),order=1);d=d-ni.gaussian_filter(d,.55*px)
    d/=np.percentile(abs(d),97)+1e-6;r=np.clip(np.minimum(np.arange(1024),np.arange(1024)[::-1])/200.+.01,0,1)[None];D[:,x0:x0+1024]+=d*r;N[:,x0:x0+1024]+=r
d=D/np.maximum(N,1e-6);l=o@[.3,.59,.11];d=d+1.2*(ni.gaussian_filter(l,1)-ni.gaussian_filter(l,5));d=np.clip(d/1.5,-1,1)
Image.fromarray(((ni.gaussian_filter(d,.8)+1)*127.5).astype('u1')).resize((1024,512),3).save(ziel+'/op-front-hoehe.png',optimize=True)
print([os.path.getsize(ziel+'/'+f)//1024 for f in('op-front.webp','op-front-hoehe.png')])
