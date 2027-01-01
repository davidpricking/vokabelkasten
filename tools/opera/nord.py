# Rückseite der Opéra Garnier aus einem freien Foto: Giebelwand, Verwaltungsbau und Hof einzeln entzerrt (das Foto ist schon senkrecht gerichtet und dabei um 0,893 gestaucht).
# python3 nord.py <Foto nord 3, 3840 breit> <Foto nord 5, 3840 breit> <Zielordner>   -> op-nord.webp
import sys,os,json,numpy as np
from PIL import Image
from scipy import ndimage as ni
im=np.asarray(Image.open(sys.argv[1]).convert('RGB'))/255.;K=im.shape[1]/1900;G=.893;PM=34
def hol(px,py): return np.stack([ni.map_coordinates(im[...,i],[py*K,px*K],order=1,mode='nearest') for i in range(3)],-1)
zick=lambda t,l:abs((t%(2*l))-l)
def feld(w,y0,y1,pm=PM): W,H=round(w*pm),round((y1-y0)*pm);return np.meshgrid((np.arange(W)+.5)/pm,y1-(np.arange(H)+.5)/pm)
def misch(o,n,m,s=3): a=ni.gaussian_filter(m.astype(float),s)[...,None];return o*(1-a)+n*a
S=np.zeros((1200,2048,3));S[:]=[.72,.66,.57];orte={}
def lege(n,o,X0,Y0,r):
    l=o@[.3,.59,.11];g=ni.gaussian_filter(l,50);o=o*((np.median(g)/np.maximum(g,.15))**.4)[...,None];l=o@[.3,.59,.11];st=(l>.4)&(o[...,0]>o[...,2]*1.05);m=np.median(o[st],0);o=o*(1+(np.array([.80,.745,.655])/m-1)*.9);M=o.max(2);o=o*(np.where(M>.84,.84+.13*np.tanh((M-.84)/.13),M)/np.maximum(M,1e-3))[...,None]
    S[Y0:Y0+o.shape[0],X0:X0+o.shape[1]]=o;orte[n]=[X0,Y0,o.shape[1],o.shape[0],*r]
# 1 Giebelwand, linke Hälfte: x = Abstand von der Mitte nach links gezählt von -30,3 bis 0,2
X,Y=feld(30.5,29.6,64);px=lambda x:947+(x-30.3)*16.07;py=lambda y:1054-(y-1.7)*18*G
o=hol(px(X),py(Y));o=misch(o,hol(px(17.6+zick(X,2.6)),py(np.maximum(Y,36.6)+zick(np.minimum(Y,36.6),.8)*0+np.where(Y<36.6,zick(Y-36.6,1.2),0))),(Y<37.6)&(X<17.5));o=misch(o,hol(px(X),py(36.9+zick(Y-36.9,.9))),(Y<36.9)&(X>17.4));lege('giebel',o,0,0,(-30.3,29.6,64,PM))
# 2 Verwaltungsbau aus dem näheren Foto (zweites Foto): Stirn mit zwei Fensterachsen, 0 bis 10,84 m. Werbebanner, Laternen und Torpfeiler verdecken Teile: dort steht die gespiegelte freie Hälfte.
im=np.asarray(Image.open(sys.argv[2]).convert('RGB'))/255.;K=im.shape[1]/1900;OB=660/K
ho=lambda px,py:hol(px,py+OB)
X,Y=feld(10.84,0,26.3);yb=lambda y:845-y*30.2;r=lambda x:5.42+np.abs(x-5.42)       # r: immer die rechte, freie Hälfte
qx=318+np.maximum(r(X),6.05+(6.05-r(X)).clip(0))*31.1;py=yb(Y);o=ho(qx,py);dx=np.abs(qx-551)
o=misch(o,ho(1402+dx,py),(py>590)&(py<700)&(dx<52),2);stein=lambda px,py:ho(np.where(py<727,586+zick(px,7),587+zick(px,29)),np.where(py>789,748+zick(py-748,41),py));o=misch(o,stein(qx,py),(py>697)|((py>600)&(dx>=52)&(dx<57)),2);lege('bau',o,1045,0,(0,0,26.3,PM))
# 3 Hof: eine Fensterachse, 3,15 m breit
X,Y=feld(3.15,0,26.3);px=1207+np.minimum(np.abs(X-1.575)*31.7,44);py=853-Y*28
o=ho(px,py);o=misch(o,stein(X*31.7,py),py>702);lege('hof',o,1420,0,(0,0,26.3,PM))
# 4 Tor zwischen den beiden Flügeln, rechte Hälfte (Abstand von der Mitte 0 bis 6 m, 0 bis 16 m hoch)
X,Y=feld(6,0,16);px=937+np.maximum(X,.7-X)*31;py=845-Y*31;o=ho(px,np.where(py>766,766-zick(py-766,60),py));lege('tor',o,1532,0,(0,0,16,PM))
b=Image.fromarray((np.clip(S,0,1)*255).astype('u1')).crop((0,0,1760,1176));b.save(sys.argv[3]+'/op-nord.webp',quality=82,method=6);b.save('/tmp/m/on.png');print(json.dumps(orte),b.size,os.path.getsize(sys.argv[3]+'/op-nord.webp')//1024)
# 5 Mauerkachel: echtes Quaderstück aus dem Giebelfeld, gespiegelt und versetzt zu 10,5 x 6,9 m zusammengelegt
p=S[667:784,570:748].copy();l=p@[.3,.59,.11];p*=(np.median(l)/ni.gaussian_filter(l,45))[...,None]**.8;p=.75*p+.25*p.mean((0,1));o=np.concatenate([p,p[:,::-1]],1);q=np.concatenate([p[::-1],p[::-1,::-1]],1);o=np.concatenate([o,np.roll(q,97,1)],0);o*=np.array([.765,.71,.625])/o.mean((0,1))
Image.fromarray((np.clip(o,0,1)*255).astype('u1')).resize((1024,672),3).save(sys.argv[3]+'/op-stein.webp',quality=80,method=6)
