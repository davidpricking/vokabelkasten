#!/usr/bin/env python3
"""Packt ein feines Fassadenteil: Netz mit Bildlage (VKM3) und zwei Bilder (Farbe mal Schatten, Feinform). python3 tools/modelle/portal_packen.py <ordner> <ziel ohne Endung> [x-Maß Verschiebung wie sagrada_teile]"""
import sys,struct,numpy as np
from PIL import Image,ImageFilter
Z,A=sys.argv[1:3];d=np.load(Z+'/netz.npz');P,L,U,N=d['V'],d['L'],d['U'],d['N']
V=np.stack([P[:,0]*1.12+38.6,P[:,1]*1.12,(P[:,2]+1.8)*1.12+.2],1);Q=np.stack([V[:,0],V[:,2],-V[:,1]],1);N=np.stack([N[:,0],N[:,2],-N[:,1]],1)
K=np.c_[L,(U*65535).round()].astype(np.int64);u,inv=np.unique(K,axis=0,return_inverse=True);inv=inv.ravel();Q=Q[u[:,0]];N=N[u[:,0]];T=u[:,1:]
F=inv.reshape(-1,3);e=np.max([np.linalg.norm(Q[F[:,i]]-Q[F[:,(i+1)%3]],axis=1) for i in range(3)],0);m=-Q[F,2].mean(1);h=Q[F,1].mean(1);F=F[~((e>.3)&(abs(m)>7.5)&(h<14.5)&((m<0)|(m>8)))];F=F[np.argsort(F.min(1))];lo,hi=Q.min(0),Q.max(0)
with open(A+'.vkm','wb') as f:
    f.write(b'VKM3'+struct.pack('<II',len(Q),F.size)+struct.pack('<6f',*lo,*hi));f.write(((Q-lo)/(hi-lo)*65535).round().astype('<u2').tobytes());f.write(T.astype('<u2').tobytes());f.write(b'\0'*((-(36+len(Q)*10))%4));f.write(F.astype('<u4').tobytes());f.write(np.clip(N*127,-127,127).round().astype('i1').tobytes())
from PIL import ImageDraw
S=Image.open(Z+'/farbe.png').size[0];M=Image.new('L',(S,S));D=ImageDraw.Draw(M);G=Image.new('L',(S,S));E=ImageDraw.Draw(G);W=P[L].reshape(-1,3,3).mean(1);uu=U.reshape(-1,3,2)*[S,-S]+[0,S]
glas=(abs(W[:,1])<2.7)&(W[:,0]<-1.9)&(W[:,2]>4)
for t,gl in zip(uu,glas):
    p=[tuple(x) for x in t];D.polygon(p,fill=255,outline=255)
    if gl: E.polygon(p,fill=255,outline=255)
c=np.asarray(Image.open(Z+'/farbe.png').convert('RGB'),float);a=np.asarray(Image.open(Z+'/ao.png').convert('L'),float)[:,:,None]/255;n=np.asarray(Image.open(Z+'/normal.png').convert('RGB'),float)
def fuellen(b,ok):                                                     # leere Bildpunkte aus der Umgebung füllen (Bildpyramide)
    if ok.shape[0]<=4: return np.where(ok[...,None],b,b[ok].mean(0) if ok.any() else 128)
    h=ok.shape[0]//2;q=(b*ok[...,None]).reshape(h,2,h,2,-1).sum((1,3));z=ok.reshape(h,2,h,2).sum((1,3));k=fuellen(q/np.maximum(z,1)[...,None],z>0);return np.where(ok[...,None],b,k.repeat(2,0).repeat(2,1))
ok=(c.sum(2)>45)&(a[:,:,0]>.03);k=ok.copy();k[1:]&=ok[:-1];k[:-1]&=ok[1:];k[:,1:]&=ok[:,:-1];k[:,:-1]&=ok[:,1:];ok=k;c=fuellen(c,ok);a=fuellen(a,ok);n=fuellen(n,ok&(n.sum(2)>30))
h=c.mean(2,keepdims=True);stein=np.array([201,168,124.])/164.3;blau=(c[:,:,2:]>c[:,:,:1]+6)&(np.asarray(G)[:,:,None]>0)
c=np.where(blau,c*1.1,.22*c*np.array([1.05,1,.85])+.78*h*stein)*1.12*(.62+.38*a);Image.fromarray(np.clip(c,0,235).astype('u1')).save(A+'.webp',quality=82,method=6)
n=np.stack([n[:,:,0],n[:,:,2],255-n[:,:,1]],2);Image.fromarray(n.clip(0,255).astype('u1')).save(A+'-n.webp',quality=84,method=6);print(len(Q),len(F),lo,hi)
