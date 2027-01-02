# Flimmern finden und beheben: sucht sichtbare Flächen, die genau aufeinanderliegen, und rechnet kleine Verschiebungen aus.
# python3 tools/flimmern/versatz.py <ordner aus netze.js> [welt/<stadt>/versatz.js]   Ohne zweite Angabe nur zählen. DAZU=1: zweite Runde auf schon verschobenen Netzen. (braucht numpy, trimesh, embreex)
# Von zwei Flächen kommt die kleinere nach vorn (das Detail auf der Wand), um 1,5 bis 2,5 cm.
import json,sys,os,glob,collections,numpy as np,trimesh
from multiprocessing import Pool
from trimesh.ray.ray_pyembree import RayMeshIntersector
E=.012;B0=float(os.environ.get('BODEN',0))
def clip(a,b):
  ar=lambda p:.5*sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p)))
  if ar(b)<0:b=b[::-1]
  o=a
  for i in range(3):
    p,q=b[i-1],b[i];ex,ey=q[0]-p[0],q[1]-p[1];r=[];f=lambda x:ex*(x[1]-p[1])-ey*(x[0]-p[0])
    for j in range(len(o)):
      u,v=o[j-1],o[j];fu,fv=f(u),f(v)
      if (fu>=0)!=(fv>=0):t=fu/(fu-fv);r.append((u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])))
      if fv>=0:r.append(v)
    o=r
    if len(o)<3:return 0,None
  return abs(ar(o)),np.mean(o,0)
def bau(datei):
  A=json.load(open(datei));T=[];C=[];S=[];V=[];K=[]
  for s,a in enumerate(A):
    P=np.array(a['P']).reshape(-1,3);I=np.array(a['I']).reshape(-1,3)
    if not len(I):continue
    T.append(P[I]);C.append(np.array(a['C'],float).reshape(-1,3)[I].mean(1));S+=[s]*len(I);V.append(I);K.append(np.arange(len(I)))
  if not T:return datei,0,0,{}
  T,C,V,K=map(np.concatenate,(T,C,V,K));S=np.array(S);n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);l=np.linalg.norm(n,axis=1);alle=T;ok=l>2e-3;T,C,S,V,K=T[ok],C[ok],S[ok],V[ok],K[ok];n=n[ok]/l[ok,None];F=l[ok]/2
  if not len(T):return datei,0,0,{}
  k=np.argmax(abs(n),1);n*=np.sign(n[np.arange(len(n)),k])[:,None];d=(n*T[:,0]).sum(1);H=collections.defaultdict(list)
  for i,q in enumerate(map(tuple,np.round(n*25).astype(int))):H[q].append(i)
  R=[]
  for L in H.values():
    L=np.array(L);L=L[np.argsort(d[L])];N=n[L[0]];ax=int(np.argmax(abs(N)));o=[i for i in range(3) if i!=ax];Q=T[L][:,:,o];lo,hi=Q.min(1),Q.max(1);D=d[L];en=np.searchsorted(D,D+E*3)
    for i in range(len(L)):
      j=np.arange(i+1,en[i])
      if not len(j):continue
      j=j[((S[L[j]]!=S[L[i]])|(abs(C[L[j]]-C[L[i]]).max(1)>.04))&(hi[j]>lo[i]+.01).all(1)&(lo[j]<hi[i]-.01).all(1)]
      for b in j:
        fl,m=clip([tuple(x) for x in Q[i]],[tuple(x) for x in Q[b]])
        if fl/abs(N[ax])<.003:continue
        z=[(d[t]-(n[t][o]*m).sum())/n[t][ax] for t in(L[i],L[b])]
        if abs(z[0]-z[1])*abs(N[ax])>E:continue
        p=np.zeros(3);p[o]=m;p[ax]=sum(z)/2;R.append((fl/abs(N[ax]),p,n[L[i]],L[i],L[b],(z[0]-z[1])*abs(N[ax])*np.sign(N[ax])))
  if not R:return datei,0,0,{}
  ray=RayMeshIntersector(trimesh.Trimesh(alle.reshape(-1,3),np.arange(len(alle)*3).reshape(-1,3),process=False))
  p=np.array([r[1] for r in R]);N=np.array([r[2] for r in R]);h=np.where(abs(N[:,1:2])<.9,[[0,1,0]],[[1,0,0]]);a=np.cross(N,h);a/=np.linalg.norm(a,axis=1)[:,None];b=np.cross(N,a);m={1:np.zeros(len(R),int),-1:np.zeros(len(R),int)}
  def weit(o,v):
    l,ri,_=ray.intersects_location(o,v,multiple_hits=False);w=np.full(len(o),999.);w[ri]=np.linalg.norm(l-o[ri],axis=1);return w
  for s in(1,-1):
    for r in [[0,0,1],[.5,0,.8],[-.5,0,.8],[0,.6,.7],[0,-.6,.7],[.8,.3,.4],[-.8,.3,.4],[.3,-.8,.4]]:
      v=a*r[0]+b*r[1]+N*s*r[2];v/=np.linalg.norm(v,axis=1)[:,None];o=p+N*s*.03;w=weit(o,v);ab=v[:,1]<-.02;q=np.where(ab,(o[:,1]-B0)/np.maximum(-v[:,1],1e-6),0);e=o+v*q[:,None];e[:,1]=B0+.05
      zu=weit(e,np.tile([.001,1,.002],(len(e),1)))<900;m[s]+=(o[:,1]>B0+.1)&np.where(ab,(w>q)&~zu,w>60)
  sicht=[i for i in range(len(R)) if m[1][i]+m[-1][i]];gr=sum(R[i][0] for i in sicht)
  # zusammenhängende ebene Stücke je Netz (gemeinsame Punkte oder zwei Dreiecke hintereinander mit gemeinsamer Kante)
  U=np.arange(len(T))
  def fd(x):
    while U[x]!=x:U[x]=U[U[x]];x=U[x]
    return x
  nk=[(int(S[i]),*np.round(n[i]*50).astype(int),int(round(d[i]*100))) for i in range(len(T))];pu={}
  for i in range(len(T)):
    for v in V[i]:
      q=(nk[i],int(v));j=pu.setdefault(q,i)
      if j!=i:U[fd(i)]=fd(j)
    if i and nk[i]==nk[i-1] and K[i]==K[i-1]+1 and sum((abs(T[i]-x)<1e-4).all(1).any() for x in T[i-1])==2:U[fd(i)]=fd(i-1)
  W=np.array([fd(i) for i in range(len(T))]);FL=np.bincount(W,F,len(T));off=collections.defaultdict(float)
  fest=[a['nr']>=0 for a in A]
  for _ in range(6):
    neu=0
    for i in sorted(sicht,key=lambda i:-R[i][0]):
      fl,_p,_n,x,y,dz=R[i];gx,gy=W[x],W[y]
      if gx==gy:continue
      s=1 if m[1][i]>=m[-1][i] else -1;dist=(off[gx]-off[gy]+dz)*1
      if abs(dist)>=.0145:continue
      vorn,hint,ab=(gx,gy,dist) if (FL[gx],-x)<=(FL[gy],-y) else (gy,gx,-dist);ziel=.025 if fl>.2 else .016
      if fest[S[vorn]]:off[vorn]+=s*ziel-ab
      elif fest[S[hint]]:off[hint]-=s*ziel-ab
      else:continue
      neu+=1
    if not neu:break
  Z=collections.defaultdict(list)
  for g,o in off.items():
    if abs(o)<.001:continue
    idx=np.where(W==g)[0];Z[int(S[g])].append((n[g]*o,sorted({int(v) for i in idx for v in V[i]})))
  out={}
  for s,l in Z.items():
    a=A[s];inv=np.linalg.inv(np.array(a['L']).reshape(4,4).T[:3,:3]);e=[]
    for v,pk in l:
      v=np.round(inv@v*1000).astype(int).tolist();r=[]
      for x in pk:
        if r and r[-2]+r[-1]==x:r[-1]+=1
        else:r+=[x,1]
      e.append([v,r])
    out[a['nr']]=[len(a['P'])//3,e]
  return datei,len(sicht),gr,out
if __name__=='__main__':
  D=sorted(glob.glob(sys.argv[1]+'/*.json'),key=lambda f:-os.path.getsize(f));E_={};sm=0
  with Pool(4) as P:
    for f,z,gr,o in P.imap_unordered(bau,D):
      k=os.path.basename(f)[:-5];sm+=gr
      if z:print(f'{k:16s} {z:5d} Stellen {gr:8.2f} m2, verschoben {sum(len(x[1]) for x in o.values())}',flush=True)
      if o:E_[k]=o
  print('zusammen',round(sm,2),'m2')
  if len(sys.argv)>2:
    alt={}
    if os.path.exists(sys.argv[2]):t=open(sys.argv[2]).read();alt=json.loads(t[t.index('= ')+2:].rstrip().rstrip(';'))
    if os.environ.get('DAZU'):   # zweite Runde: neue Verschiebungen kommen zu den alten dazu
      for k,o in E_.items():
        for nr,(n,l) in o.items():
          v=alt.setdefault(k,{}).setdefault(str(nr),[n,[]])
          if v[0]!=n:v[:]=[n,[]]
          v[1]+=l
      E_=alt
    kopf="// Flimmern: Flächen, die genau aufeinanderlagen, rücken hier um 1 bis 3 cm auseinander. Erzeugt mit tools/flimmern (netze.js, versatz.py), nach jeder Änderung an einem Bau neu laufen lassen.\n// Je Bauart: Nummer des Netzes: [Zahl der Punkte, [[Verschiebung in mm, [erster Punkt, Anzahl, …]], …]]\nexport const versatz = "
    open(sys.argv[2],'w').write(kopf+json.dumps({k:E_[k] for k in sorted(E_)},separators=(',',':'))+';\n');print(os.path.getsize(sys.argv[2])//1024,'KB')
