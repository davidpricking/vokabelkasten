import numpy as np
from handpose import R,FW,LF,UP
def place(Wr, dirv, palm, L=0.17, mirror=False, roll=0.0):
    d=np.load('/tmp/hand/4373c37a0dde401facb10973a7935d15/m.npz'); X=d['X'].astype(float); f=d['f']
    ah=np.array([0,1.,-1.]); ah/=np.linalg.norm(ah); nh=np.array([1.,0,0]); nh-=ah*(nh@ah); nh/=np.linalg.norm(nh); bh=np.cross(ah,nh)
    t=X@ah; w=X[t<np.quantile(t,0.02)].mean(0); ext=np.quantile(t,0.995)-t.min()
    loc=np.c_[(X-w)@ah,(X-w)@nh,(X-w)@bh]*(L/ext)
    if mirror: loc[:,2]*=-1; f=f[:,::-1]
    at=np.array(dirv,float); at/=np.linalg.norm(at); nt=np.array(palm,float); nt-=at*(nt@at); nt/=np.linalg.norm(nt)
    c,s=np.cos(roll),np.sin(roll); bt0=np.cross(at,nt); nt,bt=c*nt+s*bt0, -s*nt+c*bt0
    P=Wr+loc[:,[0]]*at+loc[:,[1]]*nt+loc[:,[2]]*bt
    return P,f
