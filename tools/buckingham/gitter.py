#!/usr/bin/env python3
"""Wappen vom Haupttor (freigestellt) und Vorderseite der großen Torpfeiler aus freien Fotos.
Aufruf: python3 tools/buckingham/gitter.py <ordner mit Fotos> <ziel>"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Q, Z = sys.argv[1:3]
a = Image.open(Q + '/04-tore-04.jpg').convert('RGB').crop((11, 263, 1462, 2036)).resize((818, 1000), 3)
# Umriss von Hand; darin fällt die helle Palastwand weg, dunkle Stäbe dahinter stören nicht
U = [(0, 300), (0, 235), (45, 240), (80, 215), (130, 230), (150, 205), (190, 200), (215, 165), (290, 100), (345, 5), (380, 20), (380, 60), (405, 45), (430, 20), (470, 0), (500, 30), (500, 90), (590, 160), (640, 215), (665, 270), (675, 220), (720, 225), (785, 215), (818, 300), (818, 640), (815, 790), (760, 855), (560, 850), (490, 855), (485, 920), (440, 985), (380, 985), (330, 920), (325, 860), (200, 850), (30, 865), (0, 800)]
m = Image.new('L', a.size, 0); ImageDraw.Draw(m).polygon(U, fill=255)
p = np.asarray(a).astype(float); hell = (p.min(2) > 92) & (p.max(2) - p.min(2) < 78) | (p[..., 0] > 120) & (p[..., 2] > 75) & (p[..., 0] - p[..., 2] < 75) & (abs(p[..., 1] - p[..., 2]) < 32)
w = Image.fromarray((hell * 255).astype('uint8')).filter(ImageFilter.MedianFilter(7))
al = np.minimum(np.asarray(m), 255 - np.asarray(w)).astype('uint8')
o = a.copy(); o.putalpha(Image.fromarray(al).filter(ImageFilter.GaussianBlur(.8))); o.resize((512, 626), 3).save(Z + '/palast-wappen.webp', quality=86, method=6)
# Pfeiler: 50 Bildpunkte je Meter, unten verdecken Besucher den Stein, dort den Stein darüber gespiegelt fortsetzen
b = Image.open(Q + '/01-ostfront-frontal-04.jpg').convert('RGB'); x, y = 1382, 756
n = np.asarray(b.crop((x + 241, y + 335, x + 345, y + 735)).filter(ImageFilter.GaussianBlur(.9))).astype(float)
s = n[205:262]; k = np.concatenate([s[::-1], s, s[::-1], s]); n[262:] = k[:len(n) - 262]
n = (n - n.mean()) * .9 + n.mean() + 14
Image.fromarray(np.clip(n, 0, 255).astype('uint8')).resize((312, 1200), 3).save(Z + '/palast-pfeiler.webp', quality=84, method=6)
