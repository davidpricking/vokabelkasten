# Opéra Garnier

Die Skripte machen aus freien Fotos die Bilder für `welt/paris/opera.js`. Die Urheber stehen in `welt/paris/stadt.json` unter `quellen`. Python braucht `numpy`, `scipy` und `Pillow`.

Reihenfolge:

1. `front.py`: Schauseite mit Relief.
2. `figuren.py`: Apollo, goldene Gruppen und Pferde auf dem Dach.
3. `seite.py`: Langseite, runder Seitenbau, Bühnenhaus.
4. `nord.py`: Rückseite und Mauerkachel `op-stein.webp`.
5. `sockel.py`: ersetzt am runden Seitenbau verdeckte Stellen durch Quaderwerk. Erst nach 3 und 4.
6. `vorplatz.py`: senkt in `welt/paris/opera.json` das Gelände vor der Freitreppe. Nach jedem neuen Erzeugen dieser Datei.
