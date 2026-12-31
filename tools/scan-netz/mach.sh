#!/bin/bash
# bash mach.sh <name …>: alle drei Schritte
D=$(cd "$(dirname "$0")" && pwd); A=${ARBEIT:-/home/user/bdata/netz}
for n in "$@"; do (python3 $D/netz.py vor $n && blender -b -noaudio -P $D/backen.py -- $A/$n $(cd $D && python3 -c "from stuecke import STUECKE as S;s=S['$n'];print(s['bild'],*s['stufen'])") 2>&1 | grep -E "VOLL|UV|FARBE|STUFE|Error|error" ; python3 $D/netz.py packen $n) & done; wait
