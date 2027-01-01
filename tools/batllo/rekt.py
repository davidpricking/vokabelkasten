import numpy as np,sys
from PIL import Image
try:import cv2
except ImportError:print('kein cv2');sys.exit()
C='/tmp/cb/tmp-fotos-barcelona/casa-batllo/';a=cv2.imread(C+'01-fassade-01.jpg');b=cv2.imread(C+'01-fassade-03.jpg')
M=70;W,H=int(14.6*M),32*M;q=lambda X,Y:((X+7.3)*M,(32-Y)*M)
src=np.float32([(600,1330),(2165,1330),(558,3900),(2276,3900)]);dst=np.float32([q(-7.3,22.5),q(7.3,22.5),q(-7.3,0),q(7.3,0)])
P=cv2.getPerspectiveTransform(src,dst);A=cv2.warpPerspective(a,P,(W,H));cv2.imwrite('/tmp/ba/A.png',A);np.save('/tmp/ba/P1.npy',P)
s=cv2.SIFT_create(12000);g=lambda i:cv2.cvtColor(i,cv2.COLOR_BGR2GRAY);ka,da=s.detectAndCompute(g(A),None);kb,db=s.detectAndCompute(g(b),None)
m=[x for x,y in cv2.BFMatcher().knnMatch(db,da,k=2) if x.distance<.8*y.distance];print(len(m))
p=np.float32([kb[x.queryIdx].pt for x in m]);r=np.float32([ka[x.trainIdx].pt for x in m]);G,k=cv2.findHomography(p,r,cv2.RANSAC,9);print(int(k.sum()));np.save('/tmp/ba/P3.npy',G);B=cv2.warpPerspective(b,G,(W,H));cv2.imwrite('/tmp/ba/B.png',B);o=np.concatenate([A,B],1);cv2.imwrite('/tmp/m/q.jpg',cv2.resize(o,None,fx=.8,fy=.8))
