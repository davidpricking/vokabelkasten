import numpy as np,sys; sys.path.insert(0,'/tmp/fit')
from handpose import FW,LF,C0
UP=np.array([0,1.,0])
def tab(c,out,down,side,w=0.042,L=0.12,t=0.006,nu=8,nv=14):
    V=[];F=[]
    us=np.linspace(-1,1,nu); vs=np.linspace(0,1,nv)
    for s in (1,-1):
        for v in vs:
            for u in us:
                ww=w/2*(1-0.25*v)*(np.sqrt(max(0,1-max(0,(v-0.82)/0.18)**2)) if v>0.82 else 1)
                p=c+down*(L*v)+side*(u*ww)+out*(0.012*v**1.5)+out*(s*t/2)
                V.append(p)
    n=nu*nv
    for k,s in enumerate((0,n)):
        for j in range(nv-1):
            for i in range(nu-1):
                a=s+j*nu+i; b=a+1; cc=a+nu; d=cc+1
                F+= [[a,cc,b],[b,cc,d]] if k==0 else [[a,b,cc],[b,d,cc]]
    # Rand
    ring=[j*nu for j in range(nv)]+[ (nv-1)*nu+i for i in range(1,nu)]+[j*nu+nu-1 for j in range(nv-2,-1,-1)]+[i for i in range(nu-2,0,-1)]
    for i in range(len(ring)):
        a=ring[i]; b=ring[(i+1)%len(ring)]; F+=[[a,b,a+n],[b,b+n,a+n]]
    return np.array(V),np.array(F)
def skirt(y0=0.20,cF=-0.03,cL=0.05,rF=0.19,rL=0.21,n=17,amax=105,rows=2):
    Vs=[];Fs=[];o=0
    for r in range(rows):
        for k,a in enumerate(np.radians(np.linspace(-amax,amax,n)+(0 if r==0 else (2*amax/(n-1))/2))):
            if r==1 and k==n-1: continue
            out=np.cos(a)*FW+np.sin(a)*LF; out/=np.linalg.norm(out); side=np.cross(UP,out)
            c=C0+(cF+rF*np.cos(a))*FW+(cL+rL*np.sin(a))*LF+UP*(y0-0.035*r)+out*0.008*r
            V,F=tab(c,out,-UP*0.97+out*0.25,side,L=0.12 if r==0 else 0.11)
            Vs.append(V);Fs.append(F+o);o+=len(V)
    return np.concatenate(Vs),np.concatenate(Fs)
if __name__=='__main__':
    import json,boots2
    kw=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
    V,F=skirt(**kw); V=boots2.pushout(V,F,'/tmp/zs/a.npz',pad=0.006,it=6)
    np.savez('/tmp/boot/skirt.npz',X=V,f=F); print(V.shape)
