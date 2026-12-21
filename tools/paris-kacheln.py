# Ganz Paris für die App: aus der Ausgabe von paris-gesamt-prep.py
#  - welt/paris/kacheln/<i>_<j>.json  Häuser einer 500-m-Kachel (nur geladen, wenn sie in Sicht kommt, dann offline gespeichert)
#  - welt/paris/kacheln/index.json    Liste der Kacheln
#  - welt/paris/boden-<teil>.webp     Bodenbild rund um jeden Stadtteil: Straßen (auch über die Seine = Brücken), Parks, Wasser
# Aufruf: python3 tools/paris-kacheln.py daten.json [stadt]   (stadt = Ordner unter welt/, ohne Angabe paris; London: london)
import json, math, os, sys
from PIL import Image, ImageDraw
D = json.load(open(sys.argv[1])); R = os.path.join(os.path.dirname(__file__), '..', 'welt', sys.argv[2] if len(sys.argv) > 2 else 'paris')
LAT0, LON0 = D['o']; TILE = D['tile']; KX0 = math.cos(LAT0 * math.pi / 180) * 111320
os.makedirs(os.path.join(R, 'kacheln'), exist_ok=True)
idx = {}
for i, j, fp, rd in D['tiles']:
    if not fp: continue
    json.dump({'h': fp}, open(os.path.join(R, 'kacheln', f'{i}_{j}.json'), 'w'), separators=(',', ':'))
    idx[f'{i}_{j}'] = len(fp)
json.dump({'o': [LAT0, LON0], 'tile': TILE, 'k': idx}, open(os.path.join(R, 'kacheln', 'index.json'), 'w'), separators=(',', ':'))
print(len(idx), 'Kacheln,', sum(idx.values()), 'Häuser')
def und(a, s):
    o = a[:s]; x = z = 0
    for k in range(s, len(a) - 1, 2): x += a[k]; z += a[k + 1]; o += [x, z]
    return o
S = json.load(open(os.path.join(R, 'stadt.json'))); BODEN = S.get('boden', '#D9CCB4')
ROADS = [und(r, 1) for r in D['roads']] + [und(r, 1) for t in D['tiles'] for r in t[3]]
PARKS = [und(p, 0) for p in D['parks']]
for teil in S['teile']:
    T = json.load(open(os.path.join(R, teil))); la, lo = T['origin']; kx = math.cos(la * math.pi / 180) * 111320
    # globale Meter -> Stadtteil-Meter (über Länge/Breite, damit die Erdkrümmung stimmt)
    tx = lambda gx, gz: ((LON0 + gx / KX0 - lo) * kx, -(LAT0 - gz / 110540 - la) * 110540)
    R1 = T['radius'] + 3600; SZ = 2048; SC = 4  # 4-fach gezeichnet, dann verkleinert = glatte Kanten
    img = Image.new('RGB', (SZ * SC, SZ * SC), BODEN); g = ImageDraw.Draw(img)
    px = lambda gx, gz: (lambda p: ((p[0] + R1) / (2 * R1) * SZ * SC, (p[1] + R1) / (2 * R1) * SZ * SC))(tx(gx, gz))
    pts = lambda a: [px(a[k], a[k + 1]) for k in range(0, len(a) - 1, 2)]
    for p in PARKS: g.polygon(pts(p), fill='#A9C08A')
    for w in D['water']:
        g.polygon(pts(w[0]), fill='#4F7FA3', outline='#C9BBA2')
        for h in w[1:]: g.polygon(pts(h), fill=BODEN)
    mpp = 2 * R1 / (SZ * SC)
    for r in sorted(ROADS, key=lambda r: r[0]):
        g.line(pts(r[1:]), fill='#B4AEA3' if r[0] >= 10 else '#BDB8AE', width=max(1, round(r[0] / mpp)), joint='curve')
    out = os.path.join(R, 'boden-' + teil.replace('.json', '') + '.webp')
    img.resize((SZ, SZ), Image.LANCZOS).save(out, 'WEBP', quality=82, method=6)
    print(out, os.path.getsize(out) // 1024, 'KB, Halbbreite', R1, 'm')
