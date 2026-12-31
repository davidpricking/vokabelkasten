# Foto-Reliefs (Höhenbilder für welt/paris/reliefs)

Aus einem frei lizenzierten Foto (CC0, CC BY, CC BY-SA, gemeinfrei) wird ein Höhenbild. `photoRelief` in welt/stadt.js baut daraus ein Relief.
- Das Höhenbild speichert 16 bit Höhe: das obere Byte in R, das untere in G.
- B ist optional und hält das Feinbild für die Farbe (128 = neutral, 5 = Tür in Holzfarbe).

Tiefenmodell: Depth Anything V2 Small, ONNX, Apache 2.0.
- Die Datei `small.onnx` (ca. 100 MB) liegt nicht im Repo.
- Lege sie neben die Skripte (Quelle: onnx-community/depth-anything-v2-small, Datei onnx/model.onnx).
- Benötigt: `pip install onnxruntime numpy pillow scipy`.

Schritte:
1. `python3 tiefe.py foto.jpg name H x0 y0 x1 y1`. Das schneidet das Foto zu und schreibt name.npy mit der Tiefe, H Pixel hoch.
2. Für ein Relief mit flacher Rückwand (Tafeln, Fries): `python3 hoehenbild.py name x0 y0 x1 y1 breite f`. Das zieht die Ebene ab und schreibt hm_name.png.
   - Der Rahmen x0…y1 steht in Pixeln des Zuschnitts.
   - f ist die npy-Breite geteilt durch die Zuschnitt-Breite.
3. Für eine Fassade mit Feinbild und Türen: `python3 fassade.py name foto x0 y0 x1 y1 kh [türschwelle]`.

Quelle und Urheber immer in welt/paris/stadt.json unter „quellen“ eintragen.

## Farbige Reliefs (Portale, Königsgalerie von Notre-Dame)

`portal.py` macht aus freien Fotos ein farbiges Relief, `portale.py` enthält die Angaben je Bild (Bezugsfoto mit Punkten in Metern, Fotos, Umriss, Türwand, Tiefe).

1. Arbeitsordner anlegen, darin `small.onnx` (Depth Anything V2 Small) und die leeren Ordner `cache` und `aus`.
2. `FOTOS=/pfad/zu/tmp-fotos-paris python3 …/tools/foto-relief/portal.py nd-rot nd-nord`
3. `aus/<name>.webp` (Farbe) und `aus/<name>.png` (Höhe) nach `welt/paris/reliefs/` kopieren. Feld und Tiefenbereich in `welt/paris/notredame.js` müssen zu `portale.py` passen.

Passen Tag- und Nachtfoto nicht von selbst zusammen, stehen in `portale.py` Punktpaare von Hand (`paare`).
