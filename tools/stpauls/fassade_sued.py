"""Entzerrt das südliche Querhaus (Kamera aus kamera_sued.py).   python3 fassade_sued.py <kamera.json> <foto> <ziel.jpg>"""
import json, sys, numpy as np
from PIL import Image
from fassade_west import ortho
from kamera_sued import proj, WAND
X0, X1, Y0, Y1, M = -22, 22, 0, 38, 60
def tiefe(X, Y):
    x = np.abs(X); z = np.full_like(X, WAND); z[(x < 7.4) & (Y < 15)] = WAND; r = 6.55; z[(x < 7.2) & (Y > 15) & (Y < 19.3)] = WAND + np.sqrt(np.maximum(0, 7.2 ** 2 - X[(x < 7.2) & (Y > 15) & (Y < 19.3)] ** 2)); z[(x < 9) & (Y > 30.4) & (Y < 35.7 - x * .45)] = WAND + .4; return z
if __name__ == '__main__':
    D = json.load(open(sys.argv[1])); a = np.asarray(Image.open(sys.argv[2]).convert('RGB'), np.float32)
    Image.fromarray(ortho(a, D['kamera'], X0 + D['mitte'], X1 + D['mitte'], Y0, Y1, M, lambda X, Y: tiefe(X - D['mitte'], Y), proj).clip(0, 255).astype('uint8')).save(sys.argv[3], quality=93)
