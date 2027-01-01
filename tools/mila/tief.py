import numpy as np,onnxruntime as ort,cv2
im=cv2.imread('/tmp/mi/S.png')[:,:,::-1];s=ort.InferenceSession('/tmp/ba/small.onnx',providers=['CPUExecutionProvider']);H,W=im.shape[:2]
def t(q):
  h=700;w=round(q.shape[1]*h/q.shape[0]/14)*14;x=cv2.resize(q,(w,h),interpolation=cv2.INTER_AREA)/255.;x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32);return cv2.resize(s.run(None,{s.get_inputs()[0].name:x})[0][0],(q.shape[1],q.shape[0]))
out=np.zeros((H,W));g0=out.copy();B=1000
for y in(0,H-B):
  for x in list(range(0,W-B,480))+[W-B]:
    d=t(im[y:y+B,x:x+B]);d=d-cv2.GaussianBlur(d,(0,0),170);d/=np.percentile(d,97)-np.percentile(d,3);g=np.outer(np.sin(np.linspace(.05,3.09,B)),np.sin(np.linspace(.05,3.09,B)));out[y:y+B,x:x+B]+=d*g;g0[y:y+B,x:x+B]+=g
D=out/g0;np.save('/tmp/mi/D.npy',D);cv2.imwrite('/tmp/m/q1.jpg',cv2.resize(np.clip(D*150+128,0,255),None,fx=.8,fy=.8))
