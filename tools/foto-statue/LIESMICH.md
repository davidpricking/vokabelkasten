# Vollplastik aus einem Seitenfoto (Reiterstandbild Ludwig XIII., Place des Vosges)

Für Statuen, von denen es keinen freien 3D-Scan gibt. Ergebnis: `welt/paris/reliefs/<name>.png` (Form) und `<name>-tex.jpg` (Fotoschattierung),
geladen mit `photoStatue` in `welt/stadt.js`.

1. `python3 -I maske.py foto.jpg x0 y0 x1 y1` – Ausschnitt um die Statue, Umriss aus der Fototiefe (Zweige fallen weg).
2. `python3 -I dicke.py 4.2` – spiegelt (Blick nach +x), misst in Metern (Länge Kopf bis Schweif), Dicke als Kreisquerschnitt (Poisson-Lösung, t = √h).
3. `python3 -I packen.py step=.025` – Breiten je Bereich (Kopf, Hals, Reiter, Arm, Beine, Stütze) aus Front- und Schrägfotos, Pferdebeine seitlich versetzt
   (nah −z, fern +z), Arm nach rechts vorn, Pferdekopf nach rechts gewandt (Frontfotos), Feinform aus der Fototiefe; schreibt louis13.png
   (links Vorderseite, rechts Rückseite, B = Abstand zum Umriss) und louis13-bein.png (Reiterbein als eigenes Netz, in der App gespiegelt für rechts).
4. `python3 -I kopf.py` – setzt den Kopf aus einem zweiten, astfreien Foto (Nr. 43) per Affinabbildung ein (a_kopf.png).
5. `python3 -I textur.py .025` – Fotoschattierung ohne Zweige, Kopf geglättet, genau auf das Gitter zugeschnitten.

6. `python3 -I arm.py` – rechter Arm mit Zeigehand (Zeigefinger gestreckt, Daumen hoch, drei Finger eingerollt) und linke Hand als echtes 3D-Netz:
   glatte Vereinigung von Kapseln, Marching Cubes → `louis13-arm.png` (Bytes im Grauwert-PNG: uint16-Punkte und Dreiecke, geladen mit `shapeMesh`). Schulter, Ellbogen, Handgelenk und Fingerspitze
   sind aus vier Fotos trianguliert (Kamerastandorte per Umriss-Abgleich mit dem Seitenmodell, Fotos 0, 18, 41, 6); packen.py nimmt den Arm aus dem Seitenumriss.
7. `python3 -I kopf3d.py foto6.jpg 2196 189 2550 566 0.001427 <seg-ordner> 0.93 .95 .25 .01 .45 ohne` – Kopf mit Gesicht als eigene Vollplastik aus dem Frontfoto:
   Umriss aus Fototiefe, Rundung (Poisson), Gesichtsrelief (Hochpass der Tiefe), Bild gespiegelt (Vorderseite −z). In der App so gedreht, dass die
   Vorderseite zum Kamerastandort von Foto 6 schaut (berechnet per Umriss-Abgleich). packen.py nimmt den alten Kopf aus dem Seitenumriss.

Die Bereichsgrenzen in packen.py gelten für dieses Foto (Meter ab Schweifende/Hufboden) und müssen für eine andere Statue neu gesetzt werden.
Fotos und Lizenzen: tools/staedte/fotos-louvre-marais-quellen.tsv (fotos3/…).
