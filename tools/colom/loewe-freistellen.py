# Löwen der Kolumbus-Säule, Schritt 1: aus den Fotos freistellen (BiRefNet, MIT). Reihenfolge: freistellen, tiefe, stand, koerper (ohne und mit „l“ für den liegenden), einpacken. Zwischenstände in /tmp/seg
import onnxruntime as ort,cv2,numpy as np,sys,os
o=ort.SessionOptions();o.intra_op_num_threads=4;o.enable_cpu_mem_arena=False;o.enable_mem_pattern=False;s=None if sys.argv[1]=='ue' else ort.InferenceSession('/tmp/seg/birefnet.onnx',o,providers=['CPUExecutionProvider'])
D='/tmp/cb/tmp-fotos-barcelona/kolumbus-saeule/';import glob
B={'s1':(D+'04-loewen-01.jpg',(.32,.05,.82,.95)),'s2':(D+'04-loewen-02.jpg',(.16,.03,.86,.87)),'s3':(D+'04-loewen-03.jpg',(.24,.08,.84,.9)),'s4':(D+'04-loewen-04.jpg',(.24,.04,.76,.97)),'l1':(glob.glob('/tmp/kol2/019*')[0],(.03,.44,.5,1)),'s5':(glob.glob('/tmp/kol2/018*')[0],(.52,.18,1,1))}
N=sys.argv[1]
if N!='ue':
  k=N;f,b=B[k]
  a=cv2.imread(f);h,w=a.shape[:2];a=a[int(h*b[1]):int(h*b[3]),int(w*b[0]):int(w*b[2])];cv2.imwrite(f'/tmp/seg/{k}.jpg',a,[1,95])
  x=((cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA)[...,::-1]/255.-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);m=s.run(None,{s.get_inputs()[0].name:x})[0][0,0];m=1/(1+np.exp(-m));cv2.imwrite(f'/tmp/seg/{k}m.png',cv2.resize((m*255).astype(np.uint8),(a.shape[1],a.shape[0])));print(k,a.shape,flush=True)
  sys.exit()
ks=list(B);t=[]
for k in ks:
  a=cv2.imread(f'/tmp/seg/{k}.jpg');m=cv2.imread(f'/tmp/seg/{k}m.png',0)[...,None]/255.;q=(a*m+(1-m)*(200,0,200)).astype(np.uint8);z=np.zeros((600,640,3),np.uint8);f=min(640/q.shape[1],600/q.shape[0]);q=cv2.resize(q,None,fx=f,fy=f);z[:q.shape[0],:q.shape[1]]=q[:600,:640];t.append(z)
cv2.imwrite('/tmp/seg/ue.jpg',np.vstack([np.hstack(t[:3]),np.hstack(t[3:])]))
