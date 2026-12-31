// „Erleben“ (David 31.12.2026): ein Wahrzeichen aus der Nähe ansehen, mitten in der Stadt. Die Kamera schwebt vor der Fassade:
// ein Finger fährt an ihr entlang und hinauf, zwei Finger zoomen, an den Ecken geht es rund herum.
// Sie kreist um den Bau selbst und weicht nicht von allein aus: Ein Tiefenbild je Seite (einmal beim Start auf der Grafikkarte) sagt, wie weit die Wand zurückspringt.
// Man führt selbst, vom ersten Moment an; nichts fährt von allein, und es gibt keine Knöpfe außer dem kleinen ✕ (David 31.12.2026). Wörter kommen von selbst, wenn man vor einer Stelle ist. Steuern wie auf einer Karte: ein Finger dreht den Bau und fährt hinauf, zwei Finger holen genau die Stelle zwischen ihnen heran, doppelt tippen fliegt hin oder zurück.
// Dicht davor (unter NAHE Metern) steht man selbst: Ein Finger dreht nur den Kopf, zwei Finger gehen dorthin, wohin man schaut, zurück oder zur Seite, auch durch Tore. Der kleine Lageplan zeigt, wo man steht und wohin man schaut (David 31.12.2026).
// Angaben je Wahrzeichen in stadt.json unter "erleben": mitte [x, z], dreh (Grad), halb [längs, quer] in Metern, hoch, start, nah (Mindestabstand zur Wand, sonst 2,5), punkte [fremdes Wort, deutsch, Seite 0–3, Lage auf der Seite, Höhe, Abstand].
const TIEFE = 20, VOR = 20, RAST = .5, NAHE = 14, FERN = 150, RUND = Math.PI / 2;
export function erleben({ THREE, renderer, camera, el, hAt, belegt, say, esc, resize, ruhig, licht }) {
  const misch = (a, b, k) => a + (b - a) * k, weich = (a, b, v) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), Z = { an: false }, leiste = document.createElement("div"); leiste.className = "s-erl"; el.append(leiste);
  const o_ = new THREE.Vector3(), z_ = new THREE.Vector3(), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3(), m4 = new THREE.Matrix4(), OBEN = new THREE.Vector3(0, 1, 0);
  // Seite k: Richtung nach außen n, nach rechts r (vom Betrachter), linker Anfang a, Länge l. Reihenfolge so, dass es nach rechts um den Bau herumgeht
  const seiten = c => { const w = c.dreh * Math.PI / 180, X = [Math.cos(w), Math.sin(w)], Y = [-Math.sin(w), Math.cos(w)], [L, B] = c.halb, P = (x, y) => [c.mitte[0] + X[0] * x + Y[0] * y, c.mitte[1] + X[1] * x + Y[1] * y], neg = v => [-v[0], -v[1]];
    return [{ n: neg(X), r: Y, a: P(-L, -B), l: 2 * B }, { n: Y, r: X, a: P(-L, B), l: 2 * L }, { n: X, r: neg(Y), a: P(L, B), l: 2 * B }, { n: neg(Y), r: neg(X), a: P(L, -B), l: 2 * L }]; };
  // Tiefenbild: wie viele Meter hinter der Außenebene liegt die Wand?
  function tiefenbild(o, S, y0, hoch) { const vater = o.parent, sc = new THREE.Scene(), alt = renderer.getClearColor(new THREE.Color()), aa = renderer.getClearAlpha(), sch = renderer.shadowMap.autoUpdate; sc.overrideMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    renderer.shadowMap.autoUpdate = false; sc.add(o); renderer.setClearColor(0, 0);
    try { for (const s of S) { const W = s.w = Math.ceil(s.l / RAST), H = s.h = Math.ceil(hoch / RAST), rt = new THREE.WebGLRenderTarget(W, H), k = new THREE.OrthographicCamera(-s.l / 2, s.l / 2, hoch / 2, -hoch / 2, 0, TIEFE + VOR), mx = s.a[0] + s.r[0] * s.l / 2, mz = s.a[1] + s.r[1] * s.l / 2;
        k.position.set(mx + s.n[0] * VOR, y0 + hoch / 2, mz + s.n[1] * VOR); k.lookAt(mx, y0 + hoch / 2, mz); k.updateMatrixWorld(true); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, k); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
        s.t = new Float32Array(W * H); for (let i = 0; i < W * H; i++) s.t[i] = (1 - px[i * 4] / 255) * (TIEFE + VOR) - VOR;
        eng(s, px);
        // Oberkante des Baus je Spalte (höchste Stelle der 3 m daneben): nah dran geht es nicht höher, sonst schaut man über das Dach ins Leere
        const kante = Array.from({ length: W }, (_, x) => { let y = H - 1; while (y > 0 && s.t[y * W + x] > TIEFE - 1.5) y--; return y * RAST; }); s.oben = kante.map((_, x) => Math.max(...kante.slice(Math.max(0, x - 6), x + 7))); trichter(s); } }
    finally { renderer.setRenderTarget(null); renderer.setClearColor(alt, aa); renderer.shadowMap.autoUpdate = sch; vater ? vater.add(o) : sc.remove(o); sc.overrideMaterial.dispose(); } }
  // Für das Stehen davor: `roh` = wo ist die Wand wirklich, `eng` = wie tief darf man hinein, wenn überall `nah` Meter Abstand bleiben. Durch Tore sieht man hindurch (99); was niedriger ist als 1,5 m (Poller, Ketten), hält nicht auf
  function eng(s, px) { const { t, w, h } = s, R = Z.nah, k = Math.ceil(R / RAST), roh = s.roh = t.map((v, i) => px[i * 4 + 3] ? v : 99), S = []; for (let y = 0; y < 3; y++) roh.copyWithin(y * w, 3 * w, 4 * w);
    for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x++) { const q = R * R - (x * x + y * y) * RAST * RAST; if (q >= 0) S.push([x, y, Math.sqrt(q)]); }
    s.eng = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 99; for (const [a, b, q] of S) { const X = x + a, Y = y + b; if (X >= 0 && X < w && Y >= 0 && Y < h) m = Math.min(m, roh[Y * w + X] - q); } s.eng[y * w + x] = m; } }
  // Luft an dieser Stelle? feld "roh": wirklich nur Luft, "eng": auch genug Abstand zu jeder Wand
  const luft = (x, y, z, feld) => { const h = y - Z.y0; for (const s of Z.S) { const a = x - s.a[0], b = z - s.a[1], tief = -(a * s.n[0] + b * s.n[1]), u = a * s.r[0] + b * s.r[1]; if (h >= s.h * RAST) return true; if (tief < s[feld][clamp(Math.floor(h / RAST), 0, s.h - 1) * s.w + clamp(Math.floor(u / RAST), 0, s.w - 1)]) return true; } return false; };
  // Abstand zum Kasten um den Bau (waagerecht, innen 0)
  const aussen = (x, z) => { let dx = 0, dz = 0; Z.S.forEach((s, i) => { const a = Math.max(0, (x - s.a[0]) * s.n[0] + (z - s.a[1]) * s.n[1]); i & 1 ? dz += a : dx += a; }); return Math.hypot(dx, dz); };
  const strahl = (p, v, max = 45) => { for (let w = .3; w < max; w += .25) { const y = p.y + v.y * w; if (y < Z.y0 || !luft(p.x + v.x * w, y, p.z + v.z * w, "roh")) return w; } return 0; };      // wie weit bis zur Wand (0 = nichts da)
  const blickR = (g = Z.gier, n = Z.nick) => new THREE.Vector3(-Math.sin(g) * Math.cos(n), Math.sin(n), -Math.cos(g) * Math.cos(n));
  const punktR = (x, y) => { const t = Math.tan(camera.fov * Math.PI / 360) * 2 / Math.max(300, el.clientHeight); return new THREE.Vector3(x * t, -y * t, -1).normalize().applyQuaternion(camera.quaternion); };
  const schau = v => { Z.gier = Math.atan2(-v.x, -v.z); Z.nick = Math.asin(clamp(v.y / v.length(), -.98, .98)); };
  // Gehen in kleinen Schritten, an Wänden entlang gleiten. Ergebnis: wie weit man wirklich gekommen ist
  function geh(v, weit) { const l = v.length(), n = Math.min(400, Math.ceil(l / .2)), a = Z.P.clone(), q = new THREE.Vector3(); if (!n) return 0; const d = v.clone().multiplyScalar(1 / n), [X, Y] = [Z.S[1].r, Z.S[1].n], dx = d.x * X[0] + d.z * X[1], dy = d.x * Y[0] + d.z * Y[1];
    const kann = (x, y, z) => { q.set(Z.P.x + x, 0, Z.P.z + z); q.y = clamp(Z.P.y + y, Math.max(Z.y0, hAt(q.x, q.z)) + 1.6, Z.y0 + Z.c.hoch + 3); const A = aussen(q.x, q.z); if (!weit && A > NAHE + 1 && A > aussen(Z.P.x, Z.P.z) || !luft(q.x, q.y, q.z, "eng")) return false; Z.P.copy(q); return true; };
    for (let i = 0; i < n; i++) if (!kann(d.x, d.y, d.z)) { const e = [[dx * X[0], 0, dx * X[1]], [dy * Y[0], 0, dy * Y[1]], [0, d.y, 0]].sort((a, b) => Math.hypot(...b) - Math.hypot(...a)); if (!e.map(e => Math.hypot(...e) > .004 && kann(...e)).some(Boolean)) break; }
    return Z.P.distanceTo(a); }
  // Von hier ins Freie: die kürzeste gerade Richtung aus dem Kasten heraus, die nicht versperrt ist
  function raus() { let best = null; for (const s of Z.S) { let w = 0; for (; w < 60; w += .5) { const x = Z.P.x + s.n[0] * w, z = Z.P.z + s.n[1] * w; if (!luft(x, Z.P.y, z, "roh")) { w = 99; break; } if (aussen(x, z) > 1) break; } if (w < 60 && (!best || w < best[1])) best = [s, w]; } return best?.[0] || Z.S.reduce((a, b) => { const f = s => (Z.P.x - s.a[0]) * s.n[0] + (Z.P.z - s.a[1]) * s.n[1]; return f(b) > f(a) ? b : a; }); }
  const ueber = () => { p0.copy(camera.position); q0.copy(camera.quaternion); Z.ein = 0; };      // weicher Übergang vom jetzigen Bild zum neuen Stand
  function davor(P, v) { Z.frei = true; Z.P.copy(P); schau(v); Z.vx = Z.vy = 0; for (let i = 0, s = raus(); i < 60 && !luft(Z.P.x, Z.P.y, Z.P.z, "eng"); i++) { Z.P.x += s.n[0] * .3; Z.P.z += s.n[1] * .3; } if (!Z.tipp) { Z.tipp = 1; zeige("Ein Finger: umsehen.<br>Zwei Finger: näher, weiter weg, zur Seite.", 6); } }
  function fernab(d, h) { const s = raus(), k = Z.S.indexOf(s), u = (Z.P.x - s.a[0]) * s.r[0] + (Z.P.z - s.a[1]) * s.r[1], a = (Z.P.x - s.a[0]) * s.n[0] + (Z.P.z - s.a[1]) * s.n[1]; Z.frei = false; Z.seg = k * 2; Z.u = clamp(u, 0, s.l); if (u > s.l && a > 0) { Z.seg = k * 2 + 1; Z.u = clamp(Math.atan2(u - s.l, a), 0, RUND); } else if (u < 0 && a > 0) { Z.seg = (k * 2 + 7) % 8; Z.u = clamp(RUND - Math.atan2(-u, a), 0, RUND); }
    Object.assign(Z, { d: d || Math.max(NAHE + .5, aussen(Z.P.x, Z.P.z)), h: clamp(h || Z.P.y - Z.y0, 1.6, Z.c.hoch + 3), tief: 0, auf: 0, vx: 0, vy: 0 }); ueber(); }
  function stehen(dt, finger) { if (!finger && Math.hypot(Z.vx, Z.vy) > .002) { Z.gier += Z.vx * dt; Z.nick = clamp(Z.nick + Z.vy * dt, -1.3, 1.35); const k = Math.exp(-dt * 5); Z.vx *= k; Z.vy *= k; }
    const v = blickR(); Z.weg = strahl(Z.P, v); Z.d = 5; Z.h = Z.P.y - Z.y0; o_.copy(Z.P); z_.copy(Z.P).add(v);
    const l = Math.hypot(v.x, v.z) || 1, li = licht([-v.x / l, -v.z / l]), hell = Z.weg ? 1 + (1 - li) * .85 + (Z.h < 17 ? .3 : 0) * li : 1.15; Z.hell += (hell - Z.hell) * Math.min(1, dt * 2); renderer.toneMappingExposure = Z.hell; }
  // Lageplan: einmal gezeichnet, unten ist die Seite, vor der man beginnt; darauf der eigene Standort und der Blick
  let plan = null, planG = null, planAlt = ""; const PL = 184;
  function planBau() { const s = Z.S[Z.seg >> 1], m = Math.max(...Z.c.halb) + 13, c = document.createElement("canvas"); c.width = c.height = PL; const g = c.getContext("2d"), im = g.createImageData(PL, PL), f = 2 * m / PL;
    for (let y = 0; y < PL; y++) for (let x = 0; x < PL; x++) { const a = (x + .5) * f - m, b = (y + .5) * f - m; if (!luft(Z.c.mitte[0] + s.r[0] * a + s.n[0] * b, Z.y0 + 2.6, Z.c.mitte[1] + s.r[1] * a + s.n[1] * b, "roh")) im.data.set([122, 108, 86, 255], (y * PL + x) * 4); }
    g.putImageData(im, 0, 0); planG = { c, s, m }; planAlt = ""; }
  function planZeig() { const g = plan?.getContext("2d"); if (!g || !planG) return; const { c, s, m } = planG, p = camera.position, v = blickR(0, 0).set(0, 0, -1).applyQuaternion(camera.quaternion), k = PL / 2 / m, dx = p.x - Z.c.mitte[0], dz = p.z - Z.c.mitte[1]; let x = (dx * s.r[0] + dz * s.r[1]) * k, y = (dx * s.n[0] + dz * s.n[1]) * k; const w = Math.atan2(v.x * s.n[0] + v.z * s.n[1], v.x * s.r[0] + v.z * s.r[1]), r = PL / 2 - 14, q = Math.max(1, Math.abs(x) / r, Math.abs(y) / r); x = x / q + PL / 2; y = y / q + PL / 2;
    const neu = [x.toFixed(0), y.toFixed(0), w.toFixed(2)] + ""; if (neu === planAlt) return; planAlt = neu; g.clearRect(0, 0, PL, PL); g.drawImage(c, 0, 0); g.fillStyle = "rgba(232,96,28,.38)"; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 52, w - .42, w + .42); g.fill(); g.fillStyle = "#E8601C"; g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.stroke(); }
  // Rand glätten: Neben einem Vorsprung darf die Kamera nur allmählich weiter hinein (1 m je Meter Abstand), so ruckt sie nie
  function trichter(s) { const { t, w, h } = s, g = RAST, q = RAST * 1.414; for (const [st, a, e] of [[1, 0, w * h], [-1, w * h - 1, -1]]) for (let i = a; i !== e; i += st) { const x = i % w, y = (i - x) / w; let m = t[i]; const nb = (dx, dy, k) => { const X = x + dx * -st, Y = y + dy * -st; if (X >= 0 && X < w && Y >= 0 && Y < h) m = Math.min(m, t[Y * w + X] + k); }; nb(1, 0, g); nb(0, 1, g); nb(1, 1, q); nb(-1, 1, q); t[i] = m; } }
  const wand = (s, u, h) => { const x = clamp(u / RAST - .5, 0, s.w - 1.001), y = clamp(h / RAST - .5, 0, s.h - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, T = (X, Y) => s.t[Y * s.w + X]; return (T(i, j) * (1 - a) + T(i + 1, j) * a) * (1 - b) + (T(i, j + 1) * (1 - a) + T(i + 1, j + 1) * a) * b; };
  // Ort: seg 0–7, gerade = Seite (u in Metern), ungerade = Ecke dahinter (u als Winkel)
  function weiter(m) { let n = 0; while (m && n++ < 12) { const gerade = !(Z.seg & 1), ende = gerade ? Z.S[Z.seg >> 1].l : RUND, k = gerade ? 1 : 1 / (Math.max(Z.d, 3) + 2), u = Z.u + m * k; if (u > ende) { m = (u - ende) / k; Z.seg = (Z.seg + 1) % 8; Z.u = 0; } else if (u < 0) { m = u / k; Z.seg = (Z.seg + 7) % 8; Z.u = Z.seg & 1 ? RUND : Z.S[Z.seg >> 1].l; } else { Z.u = u; m = 0; } } }
  const deckel = () => { const s = Z.S[(Z.seg + 1 >> 1) % 4], x = Z.seg & 1 ? 0 : clamp(Math.floor(Z.u / RAST), 0, s.w - 1); return misch(Math.max(4, s.oben[x] - 1), Z.c.hoch + 3, weich(14, 40, Z.d)); };
  const lauf = () => (Z.seg & 1 ? Z.u / RUND : Z.u / Z.S[Z.seg >> 1].l) + Z.seg;          // 0 bis 8 einmal herum
  const setzLauf = v => { v = ((v % 8) + 8) % 8; Z.seg = Math.floor(v); const f = v - Z.seg; Z.u = f * (Z.seg & 1 ? RUND : Z.S[Z.seg >> 1].l); };
  function ort(dt) { const s = Z.S[Z.seg >> 1], ecke = Z.seg & 1, naechste = Z.S[((Z.seg >> 1) + 1) % 4]; let n = s.n, px, pz, ziel;
    if (ecke) { const c = Math.cos(Z.u), q = Math.sin(Z.u), f = Z.u / RUND; n = [s.n[0] * c + naechste.n[0] * q, s.n[1] * c + naechste.n[1] * q]; px = naechste.a[0]; pz = naechste.a[1]; ziel = f < .5 ? wand(s, s.l, Z.h) * (1 - 2 * f) : wand(naechste, 0, Z.h) * (2 * f - 1); }
    else { px = s.a[0] + s.r[0] * Z.u; pz = s.a[1] + s.r[1] * Z.u; ziel = wand(s, Z.u, Z.h); }
    const hart = ziel; ziel *= 1 - clamp((Z.d - 25) / 40, 0, 1); Z.tief += (ziel - Z.tief) * Math.min(1, dt * 3.5); Z.tief = Math.min(Z.tief, hart + Math.max(0, Z.d - 2));     // weich folgen, aber nie in die Wand
    const a = Z.d - Z.tief, bx = px - n[0] * Z.tief, bz = pz - n[1] * Z.tief; o_.set(bx + n[0] * Z.d, 0, bz + n[1] * Z.d); o_.y = Math.max(Z.y0 + Z.h, hAt(o_.x, o_.z) + 1.5);
    // Wie das Auge: im Schatten und nah am Portal wird das Bild heller, in der Sonne bleibt es, wie es ist
    const nah = 1 - clamp((Z.d - 12) / 40, 0, 1), hell = 1 + (.25 + .75 * nah) * (1 - licht(n)) * .85 + (Z.h < 17 ? .3 : 0) * nah * licht(n); Z.hell += (hell - Z.hell) * Math.min(1, dt * 2); renderer.toneMappingExposure = Z.hell;
// Nah schaut man auf die Wand, von weiter weg auf die Mitte des Baus: So steht er immer im Bild, und seitlich und dahinter sieht man die Stadt (David 31.12.2026)
    const fern = weich(14, 50, Z.d), [mx, mz] = Z.c.mitte;
    z_.set(misch(bx, mx, fern), Z.y0 + misch(Z.h, 14 + Z.h * .35, fern), misch(bz, mz, fern));
    // Freier Blick: Stehen Häuser oder Bäume davor, geht es so weit hinauf, bis man darüber hinwegsieht
    if (Z.d > 11) { const w = Z.c.dreh * Math.PI / 180, C = Math.cos(w), S = Math.sin(w), dort = (x, z) => { x -= mx; z -= mz; return Math.abs(x * C + z * S) < Z.c.halb[0] + 7 && Math.abs(z * C - x * S) < Z.c.halb[1] + 7; };
      const zu = h => { for (let i = 0; i < 12; i++) { const f = i / 12, x = o_.x + (z_.x - o_.x) * f, z = o_.z + (z_.z - o_.z) * f; if (i && dort(x, z)) return false; if (belegt(x, o_.y + h + (z_.y - o_.y - h) * f - 1, z)) return true; } return false; };
      if (zu(Z.auf)) Z.auf = Math.min(60, Z.auf + dt * (belegt(o_.x, o_.y + Z.auf, o_.z) ? 90 : 26)); else if (Z.auf > 0 && !zu(Math.max(0, Z.auf - 3))) Z.auf = Math.max(0, Z.auf - dt * 9); } else Z.auf = Math.max(0, Z.auf - dt * 14);
    o_.y += Z.auf; }
  function kamera(k) { m4.lookAt(o_, z_, OBEN); const q = new THREE.Quaternion().setFromRotationMatrix(m4); if (k < 1) { camera.position.lerpVectors(p0, o_, k); camera.quaternion.slerpQuaternions(q0, q, k); } else { camera.position.copy(o_); camera.quaternion.copy(q); }
    const nah = clamp(Z.d * .08, .3, 2), fov = camera.aspect < 1 ? 70 : 50; if (Math.abs(camera.near - nah) > .1 || camera.fov !== fov || camera.far !== 3000) { camera.near = nah; camera.far = 3000; camera.fov = fov; camera.updateProjectionMatrix(); } }
  const meter = () => 2 * Z.d * Math.tan(camera.fov * Math.PI / 360) / Math.max(300, el.clientHeight);      // so viele Meter Wand je Bildpunkt: die Fassade klebt am Finger
  // Welche Stelle der Wand liegt unter diesem Bildpunkt (ab der Mitte)? Ergebnis: [Lauf, Höhe] oder nichts
  function stelle(x, y) { const H = Math.max(300, el.clientHeight), t = Math.tan(camera.fov * Math.PI / 360) * 2 / H, v = new THREE.Vector3(x * t, -y * t, -1).applyQuaternion(camera.quaternion), k = Z.seg >> 1; let best = null;
    for (const i of Z.seg & 1 ? [k, (k + 1) % 4] : [k, (k + 1) % 4, (k + 3) % 4]) { const s = Z.S[i], vn = v.x * s.n[0] + v.z * s.n[1]; if (vn > -.05) continue; const w = ((s.a[0] - camera.position.x) * s.n[0] + (s.a[1] - camera.position.z) * s.n[1]) / vn; if (w <= 0) continue; const px = camera.position.x + v.x * w - s.a[0], pz = camera.position.z + v.z * w - s.a[1], u = px * s.r[0] + pz * s.r[1], h = camera.position.y + v.y * w - Z.y0; if (u < -1 || u > s.l + 1) continue; if (!best || w < best[2]) best = [i * 2 + clamp(u / s.l, 0, .999), clamp(h, 1.6, Z.c.hoch + 3), w]; }
    if (!best) return null; const j = lauf(); while (best[0] - j > 4) best[0] -= 8; while (best[0] - j < -4) best[0] += 8; return best; }
  let wortT = 0; const zeige = (html, dauer) => { const w = leiste.querySelector(".s-erlwort"); if (!w) return; w.innerHTML = html; w.classList.remove("weg"); wortT = dauer; };
  const nenne = p => { zeige(`<b>${esc(p[0])}</b> · ${esc(p[1])}`, 5); say?.(p[0]); Z.gesagt.add(p); };
  function zeichne() { leiste.innerHTML = `<button class="s-erlaus" aria-label="Erleben beenden">✕</button><canvas class="s-erlplan" width="${PL}" height="${PL}" role="img" aria-label="Lageplan: Hier stehst du"></canvas><div class="s-erlwort" aria-live="polite"></div>`; plan = leiste.querySelector(".s-erlplan"); planBau(); leiste.querySelector(".s-erlaus").onclick = () => Z.ende(); zeige("Ein Finger: um den Bau und hinauf.<br>Zwei Finger: näher und weiter weg.", 7); }
    // Das Wort kommt von selbst, sobald eine Stelle gut im Bild ist, jedes einmal je Besuch
  function suche(dt) { if (!Z.frei && Z.seg & 1) return; const v = Z.frei && blickR(), vorn = p => { const s = Z.S[p[2]], t = Math.min(wand(s, p[3], p[4]), 6), x = s.a[0] + s.r[0] * p[3] - s.n[0] * t - Z.P.x, y = Z.y0 + p[4] - Z.P.y, z = s.a[1] + s.r[1] * p[3] - s.n[1] * t - Z.P.z, l = Math.hypot(x, y, z); return l < p[5] * 1.7 && x * s.n[0] + z * s.n[1] < -.5 && x * v.x + y * v.y + z * v.z > l * .95; };
    const p = Z.c.punkte.find(p => !Z.gesagt.has(p) && (Z.frei ? vorn(p) : p[2] === Z.seg >> 1 && Z.d < p[5] * 1.7 && Math.hypot(Z.u - p[3], Z.h - p[4]) < Math.max(2.5, p[5] * .3))); Z.nahT = p && p === Z.nahP ? Z.nahT + dt : 0; Z.nahP = p; if (p && Z.nahT > .7) nenne(p); }
  return { get an() { return Z.an; }, stand: Z, schub: weiter, pos: () => camera.position.toArray(),
    start(o, c, ende) { Z.S = seiten(c); Z.c = c; Z.nah = c.nah || 2.5; Z.frei = false; Z.tipp = 0; Z.weg = 0; Z.P ||= new THREE.Vector3(); Z.y0 = hAt(c.mitte[0] - 1, c.mitte[1]); if (c.y0 != null) Z.y0 = c.y0; tiefenbild(o, Z.S, Z.y0, c.hoch); const [k, u, h, d] = c.start; Object.assign(Z, { an: true, seg: k * 2, u, h, d, tief: 0, auf: 0, hell: 1, vx: 0, vy: 0, gesagt: new Set(), nahP: null, nahT: 0, ein: 0, pr: renderer.getPixelRatio(), pr0: renderer.getPixelRatio(), zeit: 0, bilder: 0, warte: 2, ende: () => { this.stop(); ende(); } });
      q0.copy(camera.quaternion); p0.copy(camera.position); zeichne(); el.classList.add("erleben"); },
    stop() { if (!Z.an) return; Z.an = false; renderer.toneMappingExposure = 1; el.classList.remove("erleben"); leiste.innerHTML = ""; if (Z.pr !== Z.pr0) { renderer.setPixelRatio(Z.pr0); resize(); } },
    // Richtung, aus der man zuletzt geschaut hat: dort geht es danach in der Stadt weiter
    blick: () => { if (Z.frei) return Math.atan2(Z.P.x - Z.c.mitte[0], Z.P.z - Z.c.mitte[1]); const s = Z.S[Z.seg >> 1]; return Math.atan2(s.n[0], s.n[1]); },
    wisch(dx, dy, zwei) { 
      if (Z.frei) { const t = Math.tan(camera.fov * Math.PI / 360) * 2 / Math.max(300, el.clientHeight); if (zwei) { const m = clamp(Z.weg || 8, 3, 14) * t, r = new THREE.Vector3(Math.cos(Z.gier), 0, -Math.sin(Z.gier)); r.multiplyScalar(-dx * m).y = dy * m; geh(r); return; }
        const w = t * 1.5; Z.gier += dx * w; Z.nick = clamp(Z.nick + dy * w, -1.3, 1.35); Z.vx = Z.vx * .6 + dx * w * .4 * 60; Z.vy = Z.vy * .6 + dy * w * .4 * 60; return; }
      const m = meter(); dy *= misch(1, .55, weich(30, 100, Z.d)); weiter(-dx * m); Z.h = clamp(Z.h + dy * m, 1.6, Z.c.hoch + 3); Z.vx = Z.vx * .6 - dx * m * .4 * 60; Z.vy = Z.vy * .6 + dy * m * .4 * 60; },
    halt() { Z.vx = Z.vy = 0; }, // x, y: Bildpunkte ab der Mitte. Was dort zu sehen ist, bleibt unter den Fingern
    zoom(k, x = 0, y = 0) { 
      if (Z.frei) { if (k < 1) { const v = punktR(x, y), w = strahl(Z.P, v) || 12; geh(v.multiplyScalar(Math.min(w, 20) * (1 - k))); return; }
        const l = Math.max(Z.weg || 6, 5) * (k - 1), v = blickR(), P0 = Z.P.clone(), a0 = aussen(P0.x, P0.z); if (geh(v.multiplyScalar(-l), true) < l * .35 || a0 > .5 && aussen(Z.P.x, Z.P.z) < a0) { Z.P.copy(P0); const s = raus(); geh(new THREE.Vector3(s.n[0] * l, 0, s.n[1] * l), true); }      // mit dem Rücken zur Wand: zur freien Seite hinaus, weiter weg geht also immer
        if (aussen(Z.P.x, Z.P.z) > NAHE + 2) fernab(); return; }
      const d = clamp(Z.d * k, NAHE - .1, FERN), w = 1 - d / Z.d; if (w > 0) { const t = stelle(x, y); if (t) { setzLauf(lauf() + (t[0] - lauf()) * Math.min(1, w * 1.3)); Z.h += (t[1] - Z.h) * Math.min(1, w * 1.3); } } Z.d = d; },
    // Doppelt tippen: aus der Ferne an die Stelle heran, aus der Nähe wieder zurück
    hin(x, y) { const v = punktR(x, y), w = strahl(camera.position, v, 220); if (!w) return; const t = camera.position.clone().addScaledVector(v, w), ab = Math.max(6, Z.nah * 2.2), P = new THREE.Vector3(); let best = .15, wo = null;
      for (const s of Z.S) { const g = -(v.x * s.n[0] + v.z * s.n[1]); if (g <= best) continue; for (let l = ab; l >= Z.nah; l -= .5) { P.set(t.x + s.n[0] * l, Math.max(t.y, Z.y0 + 1.7), t.z + s.n[1] * l); if (luft(P.x, P.y, P.z, "eng") && strahl(P, new THREE.Vector3(-s.n[0], 0, -s.n[1])) > l - 1.5) { best = g; wo = P.clone(); break; } } }
      if (Z.frei && w < ab * 1.35 && best > .8) return fernab(60, Math.max(Z.h, 26)); wo ||= t.clone().addScaledVector(v, -Math.min(ab, w)); ueber(); davor(wo, t.sub(wo)); },
    step(dt, finger) { if (wortT > 0 && (wortT -= dt) <= 0) leiste.querySelector(".s-erlwort").classList.add("weg"); suche(dt);
      if (Z.frei) stehen(dt, finger); else { if (!finger && Math.hypot(Z.vx, Z.vy) > .02) { weiter(Z.vx * dt); Z.h = clamp(Z.h + Z.vy * dt, 1.6, Z.c.hoch + 3); const k = Math.exp(-dt * 2.6); Z.vx *= k; Z.vy *= k; }
      { const o = deckel(); if (Z.h > o) Z.h += (o - Z.h) * Math.min(1, dt * 5); } ort(dt); if (Z.d < NAHE && Z.ein >= 1) davor(o_, z_.clone().sub(o_)); } Z.ein = Math.min(1, Z.ein + dt / (ruhig ? .01 : 1.5)); const e = Z.ein; kamera(e * e * (3 - 2 * e)); planZeig(); },
    // Wird es zu langsam, zeichnet das Handy etwas gröber, bevor es ruckelt (gemessen über je 40 Bilder)
    tempo(ms) { if (Z.warte > 0) { Z.warte -= ms / 1000; return; } Z.zeit += Math.min(ms, 200); if (++Z.bilder < 40) return; const m = Z.zeit / Z.bilder; Z.ms = m; Z.zeit = Z.bilder = 0; if (m > 38 && Z.pr > .9) { Z.pr = Math.max(.9, Z.pr * .82); renderer.setPixelRatio(Z.pr); resize(); Z.warte = 1; } } };
}
