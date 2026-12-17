import numpy as np
from scipy.interpolate import CubicSpline
def px(p): return np.array([(p[0]-500)/500., (500-p[1])/500.])
CTRL=[(640,520),(650,480),(690,380),(730,290),(775,232),(815,300),(860,390)]   # neck base..poll..muzzle
I_POLL=4
def curve(pts,n=400):
    P=np.array([px(p) for p in pts]); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    cs=CubicSpline(d,P); s=np.linspace(0,d[-1],n); C=cs(s); T=cs(s,1); T/=np.linalg.norm(T,axis=1,keepdims=True)
    return s,C,T,d
def smooth(t,a,b): x=np.clip((t-a)/(b-a),0,1); return x*x*(3-2*x)
def bend(v,w,neck_deg,head_deg,neck_start=0.08,head_w=0.06):
    """v local (x,y,z); bend in (z,y) plane. neck_deg spread over neck, head_deg around poll."""
    s,C,T,d=curve(CTRL); L=s[-1]; sp=d[I_POLL]
    zy=v[:,[2,1]]
    # nearest param
    from scipy.spatial import cKDTree
    k=cKDTree(C).query(zy)[1]
    # extend: points beyond ends keep end param
    ang=np.radians(neck_deg)*smooth(s,neck_start,sp-0.02)+np.radians(head_deg)*smooth(s,sp-head_w,sp+head_w)
    # new tangents = rotate old (clockwise for positive = downwards for head-right)
    th=np.arctan2(T[:,1],T[:,0])-ang; Tn=np.c_[np.cos(th),np.sin(th)]
    ds=np.r_[0,np.diff(s)]; Cn=C[0]+np.cumsum(Tn*ds[:,None],0)
    a=-ang[k]; c,sn=np.cos(a),np.sin(a); off=zy-C[k]
    rot=np.c_[c*off[:,0]-sn*off[:,1], sn*off[:,0]+c*off[:,1]]
    new=Cn[k]+rot
    out=v.copy(); out[:,2]=v[:,2]+w*(new[:,0]-v[:,2]); out[:,1]=v[:,1]+w*(new[:,1]-v[:,1])
    return out
