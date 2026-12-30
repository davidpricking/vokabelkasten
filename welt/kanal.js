// Kanal mit Schleusen (Camden, Regent's Canal): Wasser auf mehreren Höhen, Ufermauern, Schleusentore, Hausboote. Daten: tools/kanal.py
// Der Boden wird im Kanal nicht gezeichnet (Maske im Boden-Shader, stadt.js), darum bleiben die Ufer scharf, obwohl das Gelände nur ein grobes Raster hat.
import * as THREE from "../vendor/three.module.min.js";
const paare = (a, von) => { const p = []; for (let i = von; i + 1 < a.length; i += 2) p.push([a[i] / 10, a[i + 1] / 10]); return p; };

export function kanalLesen(d, EXT) {
  const flaechen = d.w.map(([y, ringe]) => ({ y: y / 10, r: ringe.map(r => paare(r, 0)) }));
  // Maske: 1 Bildpunkt = 1 m, weiche Kante, Schwelle ein halb
  const n = 2 * EXT, cv = document.createElement("canvas"); cv.width = cv.height = n; const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, n, n); g.fillStyle = g.strokeStyle = "#fff"; g.lineWidth = .3;
  g.beginPath(); for (const f of flaechen) for (const r of f.r) { r.forEach(([x, z], k) => k ? g.lineTo(x + EXT, z + EXT) : g.moveTo(x + EXT, z + EXT)); g.closePath(); } g.fill("evenodd"); g.stroke();
  const px = g.getImageData(0, 0, n, n).data, m = new Uint8Array(n * n); for (let i = 0; i < m.length; i++) m[i] = px[i * 4];
  const tex = new THREE.DataTexture(m, n, n, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const nass = (x, z) => { const i = Math.floor(x + EXT), j = Math.floor(z + EXT); return i >= 0 && j >= 0 && i < n && j < n && m[j * n + i] > 127; };
  const pegel = (x, z) => { let b = null, bd = 1e9; for (const f of flaechen) { let drin = false; for (const r of f.r) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin; bd = Math.min(bd, Math.hypot(ax - x, az - z)); } if (drin) b = f.y; } return b; };
  return { flaechen, tex, nass, pegel, ufer: d.u.map(a => ({ y: a[0] / 10, o: a[1] / 10, art: a[2], p: paare(a, 3) })), inseln: d.i.map(a => ({ y: a[0] / 10 + .41, r: paare(a, 1) })), tore: d.t.map(([x1, z1, x2, z2, o, u, s]) => ({ a: [x1 / 10, z1 / 10], b: [x2 / 10, z2 / 10], o: o / 10, u: u / 10, s })), weg: { y: d.m[0] / 10, p: paare(d.m, 1) }, EXT };
}

// Sammelt Vierecke und Kästen mit Farbe je Ecke in einem Netz
function sammler() { const P = [], F = [], c = new THREE.Color();
  const vier = (a, b, d, e, f) => { c.set(f); P.push(...a, ...b, ...d, ...a, ...d, ...e); for (let i = 0; i < 6; i++) F.push(c.r, c.g, c.b); };
  // Kasten zwischen zwei Punkten auf der Mittellinie (Breite b quer, Höhe von y0 bis y1)
  const balken = (x0, z0, x1, z1, b, y0, y1, f, y0b = y0, y1b = y1) => { const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l * b / 2, nz = (x1 - x0) / l * b / 2;
    const A = [x0 + nx, y0, z0 + nz], B = [x1 + nx, y0b, z1 + nz], D = [x1 - nx, y0b, z1 - nz], E = [x0 - nx, y0, z0 - nz], a = [A[0], y1, A[2]], q = [B[0], y1b, B[2]], d = [D[0], y1b, D[2]], e = [E[0], y1, E[2]];
    vier(a, q, d, e, f); vier(A, B, q, a, f); vier(D, E, e, d, f); vier(B, D, d, q, f); vier(E, A, a, e, f); vier(E, D, B, A, f); };
  const netz = (mat, schatten = true) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(F, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = schatten; m.receiveShadow = true; return m; };
  return { vier, balken, netz, P, F }; }

// Ein Narrowboat: rund 15 m lang und nur 2,1 m breit, sonst passt es nicht durch die Schleuse. Bug zeigt nach +x, Wasserlinie y = 0
const LACK = [["#1F4A3A", "#B5252B", "#E9C558"], ["#22355E", "#C23A2C", "#F0E3C0"], ["#7A1F26", "#2E5A3C", "#E9C558"], ["#2F6D7A", "#D98A2B", "#F3E9D2"], ["#4A2C5A", "#D0A23A", "#F3E9D2"], ["#8C2F1E", "#1F3E6B", "#F0D98C"]];
export function hausboot(art, L = 15) {
  const s = sammler(), [haupt, feld, zier] = LACK[art % LACK.length], h = L / 2, W = 1.04, schw = "#17181A";
  const rumpf = (x0, w0, x1, w1, y0, y1, f) => { for (const sd of [1, -1]) { const q = [[x0, y0, sd * w0 * .92], [x1, y0, sd * w1 * .92], [x1, y1, sd * w1], [x0, y1, sd * w0]]; sd > 0 ? s.vier(q[0], q[1], q[2], q[3], f) : s.vier(q[1], q[0], q[3], q[2], f); } };
  const X = [-h, -h + .5, -h + 1.6, h - 3.2, h - 1.8, h - .8, h], B = [.45, .85, W, W, .88, .5, .05];
  for (let i = 0; i < X.length - 1; i++) { const y1 = i > 2 ? .62 + (i - 2) * .09 : .6; rumpf(X[i], B[i], X[i + 1], B[i + 1], -.4, y1, schw); rumpf(X[i], B[i] + .02, X[i + 1], B[i + 1] + .02, y1 - .1, y1, i > 2 ? feld : "#26282B"); s.vier([X[i], .5, B[i]], [X[i + 1], .5, B[i + 1]], [X[i + 1], .5, -B[i + 1]], [X[i], .5, -B[i]], i === 0 || i > 3 ? "#7C5B3C" : "#3A3B3D"); }
  s.vier([-h, -.4, .42], [-h, .6, .45], [-h, .6, -.45], [-h, -.4, -.42], schw);
  // Aufbau mit Farbfeldern, Fenstern und Dach
  const a = -h + 2, b = h - 3.3, y1 = .5, y2 = 1.72, wu = .86, wo = .76;
  for (const sd of [1, -1]) { const w = (x0, x1, t0, t1, f, r = 0) => { const y = t => y1 + (y2 - y1) * t, z = t => sd * (wu + (wo - wu) * t + r), q = [[x0, y(t0), z(t0)], [x1, y(t0), z(t0)], [x1, y(t1), z(t1)], [x0, y(t1), z(t1)]]; sd > 0 ? s.vier(...q, f) : s.vier(q[1], q[0], q[3], q[2], f); };
    w(a, b, 0, 1, haupt); w(a + .25, a + 3.1, .16, .86, zier, .012); w(a + .33, a + 3.02, .2, .82, feld, .022); w(b - 1.9, b - .25, .16, .86, zier, .012); w(b - 1.82, b - .33, .2, .82, feld, .022);
    for (let x = a + 3.7; x < b - 2.6; x += 1.55) { w(x - .06, x + 1.01, .34, .86, "#D9D2BF", .012); w(x, x + .95, .4, .8, "#25323A", .024); } }
  s.vier([a, y1, wu], [a, y2, wo], [a, y2, -wo], [a, y1, -wu], haupt); s.vier([b, y1, -wu], [b, y2, -wo], [b, y2, wo], [b, y1, wu], haupt); s.vier([a - .012, y1, -.3], [a - .012, y1, .3], [a - .012, y2 - .1, .3], [a - .012, y2 - .1, -.3], feld);
  s.vier([a - .3, y2, wo + .05], [b + .2, y2, wo + .05], [b + .2, y2 + .08, 0], [a - .3, y2 + .08, 0], "#B9B4A6"); s.vier([a - .3, y2 + .08, 0], [b + .2, y2 + .08, 0], [b + .2, y2, -wo - .05], [a - .3, y2, -wo - .05], "#A9A497");
  // Leben auf dem Dach: Blumenkästen, Kohlesäcke, Fahrrad-Kiste, Schornstein; hinten Pinne
  const kiste = (x, z, l, b2, y0, y3, f) => s.balken(x - l / 2, z, x + l / 2, z, b2, y0, y3, f), D = y2 + .06;
  for (let k = 0; k < 4; k++) { const x = a + 1.4 + k * 2.3 + (art * 7 + k * 3) % 5 * .12; if ((art + k) % 3 === 0) { kiste(x, .2, .5, .4, D, D + .22, "#2B2C2E"); kiste(x + .55, .2, .5, .38, D, D + .2, "#37383A"); } else { kiste(x, .3, 1, .28, D, D + .18, feld); kiste(x, .3, .92, .24, D + .18, D + .38, (art + k) % 2 ? "#4F8A3C" : "#6A9A3E"); for (let j = 0; j < 4; j++) kiste(x - .34 + j * .22, .3, .1, .1, D + .38, D + .47, ["#E2467A", "#F2C230", "#E8503A", "#F6F0E4"][(j + art + k) % 4]); } }
  kiste(b - 2.4, -.4, .16, .16, D, D + .62, schw); kiste(b - 2.4, -.4, .19, .19, D + .44, D + .5, "#D8B13E"); s.balken(-h + .1, 0, -h + 1.5, 0, .06, 1.15, 1.2, "#C23A2C"); kiste(-h + .1, 0, .07, .07, .5, 1.2, "#D8D2C2");
  return s; }

// Baut alles in die Szene. hier: { scene, wasserMat, hGround, frei(x, z) = false, wo kein Boot liegen soll, hash, lite }
export function kanalBauen(K, { scene, wasserMat, hGround, hash, lite, frei = () => true, laub }) {
  const grp = new THREE.Group(); grp.name = "kanal"; scene.add(grp);
  { const P = []; for (const f of K.flaechen) { const [a, ...l] = f.r, sh = new THREE.Shape(a.map(([x, z]) => new THREE.Vector2(x, -z))); sh.holes = l.map(r => new THREE.Path(r.map(([x, z]) => new THREE.Vector2(x, -z)))); const g = new THREE.ShapeGeometry(sh).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) P.push(p.getX(i), f.y, -p.getY(i)); g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); const m = new THREE.Mesh(g, wasserMat); m.receiveShadow = true; grp.add(m); K.wasser = m; }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), s = sammler(), MAUER = ["#6E6257", "#7A6C5E", "#665B51", "#74675B"], KANTE = ["#B9B2A2", "#AFA898", "#C2BBAB"];
  // Ufer: Ziegelmauer bis unter das Wasser, helle Kantensteine; an den Schleusenkammern ein breiter, ebener Streifen aus Ziegelpflaster
  const seite = (x, z, nx, nz) => K.nass(x + nx * 1.6, z + nz * 1.6) ? -1 : 1;
  for (const u of K.ufer) { const p = [u.p[0]]; for (let i = 1; i < u.p.length; i++) { const [x0, z0] = u.p[i - 1], [x1, z1] = u.p[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4)); for (let k = 1; k <= n; k++) p.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]); }
    const N = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const mi = Math.floor(p.length / 2), sd = seite(...p[mi], ...N[mi]), H = p.map(([x, z], i) => { if (u.art === 2) return u.o + .42; const [nx, nz] = N[i]; if (u.art === 1) return Math.max(u.o + .42, hGround(x + nx * sd * 1.9, z + nz * sd * 1.9) + .1); return Math.min(u.y + 1.5, Math.max(u.y + .42, hGround(x + nx * sd * .8, z + nz * sd * .8) + .1)); });
    const B = u.art === 1 ? 1.9 : .5, aus = (i, b) => [p[i][0] + N[i][0] * sd * b, p[i][1] + N[i][1] * sd * b];
    for (let i = 0; i + 1 < p.length; i++) { const f = MAUER[Math.floor(hash(i * 3.1 + p[i][0]) * 4)], kf = KANTE[Math.floor(hash(i * 5.7 + p[i][1]) * 3)], [ax, az] = p[i], [bx, bz] = p[i + 1], [cx, cz] = aus(i, .5), [dx, dz] = aus(i + 1, .5);
      s.vier([ax, u.y - .8, az], [bx, u.y - .8, bz], [bx, H[i + 1] - .22, bz], [ax, H[i] - .22, az], f); s.vier([ax, H[i] - .22, az], [bx, H[i + 1] - .22, bz], [bx, H[i + 1], bz], [ax, H[i], az], kf);
      s.vier([ax, H[i], az], [bx, H[i + 1], bz], [dx, H[i + 1], dz], [cx, H[i], cz], kf);
      const [ex, ez] = aus(i, B), [fx, fz] = aus(i + 1, B); if (B > .5) s.vier([cx, H[i], cz], [dx, H[i + 1], dz], [fx, H[i + 1], fz], [ex, H[i], ez], i % 2 ? "#B08A74" : "#A88069");
      s.vier([ex, H[i], ez], [fx, H[i + 1], fz], [fx, H[i + 1] - (B > .5 ? 3 : .7), fz], [ex, H[i] - (B > .5 ? 3 : .7), ez], B > .5 ? f : kf); } }
  // Inseln zwischen den Kammern: eben, mit Ziegelpflaster
  for (const f of K.inseln || []) { const sh = new THREE.Shape(f.r.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ShapeGeometry(sh).toNonIndexed(), q = g.attributes.position; for (let i = 0; i < q.count; i += 3) { const v = k => [q.getX(i + k), f.y, -q.getY(i + k)]; s.P.push(...v(0), ...v(1), ...v(2)); const c = new THREE.Color("#AC8570"); for (let k = 0; k < 3; k++) s.F.push(c.r, c.g, c.b); } g.dispose(); }
  // Schleusentore: zwei Flügel, die sich leicht gegen das Oberwasser stemmen; schwarze Balken mit weißen Enden zum Aufschieben
  const SW = "#1B1C1E", WS = "#F1EEE4", HOLZ = "#3A332B";
  for (const t of K.tore) { const [ax, az] = t.a, [bx, bz] = t.b, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz * t.s, nz = ux * t.s, mx = (ax + bx) / 2 + nx * l * .17, mz = (az + bz) / 2 + nz * l * .17, y1 = t.o + .32;
    for (const [px, pz, w] of [[ax, az, -1], [bx, bz, 1]]) { s.balken(px, pz, mx, mz, .26, t.u - .9, y1, HOLZ); const dx = mx - px, dz = mz - pz, dl = Math.hypot(dx, dz); for (let k = 0; k <= 3; k++) { const f = .04 + k * .3, x = px + dx * f, z = pz + dz * f; s.balken(x - dx / dl * .07, z - dz / dl * .07, x + dx / dl * .07, z + dz / dl * .07, .42, t.u - .9, y1 + .02, SW); }
      s.balken(px, pz, mx, mz, .5, y1 + .03, y1 + .1, "#5B5248");                                                                        // Laufsteg
      const L = 3.6, ex = px - dx / dl * L, ez = pz - dz / dl * L, wx = px - dx / dl * (L - .9), wz = pz - dz / dl * (L - .9), y = y1 + .62; s.balken(mx, mz, wx, wz, .32, y, y + .36, SW); s.balken(wx, wz, ex, ez, .34, y - .01, y + .37, WS);
      s.balken(px - ux * .16, pz - uz * .16, px + ux * .16, pz + uz * .16, .34, t.u - .9, y + .05, SW);
      for (let k = 0; k < 4; k++) { const f = .12 + k * .28, x = px + dx * f + nx * .3, z = pz + dz * f + nz * .3; s.balken(x - .025, z, x + .025, z, .05, y1 + .1, y1 + 1.15, WS); } s.balken(px + dx * .12 + nx * .3, pz + dz * .12 + nz * .3, px + dx * .96 + nx * .3, pz + dz * .96 + nz * .3, .05, y1 + 1.12, y1 + 1.18, WS);
      // Kurbel für die Schütze
      const kx = px + dx * .5 - nx * .1, kz = pz + dz * .5 - nz * .1; s.balken(kx - .12, kz, kx + .12, kz, .2, y1 + .1, y1 + 1.3, SW); s.balken(kx - .13, kz, kx + .13, kz, .22, y1 + 1.3, y1 + 1.4, WS); } }
  grp.add(s.netz(mat));
  // Boote am Ufer
  const muster = LACK.map((_, k) => { const q = hausboot(k); const g = q.netz(mat).geometry; g.computeBoundingSphere(); return g; }), boote = [], liegt = [];
  for (const u of K.ufer) { if (u.art || boote.length >= (lite ? 8 : 18)) continue; let weit = 0;
    for (let i = 1; i < u.p.length; i++) { const [x0, z0] = u.p[i - 1], [x1, z1] = u.p[i], l = Math.hypot(x1 - x0, z1 - z0); if (l < 17) continue; const ux = (x1 - x0) / l, uz = (z1 - z0) / l, sd = seite((x0 + x1) / 2, (z0 + z1) / 2, uz, -ux);
      for (let d = 9; d < l - 8 && boote.length < (lite ? 8 : 18); d += 17.5) { const x = x0 + ux * d - uz * sd * 1.35, z = z0 + uz * d + ux * sd * 1.35; if (hash(x * 1.7 + z) > .62 || !frei(x, z) || !K.nass(x + ux * 8, z + uz * 8) || !K.nass(x - ux * 8, z - uz * 8) || !K.nass(x - uz * sd * 3.6, z + ux * sd * 3.6) || liegt.some(([a, b]) => Math.hypot(a - x, b - z) < 17)) continue;
        const m = new THREE.Mesh(muster[boote.length % muster.length], mat); m.position.set(x, u.y, z); m.rotation.y = Math.atan2(-uz, ux) + (hash(x) > .5 ? Math.PI : 0); m.castShadow = m.receiveShadow = true; grp.add(m); boote.push(m); liegt.push([x, z]); } } }
  // Ein Boot fährt den Kanal entlang, dreht am Ende um und kommt zurück
  const W = K.weg.p, cum = [0]; for (let i = 1; i < W.length; i++) cum.push(cum[i - 1] + Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1])); const G = cum.at(-1);
  const auf = d => { d = Math.max(0, Math.min(G, d)); let i = 1; while (i < W.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [W[i - 1][0] + (W[i][0] - W[i - 1][0]) * t, W[i - 1][1] + (W[i][1] - W[i - 1][1]) * t]; };
  const fahr = new THREE.Mesh(muster[1], mat); fahr.castShadow = true; fahr.name = "kabine"; grp.add(fahr); let d = G - 60, r = -1, yaw = null; const TEMPO = 1.8;   // etwa 6 km/h
  K.schritt = (dt, T) => { d += r * TEMPO * dt; if (d < 30 || d > G - 26) { r = d < 30 ? 1 : -1; } const [x, z] = auf(d), [vx, vz] = auf(d + r * 7), [hx, hz] = auf(d - r * 7), z2 = Math.atan2(-(vz - hz), vx - hx); if (yaw === null) yaw = z2; let q = z2 - yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); yaw += Math.sign(q) * Math.min(Math.abs(q), dt * .22);
    fahr.position.set(x, K.weg.y + Math.sin(T * 1.1) * .02, z); fahr.rotation.y = yaw; boote.forEach((b, i) => { b.rotation.x = Math.sin(T * .7 + i) * .008; }); };
  K.schritt(0, 0); K.gruppe = grp; K.boote = boote; return grp; }
