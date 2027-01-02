#!/usr/bin/env python3
"""Stoffe für Shakespeare's Globe aus echten Fotos, nahtlos gekachelt: Reet vom Dach, Backstein der Gartenmauer, Eichenbalken, Kalkputz.
python3 stoffe.py <globe-10.jpg: Globetrotter Theatre London (2), Ricardalovesmonuments, CC BY-SA 4.0> <globe-02.jpg: Globe Theater London, Aiwok, CC BY-SA 3.0> <zielordner>
globe-stroh.webp 3,6 m x 3,6 m, globe-ziegel.webp 2,4 m breit und 16 Lagen hoch, globe-holz.webp vier Balken nebeneinander je 3 m lang, globe-putz.webp 2 m x 2 m."""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tower"))
import stein
from stein import quilt, schnitt, ton


def rand(a, o):
    """Waagerecht nahtlos: rechter Rand mit kleinster Abweichung in den linken geschnitten."""
    W = a.shape[1]; L = min(range(int(W * .6), W - o), key=lambda l: float(((a[:, :o] - a[:, l:l + o]) ** 2).mean())) if W > 600 else W - o; a = a[:, :L + o]; m = schnitt(((a[:, :o] - a[:, L:]) ** 2).sum(2)); z = a[:, :L].copy(); z[:, :o] = np.where(m[..., None], a[:, L:], a[:, :o]); return z


def main(f10, f02, ziel):
    A = Image.open(f10).convert("RGB"); k = A.width / 2000; B = Image.open(f02).convert("RGB"); q = B.width / 2000
    c = lambda I, s, b: np.asarray(I.crop([int(v * s) for v in b]), np.float32)
    # Reet: Streifen ohne First und Traufe, grobe Lichtunterschiede heraus
    Q = [c(A, k, b) for b in ((760, 302, 1100, 408), (1120, 302, 1470, 412))]; Q = [a * (110 / a.mean()) for a in Q]; Q = [a * .6 + a.mean(2, keepdims=True) * np.array([1.06, 1.0, .88]) * .4 for a in Q]  # etwas weniger Grün als auf dem Foto
    stein.GEW = np.array([.5, .5]); Z = quilt(Q, 512, 128, 40); Z = np.repeat(np.repeat(Z, 1, 0), 1, 1)
    Image.fromarray(ton(Z, (128, 116, 88), 1.12)).resize((512, 512), Image.LANCZOS).save(ziel + "/globe-stroh.webp", quality=74, method=6)
    # Backstein: Lagenhöhe aus der Wiederholung der Fugen, acht Lagen, zweimal versetzt übereinander
    a = c(A, k, (1225, 1128, 1630, 1198)); h = a.mean((1, 2)); h = h - h.mean(); ac = [float((h[:-i] * h[i:]).mean()) for i in range(10, 40)]; p = 10 + int(np.argmax(ac)); n = (len(a) // (2 * p)) * 2; s = int(np.argmin([abs(h[i]) * 0 - h[i] for i in range(p)])); n = ((len(a) - s) // (2 * p)) * 2
    a = a[s:s + n * p]; z = rand(a, 60); T = np.concatenate([np.roll(z if i % 2 == 0 else z[:, ::-1], i * 211, 1) for i in range(16 // n + 1)])[:16 * p]
    print("Lage", p, "px", n, "Lagen", T.shape); Image.fromarray(ton(T, (118, 84, 66), 1.05)).resize((1024, 512), Image.LANCZOS).save(ziel + "/globe-ziegel.webp", quality=72, method=6)
    # Balken: vier Pfosten, je Streifen in der Länge nahtlos
    S = []
    for x, y0, y1, w in ((1073.5, 450, 712, 8), (1073, 545, 712, 9), (1204.5, 440, 620, 5), (1074, 440, 600, 8)):
        b = Image.fromarray(c(B, q, (x - w / 2, y0, x + w / 2, y1)).astype(np.uint8)).resize((64, 560), Image.LANCZOS); b = np.asarray(b, np.float32); b = b * (100 / b.mean((0, 1), keepdims=True)) * np.array([1.0, .93, .84]); S.append(rand(b.transpose(1, 0, 2), 48).transpose(1, 0, 2))
    Image.fromarray(ton(np.concatenate(S, 1), (122, 110, 96), 1.15)).save(ziel + "/globe-holz.webp", quality=76, method=6)
    a = c(B, q, (1088, 535, 1195, 622)); a = a - np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((3, 3), Image.BILINEAR).resize((a.shape[1], a.shape[0]), Image.BICUBIC), np.float32) + 226; stein.GEW = np.array([1.]); Z = quilt([a], 256, 96, 32)
    Image.fromarray(ton(Z, (232, 230, 224), 1.5)).save(ziel + "/globe-putz.webp", quality=80, method=6)


if __name__ == "__main__":
    main(*sys.argv[1:])
