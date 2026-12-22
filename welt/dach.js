// Dachformen mit First: rechnet aus einem Grundriss und einer Dachform die Dachflächen, die Oberkanten der Wände und den First aus.
// Reine Rechnung ohne three.js, darum in tests/einheit.mjs prüfbar. Die Formen kommen aus LiDAR (tools/dachformen.py)
// oder, wo nichts gemessen ist, aus ueblich().
//
// Dachform [Form, Winkel°, t0, l0, R, First, Traufe, Neigung %], Längen in dm, Höhen in dm über Boden:
// 2 Sattel, 3 Walm, 4 Graben (London: zwei Flächen fallen zu einer Rinne in der Mitte). Bezugspunkt ist der Mittelwert der Ecken.

const mitte = pts => { let x = 0, z = 0; for (const p of pts) { x += p[0]; z += p[1]; } return [x / pts.length, z / pts.length]; };

// Vieleck an a·l + b·t + c ≥ 0 abschneiden (Ecken als [l, t])
function schnitt(q, [a, b, c]) {
  const out = [];
  for (let k = 0; k < q.length; k++) {
    const p = q[k], r = q[(k + 1) % q.length], f = a * p[0] + b * p[1] + c, g = a * r[0] + b * r[1] + c;
    if (f >= 0) out.push(p);
    if ((f > 1e-9 && g < -1e-9) || (f < -1e-9 && g > 1e-9)) { const s = f / (f - g); out.push([p[0] + (r[0] - p[0]) * s, p[1] + (r[1] - p[1]) * s]); }
  }
  return out;
}

// pts: Grundriss [[x, z], …]; dreiecke: Zerlegung des Grundrisses (Eckennummern).
// Ergebnis: flaechen [{ p: [[x, y, z] × 3], n: [nx, ny, nz] }], wand(a, b) → [[x, z, y], …] Oberkante von a nach b, first [x0, z0, x1, z1] oder null, y (Höhe des Firsts), traufe
export function dachBau(pts, form, dreiecke) {
  const [art, grad, t0, l0, r0, a0, tr, ng] = form, w = grad * Math.PI / 180, c = Math.cos(w), s = Math.sin(w), [cx, cz] = mitte(pts);
  const R = art === 3 ? r0 / 10 : 0, A = a0 / 10, ST = Math.max(.05, ng / 100), sg = art === 4 ? 1 : -1, T = tr / 10, Q = Math.max(0, (T - A) * sg / ST);   // ab Abstand Q waagerecht (Anbau)
  const L = (x, z) => [(x - cx) * c + (z - cz) * s - l0 / 10, -(x - cx) * s + (z - cz) * c - t0 / 10], X = (l, t) => { l += l0 / 10; t += t0 / 10; return [cx + l * c - t * s, cz + l * s + t * c]; };
  const abst = (l, t) => art === 3 ? Math.max(Math.abs(t), Math.abs(l) - R) : Math.abs(t), hoehe = (l, t) => A + sg * ST * Math.min(abst(l, t), Q);
  // Flächen: q = a·l + b·t + c gilt im Gebiet G (Halbebenen)
  const F = art === 3 ? [[[0, 1, 0], [[0, 1, 0], [-1, 1, R], [1, 1, R]]], [[0, -1, 0], [[0, -1, 0], [-1, -1, R], [1, -1, R]]], [[1, 0, -R], [[1, -1, -R], [1, 1, -R]]], [[-1, 0, -R], [[-1, -1, -R], [-1, 1, -R]]]]
    : [[[0, 1, 0], [[0, 1, 0]]], [[0, -1, 0], [[0, -1, 0]]]];
  const loc = pts.map(p => L(p[0], p[1])), flaechen = [];
  const dazu = (q, n) => { for (let k = 1; k + 1 < q.length; k++) { let d = [q[0], q[k], q[k + 1]]; const kr = (d[1][0] - d[0][0]) * (d[2][1] - d[0][1]) - (d[1][1] - d[0][1]) * (d[2][0] - d[0][0]); if (Math.abs(kr) < 1e-4) continue;
    if (kr > 0) d = [d[0], d[2], d[1]];   // Vorderseite nach oben
    flaechen.push({ p: d.map(([l, t]) => { const [x, z] = X(l, t); return [x, hoehe(l, t), z]; }), n }); } };
  for (const d of dreiecke) for (const [q, G] of F) {
    let v = d.map(k => loc[k]); for (const g of G) v = schnitt(v, g); if (v.length < 3) continue;
    const m = Math.hypot(1, ST), nl = -sg * ST * q[0] / m, nt = -sg * ST * q[1] / m;
    dazu(schnitt(v, [-q[0], -q[1], Q - q[2]]), [nl * c - nt * s, 1 / m, nl * s + nt * c]);
    dazu(schnitt(v, [q[0], q[1], q[2] - Q]), [0, 1, 0]);
  }
  // Knicklinien der Höhe, an denen eine Wand-Oberkante geteilt wird
  const K = art === 3 ? [[0, 1, 0], [1, -1, -R], [1, 1, -R], [1, 1, R], [1, -1, R], [0, 1, Q], [0, 1, -Q], [1, 0, R + Q], [1, 0, -R - Q]] : [[0, 1, 0], [0, 1, Q], [0, 1, -Q]];
  const wand = (a, b) => { const p = L(a[0], a[1]), q = L(b[0], b[1]), S = [0, 1];
    for (const [u, v, e] of K) { const f = u * p[0] + v * p[1] + e, g = u * q[0] + v * q[1] + e; if (f * g < 0) { const k = f / (f - g); if (k > .001 && k < .999) S.push(k); } }
    S.sort((x, y) => x - y); const out = [];
    for (const k of S) { const y = hoehe(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k); if (out.length && k - out.at(-1)[3] < 1e-6) continue;
      if (out.length > 1) { const [, , y0, k0] = out.at(-2), [, , y1, k1] = out.at(-1); if (Math.abs(y0 + (y - y0) * (k1 - k0) / (k - k0) - y1) < .01) out.pop(); }   // kein Knick: Punkt sparen
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, y, k]); }
    return out.map(o => o.slice(0, 3)); };
  // First: längstes Stück der Firstlinie im Grundriss
  let first = null;
  if (art !== 4 && Q > .1) { const S = [], e = 1e-6; loc.forEach((p, k) => { const q = loc[(k + 1) % loc.length]; if ((p[1] + e > 0) !== (q[1] + e > 0)) S.push(p[0] + (q[0] - p[0]) * p[1] / (p[1] - q[1])); }); S.sort((a, b) => a - b);
    let best = .8; for (let k = 0; k + 1 < S.length; k += 2) { const a = art === 3 ? Math.max(S[k], -R) : S[k], b = art === 3 ? Math.min(S[k + 1], R) : S[k + 1]; if (b - a > best) { best = b - a; first = [...X(a, 0), ...X(b, 0)]; } } }
  return { flaechen, wand, first, y: Math.max(A, T), traufe: Math.min(A, T) };
}

// Übliches Satteldach für ein Haus ohne gemessenes Dach: First quer zu den Brandmauern (brand: Richtung in Bogenmaß) oder längs der langen Seite.
// h: Gesamthöhe in m. Zu große, zu hohe oder verwinkelte Häuser bekommen null (flaches Dach).
export function ueblich(pts, h, brand = null) {
  const n = pts.length; if (n > 14 || h > 16 || h < 2.6) return null;
  let f = 0, lang = 0, w = 0; for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); f += a[0] * b[1] - b[0] * a[1]; if (l > lang) { lang = l; w = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  f = Math.abs(f) / 2; if (f > 420 || f < 8) return null;
  const [cx, cz] = mitte(pts), mass = w => { const c = Math.cos(w), s = Math.sin(w); let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const [x, z] of pts) { const l = (x - cx) * c + (z - cz) * s, t = -(x - cx) * s + (z - cz) * c; a = Math.min(a, l); b = Math.max(b, l); d = Math.min(d, t); e = Math.max(e, t); } return [b - a, e - d, (d + e) / 2]; };
  if (brand != null) w = brand + Math.PI / 2; let [l, t, t0] = mass(w); if (brand == null && l < t) { w += Math.PI / 2; [l, t, t0] = mass(w); }
  if (f / (l * t) < .55 || t > 16) return null;
  const hw = t / 2, hub = Math.min(3.4, hw * .62, h * .4); if (hub < .6) return null;
  let grad = Math.round(w * 180 / Math.PI), dreh = Math.floor(grad / 180); grad -= dreh * 180; if (dreh % 2) t0 = -t0;
  return [2, grad, t0 * 10, 0, 0, h * 10, (h - hub) * 10, hub / hw * 100];
}
