# Freie 3D-Scans für die Welt

Macht aus einem freien 3D-Scan ein leichtes Netz für `welt/paris/scans/` (glb mit drei Stufen und ein Farbbild).

1. Scan als glTF herunterladen und nach `$SCANS/<kennung>/` entpacken. Nur freie Lizenzen (CC0, CC BY, CC BY-SA), Urheber in `stadt.json` unter `quellen`. Die Scans selbst kommen nicht ins Repo.
2. Angaben in `stuecke.py` eintragen: Lage in Metern, was bleibt, Kopien für verdeckte Stellen, Dreiecke je Stufe.
3. `bash mach.sh <name>` (braucht Blender, `trimesh`, `numba` und `gltfpack`; etwa eine Minute).

Das leichte Relief für die Ferne macht `tools/foto-relief/portal.py` aus demselben Scan (Eintrag `scan` in `portale.py`).
