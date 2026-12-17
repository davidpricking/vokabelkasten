import numpy as np
from rig import J
names=[j[0] for j in J]
def rhand(x, W, piv, twist=170., rho=0.034, rho_idx=0.12, n0=0.012):
    """x: original-pose vertices (first part). Curl middle/ring/little toward palm, then supinate forearm."""
    el=piv[names.index('r_unterarm')]; ai=np.nonzero(W[names.index('r_arm')]>0.5)[0]
    tip=np.array([-0.5,0.543,0.689]); ax=(tip-el)/np.linalg.norm(tip-el)
    a=x[ai]; t=(a-el)@ax
    wa=np.array([-0.96,-0.01,-0.29]); wa-=ax*(wa@ax); wa/=np.linalg.norm(wa); na=np.cross(ax,wa)
    c=a[t>0.25].mean(0); w=(a-c)@wa; nn=(a-c)@na
    tk=0.312; s=t-tk
    out=a.copy()
    def bend(rh):
        th=np.clip(np.clip(s,0,None)/rh,0,2.2); rr=rh-(nn-n0)
        ns=np.where(s>0, rr*np.sin(th), s); nnn=np.where(s>0, rh-rr*np.cos(th)+n0, nn)
        return a + ax*(ns-s)[:,None] + na*(nnn-nn)[:,None]
    b3=bend(rho); bi=bend(rho_idx)
    g=np.clip((w+0.012)/0.012,0,1); g=g*g*(3-2*g)              # 0 Zeigefinger/Daumen, 1 Mittel/Ring/Klein
    thumb=w<-0.038
    out=bi*(1-g)[:,None]+b3*g[:,None]; out[thumb]=a[thumb]
    # Unterarm drehen (Handfläche nach oben)
    u=np.clip((t-0.04)/0.22,0,1); u=u*u*(3-2*u); ang=np.radians(twist)*u
    p=out-el; pa=(p@ax)[:,None]*ax; pr=p-pa; cr=np.cross(ax,pr)
    out=el+pa+pr*np.cos(ang)[:,None]+cr*np.sin(ang)[:,None]
    x=x.copy(); x[ai]=a+(out-a)*np.clip(W[names.index('r_arm')][ai]*2-1,0,1)[:,None]
    return x
A=np.radians(24); FW=np.array([np.sin(A),0,np.cos(A)]); LF=np.array([np.cos(A),0,-np.sin(A)]); C0=np.array([-0.11,0,-0.03]); UP=np.array([0,1.,0])
def R(F,L,Y): return C0+F*FW+L*LF+Y*UP
def larm_mask(v, rider):
    P=v-C0; F=P@FW; L=P@LF; Y=P[:,1]
    return rider&(L>0.235)&(F>-0.17)&(F<0.06)&(Y>0.16)&(Y<0.352)
def larm_geo(nofist=False):
    import addons
    E=R(0.03,0.30,0.40); Wr=R(0.15,0.13,0.505); Fi=R(0.17,0.045,0.525)
    ctrl=[R(-0.06,0.30,0.43),R(-0.02,0.305,0.41),E,(E+Wr)/2+FW*0.035,Wr]
    fa=lambda t: 0.050-0.016*t+0.007*np.exp(-((t-0.86)/0.045)**2)-0.004*np.exp(-((t-0.95)/0.03)**2)
    V1,F1=addons.tube(ctrl,fa,lambda t:fa(t)*0.85,n_ring=48,n_len=90,strands=0.09,twist=1.2,seed=11,latv=(0,1,0))
    # Faust: dicker Körper in Verlängerung des Unterarms
    d=(Fi-Wr)/np.linalg.norm(Fi-Wr)
    fc=[Wr-d*0.01,Wr+d*0.03,Fi,Fi+d*0.035]
    fr=lambda t: 0.038+0.02*np.sin(np.pi*min(1,t*1.1))
    V2,F2=addons.tube(fc,lambda t:fr(t)*1.0,lambda t:fr(t)*0.85,n_ring=40,n_len=40,latv=(0,1,0))
    # Fingerknöchel vorn (4 kleine Wülste) und Daumen oben
    parts=[(V1,F1),(V2,F2)]
    if nofist: parts=[(V1,F1)]
    for k in ([] if nofist else range(4)):
        p=Fi+d*(-0.02+0.017*k)+FW*0.035+UP*0.0
        q=p+UP*(-0.03)+FW*0.005
        parts.append(addons.tube([p+UP*0.012,p,q],lambda t:0.012,lambda t:0.012,n_ring=16,n_len=10,latv=(1,0,0)))
    th=[Wr+d*0.02+UP*0.035,Wr+d*0.045+UP*0.045+FW*0.02,Fi+d*0.01+UP*0.035+FW*0.03]
    if not nofist: parts.append(addons.tube(th,lambda t:0.014-0.003*t,lambda t:0.012-0.003*t,n_ring=16,n_len=16,latv=(1,0,0)))
    # Mantelbahn, die vom linken Arm herabhängt
    V=[];Fs=[];o=0
    for v,f in parts: V.append(v); Fs.append(f+o); o+=len(v)
    return np.concatenate(V),np.concatenate(Fs)
def collar(cf=0.0, cl=-0.01, yb=0.676, yf=0.615, af=0.080, ab=0.112, al=0.112, rb=0.018, rf=0.008, gap=0.55, seed=3):
    """Mantelrolle um den Halsansatz, vorn offen, Enden laufen in die Brust (Rahmen des Reiters, W=0)."""
    from addons import tube
    ph=np.linspace(gap,2*np.pi-gap,40)            # 0 = vorn (+F), pi/2 = links (+L)
    pts=[]
    for p in ph:
        c=np.cos(p); s_=np.sin(p)
        F=cf+c*(af if c>0 else ab); L=cl+s_*al
        y=yb+(yf-yb)*max(0,c)**1.3+0.005*np.sin(3*p+0.7)
        pts.append(R(F-0.01*max(0,c)**2,L,y))
    def rad(t):
        p=gap+(2*np.pi-2*gap)*t; c=np.cos(p); w=max(0,c)**1.0
        e=min(1,min(t,1-t)/0.08)
        return (rb*(1-w)+rf*w)*(1+0.15*np.sin(5*p+1.3))*(1.12 if np.sin(p)>0.3 else 1.0)*(0.3+0.7*e)
    V,F=tube(pts,rad,lambda t: rad(t)*1.35,n_ring=20,n_len=150,strands=0.22,twist=2.5,seed=seed,cap=True,latv=(0,1.,0))
    return V,F

def drape(nu=90, nv=110, u0=-1.7, u1=1.25, th=0.007, seed=4):
    """Mantelbahn über dem linken Oberarm: dünnes Tuch mit Falten, Saum unten spitz zulaufend."""
    rng=np.random.RandomState(seed); ph=rng.rand(4)*6.28
    C0_=R(-0.04,0.255,0.62); C1_=R(0.0,0.285,0.17)
    us=np.linspace(u0,u1,nu); vs=np.linspace(0,1,nv)
    def surf(off):
        P=np.zeros((nu,nv,3))
        for i,u in enumerate(us):
            vend=1-0.28*(abs(u-(-0.2))/1.5)**1.3
            for j,v in enumerate(vs):
                vv=v*vend; c=C0_+(C1_-C0_)*vv
                r=0.075+0.045*vv
                fold=(0.005+0.028*vv)*(np.sin(5.5*u+ph[0]+2*vv)+0.45*np.sin(10*u+ph[1]))
                dirv=np.cos(u)*LF+np.sin(u)*FW
                top=min(1,v*6)   # oben eng anliegend an der Schulter
                P[i,j]=c+dirv*(r*(0.75+0.25*top)+fold*top+off)
        return P
    A=surf(0.0); B=surf(-th)
    V=np.r_[A.reshape(-1,3),B.reshape(-1,3)]; n=nu*nv; F=[]
    idx=lambda i,j,l: l*n+i*nv+j
    for i in range(nu-1):
        for j in range(nv-1):
            a,b,c,d=idx(i,j,0),idx(i+1,j,0),idx(i,j+1,0),idx(i+1,j+1,0); F+=[[a,c,b],[b,c,d]]
            a,b,c,d=idx(i,j,1),idx(i+1,j,1),idx(i,j+1,1),idx(i+1,j+1,1); F+=[[a,b,c],[b,d,c]]
    for i in range(nu-1):
        for j in (0,nv-1):
            a,b,c,d=idx(i,j,0),idx(i+1,j,0),idx(i,j,1),idx(i+1,j,1); F+=[[a,b,c],[b,d,c]] if j else [[a,c,b],[b,c,d]]
    for j in range(nv-1):
        for i in (0,nu-1):
            a,b,c,d=idx(i,j,0),idx(i,j+1,0),idx(i,j,1),idx(i,j+1,1); F+=[[a,b,c],[b,d,c]] if not i else [[a,c,b],[b,c,d]]
    return V,np.array(F)
def boots(vr, y0=-0.43, y1=-0.07, cuff=0.09, seed=5):
    """Reiterstiefel mit Stulpe: Röhre um den Unterschenkel, oben weiter Trichter (Rahmen des Reiters)."""
    from addons import tube
    P=vr-C0; F=P@FW; L=P@LF; Y=P[:,1]; out=[]
    for side in (1,-1):
        ys=np.linspace(y0,y1,14); C=[];Rr=[]
        for y in ys:
            m=(np.abs(Y-y)<0.015)&(side*L>0.12)&(F>0.0)
            q=vr[m]; c=np.median(q,0); C.append(c); Rr.append(np.percentile(np.linalg.norm((q-c)*[1,0,1],axis=1),90))
        C=np.array(C); Rr=np.array(Rr)
        from scipy.ndimage import uniform_filter1d
        C=uniform_filter1d(C,3,axis=0); Rr=uniform_filter1d(Rr,5)+0.008
        Rr=np.maximum(Rr,np.median(Rr)*0.9)
        top=C[-1]; dirv=(C[-1]-C[-3]); dirv/=np.linalg.norm(dirv)
        ext=[top+dirv*cuff*k for k in (0.35,0.7,1.0)]
        CC=np.r_[C,ext]; n=len(CC)
        def rad(t):
            i=t*(n-1); 
            if i<=len(C)-1: return float(np.interp(i,np.arange(len(C)),Rr))
            k=(i-(len(C)-1))/3; return float(Rr[-1]*(1+0.75*k**0.8))
        V,Fc=tube(list(CC),rad,rad,n_ring=36,n_len=70,strands=0.05,twist=1,seed=seed,cap=False,latv=tuple(FW))
        out.append((V,Fc))
    V=np.r_[out[0][0],out[1][0]]; Fc=np.r_[out[0][1],out[1][1]+len(out[0][0])]
    return V,Fc
def boots2(vr,**k):
    import numpy as np; return np.zeros((0,3)),np.zeros((0,3),int)
