"""Flächen, die kein Foto sah (etwa der Boden unter einer Statue), mit echtem Stoff aus demselben Scan belegen statt mit einer Farbe.
stoff(): aus einem gut fotografierten Streifen eine große Fläche ohne sichtbare Wiederholung nähen. belegen(): Dreiecke verfeinern, Stoff von oben auflegen, leichtes Relief, Schatten an aufgehenden Teilen, Ton der echten Nachbarn."""
import numpy as np
from scipy import ndimage as ni
from scipy.spatial import cKDTree
GR = np.array([.3, .59, .11])
def eben(b, s):
    """große Helligkeitsunterschiede heraus, nur die Struktur bleibt (Mittel 1)"""
    return b / np.maximum(ni.gaussian_filter(b, (s, s, 0), mode='reflect'), 4)
def stoff(quellen, H, W, P=88, O=30, saat=3):
    """Nähen nach Efros und Freeman: Stücke überlappen, geschnitten wird dort, wo sie sich am wenigsten unterscheiden"""
    z = np.random.default_rng(saat); S = P - O; ny, nx = -(-(H - O) // S), -(-(W - O) // S); A = np.zeros((ny * S + O, nx * S + O, 3))
    def schnitt(e):                                                            # günstigster Weg von oben nach unten durch das Fehlerbild
        c = e.copy()
        for i in range(1, len(c)): l = np.pad(c[i - 1], 1, constant_values=1e9); c[i] += np.minimum(np.minimum(l[:-2], l[1:-1]), l[2:])
        m = np.zeros(e.shape); j = c[-1].argmin()
        for i in range(len(c) - 1, -1, -1):
            m[i, j:] = 1
            if i: a = max(j - 1, 0); j = a + c[i - 1, a:j + 2].argmin()
        return ni.gaussian_filter(m, 1.2)
    for iy in range(ny):
        for ix in range(nx):
            y, x = iy * S, ix * S; best = None; alt = A[y:y + P, x:x + P]
            for _ in range(160):
                q = quellen[z.choice(len(quellen), p=np.array([b.shape[1] for b in quellen]) / sum(b.shape[1] for b in quellen))]; a, b = z.integers(q.shape[0] - P + 1), z.integers(q.shape[1] - P + 1); s = q[a:a + P, b:b + P]; s = s[:, ::-1] if z.random() < .5 else s; d = ((s - alt) ** 2).sum(2); f = (d[:, :O].sum() if ix else 0) + (d[:O].sum() if iy else 0) + z.random() * 1e-6
                if best is None or f < best[0]: best = f, s, d
            _, s, d = best; m = np.ones((P, P))
            if ix: m[:, :O] = np.minimum(m[:, :O], schnitt(d[:, :O]))
            if iy: m[:O] = np.minimum(m[:O], schnitt(d[:O].T).T)
            A[y:y + P, x:x + P] = alt * (1 - m)[..., None] + s * m[..., None]
    return A[:H, :W]
def teilen(P, U, T, S, lang):
    """Kanten der gewählten Dreiecke halbieren, bis keine länger als lang ist; Nachbarn machen mit, damit keine Ritzen entstehen. P, U je Ecke"""
    key = lambda a: np.round(a * 2e4).astype(np.int64) @ np.array([73856093, 19349663, 83492791])
    for _ in range(60):
        a, b = P, np.roll(P, -1, 1); l = np.linalg.norm(a - b, axis=2); k = key(a.reshape(-1, 3)).reshape(-1, 3) + key(b.reshape(-1, 3)).reshape(-1, 3); E = np.unique(k[S][l[S] > lang])
        if not len(E): break
        w = np.isin(k, E); i = np.flatnonzero(w.any(1)); j = np.where(w[i], l[i], -1).argmax(1); r = np.arange(len(i)); o = (j[:, None] + np.arange(3)) % 3; p, u = P[i][r[:, None], o], U[i][r[:, None], o]; mp, mu = (p[:, 0] + p[:, 1]) / 2, (u[:, 0] + u[:, 1]) / 2
        P = np.r_[np.delete(P, i, 0), np.stack([p[:, 0], mp, p[:, 2]], 1), np.stack([mp, p[:, 1], p[:, 2]], 1)]; U = np.r_[np.delete(U, i, 0), np.stack([u[:, 0], mu, u[:, 2]], 1), np.stack([mu, u[:, 1], u[:, 2]], 1)]
        T = np.r_[np.delete(T, i), T[i], T[i]]; S = np.r_[np.delete(S, i), S[i], S[i]]
    return P, U, T, S
def belegen(V, F, U, T, G, B, wahl, tafel, feld, pm, relief=.007, lang=.028, schatten=.5, lage=None, eigen=False, hoehe=None, fest=False):
    """wahl(m, n, T): Dreiecke, die neuen Stoff bekommen. tafel: Stoff von oben gesehen (Mittel 1), feld = x0, x1, z0, z1, pm Bildpunkte je Meter; B: Bilder des Scans, das neue Bild kommt als letztes dazu.
    lage(Ecken, Normalen) → Bildpunkte je Ecke (sonst senkrecht von oben); eigen: Ton der bisherigen, verwaschenen Farbe behalten; hoehe: Relief in Metern als Bild, entlang der Fläche"""
    P, Q = V[F].astype(float), U[F].astype(float); g0 = G[F] if G.ndim == 2 else np.repeat(G[F][..., None], 3, 2); Q = np.concatenate([Q, g0], 2); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; S = wahl(P.mean(1), n, T)
    P, Q, T, S = teilen(P, Q, T, S, lang); m = P.mean(1); q = Q[:, :, :2].mean(1) % 1; Fa = np.zeros((len(P), 3))
    for t in np.unique(T): w = T == t; b = B[t]; Fa[w] = b[((1 - q[w, 1]) * b.shape[0]).astype(int).clip(0, b.shape[0] - 1), (q[w, 0] * b.shape[1]).astype(int).clip(0, b.shape[1] - 1)]
    kw = np.round(P[S] * 2e4).astype(np.int64).reshape(-1, 3); K, iK = np.unique(kw, axis=0, return_inverse=True); iK = iK.ravel(); X = K / 2e4      # Ecken der neuen Fläche
    nah = ~S & (np.abs(m[:, 1] - np.median(X[:, 1])) < .8); ufer = np.unique(np.round(P[nah] * 2e4).astype(np.int64).reshape(-1, 3), axis=0) / 2e4; rand = cKDTree(ufer).query(X)[0]
    hoch = cKDTree(m[nah]); d, i = hoch.query(X, k=60, distance_upper_bound=.22); ok = np.isfinite(d); j = np.flatnonzero(nah)[np.where(ok, i, 0)]; dh = m[j][..., 1] - X[:, 1][:, None]; w = np.where(ok, np.exp(-(np.where(ok, d, 1) / .07) ** 2) * np.clip((dh - .015) / .06, 0, 1), 0); ao = 1 - schatten * np.clip(w.sum(1) / 9, 0, 1)
    gut = np.arange(len(P)) if eigen else np.flatnonzero(nah & (Fa.max(1) - Fa.min(1) < 40) & (Fa.mean(1) > 60) & (Fa.mean(1) < 190) & (m[:, 1] > X[:, 1].min() - .02)); rt = .05 if eigen else .3; d, i = cKDTree(m[gut]).query(X, k=12 if eigen else 400); g = np.exp(-(d / rt) ** 2) + 1e-9; ton = (Fa[gut][i] * g[..., None]).sum(1) / g.sum(1)[:, None]
    if fest: ton[:] = 128                                                       # der Stoff bringt seine Farbe selbst mit
    ecken = iK.reshape(-1, 3)
    for _ in range(12):                                                        # Ton und Schatten weich verteilen
        for a in (ton, ao): z = np.zeros_like(a); c = np.zeros(len(a)); s = a[ecken].mean(1); [np.add.at(z, ecken[:, k], s) for k in range(3)]; [np.add.at(c, ecken[:, k], 1) for k in range(3)]; a[:] = z / (c if a.ndim == 1 else c[:, None])
    H, W = tafel.shape[:2]; C = P[S]; n = np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]); N = np.zeros_like(X); [np.add.at(N, ecken[:, k], n) for k in range(3)]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    px = np.stack([(C[..., 0] - feld[0]) * pm, (C[..., 2] - feld[2]) * pm], -1) if lage is None else lage(C, n); px = px.clip(1, [W - 2, H - 2]); lum = tafel @ GR
    if hoehe is None: h = ni.gaussian_filter(lum, .012 * pm) - ni.gaussian_filter(lum, .06 * pm); h = (h / (h.std() + 1e-9)).clip(-2, 2) * relief
    else: h = hoehe
    h = h[px[..., 1].astype(int), px[..., 0].astype(int)].ravel(); h = np.bincount(iK, h) / np.bincount(iK); X = X + (N if hoehe is not None else N * [0, 1, 0] if lage is None else N) * (h * np.clip(rand / .05, 0, 1))[:, None]
    P[S] = X[iK].reshape(-1, 3, 3); bild = (tafel * 128).clip(0, 255).astype('u1'); uv = np.stack([(px[..., 0] + .5) / W, 1 - (px[..., 1] + .5) / H], -1); Q[S] = np.concatenate([uv, (ton / 128 * ao[:, None])[iK].reshape(-1, 3, 3)], 2); T = T.copy(); T[S] = len(B)
    u, inv = np.unique(np.c_[P.reshape(-1, 3), Q.reshape(-1, 5)].astype('f4'), axis=0, return_inverse=True); print('belegt', S.sum(), 'Dreiecke, Ton', ton.mean(0).round()); return u[:, :3].astype(float), inv.reshape(-1, 3), u[:, 3:5].astype(float), T, u[:, 5:8].astype(float), bild
def unscharf(V, F, U, T, B, grenze=1.5):
    """Dreiecke, deren Bild keine feine Struktur hat: Dort sah kein Foto hin, das Scanprogramm hat nur Farbe verwischt"""
    w = np.array([[1, 1, 1], [3, 1, 1], [1, 3, 1], [1, 1, 3], [2, 2, 1], [1, 2, 2], [2, 1, 2]], float); w /= w.sum(1)[:, None]; aus = np.zeros(len(F), bool)
    for t in np.unique(T):
        g = (B[t] @ GR).astype('f4'); e = ni.uniform_filter(np.abs(g - ni.uniform_filter(g, 9)), 31); k = T == t; q = np.einsum('ga,nad->ngd', w, U[F[k]]) % 1; aus[k] = np.median(e[((1 - q[..., 1]) * g.shape[0]).astype(int).clip(0, g.shape[0] - 1), (q[..., 0] * g.shape[1]).astype(int).clip(0, g.shape[1] - 1)], 1) < grenze
    k = np.unique(np.round(V * 2e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel()[F]; e = np.sort(np.r_[k[:, :2], k[:, 1:], k[:, ::2]], 1); i = np.tile(np.arange(len(F)), 3); o = np.lexsort(e.T); w = (e[o][1:] == e[o][:-1]).all(1); a, b = i[o][1:][w], i[o][:-1][w]
    for _ in range(4): aus |= np.bincount(np.r_[a, b], np.r_[aus[b], aus[a]], len(F)) >= 2      # Nähte im Bild sehen scharf aus: einzelne Dreiecke mitten im Verwischten gehören dazu
    return aus
def dreiseitig(pm, H, W, mitte):
    """Lage für Stoffe ohne Richtung: je Dreieck von der Seite aufgelegt, zu der es schaut"""
    def lage(C, n): C = C - mitte; a = np.abs(n * [1, 1.15, 1]).argmax(1); i = np.array([[2, 1], [0, 2], [0, 1]])[a]; return np.stack([np.take_along_axis(C, np.repeat(i[:, None, k:k + 1], 3, 1), 2)[..., 0] for k in (0, 1)], -1) * pm + [W / 2, H / 2]
    return lage
