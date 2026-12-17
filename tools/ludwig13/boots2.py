import numpy as np
from handpose import C0,FW,LF
UP=np.array([0,1.,0])
BOOT='/tmp/hand/c95b86db6f4f4da1bd23d57c1a010a20/m.npz'
def comps(X,f):
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    n=len(X);A=sp.coo_matrix((np.ones(len(f)*3),(np.r_[f[:,0],f[:,1],f[:,2]],np.r_[f[:,1],f[:,2],f[:,0]])),(n,n))
    return connected_components(A)[1]
def frame(a,b):
    a=a/np.linalg.norm(a); b=b-a*(a@b); b/=np.linalg.norm(b); return np.c_[a,b,np.cross(a,b)]
def unit(x): return x/np.linalg.norm(x)
def leg(vr,side,ya):
    P=vr-C0; L=P@LF; Y=P[:,1]; m=side*L>0.12
    C=[];R=[]
    ys=np.linspace(ya+0.05,-0.06,12)
    for y in ys:
        q=vr[m&(np.abs(Y-y)<0.012)]; C.append(np.median(q,0))
    C=np.array(C); c0=C.mean(0); u,s,vt=np.linalg.svd(C-c0); ax=vt[0]*np.sign(vt[0][1])
    t=(ya-(c0-C0)[1])/ax[1]; A=c0+t*ax
    K=c0+((-0.03-(c0-C0)[1])/ax[1])*ax
    ft=vr[m&(Y<ya-0.01)]
    d=(ft-A); d=d-np.outer(d@ax,ax)*0.0; T=ft[np.argmax(np.linalg.norm(ft-A,axis=1)*((ft-A)@FW>0))]
    # leg radius profile along axis
    pts=vr[m&(Y>ya)&(Y<-0.02)]; h=(pts-A)@ax; r=np.linalg.norm((pts-A)-np.outer(h,ax),axis=1)
    hb=np.linspace(0,np.linalg.norm(K-A),12); rp=[]
    for i in range(len(hb)):
        k=np.abs(h-hb[i])<0.02; rp.append(np.percentile(r[k],92) if k.sum()>10 else np.nan)
    rp=np.array(rp); rp=np.where(np.isnan(rp),np.nanmedian(rp),rp)
    sole=ft[np.argmin((ft-A)@ax)]
    fw_=ft[(ft-A)@unit(T-A)>0.03]; lat=np.cross(ax,unit(T-A)); fwid=np.percentile(np.abs((fw_-A)@unit(lat)),95)
    return A,K,T,ax,hb,rp,sole,fwid
def boots2(vr,ya=(-0.42,-0.45),pad=0.007,cuff=0.075,flare=1.45,cdrop=0.12,footw=0,htop=1.0,**kw):
    d=np.load(BOOT); X=d['X'].astype(float); f=d['f']; lab=comps(X,f)
    out=[];off=0
    for side,yA in ((1,ya[0]),(-1,ya[1])):
        A,K,T,ax,hb,rp,sole,fwid=leg(vr,side,yA)
        sx=1 if side==1 else -1
        keep=np.zeros(len(X),bool)
        for c in np.unique(lab):
            mm=lab==c; xc=X[mm]
            if sx*xc[:,0].mean()<0: continue
            if xc[:,1].min()>40: continue   # Oberteil, Riemen, Schnalle weg
            keep|=mm
        fm=keep[f].all(1); ff=f[fm]; idx=np.nonzero(keep)[0]; mp=-np.ones(len(X),int); mp[idx]=np.arange(len(idx)); B=X[idx]; ff=mp[ff]
        # Stiefel-Landmarken
        sh=B[(B[:,1]>14)&(B[:,1]<40)]; cz=np.c_[sh[:,0],sh[:,2]]
        def bc(y0,y1):
            q=B[(B[:,1]>y0)&(B[:,1]<y1)&(B[:,2]<3.5)]; return np.array([(q[:,0].min()+q[:,0].max())/2,(y0+y1)/2,(q[:,2].min()+q[:,2].max())/2])
        Ab=bc(10,12); Kb=bc(38,40)
        Tb=B[np.argmax(B[:,2])]; Tb=np.array([Ab[0],Tb[1],Tb[2]])
        sb=unit(Kb-Ab); tb=unit(Tb-Ab)
        s=ax; t=unit(T-A)
        Rs=frame(s,t)@frame(sb,tb).T
        Rf=frame(t,s)@frame(tb,sb).T
        P=B-Ab; hB=P@sb
        Lb=np.linalg.norm(Kb-Ab); Ll=np.linalg.norm(K-A)
        # Radius des Stiefels je Hoehe
        rB=np.linalg.norm(P-np.outer(hB,sb),axis=1)
        hq=np.linspace(0,Lb,12); rb=np.array([np.percentile(rB[np.abs(hB-q)<2.5],92) for q in hq])
        sc=np.interp(np.maximum(hB,hq[1])/Lb,hq/Lb,(rp+pad)/rb*1.0); sc=np.maximum(sc,1e-3)
        V1=A+(np.outer(hB*Ll/Lb,s)+(P-np.outer(hB,sb))@Rs.T*sc[:,None])
        # Fuss
        tl=P@tb; Ltb=np.linalg.norm(Tb-Ab); Ltl=np.linalg.norm(T-A)*1.0
        latb=np.cross(sb,tb); lat_w=np.percentile(np.abs(P[tl>3]@latb),95)
        vb=P-np.outer(tl,tb)-np.outer(P@latb,latb)
        hs=1.0; hl=Ltl/Ltb
        V2=A+np.outer(tl*Ltl/Ltb,t)+np.outer((P@latb)*(fwid+pad)/lat_w,np.cross(s,t)*0+unit(np.cross(s,t)) if False else Rf@latb)+(vb@Rf.T)*(hl/hs)
        w=np.ones(len(hB)) if footw<=0 else np.clip((hB-(-5))/(16.0),0,1); w=w*w*(3-2*w)
        V=w[:,None]*V1+(1-w[:,None])*V2
        # Stulpe: Trichter ueber dem oberen Rand
        top=hB>Lb*0.995
        if htop<1:
            kk=hB<=htop*Lb; ff=ff[kk[ff].all(1)]
        out.append((V,ff))
        # Trichter
        ring_n=48; nl=10; th=np.linspace(0,2*np.pi,ring_n,endpoint=False)
        e1=unit(np.cross(s,np.cross(t,s))); e2=np.cross(s,e1)
        r0=(np.interp(Ll-cdrop,hb,rp)+pad)*1.08; Vt=[];Ft=[]
        for i in range(nl+1):
            k=i/nl; r=r0*(1+(flare-1)*k**1.3); hh=Ll-cdrop+cuff*k
            tilt=0.035*k**2  # vorn etwas hoeher
            for a in th:
                dirr=np.cos(a)*e1+np.sin(a)*e2
                Vt.append(A+s*(hh+tilt*np.cos(a))+dirr*r)
        Vt=np.array(Vt)
        # Wulst am Rand
        for i in range(nl):
            for j in range(ring_n):
                a=i*ring_n+j; b=i*ring_n+(j+1)%ring_n; Ft+= [[a,b,a+ring_n],[b,b+ring_n,a+ring_n]]
        Ft=np.array(Ft)
        Vo=Vt.copy(); n_=len(Vt)
        # Dicke: zweite Schale innen
        cen=A+np.outer(((Vt-A)@s),s); nrm=(Vt-cen); nrm/=np.linalg.norm(nrm,axis=1)[:,None]
        Vi=Vt-nrm*0.004
        Fi=Ft[:,::-1]+n_
        rim=[];
        for j in range(ring_n):
            a=nl*ring_n+j; b=nl*ring_n+(j+1)%ring_n; rim+=[[a,a+n_,b],[b,a+n_,b+n_]]
        out.append((np.r_[Vt,Vi],np.r_[Ft,Fi,np.array(rim)]))
    Vs=[];Fs=[];o=0
    for V,F in out: Vs.append(V);Fs.append(F+o);o+=len(V)
    return np.concatenate(Vs),np.concatenate(Fs)

def pushout(V,F,base,pad=0.014,it=10):
    import trimesh
    from scipy.spatial import cKDTree
    d=np.load(base); X=d['X']; f=d['f']
    lo=V.min(0)-0.08; hi=V.max(0)+0.08; fm=((X[f]>lo)&(X[f]<hi)).all(2).all(1)
    m=trimesh.Trimesh(X,f[fm],process=False)
    pts,fi=trimesh.sample.sample_surface_even(m,400000); nrm=m.face_normals[fi]
    T=cKDTree(pts)
    # Nachbarschaft des Stiefels
    import scipy.sparse as sp
    n=len(V); _,nb=cKDTree(V).query(V,k=16); A=sp.coo_matrix((np.ones(n*16),(np.repeat(np.arange(n),16),nb.ravel())),(n,n)).tocsr(); A=((A+A.T)>0).astype(float)
    deg=np.asarray(A.sum(1)).ravel()+1e-9
    D=np.zeros_like(V)
    for k in range(it):
        P=V+D; dist,j=T.query(P,k=8); q=pts[j]; nn=nrm[j]
        sd=np.einsum('ijk,ijk->ij',P[:,None]-q,nn); w=1/(dist+1e-4); s_=(sd*w).sum(1)/w.sum(1); nv=(nn*w[...,None]).sum(1); nv/=np.linalg.norm(nv,axis=1)[:,None]
        push=np.where(s_<pad,(pad-s_),0)[:,None]*nv
        D=D+push
        for _ in range(6): D=0.5*D+0.5*(A@D)/deg[:,None]
        if k<it-1:
            P=V+D
            for _ in range(3): P=0.5*P+0.5*(A@P)/deg[:,None]
            D=P-V
    print('push mean',np.linalg.norm(D,axis=1).mean().round(4),'max',np.linalg.norm(D,axis=1).max().round(4))
    return V+D
