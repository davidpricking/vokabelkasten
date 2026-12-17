import numpy as np
from addons import tube
from scipy.spatial import cKDTree
def _frame():
    th,c=np.load('/tmp/fit/vplane.npy'); n=np.array([np.cos(th),0,-np.sin(th)]); dd=np.array([np.sin(th),0,np.cos(th)]); return n,dd
def ring(c,axis,R=0.014,r=0.0028,nu=36,nv=10):
    axis=axis/np.linalg.norm(axis); a=np.cross(axis,[0,1,0]); 
    if np.linalg.norm(a)<1e-3: a=np.cross(axis,[1,0,0])
    a/=np.linalg.norm(a); b=np.cross(axis,a)
    V=[];F=[]
    for i in range(nu):
        u=2*np.pi*i/nu; cu=c+R*(np.cos(u)*a+np.sin(u)*b); ru=np.cos(u)*a+np.sin(u)*b
        for j in range(nv):
            v=2*np.pi*j/nv; V.append(cu+r*(np.cos(v)*ru+np.sin(v)*axis))
    for i in range(nu):
        for j in range(nv):
            p=i*nv+j; q=((i+1)%nu)*nv+j; p1=i*nv+(j+1)%nv; q1=((i+1)%nu)*nv+(j+1)%nv
            F+=[[p,q,p1],[q,q1,p1]]
    return np.array(V),np.array(F)
def corner(H,side,back=0.07,up=0.04):
    n,dd=_frame(); y0=H[:,1].min(); front=np.percentile(H[H[:,1]<y0+0.05]@dd,99)
    s=H[(abs(H@dd-(front-back))<0.012)&(abs(H[:,1]-(y0+up))<0.012)]
    k=(s@n).argmax() if side>0 else (s@n).argmin(); return s[k]
def push_out(P,T,cl):
    kd=cKDTree(T)
    for _ in range(30):
        d,i=kd.query(P); bad=d<cl
        if not bad.any(): break
        dirv=P[bad]-T[i[bad]]; dirv/=np.linalg.norm(dirv,axis=1,keepdims=True)+1e-9
        P[bad]+=dirv*(cl-d[bad])[:,None]*1.05
    return P
def build(H,N,back=0.07,up=0.04,fist=(0.21,0.10,0.52),sag=0.05,w=0.0065,t=0.0022,cl=0.010,ringR=0.013):
    import handpose
    n,dd=_frame(); T=np.r_[H,N]; Vs=[];Fs=[];off=0
    fi=handpose.R(*fist)
    for side in (1,-1):
        c=corner(H,side,back,up); out=n*side
        rc=c+out*0.006
        V,F=ring(rc,out,R=ringR); Vs.append(V);Fs.append(F+off);off+=len(V)
        st=rc+out*0.003-dd*0.0+np.array([0,ringR,0])*0
        # Zügel: vom Ring über die Halsseite zur Faust
        ks=np.linspace(0,1,70)
        ctrl=np.array([st*(1-k)+fi*k+np.array([0,-sag*np.sin(np.pi*k),0])+out*0.04*np.sin(np.pi*k) for k in ks])
        from scipy.ndimage import gaussian_filter1d
        for it in range(12):
            ctrl[2:-3]=push_out(ctrl[2:-3].copy(),T,cl+0.004)
            sm=gaussian_filter1d(ctrl,2,axis=0,mode='nearest'); ctrl[2:-3]=sm[2:-3]
        ctrl[2:-3]=push_out(ctrl[2:-3].copy(),T,cl+0.004)
        V,F=tube(list(ctrl),lambda s:t,lambda s:w,n_ring=10,n_len=90,latv=tuple(out))
        V=np.array(V)
        # Mitte des Bandes ebenfalls abstoßen (glatt)
        Vs.append(V);Fs.append(F+off);off+=len(V)
    return np.concatenate(Vs),np.concatenate(Fs)
