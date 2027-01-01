import numpy as np,cv2
C='/tmp/cb/tmp-fotos-barcelona/casa-batllo/';a=cv2.imread(C+'01-fassade-01.jpg');b=cv2.imread(C+'01-fassade-03.jpg')
S=np.diag([100/70,100/70,1.]);P=np.load('/tmp/ba/P1.npy');G=np.load('/tmp/ba/P3.npy')
# feiner nachpassen: B auf A nur aus der Wandebene der Galerie
W,H=1460,3200;A=cv2.warpPerspective(a,S@P,(W,H),flags=cv2.INTER_AREA);B=cv2.warpPerspective(b,S@G,(W,H),flags=cv2.INTER_LINEAR)
cv2.imwrite('/tmp/ba/A100.png',A);cv2.imwrite('/tmp/ba/B100.png',B)
def gitter(I,y0,y1,f,out):
  q=I[int((32-y1)*100):int((32-y0)*100)].copy()
  for i in range(-7,8):x=int((i+7.3)*100);cv2.line(q,(x,0),(x,q.shape[0]),(0,255,255) if i else (0,0,255),1);cv2.putText(q,str(i),(x+3,18),0,.6,(0,0,255),2)
  for j in range(int(y0),int(y1)+1):y=int((y1-j)*100);cv2.line(q,(0,y),(W,y),(0,255,255),1);cv2.putText(q,str(j),(3,y-4),0,.6,(0,0,255),2)
  return q
cv2.imwrite('/tmp/m/q1.jpg',gitter(A,0,14,1,0));cv2.imwrite('/tmp/m/q2.jpg',gitter(A,13,31,1,0));cv2.imwrite('/tmp/m/q3.jpg',gitter(B,0,14,1,0))
