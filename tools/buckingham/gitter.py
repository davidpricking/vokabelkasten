#!/usr/bin/env python3
"""Wappen vom Haupttor (freigestellt) und Vorderseite der großen Torpfeiler aus freien Fotos.
Aufruf: python3 tools/buckingham/gitter.py <ordner mit Fotos> <ziel>"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Q, Z = sys.argv[1:3]
a = Image.open(Q + '/04-tore-04.jpg').convert('RGB').crop((11, 263, 1462, 2036)).resize((818, 1000), 3)
# Umriss von Hand; darin fällt die helle Palastwand weg, dunkle Stäbe dahinter stören nicht
U = [(0, 300), (0, 242), (45, 250), (80, 215), (130, 230), (150, 205), (190, 200), (215, 165), (290, 100), (345, 5), (380, 20), (380, 60), (405, 45), (430, 20), (470, 0), (500, 30), (500, 90), (590, 160), (640, 215), (665, 270), (675, 220), (720, 225), (785, 215), (818, 300), (818, 640), (815, 790), (760, 855), (560, 850), (490, 855), (485, 920), (440, 985), (380, 985), (330, 920), (325, 860), (200, 850), (30, 865), (0, 800)]
m = Image.new('L', a.size, 0); ImageDraw.Draw(m).polygon(U, fill=255)
p = np.asarray(a).astype(float); hell = (p.min(2) > 92) & (p.max(2) - p.min(2) < 78) | (p[..., 0] > 120) & (p[..., 2] > 75) & (p[..., 0] - p[..., 2] < 75) & (abs(p[..., 1] - p[..., 2]) < 32)
w = Image.fromarray((hell * 255).astype('uint8')).filter(ImageFilter.MedianFilter(7))
fest = Image.new('L', a.size, 0); D = ImageDraw.Draw(fest)      # Figuren mit hellen Glanzstellen: von Hand umrissen, immer deckend
for P in [[(300, 120), (345, 125), (352, 175), (385, 200), (470, 190), (495, 235), (490, 290), (360, 285), (305, 230)], [(385, 145), (415, 125), (470, 140), (480, 165), (455, 190), (440, 160), (400, 160), (420, 185), (400, 185)], [(185, 290), (240, 270), (300, 300), (310, 400), (300, 460), (370, 500), (360, 530), (270, 490), (240, 560), (245, 640), (285, 750), (260, 775), (215, 745), (170, 650), (130, 600), (140, 560), (180, 500), (175, 400)], [(540, 330), (580, 285), (640, 300), (665, 380), (650, 470), (690, 580), (690, 630), (640, 700), (560, 745), (610, 690), (625, 630), (600, 570), (570, 490), (500, 520), (495, 480), (550, 440), (580, 390)], [(345, 470), (410, 445), (490, 470), (518, 560), (490, 680), (415, 735), (345, 680), (315, 570)], [(345, 860), (400, 835), (480, 860), (482, 915), (440, 975), (380, 975), (335, 915)], [(310, 300), (530, 300), (500, 360), (330, 360)]]: D.polygon(P, fill=255)
al = np.maximum(np.minimum(np.asarray(m), 255 - np.asarray(w)), np.asarray(fest)).astype('uint8')
o = a.copy(); o.putalpha(Image.fromarray(al).filter(ImageFilter.GaussianBlur(.8))); o.resize((512, 626), 3).save(Z + '/palast-wappen.webp', quality=86, method=6)
# Pfeiler: Gehänge am kleinen Pfeiler und Trophäe am Seitentor, aus Nahaufnahmen; gerade gezogen (Ecken von Hand abgelesen)
def gerade(f, P, w, h, n):
    b = Image.open(Q + '/' + f).convert('RGB'); A = []; Z4 = [(0, 0), (w, 0), (w, h), (0, h)]
    for (x, y), (u, v) in zip(Z4, P): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    k = np.linalg.solve(np.array(A, float), np.array(P, float).ravel()); o = b.transform((w, h), Image.PERSPECTIVE, k, 3); q = np.asarray(o).astype(float); q *= np.array([214, 206, 190]) / np.percentile(q.reshape(-1, 3), 72, axis=0)
    g = q.mean(2, keepdims=True) * np.array([1.02, 1, .955]); q = g + (q - g) * .35; q = 255 * (np.clip(q, 0, 255) / 255) ** .8      # Ton wie der Palaststein
    Image.fromarray(np.clip(q, 0, 255).astype('uint8')).save(Z + '/' + n, quality=84, method=6)
k5, k1 = 3840 / 385, 3840 / 395
p5 = lambda x, y: (230 * k5 + (x - 650) * 548 / 260, 65 * k5 + y * 1895 / 900)      # Koordinaten aus der Ansicht beim Ablesen
p1 = lambda x, y: (235 * k1 + x * 1069 / 611, 100 * k1 + y * 1575 / 900)
gerade('02-schraeg-05.jpg', [p5(704, 424), p5(757, 424), p5(751, 752), p5(711, 752)], 192, 720, 'palast-pfeiler.webp')
gerade('02-schraeg-01.jpg', [p1(72, 372), p1(178, 372), p1(178, 668), p1(80, 668)], 300, 660, 'palast-trophaee.webp')
