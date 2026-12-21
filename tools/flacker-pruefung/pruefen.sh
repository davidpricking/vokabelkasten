#!/bin/bash
# Flacker-Prüfung: findet in allen Wahrzeichen eines Stadtteils sichtbare deckungsgleiche Flächen (z-fighting).
# Voraussetzung: im Repo-Ordner läuft ein Webserver auf Port 8765 (python3 -m http.server 8765), node + playwright, python3 + shapely.
# Aufruf aus dem Repo-Ordner: tools/flacker-pruefung/pruefen.sh <teil|""> <name>   z. B.  tools/flacker-pruefung/pruefen.sh cite cite
# STADT=london vor dem Aufruf prüft eine andere Stadt (Standard paris). FREI=7 vor dem Aufruf schaltet Stadtteile frei (Nachbarviertel mit prüfen).
# Ergebnis: je Wahrzeichen die Zahl der sichtbaren Flackerstellen, mit Maßen beider beteiligten Teile. Ziel: überall 0.
D="$(dirname "$0")"; mkdir -p /tmp/flacker
TEIL="$1" STADT="$STADT" FREI="$FREI" NM=1 N=600 node "$D/export.js" /tmp/flacker/$2.json > /dev/null 2>&1
python3 -I "$D/check.py" /tmp/flacker/$2.json | grep -v "^    "
TEIL="$1" STADT="$STADT" FREI="$FREI" N=600 node "$D/ray.js" /tmp/flacker/$2-hits.json 2>&1
