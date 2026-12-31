#!/bin/bash
# bash mach-bau.sh <bau> [stück …]: Scan vorbereiten, alle Stücke backen (3 zugleich) und packen
D=$(cd "$(dirname "$0")" && pwd); A=${ARBEIT:-/home/user/bdata/netz}; B=$1; shift
[ $# = 0 ] && python3 $D/bau.py vor $B
T=${*:-$(python3 -c "import json;print('stadt',*json.load(open('$A/$B/plan.json'))['teile'])")}
printf '%s\n' $T | xargs -P 3 -I{} sh -c "blender -b -noaudio -P $D/baubacken.py -- $A/$B {} 2>&1 | grep -E 'FERTIG|OHNE|rror|line ' ; python3 $D/bau.py packen $B {}"
