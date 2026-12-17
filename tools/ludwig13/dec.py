import numpy as np, fast_simplification, sys
d=np.load(sys.argv[1]); V=d['L'].astype(np.float32); F=d['f'].astype(np.int64)
r=1-float(sys.argv[3])/len(F)
V2,F2=fast_simplification.simplify(V,F,target_reduction=max(0,r))
np.savez(sys.argv[2],L=V2,f=F2,X=V2); print(len(F2))
