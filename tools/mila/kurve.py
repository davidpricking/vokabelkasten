import numpy as np,json
from scipy.ndimage import gaussian_filter1d
P=np.array(json.load(open('/tmp/ba/mila.json')))[7:271]
d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];N=int(d[-1]/.1);t=np.linspace(0,d[-1],N);Q=np.stack([np.interp(t,d,P[:,i]) for i in(0,1)],1)
# Eingang und Säulen glätten: erst Hülle, dann weich
def glatt(Q,s):return np.stack([gaussian_filter1d(Q[:,i],s/.1,mode='nearest') for i in(0,1)],1)
G=glatt(Q,2.6);d=np.r_[0,np.cumsum(np.hypot(*np.diff(G,axis=0).T))];L=d[-1];s=np.arange(0,L,.1);G=np.stack([np.interp(s,d,G[:,i]) for i in(0,1)],1)
T=np.gradient(G,axis=0);T/=np.hypot(*T.T)[:,None];n=np.stack([-T[:,1],T[:,0]],1)
G=glatt(G+n*.9,.8);d=np.r_[0,np.cumsum(np.hypot(*np.diff(G,axis=0).T))];L=d[-1];s=np.arange(0,L,.1);G=np.stack([np.interp(s,d,G[:,i]) for i in(0,1)],1);T=np.gradient(G,axis=0);T/=np.hypot(*T.T)[:,None];n=np.stack([-T[:,1],T[:,0]],1)
k=gaussian_filter1d(np.gradient(np.unwrap(np.arctan2(T[:,1],T[:,0])),.1),8)
np.savez('/tmp/mi/kurve.npz',G=G,n=n,s=s)
if __name__=='__main__':
  print('Länge',L,G[0],G[-1]);print([(round(a,1),G[int(a*10)].round(1).tolist(),round(float(k[int(a*10)]),2)) for a in np.arange(0,L-1,3)])
