"""steinton.py <r,g,b> <anteil> <helligkeit> <bild.webp …>: zieht die Farbe eines Scan-Bildes zum Steinton der Wand, an der er hängt (Zeichnung und Schatten bleiben), und setzt seine mittlere Helligkeit (0–255)."""
import sys, numpy as np
from PIL import Image
ton = np.array([float(x) for x in sys.argv[1].split(',')]); ton /= ton @ [.3, .59, .11]; an, ziel = float(sys.argv[2]), float(sys.argv[3])
for f in sys.argv[4:]:
    a = np.asarray(Image.open(f).convert('RGB')).astype(float); l = a @ [.3, .59, .11]; a = a * (1 - an) + l[..., None] * ton * an; m = np.median(l); a = 255 * np.clip(a / 255, 0, 1) ** (np.log(ziel / 255) / np.log(m / 255)); Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(f, quality=82); print(f, round(m), '->', ziel)
