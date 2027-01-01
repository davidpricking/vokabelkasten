import numpy as np,cv2
exec(open('/tmp/mi/abwickeln.py').read().split("T=bild(")[0]);M=56
F='/tmp/cb/tmp-fotos-barcelona/casa-mila/01-ganz-04.jpg';S0,S1,Y0,Y1=6.,49.5,5.,33.
A=bild(F,S0,S1,Y0,Y1).astype(np.float32);H,W=A.shape[:2];gx,gy=np.meshgrid(np.arange(W)/M+S0,Y1-np.arange(H)/M)
w=lambda I,sx,sy:cv2.remap(I,((sx-S0)*M).astype(np.float32),((Y1-sy)*M).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
def poly(P,f=10):m=np.zeros((H,W),np.float32);cv2.fillPoly(m,[np.int32([((x-S0)*M,(Y1-y)*M) for x,y in P])],1);return cv2.GaussianBlur(m,(0,0),f/2)[...,None]
mix=lambda I,J,m:I*(1-m)+J*m
R=A.copy()
# linke Hälfte des ersten Stocks: Spiegelbild der rechten (Laterne, Plakat)
R=mix(R,w(A,76.5-gx,gy),poly([(29.9,4),(29.9,8.3),(31,9.2),(35.9,9.2),(36.1,7),(36.1,4)]))
B=R.copy()
# zweiter und dritter Stock links hinter Zweigen: vierter Stock
R=mix(R,w(B,gx,gy+8.95),poly([(9,10.9),(9,15.3),(14.0,15.3),(14.35,13.5),(14.3,11.2)],14))
R=mix(R,w(B,gx,gy+4.45),poly([(9,15.3),(9,19.0),(12.5,19.2),(14.0,18.5),(13.9,15.9)],14))
# erster Stock links hinter Baum und Laterne: der Stock der Front, um 20,3 m versetzt
R=mix(R,w(B,gx+20.3,gy+.15),poly([(5,4),(5,10.45),(17,10.5),(21,10.3),(25.6,10.1),(25.5,4)],12))
R=mix(R,w(B,gx+18.4,gy),poly([(25.3,4),(25.3,7.2),(27.2,7.0),(27.2,4)],10)*0)
L=w(R,54.9-gx,gy);R=mix(R,L,poly([(25.2,4),(25.2,7.3),(27.3,7.3),(27.3,4)],12))
# Anfang: Spiegelbild, damit auch die ersten Meter scharf sind
R=mix(R,w(R,19.9-gx,gy),(np.clip((9.95-gx)*12,0,1))[...,None])
# Gegenlicht ausgleichen: große Helligkeitsunterschiede mildern
np.save('/tmp/mi/S.npy',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/mi/S.png',np.clip(R,0,255).astype(np.uint8));cv2.imwrite('/tmp/m/q.jpg',cv2.resize(np.clip(R,0,255).astype(np.uint8),None,fx=.8,fy=.8,interpolation=cv2.INTER_AREA));print(W,H)
