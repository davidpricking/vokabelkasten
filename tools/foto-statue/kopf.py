import numpy as np
from PIL import Image, ImageFilter, ImageDraw
a=Image.open('a_crop.png').transpose(Image.FLIP_LEFT_RIGHT).convert("RGB")
b=Image.open('b43f.png').convert("RGB")
A=np.array([[1010,45],[1125,255],[935,270],[1150,150]],float)
B=np.array([[1830,478],[1868,640],[1762,650],[1905,560]],float)
M=np.c_[A,np.ones(len(A))]; coef,*_=np.linalg.lstsq(M,B,rcond=None)   # a->b
w=b.transform(a.size,Image.AFFINE,tuple(coef[:,0])+tuple(coef[:,1]),resample=Image.BICUBIC)
# Helligkeit an a angleichen
mask=Image.new("L",a.size,0); d=ImageDraw.Draw(mask); d.ellipse((905,20,1175,300),fill=255); mask=mask.filter(ImageFilter.GaussianBlur(18))
wa=np.asarray(w).astype(float); aa=np.asarray(a).astype(float); m=np.asarray(mask)>128
wa=wa*(aa[m].mean()/max(wa[m].mean(),1))
out=Image.composite(Image.fromarray(np.clip(wa,0,255).astype(np.uint8)),a,mask)
out.save("a_kopf.png"); out.crop((850,0,1250,400)).save("kopf_prev.png")
