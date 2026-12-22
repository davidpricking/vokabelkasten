# Tiermodelle für die Welt (welt/tiere/)

Quellen (Sketchfab, CC BY 4.0, Nennung in stadt.json unter „quellen“):
- eichhoernchen.glb: „Eastern gray squirrel“ von Fayer Wildlife 3D, sketchfab.com/3d-models/111eaa6a9868485bb2ae71a9b409fbb8
- hirsch.glb: „Red deer 3d“ von SnowCrow, sketchfab.com/3d-models/2aacd34e7c0e43908053f54851ef3190

So entstanden (Blender 4):

    blender -b -P vorbereiten.py -- quelle.glb ziel.glb DREIECKE LAENGE_M TEXTUR_PX
    python3 naehte.py ziel.glb welt/tiere/ziel.glb

- Eichhörnchen: 3000 Dreiecke, 0,6 m, Textur 256. Hirsch: 5000 Dreiecke, 2,0 m, Textur 512.
- vorbereiten.py fügt alles zu einem Teil zusammen, verkleinert, stellt die Füße auf 0 (Kopf nach +z) und behält nur die Farbtextur.
- naehte.py füllt die Ränder um die Textur-Inseln mit Fellfarbe, sonst zeigen sich aus der Entfernung helle Nähte.
