# Angaben je Stück: Kennung des Scans (Sketchfab), M = Scan -> Meter (x rechts, y oben, z zum Betrachter), was bleibt, Kopien für verdeckte Stellen, Dreiecke je Stufe, Bildgröße
import numpy as np
def lage(R, z0, a, b, c, d, tz):                                               # Wandebene (R, z0) und zwei Punkte a, b in Scan-Einheiten mit ihren Metern c, d
    R = np.array(R, float); sx = (d[0] - c[0]) / (b[0] - a[0]); sy = (d[1] - c[1]) / (b[1] - a[1]); return np.c_[np.array([R[0] * sx, R[1] * sy, R[2] * tz]), [c[0] - a[0] * sx, c[1] - a[1] * sy, -z0 * tz]]
def spitzbogen(x, y, w, ys, k): m = w * k - w / 2; dy = np.maximum(y - ys, 0); return np.abs(x) < np.sqrt(np.maximum((w * k) ** 2 - dy * dy, 0)) - m
STEIN = [.77, .705, .615]
STUECKE = {
 # „Notre Dame Door 09/2016“ von qgautier, CC BY 4.0. Unten verdeckte ein Zaun 1,8 m: zweite Reihe der Tugenden und Türbänder als Kopie
 'nd-gericht': dict(kennung='67107732', M=lage([[.99995, 0, .01023], [.00039, .99926, -.03837], [-.01022, .03837, .99921]], .412, (-.95, .15), (6.88, 6.0), (-6.45, 6.94), (6.45, 17.0), 1.68),
   behalten=lambda x, y, z: spitzbogen(x, y, 12.9, 7.55, .8) & (y > 1.95) & (z > -4.2), kopie=[((-6.5, 6.5, 1.95, 3.27), (0, -1.32, 0)), ((-6.5, 6.5, 1.95, 2.6), (0, -1.97, 0)), ((-2.46, -.32, 2.4, 4.9), (0, -2.45, 0)), ((.54, 2.74, 2.4, 4.9), (0, -2.45, 0))], ton=STEIN, stufen=[80000, 22000, 5000], bild=2048),
}
