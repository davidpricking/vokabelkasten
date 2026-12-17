# Reiterstandbild Ludwig XIII. (Place des Vosges) als 3D-Netz

Ergebnis: `welt/paris/reliefs/louis13-3d.png` (130 000 Dreiecke) und `louis13-3d-lite.png` (55 000), geladen mit `shapeMesh` in `welt/stadt.js` (`vosges()`).
Format wie die anderen Netze: Bytes im Grauwert-PNG, Kopf n, m, 4 (uint32-Indizes), Ursprung xyz + Maßstab, dann uint16-Punkte und Dreiecke.
Achsen: +x = Blickrichtung des Pferdes, +y = oben, +z = rechte Seite des Reiters, Höhe 3,8 m ab Plinthe.

Vorlagen (Sketchfab, alle CC BY 4.0, Download über die Sketchfab-API, nicht im Repo):
- Grundform: „Equestrian statue of Marcus Aurelius“, alessio.langella (ab82c5c1…)
- Gesicht: „Gustav II Adolf“, blenderizm (e1c14a39…)
- Unterkiefer: „Head of Antinous“, Fitzwilliam Museum (4ad04a92…)
- Linke Hand: „Hand Gesture1“, Nol22 (4373c37a…)
- Stiefel: „Renaissance Boots“, RomarovArt (c95b86db…)
- Schweif: „Louis XIV à Versailles“, pattarrian (6c562eca…)

Ablauf (Python 3, numpy/scipy/trimesh/pymeshlab/fast_simplification, Blender 4.0 im Hintergrund):
1. `man2.py n25.json n25.npz full`: Pferd spiegeln (linkes Vorderbein gehoben), Hals biegen, Reiter umformen (Arm, Kopf, Hand), Gesicht, Locken, Schweif-Scan, Unterschenkel weg (für die Stiefel).
2. `poisson.py` → `dec.py` → `dropsmall.py`: geschlossene Oberfläche.
3. Nachher angehängt (`merge.py`): Zügel, Locken, Stiefel (`boots2.py`), Hand (`handmodel.py`), Mantel links und rechts (Blender-Stoff: `clothprep*.py`, `cloth_sim.py`, `clothfin*.py`), Mähne (`mane.py`), Lederschurz (`skirt.py`).
4. `build.sh`: alles zusammen, verdünnen, Schatten-Bake (`ao.py`) für die Vorschau.
5. `pruef.py`: Umriss gegen 57 Commons-Fotos (mittlere Überdeckung 0,64).
Die Skripte enthalten noch die Arbeitspfade (/tmp/…) der Bau-Sitzung.
