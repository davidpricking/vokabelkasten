"""Entzerrt die Westfront (Kamera aus kamera_west.py): jeder Punkt der Wand bekommt die Farbe, die das Foto an seiner Stelle im Raum zeigt.
Aufruf: python3 fassade_west.py <kamera.json> <foto> <ziel.jpg>   (numpy, scipy, Pillow)"""
import json, sys, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from kamera_west import proj
M, X0, X1, Y0, Y1 = 60, -28.6, 28.6, 0, 66
XT = (-20.6, 19.45)
def tiefe(X, Y):
    """z je Bildpunkt: Türme, Säulen vorn, Rückwand der Vorhalle hinten"""
    x = np.abs(X + .58); z = np.full_like(X, 84.35); xt = np.minimum(np.abs(X - XT[0]), np.abs(X - XT[1]))
    v1 = (x < 17.6) & (Y > 3) & (Y < 15.3); z[v1] = 77.3; z[v1 & (np.min([np.abs(x - c) for c in (2.35, 4.2, 8.28, 10.1, 14.3, 16.15)], 0) < .78)] = 86.2
    z[(x < 17.9) & (Y >= 15.3) & (Y < 19.3)] = 86.3
    v2 = (x < 11.7) & (Y >= 19.3) & (Y < 28.8); z[v2] = 77.3; z[v2 & (np.min([np.abs(x - c) for c in (2.35, 4.2, 8.28, 10.1)], 0) < .7)] = 86.1
    z[(x < 12.4) & (Y >= 28.8) & (Y < 37)] = 86.1
    z[(x < 11.9) & (Y > 31) & (Y < 35.5 - x * .44)] = 85.9
    z[(Y > 30.3) & (x > 12.5) & (Y < 41.3)] = 84.1; z[(Y >= 41.3) & (xt < 7)] = 82.7; z[(Y >= 50) & (xt < 7)] = 80.4; z[(Y >= 57) & (xt < 7)] = 78.6
    return z
def ortho(a, c, x0, x1, y0, y1, M, tief, proj=proj):
    w, h = int(round((x1 - x0) * M)), int(round((y1 - y0) * M)); X, Y = np.meshgrid(x0 + (np.arange(w) + .5) / M, y1 - (np.arange(h) + .5) / M); T = tief(X, Y)
    u, v = proj(c, np.stack([X.ravel(), Y.ravel(), T.ravel()])); return np.stack([map_coordinates(a[..., i], [v - .5, u - .5], order=1, mode='nearest') for i in range(3)], 1).reshape(h, w, 3)
if __name__ == '__main__':
    D = json.load(open(sys.argv[1])); a = np.asarray(Image.open(sys.argv[2]).convert('RGB'), np.float32)
    Image.fromarray(ortho(a, D['kamera'], X0, X1, Y0, Y1, M, tiefe).clip(0, 255).astype('uint8')).save(sys.argv[3], quality=93)
