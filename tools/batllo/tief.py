import numpy as np,onnxruntime as ort,cv2
im=cv2.imread('/tmp/ba/R2.png')[:,:,::-1];s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider'])
def t(q,W,H):
  x=cv2.resize(q,(W,H),interpolation=cv2.INTER_AREA)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]))
# Fenster 1460x1000 überlappend
out=np.zeros(im.shape[:2]);w=out.copy()
for y in range(600,3200-999,320):
  y=min(y,2200);d=t(im[y:y+1000],1022,700);d=(d-np.median(d))/(np.percentile(d,97)-np.percentile(d,3));g=np.sin(np.linspace(.05,3.09,1000))[:,None]
  cv2.imwrite(f'/tmp/ba/d{y}.png',np.clip(d*110+128,0,255));out[y:y+1000]+=d*g;w[y:y+1000]+=g
D=out/np.maximum(w,1e-6);np.save('/tmp/ba/D.npy',D);cv2.imwrite('/tmp/m/q1.jpg',cv2.resize(np.clip(D[800:]*110+128,0,255),None,fx=.6,fy=.6))
