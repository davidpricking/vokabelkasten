#!/usr/bin/env python3
# Holt das Wetter für Paris und London bei MET Norway (api.met.no, CC BY 4.0) und schreibt wetter.json neben die App.
# Läuft stündlich als GitHub Action (.github/workflows/wetter.yml). So fragt das Handy nie einen fremden Server,
# es liest nur diese kleine Datei von GitHub Pages. Ohne Internet würfelt die Welt das Wetter wie bisher aus dem Datum.
# Inhalt: je Stadt eine Liste [Stunde in UTC als Unix-Zeit, Wetterart] in 3-Stunden-Stufen für die nächsten 2 Tage.
# Nur die Wetterart (keine Temperaturen), damit sich die Datei selten ändert und selten ein Commit nötig ist.
import json, sys, urllib.request

ORTE = {"paris": (48.857, 2.352), "london": (51.507, -0.128), "barcelona": (41.387, 2.170)}
UA = "vokabelkasten-wetter/1.0 https://github.com/davidpricking/vokabelkasten"


def art(sym):
    # MET-Symbole (z. B. "lightrainshowers_day") auf die Wetterarten der Welt
    s = sym.split("_")[0]
    if "snow" in s or "sleet" in s: return "schnee"
    if s == "fog": return "nebel"
    if s.startswith("light") and "rain" in s: return "niesel"
    if "rain" in s or "thunder" in s: return "regen"
    if s in ("clearsky", "fair"): return "klar"
    return "wolkig"


def stufen(daten, jetzt=None):
    # Je 3-Stunden-Stufe (0, 3, 6 … Uhr UTC) die Wetterart aus der ersten Stunde der Stufe
    import datetime as dt
    aus = {}
    for t in daten["properties"]["timeseries"]:
        z = dt.datetime.fromisoformat(t["time"].replace("Z", "+00:00"))
        if z.hour % 3: continue
        su = t["data"].get("next_1_hours") or t["data"].get("next_6_hours")
        if not su: continue
        k = int(z.timestamp())
        if k not in aus: aus[k] = art(su["summary"]["symbol_code"])
    ks = sorted(aus)
    if jetzt is not None: ks = [k for k in ks if k + 3 * 3600 > jetzt]
    return [[k, aus[k]] for k in ks[:16]]


def holen(lat, lon):
    rq = urllib.request.Request(f"https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={lat}&lon={lon}", headers={"User-Agent": UA})
    with urllib.request.urlopen(rq, timeout=30) as r: return json.load(r)


if __name__ == "__main__":
    import time
    ziel = sys.argv[1] if len(sys.argv) > 1 else "wetter.json"
    aus = {"quelle": "MET Norway, CC BY 4.0"}
    for name, (lat, lon) in ORTE.items(): aus[name] = stufen(holen(lat, lon), time.time())
    neu = json.dumps(aus, separators=(",", ":"))
    try: alt = open(ziel).read()
    except OSError: alt = ""
    if neu != alt: open(ziel, "w").write(neu)
    print("geändert" if neu != alt else "gleich", neu[:200])
