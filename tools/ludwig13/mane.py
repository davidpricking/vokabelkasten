import numpy as np
from addons import tube
from scipy.interpolate import CubicSpline
def frame():
    th,c=np.load('/tmp/fit/vplane.npy'); n=np.array([np.cos(th),0,-np.sin(th)]); dd=np.array([np.sin(th),0,np.cos(th)]); return c,n,dd
def to_local(P):
    c,n,dd=frame(); return c*n+P[:,[0]]*n+P[:,[1]]*np.array([0,1,0])+P[:,[2]]*dd
CZ=np.array([0.18,0.25,0.30,0.35,0.40,0.45,0.50,0.55,0.60,0.65,0.70])
CY=np.array([0.47,0.51,0.54,0.56,0.575,0.58,0.585,0.585,0.58,0.565,0.53])
def crest(HP,z):
    cy=np.interp(z,CZ,CY); q=HP[(np.abs(HP[:,2]-z)<0.008)&(HP[:,1]>cy-0.04)&(HP[:,1]<cy+0.03)&(HP[:,0]>-0.1)&(HP[:,0]<0.35)]
    return (np.median(q[:,0]) if len(q) else 0.08), cy
def surf(HP,z,ang,off,rmax=0.16):
    cx,cy=crest(HP,z); q=HP[(np.abs(HP[:,2]-z)<0.01)&(HP[:,1]>cy-0.26)&(HP[:,1]<cy+0.03)&(HP[:,0]>cx-0.2)&(HP[:,0]<cx+0.2)]
    cen=np.array([cx,cy-0.13])
    d=np.array([np.sin(ang),np.cos(ang)]); rel=q[:,:2]-cen; pr=rel@d; perp=np.abs(rel@np.array([-d[1],d[0]]))
    k=(perp<0.012)&(pr>0)&(pr<rmax)
    r=pr[k].max() if k.sum() else 0.09
    p=cen+d*(r+off); return np.array([p[0],p[1],z])
SNAP=None
def snap_init():
    global SNAP
    import trimesh
    from scipy.spatial import cKDTree
    d=np.load('/tmp/fit/n25pd1.npz'); m=trimesh.Trimesh(d['X'],d['f'],process=False)
    c,n,dd=frame(); pts,fi=trimesh.sample.sample_surface_even(m,600000); nr=m.face_normals[fi]
    H=np.c_[(pts-c*n)@n,pts[:,1],pts@dd]; N=np.c_[nr@n,nr[:,1],nr@dd]
    k=(H[:,2]>0.1)&(H[:,1]>0.15)&(H[:,1]<0.62)&(np.abs(H[:,0])<0.4); SNAP=(cKDTree(H[k]),H[k],N[k])
def mane(HP, z0=0.20, z1=0.68, n=30, side=1, seed=4, ns=3, sr=0.0075, length=0.26, fall=1.6, rl=0.012):
    rng=np.random.RandomState(seed); Vs=[];Fs=[];o=0
    zs=np.linspace(z0,z1,n)+rng.randn(n)*0.004
    for i,z in enumerate(zs):
        u=(z-z0)/(z1-z0); ln=length*(0.75+0.35*np.sin(np.pi*min(1,u*1.2)))*(0.9+0.2*rng.rand())
        p2=rng.rand()*6; C=[]
        m=24
        for j,t in enumerate(np.linspace(0,1,m)):
            ang=side*(-0.15+fall*t**0.8)
            zz=z-0.025*t+0.006*np.sin(t*6+p2)          # Locken fallen leicht nach hinten
            C.append(surf(HP,zz,ang,0.010+0.012*np.sin(np.pi*min(1,t*1.5))))
        C=np.array(C)
        if SNAP is None: snap_init()
        T_,H_,N_=SNAP; offs=np.array([0.010+0.012*np.sin(np.pi*min(1,t*1.5)) for t in np.linspace(0,1,len(C))])
        _,j_=T_.query(C,k=6); C=H_[j_].mean(1)+N_[j_].mean(1)*offs[:,None]
        from scipy.ndimage import uniform_filter1d
        C=uniform_filter1d(C,3,axis=0)
        # auf Laenge kuerzen
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; keep=d<=ln; C=C[keep] if keep.sum()>=4 else C[:4]
        L=len(C); tw=2.0+rng.rand()
        for k in range(ns):
            a0=2*np.pi*k/ns+rng.rand(); pts=[]
            for j in range(L):
                t=j/(L-1); tg=C[min(j+1,L-1)]-C[max(j-1,0)]; tg/=np.linalg.norm(tg)+1e-9
                a=np.cross(tg,[0,0,1.]); a/=np.linalg.norm(a)+1e-9; b=np.cross(tg,a)
                ang=a0+tw*2*np.pi*t; rad=(rl+0.004*np.sin(np.pi*t))*(1-0.5*t)
                pts.append(C[j]+rad*(np.cos(ang)*a+np.sin(ang)*b))
            rs=lambda t: sr*(1-0.7*t**1.5)+0.0007
            V,F=tube(pts,rs,rs,n_ring=8,n_len=40,seed=i*7+k,latv=(0,0,1.))
            Vs.append(V);Fs.append(F+o);o+=len(V)
    V=np.concatenate(Vs); return to_local(V),np.concatenate(Fs)
if __name__=='__main__':
    import sys,json
    HP=np.load('/tmp/boot/hP.npy'); kw=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
    V,F=mane(HP,**kw); np.savez('/tmp/boot/mane.npz',X=V,f=F); print(V.shape,F.shape)
