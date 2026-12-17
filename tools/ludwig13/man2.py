import numpy as np, json, sys
sys.path.insert(0,'/tmp/fit'); from common import place; from rig import J
from scipy.spatial.transform import Rotation as Rot
RES=sys.argv[3] if len(sys.argv)>3 else ''
d=np.load('rigfull.npz' if RES=='full' else 'rig60.npz'); v=d['v']; W=d['W']; piv=d['piv']; f=d['f']; names=[j[0] for j in J]
cfg=json.load(open(sys.argv[1]))
def hframe(p):
    th,c=np.load('vplane.npy'); n=np.array([np.cos(th),0,-np.sin(th)]); dd=np.array([np.sin(th),0,np.cos(th)])
    return c*n + p[:,[0]]*n + p[:,[1]]*np.array([0,1,0]) + p[:,[2]]*dd
if 'face' in cfg:
    import facegraft
    fc=cfg['face']; b=facegraft.beard_mask(v,**fc.get('mask',{})); rmf=b[f].any(1)
    SEAM=np.unique(f[rmf][~b[f[rmf]]]); f=f[~rmf]
    A,AF=facegraft.antinous_lower(**fc.get('graft',{}))
    if fc.get('nograft'): A=np.zeros((0,3)); AF=np.zeros((0,3),int)
    if 'blend' in fc:
        from scipy.spatial import cKDTree as _K
        yc=fc.get('graft',{}).get('ycut',0.805); bw=fc['blend']
        top=(~b)&(v[:,1]>yc)&(v[:,1]<yc+0.012)&(v[:,2]>0.0)&(np.abs(v[:,0]+0.12)<0.085)
        edge=(A[:,1]>yc-0.006)
        T=v[top]; nn_=_K(T[:,[0,2]]*[1,0.3]).query(A[edge][:,[0,2]]*[1,0.3])[1]
        dz=T[nn_,2]-A[edge,2]; xs=A[edge,0]
        o=np.argsort(xs); from scipy.ndimage import uniform_filter1d; dzs=uniform_filter1d(dz[o],15)
        dzi=np.interp(A[:,0],xs[o],dzs)
        w=np.clip((A[:,1]-(yc-bw))/bw,0,1); w=w*w*(3-2*w)
        print('blend dz mean',dz.mean().round(4),'max',np.abs(dz).max().round(4))
        A=A.copy(); A[:,2]+=dzi*w
    from scipy.spatial import cKDTree
    nn=cKDTree(v[~b]).query(A)[1]; src=np.nonzero(~b)[0][nn]
    W=np.concatenate([W,W[:,src]],1); f=np.r_[f,AF+len(v)]; v=np.r_[v,A]
if 'gface' in cfg:
    import facegraft
    from scipy.spatial import cKDTree
    gc=cfg['gface']; fb=facegraft.face_box(v,**gc.get('box',{})); f=f[~fb[f].any(1)]
    A,AF=facegraft.gustav_face(**gc.get('graft',{}))
    nn=cKDTree(v[~fb]).query(A)[1]; src=np.nonzero(~fb)[0][nn]
    W=np.concatenate([W,W[:,src]],1); f=np.r_[f,AF+len(v)]; v=np.r_[v,A]
if 'hair' in cfg:
    import hair
    from scipy.spatial import cKDTree
    hc=cfg['hair']
    if 'mx' in hc: hair.CX,hair.CY,hair.CZ=hc['mx']
    if 'ph0' in hc: hair.PH0=hc['ph0']
    parts=([] if ('locks2' in hc) else [hair.locks()])+[hair.wreath()]+([] if hc.get('nomust') else [hair.mustache()])
    if ('locks2' in hc):
        LK=hair.locks2(**hc['locks2']); parts.append(LK)
    for P_,F_ in parts:
        src=cKDTree(v[:len(d['v'])]).query(P_)[1]
        W=np.concatenate([W,W[:,src]],1); f=np.r_[f,F_+len(v)]; v=np.r_[v,P_]
    if ('locks2' in hc): HAIRPOST=(len(v)-len(LK[0]),len(v))
x=v.copy()
if 'rhand' in cfg:
    import handpose; n0=len(d['v']); x[:n0]=handpose.rhand(x[:n0],W[:,:n0],piv,**cfg['rhand'])
if 'larm' in cfg:
    import handpose; n0=len(d['v']); rid=np.load('rider_cut_full.npy' if RES=='full' else 'rider_cut.npy')
    lm=handpose.larm_mask(x[:n0],rid); lm=np.r_[lm,np.zeros(len(x)-n0,bool)]; f=f[~lm[f].any(1)]
    LV,LFc=handpose.larm_geo(**cfg['larm']); src=np.nonzero(rid)[0][0]
    W=np.concatenate([W,np.zeros((W.shape[0],len(LV)))],1); f=np.r_[f,LFc+len(x)]; x=np.r_[x,LV]; v=np.r_[v,LV]
if 'boots' in cfg:
    import handpose; rid_=np.load('rider_cut_full.npy' if RES=='full' else 'rider_cut.npy'); vr_=x[:len(rid_)][rid_]; np.save('vr.npy',vr_)
    if cfg['boots'].get('scan'):
        import boots2; BOOTPOST=boots2.boots2(vr_,**{k:w for k,w in cfg['boots'].items() if k not in('scan','cut')}); BV_=np.zeros((0,3)); BF_=np.zeros((0,3),int)
        if cfg['boots'].get('cut'):
            from handpose import C0 as C0_,FW as FW_,LF as LF_
            P_=x[:len(rid_)]-C0_; lm_=np.zeros(len(x),bool); lm_[:len(rid_)]=rid_&(np.abs(P_@LF_)>0.12)&(P_[:,1]<cfg['boots']['cut'])&(P_@FW_>0.0)
            f=f[~lm_[f].any(1)]; print('Unterschenkel weg',lm_.sum())
    else: BV_,BF_=handpose.boots(vr_,**cfg['boots'])
    W=np.concatenate([W,np.zeros((W.shape[0],len(BV_)))],1); f=np.r_[f,BF_+len(x)]; x=np.r_[x,BV_]; v=np.r_[v,BV_]
if 'collar' in cfg:
    import handpose; CV,CF=handpose.collar(**cfg['collar'])
    W=np.concatenate([W,np.zeros((W.shape[0],len(CV)))],1); f=np.r_[f,CF+len(x)]; x=np.r_[x,CV]; v=np.r_[v,CV]
for k in reversed(range(len(J))):
    a=cfg.get(names[k])
    if not a: continue
    R=Rot.from_rotvec(np.radians(a)).as_matrix(); y=(x-piv[k])@R.T+piv[k]; x=x+W[k][:,None]*(y-x)
nb=cfg.get('neck')
if nb:
    import neck; w=W[names.index('hals')]; x=neck.bend(x,np.clip(w*1.0,0,1),nb[0],nb[1])
mt=cfg.get('mirror')
if mt is not None:
    hm=~np.load(cfg.get('keepfile','rider_cut.npy').replace('.npy','_full.npy' if RES=='full' else '.npy')); x0=x.copy(); f0=f.copy(); hm=np.r_[hm,np.zeros(len(x)-len(hm),bool)]
    if 'mplane' in cfg:
        th,c=np.load('vplane.npy') if cfg['mplane']==1 else cfg['mplane']; n=np.array([np.cos(th),0,-np.sin(th)]); dd=x[hm]@n-c; x[hm]=x[hm]-2*dd[:,None]*n
    else: x[hm,0]*=-1
    cnt=hm[f].sum(1); f=f.copy(); fl=cnt>=2; f[fl]=f[fl][:,::-1]
    e0=np.linalg.norm(x0[f]-x0[np.roll(f,1,1)],axis=2).max(1); e1=np.linalg.norm(x[f]-x[np.roll(f,1,1)],axis=2).max(1)
    keep=(e1<3*e0+0.01); print('drop faces',(~keep).sum()); f=f[keep]
    ex=cfg.get('extra')
    if ex:
        c=x0[f0].mean(1); sel=hm[f0].all(1)&(c[:,0]<0)&(c[:,2]>ex[0])&(c[:,2]<ex[1])&(c[:,1]>ex[2])
        nv=len(x); x=np.r_[x,x0]; f=np.r_[f,f0[sel]+nv]; print('extra faces',sel.sum())
if 'straighten' in cfg:
    th_,c_=np.load('vplane.npy'); nn_=np.array([np.cos(th_),0,-np.sin(th_)]); dd_=np.array([np.sin(th_),0,np.cos(th_)])
    n0_=len(d['v']); wh=np.clip(W[names.index('hals')][:n0_],0,1); xs=x[:n0_]; sd=xs@nn_-c_; tt=xs@dd_
    sel=wh>0.5; bins=np.arange(tt[sel].min()-0.02,tt[sel].max()+0.04,0.03); cen=[]
    for b0 in bins:
        m_=sel&(abs(tt-b0)<0.025); cen.append(np.median(sd[m_]) if m_.sum()>20 else np.nan)
    cen=np.array(cen); ok=~np.isnan(cen); off=np.interp(tt,bins[ok],cen[ok])
    st=cfg['straighten']; x[:n0_]=xs-(wh*off*st.get('k',1.0))[:,None]*nn_
if 'newtail' in cfg or 'stump' in cfg:
    import addons
    if 'newtail' in cfg:
        tc=np.load('tail_cut_full.npy' if RES=='full' else 'tail_cut.npy'); f=f[~tc[f].any(1)] if len(x)==len(tc) else f[~np.r_[tc,np.zeros(len(x)-len(tc),bool)][f].any(1)]
        tv,tf=(addons.tail_scan(**{k:w for k,w in cfg['newtail'].items() if k!='scan'}) if cfg['newtail'].get('scan') else addons.tail(**cfg['newtail']))
        if 'mplane' in cfg: tv=hframe(tv)
        f=np.r_[f,tf+len(x)]; x=np.r_[x,tv]
    if 'stump' in cfg:
        sv,sf=addons.stump(**cfg['stump'])
        if 'mplane' in cfg: sv=hframe(sv)
        f=np.r_[f,sf+len(x)]; x=np.r_[x,sv]
if 'bridle' in cfg or 'dumphead' in cfg:
    n0_=len(d['v']); rid_=np.load('rider_cut_full.npy' if RES=='full' else 'rider_cut.npy')
    hw=W[names.index('kopf')][:n0_]; hsel=(hw>0.5)&~rid_
    np.save('/tmp/fit/headpts.npy',x[:n0_][hsel]); np.save('/tmp/fit/neckpts.npy',x[:n0_][(W[names.index('hals')][:n0_]>0.5)&~rid_])
    if 'bridle' in cfg:
        import bridle; BV,BF=bridle.build(x[:n0_][hsel], x[:n0_][~rid_], **{k:v_ for k,v_ in cfg['bridle'].items() if k!='post'})
        if cfg['bridle'].get('post'):
            POST=(BV,BF)
        else:
            f=np.r_[f,BF+len(x)]; x=np.r_[x,BV]
if 'drape' in cfg:
    import handpose; DV,DF=handpose.drape(**cfg['drape'])
    if 'POST' in globals(): POST=(np.r_[POST[0],DV],np.r_[POST[1],DF+len(POST[0])])
    else: POST=(DV,DF)
if 'BOOTPOST' in globals():
    if 'POST' in globals(): POST=(np.r_[POST[0],BOOTPOST[0]],np.r_[POST[1],BOOTPOST[1]+len(POST[0])])
    else: POST=BOOTPOST
if 'HAIRPOST' in globals():
    a_,b_=HAIRPOST; hm_=(f>=a_)&(f<b_); hf=f[hm_.all(1)]-a_; f=f[~hm_.any(1)]; HV=x[a_:b_].copy(); print('Haare',a_,b_,len(hf))
    if 'POST' in globals(): POST=(np.r_[POST[0],HV],np.r_[POST[1],hf+len(POST[0])])
    else: POST=(HV,hf)
hs=cfg.get('hscale')
if hs:
    rw=np.load('rider_w.npy'); A=np.array([0,0.02,-0.05]); xh=(x-A)*np.array(hs)+A; x=x+(1-rw)[:,None]*(xh-x)
q=np.array(cfg.get('rigid',list(np.load('rigid.npy'))),float)
X=place(x,q)
np.savez(sys.argv[2],X=X,f=f,L=x,seam=x[SEAM])
if 'POST' in globals(): np.savez(sys.argv[2].replace('.npz','_post.npz'),X=POST[0],f=POST[1])
