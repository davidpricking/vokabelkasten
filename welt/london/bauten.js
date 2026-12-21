// Wahrzeichen der London-Welt (Greenwich zuerst), gebaut aus einfachen Formen nach freien Fotos (Wikimedia Commons, Geograph; Liste in stadt.json „quellen“)
// und den Grundrissen aus OpenStreetMap. Freie 3D-Scans dieser Bauten gibt es nicht (Sketchfab-Funde sind Google-Earth-Kopien oder nur Kleinteile).
// Wird von welt/london.js an makeWorld übergeben: stadt.js ruft bauten(helfer) auf und hängt die Bauarten an BUILD an.
// Achsen wie überall: x nach Osten, z nach Süden, y nach oben; mk.rot dreht das Ganze (lokal +x zeigt nach (cos rot, −sin rot)).
export function bauten({ THREE, L, C, lvTag, glowing, canvasTex, dispose, lite, hAt }) {
  const rep = (t, n = 4) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = n; dispose.push(t); return t; };
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  // Material, das nachts angestrahlt wirkt (warmes Selbstleuchten), wahlweise mit Weltkoordinaten-Textur (tri = Kachelgröße in Metern)
  const lit = (color, k = .4, map, tri, emis = "#FFE2B0") => { const m = new THREE.MeshLambertMaterial({ color, map: map || null, emissive: C(emis), emissiveIntensity: 0 }); if (tri) m.userData.tri = tri; glowing.push([m, k]); return m; };
  const helper = g => {
    const M = (geo, m, lv = 0) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; if (lv) o.userData.lv = lv; g.add(o); return o; };
    const box = (m, x0, x1, y0, y1, z0, z1, lv = 0) => M(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, lv);
    const cyl = (m, x, y0, y1, z, r0, r1 = r0, seg = 12, lv = 0) => M(new THREE.CylinderGeometry(r1, r0, y1 - y0, seg).translate(x, (y0 + y1) / 2, z), m, lv);
    const lathe = (m, x, y, z, pts, seg = 24, lv = 0) => M(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg).translate(x, y, z), m, lv);
    // viele gleiche Kleinteile (Balustersäulchen, Säulen) als Instanzen
    const inst = (geo, m, list, lv = 0) => { if (!list.length) return; const I = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D();
      list.forEach(([x, y, z, ry = 0, s = 1], k) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); I.setMatrixAt(k, o.matrix); }); I.castShadow = lv < 2; I.userData.lv = lv; g.add(I); return I; };
    // Balustrade entlang einer Strecke (Deckplatte + Säulchen)
    const balu = (m, x0, z0, x1, z1, y, lv = 1, h = 1) => { const L2 = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), pts = [];
      M(new THREE.BoxGeometry(L2, .18, .42).translate(L2 / 2, y + h - .09, 0).rotateY(ry).translate(x0, 0, z0), m, lv);
      for (let s = .3; s < L2 - .2; s += .42) pts.push([x0 + (x1 - x0) * s / L2, y + (h - .18) / 2, z0 + (z1 - z0) * s / L2]); return pts; };
    return { M, box, cyl, lathe, inst, balu };
  };
  // Fassaden als Weltkoordinaten-Textur: eine Kachel = 1 Fensterachse × 1 Geschoss (tri Meter im Quadrat)
  const fassade = (wand, fenster, rahmen, fugen, rund = false) => rep(canvasTex(128, 128, c => {
    c.fillStyle = wand; c.fillRect(0, 0, 128, 128);
    if (fugen) { c.fillStyle = fugen; for (let y = 0; y < 128; y += 6) c.fillRect(0, y, 128, 1); for (let y = 0; y < 128; y += 6) for (let x = (y / 6) % 2 ? 4 : 0; x < 128; x += 9) c.fillRect(x, y, 1, 6); }
    c.fillStyle = rahmen; c.fillRect(42, 22, 44, 82); c.fillStyle = fenster; c.fillRect(46, 26, 36, 74); if (rund) { c.beginPath(); c.arc(64, 26, 18, Math.PI, 0); c.fill(); }
    c.fillStyle = rahmen; c.fillRect(62, 26, 4, 74); for (let y = 44; y < 100; y += 18) c.fillRect(46, y, 36, 3); c.fillRect(38, 104, 52, 5);
  }));
  const BLEI = "#8E979C", GOLD = "#C9A227";

  return {
    // ---------- Cutty Sark (1869), Teeklipper im Trockendock unter dem Glasdach ----------
    // Rumpf 64,7 m an Deck, 11 m breit, schwarz mit Goldstreifen, darunter Muntz-Metall (Kupfer); 2012 drei Meter angehoben, ringsum ein gläsernes „Meer“
    // bis zur Wasserlinie. Drei Masten (Fock 39 m, Groß 44,5 m, Besan 33 m über Deck), schwarze Rahen ohne Segel, Wanten und Stage, Bugspriet mit Klüverbaum, Galionsfigur Nannie.
    cuttysark() {
      const g = new THREE.Group(), { M, box, cyl, inst } = helper(g);
      const black = lit("#17191C", .25), copper = L("#B07A3E"), gold = lit(GOLD, .5), white = lit("#EEEBE2", .45), teak = L("#8A5A35"), deckM = L("#B79A72"), mast = lit("#D9C9A0", .3), yard = L("#1E1E1E");
      const WL = 2.4, KEEL = WL - 5.6, NS = lite ? 36 : 64, NT = lite ? 8 : 14;
      const top = x => WL + 4.9 + .9 * (x / 33) ** 2 + .5 * Math.max(0, x / 33);          // Oberkante Schanzkleid mit Sprung (vorn höher)
      const xs = t => -27.5 - 5 * t ** 1.4, xb = t => 27 + 6.6 * t ** 1.1, S0 = .47;     // Heck mit Gilling, gerader schräger Steven
      const pt = (s, t) => { const x = xs(t) + s * (xb(t) - xs(t)); let f, e;
        if (s >= S0) { e = (s - S0) / (1 - S0); f = 1 - e ** 1.9; } else { e = (S0 - s) / S0; f = 1 - e ** 2.6 * (1 - .45 * t * t); }
        const k = 1.3 + 3 * (1 - e) ** 2, gt = 1 - (1 - t) ** k, y = KEEL + t * (top(x) - KEEL);
        return [x, y, 5.5 * f * gt * (1 - .04 * t ** 6) + .14]; };
      const tAtY = (s, y) => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (pt(s, m)[1] < y) lo = m; else hi = m; } return (lo + hi) / 2; };
      // Rumpf: Haut aus Spanten (je Seite), unten am Kiel geschlossen; oberhalb der Wasserlinie schwarz, darunter Kupfer (getrennte Netze, keine gemeinsamen Flächen)
      const hull = (y0, y1, m) => { const P = [], I = [], cols = NT + 1;
        for (let i = 0; i <= NS; i++) { const s = i / NS, ta = y0 == null ? 0 : tAtY(s, y0), tb = y1 == null ? 1 : tAtY(s, y1);
          for (let j = 0; j <= NT; j++) { const [x, y, w] = pt(s, ta + (tb - ta) * j / NT); P.push(x, y, w); } }
        const n = P.length / 3; for (let k = 0; k < n; k++) P.push(P[k * 3], P[k * 3 + 1], -P[k * 3 + 2]);
        for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * cols + j, b = a + cols; I.push(a, a + 1, b, b, a + 1, b + 1); I.push(n + a, n + b, n + a + 1, n + b, n + b + 1, n + a + 1); }
        if (y0 == null) for (let i = 0; i < NS; i++) { const a = i * cols, b = a + cols; I.push(a, b, n + a, b, n + b, n + a); }   // Kiel
        for (const i of [0, NS]) for (let j = 0; j < NT; j++) { const a = i * cols + j; if (i) I.push(a, n + a, a + 1, a + 1, n + a, n + a + 1); else I.push(a, a + 1, n + a, a + 1, n + a + 1, n + a); }   // Steven / Heck
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals();
        const o = M(geo, m); o.material.side = THREE.DoubleSide; return o; };
      hull(null, WL, copper); hull(WL + .02, null, black);
      // Goldstreifen und Wasserlinie: schmale Bänder 4 cm vor der Haut
      const band = (dy, h, m, lv = 0) => { const P = [], I = []; for (let i = 0; i <= NS; i++) { const s = .04 + .93 * i / NS, x0 = pt(s, 1)[0], yT = top(x0);
          for (const yy of [yT - dy - h, yT - dy]) { const [x, y, w] = pt(s, tAtY(s, yy)); P.push(x, y, w + .05); } }
        const n = P.length / 3; for (let k = 0; k < n; k++) P.push(P[k * 3], P[k * 3 + 1], -P[k * 3 + 2]);
        for (let i = 0; i < NS; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3, n + a, n + a + 2, n + a + 1, n + a + 2, n + a + 3, n + a + 1); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); M(geo, m, lv); };
      gold.side = THREE.DoubleSide; band(1.25, .22, gold);
      // Deck mit Sprung, 1 m unter der Schanzkleid-Oberkante
      { const P = [], I = []; for (let i = 0; i <= NS; i++) { const s = .01 + .98 * i / NS, x0 = pt(s, 1)[0], yd = top(x0) - 1, [x, y, w] = pt(s, tAtY(s, yd)); P.push(x, y, w - .12, x, y, -(w - .12)); }
        for (let i = 0; i < NS; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); M(geo, deckM); }
      const deckY = x => top(x) - 1;
      // Back (vorn) und Poop (hinten) als erhöhte Decks, Deckshäuser aus Teak mit weißem Dachrand, zwei weiße Beiboote
      box(teak, -22, -13.5, deckY(-18), deckY(-18) + 1.7, -2.4, 2.4); box(white, -22.2, -13.3, deckY(-18) + 1.7, deckY(-18) + 1.85, -2.6, 2.6);
      box(teak, 3.5, 10.5, deckY(7), deckY(7) + 2.2, -2.1, 2.1); box(white, 3.3, 10.7, deckY(7) + 2.2, deckY(7) + 2.35, -2.3, 2.3);
      for (const z of [-2.9, 2.9]) { const b = M(new THREE.SphereGeometry(1, 12, 6).scale(3.2, .55, .85).translate(-17.8, deckY(-18) + 2.55, z), white); b.userData.lv = 1; }
      box(teak, 18, 20, deckY(19), deckY(19) + 1.6, -1.2, 1.2, 1);                                   // Kombüse
      // Masten (leicht nach achtern geneigt), Marse, Saling, Rahen
      const ropes = [], rat = [], MAST = [[14.5, 39, .95, 6], [.5, 44.5, 1, 6], [-14, 33, .78, 5]];
      const tilt = .045, mp = (mx, y) => [mx - tilt * y, y];
      for (const [mx, H, sc, ny] of MAST) { const y0 = deckY(mx), L1 = .43 * H, L2 = .72 * H, mq = new THREE.Group(); mq.rotation.z = tilt; mq.position.set(mx, y0, 0); g.add(mq);
        const MM = (geo, m, lv = 0) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; if (lv) o.userData.lv = lv; mq.add(o); return o; };
        MM(new THREE.CylinderGeometry(.5 * sc, .42 * sc + .1, L1 + .5, 10).translate(0, (L1 + .5) / 2, 0), mast);
        MM(new THREE.CylinderGeometry(.3 * sc, .38 * sc, L2 - L1 + 3, 8).translate(0, L1 + (L2 - L1 + 3) / 2 - 1.6, 0), mast);
        MM(new THREE.CylinderGeometry(.14, .26 * sc, H - L2 + 2.5, 6).translate(0, L2 + (H - L2 + 2.5) / 2 - 1.5, 0), mast);
        MM(new THREE.BoxGeometry(4.2 * sc, .28, 5 * sc).translate(-.4, L1 - .3, 0), teak); MM(new THREE.BoxGeometry(1.3, .2, 3.4 * sc).translate(0, L2 - .3, 0), teak, 1);
        MM(new THREE.SphereGeometry(.3, 8, 6).translate(0, H + 1, 0), white, 1);
        const YH = [.34, .48, .6, .76, .9].slice(0, ny), YL = [24, 21.5, 19, 14.5, 10.5];
        YH.forEach((f, k) => { const l = YL[k] * (sc === 1 ? 1 : sc + .05), r = .26 - k * .03; MM(new THREE.CylinderGeometry(r * .55, r, l / 2, 6).rotateX(Math.PI / 2).translate(.55, f * H, l / 4), yard); MM(new THREE.CylinderGeometry(r, r * .55, l / 2, 6).rotateX(Math.PI / 2).translate(.55, f * H, -l / 4), yard);
          ropes.push([[mx + .55 - tilt * f * H, y0 + f * H, l / 2], [mx - tilt * (f * H + 3), y0 + Math.min(H, f * H + 3), 0]], [[mx + .55 - tilt * f * H, y0 + f * H, -l / 2], [mx - tilt * (f * H + 3), y0 + Math.min(H, f * H + 3), 0]]); });
        // Wanten (je Seite 5 unten, 3 oben, 2 ganz oben) mit Webeleinen, Pardunen nach achtern
        for (const sd of [-1, 1]) { const w = s => pt(s, 1)[2] + .25, sOf = x => (x + 30) / 63.5;
          for (let k = 0; k < 5; k++) { const cx = mx - 2.6 + k * 1.1, a = [cx, deckY(cx) + .4, sd * w(sOf(cx))], [bx, by] = mp(mx, L1 - .3); ropes.push([a, [bx + .2 * (k - 2), y0 + by, sd * 1.8 * sc]]);
            if (k === 0) for (let y = 1.2; y < L1 - 1.6; y += .55) { const f = y / L1, l = [mx - 2.6, deckY(mx) + .4 + y, sd * (w(sOf(mx)) - (w(sOf(mx)) - 1.8 * sc) * f)], r = [mx + 1.8, deckY(mx) + .4 + y, l[2]]; rat.push([l, r]); } }
          for (let k = 0; k < 3; k++) { const [ax, ay] = mp(mx, L1 - .2), [bx, by] = mp(mx, L2 - .3); ropes.push([[ax - 1.2 + k * 1, y0 + ay, sd * 2.4 * sc], [bx, y0 + by, sd * .9]]); }
          for (let k = 0; k < 2; k++) { const [ax, ay] = mp(mx, L2 - .2), [bx, by] = mp(mx, H - 1); ropes.push([[ax - .4 + k * .8, y0 + ay, sd * 1.6 * sc], [bx, y0 + by, sd * .2]]); }
          for (const f of [L2, H - 1]) { const [bx, by] = mp(mx, f), cx = mx - 6 - f * .12; ropes.push([[bx, y0 + by, 0], [cx, deckY(cx) + .4, sd * w(sOf(cx))]]); } } }
      // Bugspriet und Klüverbaum, Stage nach vorn
      const BX = 31.5, BY = deckY(31.5) + .4, BA = .2, bow = l => [BX + Math.cos(BA) * l, BY + Math.sin(BA) * l, 0];
      M(new THREE.CylinderGeometry(.22, .45, 17, 8).rotateZ(-Math.PI / 2 + BA).translate(...bow(7.5)), mast);
      M(new THREE.CylinderGeometry(.08, .12, 3.5, 5).translate(...bow(12)).translate(0, -1.8, 0), mast, 1);          // Stampfstock
      const head = (mx, f, H) => { const [x, y] = mp(mx, f * H); return [x, deckY(mx) + y, 0]; };
      ropes.push([head(14.5, .43, 39), bow(1)], [head(14.5, .72, 39), bow(9)], [head(14.5, .9, 39), bow(15.5)], [bow(15.5), bow(12).map((v, i) => i === 1 ? v - 3.4 : v)], [bow(12).map((v, i) => i === 1 ? v - 3.4 : v), [BX - .5, BY - 2.5, 0]]);
      ropes.push([head(.5, .43, 44.5), [14.5, deckY(14.5) + 1, 0]], [head(.5, .72, 44.5), head(14.5, .43, 39)], [head(.5, .9, 44.5), head(14.5, .72, 39)], [head(.5, 1, 44.5), head(14.5, 1, 39)]);
      ropes.push([head(-14, .43, 33), [.5, deckY(.5) + 1, 0]], [head(-14, .72, 33), head(.5, .43, 44.5)], [head(-14, 1, 33), head(.5, .72, 44.5)]);
      // Galionsfigur Nannie (weiß, ausgestreckter Arm) und Goldschnitzwerk am Bug, Name am Heck
      { const nx = 32.3, ny = deckY(32) - 1.3; M(new THREE.CapsuleGeometry(.32, 1.5, 4, 8).rotateZ(-1.05).translate(nx, ny, 0), white, 1); M(new THREE.SphereGeometry(.26, 8, 6).translate(nx + .75, ny + .55, 0), white, 1);
        M(new THREE.CylinderGeometry(.06, .08, 1.1, 5).rotateZ(-1.35).translate(nx + 1.1, ny + .5, .2), white, 2); }
      const zier = canvasTex(256, 64, c => { c.clearRect(0, 0, 256, 64); c.strokeStyle = "#E2B83A"; c.lineWidth = 5; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(40 + k * 55, 34, 18, .4, Math.PI * 1.7); c.stroke(); } c.beginPath(); c.moveTo(4, 34); c.lineTo(250, 30); c.stroke(); }); dispose.push(zier);
      const zm = new THREE.MeshLambertMaterial({ map: zier, transparent: true, alphaTest: .4, side: THREE.DoubleSide, emissive: C("#FFE2B0"), emissiveIntensity: 0 }); glowing.push([zm, .5]);
      for (const sd of [-1, 1]) { const s = .93, [x, y, w] = pt(s, tAtY(s, top(30) - .9)), p = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), zm); p.position.set(x - 1.6, y, sd * (w + .12)); p.rotation.y = sd * -.28; p.userData.lv = 1; g.add(p); }
      const name = canvasTex(512, 128, c => { c.fillStyle = "#17191C"; c.fillRect(0, 0, 512, 128); c.fillStyle = "#E2B83A"; c.font = "bold 62px Georgia, serif"; c.textAlign = "center"; c.fillText("CUTTY SARK", 256, 64); c.font = "bold 34px Georgia, serif"; c.fillText("LONDON", 256, 112); }); dispose.push(name);
      { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .85), lit("#FFFFFF", .5, name)); const tq = tAtY(0, top(xs(1)) - 1.5), [x, y] = pt(0, tq); p.position.set(x - .1, y, 0); p.rotation.y = -Math.PI / 2; p.rotation.x = 0; p.userData.lv = 1; g.add(p); }
      // gläsernes „Meer“ um das Schiff: vom Boden bis zur Wasserlinie, mit Stahlrauten
      { const ring = []; for (let i = 0; i <= NS; i++) { const s = i / NS, [x, , w] = pt(s, tAtY(s, WL)); ring.push([x, w]); } for (let i = NS; i >= 0; i--) ring.push([ring[i][0], -ring[i][1]]);
        const P = [], I = [], cx = 0, n = ring.length; ring.forEach(([x, z], k) => { const a = ring[(k + n - 1) % n], b = ring[(k + 1) % n]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
          if (nx * (x - cx) + nz * z < 0) { nx = -nx; nz = -nz; } P.push(x, WL - .05, z, x + nx * 6.5, .25, z + nz * 6.5); });
        for (let k = 0; k < n; k++) { const a = k * 2, b = ((k + 1) % n) * 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals();
        const glas = new THREE.MeshLambertMaterial({ color: "#A9CBD3", transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, emissive: C("#FFD9A0"), emissiveIntensity: 0 }); glowing.push([glas, .35]);
        const o = new THREE.Mesh(geo, glas); o.renderOrder = 2; g.add(o);
        const ln = []; for (let k = 0; k < n - 1; k += 2) { const a = k * 2, b = ((k + 2) % (n - 1)) * 2; ln.push([P.slice(a * 3, a * 3 + 3), P.slice(b * 3 + 3, b * 3 + 6)], [P.slice(a * 3 + 3, a * 3 + 6), P.slice(b * 3, b * 3 + 3)]); }
        ln.forEach(([a, b]) => ropes.push([a, b])); }
      // Tauwerk als Linien (scharf auf jede Entfernung); erscheint erst, wenn das Schiff fertig ist
      const rig = new THREE.Group(), seg = (list, col) => { const P = []; list.forEach(([a, b]) => P.push(...a, ...b)); const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: col })); };
      rig.add(seg(ropes, "#2B2723")); if (!lite) { const r = seg(rat, "#3A342C"); r.userData.lv = 2; rig.add(r); } g.add(rig);
      g.userData.spin = rig; g.userData.speed = 0; g.userData.top = 52;   // spin: bleibt beim Verschweißen einzeln (dreht sich nicht, speed 0)
      g.userData.tick = () => { const st = g.userData.site; rig.visible = !st || st.p >= .97; };
      return g;
    },

    // ---------- Old Royal Naval College (Christopher Wren, 1696–1712): King William Court und Queen Mary Court mit den Zwillingskuppeln ----------
    // Bezug: Achse Queen's House – Themse; lokal +x zeigt nach Süden die Achse entlang, ±z zu den beiden Höfen (King William +z, Queen Mary −z).
    // Je Hof 106 × 69 m Portland-Stein, zur Achse hin Kolonnade aus gekuppelten dorischen Säulen mit Balustrade, an der Nordecke der Kuppelturm:
    // Pavillon mit Säulenportikus und Giebel, Tambour mit acht Säulenpaaren, Attika mit Uhren, bleigraue Rippenkuppel, Laterne, goldene Wetterfahne (rund 50 m).
    ornc() {
      const g = new THREE.Group(), { M, box, cyl, lathe, inst, balu } = helper(g);
      const stone = lit("#E7E2D5", .55, fassade("#E7E2D5", "#4E5A63", "#F4F1E8", "rgba(150,140,120,.25)", true), 4.5), plain = lit("#E2DCCD", .5), roof = L("#8D9397"), lead = lit(BLEI, .35), dark = L("#2F3438"), gold = lit(GOLD, .6);
      const bal = []; const cols = [], colsS = [];
      for (const sd of [1, -1]) { const v = z => sd * z, V0 = 16.9, V1 = 85.9;
        // Flügel um einen Innenhof (Höhe 16 m), Pavillon an der Nordecke (19 m)
        const wing = (x0, x1, z0, z1, h) => { box(stone, x0, x1, 0, h, Math.min(v(z0), v(z1)), Math.max(v(z0), v(z1))); box(roof, x0 + .6, x1 - .6, h, h + 2.2, Math.min(v(z0 + .6), v(z1 - .6)), Math.max(v(z0 + .6), v(z1 - .6)));
          box(plain, x0 - .3, x1 + .3, h - 1.1, h - .3, Math.min(v(z0 - .3), v(z1 + .3)), Math.max(v(z0 - .3), v(z1 + .3)), 1); };
        wing(-35, 53, 22, 35.5, 16); wing(-53, 53, 72, 85.9, 16); wing(-53, -39, 35.7, 71.8, 16.1); wing(39, 53, 35.7, 71.8, 15.9);
        // Kolonnade zur Achse: gekuppelte Säulen, Gebälk, Balustrade obenauf
        box(plain, -35, 52.7, 0, .9, Math.min(v(V0 - 1.2), v(22)), Math.max(v(V0 - 1.2), v(22)));
        for (let x = -32.5; x < 52; x += 4.1) for (const dx of [0, 1.25]) cols.push([x + dx, .9, v(V0 + .6)]);
        box(plain, -35, 52.7, 9.4, 10.8, Math.min(v(V0 - .1), v(22.1)), Math.max(v(V0 - .1), v(22.1)));
        bal.push(...balu(plain, -35, v(V0 + .1), 52.7, v(V0 + .1), 10.8));
        // Kuppelpavillon mit Portikus nach Norden (zur Themse) und zur Achse
        const px0 = -53, px1 = -35, pz0 = V0 - 1, pz1 = 35.6, cx = -44, cz = v(26.3);
        box(stone, px0, px1, 0, 19, Math.min(v(pz0), v(pz1)), Math.max(v(pz0), v(pz1)));
        box(plain, px0 - .4, px1 + .4, 18.2, 19.6, Math.min(v(pz0 - .4), v(pz1 + .4)), Math.max(v(pz0 - .4), v(pz1 + .4)), 1);
        for (const k of [-1.5, -.5, .5, 1.5]) for (const dz of [-.6, .6]) colsS.push([px0 - 2.2, 1, cz + v(k * 3.6 + dz)]);
        box(plain, px0 - 3.6, px0 + .2, 0, 1, cz - 8.5, cz + 8.5); box(plain, px0 - 3.7, px0 + .1, 12.4, 14.2, cz - 8.2, cz + 8.2);
        const gie = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-8.6, 0), new THREE.Vector2(8.6, 0), new THREE.Vector2(0, 3.6)]), { depth: 3.6, bevelEnabled: false });
        M(gie.clone().rotateY(-Math.PI / 2).translate(px0 + .2, 14.2, cz), plain); M(gie.clone().translate(cx, 19.6, v(pz0) - (sd > 0 ? 1 : 2.6)).translate(0, 0, 0), plain);
        // Turm: Sockel, Tambour mit Säulenpaaren, Attika mit vier Uhren, Kuppel mit Rippen, Laterne, Wetterfahne
        box(stone, cx - 6.5, cx + 6.5, 19.6, 23, cz - 6.5, cz + 6.5);
        cyl(plain, cx, 23, 31.6, cz, 4.7, 4.7, 28);
        for (let k = 0; k < 8; k++) for (const da of [-.075, .075]) { const a = (k + .5) / 8 * Math.PI * 2 + da; cols.push([cx + Math.cos(a) * 6.3, 23, cz + Math.sin(a) * 6.3, 0, .93]); }
        cyl(plain, cx, 30.6, 31.9, cz, 6.9, 6.9, 28); cyl(stone, cx, 31.9, 35, cz, 5.4, 5.4, 24);
        lvTag(g, 1, () => { const uhr = new THREE.MeshLambertMaterial({ color: "#F6F3EA", emissive: C("#FFF2D0"), emissiveIntensity: 0 }); glowing.push([uhr, .8]);
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, d = new THREE.Mesh(new THREE.CircleGeometry(1.05, 20), uhr); d.position.set(cx + Math.cos(a) * 5.45, 33.4, cz + Math.sin(a) * 5.45); d.rotation.y = Math.PI / 2 - a; g.add(d);
            const z2 = M(new THREE.BoxGeometry(.08, .75, .06).translate(0, .3, .02), dark, 2); z2.position.copy(d.position); z2.rotation.y = d.rotation.y; z2.translateZ(.02); } });
        lathe(lead, cx, 35, cz, [[5.3, 0], [5.25, .9], [5, 2.2], [4.4, 3.6], [3.4, 4.9], [2.1, 5.9], [1.2, 6.3], [0, 6.4]], 28);
        lvTag(g, 1, () => { for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; M(new THREE.TorusGeometry(5.15, .1, 3, 10, Math.PI / 2).scale(1, 1.22, 1).rotateY(-a).translate(cx, 35.1, cz), plain); } });
        cyl(plain, cx, 41.2, 44.6, cz, 1.45, 1.35, 12); lathe(lead, cx, 44.6, cz, [[1.7, 0], [1.4, .7], [.8, 1.3], [.2, 1.9], [0, 2]], 12);
        cyl(gold, cx, 46.4, 48.6, cz, .06, .06, 4, 1); M(new THREE.SphereGeometry(.35, 8, 6).translate(cx, 47, cz), gold, 1); box(gold, cx - .05, cx + .05, 48, 48.5, cz - .7, cz + .7, 2);
        bal.push(...balu(plain, cx - 6.5, cz - 6.5, cx + 6.5, cz - 6.5, 23, 1, .8), ...balu(plain, cx - 6.5, cz + 6.5, cx + 6.5, cz + 6.5, 23, 1, .8)); }
      // Säulen: Schaft, Basis, Kapitell
      const colG = new THREE.CylinderGeometry(.42, .5, 8.5, 10).translate(0, 4.25, 0), capG = new THREE.BoxGeometry(1.2, .4, 1.2).translate(0, 8.7, 0);
      inst(colG, plain, cols); inst(capG, plain, cols, 1);
      inst(new THREE.CylinderGeometry(.55, .62, 11.2, 12).translate(0, 5.6, 0), plain, colsS); inst(new THREE.BoxGeometry(1.5, .5, 1.5).translate(0, 11.4, 0), plain, colsS, 1);
      inst(new THREE.CylinderGeometry(.1, .13, .8, 5).translate(0, 0, 0), plain, bal, 2);
      g.userData.top = 49; return g;
    },

    // ---------- Queen's House (Inigo Jones, 1616–1635): weiße Villa, erster palladianischer Bau Englands ----------
    // Würfel 34 × 36 m, zwei Geschosse (unten Bossenwerk), flaches Dach mit Balustrade; nach Norden (zur Themse, lokal −x) die Hufeisentreppe zur Terrasse,
    // nach Süden (zum Park, lokal +x) die Loggia im Obergeschoss mit ionischen Säulen.
    queenshouse() {
      const g = new THREE.Group(), { M, box, inst, balu } = helper(g);
      const unten = lit("#EFECE3", .6, fassade("#EFECE3", "#3E4A54", "#F7F5EF", "rgba(140,130,115,.45)"), 5.2), oben = lit("#F3F1EA", .6, fassade("#F3F1EA", "#3E4A54", "#FBFAF6"), 5.2), weiss = lit("#F6F4EE", .6), dach = L("#9A9FA3"), dk = L("#3A3F45");
      const X = 17, Z = 18;
      box(unten, -X, X, 0, 5.6, -Z, Z); box(weiss, -X - .25, X + .25, 5.6, 6.1, -Z - .25, Z + .25, 1);
      box(oben, -X + .05, X - .05, 6.1, 12, -Z + .05, Z - .05);
      // Loggia: Nische im Obergeschoss nach Süden, davor sechs ionische Säulen
      box(dk, X - .2, X + .02, 6.6, 11.2, -7.5, 7.5); const ion = []; for (let k = 0; k < 6; k++) ion.push([X + .9, 6.1, -6.5 + k * 2.6]);
      inst(new THREE.CylinderGeometry(.32, .38, 5.2, 10).translate(0, 2.6, 0), weiss, ion); inst(new THREE.BoxGeometry(.95, .3, .95).translate(0, 5.3, 0), weiss, ion, 1);
      box(weiss, X + .1, X + 1.7, 6.1, 6.35, -8, 8); box(weiss, X + .2, X + 1.6, 11.4, 12, -8, 8);
      box(weiss, -X - .5, X + .5, 12, 12.9, -Z - .5, Z + .5); box(dach, -X + 1, X - 1, 12.9, 13.6, -Z + 1, Z - 1);
      const bal = []; for (const [a, b, c, d] of [[-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z], [-X, Z, -X, -Z]]) bal.push(...balu(weiss, a, b, c, d, 12.9, 1, .9));
      inst(new THREE.CylinderGeometry(.09, .12, .72, 5), weiss, bal, 2);
      // Hufeisentreppe nach Norden: Terrasse in Höhe Obergeschoss, zwei geschwungene Läufe
      box(weiss, -X - 4.2, -X, 0, 5.9, -5.5, 5.5); box(dk, -X - .02, -X + .02, 6.1, 9.6, -1.1, 1.1);
      for (const sd of [-1, 1]) for (let k = 0; k < 14; k++) { const a = k / 13 * Math.PI * .5, r = 6.5, x = -X - 4.2 - Math.sin(a) * r * .55, z = sd * (5.5 + (1 - Math.cos(a)) * 0 + Math.sin(a) * 1.5 + k * .12);
        box(weiss, x - 1.3, x + 1.3, 0, 5.6 - k * .4, z - (sd > 0 ? 0 : 1.6), z + (sd > 0 ? 1.6 : 0)); }
      g.userData.top = 14; return g;
    },

    // ---------- Royal Observatory: Flamsteed House (Wren, 1676), Zeitball, Great Equatorial Building, Nullmeridian ----------
    // Nach 68 freien Fotos (Commons-Kategorien Flamsteed House, Time ball, Royal Observatory). Ursprung = Mitte Flamsteed House, Norden = −z (zum Park).
    // Erdgeschoss-Riegel aus rotem Backstein auf dunklem Sockel, darüber der hohe Mittelbau (Octagon Room) mit drei hohen Fenstern, kleinem Balkon,
    // seitlichen Voluten, weißen Eckquadern, Gesims und Balustrade; auf dem Dach zwei Ecktürmchen mit Bleihauben, auf dem östlichen der Mast mit dem roten
    // Zeitball (steigt und fällt jede Minute; echt täglich um 13 Uhr), Kompasskreuz und Wetterfahne. An beiden Enden je ein Pavillon mit gerippter Bleikuppel.
    observatory(mk) {
      const g = new THREE.Group(), { M, box, cyl, lathe, inst, balu } = helper(g);
      const ziegelTex = rep(canvasTex(128, 128, c => { c.fillStyle = "#D9C7B0"; c.fillRect(0, 0, 128, 128);
        for (let r = 0; r < 16; r++) for (let k = -1; k < 6; k++) { const v = hash(r * 13 + k), x = k * 26 + (r % 2) * 13; c.fillStyle = `rgb(${150 + v * 30 | 0},${62 + v * 18 | 0},${44 + v * 12 | 0})`; c.fillRect(x + 1, r * 8 + 1, 24, 6); } }));
      const ziegel = lit("#FFFFFF", .16, ziegelTex, 1.6), weiss = lit("#F4F1E8", .55), sockel = L("#5E5A52"), glas = L("#2C3640"), blei = lit("#9CA4AA", .3), dach = L("#8E9499");
      // weiße Eckquader (abwechselnd lang und kurz) an einer senkrechten Kante
      // (dx, dz zeigen von der Ecke ins Haus; jeder Quader umgreift die Ecke und steht 5 cm vor beiden Wänden, Längen wechseln je Schicht)
      const quader = [], ecke = (x, z, y0, y1, dx, dz) => { for (let y = y0 + .08, k = 0; y + .5 < y1; y += .62, k++) { const a = k % 2 ? .5 : .85, b = k % 2 ? .85 : .5;
        quader.push([Math.min(x - dx * .05, x + dx * a), Math.max(x - dx * .05, x + dx * a), y, y + .5, Math.min(z - dz * .05, z + dz * b), Math.max(z - dz * .05, z + dz * b)]); } };
      const qbox = () => quader.forEach(q => box(weiss, ...q, 1));
      // Sockel am Hang und Erdgeschoss-Riegel
      box(sockel, -15, 15, -4.5, .4, -10.5, 6); box(weiss, -15.1, 15.1, .4, .62, -10.62, 6.05, 1);
      box(ziegel, -9, 9, .62, 5.7, -10, 6); box(weiss, -9.15, 9.15, 5.7, 6.05, -10.15, 6.1); box(dach, -8.8, 8.8, 6.05, 6.3, -9.8, 5.8);
      for (let k = -3; k <= 3; k++) { const x = k * 2.35; if (Math.abs(x) < 1) { box(weiss, x - .75, x + .75, .62, 3.9, -10.08, -10.02); box(glas, x - .55, x + .55, .62, 3.7, -10.12, -10.06); continue; }
        box(weiss, x - .62, x + .62, 1.5, 4.6, -10.07, -10.02, 1); box(glas, x - .48, x + .48, 1.65, 4.45, -10.11, -10.06, 1); }
      // Mittelbau (Octagon Room)
      const X = 6, Z0 = -10.05, Z1 = -.8, Y0 = 6.05, Y1 = 13.3;
      box(ziegel, -X, X, Y0, Y1, Z0, Z1);
      for (const [x, z, dx, dz] of [[-X, Z0, 1, 1], [X, Z0, -1, 1], [-X, Z1, 1, -1], [X, Z1, -1, -1]]) ecke(x, z, Y0, Y1, dx, dz);
      ecke(-9, -10, .62, 5.7, 1, 1); ecke(9, -10, .62, 5.7, -1, 1);
      box(weiss, -X - .35, X + .35, Y1, Y1 + .55, Z0 - .35, Z1 + .35); box(dach, -X + .3, X - .3, Y1 + .55, Y1 + .7, Z0 + .3, Z1 - .3);
      const bal = [...balu(weiss, -X + .1, Z0 - .2, X - .1, Z0 - .2, Y1 + .55, 1, .95), ...balu(weiss, -X + .1, Z1 + .2, X - .1, Z1 + .2, Y1 + .55, 1, .95), ...balu(weiss, -X - .2, Z0 + .1, -X - .2, Z1 - .1, Y1 + .55, 1, .95), ...balu(weiss, X + .2, Z0 + .1, X + .2, Z1 - .1, Y1 + .55, 1, .95)];
      // drei hohe Fenster nach Norden, Balkon vor dem mittleren; je zwei an den Seiten
      const hoch = (x, z, ry) => { const w = new THREE.Group(); g.add(w); w.position.set(x, 0, z); w.rotation.y = ry; const B = (m, ...a) => { const o = box(m, ...a); g.remove(o); w.add(o); return o; };
        B(weiss, -1.05, 1.05, Y0 + .7, Y0 + 6.1, -.08, .02); B(glas, -.82, .82, Y0 + .9, Y0 + 5.85, -.14, -.06); B(weiss, -.06, .06, Y0 + .9, Y0 + 5.85, -.18, -.12);
        for (let y = Y0 + 1.9; y < Y0 + 5.8; y += 1) B(weiss, -.82, .82, y, y + .06, -.18, -.12); };
      for (const x of [-3.6, 0, 3.6]) hoch(x, Z0, 0); for (const z of [-7.2, -3.6]) { hoch(-X, z, Math.PI / 2); hoch(X, z, -Math.PI / 2); }
      box(weiss, -1.7, 1.7, Y0 + .45, Y0 + .7, Z0 - .95, Z0); bal.push(...balu(weiss, -1.6, Z0 - .85, 1.6, Z0 - .85, Y0 + .7, 1, .8));
      // Voluten zu beiden Seiten der Nordfront
      for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(2.8, 0); sh.lineTo(2.8, .62); sh.quadraticCurveTo(1, 1.1, .2, 5); sh.lineTo(0, 5); sh.lineTo(0, 0);
        M(new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }).scale(s, 1, 1).translate(s * X, Y0, Z0 + .04), ziegel);
        const kante = new THREE.Shape(); kante.moveTo(2.8, .62); kante.quadraticCurveTo(1, 1.1, .2, 5); kante.lineTo(.2, 5.3); kante.quadraticCurveTo(1.15, 1.35, 2.9, .9); kante.lineTo(2.8, .62);
        M(new THREE.ExtrudeGeometry(kante, { depth: 1.22, bevelEnabled: false }).scale(s, 1, 1).translate(s * X, Y0, Z0 - .02), weiss, 1);
        M(new THREE.CylinderGeometry(.42, .42, .2, 16).rotateX(Math.PI / 2).translate(s * (X + 2.35), Y0 + .82, Z0 - .08), weiss, 1); }
      // zwei Ecktürmchen mit Bleihaube; auf dem östlichen der Zeitball-Mast
      const TY = Y1 + .7, TH = 3.1;
      for (const s of [-1, 1]) { const tx = s * (X - 1.45), tz = Z0 + 2.1; box(ziegel, tx - 1.25, tx + 1.25, TY, TY + TH, tz - 1.25, tz + 1.25);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ecke(tx + a * 1.25, tz + b * 1.25, TY, TY + TH, -a, -b);
        box(weiss, tx - .45, tx + .45, TY + 1.1, TY + 2.4, tz - 1.29, tz - 1.25, 1); box(glas, tx - .32, tx + .32, TY + 1.22, TY + 2.28, tz - 1.33, tz - 1.29, 1);
        box(weiss, tx - 1.45, tx + 1.45, TY + TH, TY + TH + .35, tz - 1.45, tz + 1.45);
        lathe(blei, tx, TY + TH + .35, tz, [[1.4, 0], [1.38, .35], [1.15, .8], [.7, 1.15], [.3, 1.35], [.12, 1.55], [0, 1.6]], 16); }
      const mx = X - 1.45, mz = Z0 + 2.1, my = TY + TH + 1.9, dunkel = L("#2A2725");
      cyl(dunkel, mx, my - .2, my + 7.2, mz, .08, .08, 6);
      box(dunkel, mx - .03, mx + .03, my + 5.9, my + 5.98, mz - .9, mz + .9);
      box(dunkel, mx - .9, mx + .9, my + 5.86, my + 5.94, mz - .03, mz + .03);
      const fahne = new THREE.Shape(); fahne.moveTo(0, 0); fahne.lineTo(.9, .15); fahne.lineTo(.9, .45); fahne.lineTo(0, .3); M(new THREE.ShapeGeometry(fahne).translate(mx, my + 6.8, mz), lit(GOLD, .5), 1).material.side = THREE.DoubleSide;
      // Pavillons an beiden Enden: Backstein, Eckquader, gerippte Bleikuppel über quadratischem Grundriss, Kugel obenauf
      const kuppelQ = (cx, cy, cz, a, h) => { const geo = new THREE.LatheGeometry([[a, 0], [a * .98, h * .3], [a * .86, h * .6], [a * .6, h * .85], [a * .3, h * .97], [0, h]].map(([r, y]) => new THREE.Vector2(r, y)), 32), P = geo.attributes.position;
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); if (r < 1e-4) continue; const t = Math.atan2(z, x), k = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))); P.setX(i, x * (1 + (k - 1) * (r / a) ** 1.5)); P.setZ(i, z * (1 + (k - 1) * (r / a) ** 1.5)); }
        geo.computeVertexNormals(); M(geo.translate(cx, cy, cz), blei);
        lvTag(g, 1, () => { for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2, kk = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))); const pts = [[a, 0], [a * .98, h * .3], [a * .86, h * .6], [a * .6, h * .85], [a * .3, h * .97]];
          for (let i = 0; i + 1 < pts.length; i++) { const f = r => 1 + (kk - 1) * (r / a) ** 1.5, [r0, y0] = pts[i], [r1, y1] = pts[i + 1], R0 = r0 * f(r0) + .09, R1 = r1 * f(r1) + .09, l = Math.hypot(R1 - R0, y1 - y0), o = M(new THREE.BoxGeometry(.07, l, .07), dach, 2);
            o.position.set(cx + Math.cos(t) * (R0 + R1) / 2, cy + (y0 + y1) / 2, cz + Math.sin(t) * (R0 + R1) / 2); o.rotation.set(0, -t, Math.atan2(-(R1 - R0), y1 - y0)); } } }); };
      for (const s of [-1, 1]) { const px = s * 11.9, pz = -7.3, A = 2.7;
        box(ziegel, px - A, px + A, .62, 5.9, pz - A, pz + A);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ecke(px + a * A, pz + b * A, .62, 5.9, -a, -b);
        box(weiss, px - A - .25, px + A + .25, 5.9, 6.35, pz - A - .25, pz + A + .25);
        box(weiss, px - .65, px + .65, 1.4, 4.3, pz - A - .05, pz - A + .01, 1); box(glas, px - .5, px + .5, 1.55, 4.15, pz - A - .09, pz - A - .03, 1);
        kuppelQ(px, 6.35, pz, A, 3); cyl(blei, px, 9.3, 9.75, pz, .1, .14, 8); M(new THREE.SphereGeometry(.3, 10, 8).translate(px, 10, pz), blei); }
      qbox(); inst(new THREE.CylinderGeometry(.08, .1, .62, 5), weiss, bal, 2);
      const beweg = new THREE.Group(); g.add(beweg);
      const red = new THREE.MeshLambertMaterial({ color: "#C8261E", emissive: C("#FF4030"), emissiveIntensity: .25 }), ball = new THREE.Mesh(new THREE.SphereGeometry(.78, 16, 12), red); ball.position.set(mx, my + .6, mz); ball.castShadow = true; beweg.add(ball);
      // Great Equatorial Building (blasse Zwiebelkuppel des 28-Zoll-Refraktors), 56 m östlich, 30 m südlich
      const ex = 56, ez = 30, he = hAt(mk.x + ex, mk.z + ez) - hAt(mk.x, mk.z);
      cyl(ziegel, ex, he - 1.5, he + 9, ez, 5.6, 5.6, 8); box(weiss, ex - 5.9, ex + 5.9, he + 9, he + 9.5, ez - 5.9, ez + 5.9, 1);
      cyl(weiss, ex, he + 9.5, he + 10.3, ez, 4.6, 4.6, 24);
      const zw = lit("#CFCFC4", .3); lathe(zw, ex, he + 10.3, ez, [[4.3, 0], [4.8, 1.1], [5, 2.3], [4.7, 3.6], [3.7, 4.9], [2.3, 5.9], [1, 6.7], [.35, 7.5], [0, 7.9]], 32);
      lvTag(g, 1, () => { for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, pts = [[4.32, 0], [4.83, 1.1], [5.03, 2.3], [4.73, 3.6], [3.73, 4.9], [2.33, 5.9], [1.03, 6.7]];
        for (let i = 0; i + 1 < pts.length; i++) { const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], l = Math.hypot(r1 - r0, y1 - y0), o = M(new THREE.BoxGeometry(.1, l, .1), L("#9A9A90"), 1);
          o.position.set(ex + Math.cos(a) * (r0 + r1) / 2, he + 10.3 + (y0 + y1) / 2, ez + Math.sin(a) * (r0 + r1) / 2); o.rotation.set(0, -a, Math.atan2(-(r1 - r0), y1 - y0)); } } });
      // Nullmeridian: Messingband im Hof (x = 31,6 m), nachts grüner Laser nach Norden
      const MX = 31.6, mz0 = 14, mz1 = 40; for (let z = mz0; z < mz1; z += 2) { const y = hAt(mk.x + MX, mk.z + z + 1) - hAt(mk.x, mk.z); box(lit("#C8A64A", .4), MX - .08, MX + .08, y + .02, y + .07, z, z + 2, 1); }
      const laser = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 6000, 4, 1, true).rotateX(Math.PI / 2).translate(MX, 16, -3000 + 20), new THREE.MeshBasicMaterial({ color: "#39FF6A", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      laser.renderOrder = 3; beweg.add(laser);
      g.userData.spin = beweg; g.userData.speed = 0; g.userData.top = 26;
      // Zeitball wie in echt: 12:55 halb hoch, 12:58 ganz oben, Punkt 13:00 fällt er (Uhrzeit des Geräts, wie Tag und Nacht)
      const ballH = std => { const m = (std - 12) * 60; if (m < 55 || m >= 61) return 0;
        if (m < 55.3) return (m - 55) / .3 * .5; if (m < 58) return .5; if (m < 58.4) return .5 + (m - 58) / .4 * .5; if (m < 60) return 1;
        const f = (m - 60) * 60 / 1.2; return f < 1 ? 1 - f * f : 0; };   // Fall dauert gut eine Sekunde
      g.userData.tick = (t, night, std) => { ball.position.y = my + .6 + ballH(std ?? 0) * 3.6; laser.material.opacity = .55 * night; laser.visible = night > .3; };
      return g;
    },
  };
}
