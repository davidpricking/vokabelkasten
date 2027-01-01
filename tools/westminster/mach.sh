#!/bin/sh
# Baukörper neu erzeugen: sh tools/westminster/mach.sh <parts.json> (OpenStreetMap-Elemente mit building:part und Geometrie)
for z in "parlament -185 -30 63.5 345" "abbey -372 -210 160 262"; do set -- "$1" $z; python3 tools/westminster/teile.py "$1" /tmp/$2.json $3 $4 $5 $6 || exit 1
python3 - $2 <<'P'
import json,sys
n=sys.argv[1];d=json.load(open(f'/tmp/{n}.json'))
for w in d['w']: w[:]=[round(v,1) for v in w[:6]]+[w[6]]
open(f'welt/london/{n}-daten.js','w').write('// Erzeugt von tools/westminster/teile.py aus OpenStreetMap (ODbL): w = Wandstücke, d = Dachflächen, g = Giebel, p = Strebepfeiler, s = Strebebögen\nexport default '+json.dumps(d,separators=(',',':'))+';\n')
P
done
