// Strömung im Fluss: Das Wasser zieht sichtbar flussabwärts, um Kurven und um Inseln herum (Davids Wunsch, 2027-01-01).
// Beim Laden wird einmal ausgerechnet, wohin das Wasser fließt: wie durch ein Rohr vom Zufluss zum Abfluss, an den Ufern entlang (Potentialströmung auf einem groben Raster).
// Das Ergebnis ist ein kleines Bild mit Richtung und Stärke. Die Grafikkarte verschiebt damit ein Wellenmuster; es kommen keine Dreiecke dazu.
// `weit`: die Flüsse ringsum bis zum Horizont (Bodenbild, gröber). Dort liegen mehrere Flussstücke; jeder Punkt aus von/nach gilt für das nächste Wasser in seiner Nähe.
export function stromFeld(THREE, { EXT, nass, von, nach, weit: RING }) {
  const st = RING ? 2 * EXT / 320 : Math.max(10, EXT / 80), n = Math.ceil(2 * EXT / st), N = n * n, X = i => -EXT + (i + .5) * st, W = new Uint8Array(N); let da = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (nass(X(i), X(j))) { W[j * n + i] = 1; da++; }
  if (!da) return null;
  const nachbarn = (k, f) => { const i = k % n, j = (k - i) / n; if (i) f(k - 1); if (i < n - 1) f(k + 1); if (j) f(k - n); if (j < n - 1) f(k + n); }, rand = k => { const i = k % n, j = (k - i) / n; return i < 2 || j < 2 || i > n - 3 || j > n - 3; };
  // Brücken stehen in den Höhendaten als Land quer im Fluss: Lücken bis rund 70 m schließen (Wasser wachsen lassen, dann wieder schrumpfen)
  { const r = Math.max(1, Math.round(34 / st)), R = new Uint8Array(W), dehne = (Q, wert) => { for (let q = 0; q < r; q++) { const neu = []; for (let k = 0; k < N; k++) if (Q[k] !== wert) { let hat = false; nachbarn(k, m => { if (Q[m] === wert) hat = true; }); if (hat) neu.push(k); } for (const k of neu) Q[k] = wert; } }; dehne(R, 1); dehne(R, 0); for (let k = 0; k < N; k++) W[k] |= R[k]; }
  // Jedes Stück Wasser am Rand des Viertels ist Zufluss oder Abfluss, je nachdem, welcher Punkt aus `strom` in stadt.json näher liegt
  const ein = new Set(), aus = new Set(), S = [], gesehen = new Uint8Array(N), fern = (L, x, z) => Math.min(...L.map(p => Math.hypot(p[0] - x, p[1] - z)));
  if (RING) for (const [L, M] of [[von, ein], [nach, aus]]) for (const [x, z] of L) { let b = -1, bd = 500; for (let k = 0; k < N; k++) if (W[k]) { const d = Math.hypot(X(k % n) - x, X(Math.floor(k / n)) - z); if (d < bd) { bd = d; b = k; } } if (b >= 0) for (let k = 0; k < N; k++) if (W[k] && Math.hypot(k % n - b % n, Math.floor(k / n) - Math.floor(b / n)) < 9) M.add(k); }
  else for (let k0 = 0; k0 < N; k0++) if (W[k0] && rand(k0) && !gesehen[k0]) { const T = [k0]; gesehen[k0] = 1; let x = 0, z = 0; for (let q = 0; q < T.length; q++) { const k = T[q]; x += X(k % n); z += X(Math.floor(k / n)); nachbarn(k, m => { if (W[m] && rand(m) && !gesehen[m]) { gesehen[m] = 1; T.push(m); } }); } x /= T.length; z /= T.length; const M = fern(von, x, z) < fern(nach, x, z) ? ein : aus; for (const k of T) M.add(k); }
  if (!ein.size || !aus.size) return null;
  // Weg im Wasser vom Zufluss aus
  const G = new Float32Array(N).fill(-1), Q = [...ein]; for (const k of Q) G[k] = 0; let weit = 1; for (let q = 0; q < Q.length; q++) nachbarn(Q[q], m => { if (W[m] && G[m] < 0) { weit = G[m] = G[Q[q]] + 1; Q.push(m); } }); if (![...aus].some(k => G[k] > 0)) return null;
  // Druck ausgleichen: jedes Feld wird der Mittelwert seiner nassen Nachbarn, Zufluss und Abfluss bleiben fest
  const P = new Float32Array(N); for (const k of Q) P[k] = ein.has(k) ? 1 : aus.has(k) ? 0 : 1 - G[k] / weit; const innen = Q.filter(k => !ein.has(k) && !aus.has(k)), NB = innen.map(k => { const r = []; nachbarn(k, m => { if (G[m] >= 0) r.push(m); }); return r; });
  for (let r = 0; r < 400; r++) for (let a = 0; a < innen.length; a++) { const L = NB[a]; if (!L.length) continue; let s = 0; for (const m of L) s += P[m]; const k = innen[a]; P[k] += 1.8 * (s / L.length - P[k]); }
  const V = new Float32Array(N * 2), L = []; for (const k of Q) { const i = k % n, h = (m, ok) => ok && G[m] >= 0 ? P[m] : P[k]; V[k * 2] = h(k - 1, i > 0) - h(k + 1, i < n - 1); V[k * 2 + 1] = h(k - n, k >= n) - h(k + n, k < N - n); L.push(Math.hypot(V[k * 2], V[k * 2 + 1])); }
  L.sort((a, b) => a - b); const mitte = L[L.length >> 1] || 1;
  // Stärke: an engen Stellen etwas schneller, in stillen Ecken fast null; die Werte laufen zwei Felder weit ins Ufer hinein, damit am Rand nichts abreißt
  const D = new Uint8Array(N * 4), Z = new Uint8Array(N); for (const k of Q) { const l = Math.hypot(V[k * 2], V[k * 2 + 1]) || 1, s = l < mitte * .004 ? 0 : Math.min(1, .3 + Math.sqrt(l / mitte) * .45) / l; V[k * 2] *= s; V[k * 2 + 1] *= s; Z[k] = 1; }
  for (let r = 0; r < 2; r++) { const neu = []; for (let k = 0; k < N; k++) if (!Z[k]) { let a = 0, b = 0, c = 0; nachbarn(k, m => { if (Z[m]) { a += V[m * 2]; b += V[m * 2 + 1]; c++; } }); if (c) neu.push([k, a / c, b / c]); } for (const [k, a, b] of neu) { V[k * 2] = a; V[k * 2 + 1] = b; Z[k] = 1; } }
  for (let k = 0; k < N; k++) { D[k * 4] = Math.round(127.5 + 127.5 * V[k * 2]); D[k * 4 + 1] = Math.round(127.5 + 127.5 * V[k * 2 + 1]); D[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(D, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { bild: t, rand: n * st, n, richtung: (x, z) => { const i = Math.floor((x + EXT) / st), j = Math.floor((z + EXT) / st), k = j * n + i; return i >= 0 && j >= 0 && i < n && j < n && G[k] >= 0 ? [V[k * 2], V[k * 2 + 1]] : null; } };
}
// Wellenmuster ohne sichtbare Naht: Rot und Grün = Neigung, Blau = Höhe
let muster = null;
export function stromMuster(THREE) { if (muster) return muster; const n = 128, D = new Uint8Array(n * n * 4), H = new Float32Array(n * n), A = new Float32Array(n * n), B = new Float32Array(n * n); let s = 7; const z = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let w = 0; w < 46; w++) { const k = 2 + Math.floor(w / 4), f = z() * 6.283, a = Math.round(Math.cos(f) * k), b = Math.round(Math.sin(f) * k), ph = z() * 6.283, g = 1 / Math.sqrt(k); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (a * i + b * j) / n * 6.28319 + ph, c = Math.cos(q) * g * .1, l = j * n + i; H[l] += Math.sin(q) * g; A[l] += c * a; B[l] += c * b; } }
  const norm = F => { let q = 0; for (const v of F) q += v * v; q = Math.sqrt(q / F.length) * 2.6; return v => Math.max(0, Math.min(255, 127.5 + 127.5 * v / q)); }, h = norm(H), a = norm(A), b = norm(B); for (let k = 0; k < n * n; k++) { D[k * 4] = a(A[k]); D[k * 4 + 1] = b(B[k]); D[k * 4 + 2] = h(H[k]); D[k * 4 + 3] = 255; }
  muster = new THREE.DataTexture(D, n, n); muster.wrapS = muster.wrapT = THREE.RepeatWrapping; muster.magFilter = THREE.LinearFilter; muster.minFilter = THREE.LinearMipmapLinearFilter; muster.generateMipmaps = true; muster.needsUpdate = true; return muster; }
// Programmteil für die Grafikkarte: zwei Lagen wandern mit der Strömung und blenden ineinander über, damit sich das Muster nie verzerrt. Ergebnis: Neigung in d, hellere und dunklere Streifen in wStr, feiner Schaum in wSch
export const STROM_KOPF = "uniform sampler2D uStrom, uStromM; uniform float uStromR; float wStr = 0.0, wSch = 0.0;\n";
// gross: Maßstab des Musters (1 im Viertel; in der Ferne größer, sonst wäre es dort nicht zu sehen)
export const stromTeil = (gross = 1) => { const m = v => (v * gross).toFixed(1); return `{ vec2 v = texture2D(uStrom, (p + uStromR * 0.5) / uStromR).xy * 2.0 - 1.0; float l = max(length(v), 0.001); float ab = length(p - cameraPosition.xz), weg = ${m(7)} * (1.0 + min(ab, 450.0) / 130.0), f0 = fract(t / 6.0 + 0.35 * sin(p.x * 0.011) * sin(p.y * 0.013)), f1 = fract(f0 + 0.5), g = abs(1.0 - 2.0 * f0); vec2 r = v / l, a = p - v * weg * (f0 - 0.5), b = p - v * weg * (f1 - 0.5) + 37.0;
  vec3 m = mix(texture2D(uStromM, a / ${m(26)}).xyz, texture2D(uStromM, b / ${m(26)}).xyz, g) - 0.5;
  float q = mix(texture2D(uStromM, (a - r * ${m(7)}) / ${m(58)}).z + texture2D(uStromM, a / ${m(58)}).z + texture2D(uStromM, (a + r * ${m(7)}) / ${m(58)}).z, texture2D(uStromM, (b - r * ${m(7)}) / ${m(58)}).z + texture2D(uStromM, b / ${m(58)}).z + texture2D(uStromM, (b + r * ${m(7)}) / ${m(58)}).z, g) / 3.0 - 0.5;
  float k = smoothstep(0.03, 0.3, l), nahe = 1.0 - smoothstep(120.0, 500.0, ab); d += m.xy * 0.42 * k; wStr = (q * 1.9 + m.z * 0.5) * k; wSch = smoothstep(0.1, 0.3, q) * smoothstep(0.1, 0.34, m.z) * k * nahe; }`; };
