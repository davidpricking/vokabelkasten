import numpy as np
from scipy.interpolate import CubicSpline
def tube(ctrl, rad_side, rad_lat, n_ring=40, n_len=120, strands=0.0, twist=0.0, seed=0, cap=True, latv=(1.,0,0)):
    """ctrl: list of (x,y,z); rad_side/rad_lat: functions of t in [0,1]"""
    P=np.array(ctrl,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    cs=CubicSpline(d,P); s=np.linspace(0,d[-1],n_len); C=cs(s); T=cs(s,1); T/=np.linalg.norm(T,axis=1,keepdims=True)
    lat=np.array(latv,float); rng=np.random.RandomState(seed); ph=rng.rand(8)*6.28
    V=[]
    for i,(c,tg) in enumerate(zip(C,T)):
        t=i/(n_len-1); a=lat-np.dot(lat,tg)*tg; a/=np.linalg.norm(a); b=np.cross(tg,a)
        th=np.linspace(0,2*np.pi,n_ring,endpoint=False)
        k=1+strands*(0.55*np.sin(11*th+twist*t*6+ph[0])+0.3*np.sin(17*th-twist*t*4+ph[1])+0.25*np.sin(5*th+t*9+ph[2]))
        V.append(c+ (rad_lat(t)*k*np.cos(th))[:,None]*a+(rad_side(t)*k*np.sin(th))[:,None]*b)
    V=np.concatenate(V); F=[]
    for i in range(n_len-1):
        for j in range(n_ring):
            a0=i*n_ring+j; a1=i*n_ring+(j+1)%n_ring; b0=a0+n_ring; b1=a1+n_ring
            F+= [[a0,a1,b0],[a1,b1,b0]]
    F=np.array(F)
    if cap:
        nv=len(V); V=np.r_[V,[C[0]],[C[-1]]]
        F=np.r_[F,[[nv,(j+1)%n_ring,j] for j in range(n_ring)],[[nv+1,(n_len-1)*n_ring+j,(n_len-1)*n_ring+(j+1)%n_ring] for j in range(n_ring)]]
    return V,F
def tail(root=(0.,0.0,-0.57), length_scale=1.0):
    r=np.array(root)
    ctrl=[r+np.array(p)*[1,length_scale,1] for p in [(0,0,0),(0,0.03,-0.07),(0,0.0,-0.13),(0,-0.1,-0.17),(0.005,-0.25,-0.175),(-0.005,-0.40,-0.165),(0.01,-0.52,-0.17),(0,-0.58,-0.175)]]
    tip=lambda t: np.clip((1-t)/0.28,0,1)**0.6
    rs=lambda t: (0.05+0.035*np.sin(np.pi*min(1,t*1.3))+0.012*t)*tip(t)*min(1,0.75+t*4)+0.004
    rl=lambda t: rs(t)*0.82
    return tube(ctrl,rs,rl,n_ring=64,n_len=200,strands=0.2,twist=1.5)
def stump(zc=-0.08, xc=0.0, top=-0.30, bottom=-0.97, r=0.075):
    ctrl=[(xc,bottom,zc+0.005),(xc+0.003,(bottom+top)/2,zc),(xc,top,zc-0.01)]
    rs=lambda t: r*(1.0+0.6*max(0,1-t*5)**2)
    V,F=tube(ctrl,rs,rs,n_ring=48,n_len=60,strands=0.10,twist=0.2,seed=3)
    return V,F
def tail_scan(root=(0.,0.0,-0.57), drop=0.84, back=0.0, src='/tmp/boot/tailcrop.npz', side=1.0, ycut=None, dock=0.3, taper=0.5, fwd=0.07, lift=0.03, wscale=1.0):
    """Schweif aus dem Scan 'Louis XIV a Versailles' (pattarrian, Sketchfab, CC BY 4.0)."""
    d=np.load(src); X=d['X'].astype(float); F=d['f']
    if ycut:
        k=X[:,1]<ycut; F=F[k[F].all(1)]
    top=min(X[:,1].max(),ycut or 1e9); bot=X[:,1].min(); s=drop/(top-bot)
    q=X[X[:,1]>top-3]; xr=q[:,0].min(); zc=(X[:,2].min()+X[:,2].max())/2
    V=np.c_[(X[:,2]-zc)*s*side, (X[:,1]-top)*s, -(X[:,0]-xr)*s-back]
    V[:,0]*=wscale; V[:,2]=np.median(V[:,2])+(V[:,2]-np.median(V[:,2]))*wscale
    t=np.clip(-V[:,1]/drop,0,1); u=np.clip(t/dock,0,1); sm=u*u*(3-2*u)
    zc2=np.median(V[:,2])
    V[:,0]*=taper+(1-taper)*sm
    V[:,2]=zc2+(V[:,2]-zc2)*(taper+(1-taper)*sm)+fwd*(1-sm)**2
    V[:,1]+=lift*(1-sm)**2
    return V+np.array(root),F
