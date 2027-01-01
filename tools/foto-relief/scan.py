# Freien 3D-Scan (glTF) senkrecht auf eine Ebene backen: Farbe und Höhe je Bildpunkt. Wird von portal.py benutzt, wenn ein Bild den Eintrag 'scan' hat.
# Die Scans liegen nicht im Repo; Ordner über die Umgebungsvariable SCANS, darin <kennung>/scene.gltf
import os, numpy as np, trimesh, glob
from functools import lru_cache
from scipy import ndimage as ni
from PIL import Image
from numba import njit
Image.MAX_IMAGE_PIXELS=None
@njit(cache=True)
def _roh(P,UV,F,T,W,H,z0,z1,Z,C):
    th,tw=T.shape[:2]
    for a,b,c in F:
        A=P[a];B=P[b];D=P[c]
        d=(B[0]-A[0])*(D[1]-A[1])-(D[0]-A[0])*(B[1]-A[1])
        if d>=-1e-9: continue        # y zeigt nach unten: Vorderseite ist negativ
        x0=max(0,int(np.ceil(min(A[0],B[0],D[0]))));x1=min(W-1,int(np.floor(max(A[0],B[0],D[0]))))
        y0=max(0,int(np.ceil(min(A[1],B[1],D[1]))));y1=min(H-1,int(np.floor(max(A[1],B[1],D[1]))))
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                w1=((x-A[0])*(D[1]-A[1])-(D[0]-A[0])*(y-A[1]))/d; w2=((B[0]-A[0])*(y-A[1])-(x-A[0])*(B[1]-A[1]))/d; w0=1-w1-w2
                if w0<-1e-6 or w1<-1e-6 or w2<-1e-6: continue
                z=w0*A[2]+w1*B[2]+w2*D[2]
                if z<z0 or z>z1 or z<=Z[y,x]: continue
                Z[y,x]=z
                u=(w0*UV[a,0]+w1*UV[b,0]+w2*UV[c,0])%1.0; v=(w0*UV[a,1]+w1*UV[b,1]+w2*UV[c,1])%1.0
                C[y,x]=T[min(th-1,int((1-v)*th)),min(tw-1,int(u*tw))]
@lru_cache(2)
def lade(u):
    o=os.environ.get('SCANS', '/home/user/bdata/scan/g') + '/%s/**/*.' % u; s=trimesh.load(sorted(glob.glob(o + 'gltf',recursive=True) + glob.glob(o + 'glb',recursive=True))[0]); L=[]
    for n in s.graph.nodes_geometry:
        M,g=s.graph[n]; m=s.geometry[g]; v=trimesh.transform_points(m.vertices,M); mt=getattr(m.visual,'material',None); t=getattr(mt,'baseColorTexture',None)
        L.append((v,m.faces.astype(np.int64),np.asarray(m.visual.uv,float) if t is not None else np.zeros((len(v),2)),np.asarray(t.convert('RGB')) if t is not None else np.full((2,2,3),180,np.uint8)))
    return L
def backe(L,M,feld,pm,z=(-1e9,1e9),ss=2):
    """M: 3x4, Scan → (x rechts, y oben, z zum Betrachter) in Metern; feld x0,x1,y0,y1"""
    x0,x1,y0,y1=feld; p=pm*ss; W=round((x1-x0)*pm)*ss;H=round((y1-y0)*pm)*ss; Z=np.full((H,W),-1e9);C=np.zeros((H,W,3),np.uint8)
    for v,f,uv,t in L:
        q=v@M[:,:3].T+M[:,3]; P=np.c_[(q[:,0]-x0)*p-.5,(y1-q[:,1])*p-.5,q[:,2]]; _roh(P,uv,f,t,W,H,z[0],z[1],Z,C)
    return C,Z
def ansicht(r,u):
    r=np.array(r,float);u=np.array(u,float);n=np.cross(r,u);return np.array([r,u,n])

def ebene(u, streifen, R=None):
    """Wandebene durch Streifen [(x0,x1,y0,y1)] (Scan-Einheiten in der Ansicht R): Drehung, in der die Wand genau senkrecht steht, und Abstand"""
    R = np.eye(3) if R is None else R; V = np.concatenate([v for v, _, _, _ in lade(u)]) @ R.T; A = np.concatenate([V[(V[:, 0] > a) & (V[:, 0] < b) & (V[:, 1] > c) & (V[:, 1] < d)] for a, b, c, d in streifen])
    g = np.abs(A[:, 2] - np.median(A[:, 2])) < 1
    for w in (.3, .1, .05):
        c = np.linalg.lstsq(np.c_[A[g, :2], np.ones(g.sum())], A[g, 2], rcond=None)[0]; r = A[:, 2] - A[:, :2] @ c[:2] - c[2]; g = np.abs(r) < w
    n = np.array([-c[0], -c[1], 1]); n /= np.linalg.norm(n); r = np.cross([0, 1, 0], n); r /= np.linalg.norm(r); return np.array([r, np.cross(n, r), n]) @ R, c[2] * n[2]
def flaeche(o, feld, pm):
    """o: kennung, R (3x3), z0 (Wandebene), px/m: zwei Punkte (Scan-Einheiten nach R) und ihre Meter, tz Faktor für die Tiefe, z erlaubter Bereich in Metern"""
    R, z0 = np.array(o['R'], float), o['z0']; (a, b), (c, d) = o['px'], o['m']; sx = (d[0] - c[0]) / (b[0] - a[0]); sy = (d[1] - c[1]) / (b[1] - a[1]); sz = o.get('tz', (abs(sx) + abs(sy)) / 2)
    M = np.c_[np.array([R[0] * sx, R[1] * sy, R[2] * sz]), [c[0] - a[0] * sx, c[1] - a[1] * sy, -z0 * sz]]; C, Z = backe(lade(o['kennung']), M, feld, pm, o.get('z', (-1e9, 1e9)), 2)
    leer = Z < -1e8; i = ni.distance_transform_edt(leer, return_distances=False, return_indices=True); C = C[tuple(i)]; Z = Z[tuple(i)]; H, W = Z.shape[0] // 2, Z.shape[1] // 2      # Löcher: nächster Wert
    return C.reshape(H, 2, W, 2, 3).mean((1, 3)) / 255., Z.reshape(H, 2, W, 2).mean((1, 3)), leer[::2, ::2]
