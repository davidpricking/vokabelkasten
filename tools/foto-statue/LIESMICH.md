# Vollplastik aus einem Seitenfoto (Reiterstandbild Ludwig XIII., Place des Vosges)

Für Statuen, von denen es keinen freien 3D-Scan gibt. Ergebnis: `welt/paris/reliefs/<name>.png` (Form) und `<name>-tex.jpg` (Fotoschattierung),
geladen mit `photoStatue` in `welt/stadt.js`.

1. `python3 -I maske.py foto.jpg x0 y0 x1 y1` – Ausschnitt um die Statue, Umriss aus der Fototiefe (Zweige fallen weg).
2. `python3 -I dicke.py 4.2` – spiegelt (Blick nach +x), misst in Metern (Länge Kopf bis Schweif), Dicke als Kreisquerschnitt (Poisson-Lösung, t = √h).
3. `python3 -I packen.py step=.025` – Breiten je Bereich (Kopf, Hals, Reiter, Arm, Beine, Stütze) aus Front- und Schrägfotos, Beine seitlich versetzt
   (nah −z, fern +z), Feinform aus der Fototiefe; schreibt louis13.png (links Vorderseite, rechts Rückseite, B = Abstand zum Umriss).
4. `python3 -I textur.py .025` – Fotoschattierung ohne Zweige, Kopf geglättet, genau auf das Gitter zugeschnitten.

Die Bereichsgrenzen in packen.py gelten für dieses Foto (Meter ab Schweifende/Hufboden) und müssen für eine andere Statue neu gesetzt werden.
Fotos und Lizenzen: tools/staedte/fotos-louvre-marais-quellen.tsv (fotos3/…).
