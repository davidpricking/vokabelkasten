import numpy as np
from addons import tube
CX,CY,CZ=-0.12,0.835,-0.02
PH0=72
def locks(n=70, seed=5):
    rng=np.random.RandomState(seed); Vs=[];Fs=[];off=0
    phis=np.linspace(np.radians(PH0),np.radians(360-PH0),n)+rng.randn(n)*0.025
    for i,ph in enumerate(phis):
        out=np.array([np.sin(ph),0,np.cos(ph)]); tang=np.array([np.cos(ph),0,-np.sin(ph)])
        back=np.cos(ph)<-0.3
        r0=0.083+0.008*rng.rand(); y0=0.835+0.02*rng.rand()+(0.03 if back else 0)
        side=abs(np.sin(ph))>0.8
        ln=0.15+0.05*rng.rand()+(0.03 if back else 0)
        wav=0.010+0.006*rng.rand(); ph2=rng.rand()*6
        pts=[]
        for t in np.linspace(0,1,8):
            rr=r0+0.012*np.sin(min(1,t*2.5)*np.pi/2)+0.004*t+0.007*np.sin(t*10+ph2*1.3)
            y=y0-ln*t
            p=np.array([CX,0,CZ])+out*rr+tang*wav*np.sin(t*8+ph2)
            if t>0.85: p=p+out*0.012*(t-0.85)/0.15
            p[1]=y; pts.append(p)
        a=0.015+0.006*rng.rand()
        rl=lambda t,a=a: a*0.55*(0.8+0.4*np.sin(np.pi*min(1,t*1.2+0.1)))*(1-0.7*max(0,(t-0.82)/0.18))
        rs=lambda t,a=a: a*(0.8+0.4*np.sin(np.pi*min(1,t*1.2+0.1)))*(1-0.7*max(0,(t-0.82)/0.18))
        V,F=tube(pts,rl,rs,n_ring=16,n_len=56,strands=0.06,twist=3,seed=i,latv=out)
        Vs.append(V);Fs.append(F+off);off+=len(V)
    return np.concatenate(Vs),np.concatenate(Fs)
def leaf(c,dirv,up,L=0.03,Wd=0.011,T=0.004,nu=10,nv=6):
    dirv=dirv/np.linalg.norm(dirv); side=np.cross(up,dirv); side/=np.linalg.norm(side); nrm=np.cross(dirv,side)
    V=[];F=[]
    us=np.linspace(0,1,nu); vs=np.linspace(-1,1,nv)
    for s in (1,-1):
        for u in us:
            w=Wd*np.sin(np.pi*u)**0.8
            for vv in vs:
                p=c+dirv*(u*L)+side*(vv*w)+nrm*(s*T*(1-vv*vv)*np.sin(np.pi*u)+0.004*np.sin(np.pi*u))
                V.append(p)
    V=np.array(V); n=nu*nv
    for s in range(2):
        o=s*n
        for i in range(nu-1):
            for j in range(nv-1):
                a=o+i*nv+j; b=a+1; c_=a+nv; d=c_+1
                F+= [[a,c_,b],[b,c_,d]] if s==0 else [[a,b,c_],[b,d,c_]]
    return V,np.array(F)
def wreath(nl=34, seed=7):
    rng=np.random.RandomState(seed); Vs=[];Fs=[];off=0
    for row in (0,1):
        for i in range(nl):
            ph=2*np.pi*i/nl+row*np.pi/nl
            out=np.array([np.sin(ph),0,np.cos(ph)])
            y=0.895-0.02*np.cos(ph)+0.01*row
            r=0.087+0.004*row-0.006*max(0,-np.cos(ph))
            c=np.array([CX,y,CZ])+out*r
            tang=np.array([np.cos(ph),0,-np.sin(ph)])*(1 if row==0 else -1)
            dirv=tang+np.array([0,0.15,0])-out*0.05; up=out
            V,F=leaf(c,dirv,up,L=0.03+0.005*rng.rand(),Wd=0.011,T=0.0035)
            Vs.append(V);Fs.append(F+off);off+=len(V)
    return np.concatenate(Vs),np.concatenate(Fs)
def mustache():
    Vs=[];Fs=[];off=0
    for s in (1,-1):
        pts=[(CX+s*0.001,0.777,0.082),(CX+s*0.012,0.775,0.080),(CX+s*0.024,0.777,0.074),(CX+s*0.032,0.781,0.068),(CX+s*0.037,0.788,0.064)]
        rl=lambda t: 0.0042*(1-0.80*t**0.8)+0.0006
        rs=lambda t: 0.0028*(1-0.75*t**0.8)+0.0006
        V,F=tube(pts,rs,rl,n_ring=14,n_len=36,strands=0.12,twist=2,latv=(0,1.,0))
        Vs.append(V);Fs.append(F+off);off+=len(V)
    pts=[(CX,0.757,0.080),(CX,0.748,0.083),(CX,0.738,0.083),(CX,0.731,0.081)]
    rl=lambda t: 0.0068*(1-0.8*t**1.5)+0.0008
    rs=lambda t: 0.0042*(1-0.8*t**1.5)+0.0008
    V,F=tube(pts,rs,rl,n_ring=14,n_len=30,strands=0.2,twist=1.5,latv=(1.,0,0))
    Vs.append(V);Fs.append(F+off)
    return np.concatenate(Vs),np.concatenate(Fs)
def locks2(n=56, seed=9, ph0=68, ns=3, sr=0.0058):
    """Locken als Bündel aus ns gedrehten Strähnen (wie modellierte Barocklocken)."""
    rng=np.random.RandomState(seed); Vs=[];Fs=[];off=0
    phis=np.linspace(np.radians(ph0),np.radians(360-ph0),n)+rng.randn(n)*0.03
    for i,ph in enumerate(phis):
        out=np.array([np.sin(ph),0,np.cos(ph)]); tang=np.array([np.cos(ph),0,-np.sin(ph)])
        back=np.cos(ph)<-0.3; front=np.cos(ph)>0.2
        r0=0.080+0.006*rng.rand(); y0=0.86+0.02*rng.rand()+(0.02 if back else 0)
        ln=(0.17 if front else 0.20)+0.05*rng.rand()
        wav=0.008+0.005*rng.rand(); p2=rng.rand()*6
        C=[]
        for t in np.linspace(0,1,40):
            rr=r0+0.016*np.sin(min(1,t*2.2)*np.pi/2)+0.012*t+0.006*np.sin(t*9+p2)
            p=np.array([CX,0,CZ])+out*rr+tang*wav*np.sin(t*7+p2); p[1]=y0-ln*t; C.append(p)
        C=np.array(C)
        tw=2.2+rng.rand()
        for k in range(ns):
            a0=2*np.pi*k/ns+rng.rand()
            pts=[]
            for j,t in enumerate(np.linspace(0,1,40)):
                ang=a0+tw*2*np.pi*t; rad=(0.0075+0.003*np.sin(np.pi*t))*(1-0.6*t)
                pts.append(C[j]+rad*(np.cos(ang)*tang+np.sin(ang)*out))
            rs=lambda t: sr*(1-0.75*t**1.5)+0.0007
            V,F=tube(pts,rs,rs,n_ring=8,n_len=48,seed=i*7+k,latv=out)
            Vs.append(V);Fs.append(F+off);off+=len(V)
    return np.concatenate(Vs),np.concatenate(Fs)
