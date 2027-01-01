import numpy as np,json
from scipy.optimize import least_squares
S=3050/1500;O=(450,350)
pt=lambda x,y:(O[0]+x*S,O[1]+y*S)
# Welt (x nach Osten, z nach Süden, y hoch) -> Bild
K=[((-188.3,1.65,-239.7),(707,1077)),((-183.1,1.65,-239.9),(880,1077)),((-192.6,1.65,-240),(560,1077)),((-178,1.65,-239.3),(1028,1077)),((-210.3,1.65,-256),(70,1077)),((-196,1.65,-240.8),(447,1077))]
V=[((-185.7,0,-239.3),(795,1131))]
def proj(p,w):
  f,X,Z,g,n=p;x,y,z=w;dx,dy,dz=x-X,y-1.65,z-Z;c,s=np.cos(g),np.sin(g);r=c*dx+s*dz;t=s*dx-c*dz;cn,sn=np.cos(n),np.sin(n);t2=cn*t+sn*dy;u=-sn*t+cn*dy;return 1920+f*r/t2,1440-f*u/t2
def res(p):
  o=[]
  for w,b in K+V:
    u,v=proj(p,w);a,c=pt(*b);o+=[(u-a)*(.4 if b[0] in(70,447) else 1),(v-c)]
  return o
best=None
for f in(3880,):
  for X in(-200,-190,-180):
    R=lambda q:np.array(res([f,*q]));r=least_squares(R,[X,-195,0.,.15]);r.x=np.array([f,*r.x]);
    if best is None or r.cost<best.cost:best=r
print(best.x,best.cost);p=best.x
for w,b in K+V:u,v=proj(p,w);print(w,b,[round((u-O[0])/S),round((v-O[1])/S)])
for y in(5,10,15,20,25,30):print(y,[round((proj(p,(-185.7,y,-239.3))[1]-O[1])/S)],end=' ')
np.save('/tmp/mi/kam.npy',p)
