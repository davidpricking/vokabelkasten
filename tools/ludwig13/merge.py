import numpy as np,sys
a=np.load(sys.argv[1]); b=np.load(sys.argv[2])
np.savez(sys.argv[3],X=np.r_[a['X'],b['X']],f=np.r_[a['f'],b['f']+len(a['X'])],L=np.r_[a['L'],b['X']])
