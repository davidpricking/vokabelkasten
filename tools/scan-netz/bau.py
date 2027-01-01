#!/usr/bin/env python3
"""Ganzer Bau aus einem freien 3D-Scan: ein leichtes Netz für die Stadt (zwei Stufen) und feine Stücke für ganz nah. Angaben je Bau in BAUTEN.
  python3 bau.py vor <bau>              Scan auf Meter bringen, Fehlstellen ergänzen, reinigen -> <ordner>/<bau>/voll.npz
  blender -b -P baubacken.py -- <ordner>/<bau> <stück>      verdichten, Farbe backen, an den Trennebenen schneiden (mach-bau.sh, viele Stücke zugleich)
  python3 bau.py packen <bau> [stück …] -> welt/paris/scans/<bau>-<stück>.glb und .webp"""
import sys, os, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'foto-relief'))
ARB = os.environ.get('ARBEIT', '/home/user/bdata/netz'); ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../welt/paris/scans'); INF = 99.

def arc():
    # „Arc de Triomphe, Paris (with texture)“ von HoangHiepVu, CC BY 4.0. Lage: x nach Norden, z zu den Champs-Élysées, y0 = Terrasse 0,6 m
    s = 1.2432; w = np.radians(20.223); c, q = np.cos(w), np.sin(w); ax, az = .0085, .0100      # der Scan steht ein halbes Grad schief: gerade richten
    M = np.array([[1, ax, 0], [-ax, 1, -az], [0, az, 1]]) @ np.c_[np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]]) * s, [-5.12 * s - ax * 20 + .13, 0, -1.17 * s - az * 20 + .1]] + np.array([[0, 0, 0, 0], [0, 0, 0, .6], [0, 0, 0, 0]])
    UNTEN, BODEN = 3.6, 1.95; DACH = (24.66, 13.3, 39.03), (22.65, 11.3, 40.4)
    def richten(V, F, U, T, W, st):
        """Unten verdeckten Autos und Zäune drei Pfeiler: der Fuß des vollständigen Pfeilers (Nordwest) wird für alle vier genommen, gespiegelt"""
        m = W(); durch = (np.abs(m[:, 0]) > 7.9) & (np.abs(m[:, 0]) < 21.6) & (np.abs(m[:, 2]) < 7.5); fuss = np.where(durch, 4.45, UNTEN); weg = m[:, 1] < fuss; nw = (m[:, 0] > 0) & (m[:, 2] < 0) & (m[:, 1] > BODEN - .3); quelle = nw & (m[:, 1] < fuss + .3)      # etwas höher als der Schnitt, damit keine Lücke bleibt
        Vn, Fn, Un, Tn = [V], [F[~weg]], [U], [T[~weg]]; u, inv = np.unique(F[quelle], return_inverse=True); f = inv.reshape(-1, 3); n = len(V)
        for sx, sz in ((1, 1), (-1, 1), (1, -1), (-1, -1)): Vn.append(V[u] * [sx, 1, sz]); Un.append(U[u]); j = weg[quelle] if sx * sz > 0 and sx > 0 else slice(None); Fn.append((f if sx * sz > 0 else f[:, ::-1])[j] + n); Tn.append(T[quelle][j]); n += len(u)
        # Oberseite des großen Gesimses sieht man von unten nicht, der Scan hat dort nur Fetzen: glatte Schräge
        (x0, z0, y0), (x1, z1, y1) = o['dach']; r = lambda x, z, y: [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]]; Vn.append(np.array(r(x0, z0, y0) + r(x1, z1, y1), float)); Un.append(np.full((8, 2), [.5, 1 - 3.5 / 256])); f = np.array([t for i in range(4) for j in [(i + 1) % 4] for t in ((i, i + 4, j), (j, i + 4, j + 4))]); Fn.append(f + n); Tn.append(np.full(len(f), st))
        return tuple(map(np.concatenate, (Vn, Fn, Un, Tn)))
    def hell(V):                                                               # die Durchgänge sind im Scan schon dunkel fotografiert, die App rechnet den Schatten noch einmal
        x, y, z = np.abs(V[:, 0]), V[:, 1], np.abs(V[:, 2]); t = np.clip((10.6 - z) / 3, 0, 1) * np.clip((21.6 - x) / 3, 0, 1) * (y < 31); return 1 + .75 * t
    T = {}
    for a, sx in (('n', 1), ('s', -1)):
        X = (0, INF) if sx > 0 else (-INF, 0)
        for b, sz in (('o', 1), ('w', -1)):
            Z = (10.2, INF) if sz > 0 else (-INF, -10.2); Zi = (0, 10.2) if sz > 0 else (-10.2, 0)
            FX = (11, 20.6) if sx > 0 else (-20.6, -11); FI = (FX, (6.2, 20.7), Z)      # die Figurengruppe für sich, mit besonders scharfer Farbe
            T['figur-' + a + b] = dict(k=FI, n=62000, bild=3072); T['unten-' + a + b] = dict(k=(X, (0, 20.7), Z), ohne=FI, n=14000, bild=1536); T['innen-' + a + b] = dict(k=(X, (0, 20.7), Zi), n=36000, bild=2048)
            T['mitte-' + a + b] = dict(k=(X, (20.7, 32.3), Z), n=50000, bild=2048); T['oben-' + a + b] = dict(k=(X, (32.3, INF), Z), n=60000, bild=2048)
        S = (20.5, INF) if sx > 0 else (-INF, -20.5); T['seite-' + a] = dict(k=(S, (20.7, 32.3), (-10.2, 10.2)), n=36000, bild=2048); T['oben-' + a] = dict(k=(S, (32.3, INF), (-10.2, 10.2)), n=45000, bild=2048)
    T['bogen'] = dict(k=((-20.5, 20.5), (20.7, INF), (-10.2, 10.2)), n=24000, bild=1024)
    o = dict(kennung='f5096afb', M=M, dach=DACH, richten=richten, hell=hell, boden=BODEN, stein=[186, 183, 179], teile=T, stadt=dict(stufen=[130000, 24000], bild=4096),
                falsch=lambda m, n, L: (m[:, 1] > 46.35) & (L > 172) | (m[:, 1] > 48.3) | (n[:, 1] > .3) & (m[:, 1] > 38.2) & (m[:, 1] < 40.35) | (np.abs(m[:, 0]) < 23.3) & (np.abs(m[:, 2]) < 12) & (m[:, 1] > 37.5) & (m[:, 1] < 40.2), glatt=lambda m, n: (n[:, 1] > .45) & ((m[:, 1] > 36) & (m[:, 1] < 40.6) | (m[:, 1] > 45.35) & (m[:, 1] < 46.35) | (m[:, 1] > 22.2) & (m[:, 1] < 23.6)))
    return o
def michel():
    # „Fontaine de Saint Michel - PBR“ von Dystopia, CC BY 4.0. Lage: x nach rechts, y nach oben (0 = Pflaster), z aus der Wand heraus. 1 Einheit = 1,5 m (26 m hoch)
    s, mx = 1.5, 1.06; M = np.c_[np.eye(3) * s, [-mx, .30, 0]]; INF = 99
    def richten(V, F, U, T, W, st):
        m = W(); x = np.abs(m[:, 0]); k = (x < 7.02) | (m[:, 1] > 18.2) & (x < 7.2) | (m[:, 2] > 1.6) & (np.abs(m[:, 0]) < 8.3)
        # Ausgefranste Reste, die michel.js selbst baut: Seiten der äußeren Säulen, zugedeckte Füße der Statuen, Seitenwände des Beckens
        y, z = m[:, 1], m[:, 2]; c = np.where(m[:, 0] < 0, 6.66, 6.51); k &= ~((y > 6.75) & (y < 13.3) & ((x > c + .35) | (x > c) & (z < .05)))
        k &= ~((y > 14.5) & (y < 15.02) & (z > -.12)) & ~((x > 4.2) & (z > 1.02) & (z < 4.75) & (y < 1.9))
        # Das rechte Wandfeld neben dem Engel sah der Fotograf schlecht: das linke, gespiegelt
        feld = lambda a: (a * m[:, 0] > 4.02) & (a * m[:, 0] < 6.12) & (m[:, 1] > 6.6) & (m[:, 1] < 14.1) & (m[:, 2] < .4); q = feld(-1); r = feld(1) & k; k &= ~r; n = len(V)      # das alte Feld bleibt 7 cm dahinter und schließt die Ritzen
        F = np.r_[F[k], F[q][:, ::-1] + n, F[r] + 2 * n]; T = np.r_[T[k], T[q], T[r]]; V = np.r_[V, V * [-1, 1, 1], V - [0, 0, .07]]; U = np.r_[U, U, U]
        import trimesh; q = np.unique((V * 500).round().astype(np.int64), axis=0, return_inverse=True)[1].ravel()[F]; e = np.sort(q[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); i = np.repeat(np.arange(len(F)), 3); a = np.lexsort(e.T); w = (e[a][1:] == e[a][:-1]).all(1); c = trimesh.graph.connected_component_labels(np.c_[i[a][1:][w], i[a][:-1][w]], node_count=len(F)); g = np.bincount(c)[c] > 150; return V, F[g], U, T[g]      # lose Splitter weg
    K = lambda x, y, z=(-INF, INF): (x, y, z); L, R = (-INF, -3.05), (3.05, INF); A = (-INF, INF); u, w, f = 4.4, 14.45, 18.95
    T = {'greif-l': dict(k=K(L, (0, u), (4.3, INF)), n=40000, bild=2048), 'greif-r': dict(k=K(R, (0, u), (4.3, INF)), n=40000, bild=2048), 'ring': dict(k=K((-3.05, 3.05), (0, u), (4.3, INF)), n=9000, bild=1024),
         'becken': dict(k=K(A, (0, u), (-INF, 4.3)), n=36000, bild=2048), 'engel': dict(k=K((-3.05, 3.05), (u, w)), n=75000, bild=3072), 'seite-l': dict(k=K(L, (u, w)), n=45000, bild=2048), 'seite-r': dict(k=K(R, (u, w)), n=45000, bild=2048),
         'fries': dict(k=K(A, (w, f)), n=60000, bild=3072), 'oben': dict(k=K(A, (f, INF)), n=50000, bild=2048)}
    # Zugedeckte Lücken: Böden der Becken kommen weg (dort steht Wasser), alles andere bekommt die Farbe der Umgebung
    return dict(kennung='eaf9fe64', M=M, richten=richten, hell=lambda V: np.ones(len(V)), boden=0., stein=[196, 176, 150], teile=T, stadt=dict(stufen=[90000, 18000], bild=4096), flach=True, bronze=True, ton=(0., [1.12, 1.10, 1.06]),
                falsch=lambda m, n, L: np.zeros(len(m), bool), glatt=lambda m, n: np.zeros(len(m), bool), weg=lambda m, n, e: (m[:, 1] < 4.6) & (m[:, 2] > .2) & (n[:, 1] > .25) | (m[:, 2] > .98) & (m[:, 1] < 2.2) | (np.abs(m[:, 0]) > 6.98) & (m[:, 1] < 18.4), stein_nur=lambda m: (m[:, 1] > 14.2) & (m[:, 1] < 15.6))
def etienne():
    # Portal von Saint-Étienne-du-Mont von Nicolas Diolez, CC BY 4.0. Lage: x nach rechts, y nach oben (0 = Pflaster), z aus der Wand heraus (0 = Wand). 1 Einheit = 1,12 m, abgeglichen mit den IGN-Laserhöhen
    s = 1.12; M = np.c_[np.eye(3) * s, [-.06 * s, 0, 2.35 * s]]; INF = 99; X = dict(l=(-INF, -2.22), m=(-2.22, 2.22), r=(2.22, INF)); T = {}
    for a in 'lmr': T['unten-' + a] = dict(k=(X[a], (0, 6.86), (-INF, INF)), n=42000, bild=2048); T['oben-' + a] = dict(k=(X[a], (6.86, INF), (-INF, INF)), n=60000 if a == 'm' else 45000, bild=3072 if a == 'm' else 2048)
    # Treppe und Pflaster baut kirchen.js selbst, breiter als im Scan; dazu weg, was hinter der Wand und seitlich nur ausgefranst ist
    def falsch(m, n, L): x, y, z = np.abs(m[:, 0]), m[:, 1], m[:, 2]; return (y < 1.36) & (z > .9) | (y < .5) | (z < -1.05) | (z < -.42) & (x > 5.6) | (x > 6.42) & (y < 10) & (z < .5) | (x > 6.44) | (x > 6.3) & (z < .25) | (y > 11.86) & (z < .2) | (n[:, 1] > .6) & (y < 1.36) & (z > .1)
    return dict(kennung='6af08f6b', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=0., stein=[205, 192, 170], teile=T, stadt=dict(stufen=[80000, 14000], bild=4096), flach=True, bronze=True, ton=(0., [1.04, 1.02, .98]),
                falsch=falsch, glatt=lambda m, n: np.zeros(len(m), bool), weg=lambda m, n, e: (m[:, 2] < -.3) & (e > .25))
def carree():
    # Louvre, Cour Carrée: alle vier Hofseiten, von HoangHiepVu, CC BY 4.0. Lage: x nach Osten, y nach oben (0 = Vorplatz der Pyramide, Hofpflaster 0,8 m), z nach Süden, 0 = Hofmitte (louvre.js, Rahmen K, u 150,9, v 47,4).
    # Maßstab aus den Wandabständen, Höhe stimmt dann auf 10 cm mit dem IGN-Laser überein (Brüstung 28,5 m); der Scan stand ein halbes Grad schief
    M = np.array([[-34.6425, 0, -159.8901, 3195.7624], [.27128, 163.6, -1.29751, 5919.7145], [159.8901, 0, -34.6425, 692.3797]]); R = 58.5; T = {}; X = (-INF, -35, -9, 9, 35, INF)
    for i in range(5):
        a, b = X[i], X[i + 1]; n = 52000 if i == 2 else 70000; k = (max(a, -R), min(b, R)); Q = R if i in (0, 4) else 55.5      # die Mittelbauten treten bis 57 m vor
        T[f'n{i}'] = dict(k=((a, b), (0, INF), (-INF, -Q)), n=n, bild=2048); T[f's{i}'] = dict(k=((a, b), (0, INF), (Q, INF)), n=n, bild=2048); T[f'o{i}'] = dict(k=((Q, INF), (0, INF), k), n=n, bild=2048); T[f'w{i}'] = dict(k=((-INF, -Q), (0, 24.6 if i == 2 else INF), k), n=n, bild=2048)
    T['w-oben'] = dict(k=((-INF, -55.5), (24.6, INF), (-9, 9)), n=50000, bild=2048)
    def falsch(m, n, L):
        x, y, z = m.T; ax, az = np.abs(x), np.abs(z); t = np.maximum(ax, az); q = np.where(ax > az, az, ax); west = (x < 0) & (ax > az)
        k = (t < 55.5) | (ax > 64) | (az > 64) | (y < .55) | (y < .95) & (n[:, 1] > .5) | (t > 62.9) & (q < 59)      # Pflaster, Dächer, Fetzen hinter der Wand
        oben = np.where(west, np.where(q < 9.4, 38.8, 27.9), np.where(q < 10.5, 33, 29.1)); k |= y > oben; return k | west & (q < 9.4) & (y > 26) & (t > 61.6) | west & (q >= 9.4) & (y > 25.3) & (t > 61.2)
    def hell(V):                                                               # jede Hofseite lag in anderem Licht: auf einen gemeinsamen Steinton bringen, das rußige Erdgeschoss etwas mehr
        x, y, z = V.T; lin = lambda c: (np.asarray(c, float) / 255) ** 2.2; ziel = lin([184, 170, 146]); g = np.stack([ziel / lin(c) for c in ([143, 126, 105], [113, 103, 97], [133, 121, 111], [103, 95, 91])]); w = np.stack([np.where(-x > np.abs(z), 1., 0), np.where(x > np.abs(z), 1., 0), np.where(-z >= np.abs(x), 1., 0), np.where(z >= np.abs(x), 1., 0)], 1)
        return (w @ g) * np.interp(y, [0, 8.5, 10, 18, 19, 24, 25.5], [1.32, 1.28, 1, 1, .78, .78, 1.0])[:, None]
    return dict(kennung='8d7f36be', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=hell, boden=.55, stein=[150, 138, 120], teile=T, stadt=dict(stufen=[230000, 36000], bild=4096), bronze=True, ton=(0., [1, 1, 1]), falsch=falsch, glatt=lambda m, n: np.zeros(len(m), bool))
def observatoire():
    # Fontaine de l'Observatoire (Carpeaux, Frémiet, Legrain) von HoangHiepVu, CC BY 4.0. Lage: x nach Osten, y nach oben (0 = Boden des großen Beckens), z nach Süden. 1 Einheit = 2,5 m (IGN-Laser: Spitze 7,1 m über dem Becken)
    s = 2.5; K = np.array([[1, -.0037, 0], [.0037, 1, .0078], [0, -.0078, 1]]) * s; c = np.array([.205, -7.43, 11.635]); M = np.c_[K, -K @ c]; INF = 99; a = 1.25; A = (-INF, INF)
    T = {'ost': dict(k=((a, INF), (0, 3.4), A), n=70000, bild=2048), 'west': dict(k=((-INF, -a), (0, 3.4), A), n=70000, bild=2048), 'sued': dict(k=((-a, a), (0, 3.4), (a, INF)), n=60000, bild=2048), 'nord': dict(k=((-a, a), (0, 3.4), (-INF, -a)), n=60000, bild=2048),
         'sockel': dict(k=((-a, a), (0, 3.4), (-a, a)), n=42000, bild=2048), 'figuren': dict(k=(A, (3.4, 5.35), A), n=80000, bild=3072), 'kugel': dict(k=(A, (5.35, INF), A), n=60000, bild=2048)}
    def falsch(m, n, L): r = np.hypot(m[:, 0], m[:, 2]); return (m[:, 1] < .12) | (L > 205) & (m[:, 1] > 5) | (m[:, 1] > 6.81) | (m[:, 1] < .62) & (n[:, 1] > .8) & (r < 3.7) | (m[:, 1] < .35) & (n[:, 1] > .7) & (r > 3.2)      # Beckenböden (dort steht Wasser), zugedeckte und ausgefranste Kuppe der Kugel (baut observatoire.js)
    return dict(kennung='2fd367e2', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.12, stein=[150, 140, 120], teile=T, stadt=dict(stufen=[90000, 18000], bild=4096), bronze=True, ton=(0., [1.08, 1.06, 1.03]),
                falsch=falsch, glatt=lambda m, n: np.zeros(len(m), bool))
def ludwig():
    # Reiterstatue Ludwigs XIV. an der Pyramide (nach Bernini, Bleiguss 1988) von HoangHiepVu, CC BY 4.0. Lage: x = Blickrichtung des Pferds, z = seine rechte Seite, y nach oben (0 = Pflaster). 1 Einheit = 0,42 m (Statue 3,6 m hoch); Gesims und Schaft des Sockels hat der Scan nur halb, sie baut ludwig.js
    s = .42; a = np.radians(3.6); K = np.array([[np.cos(a), 0, np.sin(a)], [.0098, 1, .0072], [-np.sin(a), 0, np.cos(a)]]) * s; c = np.array([4.055 * np.cos(a) + 5.9 * np.sin(a), 0, 4.055 * np.sin(a) - 5.9 * np.cos(a)]); M = np.c_[K, -K @ c + [0, 5.8 * s, 0]]; INF = 99; A = (-INF, INF)
    T = {'reiter': dict(k=(A, (4.55, INF), A), n=70000, bild=3072), 'vorn': dict(k=((.15, INF), (2.95, 4.55), A), n=65000, bild=3072), 'hinten': dict(k=((-INF, .15), (2.95, 4.55), A), n=65000, bild=3072), 'sockel': dict(k=(A, (-INF, 2.95), A), n=60000, bild=3072)}
    def belag(V, F, U, T, G, B, L):
        # Von oben hat den Felsboden unter den Hufen niemand fotografiert: Er bekommt die Struktur des Felsrands (der ist von der Seite scharf zu sehen), die Bleiplatte darum die Haut des Pferds
        import scan, fuellstoff as fs; pm = 600; fe = (-1.45, 1.45, -.95, .95); H, W = round((fe[3] - fe[2]) * pm), round((fe[1] - fe[0]) * pm); q = []
        for r, x in ((1, (-1.02, 1.08)), (-1, (-1.08, 1.02))): q.append(fs.eben(scan.backe(L, np.c_[scan.ansicht((r, 0, 0), (0, 1, 0)), [0, 0, 0]], (*x, 2.625, 2.755), pm, ss=1)[0].astype(float), 30))
        fels = fs.stoff(q, H, W, 64, 24); haut = fs.eben(scan.backe(L, np.c_[scan.ansicht((1, 0, 0), (0, 1, 0)), [0, 0, 0]], (-1.35, -.95, 3.93, 4.25), pm, ss=1)[0].astype(float), 40); haut = fs.stoff([haut], H, W, 110, 40)
        def wahl(unten):
            def w(m, n, T):
                x, y, z = m.T; fels = (np.abs(x - .06) < 1.06) & (np.abs(z) < .72); innen = (np.abs(x - .015) < 1.283) & (np.abs(z - .006) < .812)
                if unten: return innen & (y > 2.45) & (y <= 2.68) & ~((n[:, 1] < .45) & (y > 2.605) & (T != 2)) & ((n[:, 1] > -.2) | (y < 2.6)) & (T < 3)
                return (y > 2.68) & (y < 3.06) & ((T == 2) | (n[:, 1] > .4) & (y < 2.84) | (n[:, 1] > .72) & (y < 2.98)) | fels & (y > 2.45) & (y <= 2.68) & ((n[:, 1] > .4) | (T == 2))
            return w
        V, F, U, T, G, b1 = fs.belegen(V, F, U, T, G, B, wahl(False), fels * 1.12, fe, pm, schatten=.38); B = [*B, b1]; V, F, U, T, G, b2 = fs.belegen(V, F, U, T, G, B, wahl(True), haut, fe, pm, relief=.0015, schatten=.45); return V, F, U, T, G, [b1, b2]
    return dict(kennung='a0cc0e7e', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=2.24, stein=[128, 128, 130], teile=T, stadt=dict(stufen=[60000, 9000], bild=3072), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=lambda m, n, L: m[:, 1] < 2.25, glatt=lambda m, n: (m[:, 1] > 2.68) & (m[:, 1] < 2.84) & (n[:, 1] > .4), flach=True, weg=lambda m, n, e: np.zeros(len(m), bool), belag=belag)
def rausch(P):
    """weiches Rauschen −1 … 1 im Raum, für Flecken und Adern"""
    i = np.floor(P).astype(np.int64); f = P - i; f = f * f * (3 - 2 * f); s = 0
    for a in range(8):
        d = np.array([a & 1, a >> 1 & 1, a >> 2]); q = i + d; h = np.sin(q @ np.array([127.1, 311.7, 74.7])) * 43758.5453; s = s + (h - np.floor(h)) * np.prod(np.where(d, f, 1 - f), 1)
    return s * 2 - 1
def carrousel():
    # Arc de Triomphe du Carrousel von HoangHiepVu, CC BY 4.0: sehr feine Form, aber ohne Foto (nur Licht und Schatten je Punkt). Farben nach den wirklichen Baustoffen: heller Stein, Säulen aus rosa Marmor, Kapitelle aus Bronze, Fries aus rotem Marmor, Pferde aus grüner Bronze, zwei vergoldete Siegesgöttinnen
    # Lage: x längs, z nach Westen (Tuilerien), y0 = Pflaster. 1 Einheit = 0,44 m (ohne Quadriga 14,6 m hoch)
    s = .44; a = .4777; K = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]) * s; M = np.c_[K, np.array([-.8, 3.6, .9]) * s]; INF = 99; A = (-INF, INF)
    RAMPE = [[(74, 62, 50), (196, 178, 150), (243, 232, 211)], [(80, 70, 60), (206, 194, 174), (250, 243, 230)], [(78, 44, 38), (174, 114, 100), (236, 204, 190)], [(26, 30, 24), (84, 84, 62), (168, 158, 112)], [(56, 22, 20), (132, 62, 52), (186, 112, 96)], [(22, 36, 32), (82, 110, 96), (156, 186, 166)], [(84, 52, 12), (192, 146, 58), (250, 220, 138)]]
    def lader(M):
        D = os.path.join(os.environ.get('SCANS', '.'), '77f843b8/'); g = json.load(open(D + 'scene.gltf')); B = [np.fromfile(D + b['uri'], 'u1') for b in g['buffers']]; V, L, F, n = [], [], [], 0
        def feld(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = np.dtype({5126: 'f4', 5121: 'u1', 5123: 'u2', 5125: 'u4'}[a['componentType']]); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; w = t.itemsize * c; st = v.get('byteStride') or w; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.lib.stride_tricks.as_strided(B[v['buffer']][o:], (a['count'], w), (st, 1)).copy().view(t).reshape(-1, c)
        for m in g['meshes']:
            for p in m['primitives']: v = feld(p['attributes']['POSITION']); V.append(v[:, [0, 2, 1]] * [1, 1, -1]); L.append(feld(p['attributes']['COLOR_0'])[:, 0].astype(float)); F.append(feld(p['indices']).reshape(-1, 3).astype(int) + n); n += len(v)
        V, L, F = map(np.concatenate, (V, L, F)); P = V @ M[:, :3].T + M[:, 3]; m = P[F].mean(1); x, y, z = np.abs(m[:, 0]), m[:, 1], np.abs(m[:, 2]); q = P[F]; nn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12
        r = np.minimum(np.hypot(x - 7.85, z - 4.36), np.hypot(x - 3.23, z - 4.36)); S = np.zeros(len(F), int); S[(y > 11.2) & (z > 3.9)] = 1; S[(r < .52) & (y > 2.95) & (y < 8.72)] = 2; S[(r < .75) & ((y > 2.6) & (y <= 2.95) | (y >= 8.72) & (y < 9.5))] = 3; S[(y > 9.98) & (y < 10.5) & (np.abs(nn[:, 1]) < .5)] = 4; S[y > 15.72] = 5; S[(y > 15.72) & (x > 1.95) & (m[:, 2] > -1.45)] = 6
        # Himmelslicht und feine Alterung: Flecken, Regenspuren, Adern im Marmor
        N = np.zeros_like(P); [np.add.at(N, F[:, i], nn) for i in range(3)]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; fl = rausch(P * 1.1) * .5 + rausch(P * 3.1 + 7) * .3 + rausch(P * 9 + 3) * .2; spur = rausch(P * [7, .7, 7] + 11); ad = np.abs(rausch(P * [3, 2, 3] + 1.2 * rausch(P * 2.3)[:, None])); gr = np.unique((np.floor(P / .3).astype(np.int64) + 500) @ [1 << 24, 1 << 12, 1], return_inverse=True)[1].ravel(); rund = (np.bincount(gr, L) / np.bincount(gr))[gr]; v = (L ** .75 + .75 * (L - rund)).clip(.02, 1) * (.86 + .14 * N[:, 1]) * .98
        stein = v * (1 + .09 * fl) - .1 * np.clip(spur - .15, 0, 1) * (N[:, 1] < .4); marmor = v * .74 + .13 * fl + .26 * np.clip(1 - ad / .1, 0, 1); metall = v * .9 + .1 * fl; W = np.stack([stein, stein, marmor, metall, marmor * .95, metall, v * 1.02])
        u = W[S[:, None], F].clip(.01, .99).reshape(-1); U = np.c_[u * 255 / 256 + .5 / 256, 1 - (np.repeat(S, 3) * 16 + 8) / 128]
        h = np.linspace(0, 1, 256); bild = np.zeros((128, 256, 3), 'u1')
        for i, f in enumerate(RAMPE): bild[i * 16:i * 16 + 16] = np.stack([np.interp(h, [0, .55, 1], [c[j] for c in f]) for j in range(3)], 1)[None]
        return [(V[F].reshape(-1, 3), np.arange(3 * len(F)).reshape(-1, 3), U, bild)]
    T = {}
    for b, Z in (('o', (-INF, -2.9)), ('w', (2.9, INF))):
        for c, X in (('a', (-INF, 0)), ('b', (0, INF))):
            T[f'unten-{b}{c}'] = dict(k=(X, (0, 5.65), Z), n=30000, bild=1536); T[f'mitte-{b}{c}'] = dict(k=(X, (5.65, 10.9), Z), n=60000, bild=2048); T[f'oben-{b}{c}'] = dict(k=(X, (10.9, 15.5), Z), n=60000, bild=2048)
    for c, X in (('a', (-INF, -8.5)), ('b', (8.5, INF))): T['seite-' + c] = dict(k=(X, (0, INF), (-2.9, 2.9)), n=60000, bild=2048)
    T['innen'] = dict(k=((-8.5, 8.5), (0, 12), (-2.9, 2.9)), n=60000, bild=2048); T['quadriga'] = dict(k=((-8.5, 8.5), (12, INF), (-2.9, 2.9)), n=70000, bild=2048)
    return dict(kennung='77f843b8', lader=lader, M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.05, stein=[220, 205, 180], teile=T, stadt=dict(stufen=[130000, 22000], bild=4096), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=lambda m, n, L: (m[:, 1] < .06) | (m[:, 1] < .3) & (n[:, 1] > .9) | (np.abs(m[:, 2]) > 5.5) & (m[:, 1] < 1.3) | (np.abs(m[:, 2]) > 6.5) | (np.abs(m[:, 0]) > 9.8), glatt=lambda m, n: np.zeros(len(m), bool))
def vosges():
    # Einer der vier gleichen Brunnen der Place des Vosges (Ménager, 1825) von Rudy Outreville, CC BY 4.0. 1 Einheit = 1 m (Beckenrand im Luftbild 5,8 m). Becken und Wasser baut vosges.js
    K = np.eye(3); M = np.c_[K, [-.045, 0, -.365]]; INF = 99; A = (-INF, INF)
    def falsch(m, n, L): r = np.hypot(m[:, 0], m[:, 2]); y = m[:, 1]; return (y < .3) & (r > .62) | (y < .1) | (y > 3.78) | (n[:, 1] > .25) & ((y > 1.9) & (y < 2.27) & (r > .32) & (r < 1.19) | (y > 3.12) & (y < 3.62) & (r > .17) & (r < .62))      # Reste der Wasserflächen und der gefrorene Strahl an der Spitze
    T = {'unten': dict(k=(A, (-INF, 1.45), A), n=30000, bild=2048), 'schale-a': dict(k=((-INF, 0), (1.45, 2.4), A), n=60000, bild=2048), 'schale-b': dict(k=((0, INF), (1.45, 2.4), A), n=60000, bild=2048), 'oben': dict(k=(A, (2.4, INF), A), n=45000, bild=2048)}
    return dict(kennung='0f667422', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.1, stein=[150, 142, 128], teile=T, stadt=dict(stufen=[60000, 7000], bild=3072), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=falsch, glatt=lambda m, n: np.zeros(len(m), bool), flach=True, weg=lambda m, n, e: np.zeros(len(m), bool))
def wallace():
    # Wallace-Brunnen (Charles-Auguste Lebourg, 1872) von Maurice Svay, CC BY 4.0, Gusseisen. 1 Einheit = 1,03 m (Brunnen 2,71 m hoch), y 0 = Pflaster; das Pflaster mit dem Rost ist ein eigenes Bild (wallace-boden.webp, senkrechte Ansicht des Scans)
    s = 1.032; a = np.radians(31); K = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]) * s; M = np.c_[K, -K @ np.array([.0804, -.63, -.0172])]; INF = 99; A = (-INF, INF)
    T = {'fuss': dict(k=(A, (-INF, .72), A), n=45000, bild=2048), 'sockel': dict(k=(A, (.72, 1.24), A), n=45000, bild=2048), 'frauen': dict(k=(A, (1.24, 1.97), A), n=70000, bild=2048), 'kuppel': dict(k=(A, (1.97, INF), A), n=55000, bild=2048)}
    return dict(kennung='5be06c9f', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.03, stein=[38, 66, 58], teile=T, stadt=dict(stufen=[60000, 9000], bild=2048), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=lambda m, n, L: (m[:, 1] < .03) | (np.hypot(m[:, 0], m[:, 2]) > .8), glatt=lambda m, n: np.zeros(len(m), bool), flach=True, weg=lambda m, n, e: np.zeros(len(m), bool))
def victorieuse():
    # La France victorieuse (Antoine-François Gérard, 1809) auf dem nördlichen Sockel an der Place du Carrousel, von Dystopia, CC BY 4.0. 1 Einheit = 0,35 m (Grundriss 2,5 x 3,5 m aus OpenStreetMap, Höhe am Schatten im Luftbild geprüft), z = Blickrichtung
    s = .35; M = np.c_[np.eye(3) * s, np.array([.39, -.24, -1.78]) * s]; INF = 99; A = (-INF, INF)
    T = {'haus': dict(k=(A, (-INF, 4.05), A), n=25000, bild=3072), 'vorn': dict(k=(A, (4.05, 5.9), (-.1, INF)), n=60000, bild=2048), 'hinten': dict(k=(A, (4.05, 5.9), (-INF, -.1)), n=60000, bild=2048), 'oben': dict(k=(A, (5.9, INF), A), n=60000, bild=2048)}
    def belag(V, F, U, T, G, B, L):
        # Fotografiert wurde nur vom Boden aus. Auf dem Schoß laufen die Falten des Rocks weiter: das Bild von vorn, am Knie nach hinten umgeklappt. Alles andere Verwischte bekommt Stein aus dem Scan
        import scan, fuellstoff as fs; from scipy import ndimage as ni; pm = 500; un = fs.unscharf(V, F, U, T, B); x0, x1, y0, y1 = -.75, .85, 4.55, 6.0
        C, Z = scan.backe(L, np.c_[np.eye(3), [0, 0, 0]], (x0, x1, y0, y1), pm, ss=1); Z = np.where(Z < -1e8, 0, Z); h = (ni.gaussian_filter(Z, 3) - ni.gaussian_filter(Z, 45)).clip(-.035, .035); KZ, KY = 1.16, 5.50
        def rock(P, n): t = np.hypot(np.clip(KZ - P[..., 2], 0, 9), np.clip(P[..., 1] - KY, 0, 9)); return np.stack([(P[..., 0] - x0) * pm, (y1 - KY + .66 * t) * pm], -1)
        def schoss(m, n, T): x, y, z = m.T; return un & (x > -.47) & (x < .52) & (y > KY - .02) & (y < 6.25) & (z > -.1) & (n[:, 1] > .2)
        V, F, U, T, G, b1 = fs.belegen(V, F, U, T, G, B, schoss, C / 128., None, pm, lage=rock, hoehe=h, schatten=.25, fest=True); B = [*B, b1]; un = np.zeros(len(F), bool); un[T < len(B) - 1] = fs.unscharf(V, F[T < len(B) - 1], U, T[T < len(B) - 1], B)
        leiste = fs.eben(scan.backe(L, np.c_[scan.ansicht((1, 0, 0), (0, 0, -1)), [0, 0, 0]], (-.97, -.86, -1.1, 1.2), pm, ss=1)[0].astype(float), 30).transpose(1, 0, 2); stein = fs.stoff([leiste], 1900, 1900, 50, 20)
        V, F, U, T, G, b2 = fs.belegen(V, F, U, T, G, B, lambda m, n, T: (un | (n[:, 1] > .9) & (m[:, 1] < 4.75) & (T == 0)) & (m[:, 1] > 3.9), 1 + .55 * (stein - 1), None, pm, relief=.002, lang=.06, schatten=.3, lage=fs.dreiseitig(pm, 1900, 1900, [0, 5.75, 0]), eigen=True); return V, F, U, T, G, [b1, b2]
    return dict(kennung='62562707', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.02, stein=[158, 146, 130], teile=T, stadt=dict(stufen=[50000, 7000], bild=3072), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=lambda m, n, L: m[:, 1] < .02, glatt=lambda m, n: np.zeros(len(m), bool), flach=False, weg=lambda m, n, e: np.zeros(len(m), bool), belag=belag)
def maske():
    # Eine der 384 Steinmasken (Mascarons) am Gesims des Pont Neuf von Christian Lavigne, CC BY 4.0. Scan in Millimetern; Lage: z = aus der Wand heraus, y 0 = Oberkante, x 0 = Mitte. Die Rückplatte steht 6,7° schief und wird gerade gerückt
    K = np.array([[.7071, 0, .7071], [0, 1, 0], [-.7071, -.117, .7071]]) * .001; M = np.c_[K, [.078, -.418, -.0135]]; INF = 99; A = (-INF, INF)
    return dict(kennung='8bc9b959', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=-1, stein=[150, 138, 132], teile={'kopf': dict(k=(A, A, A), n=36000, bild=2048)}, stadt=dict(stufen=[3600, 300], bild=1024), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=lambda m, n, L: (m[:, 2] < .012) | (m[:, 1] < -.63) | (abs(m[:, 0]) > .26), glatt=lambda m, n: np.zeros(len(m), bool), flach=False, weg=lambda m, n, e: np.zeros(len(m), bool))
def ladanse():
    # „La Danse“ (Jean-Baptiste Carpeaux, 1869, Kopie von Paul Belmondo an der Opéra) von HoangHiepVu, CC BY 4.0: nur Gruppe und Sockel, die Mauer dahinter baut opera.js. x rechts, z aus der Wand, 1 Einheit = 0,19 m (Gesims über dem Bogen 8,35 m)
    s = .19; M = np.array([[0, 0, -s, -15.4 * -s], [0, s, 0, 16.7 * s + .2], [s, 0, 0, 20.95 * s]]); M[0, 3] = 15.4 * s; INF = 99; A = (-INF, INF)
    def falsch(m, n, L): return (m[:, 2] < .0) | (m[:, 2] > 2.15) | (np.abs(m[:, 0]) > 1.62) | (m[:, 1] < .12) | (m[:, 1] > 7.4) | (m[:, 2] < .25) & (np.abs(m[:, 0]) > 1.42) & (m[:, 1] < 4)
    T = {'sockel': dict(k=(A, (-INF, 2.62), A), n=30000, bild=2048), 'unten': dict(k=(A, (2.62, 4.7), A), n=80000, bild=2048), 'oben': dict(k=(A, (4.7, INF), A), n=80000, bild=2048)}
    def belag(V, F, U, T, G, B, L):
        # Von oben sah kein Foto hin: Stein vom Sockel derselben Gruppe statt verwischter Flecken
        import scan, fuellstoff as fs; pm = 400; un = fs.unscharf(V, F, U, T, B) | (T == belag.st)
        q = fs.eben(scan.backe(L, np.c_[np.eye(3), [0, 0, 0]], (-.95, .95, .24, .84), pm, ss=1)[0].astype(float), 24); stein = fs.stoff([q], 2000, 2000, 70, 24)
        V, F, U, T, G, b = fs.belegen(V, F, U, T, G, B, lambda m, n, T: un & (m[:, 1] > 2.45) & (n[:, 1] > -.3), (1 + 2.4 * (stein - 1)).clip(.45, 1.5) * np.array([178, 170, 161]) / 128, None, pm, relief=.003, lang=.06, schatten=.55, lage=fs.dreiseitig(pm, 2000, 2000, [0, 4.6, 1]), fest=True); return V, F, U, T, G, [b]
    return dict(kennung='3eb3104e', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.1, stein=[168, 160, 150], teile=T, stadt=dict(stufen=[50000, 8000], bild=2048), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=falsch, glatt=lambda m, n: np.zeros(len(m), bool), flach=True, weg=lambda m, n, e: np.zeros(len(m), bool), belag=belag)
def louvois():
    # Fontaine Louvois (Louis Visconti, Jean-Baptiste Klagmann, 1844) von HoangHiepVu, CC BY 4.0. 1 Einheit = 0,1165 m (Achteck des Beckens im IGN-Luftbild 12,1 m), um 22,5 Grad gedreht wie im Luftbild. Wasser baut louvois.js
    s = .1165; a = np.radians(22.5); K = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]) * s; M = np.c_[K, -K @ np.array([-.15, -47.8, 28.95])]; INF = 99; A = (-INF, INF); R = np.linalg.inv(K) * s
    def falsch(m, n, L): r = np.hypot(m[:, 0], m[:, 2]); y = m[:, 1]; q = np.abs(m @ R.T); d = np.max([q[:, 0], q[:, 2], (q[:, 0] + q[:, 2]) / 2 ** .5], 0); return (d > 6.13) | (y < .02) | (y < .8) & (r < 5.4) & (n[:, 1] > .45) | (y < 1.4) & (r > 2.6) & (d < 5.35) | (n[:, 1] > .2) & ((y > 2.9) & (y < 4.02) & (r < 3.2) | (y > 8.4) & (r < 1.36) & (y < 9.45))
    T = {**{'rand-' + n: dict(k=(x, (-INF, 1.1), z), n=26000, bild=2048) for n, x, z in (('a', (-INF, 0), (-INF, 0)), ('b', (0, INF), (-INF, 0)), ('c', (-INF, 0), (0, INF)), ('d', (0, INF), (0, INF)))}, 'fuss': dict(k=(A, (1.1, 2.75), A), n=60000, bild=2048), 'schale-a': dict(k=((-INF, 0), (2.75, 4.0), A), n=50000, bild=2048), 'schale-b': dict(k=((0, INF), (2.75, 4.0), A), n=50000, bild=2048), 'frauen': dict(k=(A, (4.0, 8.2), A), n=90000, bild=3072), 'oben': dict(k=(A, (8.2, INF), A), n=45000, bild=2048)}
    return dict(kennung='c642155f', M=M, richten=lambda V, F, U, T, W, st: (V, F, U, T), hell=lambda V: np.ones(len(V)), boden=.1, stein=[150, 146, 136], teile=T, stadt=dict(stufen=[80000, 10000], bild=3072), bronze=True, ton=(0., [1., 1., 1.]),
                falsch=falsch, glatt=lambda m, n: np.zeros(len(m), bool), flach=True, weg=lambda m, n, e: np.zeros(len(m), bool))
BAUTEN = dict(ladanse=ladanse, louvois=louvois, maske=maske, victorieuse=victorieuse, wallace=wallace, vosges=vosges, carrousel=carrousel, ludwig=ludwig, arc=arc, michel=michel, etienne=etienne, carree=carree, observatoire=observatoire)
def uv_farbe(B, uv): return B[((1 - uv[..., 1] % 1) * B.shape[0]).astype(int).clip(0, B.shape[0] - 1), (uv[..., 0] % 1 * B.shape[1]).astype(int).clip(0, B.shape[1] - 1)]

def vor(name):
    import scan; o = BAUTEN[name](); Z = f'{ARB}/{name}'; os.makedirs(Z, exist_ok=True); V, F, U, T, Li = [], [], [], [], []; nv = 0; ohne = []; schon = {}; i = -1
    for v, f, uv, t in o['lader'](o['M']) if 'lader' in o else scan.lade(o['kennung']):
        h = (t.shape, hash(t[::31, ::29].tobytes()))
        if h in schon: j = schon[h]; g = t @ np.array([.3, .59, .11]); p = uv[f].mean(1); Li.append(uv_farbe(g, p)); V.append(v @ o['M'][:, :3].T + o['M'][:, 3]); U.append(uv); F.append(f + nv); T.append(np.full(len(f), j)); nv += len(v); continue      # mehrere Teile mit demselben Bild
        i += 1; schon[h] = i; leer = t.shape[0] < 10; t = np.full((8, 8, 3), o['stein'], 'u1') if leer else t; Image.fromarray(t).save(f'{Z}/bild{i}.png', compress_level=1)
        g = t @ np.array([.3, .59, .11]); p = uv[f].mean(1) % 1; Li.append(np.full(len(f), 255.) if leer else g[((1 - p[:, 1]) * t.shape[0]).astype(int).clip(0, t.shape[0] - 1), (p[:, 0] * t.shape[1]).astype(int).clip(0, t.shape[1] - 1)])
        V.append(v @ o['M'][:, :3].T + o['M'][:, 3]); U.append(uv); F.append(f + nv); T.append(np.full(len(f), i)); nv += len(v); ohne.append(leer)
    V, U, F, T, Li = map(np.concatenate, (V, U, F, T, Li)); st = ohne.index(True) if True in ohne else len(ohne)
    p = V[F]; n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; m = p.mean(1); k = ~o['falsch'](m, n, Li); T = np.where(o['glatt'](m, n), st, T); F, T = F[k], T[k]
    if o.get('flach'):                                                         # zugedeckte Lücken: große Dreiecke mit einer einzigen Farbe
        P = V[F]; e = np.max([np.linalg.norm(P[:, a] - P[:, a - 1], axis=1) for a in range(3)], 0); G4 = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, 1], [1, 3, 3]], float); G4 /= G4.sum(1)[:, None]; fl = np.zeros(len(F), bool)
        for t in np.unique(T): B = np.asarray(Image.open(f'{Z}/bild{t}.png').convert('RGB')); w = T == t; q = uv_farbe(B, np.einsum('ga,nad->ngd', G4, U[F[w]])).astype(float); fl[w] = q.std(1).max(1) < 1.6
        fl &= e > .07; m = P.mean(1); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; T = np.where(fl, st, T); x = fl & o['weg'](m, n, e); print('zugedeckt', fl.sum(), 'davon weg', x.sum()); F, T = F[~x], T[~x]; k = np.ones(len(F), bool); p = V[F]; n = n[~x]; m = m[~x]
    # Löcher hat der Scan mit grauen Dreiecken gefüllt: Sie bekommen die Farbe der nächsten echten Stelle (eine kleine Farbtafel, ein Bildpunkt je Dreieck)
    grau = np.flatnonzero((T == st) & ~o['glatt'](m[k], n[k]))
    if len(grau):
        from scipy.spatial import cKDTree; from scipy import ndimage as ni; echt = np.flatnonzero(T != st); q, i = cKDTree(V[F[echt]].mean(1)).query(V[F[grau]].mean(1), k=8 if not o.get('flach') else 60); i = echt[i]; Fa = np.zeros((*i.shape, 3))
        for t in np.unique(T[i]): B = np.asarray(Image.open(f'{Z}/bild{t}.png').convert('RGB')); w = T[i] == t; p = U[F[i[w]]].mean(1) % 1; Fa[w] = B[((1 - p[:, 1]) * B.shape[0]).astype(int).clip(0, B.shape[0] - 1), (p[:, 0] * B.shape[1]).astype(int).clip(0, B.shape[1] - 1)]
        TB = 256 if len(grau) < 63000 else 1024; tafel = np.full((TB, TB, 3), o['stein'], 'u1'); j = np.arange(len(grau)); mf = np.median(Fa, 1)
        if 'stein_nur' in o: w = o['stein_nur'](V[F[grau]].mean(1)); br = Fa[..., 0] < Fa[..., 2] * 1.12; Fb = np.where(br[..., None], np.nan, Fa); mf[w] = np.where((~br).sum(1)[w, None] > 5, np.nan_to_num(np.nanmedian(Fb[w], 1)), np.array(o['stein']) * .8)      # Gesims unter den Bronzefiguren: Stein, nicht Bronze
        tafel[8 + j // TB, j % TB] = mf; Image.fromarray(tafel).save(f'{Z}/bild{st}.png'); e = len(V); V = np.r_[V, V[F[grau]].reshape(-1, 3)]; U = np.r_[U, np.repeat(np.c_[(j % TB + .5) / TB, 1 - (8 + j // TB + .5) / TB], 3, 0)]; F[grau] = e + np.arange(3 * len(grau)).reshape(-1, 3)
    elif st == len(ohne): Image.fromarray(np.full((8, 8, 3), o['stein'], 'u1')).save(f'{Z}/bild{st}.png')
    ganz = np.flatnonzero((T == st) & o['glatt'](m[k], n[k])); e = len(V); V = np.r_[V, V[F[ganz]].reshape(-1, 3)]; U = np.r_[U, np.full((3 * len(ganz), 2), [.5, 1 - 3.5 / 256])]; F[ganz] = e + np.arange(3 * len(ganz)).reshape(-1, 3)
    V, F, U, T = o['richten'](V, F, U, T, lambda: V[F].mean(1), st); u, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); V, U = V[u], U[u]
    G = o['hell'](V); i = (name == 'arc') & (np.abs(U - [.5, 1 - 3.5 / 256]) < 1e-5).all(1); G[i & (np.abs(V[:, 0]) < 20.2) & (np.abs(V[:, 2]) < 9.7) & (V[:, 1] < 30)] = .2      # Simse in den Durchgängen: so dunkel wie die Wand daneben, sonst leuchten sie wie Schnee
    if 'belag' in o:                                                          # Flächen ohne Foto mit Stoff aus dem Scan belegen (fuellstoff.py)
        B = [np.asarray(Image.open(f'{Z}/bild{i}.png').convert('RGB')) for i in range(max(st + 1, len(ohne)))]; o['belag'].st = st; V, F, U, T, G, neu = o['belag'](V, F, U, T, G, B, [(v @ o['M'][:, :3].T + o['M'][:, 3], f, uv, t) for v, f, uv, t in scan.lade(o['kennung'])])
        for i, b in enumerate(neu): Image.fromarray(b).save(f'{Z}/bild{len(B) + i}.png')
    np.savez(f'{Z}/voll.npz', V=V.astype('f4'), F=F.astype('i4'), U=U.astype('f4'), T=T.astype('i4'), G=G.astype('f4')); json.dump(dict(teile=o['teile'], stadt=o['stadt'], boden=o['boden']), open(f'{Z}/plan.json', 'w')); print(name, 'voll', len(F), V.min(0).round(2), V.max(0).round(2), 'Bilder', len(ohne))
class Licht:
    """Lichtrichtung je Punkt, nur aus dem vollen Scan und dem Ort berechnet: So passen alle Stücke und Stufen zusammen, und das Licht springt nie von Dreieck zu Dreieck.
    Auf ebenen Wänden die Wand selbst; an Figuren zu zwei Dritteln die Richtung der Umgebung (die Farbe bringt die Schatten der Falten schon mit)"""
    def __init__(self, Z):
        from scipy.spatial import cKDTree; d = np.load(f'{Z}/voll.npz'); P = d['V'][d['F']].astype(float); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]) / 2; m = P.mean(1); a = np.linalg.norm(n, axis=1)
        def zellen(g): q = np.c_[np.floor(m / g), n > 0].astype(np.int64) + 5000; u, i = np.unique(q @ np.array([1 << 40, 1 << 26, 1 << 12, 4, 2, 1]), return_inverse=True); s = lambda w: np.bincount(i, w, len(u)); A = s(a) + 1e-12; return cKDTree(np.c_[s(m[:, 0] * a), s(m[:, 1] * a), s(m[:, 2] * a)] / A[:, None]), np.c_[s(n[:, 0]), s(n[:, 1]), s(n[:, 2])], A
        self.f, self.g = zellen(.05), zellen(.14)
    def feld(self, z, V, n0, k, r, ab):
        t, N, A = z; d, i = t.query(V, k=k, distance_upper_bound=2.6 * r); ok = np.isfinite(d); i = np.where(ok, i, 0); w = np.where(ok, np.exp(-(np.where(ok, d, 9) / r) ** 2), 0); e = N[i] / A[i][..., None]; w = w * np.clip((np.einsum('ijk,ik->ij', e, n0) - ab) / .3, 0, 1); s = np.einsum('ij,ijk->ik', w, N[i]); return s, (w * A[i]).sum(1) + 1e-12
    def __call__(self, V, n0):
        nm = lambda x: x / (np.linalg.norm(x, axis=1)[:, None] + 1e-9); s, A = self.feld(self.f, V, n0, 40, .09, -.2); leer = np.linalg.norm(s, axis=1) < 1e-9; s[leer] = n0[leer]; eben = np.clip((np.linalg.norm(s, axis=1) / A - .90) / .08, 0, 1); eben[leer] = 0; eben = eben * eben * (3 - 2 * eben); klein = nm(s)
        g, _ = self.feld(self.g, V, klein, 90, .45, -.75); return nm(klein * (.36 + .64 * eben)[:, None] + nm(g) * (.64 * (1 - eben))[:, None])
def ecknormalen(P, L): f = L.reshape(-1, 3); q = P[f].astype(float); n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); s = np.zeros((len(P), 3)); [np.add.at(s, f[:, i], n) for i in range(3)]; return s / (np.linalg.norm(s, axis=1)[:, None] + 1e-12)
def packen(name, nur):
    import subprocess, trimesh; Z = f'{ARB}/{name}'; os.makedirs(ZIEL, exist_ok=True); licht = Licht(Z); o = BAUTEN[name](); hoch, ton = o.get('ton', (-.22, [1.23, 1.165, 1.03]))
    for t in nur or ['stadt', *json.load(open(Z + '/plan.json'))['teile']]:
        d = np.load(f'{Z}/{t}.npz'); sz = trimesh.Scene(); zahl = 0; bild = Image.new('RGB', (2, 2))
        for g in sorted({k[2:] for k in d.files if k.startswith('V_')}):
            P, L, U = d['V_' + g], d['L_' + g], d['U_' + g]
            if not len(L): continue
            N = licht(P.astype(float), ecknormalen(P, L))[L]
            u, inv = np.unique(np.c_[L, (U.clip(0, 1) * 16383).round(), (N * 60).round()].astype(np.int64), axis=0, return_inverse=True); f = inv.ravel().reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; zahl += len(f); nn = u[:, 3:] / 60.; nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
            sz.add_geometry(trimesh.Trimesh(P[u[:, 0]], f, vertex_normals=nn, process=False, visual=trimesh.visual.TextureVisuals(uv=u[:, 1:3] / 16383., material=trimesh.visual.material.PBRMaterial(name=g, baseColorTexture=bild))), node_name=g, geom_name=g)
        roh = f'{Z}/{t}-roh.glb'; open(roh, 'wb').write(trimesh.exchange.gltf.export_glb(sz, include_normals=True)); aus = f'{ZIEL}/{name}-{t}'
        subprocess.run([os.environ.get('GLTFPACK', 'gltfpack'), '-i', roh, '-o', aus + '.glb', '-cc', '-kn', '-km', '-vp', '14', '-vt', '14', '-vn', '8'], check=True, stdout=subprocess.DEVNULL)
        c = np.asarray(Image.open(f'{Z}/{t}.png').convert('RGB'), float) / 255; ok = c.sum(2) > .02
        from scipy import ndimage as ni; li = c.sum(2); ok &= ~(ni.binary_dilation(~ok, iterations=7) & (li < .6 * ni.maximum_filter(li, 9)))      # halb schwarze Punkte am Rand der Bildstücke wären in der Stadt als dunkle Pünktchen zu sehen
        def fuellen(b, ok):
            if ok.shape[0] <= 4: return np.where(ok[..., None], b, b[ok].mean(0) if ok.any() else .5)
            h = ok.shape[0] // 2; q = (b * ok[..., None]).reshape(h, 2, h, 2, -1).sum((1, 3)); z = ok.reshape(h, 2, h, 2).sum((1, 3)); k = fuellen(q / np.maximum(z, 1)[..., None], z > 0); return np.where(ok[..., None], b, k.repeat(2, 0).repeat(2, 1))
        c = fuellen(c, ok)
        # was die Fotos nicht sahen (Oberseiten von Figuren), ist im Scan himmelblau: auf den Ton des Steins bringen. Dunkles (Fenstergitter) bleibt
        if not o.get('bronze'): li = c @ [.3, .59, .11]; bl = np.clip((c[..., 2] / np.maximum(c[..., 0], .02) - 1.05) / .05, 0, 1) * np.clip((li - .22) / .1, 0, 1) * np.clip((.74 - li) / .1, 0, 1); c = c * (1 - bl)[..., None] + ((li * .3 + .43) * bl)[..., None] * np.array([1.04, 1, .90])
        c = c * (np.maximum(c @ [.3, .59, .11], .02) / .7)[..., None] ** hoch * np.array(ton); m2 = c.max(2); c = c * (np.where(m2 > .8, .8 + .16 * np.tanh((m2 - .8) / .16), m2) / np.maximum(m2, 1e-3))[..., None]; b = Image.fromarray((c.clip(0, 1) * 255).astype('u1')); b.save(aus + '.webp', quality=70 if t != 'stadt' else 74, method=6)
        if t == 'stadt': b.resize((2048, 2048), Image.LANCZOS).save(aus + '-klein.webp', quality=74, method=6)
        print(t, zahl, 'Dreiecke', [os.path.getsize(aus + e) // 1024 for e in ('.glb', '.webp')], 'KB', 'belegt %.2f' % ok.mean(), flush=True)
if __name__ == '__main__': vor(sys.argv[2]) if sys.argv[1] == 'vor' else packen(sys.argv[2], sys.argv[3:])
