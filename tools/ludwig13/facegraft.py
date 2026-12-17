import numpy as np
def antinous_lower(ycut=0.805, zmin=-0.035, xr=0.075):
    d=np.load('/tmp/fit/anthead.npz'); V=d['V']; F=d['F']
    M=(V-np.array([-2.89,7.43,-15.84]))*0.02326+np.array([-0.122,0.832,0.087])
    sel=(M[:,1]<ycut)&(M[:,2]>zmin)&(np.abs(M[:,0]+0.122)<xr)&(M[:,1]>0.69)
    keep=sel[F].all(1); F2=F[keep]; idx=np.unique(F2); rm=-np.ones(len(M),int); rm[idx]=np.arange(len(idx))
    return M[idx], rm[F2]
def beard_mask(v, ycut=0.805, zmin=-0.035, xr=0.085):
    a=(v[:,1]<ycut)&(v[:,1]>0.70)&(v[:,2]>zmin)&(v[:,2]<0.2)&(np.abs(v[:,0]+0.12)<xr)
    b=(v[:,1]<=0.70)&(v[:,1]>0.655)&(v[:,2]>0.0)&(v[:,2]<0.2)&(np.abs(v[:,0]+0.12)<0.055)
    return a|b
def gustav_face(cheek=None, s=0.5, zcut=0.116, y0=0.625, y1=0.985, xr=0.16, nose=(-0.12,0.795,0.089), dz=0.0):
    d=np.load('/tmp/hand/e1c14a399b6e414998e8fb153bdce77e/m.npz'); V=d['X'].astype(float); F=d['f']
    sel=(V[:,2]>zcut)&(V[:,1]>y0)&(V[:,1]<y1)&(np.abs(V[:,0])<xr)
    if cheek: sel&=~((np.abs(V[:,0])>cheek[0])&(V[:,1]<cheek[1]))
    keep=sel[F].all(1); F2=F[keep]; idx=np.unique(F2); rm=-np.ones(len(V),int); rm[idx]=np.arange(len(idx))
    M=(V[idx]-np.array([0,0.815,0.246]))*s+np.array(nose)+np.array([0,0,dz])
    return M, rm[F2]
def face_box(v, y0=0.69, y1=0.905, zmin=0.0, xr=0.078):
    return (v[:,1]>y0)&(v[:,1]<y1)&(v[:,2]>zmin)&(np.abs(v[:,0]+0.12)<xr)
