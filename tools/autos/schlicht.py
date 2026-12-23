"""Macht aus der Ausgabe von autos3.py schlichte Autos im Modell-Stil: nur die einfache Stufe, keine Texturen, je Teil ein bis zwei matte Farben.
   Aufruf: python3 schlicht.py <autos3.json> <ziel.json>
   Grund: David fand die feinen, glänzenden Autos zu nah am Foto, sie passten nicht zu Häusern und Bäumen (23.12.2026)."""
import base64, json, sys
import numpy as np
d = json.load(open(sys.argv[1])); aus = []
for a in d["autos"]:
    teile = {}
    for k, t in a["fern"].items():
        c = np.frombuffer(base64.b64decode(t["c"]), "u1").reshape(-1, 3).astype(float); p = np.frombuffer(base64.b64decode(t["p"]), "<i2").reshape(-1, 3); hell = c.max(1); f = np.zeros((len(c), 3))
        if k == "lack": f[:] = 255
        elif k == "glas": f[:] = (96, 124, 146)
        elif k == "licht": f[:] = (214, 66, 52); f[p[:, 2] > 0] = (255, 241, 205)
        elif k == "rad": f[:] = (46, 48, 54); f[hell > 95] = (196, 200, 204)
        else: f[:] = (62, 66, 74); f[hell > 150] = (196, 200, 204)
        teile[k] = {"p": t["p"], "n": t["n"], "c": base64.b64encode(f.astype("u1").tobytes()).decode(), "i": t["i"]}
    aus.append({k: a[k] for k in ("name", "hoehe", "achsen")} | {"teile": teile})
json.dump({"quelle": d["quelle"], "autos": aus}, open(sys.argv[2], "w"), separators=(",", ":"), ensure_ascii=False)
