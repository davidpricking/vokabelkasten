#!/usr/bin/env python3
"""Nacharbeit an welt/london/stpauls.json für Millennium Bridge und Globe (nach tools/stadt-osm.mjs laufen lassen, mehrfach erlaubt).
Peter's Hill: Der Fußgängerplatz vor der Brücke liegt auf einem Bauwerk, das die Bodendaten (DTM) wegrechnen. Höhen nach dem Oberflächenmodell (DSM) der Environment Agency: Platz 11,2 m, Treppen hinunter zum Fluss.
Vorher tools/london-themse.py laufen lassen (die Themse und der falsche Kanal).
Rampe am Südufer: Der Weg zwischen den beiden Brückenarmen zählt als Brücke, seine Höhen stehen in stadt.json (`brueckenhoehe`)."""
import json, sys
p = sys.argv[1] if len(sys.argv) > 1 else "welt/london/stpauls.json"
s = json.load(open(p)); d = s["dem"]
def setz(x, z, h):
    i, j = round((x - d["x0"]) / d["step"]), round((z - d["z0"]) / d["step"]); k = j * d["n"] + i; d["h"][k] = round(h * 10)
STUFEN = {28: 15.9, 32: 14.3, 36: 13.9, 40: 12.5, 44: 11.9, 48: 10.6}
for x in range(-4, 13, 4):
    for z in range(-20, 28, 4): setz(x, z, 16.2)
    for z, h in STUFEN.items(): setz(x, z, h)
# Rampe suchen: Weg vom Ende der Brückenarme (-8,3 / 349,3) nach Norden, der selbst keine Brücke ist
for i, r in enumerate(s["roads"]):
    if r[2:4] == [-83, 3493] and r[-1] < 3300 and i not in s["bridges"]: s["bridges"] = sorted(s["bridges"] + [i])
print("Brückenwege am Südufer:", [(i, s["roads"][i][2:]) for i in s["bridges"] if s["roads"][i][3] > 2900 and s["roads"][i][3] < 3600 and abs(s["roads"][i][2]) < 300])
json.dump(s, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
