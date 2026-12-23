# Dachmaterial und Stockwerke je Haus aus IGN BD TOPO (Licence Ouverte 2.0) in die Paris-Daten schreiben.
#  - welt/paris/<teil>.json bekommt "dachstoff": eine Ziffer je Haus in data.b (gleiche Reihenfolge)
#  - welt/paris/kacheln/<i>_<j>.json bekommt "d": eine Ziffer je Haus in "h"
#  - dazu "stockwerke" (Stadtteile) bzw. "s" (Kacheln): Zahl der Geschosse (nombre_d_etages) als ein Zeichen 0-9a-z (Basis 36, 0 = unbekannt)
# Ziffer = erste Stelle des BD-TOPO-Codes materiaux_de_la_toiture: 1 Ziegel, 2 Schiefer, 3 Zink/Alu, 4 Beton, 9 Sonstiges, 0 unbekannt.
# stadt.js macht daraus die Dachform (1 steiles Walmdach, 2/3 Mansarde, 4/9 flach).
# Zuordnung: das BD-TOPO-Haus, in dessen Grundriss der Mittelpunkt des OSM-Hauses liegt, sonst der nächste BD-TOPO-Mittelpunkt bis 6 m.
# Aufruf: python3 tools/paris-daecher.py <zwischenspeicher-ordner>   (lädt per WFS von data.geopf.fr, bereits geladene Kacheln werden wiederverwendet)
import json, math, os, sys, urllib.request, concurrent.futures as cf

R = os.path.join(os.path.dirname(__file__), '..', 'welt', 'paris')
CACHE = sys.argv[1]; os.makedirs(CACHE, exist_ok=True)
WFS = ("https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&COUNT=5000&STARTINDEX={s}"
       "&PROPERTYNAME=materiaux_de_la_toiture,nombre_d_etages,geometrie&OUTPUTFORMAT=application/json&BBOX={a},{b},{c},{d},urn:ogc:def:crs:EPSG::4326")

def holen(name, lat0, lon0, lat1, lon1):
    """BD-TOPO-Häuser in einem Rechteck: Liste von [Ziffer, Außenring [[lon, lat], ...]], auf Platte zwischengespeichert."""
    p = os.path.join(CACHE, name + '.json')
    if os.path.exists(p): return json.load(open(p))
    out, s = [], 0
    while True:
        for versuch in range(5):
            try: d = json.load(urllib.request.urlopen(WFS.format(s=s, a=lat0, b=lon0, c=lat1, d=lon1), timeout=120)); break
            except Exception:
                if versuch == 4: raise
        for f in d['features']:
            g = f['geometry']
            if not g: continue
            ring = g['coordinates'][0][0] if g['type'] == 'MultiPolygon' else g['coordinates'][0]
            m = (f['properties'].get('materiaux_de_la_toiture') or '0')[:1]
            e = f['properties'].get('nombre_d_etages') or 0
            out.append([int(m) if m.isdigit() else 0, [[round(x, 7), round(y, 7)] for x, y, *_ in ring], max(0, min(35, int(e)))])
        if len(d['features']) < 5000: break
        s += 5000
    json.dump(out, open(p, 'w'), separators=(',', ':'))
    return out

def inpoly(x, y, q):
    c = False; j = len(q) - 1
    for k in range(len(q)):
        (ax, ay), (bx, by) = q[k], q[j]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: c = not c
        j = k
    return c

B36 = '0123456789abcdefghijklmnopqrstuvwxyz'
def zuordnen(bd, punkte):
    """punkte: Liste [lon, lat] -> (Dach-Ziffern, Stockwerk-Zeichen) als Text"""
    if not bd: return '0' * len(punkte), '0' * len(punkte)
    lat = punkte[0][1] if punkte else 48.86; kx = math.cos(lat * math.pi / 180) * 111320; G = {}
    for k, (m, ring, _) in enumerate(bd):
        xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
        for gx in range(int(min(xs) * kx // 20), int(max(xs) * kx // 20) + 1):
            for gy in range(int(min(ys) * 110540 // 20), int(max(ys) * 110540 // 20) + 1): G.setdefault((gx, gy), []).append(k)
    cen = [(sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)) for _, r, _ in bd]
    out = []; st = []
    for lon, la in punkte:
        gx, gy = int(lon * kx // 20), int(la * 110540 // 20); z = '0'; e = 0; best = 6.0
        for k in G.get((gx, gy), []):
            if inpoly(lon, la, bd[k][1]): z = str(bd[k][0]); e = bd[k][2]; best = -1; break
        if best > 0:
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    for k in G.get((gx + a, gy + b), []):
                        d = math.hypot((cen[k][0] - lon) * kx, (cen[k][1] - la) * 110540)
                        if d < best: best = d; z = str(bd[k][0]); e = bd[k][2]
        out.append(z); st.append(B36[e])
    return ''.join(out), ''.join(st)

def zaehlen(s): return {z: s.count(z) for z in sorted(set(s))}

# 1) Stadtteile
S = json.load(open(os.path.join(R, 'stadt.json')))
for teil in S['teile']:
    p = os.path.join(R, teil); T = json.load(open(p)); la, lo = T['origin']; kx = math.cos(la * math.pi / 180) * 111320
    pk = []
    for row in T['b']:
        q = [(row[i] / 10, row[i + 1] / 10) for i in range(5, len(row) - 1, 2)]
        x = sum(a for a, _ in q) / len(q); z = sum(b for _, b in q) / len(q); pk.append([lo + x / kx, la - z / 110540])
    r = T['radius'] + 100; dl, dn = r / 110540, r / kx
    bd = holen('teil-' + teil.replace('.json', ''), la - dl, lo - dn, la + dl, lo + dn)
    T['dachstoff'], T['stockwerke'] = zuordnen(bd, pk)
    json.dump(T, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(teil, len(pk), 'Häuser', zaehlen(T['dachstoff']), 'Stockwerke bekannt', len(pk) - T['stockwerke'].count('0'))

# 2) Kacheln
K = os.path.join(R, 'kacheln'); ix = json.load(open(os.path.join(K, 'index.json'))); la0, lo0 = ix['o']; TL = ix['tile']; kx0 = math.cos(la0 * math.pi / 180) * 111320
def kachel(key):
    i, j = map(int, key.split('_')); p = os.path.join(K, key + '.json'); D = json.load(open(p)); pk = []
    for f in D['h']:
        x = z = 0; k = 1; n = f[k]; k += 1; sx = sz = 0
        for q in range(n): x += f[k]; z += f[k + 1]; k += 2; sx += x / 4; sz += z / 4
        gx, gz = i * TL + sx / n, j * TL + sz / n; pk.append([lo0 + gx / kx0, la0 - gz / 110540])
    m = 30 / 110540
    bd = holen('k' + key, la0 - (j + 1) * TL / 110540 - m, lo0 + i * TL / kx0 - m, la0 - j * TL / 110540 + m, lo0 + (i + 1) * TL / kx0 + m)
    D['d'], D['s'] = zuordnen(bd, pk); json.dump(D, open(p, 'w'), separators=(',', ':'))
    return D['d']
with cf.ThreadPoolExecutor(6) as ex: alle = ''.join(ex.map(kachel, sorted(ix['k'])))
print(len(ix['k']), 'Kacheln', len(alle), 'Häuser', zaehlen(alle))
