#!/usr/bin/env python3
"""Bodenbild für ein neues Viertel aus den Bodenbildern der vorhandenen Viertel zusammensetzen (Straßen, Parks und Seine in der Ferne),
wenn die Rohdaten für ganz Paris (paris-gesamt-prep.py) gerade nicht da sind.  python3 tools/paris-boden-mosaik.py <teil> [stadt]"""
import json, math, os, sys, numpy as np
from PIL import Image
T = sys.argv[1]; R = os.path.join(os.path.dirname(__file__), '..', 'welt', sys.argv[2] if len(sys.argv) > 2 else 'paris'); S = json.load(open(os.path.join(R, 'stadt.json'))); J = lambda t: json.load(open(os.path.join(R, t + '.json'))); N = 2048
d = J(T); la, lo = d['origin']; W = d['radius'] + 3600; kx = math.cos(math.radians(la)) * 111320; g = ((np.arange(N) + .5) / N * 2 - 1) * W; X, Z = np.meshgrid(g, g); LO, LA = lo + X / kx, la - Z / 110540
aus = np.zeros((N, N, 3)); nah = np.full((N, N), 1e9)
for t in S['teile']:
    t = t[:-5]
    if t == T or not os.path.exists(os.path.join(R, f'boden-{t}.webp')): continue
    q = J(t); a, o = q['origin']; w = q['radius'] + 3600; x = (LO - o) * math.cos(math.radians(a)) * 111320; z = -(LA - a) * 110540; b = np.asarray(Image.open(os.path.join(R, f'boden-{t}.webp')).convert('RGB'), float); M = len(b)
    u, v = (x / w + 1) / 2 * M - .5, (z / w + 1) / 2 * M - .5; e = np.maximum(abs(x), abs(z)) / w; k = (e < .995) & (e < nah); i, j = np.floor(u[k]).astype(int).clip(0, M - 2), np.floor(v[k]).astype(int).clip(0, M - 2); p, r = (u[k] - i)[:, None].clip(0, 1), (v[k] - j)[:, None].clip(0, 1)
    aus[k] = (b[j, i] * (1 - p) + b[j, i + 1] * p) * (1 - r) + (b[j + 1, i] * (1 - p) + b[j + 1, i + 1] * p) * r; nah[k] = e[k]
c = S.get('boden', '#D9CCB4'); aus[nah > 2] = [int(c[i:i + 2], 16) for i in (1, 3, 5)]; print('ohne Vorlage %.1f %%' % (100 * (nah > 2).mean())); o = os.path.join(R, f'boden-{T}.webp'); Image.fromarray(aus.round().clip(0, 255).astype('u1')).save(o, 'WEBP', quality=84, method=6); print(o, os.path.getsize(o) // 1024, 'KB')
