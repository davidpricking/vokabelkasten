import numpy as np,cv2
z=np.load('/tmp/mi/kurve.npz');G,n,s=z['G'],z['n'],z['s'];f,X,Z,g,ni=np.load('/tmp/mi/kam.npy');M=50
def bild(pfad,s0,s1,y0,y1,off=0.):
  I=cv2.imread(pfad);ss=np.arange(s0,s1,1/M);yy=np.arange(y1,y0,-1/M);x=np.interp(ss,s,G[:,0]+n[:,0]*off);zz=np.interp(ss,s,G[:,1]+n[:,1]*off);x,y=np.meshgrid(x,yy);zz=np.broadcast_to(zz,x.shape)
  dx,dy,dz=x-X,y-1.65,zz-Z;c,si=np.cos(g),np.sin(g);r=c*dx+si*dz;t=si*dx-c*dz;cn,sn=np.cos(ni),np.sin(ni);t2=cn*t+sn*dy;u=-sn*t+cn*dy
  return cv2.remap(I,(1920+f*r/t2).astype(np.float32),(1440-f*u/t2).astype(np.float32),cv2.INTER_AREA)
T=bild('/tmp/cb/tmp-fotos-barcelona/casa-mila/01-ganz-04.jpg',0,52,0,33);cv2.imwrite('/tmp/mi/T.png',T)
q=T.copy()
for i in range(0,52,2):cv2.line(q,(i*M,0),(i*M,q.shape[0]),(0,255,255) if i%10 else (0,0,255),2);cv2.putText(q,str(i),(i*M+4,40),0,1.1,(0,0,255),3)
for j in range(0,33,3):cv2.line(q,(0,(33-j)*M),(q.shape[1],(33-j)*M),(0,255,255),2);cv2.putText(q,str(j),(4,(33-j)*M-4),0,1.1,(0,0,255),3)
cv2.imwrite('/tmp/m/q.jpg',cv2.resize(q,None,fx=.77,fy=.77,interpolation=cv2.INTER_AREA))
