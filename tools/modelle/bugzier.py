#!/usr/bin/env python3
"""Goldenes Schnitzwerk am Bug der Cutty Sark: aus dem freien Foto geradegezogen, nur das Gold behalten (Ketten und Taue davor werden aufgefüllt).
  python3 tools/modelle/bugzier.py <foto.jpg> <ausgabe.webp>
Foto: „Cutty Sark 26-06-2012 (7471554346)“, Karen Roe, CC BY 2.0, Wikimedia Commons (1920 x 1280)."""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ni
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
# obere und untere Goldleiste im Foto (x, y), vom Schiff nach vorn
OB = [(0, 826), (200, 812), (430, 788), (620, 770), (800, 748), (960, 708), (1100, 664), (1250, 590), (1395, 492)]
UN = [(0, 1006), (200, 982), (430, 946), (620, 922), (800, 896), (960, 850), (1120, 786), (1290, 700), (1478, 606)]
W, H = 1536, 192
def bahn(P): P = np.array(P, float); l = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; l /= l[-1]; t = np.linspace(0, 1, W); return np.interp(t, l, P[:, 0]), np.interp(t, l, P[:, 1])
(ox, oy), (ux, uy) = bahn(OB), bahn(UN); v = np.linspace(-.04, 1.04, H)[:, None]; x, y = ox + (ux - ox) * v, oy + (uy - oy) * v
B = np.stack([ni.map_coordinates(im[..., c], [y, x], order=1) for c in range(3)], -1)
r, g, b = B[..., 0], B[..., 1], B[..., 2]; hell = B.max(-1)
gold = (hell > 88) & (r > b * 1.32) & (r > g * 1.02); gold = ni.binary_opening(gold, iterations=1); gold = ni.binary_closing(gold, iterations=2)
blau = (b > r * 1.5) & (b > 90) & (np.arange(W)[None] > W * .86); blau = ni.binary_opening(blau, iterations=2)
f = ni.gaussian_filter(np.where(gold, r, 0), 1.2) / np.maximum(ni.gaussian_filter(gold.astype(float), 1.2), .05)
stufe = np.clip((f - 90) / 150, 0, 1)[..., None]; G = np.array([128, 88, 22]) * (1 - stufe) + np.array([246, 206, 104]) * stufe
aus = np.where(gold[..., None], G, np.where(blau[..., None], [38, 70, 160], [22, 24, 28])); 
leiste = lambda n: (np.array([[250, 212, 112]]) * (1 - np.abs(np.linspace(-1, 1, n))[:, None] ** 2 * .45))[:, None]      # glatte Goldleisten statt der von Tauen zerschnittenen
aus[:34] = leiste(34); aus[34:37] = [70, 50, 18]; aus[-26:] = leiste(26); aus[-29:-26] = [70, 50, 18]
yy, xx = np.mgrid[:H, :W]; d = np.hypot(xx - 1428, yy - 98); a = np.arctan2(yy - 98, xx - 1428)                           # blaue Scheibe mit goldener Sonne
aus[d < 50] = [240, 200, 98]; aus[d < 44] = [34, 66, 158]; aus[d < 14 + 24 * np.abs(np.cos(a * 4)) ** 3] = [246, 206, 104]
Image.fromarray(aus.clip(0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(.6)).save(sys.argv[2], quality=86); print('gold', gold.mean().round(3))
