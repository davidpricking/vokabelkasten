#!/usr/bin/env python3
"""Freier 3D-Scan -> leichtes Netz für die App, Schritt 1 und 3. Angaben je Stück in stuecke.py.
  python3 netz.py vor <name>     Scan zuschneiden, auf Meter bringen, Lücken durch Kopien füllen -> <ordner>/<name>/voll.npz
  blender -b -P backen.py -- ... verdichten, Bildlage, Farbe backen (macht mach.sh)
  python3 netz.py packen <name>  -> welt/paris/scans/<name>.glb und .webp"""
import sys, os, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'foto-relief'))
ARB = os.environ.get('ARBEIT', '/home/user/bdata/netz'); ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../welt/paris/scans')
def vor(name, o):
    import scan; Z = f'{ARB}/{name}'; os.makedirs(Z, exist_ok=True); M = np.array(o['M'], float); V, F, U, T = [], [], [], []; nv = 0
    for i, (v, f, uv, t) in enumerate(scan.lade(o['kennung'])):
        Image.fromarray(t).save(f'{Z}/bild{i}.png', compress_level=1); q = v @ M[:, :3].T + M[:, 3]; V.append(q); U.append(uv); F.append(f + nv); T.append(np.full(len(f), i)); nv += len(v)
    V, U, F, T = map(np.concatenate, (V, U, F, T))
    if np.linalg.det(M[:, :3]) < 0: F = F[:, ::-1]
    m = V[F].mean(1); k = o['behalten'](*m.T) if 'behalten' in o else np.ones(len(F), bool); F, T = F[k], T[k]
    for (a, b, c, d), (dx, dy, dz) in o.get('kopie', []):                      # Feld x a..b, y c..d noch einmal, verschoben; was am Ziel liegt, kommt vorher weg
        m = V[F].mean(1); w = (m[:, 0] > a + dx) & (m[:, 0] < b + dx) & (m[:, 1] > c + dy) & (m[:, 1] < d + dy); F, T = F[~w], T[~w]; m = m[~w]; q = (m[:, 0] > a) & (m[:, 0] < b) & (m[:, 1] > c) & (m[:, 1] < d)
        u, inv = np.unique(F[q], return_inverse=True); F = np.r_[F, inv.reshape(-1, 3) + len(V)]; T = np.r_[T, T[q]]; V = np.r_[V, V[u] + [dx, dy, dz]]; U = np.r_[U, U[u]]
    u, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); V, U = V[u], U[u]; np.savez(f'{Z}/voll.npz', V=V.astype('f4'), F=F.astype('i4'), U=U.astype('f4'), T=T.astype('i4')); print(name, 'voll', len(F), V.min(0).round(2), V.max(0).round(2))
def packen(name, o):
    import trimesh, subprocess; Z = f'{ARB}/{name}'; d = np.load(f'{Z}/netz.npz'); sz = trimesh.Scene(); os.makedirs(ZIEL, exist_ok=True); zahl = []
    for s in [int(s) for s in d['stufen']]:                                    # je Stufe ein Netz l0, l1, l2; alle mit demselben Bild
        P, L, U, N = d[f'V{s}'], d[f'L{s}'], d[f'U{s}'], d[f'N{s}']; u, inv = np.unique(np.c_[L, (U.clip(0, 1) * 16383).round()].astype(np.int64), axis=0, return_inverse=True); f = inv.ravel().reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        sz.add_geometry(trimesh.Trimesh(P[u[:, 0]], f, vertex_normals=N[u[:, 0]], process=False, visual=trimesh.visual.TextureVisuals(uv=u[:, 1:] / 16383., material=trimesh.visual.material.PBRMaterial(name='l%d' % s, baseColorTexture=Image.new('RGB', (2, 2))))), node_name='l%d' % s, geom_name='l%d' % s); zahl.append(len(f))
    open(f'{Z}/roh.glb', 'wb').write(trimesh.exchange.gltf.export_glb(sz, include_normals=True))
    subprocess.run([os.environ.get('GLTFPACK', 'gltfpack'), '-i', f'{Z}/roh.glb', '-o', f'{ZIEL}/{name}.glb', '-cc', '-kn', '-km', '-kv', '-vp', '14', '-vt', '14', '-vn', '8'], check=True)
    c = np.asarray(Image.open(f'{Z}/farbe.png').convert('RGB'), float) / 255; ok = c.sum(2) > .02
    def fuellen(b, ok):                                                        # leere Bildpunkte aus der Umgebung füllen (Bildpyramide)
        if ok.shape[0] <= 4: return np.where(ok[..., None], b, b[ok].mean(0) if ok.any() else .5)
        h = ok.shape[0] // 2; q = (b * ok[..., None]).reshape(h, 2, h, 2, -1).sum((1, 3)); z = ok.reshape(h, 2, h, 2).sum((1, 3)); k = fuellen(q / np.maximum(z, 1)[..., None], z > 0); return np.where(ok[..., None], b, k.repeat(2, 0).repeat(2, 1))
    c = fuellen(c, ok); L = c @ [.3, .59, .11]; med = np.median(L[ok]); C = c / np.maximum(L, .02)[..., None]; w = np.median(C[ok], 0); ton = o.get('ton')
    if ton is not None: s = ((L / med) ** o.get('kraft', .85))[..., None] * (C / w) ** o.get('bunt', .5) * np.array(ton)       # Stein auf den Ton des Modells ziehen, Farbunterschiede dämpfen
    else: s = c * o.get('hell', 1.3)
    M2 = s.max(2); s = s * (np.where(M2 > .72, .72 + .22 * np.tanh((M2 - .72) / .22), M2) / np.maximum(M2, 1e-3))[..., None]; Image.fromarray((s.clip(0, 1) * 255).astype('u1')).save(f'{ZIEL}/{name}.webp', quality=o.get('q', 78), method=6)
    print(name, zahl, [os.path.getsize(f'{ZIEL}/{name}{e}') // 1024 for e in ('.glb', '.webp')], 'KB')
if __name__ == '__main__':
    from stuecke import STUECKE
    for n in sys.argv[2:]: (vor if sys.argv[1] == 'vor' else packen)(n, STUECKE[n])
