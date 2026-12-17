set -e
B=$1; OUT=$2; N=${3:-320000}
cd /tmp/fit
python3 merge.py $B /tmp/fit/n22_post.npz /tmp/zs/a.npz >/dev/null
python3 merge.py /tmp/zs/a.npz /tmp/boot/b.npz /tmp/zs/a.npz >/dev/null
python3 merge.py /tmp/zs/a.npz handpart_d.npz /tmp/zs/a.npz >/dev/null
python3 merge.py /tmp/zs/a.npz /tmp/cloth/drape.npz /tmp/zs/a.npz >/dev/null
[ -n "$MANE" ] && python3 merge.py /tmp/zs/a.npz $MANE /tmp/zs/a.npz >/dev/null
for e in $EXTRA; do python3 merge.py /tmp/zs/a.npz $e /tmp/zs/a.npz >/dev/null; done
python3 - <<P
import numpy as np, fast_simplification as fs
d=np.load('/tmp/zs/a.npz'); X=d['X'].astype(np.float32); f=d['f'].astype(np.int32)
print('vorher',len(f))
if len(f)>$N: X,f=fs.simplify(X,f,target_reduction=1-$N/len(f))
X=X.astype(float); X[:,1]-=X[:,1].min(); X*=1.3
np.savez('$OUT',X=X,f=f); print('nachher',len(f),X.max(0))
# OBJ fuer AO (Blender-Import forward Y up Z: x,-z,y)
with open('/tmp/tex/all.obj','w') as o:
    o.write(''.join(f'v {a:.5f} {-c:.5f} {b:.5f}\n' for a,b,c in X)); o.write(''.join(f'f {i+1} {j+1} {k+1}\n' for i,j,k in f))
P
blender -b -P /tmp/tex/ao.py 2>&1 | grep OK
python3 - <<P
import numpy as np,json,base64
d=np.load('$OUT'); X=d['X']; f=d['f']; a=np.load('/tmp/tex/ao.npy')
assert len(a)==len(X)
lo=X.min(0); hi=X.max(0); q=np.round((X-lo)/(hi-lo)*65535).astype('<u2')
json.dump({'lo':[round(float(x),4) for x in lo],'hi':[round(float(x),4) for x in hi],'v':base64.b64encode(q.tobytes()).decode(),'f':base64.b64encode(f.astype('<u4').tobytes()).decode(),'a':base64.b64encode(np.clip(a*255,0,255).astype(np.uint8).tobytes()).decode()},open('/tmp/zs/modell.json','w'))
print('json ok')
P
