// London Eye (Marks Barfield, 2000): Lage, Nabe, Beine und Anker aus OpenStreetMap-Bauteilen und den Laserhöhen der Environment Agency, Einzelheiten nach freien Fotos (stadt.json „quellen“).
// Achsen: x zum Land (Radachse), z am Ufer entlang (Radebene), y über dem Ufer. 0/0 = Mitte des Rads. Es dreht sich so langsam wie in echt: eine Runde in einer halben Stunde.
export const riesenrad = W => ({ londoneye() {
  const { THREE, C, glowing, lite } = W, PI = Math.PI, g = new THREE.Group(), V = (...a) => new THREE.Vector3(...a);
  const NH = 69, R = 61, RI = 56.6, RK = 65.5, HB = 3.1, N = 32;            // Nabenhöhe, Felge außen/innen, Kapselmitte, halbe Felgenbreite, Kapseln
  const stoff = (farbe, glut = .25, licht = "#FF6FA8", o = {}) => { const m = new THREE.MeshLambertMaterial({ color: farbe, emissive: C(licht), emissiveIntensity: 0, ...o }); glowing.push([m, glut]); return m; };
  const weiss = stoff("#F3F5F6", .5), grau = stoff("#C9CED2", .25), dunkel = stoff("#4A5056", .06), seil = stoff("#DDE2E5", .3), boden = stoff("#8F9498", .1, "#FFE2B0"), leucht = stoff("#FFF6E4", 1.5, "#FFE2B0");
  const glas = new THREE.MeshPhongMaterial({ color: "#BFD9E6", transparent: true, opacity: .42, shininess: 120, specular: "#FFFFFF", depthWrite: false, emissive: C("#FFE2B8"), emissiveIntensity: 0 }); glowing.push([glas, .5]);
  // Sammler mit weichen Röhren, Drehkörpern und Kästen
  const neu = () => ({ p: [], n: [] }), dr = (B, a, b, c, na, nb, nc) => { for (const v of [a, b, c]) B.p.push(v.x, v.y, v.z); for (const v of [na, nb, nc]) B.n.push(v.x, v.y, v.z); };
  const rohr = (B, P, seg = 8, zu = false) => { const q = P.map((p, i) => { const a = P[zu ? (i + P.length - 1) % P.length : Math.max(0, i - 1)].v, b = P[zu ? (i + 1) % P.length : Math.min(P.length - 1, i + 1)].v, t = b.clone().sub(a).normalize(), h = Math.abs(t.x) > .9 ? V(0, 1, 0) : V(1, 0, 0), s = V().crossVectors(t, h).normalize(), u = V().crossVectors(s, t); return [...Array(seg)].map((_, k) => { const w = 2 * PI * k / seg, n = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(u, Math.sin(w)); return [p.v.clone().addScaledVector(n, p.r), n]; }); });
    for (let i = 0; i < (zu ? q.length : q.length - 1); i++) { const A = q[i], D = q[(i + 1) % q.length]; for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; dr(B, A[k][0], A[l][0], D[l][0], A[k][1], A[l][1], D[l][1]); dr(B, A[k][0], D[l][0], D[k][0], A[k][1], D[l][1], D[k][1]); } } };
  const stab = (B, a, b, r, seg = 6, r1 = r) => rohr(B, [{ v: a, r }, { v: b, r: r1 }], seg);
  const kasten = (B, x0, x1, y0, y1, z0, z1) => { const q = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed(); B.p.push(...q.attributes.position.array); B.n.push(...q.attributes.normal.array); q.dispose(); };
  const geo = B => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(B.p, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(B.n, 3)); return q; };
  const netz = (B, m, wohin = g, schatten = true, lv = 0) => { const o = new THREE.Mesh(geo(B), m); o.castShadow = o.receiveShadow = schatten; o.userData.netz = 1; if (lv) o.userData.lv = lv; wohin.add(o); return o; };
  const kreis = (r, x, w) => V(x, Math.cos(w) * r, Math.sin(w) * r);

  // ---------- Das Rad ----------
  const rad = new THREE.Group(); rad.position.y = NH; g.add(rad); { const F = neu(), S = neu(), n = 128, ring = (r, x, d, s = 8) => rohr(F, [...Array(n)].map((_, i) => ({ v: kreis(r, x, i * 2 * PI / n), r: d })), s, true);
    ring(R, -HB, .34); ring(R, HB, .34); ring(RI, 0, .4);
    // Fachwerk der Felge: Dreiecke aus dünnen Rohren zwischen den drei Ringen
    const m = 64; for (let i = 0; i < m; i++) { const w = i * 2 * PI / m, h = w + PI / m, e = w + 2 * PI / m, r = .12, s = lite ? 4 : 5; for (const x of [-HB, HB]) { stab(F, kreis(R, x, w), kreis(RI, 0, h), r, s); stab(F, kreis(RI, 0, h), kreis(R, x, e), r, s); } stab(F, kreis(R, -HB, w), kreis(R, HB, w), r, s); stab(F, kreis(R, i % 2 ? HB : -HB, w), kreis(R, i % 2 ? -HB : HB, e), .09, s); }
    // 64 Speichenseile zur Nabe (abwechselnd an beide Enden) und 16 Drehseile, die schräg ansetzen
    for (let i = 0; i < 64; i++) { const w = i * 2 * PI / 64 + PI / 64; stab(S, kreis(RI, 0, w), kreis(2.2, i % 2 ? 4.6 : -4.6, w), .05, 4); }
    for (let i = 0; i < 16; i++) { const w = i * 2 * PI / 16, k = i % 2 ? 1 : -1; stab(S, kreis(RI, 0, w), kreis(2.2, k * 4.3, w + k * 1.35), .055, 4); }
    // Lager der Kapseln: je zwei Bügel an den Außenrohren
    for (let i = 0; i < N; i++) { const w = i * 2 * PI / N + PI / N; for (const x of [-2.2, 2.2]) { stab(F, kreis(R, x > 0 ? HB : -HB, w - .016), kreis(RK - 2.1, x, w), .16, 5); stab(F, kreis(R, x > 0 ? HB : -HB, w + .016), kreis(RK - 2.1, x, w), .16, 5); } }
    netz(F, weiss, rad); netz(S, seil, rad, false); }
  // Nabe: dicke Trommel mit Flanschen, an denen die Seile hängen; dreht sich mit
  const dreh = (B, P, seg = 28) => { for (let i = 0; i + 1 < P.length; i++) { const [x0, r0] = P[i], [x1, r1] = P[i + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l; for (let k = 0; k < seg; k++) { const a = 2 * PI * k / seg, b = 2 * PI * (k + 1) / seg, Q = (x, r, w) => V(x, Math.cos(w) * r, Math.sin(w) * r), M = w => V(nx, Math.cos(w) * nr, Math.sin(w) * nr); dr(B, Q(x0, r0, a), Q(x1, r1, b), Q(x1, r1, a), M(a), M(b), M(a)); dr(B, Q(x0, r0, a), Q(x0, r0, b), Q(x1, r1, b), M(a), M(b), M(b)); } } };
  { const B = neu(); dreh(B, [[-5.4, 0], [-5.4, 1.5], [-5, 2.35], [-4.2, 2.35], [-4, 1.75], [4, 1.75], [4.2, 2.35], [5, 2.35], [5.3, 1.5]]); netz(B, weiss, rad); }

  // ---------- Kapseln: bleiben immer waagrecht ----------
  // Ei aus Glas mit weißen Ringen und Längsrippen, Boden, Bank in der Mitte, zwei Tragringe
  const ei = (x, w, k = 1) => { const t = x / 4.05, r = 2.02 * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.5), .5) * k; return V(x, Math.cos(w) * r, Math.sin(w) * r); }, EX = [-4.05, -3.95, -3.6, -3, -2.1, -1.05, 0, 1.05, 2.1, 3, 3.6, 3.95, 4.05];
  const GL = neu(), RA = neu(), BO = neu(), LE = neu(), DU = neu(), sg = lite ? 12 : 18; for (let i = 0; i + 1 < EX.length; i++) for (let k = 0; k < sg; k++) { const a = 2 * PI * k / sg, b = 2 * PI * (k + 1) / sg, P = [ei(EX[i], a), ei(EX[i], b), ei(EX[i + 1], b), ei(EX[i + 1], a)], n = p => V(p.x * .25, p.y, p.z).normalize(); dr(GL, P[0], P[2], P[3], n(P[0]), n(P[2]), n(P[3])); dr(GL, P[0], P[1], P[2], n(P[0]), n(P[1]), n(P[2])); }
  for (const x of [-3.6, -2.1, 0, 2.1, 3.6]) rohr(RA, [...Array(20)].map((_, i) => ({ v: ei(x, i * PI / 10, 1.005), r: Math.abs(x) === 2.1 ? .13 : .045 })), 5, true);
  for (let k = 0; k < 8; k++) rohr(RA, EX.slice(1, -1).map(x => ({ v: ei(x, k * PI / 4 + PI / 8, 1.005), r: .035 })), 4);
  { const Y = -1.12, n = 24, P = [...Array(n)].map((_, i) => { const w = 2 * PI * i / n; return V(Math.cos(w) * 3.45, Y, Math.sin(w) * 1.62); }), o = V(0, 1, 0), u = V(0, -1, 0); P.forEach((p, i) => { const q = P[(i + 1) % n]; dr(BO, V(0, Y, 0), q, p, o, o, o); dr(DU, V(0, Y - .5, 0), p.clone().multiplyScalar(.82).setY(Y - .5), q.clone().multiplyScalar(.82).setY(Y - .5), u, u, u); const nn = V(p.x, 0, p.z * 2).normalize(); dr(DU, p, q, q.clone().multiplyScalar(.82).setY(Y - .5), nn, nn, nn); dr(DU, p, q.clone().multiplyScalar(.82).setY(Y - .5), p.clone().multiplyScalar(.82).setY(Y - .5), nn, nn, nn); });
    kasten(DU, -1.1, 1.1, Y, Y + .45, -.34, .34); kasten(LE, -2.6, 2.6, 1.55, 1.6, -.1, .1); }
  // Fahrgäste: einfache Figuren in bunten Jacken
  const leute = neu(), FL = []; { const k = (x, z, h, i) => { const n0 = leute.p.length / 3, j0 = C(["#3E6FA8", "#B8483C", "#E0B83E", "#5E8C4A", "#7A5A9A", "#D9D4C8", "#8A3F5C"][i]), ho = C(["#2B3442", "#3B3A38", "#4A3B30"][i % 3]), ha = C("#D9A98A"); const P = [[.11, 0], [.17, .5 * h], [.2, .78 * h], [.09, .84 * h], [.12, .9 * h], [.1, h], [0, h + .02]]; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < 7; j++) { const a = 2 * PI * j / 7, b = 2 * PI * (j + 1) / 7, Q = (q, w) => V(x + Math.cos(w) * q[0], -1.12 + q[1], z + Math.sin(w) * q[0]), M = w => V(Math.cos(w), .2, Math.sin(w)).normalize(); dr(leute, Q(P[i], a), Q(P[i + 1], a), Q(P[i + 1], b), M(a), M(a), M(b)); dr(leute, Q(P[i], a), Q(P[i + 1], b), Q(P[i], b), M(a), M(b), M(b)); } for (let v = n0; v < leute.p.length / 3; v++) { const t = (leute.p[v * 3 + 1] + 1.12) / h, c = t < .45 ? ho : t < .86 ? j0 : ha; FL.push(c.r, c.g, c.b); } }; for (const [x, z, h, i] of [[-2.6, .5, 1.7], [-1.9, -1.1, 1.62], [-.8, 1.2, 1.74], [.5, 1.15, 1.58], [1.5, -1.1, 1.7], [2.7, -.3, 1.3], [2.2, .9, 1.66]].map((q, i) => [...q, i])) k(x, z, h, i); }
  const jacke = new THREE.MeshLambertMaterial({ vertexColors: true }), K = [[GL, glas, 0], [RA, weiss, 0], [BO, boden, 0], [DU, dunkel, 0], [LE, leucht, 1], [leute, jacke, 1]].map(([B, m, lv]) => { const o = new THREE.InstancedMesh(geo(B), m, N); o.castShadow = m !== glas && !lv; o.frustumCulled = false; o.userData.netz = 1; o.userData.lv = lv; o.renderOrder = m === glas ? 2 : 0; g.add(o); return o; });
  K[5].geometry.setAttribute("color", new THREE.Float32BufferAttribute(FL, 3));
  const M4 = new THREE.Matrix4(), stelle = w => { rad.rotation.x = w; for (let i = 0; i < N; i++) { const a = i * 2 * PI / N + PI / N + w, p = kreis(RK, 0, a); M4.makeTranslation(p.x, p.y + NH, p.z); for (const o of K) o.setMatrixAt(i, M4); } for (const o of K) o.instanceMatrix.needsUpdate = true; }; stelle(0);

  // ---------- Achse, Beine, Abspannung ----------
  { const B = neu(), D = neu(); dreh(B, [[5.2, 0], [5.2, 1.05], [18.6, 1.05], [19, .8], [19, 0]], 24);
    // zwei Beine, in der Mitte am dicksten; sie treffen sich an der Achse und neigen sich zum Fluss
    const kopf = V(7.6, NH - .6, 0); for (const s of [-1, 1]) { const fuss = V(35.6, 0, s * 11.9), Q = []; for (let i = 0; i <= 14; i++) { const t = i / 14; Q.push({ v: fuss.clone().lerp(kopf.clone().setZ(s * .9), t), r: .55 + 1.2 * Math.pow(Math.sin(PI * Math.min(1, t * .96 + .02)), .8) }); } rohr(B, Q, 18);
      // Gelenkfuß auf einem Betonsockel
      kasten(D, 33.9, 37.3, -2, .55, s * 11.9 - 1.5, s * 11.9 + 1.5); stab(B, V(35.6, .2, s * 11.9 - .9), V(35.6, .2, s * 11.9 + .9), .5, 10); }
    { const q = neu(); dreh(q, [[6.1, 1.05], [6.2, 1.9], [9, 1.9], [9.1, 1.05]], 24); B.p.push(...q.p); B.n.push(...q.n); }
    const teile = B.p.length, achse = 24 * 2 * 3 * 3 * 4; for (let i = 1; i < achse; i += 3) B.p[i] += NH; for (let i = teile - 24 * 2 * 3 * 3 * 3 + 1; i < teile; i += 3) B.p[i] += NH;
    netz(B, weiss); netz(D, grau);
    // Halteseile von den Beinköpfen zum Anker im Park (sechs Seile), Anker unter einem Glashaus
    const S = neu(); for (let i = 0; i < 6; i++) { const z = (i - 2.5) * .42; stab(S, V(10.2, NH + .4, z * .7), V(74.6, 1.1, z + .6), .075, 5); } netz(S, seil, g, false);
    const H = neu(); kasten(H, 72.3, 76.8, -1, .5, -1.6, 2.8); netz(H, grau); const G = neu(); kasten(G, 72.5, 76.6, .5, 2.2, -1.4, 2.6); const gl = netz(G, glas, g, false); gl.renderOrder = 2; }

  // ---------- Bahnsteig über dem Wasser, Antriebstürme, Dämpfer ----------
  { const P = neu(), D = neu(), L = neu(), GE = neu(), y = 2.3, rad2 = (v, l, r) => { stab(D, V(v.x - l, v.y, v.z), V(v.x + l, v.y, v.z), r, 14); for (const e of [-1, 1]) for (let k = 0; k < 14; k++) { const a = 2 * PI * k / 14, b = 2 * PI * (k + 1) / 14, n = V(e, 0, 0), Q = w => V(v.x + e * l, v.y + Math.cos(w) * r, v.z + Math.sin(w) * r); dr(D, V(v.x + e * l, v.y, v.z), e > 0 ? Q(b) : Q(a), e > 0 ? Q(a) : Q(b), n, n, n); } }; kasten(P, 4.6, 12.4, 1.7, y, -30, 30); for (const s of [-1, 1]) { const a = s * 14, b = s * 32; kasten(P, -6.8, 5.4, 1.7, y, Math.min(a, b), Math.max(a, b)); for (let z = 15; z < 32; z += 5) for (const x of [-5.6, 3.6]) stab(D, V(x, -7, s * z), V(x, 1.7, s * z), .42, 8); }
    // Antriebstürme mit Gummirädern, die außen an der Felge laufen
    for (const s of [-1, 1]) { const R2 = z => NH - Math.sqrt((R + .78) ** 2 - z * z); for (const x of [-HB, HB]) { const z = s * 15.4; kasten(P, x - .45, x + .45, y, 7.4, z - .6, z + .6); kasten(P, x - .7, x + .7, y, 3, z - 1.3, z + 1.3); kasten(D, x - .4, x + .4, 7.4, 8, z - .6, z + .6); for (let i = 0; i < 4; i++) rad2(V(x, R2(z - s * (1.6 + i * 1.05)), z - s * (1.6 + i * 1.05)), .4, .42); stab(P, V(x, 7.6, z), V(x, 7.35, z - s * 5), .2, 6); } }
    // Geländer aus Glas mit Handlauf, lange Überdachung am Einstieg
    for (const [x, z0, z1] of [[12.2, -30, -3], [12.2, 3, 30], [-6.6, -32, -14], [-6.6, 14, 32]]) { kasten(GE, x - .03, x + .03, y + .1, y + 1.05, z0, z1); stab(D, V(x, y + 1.12, z0), V(x, y + 1.12, z1), .05, 6); for (let z = z0; z <= z1 + .01; z += (z1 - z0) / Math.round((z1 - z0) / 2)) stab(D, V(x, y, z), V(x, y + 1.1, z), .04, 5); }
    for (const s of [-1, 1]) { kasten(P, 6.6, 12, 5.3, 5.5, s * 6 + (s < 0 ? -18 : 0), s * 6 + (s < 0 ? 0 : 18)); for (let i = 0; i < 5; i++) { const z = s * (7 + i * 4); stab(D, V(11.4, y, z), V(11.4, 5.3, z), .09, 6); stab(D, V(7.2, y, z), V(7.2, 5.3, z), .09, 6); } kasten(L, 9, 9.2, 5.24, 5.3, s * 6 + (s < 0 ? -17 : 0), s * 6 + (s < 0 ? 0 : 17)); }
    netz(P, grau); netz(D, dunkel); netz(L, leucht, g, false, 1); const q = netz(GE, glas, g, false); q.renderOrder = 2; }

  let zuletzt = -1; g.userData.tick = t => { if (t - zuletzt < .03 && t >= zuletzt) return; zuletzt = t; stelle(t * 2 * PI / 1800); };
  g.userData.top = 136; return g;
} });
