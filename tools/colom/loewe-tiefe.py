# Löwen, Schritt 2: Tiefe aus den freigestellten Fotos (Depth Anything V2 Small, Apache 2.0)
import cv2,numpy as np,onnxruntime as ort,sys
o=ort.SessionOptions();o.enable_cpu_mem_arena=False;s=ort.InferenceSession('/tmp/ba/small.onnx',o,providers=['CPUExecutionProvider'])
def tief(a,G):
  h,w=a.shape[:2];k=14*round(G/14*h/max(h,w));l=14*round(G/14*w/max(h,w));x=cv2.resize(a[...,::-1].astype(np.float32),(l,k),interpolation=cv2.INTER_AREA)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(w,h),interpolation=cv2.INTER_CUBIC)
t=[]
for k in 's3','s2','s4','s1','l1','s5':
  a=cv2.imread(f'/tmp/seg/{k}.jpg');m=cv2.imread(f'/tmp/seg/{k}m.png',0);f=1400/max(a.shape[:2]);a=cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_AREA);m=cv2.resize(m,(a.shape[1],a.shape[0]))
  al=m[...,None]/255.;q=a*al+170*(1-al);g=q.astype(np.float32);g=255*(g/255)**.6   # dunkle Bronze aufhellen
  D=[tief(g,G) for G in(518,1036)]
  nn=lambda d:(d-np.percentile(d[m>200],1))/(np.percentile(d[m>200],99)-np.percentile(d[m>200],1));d0,d1=map(nn,D)
  np.savez(f'/tmp/seg/{k}t.npz',a=a,m=m,d0=d0,d1=d1)
  for d in(d0,d1):
    gy,gx=np.gradient(cv2.GaussianBlur(d,(0,0),1.5)*220);n=np.dstack([-gx,-gy,np.ones_like(gx)]);n/=np.linalg.norm(n,axis=2)[...,None];sh=np.clip((n*[-.5,-.6,.62]).sum(2),0,1)*255*(m>128);z=np.zeros((620,620));ff=620/max(sh.shape);sh=cv2.resize(sh.astype(np.float32),None,fx=ff,fy=ff,interpolation=cv2.INTER_AREA);z[:sh.shape[0],:sh.shape[1]]=sh;t.append(z)
cv2.imwrite('/tmp/seg/t.jpg',np.vstack([np.hstack(t[:4]),np.hstack(t[4:8]),np.hstack(t[8:])]))
