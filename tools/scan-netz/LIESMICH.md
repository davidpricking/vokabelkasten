# Freie 3D-Scans für die Welt

Macht aus einem freien 3D-Scan ein leichtes Netz für `welt/paris/scans/` (glb mit drei Stufen und ein Farbbild).

1. Scan als glTF herunterladen und nach `$SCANS/<kennung>/` entpacken. Nur freie Lizenzen (CC0, CC BY, CC BY-SA), Urheber in `stadt.json` unter `quellen`. Die Scans selbst kommen nicht ins Repo.
2. Angaben in `stuecke.py` eintragen: Lage in Metern, was bleibt, Kopien für verdeckte Stellen, Dreiecke je Stufe.
3. `bash mach.sh <name>` (braucht Blender, `trimesh`, `numba` und `gltfpack`; etwa eine Minute).

Das leichte Relief für die Ferne macht `tools/foto-relief/portal.py` aus demselben Scan (Eintrag `scan` in `portale.py`).

## Ganzer Bau aus einem Scan

`bash mach-bau.sh arc` macht aus dem Scan des Arc de Triomphe ein leichtes Netz für die Stadt (zwei Stufen) und 25 feine Stücke für ganz nah (etwa 10 Minuten). Angaben je Bau stehen in `bau.py` unter `BAUTEN`: Lage, Trennebenen, was weg soll, was ergänzt wird. `welt/paris/scanbau.js` zeigt ihn.
Einzelne Stücke noch einmal: `bash mach-bau.sh arc unten-no`. Ändert sich nur der Farbton, genügt `python3 bau.py packen arc`.
`bash mach-bau.sh michel` macht dasselbe für die Fontaine Saint-Michel (neun Stücke, etwa 4 Minuten). Ein Scan, der von Bronze und Stein zugleich gefärbt ist, braucht dafür `bronze` und `stein_nur`, damit ergänzte Flächen die richtige Farbe bekommen.

`bash mach-bau.sh carree` macht dasselbe für die Cour Carrée des Louvre (21 Stücke, etwa 10 Minuten). Bei Sketchfab die Fassung `gltf` laden, die Fassung `glb` hat nur kleine Bilder. `hell` darf je Punkt auch drei Werte liefern (rot, grün, blau), um verschieden beleuchtete Seiten anzugleichen.

`bash mach-bau.sh observatoire`: Fontaine de l'Observatoire (sieben Stücke, etwa 4 Minuten). Helle Reste vom Himmel an dünnen Stäben fallen in `falsch` über die Bildhelligkeit weg.

`bash mach-bau.sh ludwig`: Reiterstatue Ludwigs XIV. an der Pyramide (vier Stücke, etwa 2 Minuten). Den Boden unter den Hufen sah kein Foto: `fuellstoff.py` belegt ihn mit der Struktur des Felsrands, die Bleiplatte mit der Haut des Pferds (`belag` in `bau.py`).

`ludwigstein.py` näht aus dem scharf fotografierten oberen Sockel Ludwigs XIV. den Stein für Schaft, Gesims und Stufen (`ludwig-stein.webp`), damit oben und unten dieselbe Farbe haben (David, 2027-01-01).

`bash mach-bau.sh carrousel`: Arc de Triomphe du Carrousel (17 Stücke, etwa 4 Minuten). Der Scan hat kein Foto; `lader` in `bau.py` liest Licht und Schatten je Punkt und gibt jedem Baustoff seine Farbreihe.

`bash mach-bau.sh vosges`: Brunnen der Place des Vosges (vier Stücke, etwa 2 Minuten).

`bash mach-bau.sh wallace`: Wallace-Brunnen (vier Stücke, etwa 2 Minuten). Das runde Bodenbild `wallace-boden.webp` ist die senkrechte Ansicht des Scans von oben (tools/foto-relief/scan.py `backe`), rund ausgeschnitten und in der Mitte mit Betongrau gefüllt.

`bash mach-bau.sh victorieuse`: La France victorieuse (vier Stücke, etwa 2 Minuten). Hier `flach=False`: Die ebenen Sockelwände bestehen aus wenigen großen, einfarbigen Dreiecken, die sonst für Lücken gehalten und dunkel gefüllt würden.

`bash mach-bau.sh maske`: Maske am Pont Neuf (ein Stück, unter einer Minute). Danach die Farbe an den Brückenstein angleichen: `python3 steinton.py 216,197,158 .85 176 ../../welt/paris/scans/maske-*.webp`. Die Anzeige ist `welt/paris/masken.js`.

`bash mach-bau.sh louvois` und `bash mach-bau.sh ladanse`: Louvois-Brunnen und „La Danse“ an der Opéra Garnier. Becken und Wasser des Brunnens baut `welt/paris/louvois.js`.
