// Wahrzeichen der London-Welt (Greenwich zuerst), gebaut aus einfachen Formen nach freien Fotos (Wikimedia Commons, Geograph; Liste in stadt.json „quellen“)
// und den Grundrissen aus OpenStreetMap. Freie 3D-Scans dieser Bauten gibt es nicht (Sketchfab-Funde sind Google-Earth-Kopien oder nur Kleinteile).
// Wird von welt/london.js an makeWorld übergeben: stadt.js ruft bauten(helfer) auf und hängt die Bauarten an BUILD an.
// Achsen wie überall: x nach Osten, z nach Süden, y nach oben; mk.rot dreht das Ganze (lokal +x zeigt nach (cos rot, −sin rot)).
import { hausboot } from "../kanal.js";
export function bauten({ THREE, L, C, lvTag, glowing, canvasTex, dispose, lite, hAt, netz }) {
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
    // ===== Camden Lock: Doppelschleuse mit Dingwall-Haus, Terrasse, Schleusenwärter-Haus, eiserner Fußgängerbrücke, Trauerweiden und Marktständen =====
    // x: den Kanal hinunter (Osten), z: Süden. Wasser, Kammern und Tore gehören zum Kanal (welt/kanal.js) und stehen immer da. T0 = Höhe des Schleusenrands
    camdenlock(mk) {
      const g = new THREE.Group(), { M, box, cyl, inst } = helper(g), rep = (t, w = 1) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; dispose.push(t); return t; };
      const ziegel = (a, f) => rep(canvasTex(128, 128, c => { c.fillStyle = f; c.fillRect(0, 0, 128, 128); for (let r = 0; r < 16; r++) for (let k = -1; k < 5; k++) { c.fillStyle = a[Math.floor(hash(r * 7.3 + k * 3.1) * a.length)]; c.fillRect(k * 28 + (r % 2) * 14 + 1, r * 8 + 1, 26, 6.6); } }));
      const gelbT = ziegel(["#C9A66B", "#BD9860", "#D3B27A", "#A98652", "#C4A070", "#B48F5C"], "#8E7752"), gelb = lit("#FFFFFF", .28, gelbT, 1.6); gelb.emissiveMap = gelbT;
      const rotT = ziegel(["#9A5540", "#8B4A38", "#A86048", "#7F4434"], "#6B4A3E"), rot = lit("#FFFFFF", .2, rotT, 1.6); rot.emissiveMap = rotT;
      const schwarz = lit("#1D1E20", .12, null, 0, "#3A3F48"), weiss = lit("#F2EEE2", .16), stein = L("#B8AF9E"), schiefer = L("#5B626B"), holz = L("#4A3527"), holzH = L("#8A6A4A"), glasN = lit("#3F464B", .9, null, 0, "#FFC670"), weinrot = lit("#7E1F2B", .55, null, 0, "#9E2838"), creme = lit("#EFE6D0", .16), gruen = L("#2E4F45"), pflaster = L("#8F8980");
      const stab = (a, b, r = .05, m = schwarz, lv = 0) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return M(new THREE.BoxGeometry(r * 2, l, r * 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), m, lv); };
      const flaeche = (pts, idx, m, lv = 0) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute([...idx, ...idx.slice().reverse()].flatMap(i => pts[i]), 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(idx.length * 4).fill(0), 2)); q.computeVertexNormals(); return M(q, m, lv); };
      const T0 = mk?.x != null ? 19.91 - hAt(mk.x, mk.z) : .15, licht = lit("#FFF1CF", 1.6, null, 0, "#FFCF80"), busch = L("#4F7F3A"), schrift = (w, h, txt, f, bg, px, m = .5) => { const t = canvasTex(Math.round(w * 64), Math.round(h * 64), c => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w * 64, h * 64); } c.fillStyle = f; c.textAlign = "center"; c.textBaseline = "middle"; [].concat(txt).forEach((z, i, a) => { c.font = `700 ${px}px Georgia, serif`; c.fillText(z, w * 32, h * 64 * (i + .5) / a.length, w * 60); }); }); t.anisotropy = 8; dispose.push(t); const k = lit("#FFFFFF", m, t); k.emissiveMap = t; if (!bg) { k.transparent = true; k.alphaTest = .4; } return k; };
      // Eisengeländer: Stäbe mit Handlauf
      const staebe = [], zaun = (x0, z0, x1, z1, y0, y1 = y0, m = schwarz) => { const l = Math.hypot(x1 - x0, z1 - z0); for (const h of [.18, 1.08]) stab([x0, y0 + h, z0], [x1, y1 + h, z1], .028, m); for (let d = 0; d <= l; d += .3) { const f = d / l; staebe.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + .55, z0 + (z1 - z0) * f]); } };

      // ---------- Dingwall-Haus: gelber Backstein, Giebel zur Schleuse, drei große Bogenfenster unten, Terrasse davor ----------
      const T = 3.35, GX0 = -.6, GX1 = 8.4, GZ0 = -34.6, GZ1 = -14, EV = T + 6, FI = T + 9.6, GM = (GX0 + GX1) / 2;
      box(gelb, GX0, GX1, -2, EV, GZ0, GZ1); for (const z of [GZ0 + .15, GZ1 - .15]) { const p = [[GX0, EV, z + .15], [GX1, EV, z + .15], [GM, FI, z + .15], [GX0, EV, z - .15], [GX1, EV, z - .15], [GM, FI, z - .15]]; flaeche(p, [0, 1, 2, 4, 3, 5, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2], gelb); }
      for (const sd of [-1, 1]) { const xa = GM, xb = GM + sd * (GM - GX0 + .45), yb = FI - (FI - EV) * (GM - GX0 + .45) / (GM - GX0), p = [[xa, FI + .2, GZ0 - .2], [xa, FI + .2, GZ1 + .2], [xb, yb + .2, GZ1 + .2], [xb, yb + .2, GZ0 - .2], [xa, FI + .02, GZ0 - .2], [xa, FI + .02, GZ1 + .2], [xb, yb + .02, GZ1 + .2], [xb, yb + .02, GZ0 - .2]]; flaeche(p, sd > 0 ? [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4] : [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 1, 6, 5, 1, 2, 6, 3, 6, 2, 3, 7, 6, 0, 7, 3, 0, 4, 7], schiefer);
        for (let z = GZ0 + 4; z < GZ1 - 2; z += 4.2) { const f0 = .25, f1 = .62, P = f => [xa + (xb - xa) * f, FI + .27 - (FI - yb) * f]; const [ax, ay] = P(f0), [bx, by] = P(f1); flaeche([[ax, ay, z], [ax, ay, z + 2.6], [bx, by, z + 2.6], [bx, by, z]], sd > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], glasN, 1); } }
      cyl(schwarz, GM, FI + .1, FI + 3, GZ1 - .3, .04, .03, 6, 1);
      const bogenF = (x, y, z, b, h, seg = 12, lv = 0) => { const s = new THREE.Shape(); s.moveTo(-b / 2, 0); s.lineTo(b / 2, 0); s.lineTo(b / 2, h - b / 2); s.absarc(0, h - b / 2, b / 2, 0, Math.PI); s.lineTo(-b / 2, 0); M(new THREE.ShapeGeometry(s, seg).translate(x, y, z), glasN, lv); };
      const sprossen = (x, y, z, b, h, n, m2 = gruen) => { for (let k = 1; k < n; k++) { const dx = -b / 2 + b * k / n, H = h - b / 2 + Math.sqrt(Math.max(0, b * b / 4 - dx * dx)); box(m2, x + dx - .035, x + dx + .035, y, y + H - .03, z, z + .05, 1); } for (let q = .8; q < h - .3; q += .8) { const w = q < h - b / 2 ? b / 2 : Math.sqrt(Math.max(0, b * b / 4 - (q - h + b / 2) ** 2)); box(m2, x - w, x + w, y + q - .03, y + q + .03, z + .003, z + .053, 1); } };
      const bogenR = (x, y, z, r, m = rot, d = .3) => M(new THREE.TorusGeometry(r + d / 2, d / 2, 4, 18, Math.PI).scale(1, 1, .45).translate(x, y, z), m, 1);
      for (const [x, y] of [[2.4, T + .5], [5.4, T + .5]]) { bogenF(x, y, GZ1 + .03, 1.3, 2.7); sprossen(x, y, GZ1 + .04, 1.3, 2.7, 3); bogenR(x, y + 2.05, GZ1 + .02, .65, rot, .22); box(stein, x - .8, x + .8, y - .16, y, GZ1, GZ1 + .14, 1); }
      { const t = schrift(8.2, .8, "THE T.E. DINGWALL BUILDING", "#F1E6CC", null, 38); M(new THREE.PlaneGeometry(8.2, .8).translate(GM, EV + .25, GZ1 + .06), t); }
      for (const [x, w] of [[GX0, -1], [GX1, 1]]) for (let z = GZ0 + 2.4; z < GZ1 - 1; z += 3.1) for (const y of [T + .7, T + 3.5]) { box(glasN, x - .04, x + .04, y, y + 1.7, z - .55, z + .55); box(gruen, x + w * .05 - .02, x + w * .05 + .02, y, y + 1.7, z - .03, z + .03, 1); box(stein, x - .09, x + .09, y - .14, y, z - .7, z + .7, 1); box(rot, x - .06, x + .06, y + 1.7, y + 1.95, z - .7, z + .7, 1); }
      // Gewölbe am Treidelpfad mit der Terrasse darauf
      const VZ = -10.6, VX0 = -3.4; box(gelb, VX0, 9.2, -2, T, GZ1, VZ); box(pflaster, VX0 - .1, 9.3, T, T + .12, GZ1, VZ + .12);
      for (const x of [-1, 2.9, 6.8]) { bogenF(x, T0, VZ + .03, 2.9, 2.45, 16); sprossen(x, T0, VZ + .04, 2.9, 2.45, 7); bogenR(x, T0 + 1, VZ + .03, 1.45, rot, .34); }
      for (const [x, s] of [[-1, "CAMDEN"], [2.9, "LOCK"], [6.8, "DINGWALLS"]]) M(new THREE.PlaneGeometry(2.8, .42).translate(x, T - .3, VZ + .06), schrift(2.8, .42, s, "#F6EBCF", null, 24, .8), 1);
      for (const x of [.95, 4.85]) { cyl(schwarz, x, T0 + 2.25, T0 + 2.4, VZ + .3, .16, .1, 8, 1); M(new THREE.SphereGeometry(.09, 8, 6).translate(x, T0 + 2.22, VZ + .3), licht, 1); }
      zaun(VX0, VZ, 9.2, VZ, T + .12); zaun(9.2, VZ, 9.2, GZ1, T + .12);
      // Dunkle Holzbar links daneben: unten Fensterband, oben Terrasse mit weinroten Schirmen und Pergola
      const BX0 = -15, BX1 = VX0, BZ0 = -18.4, BZ1 = -10.8; box(holz, BX0, BX1, -2, T - .3, BZ0, BZ1); box(holzH, BX0 - .5, BX1, T - .3, T, BZ0, BZ1 + .7);
      for (let x = BX0 + .5; x < BX1 - 1; x += 1.62) { box(glasN, x, x + 1.35, T0 + .75, T0 + 2.4, BZ1, BZ1 + .05); box(holz, x + .64, x + .71, T0 + .75, T0 + 2.4, BZ1 + .04, BZ1 + .09, 1); } for (let x = BX0 - .3; x < BX1; x += 2.8) box(holz, x, x + .2, T0 - .4, T - .3, BZ1 + .42, BZ1 + .62);
      for (let x = BX0 - .45; x < BX1; x += .3) staebe.push([x, T + .55, BZ1 + .6]); box(holz, BX0 - .5, BX1, T + .98, T + 1.1, BZ1 + .5, BZ1 + .72); for (let x = BX0; x < BX1 - 1; x += 2.4) { box(holz, x, x + 1.3, T + .62, T + .9, BZ1 + .72, BZ1 + .98, 1); M(new THREE.IcosahedronGeometry(.42, 1).scale(1.5, .7, .7).translate(x + .65, T + .98, BZ1 + .84), busch, 1); }
      const schirm = (x, y, z, r, m) => { cyl(schwarz, x, y, y + 2.5, z, .035, .035, 6, 1); M(new THREE.ConeGeometry(r, .62, 8, 1).translate(x, y + 2.55, z), m); cyl(m, x, y + 2.12, y + 2.25, z, r * .985, r * .985, 8, 1); };
      const tisch = (x, y, z) => { cyl(holzH, x, y + .7, y + .76, z, .42, .42, 10, 1); cyl(schwarz, x, y, y + .7, z, .05, .05, 5, 2); for (let k = 0; k < 4; k++) { const a = k * 1.571 + .4; box(holz, x + Math.cos(a) * .8 - .18, x + Math.cos(a) * .8 + .18, y, y + .45, z + Math.sin(a) * .8 - .18, z + Math.sin(a) * .8 + .18, 2); } };
      for (const [x, z] of [[-13.2, -12.6], [-9.6, -12.6], [-6, -12.6], [-13.2, -16], [-9.6, -16]]) { schirm(x, T, z, 1.65, weinrot); tisch(x, T, z); }
      for (const [x, z] of [[-1.8, -12.4], [1.4, -12.4], [4.6, -12.4], [7.6, -12.4]]) tisch(x, T + .12, z);
      // Ziegelrampe zur Straße mit zwei Toren, dahinter die Markthalle aus Glas und Eisen
      { const p = [[9.2, T, VZ], [30, T + .6, -12.2], [30, -2, -12.2], [9.2, -2, VZ], [9.2, T, VZ - .5], [30, T + .6, -12.7]]; flaeche(p, [3, 2, 1, 3, 1, 0, 0, 1, 5, 0, 5, 4], gelb); stab([9.2, T + .08, VZ - .25], [30, T + .68, -12.45], .16, stein); for (const x of [12.4, 16.6]) { const z = VZ - (x - 9.2) / 20.8 * 1.6 + .05; bogenF(x, T0, z + .06, 2.4, 1.9, 12); sprossen(x, T0, z + .07, 2.4, 1.9, 6, gruen); bogenR(x, T0 + .7, z + .05, 1.2, rot, .3); } }
      const hx0 = 12.4, hx1 = 24.8, hz0 = -31, hz1 = -18.2, HY = T - .2; box(gelb, hx0, hx1, -2, HY + 1, hz0, hz1); for (const x of [hx0, hx0 + 4.13, hx0 + 8.27, hx1]) for (const z of [hz0, hz1]) box(gruen, x - .08, x + .08, HY + 1, HY + 3.4, z - .08, z + .08);
      { const gl = new THREE.MeshLambertMaterial({ color: "#C9DDE2", transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false, emissive: C("#FFC670"), emissiveIntensity: 0 }); glowing.push([gl, .7]); dispose.push(gl);
        for (let k = 0; k < 3; k++) { const a = hx0 + k * 4.133, b = a + 4.133, m = (a + b) / 2, y = HY + 3.4, f = y + 1.7; for (const [x0, y0, x1, y1] of [[a, y, m, f], [m, f, b, y]]) { flaeche([[x0, y0, hz0], [x1, y1, hz0], [x1, y1, hz1], [x0, y0, hz1]], [0, 2, 1, 0, 3, 2], gl).renderOrder = 2; for (const z of [hz0, (hz0 * 2 + hz1) / 3, (hz0 + hz1 * 2) / 3, hz1]) stab([x0, y0, z], [x1, y1, z], .06, gruen); } flaeche([[a, y, hz1], [b, y, hz1], [m, f, hz1]], [0, 1, 2], gl, 1).renderOrder = 2; stab([m, f, hz0], [m, f, hz1], .07, gruen); stab([a, y, hz0], [a, y, hz1], .07, gruen); for (let q = 1; q < 4; q++) stab([a + q * 1.033, y, hz1], [a + q * 1.033, q === 2 ? f : y + .85, hz1], .035, gruen, 1); stab([a, y, hz1], [b, y, hz1], .06, gruen); }
        stab([hx1, HY + 3.4, hz0], [hx1, HY + 3.4, hz1], .07, gruen); for (const x of [hx0, hx1]) box(gl, x - .02, x + .02, HY + 1, HY + 3.4, hz0, hz1).renderOrder = 2; box(gl, hx0, hx1, HY + 1, HY + 3.4, hz1 - .02, hz1 + .02).renderOrder = 2;
        for (const x of [14.5, 18.6, 22.7]) for (const z of [-28, -24.6, -21.2]) M(new THREE.SphereGeometry(.22, 8, 6).translate(x, HY + 3, z), licht, 1); }

      // ---------- Haus des Schleusenwärters: weiß verputzt, mit Zinnen wie eine kleine Burg ----------
      const zinne = (x0, x1, z0, z1, y) => { box(weiss, x0 - .15, x1 + .15, y, y + .3, z0 - .15, z1 + .15); const w = (a, b, q, quer, aus) => { const n = Math.max(2, Math.round((b - a) / 1.15)); for (let k = 0; k < n; k++) { const p = a + (b - a) * (k + .5) / n; quer ? box(weiss, q - .13, q + .13, y + .3, y + .95, p - .3, p + .3) : box(weiss, p - .3, p + .3, y + .3, y + .95, q - .13, q + .13); } }; w(x0, x1, z0, false); w(x0, x1, z1, false); w(z0 + .4, z1 - .4, x0, true); w(z0 + .4, z1 - .4, x1, true); };
      const F = (x, y, z, quer, w, b = .95, h = 1.7) => { const q = (m, da, db, y0, y1, t, lv) => quer ? box(m, w > 0 ? x : x - t, w > 0 ? x + t : x, y0, y1, z + da, z + db, lv) : box(m, x + da, x + db, y0, y1, w > 0 ? z : z - t, w > 0 ? z + t : z, lv); q(schwarz, -b / 2 - .1, b / 2 + .1, y - .1, y + h + .1, .05); q(weiss, -b / 2, b / 2, y, y + h, .1); for (const [a, c] of [[-b / 2 + .06, -.03], [.03, b / 2 - .06]]) for (const [d, e] of [[.06, h / 2 - .03], [h / 2 + .03, h - .06]]) q(glasN, a, c, y + d, y + e, .16); };
      for (const [x0, x1, z0, z1, H] of [[15.6, 24, 11.6, 19.2, 6.6], [24, 29.5, 11.4, 16.6, 5.6]]) { box(weiss, x0, x1, -1.2, H, z0, z1); box(schwarz, x0 - .08, x1 + .08, -1.2, .75, z0 - .08, z1 + .08); zinne(x0, x1, z0, z1, H); for (const y of [1.2, 3.9]) { for (let x = x0 + 1.4; x < x1 - .7; x += 2.05) { F(x, y, z0, false, -1); F(x, y, z1, false, 1); } for (let z = z0 + 1.6; z < z1 - .8; z += 2.2) { if (x0 < 20) F(x0, y, z, true, -1); else F(x1, y, z, true, 1); } } }
      M(new THREE.PlaneGeometry(5.4, .55).rotateY(Math.PI).translate(19.8, 3.38, 11.52), schrift(5.4, .55, "LOCK KEEPER'S COTTAGE", "#F4EDDA", "#1D1E20", 26)); for (const x of [17.2, 22.6]) box(rot, x - .5, x + .5, 6.6, 9, 14.8, 15.8);

      // ---------- Eiserne Bogenbrücke für Fußgänger (Roving Bridge): schwarz mit weißen Handläufen ----------
      { const A = [-42, -8.4], B = [-25.2, 8.4], l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, W = 1.35, V = 6, R = [[.9917, .1285], [ux, uz], [.899, .438]],   // Rampen folgen dem echten Weg: an beiden Enden knickt er ab
          P = (d, q) => { const k = d < 0 ? 0 : d > l ? 2 : 1, u = R[k], O = k === 2 ? B : A, e = k === 2 ? d - l : d, v = d === 0 ? R[0] : d === l ? R[2] : null; let n = [-u[1], u[0]]; if (v) { const m = [-u[1] - v[1], u[0] + v[0]], h = 2 / (m[0] ** 2 + m[1] ** 2); n = [m[0] * h, m[1] * h]; } return [O[0] + u[0] * e + n[0] * q, O[1] + u[1] * e + n[1] * q]; }, Y = d => { const t = (d + V) / (l + 2 * V); return -.12 + 3.1 * (1 - (2 * t - 1) ** 2) ** .9; }, DS = []; for (let k = 0; k < 6; k++) DS.push(-V + k); for (let k = 0; k < 18; k++) DS.push(l * k / 18); for (let k = 0; k <= 6; k++) DS.push(k ? l + k : l);
        for (let k = 0; k + 1 < DS.length; k++) { const d0 = DS[k], d1 = DS[k + 1], y0 = Y(d0), y1 = Y(d1), [ax, az] = P(d0, W), [bx, bz] = P(d1, W), [cx, cz] = P(d1, -W), [dx, dz] = P(d0, -W); flaeche([[ax, y0, az], [bx, y1, bz], [cx, y1, cz], [dx, y0, dz], [ax, y0 - .16, az], [bx, y1 - .16, bz], [cx, y1 - .16, cz], [dx, y0 - .16, dz]], [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], pflaster);
          for (const sd of [-1, 1]) { const [ex, ez] = P(d0, W * sd), [fx, fz] = P(d1, W * sd), ueber = d0 >= 0 && d1 <= l; stab([ex, y0 + 1.12, ez], [fx, y1 + 1.12, fz], .06, weiss); stab([ex, y0 + .1, ez], [fx, y1 + .1, fz], .07, weiss, 1); stab([ex, y0, ez], [ex, y0 + 1.12, ez], .05, schwarz, 1);
            if (ueber) { stab([ex, y0 + .1, ez], [fx, y1 + 1.08, fz], .025, schwarz, 1); stab([ex, y0 + 1.08, ez], [fx, y1 + .1, fz], .025, schwarz, 1); const u = d => Y(d) - .22 - .95 * Math.abs(2 * d / l - 1) ** 2.2; flaeche([[ex, y0 - .05, ez], [fx, y1 - .05, fz], [fx, u(d1), fz], [ex, u(d0), ez]], [0, 1, 2, 0, 2, 3], schwarz); } else flaeche([[ex, y0 - .02, ez], [fx, y1 - .02, fz], [fx, -1.5, fz], [ex, -1.5, ez]], [0, 1, 2, 0, 2, 3], gelb); } }
        for (const d of [-.5, l + .5]) for (const sd of [-1, 1]) { const [x, z] = P(d, W * sd); box(stein, x - .34, x + .34, -1.5, Y(d) + 1.35, z - .34, z + .34); } }

      // Brüstung der Straßenbrücke zum Kanal hin: schwarze Eisentafeln mit weißen Rahmen, steinerne Pfeiler
      for (const [A, B, w] of [[[41.4, 11.5], [37.7, -7.2], -1]]) { const y = .5, l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, ry = Math.atan2(-uz, ux); const tafel = (d, b, y0, y1, t, m, lv) => M(new THREE.BoxGeometry(b, y1 - y0, t).rotateY(ry).translate(A[0] + ux * d, (y0 + y1) / 2, A[1] + uz * d), m, lv); tafel(l / 2, l, y - .9, y + 1.25, .3, schwarz); tafel(l / 2, l + .3, y + 1.25, y + 1.42, .5, schwarz); for (let d = 1.3; d < l - .8; d += 2.1) { tafel(d, 1.8, y - .35, y + .95, .42, weiss, 1); tafel(d, 1.66, y - .28, y + .88, .54, schwarz, 1); tafel(d, .4, y + .1, y + .5, .66, weinrot, 1); } for (const d of [-.4, l + .4]) { tafel(d, 1.1, -3, y + 1.6, 1.1, stein); tafel(d, 1.35, y + 1.6, y + 1.8, 1.35, stein); } }

      // ---------- Auf der Schleuse: Schild, Poller, Leitern, Laternen, Boot in der vollen Kammer ----------
      for (const z of [.24, .36]) M(new THREE.PlaneGeometry(2.5, .95).rotateY(z < .3 ? Math.PI : 0).translate(3.4, T0 + 1.65, z), schrift(2.5, .95, ["REGENT'S CANAL", "HAMPSTEAD ROAD", "LOCK 1"], "#F4EDDA", "#17181A", 19), 0); box(schwarz, 2.1, 4.7, T0 + 1.13, T0 + 2.17, .27, .33); for (const x of [2.05, 4.75]) { cyl(schwarz, x, T0, T0 + 2.3, .3, .06, .06, 8); M(new THREE.SphereGeometry(.09, 8, 6).translate(x, T0 + 2.36, .3), schwarz, 1); }
      const poller = [[-15.6, .1], [-9.4, .3], [-1.6, .3], [8.6, .3], [15.9, .3], [-20, 8.6], [16.5, 8.3], [18.2, -7.6]]; for (const [x, z] of poller) { cyl(schwarz, x, T0, T0 + .45, z, .13, .11, 10, 1); cyl(weiss, x, T0 + .45, T0 + .72, z, .12, .15, 10, 1); }
      for (const [x, z, w] of [[-4, -1.35, -1], [6.2, -1.35, -1], [-6.6, 1.75, 1], [1.2, 1.75, 1]]) for (const s of [-.24, .24]) { M(new THREE.TorusGeometry(.42, .035, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(x + s, T0 + .55, z), weiss, 1); stab([x + s, T0 - 1.6, z + w * .42], [x + s, T0 + .55, z + w * .42], .03, weiss, 1); stab([x + s, T0, z - w * .42], [x + s, T0 + .55, z - w * .42], .03, weiss, 1); }
      const laterne = (x, z, y = T0) => { cyl(schwarz, x, y, y + 3.6, z, .07, .045, 8); cyl(schwarz, x, y, y + .5, z, .12, .1, 8, 1); M(new THREE.CylinderGeometry(.2, .13, .42, 6).translate(x, y + 3.85, z), licht); M(new THREE.ConeGeometry(.26, .22, 6).translate(x, y + 4.17, z), schwarz, 1); }; for (const [x, z] of [[-12, -8.9], [9.6, -9], [-14, 9.4], [.5, 9.6], [12.8, 9.6], [-1.4, .3], [-22.5, 11.6]]) laterne(x, z);
      zaun(-24, -8.6, 13, -8.6, T0); zaun(-18, 9.1, 15, 9.1, T0); zaun(15, 9.1, 36, 9.6, T0, T0 + .2);
      { const s = hausboot(2, 14), m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); dispose.push(m); const o = s.netz(m); o.geometry.translate(.2, -.27, 4.5); o.userData.netz = true; g.add(o); }
      // Undichte Tore: Wasser spritzt ins Unterbecken
      { const w = lit("#C9D8D8", .04); for (const [x, z] of [[-13.2, -4.6], [14, 3.4], [14, 5.6], [14.1, -3.2]]) { const o = M(new THREE.CylinderGeometry(.07, .3, 1.9, 7, 1, true).scale(.45, 1, 1).translate(x + .12, -1.25, z), w, 1); o.castShadow = false; } }

      // ---------- Trauerweiden: hängende Zweige als schmale Bänder ----------
      // Laub: ein Bild mit dünnen hängenden Zweigen, ausgestanzt; die Krone besteht aus mehreren Kuppeln, damit sie nicht wie eine Glocke aussieht
      const zweigT = rep(canvasTex(128, 256, c => { c.clearRect(0, 0, 128, 256); for (let k = 0; k < 15; k++) { const x0 = 6 + k * 8.2 + hash(k) * 4, u = 150 + hash(k * 3.7) * 104; let x = x0; for (let y = 0; y < u; y += 5) { x = x0 + Math.sin(y * .03 + k * 1.9) * 5; const v = .55 + .45 * hash(k * 9 + y); c.fillStyle = `rgb(${Math.round(200 * v + 40)},${Math.round(215 * v + 40)},${Math.round(150 * v + 30)})`; c.beginPath(); c.ellipse(x + (y / 5 % 2 ? 2.6 : -2.6), y + 3, 2.1, 5.6, y / 5 % 2 ? -.5 : .5, 0, 6.3); c.fill(); c.fillRect(x - .8, y, 1.8, 6); } } }));
      const laubM = new THREE.MeshLambertMaterial({ map: zweigT, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42 }); dispose.push(laubM);
      const weide = (x0, z0, y0, R, H) => { const rinde = L("#5E5140"); cyl(rinde, x0, y0 - .5, y0 + H * .5, z0, .45, .3, 9); const K = [[0, 0, .66, 1]]; for (let k = 0; k < 5; k++) { const a = k * 1.257 + x0; K.push([Math.cos(a) * R * .52, Math.sin(a) * R * .52, .5 + .1 * hash(k + x0), .78 + .16 * hash(k * 3 + z0)]); stab([x0, y0 + H * .42, z0], [x0 + Math.cos(a) * R * .5, y0 + H * .74, z0 + Math.sin(a) * R * .5], .11, rinde, 1); }
        const P = [], F = [], U = [], NO = [], c = new THREE.Color(), n = lite ? 190 : 420; for (let k = 0; k < n; k++) { const [kx, kz, kr, kh] = K[k % 6], a = hash(k * 1.7 + x0) * 6.283, f = Math.sqrt(hash(k * 2.9 + z0)), r = f * R * kr, X = x0 + kx + Math.cos(a) * r, Z = z0 + kz + Math.sin(a) * r, ra = Math.hypot(X - x0, Z - z0) / R, top = y0 + H * kh * (.7 + .3 * Math.sqrt(Math.max(0, 1 - f * f))), un = Math.max(y0 + .7 + hash(k * 5.1) * 1.4, top - H * (.34 + .45 * ra)), ux = Math.cos(a) * .7, uz = Math.sin(a) * .7, ta = a + 1.571 + (hash(k * 3.3) - .5) * 1.8, w = .55 + .4 * hash(k * 7.9), wx = Math.cos(ta) * w, wz = Math.sin(ta) * w;
          c.set(["#7C9A48", "#8BA850", "#6D8C3E", "#98B25C", "#82A046"][k % 5]).multiplyScalar(.72 + .4 * Math.min(1, ra)); const q = [[X - ux, top - .25, Z - uz, .9], [X, top, Z, 1], [X + ux * .8, top - (top - un) * .35, Z + uz * .8, 1], [X + ux, un, Z + uz, .85]], v = [1, .9, .62, 0];
          for (let j = 0; j < 3; j++) { const [ax, ay, az, ab] = q[j], [bx, by, bz, bb] = q[j + 1]; P.push(ax - wx * ab, ay, az - wz * ab, ax + wx * ab, ay, az + wz * ab, bx + wx * bb, by, bz + wz * bb, ax - wx * ab, ay, az - wz * ab, bx + wx * bb, by, bz + wz * bb, bx - wx * bb, by, bz - wz * bb); U.push(0, v[j], 1, v[j], 1, v[j + 1], 0, v[j], 1, v[j + 1], 0, v[j + 1]); for (let m = 0; m < 6; m++) { const h = 1.08 - j * .1; F.push(c.r * h, c.g * h, c.b * h); } } }
        for (let i = 0; i < P.length; i += 3) { const x = P[i] - x0, y = P[i + 1] - y0 - H * .35, z = P[i + 2] - z0, l = Math.hypot(x, y, z) || 1; NO.push(x / l, y / l, z / l); }
        const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(F, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); q.setAttribute("normal", new THREE.Float32BufferAttribute(NO, 3)); { const o = M(q, laubM); o.userData.netz = o.userData.laub = true; } };
      weide(-25, 18, T0, 5.2, 9.5); weide(24.5, -9.4, T0 + .3, 4.6, 8.6); weide(-29, -13.4, T0, 4.2, 8);

      // ---------- Leben: Sonnenschirme am Südufer, Essensstände im West Yard, Lichterketten ----------
      for (const x of [-9, -5, -1, 3]) { schirm(x, T0, 15, 1.5, creme); tisch(x, T0, 15); }
      const FB = ["#C8373B", "#2F7F8F", "#E0A22E", "#4C8C4A", "#8A3F7E", "#D9682C", "#2E5E9E", "#C23B6A"].map(f => lit(f, .5, null, 0, f)); const stand = (x, z, k, ry) => { const s = new THREE.Group(), h = helper(s), a = FB[k % 8], y = T0 + .1; for (const px of [-1.16, 1.16]) for (const pz of [-.82, .82]) h.box(schwarz, px - .03, px + .03, y - .4, y + 2.3 + (pz < 0 ? .3 : 0), pz - .03, pz + .03, 1); h.box(a, -1.3, 1.3, y - .4, y + .95, .55, .95); h.box(holzH, -1.38, 1.38, y + .95, y + 1.02, .45, 1.08); for (let i = 0; i < 6; i++) { const x0 = -1.5 + i * .5, o = h.M(new THREE.BoxGeometry(.5, .05, 2.5).rotateX(.14).translate(x0 + .25, y + 2.5, .1), i % 2 ? creme : a); h.box(i % 2 ? creme : a, x0, x0 + .5, y + 2.02, y + 2.34, 1.31, 1.35, 1); } h.box(a, -1.3, 1.3, y - .4, y + 2.4, -.95, -.9);
        for (let i = 0; i < 4; i++) h.M(new THREE.CylinderGeometry(.24, .2, .14, 10).translate(-.9 + i * .6, y + 1.09, .76), FB[(k + i + 3) % 8], 1); h.M(new THREE.SphereGeometry(.1, 8, 6).translate(0, y + 2.1, .5), licht, 1); s.rotation.y = ry; s.position.set(x, 0, z); s.updateMatrixWorld(true); [...s.children].forEach(o => { o.geometry.applyMatrix4(s.matrix); g.add(o); }); };
      [[-26.6, -20.8, 1.571], [-26.6, -24.4, 1.571], [-22.6, -17.6, Math.PI], [-19, -17.6, Math.PI], [-25, -11, 0], [-21.2, -11, 0], [-17.6, -11, 0], [-27.6, -28, 1.571]].forEach(([x, z, r], k) => stand(x, z, k, r + (k > 3 && k < 7 ? Math.PI : 0)));
      const birne = [], kette = (a, b, d = .6) => { const n = Math.max(6, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .8)); let v = null; for (let k = 0; k <= n; k++) { const f = k / n, p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - d * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f]; if (v) stab(v, p, .012, schwarz, 2); birne.push([p[0], p[1] - .07, p[2]]); v = p; } };
      kette([-15, T + 3.4, -11], [-3.4, T + 3.4, -11]); kette([-15, T + 3.4, -17.6], [-3.4, T + 3.4, -14.4]); kette([-15, T + 3.4, -11], [-15, T + 3.4, -17.6], .3); kette([-3.4, T + 3.4, -11], [9, T + 3.2, -11]); kette([-28, 3.6, -11], [-15.4, 4.2, -11]); kette([-28, 3.6, -20], [-15.4, 4.2, -14]); for (const [x, z] of [[-15, -11], [-3.4, -11], [-15, -17.6], [9, -11]]) stab([x, T, z], [x, T + 3.45, z], .05, schwarz); for (const [x, z] of [[-28, -11], [-28, -20]]) stab([x, 0, z], [x, 3.65, z], .05, schwarz);
      inst(new THREE.SphereGeometry(.065, 6, 4), licht, birne, 1); inst(new THREE.BoxGeometry(.03, .9, .03), schwarz, staebe, 1);
      g.userData.geruest = (x, z) => x > -3 && x < 11 && z < -11 && z > -38 || x > 13 && x < 32 && z > 9 && z < 22;   // Gerüst nur an den beiden Häusern, nicht über Wasser, Weiden und Terrassen
      g.userData.top = 13; g.userData.crowd = { rects: [[-25, -16, -16.5, -12.8, T0 - .1], [-12, 12.7, 14, 13.4, T0 - .1]], ok: () => true };
      return g; },
    // ---------- The Roundhouse (1847), Lokschuppen für die Bahn nach Birmingham, heute Konzerthaus ----------
    // Rund, 49 m Durchmesser, 24 Felder zwischen gemauerten Strebepfeilern, flaches Kegeldach mit Glasring und Laterne; im Nordwesten der dunkle Anbau von 2006 mit Glaseingang.
    // Lokal: x Osten, z Süden, Mitte des Kreises. Winkel 0 zeigt nach Osten, die Straße liegt im Nordosten (um −65 Grad). Boden an der Straße 4 m tiefer als an den Gleisen.
    roundhouse(mk) {
      const g = new THREE.Group(), { M, box, cyl, inst } = helper(g), rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; dispose.push(t); return t; }, PI = Math.PI, gr = d => d * PI / 180;
      const T = mk?.x != null ? 18.95 - hAt(mk.x, mk.z) : 0, NS = lite ? 72 : 120;
      const ziegelT = rep(canvasTex(256, 256, c => { c.fillStyle = "#8D7A5A"; c.fillRect(0, 0, 256, 256); const f = ["#CDB588", "#BFA67B", "#D6C196", "#AE976E", "#C8AE82", "#B69E76", "#96835F"]; for (let r = 0; r < 24; r++) for (let k = -1; k < 8; k++) { c.fillStyle = f[Math.floor(hash(r * 7.3 + k * 3.1 + 2) * f.length)]; c.fillRect(k * 36.6 + (r % 2) * 18.3 + 1, r * 10.67 + 1, 34.6, 9); } for (let k = 0; k < 14; k++) { c.fillStyle = "rgba(70,60,45,.09)"; c.beginPath(); c.arc(hash(k * 3.3) * 256, hash(k * 5.9) * 256, 16 + hash(k) * 26, 0, 6.3); c.fill(); } })), ziegel = lit("#FFFFFF", .34, ziegelT, 2.6); ziegel.emissiveMap = ziegelT;
      const rundT = ziegelT.clone(); dispose.push(rundT); const rund = lit("#FFFFFF", .34, rundT); rund.emissiveMap = rundT;   // dieselben Ziegel, hier folgen sie der Rundung
      const schieferT = rep(canvasTex(256, 256, c => { c.fillStyle = "#5B5552"; c.fillRect(0, 0, 256, 256); const f = ["#7B726D", "#736A66", "#827974", "#6B6460", "#776D6B"]; for (let r = 0; r < 16; r++) for (let k = -1; k < 13; k++) { c.fillStyle = f[Math.floor(hash(r * 5.1 + k * 9.7) * 5)]; c.fillRect(k * 21.3 + (r % 2) * 10.7 + .7, r * 16 + 1, 20, 15); } })), schiefer = new THREE.MeshLambertMaterial({ color: "#FFFFFF", map: schieferT });
      const schwarz = lit("#1F2124", .1, null, 0, "#2A2F38"), zink = L("#A9B0B4"), beton = L("#B9B5AB"), anbau = lit("#33373C", .12, null, 0, "#3A4150"), glasD = lit("#33454E", .8, null, 0, "#FFC98A"), himmel = lit("#7FA9BC", .95, null, 0, "#A98BFF"), kappe = L("#6F6A52"), rotM = lit("#B4232E", .45, null, 0, "#B4232E"), licht = lit("#FFF1CF", 1.5, null, 0, "#FFCF80");
      const P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
      const ro = (m, r, a, w, h, d, y, lv = 0) => { const [x, z] = P(r, a); return M(new THREE.BoxGeometry(w, h, d).rotateY(PI / 2 - a).translate(x, T + y + h / 2, z), m, lv); };   // Kiste am Kreis: w entlang der Wand, d nach außen
      const ring = (m, r0, y0, r1, y1, u = 0, a0 = 0, a1 = 2 * PI, n = NS, lv = 0) => { const p = [], uv = [], nn = Math.max(2, Math.round(n * (a1 - a0) / (2 * PI))), hs = Math.hypot(r1 - r0, y1 - y0); for (let k = 0; k < nn; k++) { const a = a0 + (a1 - a0) * k / nn, b = a0 + (a1 - a0) * (k + 1) / nn, A = P(r0, a), B = P(r0, b), C = P(r1, b), D = P(r1, a), rr = Math.max(r0, r1), s = u ? Math.round((a1 - a0) * rr / u) / nn : 0, u0 = k * s, u1 = (k + 1) * s, v1 = u ? hs / u : 0; const q = [[A, y0, u0, 0], [D, y1, u0, v1], [C, y1, u1, v1], [A, y0, u0, 0], [C, y1, u1, v1], [B, y0, u1, 0]]; for (const [o, y, uu, vv] of q) { p.push(o[0], T + y, o[1]); uv.push(uu, vv); } } const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); G.computeVertexNormals();
        { const N = G.attributes.normal, X = G.attributes.position; for (let i = 0; i < N.count; i++) { const x = X.getX(i), z = X.getZ(i), l = Math.hypot(x, z) || 1, hN = Math.hypot(N.getX(i), N.getZ(i)); if (hN > .01) { const s = N.getX(i) * x + N.getZ(i) * z < 0 ? -1 : 1; N.setXYZ(i, s * x / l * hN, N.getY(i), s * z / l * hN); } } }   // weiche Normalen: Die Rundung zeigt keine Kanten
        return M(G, m, lv); };
      const R = 24.7, TR = 9.7, feld = k => gr(k * 15);   // Mauer, Traufe, Feldmitte

      // ---------- Mauer mit Strebepfeilern ----------
      ring(rund, R, -1.5, R, TR, 2.6); ring(kappe, R + .22, -1.5, R + .22, .55); ring(kappe, R + .22, .55, R, .72);
      const pf = (a, f) => { ro(ziegel, R + .75, a, 1.7, 7.5, 1.5, -1.5); ro(ziegel, R + .4, a, 1.5, 3, .8, 5.7); for (const [r0, r1, y, b, h] of [[R + 1.62, R + .75, 6, 1.86, .85], [R + .92, R - .05, 8.7, 1.66, .75]]) { const [cx, cz] = [Math.cos(a), Math.sin(a)], q = (r, s, yy) => [cx * r - cz * s * b / 2, T + yy, cz * r + cx * s * b / 2]; const A = q(r0, -1, y), B = q(r0, 1, y), C = q(r1, 1, y + h), D = q(r1, -1, y + h), E = q(r1, -1, y), F = q(r1, 1, y), G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute([A, D, C, A, C, B, A, E, D, B, C, F].flat(), 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(24).fill(0), 2)); G.computeVertexNormals(); M(G, kappe); } };
      const W0 = gr(-183), W1 = gr(-107), imAnbau = a => { const d = ((a - W0) % (2 * PI) + 2 * PI) % (2 * PI); return d < W1 - W0; };   // dort steht der Anbau davor
      for (let k = 0; k < 24; k++) { const a = feld(k + .5); if (!imAnbau(a)) pf(a); }
      // Traufe: schwarze Rinne auf Konsolen
      const kons = []; for (let k = 0; k < 96; k++) { const a = gr(k * 3.75 + 1.9); const [x, z] = P(R + .62, a); kons.push([x, T + TR - .28, z, PI / 2 - a]); }
      inst(new THREE.BoxGeometry(.24, .42, 1.1), schwarz, kons, 1); ring(schwarz, R + 1.3, TR - .02, R + 1.3, TR + .5); ring(schwarz, R, TR - .02, R + 1.3, TR - .02); ring(schwarz, R + 1.3, TR + .5, R + .7, TR + .56);

      // ---------- Dach: Schiefer, Glasring, Schiefer, Laterne mit Lamellen, Glaskegel ----------
      const DR = [[R + .75, TR + .5], [14.6, 15.0], [12.1, 16.15], [6.7, 18.9]]; ring(schiefer, ...DR[0], ...DR[1], 4); ring(himmel, DR[1][0], DR[1][1] + .1, DR[2][0], DR[2][1] + .1); ring(schiefer, ...DR[2], ...DR[3], 4);
      for (const [r, y] of [DR[1], DR[2]]) { ring(zink, r + .28, y - .1, r + .28, y + .2); ring(zink, r + .28, y + .2, r - .28, y + .42); ring(zink, r - .28, y + .42, r - .28, y); }
      const stab = (a, b, r, m, lv = 0) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return M(new THREE.BoxGeometry(r * 2, l, r * 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), m, lv); }, am = (r, a, y) => { const [x, z] = P(r, a); return [x, T + y, z]; };
      for (let k = 0; k < 48; k++) { const a = gr(k * 7.5); stab(am(DR[1][0], a, DR[1][1] + .14), am(DR[2][0], a, DR[2][1] + .14), k % 6 ? .05 : .16, zink, k % 6 ? 1 : 0); }
      for (const a of [gr(20), gr(110), gr(200), gr(290)]) { stab(am(R + .9, a, TR + .62), am(14.6, a, 15.12), .16, zink); stab(am(12.1, a, 16.3), am(6.7, a, 19.05), .14, zink); }   // Blechstreifen für die Dachleitern
      ring(schwarz, 6.6, 18.7, 6.6, 21.1); const lam = []; for (let k = 0; k < 48; k++) { const a = gr(k * 7.5 + 2), [x, z] = P(6.68, a); lam.push([x, T + 19.95, z, PI / 2 - a]); } inst(new THREE.BoxGeometry(.1, 2, .16), anbau, lam, 1);
      ring(zink, 6.95, 18.82, 6.6, 19.02); ring(zink, 7.05, 21.05, 7.05, 21.35); ring(zink, 6.6, 21.05, 7.05, 21.05); ring(zink, 7.05, 21.35, 4.9, 21.95); ring(zink, 4.75, 21.9, 4.75, 22.15); ring(himmel, 4.7, 22.15, .25, 24.35, 0, 0, 2 * PI, 48); for (let k = 0; k < 16; k++) { const a = gr(k * 22.5); stab(am(4.7, a, 22.2), am(.25, a, 24.42), .045, zink, 1); }
      cyl(zink, 0, T + 24.2, T + 24.7, 0, .3, .3, 8); cyl(schwarz, 0, T + 24.7, T + 26.1, 0, .07, .03, 6); M(new THREE.SphereGeometry(.17, 8, 6).translate(0, T + 25.2, 0), zink, 1);
      for (let k = 0; k < 24; k++) { const a = gr(k * 15); stab(am(7, a, 21.36), am(7, a, 22.2), .03, zink, 2); stab(am(7, a, 22.2), am(7, a + gr(15), 22.2), .03, zink, 2); }

      // ---------- Felder: an der Straße Türen und Plakate (eigene Entwürfe), sonst zugemauerte Bogenfenster ----------
      const plakat = [["LIVE\nMUSIC", "#17224D", "#F2C230", 0], ["CIRCUS", "#C8322B", "#FFF1D6", 1], ["DANCE", "#1C7C86", "#F7D7E3", 2], ["POETRY\nSLAM", "#F0B429", "#23304A", 3], ["ROCK\nNIGHT", "#241C2E", "#F0533F", 4], ["JAZZ", "#6A2C70", "#F6E27A", 5]].map(([w, bg, f, art]) => { const t = canvasTex(256, 384, c => { c.fillStyle = bg; c.fillRect(0, 0, 256, 384); c.fillStyle = f; c.strokeStyle = f; c.lineWidth = 9; c.globalAlpha = .92;
          if (art === 0) for (let k = 0; k < 11; k++) { const h = 26 + 110 * Math.abs(Math.sin(k * 1.3)); c.fillRect(22 + k * 20, 170 - h / 2, 12, h); } else if (art === 1) { for (let k = 0; k < 9; k++) { c.fillStyle = k % 2 ? "#F2C230" : f; c.beginPath(); c.moveTo(128, 40); c.lineTo(20 + k * 24, 210); c.lineTo(44 + k * 24, 210); c.fill(); } } else if (art === 2) { for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(128, 130, 20 + k * 20, k, k + 4.4); c.stroke(); } } else if (art === 3) { c.beginPath(); c.ellipse(128, 110, 88, 62, 0, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(90, 150); c.lineTo(74, 215); c.lineTo(140, 165); c.fill(); } else if (art === 4) { c.beginPath(); c.moveTo(150, 30); c.lineTo(70, 135); c.lineTo(120, 135); c.lineTo(96, 225); c.lineTo(190, 105); c.lineTo(136, 105); c.fill(); } else { c.beginPath(); c.arc(100, 175, 30, 0, 6.3); c.fill(); c.fillRect(122, 55, 9, 122); c.beginPath(); c.moveTo(131, 55); c.quadraticCurveTo(185, 75, 170, 130); c.quadraticCurveTo(160, 95, 131, 92); c.fill(); }
          c.globalAlpha = 1; c.fillStyle = f; c.textAlign = "center"; const z = w.split("\n"); z.forEach((s, i) => { c.font = "900 62px Arial, sans-serif"; c.fillText(s, 128, 292 + (i - (z.length - 1) / 2) * 60, 236); }); c.font = "700 20px Arial, sans-serif"; c.fillText("AT THE ROUNDHOUSE", 128, 368, 220); }); t.anisotropy = 8; dispose.push(t); const m = lit("#FFFFFF", .75, t); m.emissive.set("#FFFFFF"); m.emissiveMap = t; return m; });
      const flach = (m, r, a, w, h, y, lv = 0) => { const [x, z] = P(r, a); return M(new THREE.PlaneGeometry(w, h).rotateY(PI / 2 - a).translate(x, T + y + h / 2, z), m, lv); };
      const tuer = [], poller = [];
      for (let k = 0; k < 24; k++) { const a = feld(k), g0 = ((k * 15 + 180) % 360) - 180; if (imAnbau(a)) continue;   // k = 17 … 21: −105 … −45 Grad, zur Straße
        if (g0 >= -100 && g0 <= -30) { const i = (k + 1) % 6; ro(schwarz, R + .05, a, 3.5, 5, .3, 3.85); flach(plakat[i], R + .26, a, 3.2, 4.7, 4);
          ro(schwarz, R + .1, a, 3.7, 3, .36, 0); for (const s of [-1, 1]) { const b = a + s * 1.42 / R; ro(rotM, R + .3, b, .6, 2.7, .1, .05, 1); ro(glasD, R + .3, a + s * .55 / R, 1, 2.7, .08, .05); } ro(zink, R + .37, a, .05, 2.6, .05, .08, 1); ro(beton, R + 1.1, a, 4.2, .14, 1.7, -.1); tuer.push(a);
          for (const s of [-1, 1]) { const b = a + s * 2.1 / (R + 2); stab(am(R + .7, b, .9), am(R + 2.6, b, .8), .035, zink, 1); stab(am(R + 2.6, b, 0), am(R + 2.6, b, .82), .035, zink, 1); const [x, z] = P(R + 4.6, a + s * 2.6 / R); poller.push([x, T + .45, z]); } }
        else { const f = new THREE.Shape(); f.moveTo(-1.25, 0); f.lineTo(1.25, 0); f.lineTo(1.25, 2.6); f.absarc(0, 2.6, 1.25, 0, PI, false); f.closePath(); const bogen = (m, sk, r, lv) => { const [x, z] = P(r, a); return M(new THREE.ShapeGeometry(f, 10).scale(sk, sk, 1).rotateY(PI / 2 - a).translate(x, T + 4.55 - (sk - 1) * 1.7, z), m, lv); }; bogen(kappe, 1.16, R + .07, 1); bogen(k % 4 === 1 ? glasD : schwarz, 1, R + .14, 0); if (k % 4 === 1) for (const s of [-.5, 0, .5]) ro(schwarz, R + .17, a + s * 1.2 / R, .07, 3.4, .06, 4.6, 1); ro(beton, R + .12, a, 3, .22, .4, 4.3, 1); } }
      inst(new THREE.CylinderGeometry(.12, .14, .95, 8), schwarz, poller, 1);
      // rote Tafel des Transport Trust neben der Tür
      { const a = gr(-60 + 5.6), t = canvasTex(256, 256, c => { c.fillStyle = "#A8242F"; c.fillRect(0, 0, 256, 256); c.strokeStyle = c.fillStyle = "#FFFFFF"; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 116, 0, 6.3); c.stroke(); c.textAlign = "center"; c.font = "700 24px Georgia, serif"; c.fillText("CAMDEN", 128, 92); c.fillText("ROUNDHOUSE", 128, 122); c.font = "18px Georgia, serif"; c.fillText("railway engine", 128, 154); c.fillText("shed, 1847", 128, 178); }); dispose.push(t); const [x, z] = P(R + .3, a); M(new THREE.CircleGeometry(.42, 24).rotateY(PI / 2 - a).translate(x, T + 3.2, z), new THREE.MeshLambertMaterial({ map: t }), 1); }

      // ---------- Anbau: dunkle Bögen um das alte Haus, vorn der gläserne Eingang ----------
      const RI = R - .2, RA = 39.2, AH = 10.9; ring(anbau, RA, -1.5, RA, AH, 0, W0, W1, NS); ring(schwarz, RA + .08, AH, RA + .08, AH + .5, 0, W0, W1, NS); { const p = [], n = 24, u = []; for (let k = 0; k < n; k++) { const a = W0 + (W1 - W0) * k / n, b = W0 + (W1 - W0) * (k + 1) / n, A = P(RI, a), B = P(RA + .08, a), C = P(RA + .08, b), D = P(RI, b); for (const q of [A, D, C, A, C, B]) { p.push(q[0], T + AH + .2, q[1]); u.push(0, 0); } } const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); G.computeVertexNormals(); M(G, L("#8C8E8E")).material.side = THREE.DoubleSide; }
      for (const [y, h] of [[4.4, 1.5], [7.9, 1.9]]) { ring(glasD, RA + .09, y, RA + .09, y + h, 0, W0 + .05, W1 - .12, NS); ring(zink, RA + .16, y + h, RA + .16, y + h + .1, 0, W0 + .05, W1 - .12, NS, 1); for (let k = 0; k <= 26; k++) ro(schwarz, RA + .1, W0 + .05 + (W1 - W0 - .17) * k / 26, .1, h, .14, y, 1); }
      const wand = (m, r0, r1, a, y0, y1, d, lv = 0) => { const h = y1 - y0, w = r1 - r0, [x, z] = P((r0 + r1) / 2, a); return M(new THREE.BoxGeometry(w, h, d).rotateY(-a).translate(x, T + (y0 + y1) / 2, z), m, lv); };   // Wand auf einem Strahl vom Mittelpunkt
      wand(anbau, RI, RA, W0, -1.5, AH + .5, .3); wand(glasD, RI + .4, RA - 1.1, W1, .1, AH - .6, .16); wand(schwarz, RI, RA, W1, AH - .6, AH + .5, .4); wand(beton, RA - 1.2, RA + .3, W1, -1.5, AH + .9, .8); wand(schwarz, RI, RA, W1, -1.5, .1, .5);
      for (const y of [3.2, 6, 8.6]) wand(schwarz, RI + .3, RA - 1.1, W1, y, y + .12, .3, 1); for (let k = 0; k <= 8; k++) wand(schwarz, RI + .5 + k * 1.5, RI + .62 + k * 1.5, W1, .1, AH - .6, .3, k % 2);
      { const t = canvasTex(1024, 128, c => { c.fillStyle = "#1F2124"; c.fillRect(0, 0, 1024, 128); c.fillStyle = "#FFFFFF"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "900 104px Arial, sans-serif"; c.fillText("ROUNDHOUSE", 512, 70, 960); }); t.anisotropy = 8; dispose.push(t); const m = lit("#FFFFFF", .9, t); m.emissiveMap = t; const a = W1 + .36 / 33, [x, z] = P(32.2, a), nx = -Math.sin(W1), nz = Math.cos(W1); M(new THREE.PlaneGeometry(9.6, 1.2).rotateY(Math.atan2(nx, nz)).translate(x, T + 10.4, z), m); }
      // Laternen und Lichter an den Strebepfeilern
      const lampen = []; for (const a of tuer) { const [x, z] = P(R + .55, a); lampen.push([x, T + 9.15, z]); } inst(new THREE.BoxGeometry(.5, .16, .3), licht, lampen, 1);
      g.userData.top = 26; g.userData.crowd = { rects: [[-4, -30, 21, -20, T]], ok: (x, z) => { const r = Math.hypot(x, z); return r > R + 2.1 && r < R + 4.4; } };
      g.userData.geruest = (x, z) => Math.hypot(x, z) > 12;
      return g; },
    // ---------- Camden Town Station (1907, Entwurf Leslie Green): zwei Straßenseiten aus ochsenblutroten Kacheln mit halbrunden Fenstern, dazwischen an der Spitze die helle Bank ----------
    // Lokal wie die Welt (x Osten, z Süden), Mitte bei (−4, −22). Jede Straßenseite wird von A nach B gebaut, von außen gesehen von links nach rechts.
    camdentown(mk) {
      const g = new THREE.Group(), { M, inst } = helper(g), PI = Math.PI, hoehe = (x, z) => mk?.x != null ? hAt(mk.x + x, mk.z + z) - hAt(mk.x, mk.z) : 0, rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; dispose.push(t); return t; };
      const bild = (w, h, f, k = .5) => { const t = canvasTex(w, h, f); t.anisotropy = 8; dispose.push(t); const m = lit("#FFFFFF", k, t); m.emissive.set("#FFFFFF"); m.emissiveMap = t; return m; };
      const kachelT = rep(canvasTex(128, 128, c => { c.fillStyle = "#3F0D10"; c.fillRect(0, 0, 128, 128); const f = ["#7A1D22", "#701A1F", "#842328", "#6A171C", "#7E2025"]; for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) { c.fillStyle = f[Math.floor(hash(r * 3.7 + k * 8.1) * 5)]; const x = k * 32 + (r % 2) * 16 + 1, y = r * 16 + 1; c.fillRect(x, y, 30.5, 14.5); c.fillStyle = "rgba(255,210,200,.13)"; c.fillRect(x, y, 30.5, 3); } })), rot = lit("#FFFFFF", .42, kachelT, 1.7); rot.emissiveMap = kachelT;
      const rotG = lit("#86262B", .3, null, 0, "#7A2A2A"), weissK = lit("#EFEBDF", .3), creme = lit("#E9E2CF", .2), steinT = rep(canvasTex(128, 128, c => { c.fillStyle = "#E2DCCB"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#CFC8B5"; for (let r = 0; r < 4; r++) { c.fillRect(0, r * 32, 128, 1.6); for (let k = 0; k < 3; k++) c.fillRect((k * 48 + (r % 2) * 24) % 128, r * 32, 1.6, 32); } })), bankM = lit("#FFFFFF", .2, steinT, 2.6), dunkel = lit("#1D2024", .1, null, 0, "#2A2F38"), dach = L("#6E7274"), blau = lit("#1B2F86", .4, null, 0, "#1B2F86"), zink = L("#A9B0B4"), licht = lit("#FFF1CF", 1.5, null, 0, "#FFCF80");
      // Obergeschoss: Ziegel mit hellen Streifen und weißen Schiebefenstern, ein Bild je Achse (2,3 m breit, 3,5 m hoch)
      const obenF = nacht => c => { const W = 184, H = 280; if (nacht) { c.fillStyle = "#1A0F0A"; c.fillRect(0, 0, W, H); } else { c.fillStyle = "#8A5139"; c.fillRect(0, 0, W, H); for (let r = 0; r < 35; r++) for (let k = -1; k < 11; k++) { c.fillStyle = ["#A7603F", "#9A5638", "#B16A48", "#8F4F35"][Math.floor(hash(r * 3.1 + k * 7.7) * 4)]; c.fillRect(k * 18 + (r % 2) * 9 + .6, r * 8 + .6, 16.8, 6.8); }
          c.fillStyle = "#E9E1CE"; for (let y = 34; y < 220; y += 34) { c.fillRect(0, y, 34, 17); c.fillRect(W - 34, y, 34, 17); } c.fillStyle = "#F1EDE2"; c.fillRect(38, 46, 108, 178); c.fillStyle = "#CDC5B2"; c.fillRect(32, 224, 120, 10); c.fillRect(32, 34, 120, 12); }
        for (const [x, y] of [[46, 56], [96, 56], [46, 142], [96, 142]]) { c.fillStyle = nacht ? (x + y > 190 && x + y < 240 ? "#1A0F0A" : "#FFC46A") : "#52646E"; c.fillRect(x, y, 42, 74); if (!nacht) { c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.moveTo(x, y + 60); c.lineTo(x + 42, y + 14); c.lineTo(x + 42, y + 34); c.lineTo(x, y + 74); c.fill(); } } };
      const obenT = rep(canvasTex(184, 280, obenF(false))), obenN = rep(canvasTex(184, 280, obenF(true))), oben = lit("#FFFFFF", .85, obenT); oben.emissive.set("#FFFFFF"); oben.emissiveMap = obenN;
      // Halbrundes Fenster: weiße Sprossen, oben kippbare Flügel
      const fensterF = (rund, nacht) => c => { c.fillStyle = nacht ? "#FFC97A" : "#5F747E"; c.fillRect(0, 0, 256, 128); if (!nacht) { const v = c.createLinearGradient(0, 0, 256, 128); v.addColorStop(0, "rgba(220,235,240,.55)"); v.addColorStop(.5, "rgba(120,140,150,.1)"); v.addColorStop(1, "rgba(220,235,240,.4)"); c.fillStyle = v; c.fillRect(0, 0, 256, 128); } c.fillStyle = nacht ? "#4A2D14" : "#F4F1E8"; for (let x = 0; x <= 256; x += 32) c.fillRect(x - (x % 64 ? 2 : 4), 0, x % 64 ? 4 : 8, 128); for (let y = 0; y <= 128; y += 32) c.fillRect(0, y - 2.5, 256, y % 128 ? 5 : 8); };
      const fT = canvasTex(256, 128, fensterF(true, false)), fN = canvasTex(256, 128, fensterF(true, true)); fT.anisotropy = 8; dispose.push(fT, fN); const fensterM = lit("#FFFFFF", .85, fT); fensterM.emissive.set("#FFFFFF"); fensterM.emissiveMap = fN;
      const halle = bild(512, 320, c => { c.fillStyle = "#E9E6DA"; c.fillRect(0, 0, 512, 320); c.fillStyle = "#D8D3C4"; for (let y = 30; y < 210; y += 12) c.fillRect(0, y, 512, 1); for (let x = 0; x < 512; x += 24) c.fillRect(x, 30, 1, 180); c.fillStyle = "#23513F"; c.fillRect(0, 72, 512, 7); c.fillStyle = "#FBF7E8"; for (const x of [70, 220, 370]) c.fillRect(x, 12, 90, 9); c.fillStyle = "#2A2C2E"; c.fillRect(0, 0, 512, 8);   // Schachbrettboden, Sperren mit grünen Pfeilen, Fahrplan
        for (let r = 0; r < 6; r++) { const y0 = 210 + r * r * 3.6, y1 = 210 + (r + 1) * (r + 1) * 3.6, s0 = 14 + r * 7, s1 = 14 + (r + 1) * 7; for (let k = -20; k < 20; k++) { c.fillStyle = (r + k) & 1 ? "#1F2021" : "#EDEAE0"; c.beginPath(); c.moveTo(256 + k * s0, y0); c.lineTo(256 + (k + 1) * s0, y0); c.lineTo(256 + (k + 1) * s1, y1); c.lineTo(256 + k * s1, y1); c.fill(); } }
        for (let k = 0; k < 6; k++) { const x = 86 + k * 62; c.fillStyle = "#4B5157"; c.fillRect(x, 168, 26, 92); c.fillStyle = "#8D959B"; c.fillRect(x, 164, 26, 9); c.fillStyle = k === 3 ? "#D1332E" : "#3BB45A"; c.beginPath(); c.arc(x + 13, 184, 7, 0, 6.3); c.fill(); if (k < 5) { c.fillStyle = "#C9372F"; c.fillRect(x + 27, 190, 34, 34); } } c.fillStyle = "#1B2F86"; c.fillRect(18, 100, 54, 74); c.fillRect(440, 100, 54, 74); c.fillStyle = "#FFFFFF"; for (const x of [22, 444]) for (let k = 0; k < 5; k++) c.fillRect(x, 112 + k * 11, 46, 3); }, .9);
      const schildT = (txt, w, h, bg, f, px) => bild(w, h, c => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = f; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${px}px "Gill Sans", "Trebuchet MS", Arial, sans-serif`; c.fillText(txt, w / 2, h * .54, w * .94); }, .9);
      const nameM = schildT("CAMDEN TOWN STATION", 768, 88, "#1B2F86", "#FFFFFF", 62), ringT = bild(256, 256, c => { c.clearRect(0, 0, 256, 256); c.strokeStyle = "#D7212B"; c.lineWidth = 42; c.beginPath(); c.arc(128, 128, 92, 0, 6.3); c.stroke(); c.fillStyle = "#1B2F86"; c.fillRect(0, 100, 256, 56); c.fillStyle = "#FFFFFF"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 38px Arial, sans-serif"; c.fillText("UNDERGROUND", 128, 130, 238); }, .9); ringT.alphaTest = .5; ringT.transparent = false; ringT.side = THREE.DoubleSide;

      const front = (A, B, felder, KY) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l, ry = Math.atan2(-dz, dx), ox = -dz, oz = dx, Y0 = KY;
        const at = (geo, u, y, o, m, lv = 0) => M(geo.rotateY(ry).translate(A[0] + dx * u + ox * o, Y0 + y, A[1] + dz * u + oz * o), m, lv), bx = (m, u0, u1, y0, y1, o0, o1, lv = 0) => at(new THREE.BoxGeometry(u1 - u0, y1 - y0, o1 - o0), (u0 + u1) / 2, (y0 + y1) / 2, (o0 + o1) / 2, m, lv), pl = (m, u0, u1, y0, y1, o, lv = 0) => at(new THREE.PlaneGeometry(u1 - u0, y1 - y0), (u0 + u1) / 2, (y0 + y1) / 2, o, m, lv);
        const summe = felder.reduce((a, f) => a + f[1], 0), pw = (l - summe) / (felder.length + 1), SP = 5.15; let u = 0;
        const pfeiler = u0 => { bx(rot, u0, u0 + pw, .55, 4.1, 0, .5); bx(rotG, u0 - .06, u0 + pw + .06, -1, .55, 0, .6); bx(rotG, u0 - .08, u0 + pw + .08, 4.1, 4.42, 0, .62); bx(rot, u0, u0 + pw, 4.42, 8.55, 0, .32); };
        for (const [art, b] of felder) { pfeiler(u); const a = u + pw, e = a + b, m = (a + e) / 2;
          bx(weissK, a, e, 4.42, 4.98, 0, .2); bx(rotG, a, e, 4.1, 4.42, 0, .42);
          if (art === "schmal") { bx(rot, a, e, 4.98, 8.55, 0, .16); bx(rotG, m - .62, m + .62, 5.7, 7.95, 0, .3); pl(fensterM, m - .45, m + .45, 5.88, 7.78, .37); bx(creme, a, e, -1, 4.1, 0, .16); bx(blau, m - .55, m + .55, 1.1, 2.9, .16, .24, 1); bx(weissK, m - .45, m + .45, 1.35, 2.7, .24, .3, 1); }
          else { const r = Math.min(b / 2 - .28, 2.75), s = new THREE.Shape(); s.moveTo(a - m, SP - 4.98); s.lineTo(-r, SP - 4.98); s.absarc(0, SP - 4.98 + .02, r, PI, 0, true); s.lineTo(e - m, SP - 4.98); s.lineTo(e - m, 3.57); s.lineTo(a - m, 3.57); s.closePath();
            { const q = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false, curveSegments: lite ? 10 : 18 }); at(q, m, 4.98, 0, rot); }
            { const w = new THREE.Shape(); w.moveTo(-r - .3, 0); w.absarc(0, 0, r + .3, PI, 0, true); w.lineTo(r, 0); w.absarc(0, 0, r, 0, PI, false); w.closePath(); at(new THREE.ExtrudeGeometry(w, { depth: .44, bevelEnabled: false, curveSegments: lite ? 10 : 18 }), m, SP + .02, 0, rotG); }
            { const w = new THREE.Shape(); w.moveTo(-r, 0); w.absarc(0, 0, r, PI, 0, true); w.closePath(); const q = new THREE.ShapeGeometry(w, 18), U = q.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) / (2 * r) + .5, U.getY(k) / r); at(q, m, SP + .02, .08, fensterM); } bx(creme, a, e, 4.98, SP + .04, 0, .3);
            if (art === "eingang") { pl(halle, a + .1, e - .1, 0, 3.05, .04); bx(dunkel, a, a + .12, -.6, 3.1, 0, .3); bx(dunkel, e - .12, e, -.6, 3.1, 0, .3); bx(L("#B9B5AB"), a, e, -.8, .03, 0, .34); bx(dunkel, a, e, 3.05, 4.1, 0, .22); at(new THREE.PlaneGeometry(1.15, 1.15), m, 3.58, .27, ringT);
              bx(blau, a - .1, e + .1, 2.98, 3.62, .5, 2); pl(nameM, a - .04, e + .04, 3.02, 3.58, 2.03); for (const [q, w] of [[a - .13, -PI / 2], [e + .13, PI / 2]]) at(new THREE.PlaneGeometry(1.4, .54).rotateY(w), q, 3.3, 1.25, nameM, 1); bx(licht, a + .4, e - .4, 2.94, 2.99, .8, 1.7, 1); }
            else if (art === "laden") { const w = bild(384, 256, c => { c.fillStyle = "#2B1712"; c.fillRect(0, 0, 384, 256); c.fillStyle = "#FFDFA0"; c.fillRect(14, 66, 356, 176); c.fillStyle = "#C8322B"; c.fillRect(0, 0, 384, 58); c.fillStyle = "#FFF6DC"; c.textAlign = "center"; c.font = "900 42px Arial, sans-serif"; c.fillText("FISH & CHIPS", 192, 44, 350); c.fillStyle = "#7B4A2B"; c.fillRect(14, 178, 356, 64); for (let k = 0; k < 6; k++) { c.fillStyle = ["#E9B44C", "#C8322B", "#F2E3C0"][k % 3]; c.beginPath(); c.arc(50 + k * 57, 172, 17, 0, 6.3); c.fill(); } c.fillStyle = "#2B1712"; for (const x of [126, 250]) c.fillRect(x, 58, 7, 198); }, .9); pl(w, a + .05, e - .05, 0, 3.4, .1); bx(rotG, a, e, -1, .02, 0, .3); bx(rotG, a, e, 3.4, 4.1, 0, .2); at(new THREE.BoxGeometry(b - .1, .08, 1.1).rotateX(.35), m, 3.72, .75, lit("#C8322B", .5, null, 0, "#C8322B")); }
            else { bx(creme, a, e, -1, 1.15, 0, .14); const q = new THREE.PlaneGeometry(b - .3, 2.6); at(q, m, 2.5, .1, fensterM); bx(creme, a, e, 3.85, 4.1, 0, .2); bx(creme, a, e, 1.15, 1.25, 0, .24, 1); } }
          u = e; } pfeiler(u);
        // Namensband, Gesims mit Zahnschnitt, Ziegelgeschoss mit geschwungener Brüstung
        bx(weissK, 0, l, 8.55, 9.15, 0, .3); bx(rotG, -.1, l + .1, 9.15, 9.35, 0, .5); const z = []; for (let k = .2; k < l; k += .42) z.push([A[0] + dx * k + ox * .55, Y0 + 9.47, A[1] + dz * k + oz * .55, ry]); inst(new THREE.BoxGeometry(.2, .24, .34), rotG, z, 1); bx(rotG, -.15, l + .15, 9.59, 9.85, 0, .85);
        const n = Math.round(l / 2.35), s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(l, 0); s.lineTo(l, 4.1); const N = 64; let v = 0; const bogen = q => { let h = 0; let p = 0; for (const [, b] of felder) { const a = p + pw, e = a + b; if (q >= a && q <= e) h = Math.sin((q - a) / b * PI) ** .5; p = e; } return 3.6 + .42 * (1 - h); }; for (let k = N; k >= 0; k--) s.lineTo(l * k / N, bogen(l * k / N)); s.closePath();
        const q = new THREE.ShapeGeometry(s), U = q.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) / l * n, U.getY(k) / 3.5); at(q, 0, 9.85, .12, oben); for (let k = 0; k < N; k++) { const a = l * k / N, b = l * (k + 1) / N, ya = bogen(a), yb = bogen(b), L2 = Math.hypot(b - a, yb - ya); at(new THREE.BoxGeometry(L2 + .02, .16, .55).rotateZ(Math.atan2(yb - ya, b - a)), (a + b) / 2, 9.85 + (ya + yb) / 2 + .06, -.02, creme); }
        return { at, bx, pl, l }; };
      const O = [4, 22], P = ([x, z]) => [x + O[0], z + O[1]], NW = P([-23.1, -34.1]), SW = P([-11.5, -11.9]), SO = P([3.75, -10.6]), NO = P([7.9, -33.1]), NM = P([-5, -38.2]);
      const kW = Math.max(hoehe(...NW), hoehe(...SW)) + .02, kO = Math.max(hoehe(...SO), hoehe(...NO)) + .02;
      const west = front(NW, SW, [["schmal", 2], ["fenster", 5.4], ["eingang", 5.6], ["fenster", 5.4], ["schmal", 2]], kW), ost = front(SO, NO, [["fenster", 4.4], ["eingang", 4.6], ["schmal", 1.9], ["fenster", 4.4], ["laden", 4.4]], kO);
      for (const [f, u] of [[west, 7.9], [ost, 5.6]]) { f.bx(dunkel, u - .05, u + .05, 6.6, 6.75, .2, 1.9, 1); f.at(new THREE.CylinderGeometry(.95, .95, .16, 28).rotateX(PI / 2).rotateY(PI / 2), u, 6.6, 1.35, weissK); for (const s of [-1, 1]) f.at(new THREE.PlaneGeometry(1.8, 1.8).rotateY(s * PI / 2), u + s * .13, 6.6, 1.35, ringT); }
      // Baukörper dahinter, Flachdach mit Technik
      const koerper = (pts, y0, y1, m, d = 0) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return M(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y0, 0), m, d); };
      const ziegel = L("#96603F"), kern = [NW, SW, SO, NO, NM]; { const c = kern.reduce((a, p) => [a[0] + p[0] / 5, a[1] + p[1] / 5], [0, 0]); koerper(kern.map(p => [c[0] + (p[0] - c[0]) * .994, c[1] + (p[1] - c[1]) * .994]), -1.2, kW + 9.85, creme); const k2 = kern.map(p => [c[0] + (p[0] - c[0]) * .985, c[1] + (p[1] - c[1]) * .985]); koerper(k2, kW + 9.85, kW + 12.7, ziegel); koerper(k2, kW + 12.7, kW + 12.78, dach); }
      for (const [x, z, w, h, d, m] of [[-4, -6, 5, 2.6, 4, ziegel], [3, 0, 2.4, 1.6, 2, zink], [-10, -8, 2, 1.4, 3, zink], [5, -8, 3, 1.8, 2.4, dach]]) M(new THREE.BoxGeometry(w, h, d).rotateY(.45).translate(x, kW + 12.7 + h / 2, z), m, 1);

      // ---------- Bank an der Spitze: heller Stein, runde Ecke, Fensterbänder ----------
      const ecke = [SW], KB = [-3.1, -9.6]; { const a = P([-11.3, -11.4]), e = P([3.7, -9.9]), c0 = P([-3, -2.6]), c1 = P([3.4, -2.2]); for (let k = 0; k <= 12; k++) { const t = k / 12, i = 1 - t; ecke.push([0, 1].map(j => i ** 3 * a[j] + 3 * i * i * t * c0[j] + 3 * i * t * t * c1[j] + t ** 3 * e[j])); } } ecke.push(SO);
      const kB = Math.max(hoehe(-2, 15), kO) , bh = 8.4; koerper(ecke, -1.4, kB + bh, bankM); const gross = f => { const c = [-.2, 11.5]; return ecke.slice(1, -1).map(p => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] + (p[0] - c[0]) / d * f, p[1] + (p[1] - c[1]) / d * f]; }); };
      const band = (y0, y1, f, m, lv = 0, von = 0, bis = 1) => { const q = gross(f), n = q.length - 1; for (let k = Math.round(von * n); k < Math.round(bis * n); k++) { const a = q[k], b = q[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); M(new THREE.BoxGeometry(l + .04, y1 - y0, .3).rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0])).translate((a[0] + b[0]) / 2, kB + (y0 + y1) / 2, (a[1] + b[1]) / 2), m, lv); } };
      const glasB = lit("#46565E", .75, null, 0, "#FFC98A"); band(.9, 3.1, -.06, glasB); band(5.2, 6.9, -.06, glasB); band(3.6, 3.95, .16, creme); band(4.85, 5.2, .1, creme); band(6.9, 7.2, .1, creme); band(bh - .2, bh + .5, .12, bankM); band(-1, .5, .08, L("#8E8A80")); { const q = gross(.13); for (let k = 0; k < q.length; k++) for (const [y0, y1] of [[.5, 3.6], [5.2, 6.9]]) M(new THREE.BoxGeometry(.34, y1 - y0, .34).translate(q[k][0] * .985, kB + (y0 + y1) / 2, q[k][1] * .985), bankM, 1); }
      koerper(ecke, kB + bh, kB + bh + .06, dach);
      g.userData.top = 15; g.userData.geruest = (x, z) => true; { const mW = [(NW[0] + SW[0]) / 2, (NW[1] + SW[1]) / 2]; g.userData.crowd = { rects: [[mW[0] - 7, mW[1] - 1, mW[0] - 1, mW[1] + 8, kW - .05], [SO[0] + 2, SO[1] - 14, SO[0] + 5.5, SO[1] - 2, kO - .05]], ok: (x, z) => { const d = (p, q) => ((x - p[0]) * -(q[1] - p[1]) + (z - p[1]) * (q[0] - p[0])) / Math.hypot(q[0] - p[0], q[1] - p[1]), a = d(NW, SW), b = d(SO, NO); return a > 1.2 && a < 4 || b > .9 && b < 2.3; } }; }
      return g; },
    // ---------- Stables Market: die alten Pferdeställe der Bahn (1854), heute Markt ----------
    // Torbogen STABLES an der Straße, dahinter der Hof mit Pferdekrankenhaus, Läden in Ziegelbögen, Roboterhaus, Pferdebrunnen und einer Gasse voller Regenschirme.
    // Lokal: x die Straße hinunter (Südosten), z von der Straße weg (Südwesten); Straßenrand bei z = −20, Hof zwischen z = 1 und 13. Nullpunkt an der Nordwestecke des Hofs.
    stables(mk) {
      const g = new THREE.Group(), { M, box, cyl, inst } = helper(g), PI = Math.PI, rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; dispose.push(t); return t; };
      const cr = Math.cos(mk?.rot || 0), sr = Math.sin(mk?.rot || 0), T = (x, z) => mk?.x != null ? hAt(mk.x + x * cr + z * sr, mk.z - x * sr + z * cr) - hAt(mk.x, mk.z) : 0;
      const bild = (w, h, f, k = .6) => { const t = canvasTex(w, h, f); t.anisotropy = 8; dispose.push(t); const m = lit("#FFFFFF", k, t); m.emissive.set("#FFFFFF"); m.emissiveMap = t; return m; };
      const zT = (a, f) => rep(canvasTex(128, 128, c => { c.fillStyle = f; c.fillRect(0, 0, 128, 128); for (let r = 0; r < 16; r++) for (let k = -1; k < 5; k++) { c.fillStyle = a[Math.floor(hash(r * 7.3 + k * 3.1 + a.length) * a.length)]; c.fillRect(k * 28 + (r % 2) * 14 + 1, r * 8 + 1, 26, 6.6); } })), gelbT = zT(["#A89068", "#9A8260", "#B59C74", "#8C7655", "#A48A62"], "#6E604A"), gelb = lit("#FFFFFF", .26, gelbT, 1.6); gelb.emissiveMap = gelbT;
      const rotZ = L("#8F4A35"), schwarz = lit("#1B1D20", .12, null, 0, "#30353E"), creme = lit("#F1E8CF", .85, null, 0, "#FFEFC8"), schiefer = L("#565C63"), holz = L("#6B4A30"), stein = L("#A9A193"), glasN = lit("#3A444A", .9, null, 0, "#FFC670"), bronze = lit("#6B4A2C", .16, null, 0, "#8A5A30"), silber = lit("#C3CAD0", .28, null, 0, "#7FA8D8"), dunkelS = lit("#5E666E", .2, null, 0, "#4A6A95"), licht = lit("#FFF1CF", 1.5, null, 0, "#FFCF80"), gruen = L("#4C7A3C");
      const schrift = (txt, w, h, f, bg, px, k = .8, fam = "Georgia, 'Times New Roman', serif") => bild(w, h, c => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } else c.clearRect(0, 0, w, h); c.fillStyle = f; c.textAlign = "center"; c.textBaseline = "middle"; const z = [].concat(txt); z.forEach((s, i) => { c.font = `900 ${px}px ${fam}`; c.fillText(s, w / 2, h * (i + .54) / z.length, w * .95); }); }, k);
      const tafel = (m, w, h, x, y, z, ry = 0, lv = 0) => M(new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z), m, lv);
      const rohr = (m, pts, seg = 10, n = 12, lv = 0) => { const cp = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), N = Math.max(4, lite ? Math.round(n * .6) : n), S = lite ? Math.max(6, seg - 3) : seg, P = [], I = []; const wert = (t, i) => { const q = t * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(q)), f = q - a, s = f * f * (3 - 2 * f); return pts[a][i] + (pts[a + 1][i] - pts[a][i]) * s; };
        const tan = new THREE.Vector3(), quer = new THREE.Vector3(), hoch = new THREE.Vector3(), o = new THREE.Vector3(); for (let k = 0; k <= N; k++) { const t = k / N; cp.getPoint(t, o); cp.getTangent(t, tan); quer.set(0, 0, 1).addScaledVector(tan, -tan.z); if (quer.lengthSq() < .05) quer.set(1, 0, 0); quer.normalize(); hoch.crossVectors(quer, tan).normalize(); const a = wert(t, 3), b = wert(t, 4); for (let s = 0; s < S; s++) { const w = s / S * 2 * PI, ca = Math.cos(w) * a, sa = Math.sin(w) * b; P.push(o.x + quer.x * ca + hoch.x * sa, o.y + quer.y * ca + hoch.y * sa, o.z + quer.z * ca + hoch.z * sa); } }
        for (let k = 0; k < N; k++) for (let s = 0; s < S; s++) { const a = k * S + s, b = k * S + (s + 1) % S; I.push(a, b, a + S, b, b + S, a + S); } const e0 = P.length / 3; cp.getPoint(0, o); P.push(o.x, o.y, o.z); cp.getPoint(1, o); P.push(o.x, o.y, o.z); for (let s = 0; s < S; s++) { I.push(e0, (s + 1) % S, s, e0 + 1, N * S + s, N * S + (s + 1) % S); }
        const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); G.setIndex(I); G.computeVertexNormals(); return M(G, m, lv); };   // Rohr mit ovalem Querschnitt: [x, y, z, halbe Breite, halbe Höhe]

      // ---------- Bronzepferd: Blick nach +x, 1,75 m Widerrist; steig = Winkel, um den es sich aufbäumt ----------
      const pferd = (x, y, z, ry, s = 1, steig = 0, mat = bronze) => { const vor = g.children.length; const kc = Math.cos(steig), ks = Math.sin(steig), H = [-.62, 1.35], D = (px, py) => [H[0] + (px - H[0]) * kc - (py - H[1]) * ks, H[1] + (px - H[0]) * ks + (py - H[1]) * kc], q = (px, py, pz, a, b) => { const [u, v] = D(px, py); return [u, v, pz, a, b]; };
        rohr(mat, [q(-.98, 1.3, 0, .1, .14), q(-.86, 1.36, 0, .29, .33), q(-.5, 1.36, 0, .33, .36), q(0, 1.27, 0, .31, .35), q(.42, 1.32, 0, .29, .37), q(.72, 1.38, 0, .22, .3), q(.84, 1.4, 0, .1, .16)], 14, 18);
        rohr(mat, [q(.52, 1.42, 0, .19, .33), q(.78, 1.72, 0, .15, .25), q(.98, 2.05, 0, .115, .19), q(1.07, 2.24, 0, .1, .15)], 12, 10); rohr(mat, [q(1, 2.3, 0, .1, .13), q(1.2, 2.24, 0, .115, .16), q(1.42, 2.03, 0, .08, .115), q(1.58, 1.87, 0, .07, .085), q(1.64, 1.82, 0, .045, .055)], 10, 10);
        for (const sd of [-1, 1]) { rohr(mat, [q(1.03, 2.36, sd * .07, .035, .045), q(1.02, 2.5, sd * .085, .02, .02)], 6, 4, 1); if (steig) { rohr(mat, [q(.55, 1.2, sd * .17, .11, .16), q(.92, 1, sd * .18, .075, .09), q(1.08 + sd * .08, 1.1, sd * .18, .055, .06), q(1.12 + sd * .1, .8, sd * .18, .045, .045), q(1.04 + sd * .1, .7, sd * .18, .06, .06)], 8, 12); const b = D(-.7, 1.25); rohr(mat, [[b[0], b[1], sd * .18, .15, .24], [-.42, .82, sd * .2, .1, .13], [-.78, .5, sd * .2, .06, .07], [-.62, .14, sd * .2, .05, .05], [-.52, .02, sd * .2, .075, .07]], 8, 14); }
          else { rohr(mat, [[.55, 1.25, sd * .17, .11, .17], [.57, .85, sd * .17, .075, .09], [.56, .6, sd * .17, .06, .07], [.56, .22, sd * .17, .042, .045], [.58, .1, sd * .17, .06, .06], [.6, .01, sd * .17, .07, .07]], 8, 14); rohr(mat, [[-.68, 1.3, sd * .17, .15, .25], [-.58, .92, sd * .19, .1, .14], [-.76, .62, sd * .19, .06, .075], [-.72, .24, sd * .19, .045, .05], [-.69, .1, sd * .19, .06, .06], [-.66, .01, sd * .19, .075, .07]], 8, 14); } }
        rohr(mat, [q(-.95, 1.5, 0, .06, .06), q(-1.12, 1.35, 0, .08, .08), q(-1.16, .95, 0, .09, .09), q(-1.1, .55, 0, .03, .03)], 8, 9); for (let k = 0; k < 7; k++) { const f = k / 6; rohr(mat, [q(1.02 - f * .45, 2.34 - f * .62, 0, .05, .05), q(.88 - f * .42, 2.24 - f * .62, .1, .05, .05), q(.86 - f * .4, 2.06 - f * .58, .17, .02, .02)], 6, 4, 1); }
        const m4 = new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z); for (const o of g.children.slice(vor)) o.geometry.applyMatrix4(m4); };

      // ---------- Torbogen an der Straße ----------
      const bogenF = (b, h, r) => { const f = new THREE.Shape(); f.moveTo(-b / 2, 0); f.lineTo(b / 2, 0); f.lineTo(b / 2, h); f.absarc(0, h, b / 2, 0, PI, false); f.closePath(); return f; };
      const v0 = g.children.length;
      { const y = T(-3.6, -20), X0 = -8.9, X1 = 1.7, xm = (X0 + X1) / 2; for (const [x, s] of [[X0 + .75, 1], [X1 - .75, -1]]) { box(schwarz, x - .6, x + .6, y - .6, y + 5.2, -20.1, -19.5); box(stein, x - .8, x + .8, y - .6, y + .35, -20.35, -19.25); const m = schrift([..."MARKET"], 128, 640, "#F1E8CF", "#1B1D20", 104); for (const [z, r] of [[-20.17, PI], [-19.43, 0]]) tafel(m, .92, 4.1, x, y + 2.5, z, r); }
        const s = new THREE.Shape(), w = (X1 - X0) / 2 + .15; s.moveTo(-w, 0); s.quadraticCurveTo(0, 1.35, w, 0); s.lineTo(w, 1.75); s.quadraticCurveTo(0, 3.1, -w, 1.75); s.closePath(); M(new THREE.ExtrudeGeometry(s, { depth: .68, bevelEnabled: false, curveSegments: 20 }).translate(xm, y + 4.75, -20.14), schwarz);
        [..."STABLES"].forEach((c, i) => { const m = schrift(c, 96, 128, "#F1E8CF", null, 118); m.transparent = true; m.alphaTest = .45; const u = (i - 3) * 1.24, yb = y + 4.75 + .88 + 1.35 * .5 * (1 - (u / w) ** 2), n = -u / w * .24; for (const [z, r, v] of [[-20.2, PI, -1], [-19.4, 0, 1]]) M(new THREE.PlaneGeometry(1.12, 1.45).rotateZ(n).rotateY(r).translate(xm + u * v, yb, z), m); });
        for (let k = -2; k <= 2; k++) { const u = k * 1.9, yb = y + 6.55 + 1.35 * .5 * (1 - (u / w) ** 2); M(new THREE.BoxGeometry(.05, .5, .05).translate(xm + u, yb + .2, -20.2), schwarz, 1); M(new THREE.ConeGeometry(.2, .26, 8).translate(xm + u, yb + .45, -20.5), schwarz, 1); M(new THREE.SphereGeometry(.09, 6, 5).translate(xm + u, yb + .3, -20.5), licht, 1); }
        for (const [x, r] of [[X0 + 1.5, .95], [X1 - 1.5, -.95]]) { const t = []; for (let k = 0; k < 9; k++) t.push(k); for (const k of t) M(new THREE.BoxGeometry(.07, 3.2, .07).translate(k * .3 * (r > 0 ? 1 : -1), y + 1.7, 0).rotateY(-r).translate(x, 0, -19.3), schwarz, 1); for (const h of [.3, 3.2]) M(new THREE.BoxGeometry(2.5, .12, .08).translate(1.2 * (r > 0 ? 1 : -1), y + h, 0).rotateY(-r).translate(x, 0, -19.3), schwarz, 1); } }

      // Ziegelhaus: Kasten mit roten Bändern, Satteldach und Fensterreihen
      const bogenT = (m, x, y, z, b, h, ry, lv = 0) => M(new THREE.ShapeGeometry(bogenF(b, h), 8).rotateY(ry).translate(x, y, z), m, lv);
      const dachS = (x0, x1, z0, z1, y, h, m, laengs = true, u = .4) => { const P = [], a = laengs ? [[x0 - u, z0 - u], [x1 + u, z0 - u], [x1 + u, z1 + u], [x0 - u, z1 + u]] : [[x0 - u, z1 + u], [x0 - u, z0 - u], [x1 + u, z0 - u], [x1 + u, z1 + u]], f0 = laengs ? [x0 - u, (z0 + z1) / 2] : [(x0 + x1) / 2, z1 + u], f1 = laengs ? [x1 + u, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 - u], V = ([X, Z], Y) => [X, Y, Z], A = V(a[0], y), B = V(a[1], y), C = V(a[2], y), D = V(a[3], y), E = V(f0, y + h), F = V(f1, y + h); P.push(...B, ...A, ...E, ...B, ...E, ...F, ...D, ...C, ...F, ...D, ...F, ...E, ...A, ...B, ...C, ...A, ...C, ...D); const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); G.computeVertexNormals(); const o = M(G, m); return o; };
      const giebel = (m, x0, x1, z, y, h, ry) => { const s = new THREE.Shape(); s.moveTo(-(x1 - x0) / 2, 0); s.lineTo((x1 - x0) / 2, 0); s.lineTo(0, h); s.closePath(); return M(new THREE.ExtrudeGeometry(s, { depth: .25, bevelEnabled: false }).translate(0, 0, -.25).rotateY(ry).translate(...z(x0, x1, y)), m); };
      const dachM = new THREE.MeshLambertMaterial({ color: "#5B6168", side: THREE.DoubleSide });

      // ---------- Pferdekrankenhaus: langes Haus aus gelbem Ziegel mit roten Bändern ----------
      { const X0 = -5.2, X1 = 42, Z0 = -12.4, Z1 = .8, y = Math.max(T(X0, Z1), T(X1, Z1), T(X0, Z0), T(X1, Z0)), H = 7.4; box(gelb, X0, X1, y - 1.5, y + H, Z0, Z1); for (const h of [3.75, 6.9]) box(rotZ, X0 - .07, X1 + .07, y + h, y + h + .3, Z0 - .07, Z1 + .07); dachS(X0, X1, Z0, Z1, y + H, 3.4, dachM); for (const [x, r] of [[X1, PI / 2], [X0, -PI / 2]]) giebel(gelb, Z0, Z1, () => [x, y + H, (Z0 + Z1) / 2], 0, 3.35, r);
        box(schwarz, X0 + 1, X1 - 1, y + 2.95, y + 3.6, Z1, Z1 + .16); const m = schrift("HORSE HOSPITAL", 1024, 80, "#F1E8CF", "#1B1D20", 66); for (const x of [2, 17, 32]) tafel(m, 7.6, .6, x, y + 3.27, Z1 + .2); const lk = [];
        for (let x = X0 + 1.7, k = 0; x < X1 - 1; x += 2.95, k++) { bogenT(rotZ, x, y + 4.55, Z1 + .05, 1.25, 1.2, 0, 1); bogenT(glasN, x, y + 4.62, Z1 + .1, 1, 1.12, 0); box(schwarz, x - .03, x + .03, y + 4.62, y + 6.2, Z1 + .1, Z1 + .14, 1); box(schwarz, x - .5, x + .5, y + 5.3, y + 5.36, Z1 + .1, Z1 + .14, 1); bogenT(glasN, x, y + 4.62, Z0 - .1, 1, 1.12, PI);
          if (k % 3 === 1) { box(holz, x - .9, x + .9, y - .3, y + 2.6, Z1, Z1 + .12); box(schwarz, x - .03, x + .03, y, y + 2.55, Z1 + .12, Z1 + .17, 1); } else { box(glasN, x - 1.05, x + 1.05, y + .75, y + 2.65, Z1, Z1 + .08); for (const u of [-1.05, 0, 1.05]) box(schwarz, x + u - .04, x + u + .04, y + .75, y + 2.65, Z1 + .08, Z1 + .14, 1); box(stein, x - 1.15, x + 1.15, y + .62, y + .75, Z1, Z1 + .22, 1); } if (k % 2) lk.push([x + 1.47, y + 4.2, Z1 + .28]);
          if (k % 3 === 0) { box(holz, x - 1.1, x + 1.1, y - .3, y + .55, Z1 + .5, Z1 + 1.1, 1); for (let i = 0; i < 4; i++) M(new THREE.IcosahedronGeometry(.36, 1).translate(x - .8 + i * .53, y + .75, Z1 + .8), gruen, 1); } }
        inst(new THREE.BoxGeometry(.22, .34, .22), licht, lk, 1); for (const x of [2, 20, 36]) { box(gelb, x - .8, x + .8, y + H + 2, y + H + 4.9, -6.3, -5.3); for (const u of [-.4, .4]) cyl(rotZ, x + u, y + H + 4.9, y + H + 5.5, -5.8, .2, .16, 8, 1); } }

      for (const o of g.children.slice(v0)) o.geometry.translate(0, 0, 2.3);   // in die Flucht der Läden

      // ---------- Torhaus links vom Bogen ----------
      { const X0 = -17.3, X1 = -9.6, Z0 = -17.5, Z1 = -11.3, y = Math.max(T(X0, Z0), T(X1, Z1), T(X0, Z1), T(X1, Z0)), H = 6.6; box(gelb, X0, X1, y - 1.6, y + H, Z0, Z1); box(rotZ, X0 - .06, X1 + .06, y + 3.3, y + 3.55, Z0 - .06, Z1 + .06); { const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2; M(new THREE.ConeGeometry(1, 2.9, 4, 1, true).rotateY(PI / 4).scale((X1 - X0 + .9) / Math.SQRT2, 1, (Z1 - Z0 + .9) / Math.SQRT2).translate(cx, y + H + 1.45, cz), dachM); box(stein, X0 - .4, X1 + .4, y + H - .16, y + H, Z0 - .4, Z1 + .4); box(gelb, cx - 2.4, cx - 1.4, y + H + .5, y + H + 3.4, cz - .4, cz + .4); }
        for (const x of [-15.2, -11.4]) { for (const [z, r, q] of [[Z0, PI, -1], [Z1, 0, 1]]) { bogenT(rotZ, x, y + .75, z + q * .05, 1.75, 1.35, r, 1); bogenT(glasN, x, y + .85, z + q * .1, 1.4, 1.25, r); bogenT(rotZ, x, y + 4.1, z + q * .05, 1.35, .95, r, 1); bogenT(glasN, x, y + 4.2, z + q * .1, 1.05, .9, r); } } for (const z of [-16, -12.9]) { bogenT(rotZ, X1 + .05, y + .1, z, 1.7, 1.95, PI / 2, 1); bogenT(glasN, X1 + .1, y + .1, z, 1.35, 1.95, PI / 2); bogenT(glasN, X1 + .1, y + 4.2, z, 1.05, .9, PI / 2); } }

      // ---------- Roboterhaus am Ende des Hofs, davor zwei silberne Riesen (eigener Entwurf) ----------
      { const X0 = -20.9, X1 = -17, Z0 = -4.6, Z1 = 16, y = T(-15, 6), H = 9.6, zm = 6; box(gelb, X0 + .3, -13.6, y - 1.8, y + 8.6, Z1 - .1, 27.4); box(schiefer, X0 + .1, -13.4, y + 8.6, y + 8.8, Z1 + .02, 27.6); box(gelb, X0, X1, y - 1.8, y + H, Z0, Z1); const s = new THREE.Shape(); s.moveTo(-(Z1 - Z0) / 2, 0); s.lineTo((Z1 - Z0) / 2, 0); s.lineTo(4.2, 2.6); s.lineTo(-4.2, 2.6); s.closePath(); M(new THREE.ExtrudeGeometry(s, { depth: X1 - X0, bevelEnabled: false }).rotateY(PI / 2).translate(X0, y + H, (Z0 + Z1) / 2), gelb); box(stein, X0 - .1, X1 + .12, y + H + 2.6, y + H + 2.8, zm - .3 - 4.4, zm - .3 + 4.4);
        for (const z of [-1.6, 2.4, 9.4, 13.6]) for (const h of [4.3, 7.1]) { bogenT(rotZ, X1 + .05, y + h - .08, z, 1.5, 1.25, PI / 2, 1); bogenT(h > 5 ? lit("#2FB7B0", .9, null, 0, "#35E0D6") : glasN, X1 + .1, y + h, z, 1.2, 1.15, PI / 2); }
        bogenT(rotZ, X1 + .06, y - .2, zm, 4.7, 2.5, PI / 2); bogenT(lit("#1F7A3A", .9, null, 0, "#3BFF7A"), X1 + .14, y - .2, zm, 4.1, 2.45, PI / 2); box(schwarz, X1 + .1, X1 + .24, y - .3, y + 2.6, zm - 1.25, zm + 1.25); box(lit("#0F2A18", .8, null, 0, "#1E6B3C"), X1 + .2, X1 + .28, y - .3, y + 2.45, zm - 1.05, zm + 1.05, 1);
        const m = schrift("ROBOT WORLD", 768, 112, "#FFFFFF", "#16181B", 92, 1, "Arial, sans-serif"); tafel(m, 6, .88, X1 + .2, y + 5.5, zm, PI / 2); box(schwarz, X1, X1 + .16, y + 4.98, y + 6.02, zm - 3.1, zm + 3.1);
        const roboter = (rz, sd) => { const bx = X1 + 1.25, b = y - .1, S = 1; const ro = (pts, m2 = silber, seg = 12, n = 10, lv = 0) => rohr(m2, pts.map(([dx, dy, dz, a, h]) => [bx + dx, b + dy, rz + dz, a, h]), seg, n, lv); const ku = (dx, dy, dz, r, m2 = dunkelS, lv = 0) => M(new THREE.SphereGeometry(r, lite ? 8 : 14, lite ? 6 : 10).translate(bx + dx, b + dy, rz + dz), m2, lv);
          for (const q of [-1, 1]) { ro([[0, 3.35, q * .36, .3, .3], [.02, 2.7, q * .37, .33, .33], [.02, 2.1, q * .37, .22, .22]]); ku(.03, 1.95, q * .37, .22); ro([[0, 1.85, q * .37, .2, .2], [-.03, 1.35, q * .37, .27, .27], [0, .4, q * .37, .15, .16]]); ku(0, .32, q * .37, .15); ro([[-.18, .13, q * .37, .15, .12], [.15, .16, q * .38, .19, .16], [.5, .07, q * .39, .16, .07]], silber, 10, 6);
            ku(0, 5.45, q * .83, .3, silber); ro([[0, 5.35, q * .9, .2, .2], [0, 4.85, q * .97, .21, .21], [.02, 4.45, q * 1, .15, .15]]); ku(.02, 4.35, q * 1, .16); ro([[.04, 4.3, q * 1, .15, .15], [.12, 3.85, q * 1.01, .18, .18], [.24, 3.35, q * 1, .1, .1]]); ro([[.25, 3.3, q * 1, .08, .11], [.3, 3.05, q * .99, .09, .13], [.32, 2.82, q * .98, .04, .06]], dunkelS, 8, 5); M(new THREE.BoxGeometry(.14, .5, .5).rotateX(q * .12).rotateZ(-.12).translate(bx + .4, b + 5.12, rz + q * .29), silber, 1); }
          ro([[0, 3.3, 0, .55, .3], [0, 3.6, 0, .56, .34], [0, 4, 0, .4, .27], [.02, 4.35, 0, .47, .3], [.03, 4.9, 0, .72, .38], [.02, 5.4, 0, .74, .36], [0, 5.68, 0, .3, .22]], silber, 16, 18); ro([[.02, 5.62, 0, .16, .16], [.03, 5.95, 0, .16, .16]], dunkelS, 10, 3); ro([[.02, 5.88, 0, .2, .22], [.06, 6.1, 0, .29, .34], [.03, 6.42, 0, .33, .38], [0, 6.68, 0, .24, .28], [0, 6.78, 0, .08, .1]], silber, 14, 12);
          box(lit("#18323B", 1, null, 0, "#35E0FF"), bx + .3, bx + .44, b + 6.28, b + 6.44, rz - .26, rz + .26); M(new THREE.TorusGeometry(.2, .05, 6, 18).rotateY(PI / 2).translate(bx + .42, b + 4.6, rz), lit("#2FB7B0", 1, null, 0, "#35E0D6"), 1); for (const h of [3.75, 3.95, 4.15]) box(dunkelS, bx + .2, bx + .34, b + h, b + h + .07, rz - .3, rz + .3, 1); box(stein, bx - .6, bx + .75, y - .8, y - .02, rz - .75, rz + .75); };
        roboter(zm - 3.7, -1); roboter(zm + 3.7, 1); }

      // ---------- Läden in Ziegelbögen an der Südseite des Hofs ----------
      const WARE = [["HATS", "#C8322B"], ["SHIRTS", "#2F7F8F"], ["BOOKS", "#4C8C4A"], ["RECORDS", "#2A2440"], ["SHOES", "#8A3F7E"], ["BAGS", "#D9682C"], ["LAMPS", "#2E5E9E"], ["TOYS", "#C23B6A"]], ladenM = WARE.map(([w, f], n) => bild(256, 256, c => { c.fillStyle = "#3A2616"; c.fillRect(0, 0, 256, 256); const v = c.createRadialGradient(128, 130, 20, 128, 130, 170); v.addColorStop(0, "#FFD98F"); v.addColorStop(1, "#8A5A2A"); c.fillStyle = v; c.fillRect(8, 62, 240, 194); c.fillStyle = f; c.fillRect(0, 0, 256, 60); c.fillStyle = "#FFF6DC"; c.font = "900 44px Arial, sans-serif"; c.textAlign = "center"; c.fillText(w, 128, 46, 236); for (let r = 0; r < 4; r++) { c.fillStyle = "#5A3A20"; c.fillRect(10, 104 + r * 46, 236, 6); for (let k = 0; k < 7; k++) { c.fillStyle = ["#C8322B", "#F0B429", "#2F7F8F", "#F1E8CF", "#4C8C4A", "#8A3F7E", "#1F2A44"][Math.floor(hash(n * 9 + r * 7.7 + k * 3.3) * 7)]; const x = 28 + k * 33, y = 102 + r * 46; c.beginPath(); if (n === 0) { c.ellipse(x, y - 5, 14, 5, 0, 0, 6.3); c.fill(); c.beginPath(); c.arc(x, y - 7, 9, PI, 0); } else if (n === 1) { c.moveTo(x - 13, y - 30); c.lineTo(x + 13, y - 30); c.lineTo(x + 8, y - 20); c.lineTo(x + 8, y); c.lineTo(x - 8, y); c.lineTo(x - 8, y - 20); } else if (n === 2) c.rect(x - 12, y - 26 + (k % 3) * 3, 21, 26 - (k % 3) * 3); else if (n === 3) { c.arc(x, y - 14, 14, 0, 6.3); c.fill(); c.fillStyle = "#111"; c.beginPath(); c.arc(x, y - 14, 5, 0, 6.3); } else if (n === 4) { c.ellipse(x, y - 5, 14, 5, 0, 0, 6.3); c.rect(x - 13, y - 16, 10, 12); } else if (n === 5) { c.rect(x - 12, y - 18, 24, 18); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 18, 7, PI, 0); c.stroke(); } else if (n === 6) { c.moveTo(x - 13, y - 8); c.lineTo(x + 13, y - 8); c.lineTo(x + 6, y - 28); c.lineTo(x - 6, y - 28); } else { c.arc(x, y - 18, 7, 0, 6.3); c.ellipse(x, y - 6, 9, 8, 0, 0, 6.3); } c.fill(); } } }, .95));
      const arkade = (A, B, von) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.round(l / 4.4), w = l / n, dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l, ry = Math.atan2(-dz, dx) + PI, y = Math.max(T(...A), T(...B), T((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)), at = (G, u, h, o, m, lv = 0) => M(G.rotateY(ry).translate(A[0] + dx * u + dz * o, y + h, A[1] + dz * u - dx * o), m, lv);   // o: aus der Wand heraus in den Hof
        const H = 5.2; for (let k = 0; k < n; k++) { const u = (k + .5) * w, s = new THREE.Shape(); s.moveTo(-w / 2, -1.2); s.lineTo(w / 2, -1.2); s.lineTo(w / 2, H); s.lineTo(-w / 2, H); s.closePath(); const r = 1.62, h = new THREE.Path(); h.moveTo(-r, -1.19); h.lineTo(-r, 1.9); h.absarc(0, 1.9, r, PI, 0, true); h.lineTo(r, -1.19); h.closePath(); s.holes.push(h); at(new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: false, curveSegments: lite ? 8 : 14 }), u, 0, 0, gelb);
          const ring = new THREE.Shape(); ring.moveTo(-r - .28, 1.9); ring.absarc(0, 1.9, r + .28, PI, 0, true); ring.lineTo(r - .05, 1.9); ring.absarc(0, 1.9, r - .05, 0, PI, false); ring.closePath(); at(new THREE.ExtrudeGeometry(ring, { depth: .76, bevelEnabled: false, curveSegments: lite ? 8 : 14 }), u, 0, .06, rotZ, 1); at(new THREE.PlaneGeometry(2 * r, 3.5), u, 1.75, .1, ladenM[(k + von) % 8]); if (k % 2) at(new THREE.BoxGeometry(.24, .36, .24), u + w / 2, 3.2, .95, licht, 1); }
        at(new THREE.BoxGeometry(l + .1, .28, 1.9), l / 2, H + .1, -.05, stein); };
      arkade([-13.2, 16], [19.6, 15.1], 0); arkade([19.8, 15], [34.3, 12.4], 5);

      // ---------- Hof: Buden mit roten Dächern, Tische, Uhr, Telefonzelle ----------
      const bude = (x, z, k, ry) => { const vor = g.children.length, y = T(x, z); const [, f] = WARE[k % 8]; for (const px of [-1.35, 1.35]) for (const pz of [-.75, .75]) box(schwarz, px - .04, px + .04, -.4, 2.35 + (pz < 0 ? .45 : 0), pz - .04, pz + .04, 1); box(holz, -1.45, 1.45, -.4, .95, .5, .95); M(new THREE.BoxGeometry(3.3, .07, 2.5).rotateX(.2).translate(0, 2.68, .15), lit(k % 3 === 2 ? "#33383D" : "#B3262E", .45, null, 0, k % 3 === 2 ? "#33383D" : "#B3262E")); tafel(ladenM[k % 8], 2.7, 2.35, 0, 1.45, -.55); box(schwarz, -1.45, 1.45, -.4, 2.7, -.82, -.62); for (let i = 0; i < 5; i++) M(new THREE.BoxGeometry(.4, .16, .3).translate(-1.1 + i * .55, 1.04, .72), lit(WARE[(k + i + 1) % 8][1], .4, null, 0, WARE[(k + i + 1) % 8][1]), 1); M(new THREE.SphereGeometry(.09, 8, 6).translate(0, 2.35, .4), licht, 1); const m4 = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); for (const o of g.children.slice(vor)) o.geometry.applyMatrix4(m4); };
      [[-1.6, 3.6, 3], [2.3, 3.6, 1], [12.5, 3.4, 4], [16.4, 3.4, 5], [20.3, 3.4, 6], [31.5, 2.9, 7], [35.4, 2.7, 2]].forEach(([x, z, k]) => bude(x, z, k, 0));
      const tisch = (x, z) => { const y = T(x, z); box(holz, x - 1, x + 1, y + .72, y + .79, z - .38, z + .38, 1); for (const s of [-.72, .72]) box(holz, x - 1, x + 1, y + .42, y + .48, z + s - .14, z + s + .14, 1); for (const s of [-.7, .7]) box(schwarz, x + s - .05, x + s + .05, y - .3, y + .72, z - .7, z + .7, 1); }; for (const [x, z] of [[8.2, 13.2], [11.4, 13.1]]) tisch(x, z);
      { const x = -10.6, z = 3.4, y = T(x, z), zif = bild(128, 128, c => { c.fillStyle = "#1B1D20"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#FBF6E6"; c.beginPath(); c.arc(64, 64, 56, 0, 6.3); c.fill(); c.strokeStyle = "#1B1D20"; for (let k = 0; k < 12; k++) { const a = k * PI / 6; c.lineWidth = k % 3 ? 3 : 7; c.beginPath(); c.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); c.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); c.stroke(); } c.lineCap = "round"; c.lineWidth = 7; c.beginPath(); c.moveTo(64, 64); c.lineTo(42, 46); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(94, 36); c.stroke(); }, 1); cyl(schwarz, x, y - .4, y + .5, z, .34, .24, 10); cyl(schwarz, x, y + .5, y + 3.3, z, .11, .08, 10); box(schwarz, x - .45, x + .45, y + 3.3, y + 4.25, z - .45, z + .45); for (let k = 0; k < 4; k++) M(new THREE.PlaneGeometry(.8, .8).translate(0, 0, .52).rotateY(k * PI / 2).translate(x, y + 3.78, z), zif); M(new THREE.ConeGeometry(.72, .6, 4).rotateY(PI / 4).translate(x, y + 4.55, z), schwarz); M(new THREE.SphereGeometry(.12, 8, 6).translate(x, y + 4.93, z), schwarz, 1); }
      { const x = 32.2, z = 11, y = T(x, z), r = lit("#C21F2A", .35, null, 0, "#A81A24"), zell = bild(128, 256, c => { c.fillStyle = "#C21F2A"; c.fillRect(0, 0, 128, 256); c.fillStyle = "#FFF6DC"; c.fillRect(16, 8, 96, 22); c.fillStyle = "#1B1D20"; c.font = "700 17px Georgia, serif"; c.textAlign = "center"; c.fillText("TELEPHONE", 64, 25, 92); c.fillStyle = "#F9E3AE"; for (let k = 0; k < 8; k++) for (let i = 0; i < 3; i++) c.fillRect(18 + i * 32, 42 + k * 23, 28, 19); }, .9); box(r, x - .45, x + .45, y - .3, y + 2.5, z - .45, z + .45); for (let k = 0; k < 4; k++) M(new THREE.PlaneGeometry(.84, 2.4).translate(0, 0, .51).rotateY(k * PI / 2).translate(x, y + 1.25, z), zell); box(r, x - .5, x + .5, y + 2.5, y + 2.62, z - .5, z + .5, 1); M(new THREE.SphereGeometry(.62, 12, 6, 0, 2 * PI, 0, PI / 2).scale(.8, .35, .8).translate(x, y + 2.62, z), r); }

      // ---------- Pferdebrunnen: rundes Becken, Säulen, Schirmdach, darunter ein steigendes Bronzepferd ----------
      { const x = 26, z = 8.6, y = Math.max(T(x, z), T(x + 2, z), T(x - 2, z)), be = L("#7E5A3F"); cyl(be, x, y - .7, y + .55, z, 2.3, 2.2, 28); cyl(be, x, y + .55, y + .68, z, 2.42, 2.42, 28, 1); cyl(gruen, x, y + .6, y + .72, z, 2.05, 2.05, 24, 1); cyl(be, x, y + .5, y + 1.05, z, 1.15, 1, 16); for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2, px = x + Math.cos(a) * 1.75, pz = z + Math.sin(a) * 1.75; cyl(rotZ, px, y + .6, y + 4, pz, .17, .15, 10); cyl(creme, px, y + 3.9, y + 4.15, pz, .3, .3, 8, 1); }
        cyl(schwarz, x, y + 4.12, y + 4.3, z, 2.15, 2.3, 24); M(new THREE.ConeGeometry(3.9, .95, 24, 1, true).translate(x, y + 4.72, z), new THREE.MeshLambertMaterial({ color: "#6F8F7E", side: THREE.DoubleSide })); for (let k = 0; k < 24; k++) { const a = k * PI / 12, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); M(new THREE.BoxGeometry(3.95, .07, .07).translate(1.98, 0, 0).rotateZ(-Math.atan2(.95, 3.9)).rotateY(-a).translate(x, y + 5.24, z), creme, 1); } M(new THREE.SphereGeometry(.22, 10, 8).translate(x, y + 5.28, z), schwarz, 1); pferd(x - .1, y + 1.02, z, .45, 1.12, .72); }
      // Pferde aus Bronze: eins vor dem Krankenhaus, eins im Tor, eins am Wagen
      { const p = (x, z, ry, s) => { const y = T(x, z); box(stein, x - 1.35 * s, x + 1.35 * s, y - .6, y + .3, z - .55 * s, z + .55 * s); pferd(x, y + .3, z, ry, s); }; p(7.2, 2.6, 0, 1.15); p(-12.8, -6.4, 0, 1.2); }

      // ---------- Schirmgasse: bunte Regenschirme an Drahtseilen über der Gasse nach Osten ----------
      { const F = ["#E23D3D", "#F2A81D", "#F6DC4A", "#59B84C", "#2E9BD6", "#D94A9B", "#F07A2A"], sch = F.map(() => []), y0 = T(50, 2), GX0 = 43.6, GX1 = 63, zN = 1.5, zS = x => 10 - (x - 43) * .18; for (let x = GX0; x <= GX1; x += 1.55) { const a = zN, b = zS(x) - .2, m = Math.round((b - a) / 1.35); M(new THREE.CylinderGeometry(.015, .015, b - a, 4).rotateX(PI / 2).translate(x, y0 + 5.75, (a + b) / 2), schwarz, 2); for (let k = 0; k < m; k++) { const i = Math.floor(hash(x * 3.1 + k * 7.9) * 7); sch[i].push([x + (k % 2) * .5 - .25, y0 + 5.3 + hash(x + k * 2.3) * .25, a + (k + .5) * (b - a) / m, hash(k + x) * 6]); } }
        const G = new THREE.ConeGeometry(.74, .36, 8, 1, true); sch.forEach((l, i) => { const m = lit(F[i], .55, null, 0, F[i]); m.side = THREE.DoubleSide; inst(G, m, l); }); inst(new THREE.CylinderGeometry(.018, .018, .75, 4).translate(0, -.2, 0), schwarz, sch.flat(), 2);
        for (const x of [GX0 - .2, (GX0 + GX1) / 2, GX1 + .2]) for (const z of [zN, zS(x) - .15]) { cyl(schwarz, x, T(x, z) - .4, y0 + 5.9, z, .07, .06, 8); M(new THREE.SphereGeometry(.12, 8, 6).translate(x, y0 + 5.98, z), licht, 1); }
        for (const [x, z, w, r] of [[46, zN + .35, 1, 0], [51, zN + .35, 3, 0], [56, zN + .2, 6, 0], [61, zN + .1, 5, 0]]) bude(x, z + .65, w, 0); }

      // Lichterketten über dem Hof
      { const b = [], kette = (a, c) => { const n = 16; let v = null; for (let k = 0; k <= n; k++) { const f = k / n, p = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f - 2.6 * f * (1 - f), a[2] + (c[2] - a[2]) * f]; if (v) { const l = Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]), d = new THREE.Vector3(p[0] - v[0], p[1] - v[1], p[2] - v[2]).normalize(); M(new THREE.BoxGeometry(.025, l, .025).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)).translate((p[0] + v[0]) / 2, (p[1] + v[1]) / 2, (p[2] + v[2]) / 2), schwarz, 2); } b.push([p[0], p[1] - .08, p[2]]); v = p; } }, y = T(8, 7); for (let k = 0; k < 6; k++) { const x = -8 + k * 7.4; kette([x, y + 6.4, 1.05], [x + 3.7, y + 5.4, x + 3.7 > 19 ? 14.9 - (x + 3.7 - 19) * .17 : 15.2]); kette([x + 3.7, y + 5.4, x + 3.7 > 19 ? 14.9 - (x + 3.7 - 19) * .17 : 15.2], [x + 7.4, y + 6.4, 1.05]); } inst(new THREE.SphereGeometry(.075, 6, 5), licht, b, 1); }
      g.userData.top = 13; g.userData.crowd = { rects: [[-9, 7, 21, 12.4, T(6, 9) - .02], [-7, -17, 0, -14, T(-3.5, -15) - .02], [45, 4.6, 58, 6.6, T(52, 5) - .02]], ok: () => true };
      g.userData.geruest = (x, z) => x > -22 && x < 43 && z < 1.5 && z > -21 || x < -16;
      return g; },
    // ---------- Cutty Sark (1869), Teeklipper im Trockendock unter dem Glasdach ----------
    // Rumpf 64,7 m an Deck, 11 m breit, schwarz mit Goldstreifen, darunter Muntz-Metall (Kupfer); 2012 drei Meter angehoben, ringsum ein gläsernes „Meer“
    // bis zur Wasserlinie. Drei Masten (Fock 39 m, Groß 44,5 m, Besan 33 m über Deck), schwarze Rahen ohne Segel, Wanten und Stage, Bugspriet mit Klüverbaum, Galionsfigur Nannie.
    cuttysark() {
      const g = new THREE.Group(), { M, box, cyl, inst } = helper(g);
      const black = lit("#22252A", .5, null, 0, "#2A2F38"), copper = lit("#D9A05A", .5), gold = lit(GOLD, .5), white = lit("#EEEBE2", .45), teak = L("#8A5A35"), deckM = lit("#FFFFFF", .12, rep(canvasTex(128, 128, c => { for (let k = 0; k < 8; k++) { c.fillStyle = ["#B99C74", "#B0936A", "#BFA37C", "#B4976F"][k * 3 % 4]; c.fillRect(0, k * 16, 128, 16); c.fillStyle = "#6E5A40"; c.fillRect(0, k * 16, 128, 1.5); c.fillRect((k * 47) % 128, k * 16, 1.5, 16); } })), 2.2), mast = lit("#E4E0D6", .3), yard = L("#1E1E1E"), spiere = L("#8A5636");
      const WL = 3.2, KEEL = WL - 5.6, NS = lite ? 36 : 64, NT = lite ? 8 : 14;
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
      gold.side = white.side = THREE.DoubleSide; band(1.3, .12, gold); band(3.1, .1, white, 1);
      // Deck mit Sprung, 1 m unter der Schanzkleid-Oberkante
      { const P = [], I = []; for (let i = 0; i <= NS; i++) { const s = .01 + .98 * i / NS, x0 = pt(s, 1)[0], yd = top(x0) - 1, [x, y, w] = pt(s, tAtY(s, yd)); P.push(x, y, w - .12, x, y, -(w - .12)); }
        for (let i = 0; i < NS; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); M(geo, deckM); }
      const deckY = x => top(x) - 1;
      // Deckshäuser: weiß gestrichene Füllungen in Teakrahmen, Türen und Bullaugen (Fotos), weißer Dachrand; Boote kieloben bzw. auf Böcken
      const haus = (x0, x1, b, h) => { const y0 = deckY((x0 + x1) / 2) - .15, l = x1 - x0; box(white, x0, x1, y0, y0 + h, -b, b); box(teak, x0 - .25, x1 + .25, y0 + h, y0 + h + .16, -b - .25, b + .25);
        const n = Math.round(l / 1.15); for (const sd of [-1, 1]) { box(teak, x0 - .04, x1 + .04, y0, y0 + .3, sd * b - .05, sd * b + .05, 1); for (let k = 0; k <= n; k++) { const x = x0 + k * l / n; box(teak, x - .06, x + .06, y0 + .3, y0 + h, sd * b - .04, sd * b + .04, 1); }
          for (let k = 0; k < n; k++) M(new THREE.CylinderGeometry(.17, .17, .1, 12).rotateX(Math.PI / 2).translate(x0 + (k + .5) * l / n, y0 + h * .66, sd * b), k % 3 === 1 ? gold : yard, 2); }
        for (const x of [x0, x1]) box(teak, x - .05, x + .05, y0, y0 + h - .15, -.42, .42, 1); return y0 + h + .16; };
      const boot = (x, y, z, l = 3.3) => { const o = M(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(l, .95, .95).translate(x, y + 1, z), white, 1); o.material.side = THREE.DoubleSide;
        M(new THREE.TorusGeometry(1, .035, 5, 24).rotateX(Math.PI / 2).scale(l, 1.6, .95).translate(x, y + 1, z), teak, 1); for (const d of [-1.6, 0, 1.6]) box(teak, x + d - .12, x + d + .12, y + .72, y + .8, z - .78, z + .78, 2); for (const d of [-1.5, 1.5]) box(teak, x + d - .1, x + d + .1, y - .06, y + .35, z - .7, z + .7, 1); };
      const hd = haus(3.5, 10.5, 2.1, 2.15), ha = haus(-21, -14.6 - 1.2, 2.3, 1.8); for (const z of [-1.15, 1.15]) boot(7, hd, z); boot(-6.5, haus(-9.6, -3.4, 1.7, 1.9), 0, 3);
      { const y = deckY(20.5); box(teak, 19.3, 21.7, y - .1, y + .55, -1.2, 1.2, 1); box(yard, 19.2, 21.8, y + .55, y + .62, -1.3, 1.3, 1);                                // Ladeluke
        const y2 = deckY(-23.4); box(teak, -24.3, -22.5, y2 - .1, y2 + .6, -.8, .8, 1); for (const z of [-.42, .42]) M(new THREE.BoxGeometry(1.7, .06, .95).rotateX(Math.sign(z) * .5).translate(-23.4, y2 + .82, z), yard, 1); }   // Oberlicht der Kajüte
      // Steuerrad mit zehn Speichen auf der Poop, dahinter der Kasten der Ruderanlage; Gangspill auf der Back
      { const x = -27, y = deckY(x) + 1.05; M(new THREE.TorusGeometry(.72, .055, 6, 28).rotateY(Math.PI / 2).translate(x, y, 0), teak, 1); M(new THREE.TorusGeometry(.5, .03, 5, 24).rotateY(Math.PI / 2).translate(x + .02, y, 0), gold, 2);
        for (let k = 0; k < 5; k++) M(new THREE.CylinderGeometry(.03, .03, 2, 5).rotateX(k * Math.PI / 5).translate(x, y, 0), teak, 1); M(new THREE.CylinderGeometry(.14, .14, .3, 10).rotateZ(Math.PI / 2).translate(x, y, 0), gold, 1);
        box(teak, x - 1.7, x - .25, y - 1.1, y + .1, -.5, .5, 1); box(white, x - 1.8, x - .2, y + .1, y + .2, -.6, .6, 1);
        const c = 27.5, yc = deckY(c); M(new THREE.LatheGeometry([[.6, 0], [.6, .12], [.34, .25], [.28, .75], [.5, .95], [.5, 1.15], [0, 1.2]].map(([r, h]) => new THREE.Vector2(r, h)), 14).translate(c, yc, 0), teak, 1); }
      // Handlauf aus Teak auf dem Schanzkleid und weiße Reling auf Back und Poop
      const kante = (x, dw = 0) => { let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (pt(m, 1)[0] < x) lo = m; else hi = m; } return [x, top(x), pt(lo, 1)[2] + dw]; };
      { const st = [], stab = (A, B, r, m, lv) => { const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), l = d.length(); const o = new THREE.CylinderGeometry(r, r, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); M(o, m, lv); };
        for (const sd of [-1, 1]) { let v = null; for (let x = -32; x <= 33.01; x += 65 / 40) { const [a, y, w] = kante(x, -.06), p = [a, y + .05, sd * w]; if (v) stab(v, p, .1, teak, 1); v = p; }
          for (const [x0, x1] of [[-32, -19], [23, 33]]) { v = null; for (let x = x0; x <= x1 + .01; x += (x1 - x0) / 9) { const [a, y, w] = kante(x, -.12); st.push([a, y + .55, sd * w]); const p = [a, y + 1.08, sd * w]; if (v) for (const d of [0, .5]) stab([v[0], v[1] - d, v[2]], [p[0], p[1] - d, p[2]], .03, white, 1); v = p; } } }
        inst(new THREE.CylinderGeometry(.035, .035, 1.08, 5), white, st, 1); }
      // Masten (leicht nach achtern geneigt), Marse, Saling, Rahen
      const ropes = [], rat = [], MAST = [[14.5, 39, .95, 6], [.5, 44.5, 1, 6], [-14, 33, .78, 5]];
      const tilt = .045, mp = (mx, y) => [mx - tilt * y, y];
      for (const [mx, H, sc, ny] of MAST) { const y0 = deckY(mx), L1 = .43 * H, L2 = .72 * H, mq = new THREE.Group(); mq.rotation.z = tilt; mq.position.set(mx, y0, 0); g.add(mq);
        const MM = (geo, m, lv = 0) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; if (lv) o.userData.lv = lv; mq.add(o); return o; };
        MM(new THREE.CylinderGeometry(.5 * sc, .42 * sc + .1, L1 + .5, 10).translate(0, (L1 + .5) / 2, 0), mast);
        MM(new THREE.CylinderGeometry(.3 * sc, .38 * sc, L2 - L1 + 3, 8).translate(0, L1 + (L2 - L1 + 3) / 2 - 1.6, 0), spiere);
        MM(new THREE.CylinderGeometry(.14, .26 * sc, H - L2 + 2.5, 6).translate(0, L2 + (H - L2 + 2.5) / 2 - 1.5, 0), spiere);
        MM(new THREE.BoxGeometry(4.2 * sc, .28, 5 * sc).translate(-.4, L1 - .3, 0), teak); MM(new THREE.BoxGeometry(1.3, .2, 3.4 * sc).translate(0, L2 - .3, 0), teak, 1);
        MM(new THREE.SphereGeometry(.26, 8, 6).translate(0, H + 1, 0), gold, 1);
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
      const BX = 31.5, BY = deckY(31.5) + .4, BA = .32, bow = l => [BX + Math.cos(BA) * l, BY + Math.sin(BA) * l, 0];
      M(new THREE.CylinderGeometry(.44, .52, 11, 12).rotateZ(-Math.PI / 2 + BA).translate(...bow(3.6)), mast); M(new THREE.CylinderGeometry(.13, .27, 13, 8).rotateZ(-Math.PI / 2 + BA).translate(...bow(11.6)).translate(0, .5, 0), spiere); M(new THREE.CylinderGeometry(.56, .56, .35, 12).rotateZ(-Math.PI / 2 + BA).translate(...bow(8.9)), mast, 1);
      M(new THREE.CylinderGeometry(.05, .08, 4, 5).translate(...bow(12)).translate(0, -1.4, 0), mast, 1);          // Stampfstock
      const head = (mx, f, H) => { const [x, y] = mp(mx, f * H); return [x, deckY(mx) + y, 0]; };
      ropes.push([head(14.5, .43, 39), bow(1)], [head(14.5, .72, 39), bow(9)], [head(14.5, .9, 39), bow(15.5)], [bow(15.5), bow(12).map((v, i) => i === 1 ? v - 3.4 : v)], [bow(12).map((v, i) => i === 1 ? v - 3.4 : v), [BX - .5, BY - 2.5, 0]]);
      ropes.push([head(.5, .43, 44.5), [14.5, deckY(14.5) + 1, 0]], [head(.5, .72, 44.5), head(14.5, .43, 39)], [head(.5, .9, 44.5), head(14.5, .72, 39)], [head(.5, 1, 44.5), head(14.5, 1, 39)]);
      ropes.push([head(-14, .43, 33), [.5, deckY(.5) + 1, 0]], [head(-14, .72, 33), head(.5, .43, 44.5)], [head(-14, 1, 33), head(.5, .72, 44.5)]);
      // Galion nach Fotos: scharfer schwarzer Vorsteven, der im Bogen bis unter den Bugspriet auslädt, darauf das goldene Schnitzwerk und vorn Nannie mit dem Pferdeschweif
      const TX = 36.9, TY = WL + 4.75, kurve = P => x => { let k = 0; while (k < P.length - 2 && x > P[k + 1][0]) k++; const [x0, y0] = P[k], [x1, y1] = P[k + 1], f = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); return y0 + (y1 - y0) * f; };
      const glatt = (f, d = .7) => x => (f(x - d) + 2 * f(x - d / 2) + 2 * f(x) + 2 * f(x + d / 2) + f(x + d)) / 8;
      const unten = glatt(kurve([[29.4, WL + .15], [31.6, WL + .75], [33.6, WL + 1.7], [35.2, WL + 2.9], [TX, TY - .5], [TX + 1, TY]])), oben = glatt(kurve([[29, WL + 5.2], [32.5, WL + 5.35], [TX, TY + .75], [TX + 1, TY + .8]]), .5);
      const rumpfZ = (x, y) => { let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (pt(m, tAtY(m, y))[0] < x) lo = m; else hi = m; } return hi > .999 ? 0 : pt(lo, tAtY(lo, y))[2]; };
      const an = {}, dicke = (x, y) => { const k = Math.floor(y * 20), an0 = i => an[i] ??= rumpfZ(30, i / 20) * .97, d0 = an0(k) + (an0(k + 1) - an0(k)) * (y * 20 - k); return x < 30 ? d0 * .94 : .2 + (d0 - .2) * Math.max(0, (TX - .3 - x) / (TX - 30.3)) ** 1.35; };   // wächst glatt aus dem Rumpf heraus
      const haut = (x, y) => Math.max(rumpfZ(x, y), dicke(x, y));
      const netzAus = (n, m, f, mat, lv, uv) => { for (const sd of [-1, 1]) { const P = [], U = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [x, y, z] = f(i / n, j / m); P.push(x, y, sd * z); U.push(uv && sd < 0 ? 1 - i / n : i / n, j / m); }
          for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; if (sd > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, b, a + 1, b + 1); }
          const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); M(geo, mat, lv); } };
      netzAus(36, 10, (u, v) => { const x = 29.4 + (TX + .1 - 29.4) * u, y = unten(x) + (oben(x) - unten(x)) * v; return [x, y, dicke(x, y)]; }, black, 0);
      { const P = [], I = [], n = 36; for (const f of [unten, oben]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const x = 29.4 + (TX + .1 - 29.4) * i / n, y = f(x), d = dicke(x, y); P.push(x, y, d, x, y, -d); } for (let i = 0; i < n; i++) { const a = o + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
        const o = P.length / 3; P.push(TX + .1, unten(TX + .1), dicke(TX, TY), TX + .1, unten(TX + .1), -dicke(TX, TY), TX + .1, oben(TX + .1), dicke(TX, TY), TX + .1, oben(TX + .1), -dicke(TX, TY)); I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); M(geo, black); }
      const bild = f => { const t = new THREE.TextureLoader().load(new URL("modelle/" + f, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; dispose.push(t); return t; }, zier = lit("#FFFFFF", .5, bild("bugzier.webp")); zier.emissiveMap = zier.map;
      const zo = glatt(kurve([[26.8, WL + 2.75], [29.8, WL + 2.95], [31.4, WL + 3.15], [33.6, WL + 3.65], [35.2, WL + 4.4], [TX, TY + .52], [TX + 1, TY + .9]]), .5), zu = glatt(kurve([[26.8, WL + 1.75], [29.8, WL + 2.0], [31.4, WL + 2.15], [33.6, WL + 2.6], [35.2, WL + 3.35], [TX, TY - .38], [TX + 1, TY]]), .5);
      netzAus(40, 5, (u, v) => { const x = 26.8 + (TX - 26.8) * u, y = zu(x) + (zo(x) - zu(x)) * v; return [x, y, haut(x, y) + .085]; }, zier, 0);
      // Namenszug am Bug in goldenem Rahmen mit Rautenband, an beiden Seiten lesbar; Goldzweige am Heck
      const zug = rep(canvasTex(1024, 96, c => { c.fillStyle = "#17191C"; c.fillRect(0, 0, 1024, 96); c.strokeStyle = c.fillStyle = "#E2B83A"; c.lineWidth = 4; c.beginPath(); c.moveTo(250, 48); c.lineTo(290, 14); c.lineTo(734, 14); c.lineTo(774, 48); c.lineTo(734, 82); c.lineTo(290, 82); c.closePath(); c.stroke();
        c.font = "bold 54px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("C U T T Y   S A R K", 512, 50, 400); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = 512 + s * (300 + k * 56); c.beginPath(); c.moveTo(x - 26, 48); c.lineTo(x, 36); c.lineTo(x + 26, 48); c.lineTo(x, 60); c.closePath(); c.stroke(); } c.fillRect(0, 46, 100, 4); c.fillRect(924, 46, 100, 4); })), zugM = lit("#FFFFFF", .5, zug); zugM.emissiveMap = zug;
      netzAus(20, 2, (u, v) => { const x = 24.6 + 8 * u, y = top(x) - 1.12 + .74 * v; return [x, y, haut(x, y) + .05]; }, zugM, 0, true);
      { const geoU = o => { for (let i = 0; i < o.count; i++) o.setX(i, o.getX(i) * .285); }; const vor = g.children.length; netzAus(16, 3, (u, v) => { const x = -31.6 + 7.4 * u, y = top(x) - 2.75 + 1.15 * v; return [x, y, haut(x, y) + .05]; }, zier, 1); g.children.slice(vor).forEach(o => geoU(o.geometry.attributes.uv)); }
      { const geo = netz && netz("cuttysark"); if (geo) { const m = lit("#FFFFFF", .45); m.vertexColors = true; const o = M(geo, m); o.userData.netz = true; o.position.set(TX - .15, TY + .12, 0); } }
      for (const d of [0, .7]) ropes.push([[33.2, WL + 1.7 - d * .5, 0], bow(8.9 + d * 8)]);                                                                              // Wasserstage
      const name = canvasTex(512, 128, c => { c.fillStyle = "#17191C"; c.fillRect(0, 0, 512, 128); c.fillStyle = "#E2B83A"; c.font = "bold 62px Georgia, serif"; c.textAlign = "center"; c.fillText("CUTTY SARK", 256, 64); c.font = "bold 34px Georgia, serif"; c.fillText("LONDON", 256, 112); }); dispose.push(name);
      { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .85), (() => { const m = lit("#FFFFFF", .5, name); m.emissiveMap = name; return m; })()); const tq = tAtY(0, top(xs(1)) - 1.5), y = pt(0, tq)[1], x = pt(0, tAtY(0, y + .45))[0]; p.position.set(x - .05, y, 0); p.rotation.y = -Math.PI / 2; p.rotation.x = 0; p.userData.lv = 1; g.add(p); }
      // gläsernes „Meer“ um das Schiff: wölbt sich ab der Wasserlinie nach außen, endet an einer überstehenden Kante, darunter steht eine senkrechte Glaswand. Der Kupferrumpf scheint durch.
      const stahl = [];
      { const NG = 22, ring = []; for (let i = 0; i <= NG; i++) { const s = i / NG, [x, , w] = pt(s, tAtY(s, WL)); ring.push([x, w]); } for (let i = NG; i >= 0; i--) ring.push([ring[i][0], -ring[i][1]]);
        const n = ring.length, nr = ring.map(([x, z], k) => { const a = ring[(k + n - 1) % n], b = ring[(k + 1) % n]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; return nx * x + nz * z < 0 ? [-nx, -nz] : [nx, nz]; });
        const Q = [[0, WL + .04], [2.2, WL - .02], [4.5, WL - .42], [6.6, WL - 1.2]], P = (k, j) => { k = (k + n) % n; return [ring[k][0] + nr[k][0] * Q[j][0], Q[j][1], ring[k][1] + nr[k][1] * Q[j][0]]; };
        // Dreiecksfelder wie in echt: jede zweite Reihe um ein halbes Feld versetzt
        const R = (k, j) => { if (!(j % 2)) return P(k, j); const a = P(k, j), b = P(k + 1, j); return a.map((v, i) => (v + b[i]) / 2); }, V = [], W = [];
        for (let k = 0; k < n; k++) { for (let j = 0; j < 3; j++) { const a = R(k, j), b = R(k + 1, j), c = R(k, j + 1), d = R(k + 1, j + 1); if (j % 2) V.push(...a, ...b, ...d, ...a, ...d, ...c); else V.push(...a, ...b, ...c, ...b, ...d, ...c);
            stahl.push([a, c], j % 2 ? [a, d] : [b, c], [c, d]); }
          const a = R(k, 3), b = R(k + 1, 3), e = v => [v[0] * .985, v[1], v[2] * .955], u = v => [v[0] * .985, -1, v[2] * .955]; W.push(...e(a), ...e(b), ...u(a), ...e(b), ...u(b), ...u(a)); stahl.push([e(a), u(a)]); }
        const geoV = v => { const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); o.computeVertexNormals(); return o; };
        const glas = (col, op) => { const m = new THREE.MeshPhongMaterial({ color: col, specular: "#E8F2FA", shininess: 60, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, emissive: C("#FFD9A0"), emissiveIntensity: 0 }); glowing.push([m, .16]); return m; };
        const o = new THREE.Mesh(geoV(V), glas("#7FA9C4", .56)); o.renderOrder = 2; g.add(o); const w = new THREE.Mesh(geoV(W), glas("#2F4A5E", .7)); w.renderOrder = 1; g.add(w); }
      // Tauwerk als Linien (scharf auf jede Entfernung); erscheint erst, wenn das Schiff fertig ist
      const rig = new THREE.Group(), seg = (list, col) => { const P = []; list.forEach(([a, b]) => P.push(...a, ...b)); const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: col })); };
      rig.add(seg(ropes, "#2B2723"), seg(stahl, "#C9D2D8")); if (!lite) { const r = seg(rat, "#3A342C"); r.userData.lv = 2; rig.add(r); } g.add(rig);
      g.userData.spin = rig; g.userData.speed = 0; g.userData.top = 53;   // spin: bleibt beim Verschweißen einzeln (dreht sich nicht, speed 0)
      g.userData.tick = () => { const st = g.userData.site; rig.visible = !st || st.p >= .97; };
      return g;
    },

    // ---------- Greenwich Market (1831): Eingangshaus am College Approach und Markthalle mit Glasdach ----------
    // lokal +x die Halle entlang nach Süden, ±z zu den Ladenzeilen; Eingangshaus x −43,2 bis −34, Halle x −30 bis 28, 19 m breit. Nach freien Fotos (Geograph/Commons).
    greenwichmarket() {
      const g = new THREE.Group(), { M, box, cyl, inst } = helper(g);
      const putz = lit("#EFD9B4", .45), creme = lit("#F6EAD2", .5), sockel = L("#2B2B2D"), dach = L("#7C8388"), rahmen = lit("#F4F1E8", .3), glasF = L("#46545E"), innen = L("#CDB68F"), blau = lit("#27407F", .3, null, 0, "#5A78C8"), stein = L("#A9A59B"), tuer = L("#1F2A2C");
      // Eingangshaus: Durchgang in der Mitte offen (Straße bis Halle), links und rechts Podeste mit Säulenreihen, darüber ein Geschoss
      const X0 = -43.2, X1 = -34, ZB = 8.7, D = 4.4, H1 = 4.7, H2 = 9.4;
      for (const sd of [-1, 1]) { const z = (a, b) => [Math.min(sd * a, sd * b), Math.max(sd * a, sd * b)]; box(putz, X0, X1, -1.4, H1, ...z(D, ZB)); box(sockel, X0 - .06, X1 + .06, -1.4, .55, ...z(D + .02, ZB + .06));
        box(stein, X0 + .1, X1 - .1, -1.4, .28, ...z(1.75, D));                                                                          // Podest
        // Seitentür mit Rundbogenfenster
        for (const [x, w] of [[X0, -1], [X1, 1]]) { const zc = sd * 6.6; box(tuer, x - .12, x + .12, -.4, 2.5, zc - .75, zc + .75); M(new THREE.CylinderGeometry(.95, .95, .14, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 2.75, zc), glasF); 
          M(new THREE.TorusGeometry(1.03, .1, 6, 18, Math.PI).rotateY(Math.PI / 2).translate(x + w * .1, 2.75, zc), creme, 1); for (const a of [.6, 1.05, 1.57, 2.09, 2.54]) M(new THREE.BoxGeometry(.05, .95, .05).translate(0, .47, 0).rotateX(a - Math.PI / 2).translate(x + w * .1, 2.75, zc), rahmen, 2); box(creme, x - .1, x + .1, 2.6, 2.75, zc - 1.1, zc + 1.1, 1); } }
      box(putz, X0, X1, H1, H2, -ZB, ZB); box(creme, X0 - .3, X1 + .3, H2, H2 + .28, -ZB - .25, ZB + .25); box(putz, X0 + .1, X1 - .1, H2 + .28, H2 + 1, -ZB + .1, ZB - .1); box(dach, X0 + .5, X1 - .5, H2 + 1, H2 + 1.12, -ZB + .5, ZB - .5);
      // Mittelrisalit mit Portikus zur Straße: Gebälk mit Namen auf vier toskanischen Säulen
      box(putz, X0 - .7, X0, H1 + .9, H2 - .02, -D - .5, D + .5); box(creme, X0 - 1, X0, H2, H2 + .3, -D - .75, D + .75); box(putz, X0 - .6, X0, H2 + .3, H2 + 1.05, -D - .4, D + .4);
      box(creme, X0 - 1.05, X0 + .1, H1 - .75, H1 + .72, -D - .75, D + .75); box(creme, X0 - 1.3, X0, H1 + .72, H1 + .92, -D - 1, D + 1);
      const saeule = (x, z, h, r = .33) => { cyl(sockel, x, -1.2, .55, z, r + .08); cyl(creme, x, .55, h - .32, z, r, r * .86, 16); cyl(creme, x, h - .32, h - .16, z, r * 1.18, r * 1.25, 16, 1); box(creme, x - r * 1.3, x + r * 1.3, h - .16, h, z - r * 1.3, z + r * 1.3, 1); };
      for (const z of [-4.35, -1.85, 1.85, 4.35]) saeule(X0 - .55, z, H1 - .75); for (let x = X0 + 2; x < X1 - .5; x += 2.2) for (const z of [-2.1, 2.1]) saeule(x, z, H1, .24);
      const tafel = (w, h, f, m = .5) => { const t = canvasTex(Math.round(w * 96), Math.round(h * 96), f); t.anisotropy = 8; dispose.push(t); const k = lit("#FFFFFF", m, t); k.emissiveMap = t; return k; };
      const schrift = (c, w, h, txt, px, y, farbe = "#2A2A2C", ab = 0) => { c.fillStyle = farbe; c.font = `600 ${px}px Georgia, serif`; c.textAlign = "center"; c.textBaseline = "middle"; if (ab) c.letterSpacing = ab + "px"; c.fillText(txt, w / 2, y, w * .95); };
      { const m = tafel(8.6, 1.3, c => { c.fillStyle = "#F6EAD2"; c.fillRect(0, 0, 826, 125); schrift(c, 826, 125, "GREENWICH MARKET", 52, 46, "#33302C", 9); schrift(c, 826, 125, "ERECTED   MDCCCXXXI", 19, 98, "#33302C", 3); }); M(new THREE.PlaneGeometry(8.6, 1.3).rotateY(-Math.PI / 2).translate(X0 - 1.14, H1 - .01, 0), m); }
      // Innen über dem Durchgang steht der Spruch der Markthändler (Sprüche 11,1)
      { const m = tafel(9, .95, c => { c.fillStyle = "#F3EBDA"; c.fillRect(0, 0, 864, 91); schrift(c, 864, 91, "A FALSE BALANCE IS ABOMINATION TO THE LORD", 27, 27, "#2D3F6B", 2); schrift(c, 864, 91, "BUT A JUST WEIGHT IS HIS DELIGHT", 27, 64, "#2D3F6B", 2); }); M(new THREE.PlaneGeometry(9, .95).rotateY(Math.PI / 2).translate(X1 + .06, H1 + .75, 0), m, 1); }
      // Schiebefenster im Obergeschoss: drei über dem Portikus, je eins außen mit Verdachung
      const fenster = (x, w, z, y, b = 1.15, h = 2.2, dachl = false) => { box(rahmen, x - .08, x + .08, y - .08, y + h + .08, z - b / 2 - .08, z + b / 2 + .08); box(glasF, x + (w < 0 ? -.13 : .06), x + (w < 0 ? -.06 : .13), y, y + h, z - b / 2, z + b / 2);
        const xs = x + w * .15; for (const f of [1 / 3, 2 / 3]) box(rahmen, xs - .02, xs + .02, y, y + h, z - b / 2 + b * f - .025, z - b / 2 + b * f + .025, 2); for (const f of [.17, .34, .5, .67, .84]) box(rahmen, xs - .02, xs + .02, y + h * f - (f === .5 ? .05 : .025), y + h * f + (f === .5 ? .05 : .025), z - b / 2, z + b / 2, 2);
        box(creme, x - .2, x + .2, y - .2, y - .08, z - b / 2 - .2, z + b / 2 + .2, 1); if (dachl) box(creme, x - .28, x + .28, y + h + .25, y + h + .42, z - b / 2 - .3, z + b / 2 + .3, 1); };
      for (const z of [-2.9, 0, 2.9]) fenster(X0 - .7, -1, z, 6.1); for (const z of [-6.8, 6.8]) { fenster(X0, -1, z, 6.1, 1.15, 2.2, true); fenster(X1, 1, z, 6.1, 1.1, 2); } for (const z of [-2.4, 0, 2.4]) fenster(X1, 1, z, 6.5, 1.1, 1.8);
      // Blumenampeln und zwei Union Jacks am Portikus
      const gruen = L("#3F7A35"), korb = [], blueten = []; for (const z of [-3.1, 3.1]) { M(new THREE.SphereGeometry(.42, 10, 7).scale(1, .8, 1).translate(X0 - .55, 3.05, z), gruen, 1); M(new THREE.CylinderGeometry(.015, .015, .8, 4).translate(X0 - .55, 3.6, z), sockel, 2); for (let k = 0; k < 16; k++) { const a = k * 2.4, h = .1 + .25 * hash(k + z); blueten.push([X0 - .55 + Math.cos(a) * .4, 2.95 + h, z + Math.sin(a) * .4]); } }
      inst(new THREE.IcosahedronGeometry(.09, 0), L("#C2417C"), blueten, 2);
      const jack = canvasTex(192, 96, c => { c.fillStyle = "#1F3A7A"; c.fillRect(0, 0, 192, 96); const x = (w, f) => { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(192, 96); c.moveTo(192, 0); c.lineTo(0, 96); c.stroke(); }; x(20, "#F5F5F2"); x(7, "#C8202F"); c.fillStyle = "#F5F5F2"; c.fillRect(80, 0, 32, 96); c.fillRect(0, 32, 192, 32); c.fillStyle = "#C8202F"; c.fillRect(86, 0, 20, 96); c.fillRect(0, 38, 192, 20); }); dispose.push(jack);
      const jackM = new THREE.MeshLambertMaterial({ map: jack, side: THREE.DoubleSide }); for (const z of [-1.85, 1.85]) M(new THREE.PlaneGeometry(1.5, .8).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).translate(X0 - .98, 3, z), jackM, 1);

      // ---------- Halle: dunkelblaue Eisenstützen und Fachwerkbinder, Dach in Streifen aus Glas und Wellblech ----------
      const A = -30, B = 28, NB = 11, ZS = 7.3, ZT = 9.5, YE = 4.9, YF = 8.3, yD = z => YF - (YF - YE) * Math.abs(z) / ZT, stab = (a, b, r = .06, m = blau, lv = 0) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); M(new THREE.BoxGeometry(r * 2, l, r * 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), m, lv); };
      const pf = rep(canvasTex(128, 128, c => { c.fillStyle = "#77736B"; c.fillRect(0, 0, 128, 128); for (let r = 0; r < 8; r++) for (let k = -1; k < 6; k++) { c.fillStyle = ["#8E8A81", "#98938A", "#837F77", "#A09B91"][(r * 3 + k * 5 + 20) % 4]; c.fillRect(k * 24 + (r % 2) * 12 + 1, r * 16 + 1, 22, 14); } }));
      const boden = lit("#FFFFFF", .32, pf, 2); boden.color.setScalar(1.7); boden.emissiveMap = pf; box(boden, X1 - .4, B + 1, -.6, .17, -ZT - .3, ZT + .3);
      for (let i = 0; i <= NB; i++) { const x = A + (B - A) * i / NB, yb = yD(ZS) - .35; for (const sd of [-1, 1]) { cyl(sockel, x, .1, .8, sd * ZS, .2, .17, 10); cyl(blau, x, .8, yb, sd * ZS, .11, .11, 10); stab([x, yD(ZT) - .19, sd * ZT], [x, YF - .19, 0], .09); stab([x, yb - .9, sd * ZS], [x, yD(ZS - 1.3) - .15, sd * (ZS - 1.3)], .045, blau, 1);
          const kn = [ZS, 4.9, 2.45, 0]; for (let k = 0; k < 3; k++) { const a = kn[k], b = kn[k + 1]; stab([x, yb, sd * b], [x, yD(b) - .15, sd * b], .04, blau, 1); stab([x, yb, sd * a], [x, yD(b) - .15, sd * b], .04, blau, 1); } } stab([x, yb, -ZS], [x, yb, ZS], .07); }
      for (const z of [-ZS, -4.9, -2.45, 2.45, 4.9, ZS]) stab([A, yD(z) - .14, z], [B, yD(z) - .14, z], .05, blau, 1);
      // Dachbahnen je Seite: First Glas, dunkler Streifen, Glas, Wellblech an der Traufe
      const scheibe = rep(canvasTex(64, 64, c => { c.clearRect(0, 0, 64, 64); c.fillStyle = "rgba(214,232,240,.42)"; c.fillRect(0, 0, 64, 64); c.fillStyle = "rgba(236,240,240,1)"; c.fillRect(0, 0, 5, 64); c.fillRect(32, 0, 3, 64); c.fillRect(0, 0, 64, 3); })), glasD = new THREE.MeshLambertMaterial({ map: scheibe, transparent: true, side: THREE.DoubleSide, depthWrite: false, emissive: C("#FFD9A0"), emissiveIntensity: 0 }); glowing.push([glasD, .3]);
      const blech = lit("#8C9297", .1); blech.side = THREE.DoubleSide;
      for (const sd of [-1, 1]) for (const [f0, f1, gl] of [[0, .4, 1], [.4, .55, 0], [.55, .84, 1], [.84, 1.04, 0]]) { const z0 = f0 * ZT, z1 = f1 * ZT, P = [[A - .4, yD(z0), sd * z0], [B + .4, yD(z0), sd * z0], [A - .4, yD(z1), sd * z1], [B + .4, yD(z1), sd * z1]], geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(P.flat(), 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 48, 0, 0, (z1 - z0) / 1.3, 48, (z1 - z0) / 1.3], 2)); geo.setIndex(sd > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]); geo.computeVertexNormals(); const o = M(geo, gl ? glasD : blech); if (gl) { o.castShadow = false; o.renderOrder = 2; } }
      box(blau, A - .4, B + .4, YF - .02, YF + .16, -.18, .18);
      // Giebel im Süden: verglast mit blauem Rahmen und Schriftband
      for (const x of [A - .3, B + .3]) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([x, YE, -ZT, x, YE, ZT, x, YF - .1, 0], 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 14, 0, 7, 2.6], 2)); geo.computeVertexNormals(); const o = M(geo, glasD); o.castShadow = false; o.renderOrder = 2; stab([x, YE, -ZT], [x, YE, ZT], .1); for (const sd of [-1, 1]) stab([x, YE, sd * ZT], [x, YF, 0], .11); for (const z of [-4.7, 0, 4.7]) stab([x, YE, z], [x, yD(z), z], .05, blau, 1); }
      { const m = tafel(7, .8, c => { c.fillStyle = "#F5F2E8"; c.fillRect(0, 0, 672, 77); c.strokeStyle = "#27407F"; c.lineWidth = 6; c.strokeRect(4, 4, 664, 69); schrift(c, 672, 77, "GREENWICH MARKET", 42, 40, "#27407F", 5); }); M(new THREE.PlaneGeometry(7, .8).rotateY(Math.PI / 2).translate(B + .55, YE + .02, 0), m); M(new THREE.PlaneGeometry(7, .8).rotateY(-Math.PI / 2).translate(A - .55, YE + .02, 0), m, 1); }

      // ---------- Leben: Stände mit gestreiften Markisen, Waren, Kleiderständer, roter Imbisswagen, Wimpel, Herzen, Lichterketten ----------
      const bunt = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: C("#FFE2B0"), emissiveIntensity: 0 }); glowing.push([bunt, .5]);
      bunt.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;"); }; bunt.color.setScalar(1.3); bunt.userData.eigen = "bunt"; bunt.customProgramCacheKey = () => "bunt";   // nachts leuchtet jede Farbe in ihrem Ton
      const BP = [], BC = [], tri = (a, b, c, col) => { BP.push(...a, ...b, ...c); const k = C(col); for (let i = 0; i < 3; i++) BC.push(k.r, k.g, k.b); }, vier = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
      const quader = (x, y, z, a, h, b, col) => { const q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [x + i / 2, z + j / 2]); for (let k = 0; k < 4; k++) { const p = q[k], n = q[(k + 1) % 4]; vier([n[0], y, n[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [n[0], y + h, n[1]], col); } vier(...[3, 2, 1, 0].map(k => [q[k][0], y + h, q[k][1]]), col); };
      const TUCH = ["#B3261E", "#1F5F8B", "#2E7D4F", "#D98E04", "#6A3D8A", "#C2417C", "#2A8C8C", "#A34A28"], WARE = ["#E2574C", "#F2B134", "#4E9F5B", "#4A7FC1", "#F4EBDD", "#8D5A3B", "#D96C9E", "#7FB7BE", "#E88D3A"], pf4 = [];
      let nr = 0; const stand = (x, z, sd) => { const h = hash(++nr), t1 = TUCH[nr % 8], y = .17, L2 = 2.5, T = 1.15; quader(x, y, z, L2, .86, T, t1); quader(x, y + .86, z, L2 + .06, .05, T + .06, "#E9DEC8");
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pf4.push([x + a * L2 / 2, y + 1.22, z + b * (T / 2 + .25)]);
        for (let k = 0; k < 8; k++) { const a = x - L2 / 2 - .1 + (L2 + .2) * k / 8, b = a + (L2 + .2) / 8, col = k % 2 ? "#F4F0E6" : t1, yo = y + 2.62, zu = T / 2 + .55; vier([a, yo, z], [b, yo, z], [b, yo - .45, z + zu], [a, yo - .45, z + zu], col); vier([a, yo - .45, z - zu], [b, yo - .45, z - zu], [b, yo, z], [a, yo, z], col); for (const s of [-1, 1]) vier([a, yo - .45, z + s * zu], [b, yo - .45, z + s * zu], [b, yo - .63, z + s * zu], [a, yo - .63, z + s * zu], col); }
        const art = nr % 3; if (art === 0) for (let k = 0; k < 7; k++) { const a = x - 1.05 + k * .35, c = WARE[(k * 5 + nr) % 9]; vier([a - .13, y + 1.25, z + sd * .62], [a + .13, y + 1.25, z + sd * .62], [a + .13, y + 1.95, z + sd * .62], [a - .13, y + 1.95, z + sd * .62], c); for (const s of [-1, 1]) tri([a + s * .13, y + 1.95, z + sd * .62], [a + s * .24, y + 1.68, z + sd * .62], [a + s * .13, y + 1.72, z + sd * .62], c); }   // T-Shirts
        for (let k = 0; k < (art === 1 ? 15 : 9); k++) { const a = x - 1.05 + (k % 5) * .52, b = z - .36 + Math.floor(k / 5) * .36, s = art === 1 ? .28 : .2 + .2 * hash(nr * 9 + k); quader(a, y + .91, b, art === 1 ? .4 : s, art === 1 ? .12 : .12 + .28 * hash(k + nr * 3), s, WARE[Math.floor(hash(nr * 7 + k) * 9)]); } };
      for (let i = 0; i < 10; i++) { const x = A + 4.6 + i * 5.27; if (i !== 4) for (const sd of [-1, 1]) if (!(i === 8 && sd > 0)) stand(x, sd * 4.75, -sd); }
      { const x = A + 4.6 + 8 * 5.27, z = 4.9, y = .17; quader(x, y + .45, z, 4, 1.75, 1.9, "#C4201F"); quader(x, y + 2.2, z, 4.1, .16, 2, "#E9B93A"); quader(x - 2.4, y + .45, z, .9, 1, 1.7, "#C4201F"); vier([x - 2, y + 1.45, z - .85], [x - 2, y + 1.45, z + .85], [x - 2.02, y + 2.15, z + .85], [x - 2.02, y + 2.15, z - .85], "#A9C4D2");
        vier([x + 1.4, y + 1.2, z - .97], [x - 1.2, y + 1.2, z - .97], [x - 1.2, y + 2, z - .97], [x + 1.4, y + 2, z - .97], "#F7E3A8"); quader(x + .1, y + 1.12, z - 1.12, 2.8, .06, .35, "#EFE6D2"); for (const a of [-1.7, 1.3]) for (const b of [-.92, .92]) M(new THREE.CylinderGeometry(.36, .36, .2, 14).rotateX(Math.PI / 2).translate(x + a, y + .36, z + b), sockel, 1); }
      // Wimpelketten quer durch die Halle und Union-Jack-Farben am Eingang
      const WF = ["#E2413A", "#F4B63A", "#3E9E5A", "#3F78C6", "#E2659A", "#F28A2E", "#8656B0"], schnur = []; const kette = (p, q, n, hang, f) => { let v = null; for (let k = 0; k <= n; k++) { const t = k / n, y = p[1] + (q[1] - p[1]) * t - hang * 4 * t * (1 - t), c = [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]; if (v) { schnur.push([v, c]); const e = [(v[0] + c[0]) / 2, (v[1] + c[1]) / 2 - .34, (v[2] + c[2]) / 2], u = [v[0] + (c[0] - v[0]) * .12, v[1], v[2] + (c[2] - v[2]) * .12], w = [v[0] + (c[0] - v[0]) * .88, c[1], v[2] + (c[2] - v[2]) * .88]; tri(u, e, w, f[k % f.length]); } v = c; } };
      for (let i = 0; i < NB; i++) { const x = A + (B - A) * (i + .5) / NB; kette([x, 4.6, -ZS], [x, 4.6, ZS], 26, .55, WF); } kette([X0 - 1.1, 3.75, -1.6], [X0 - 1.1, 3.75, 1.6], 11, .35, ["#C8202F", "#F5F5F2", "#1F3A7A"]);
      const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(BP, 3)); bg.setAttribute("color", new THREE.Float32BufferAttribute(BC, 3)); bg.computeVertexNormals(); { const o = M(bg, bunt); o.userData.netz = true; }
      inst(new THREE.CylinderGeometry(.025, .025, 2.45, 5), L("#D9D6CC"), pf4, 1); schnur.forEach(([a, b]) => stab(a, b, .008, sockel, 2));
      const herz = new THREE.Shape(); herz.moveTo(0, -.5); herz.bezierCurveTo(-.9, .1, -.45, .7, 0, .28); herz.bezierCurveTo(.45, .7, .9, .1, 0, -.5); const hg = new THREE.ExtrudeGeometry(herz, { depth: .12, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1, curveSegments: 6 }).rotateY(Math.PI / 2), hp = [[], []];
      for (let i = 0; i < 6; i++) { const x = A + 5 + i * 9.6; hp[i % 2].push([x, 5.1, -2 + (i % 3) * 1.6, 0, .85]); hp[(i + 1) % 2].push([x + 2, 5.45, 1.9 - (i % 2) * 1.2, .5, .6]); } inst(hg, lit("#E23A86", .6, null, 0, "#E23A86"), hp[0], 1); inst(hg, lit("#3D55C4", .6, null, 0, "#3D55C4"), hp[1], 1);
      // Lichterketten (nachts) und warme Hängelampen
      const lichtA = [], lichtB = []; for (let i = 0; i <= NB; i++) { const x = A + (B - A) * i / NB; for (let k = 0; k <= 46; k++) { const z = -ZS + 2 * ZS * k / 46, y = yD(ZS) - .48; (k % 2 ? lichtA : lichtB).push([x, y - .28 * hash(i * 50 + k), z]); } }
      for (const sd of [-1, 1]) for (let k = 0; k < 110; k++) lichtB.push([A + (B - A) * k / 109, yD(ZS) - .3 - .2 * hash(k * 3 + sd), sd * (ZS + .12)]);
      inst(new THREE.OctahedronGeometry(.05, 0), lit("#E9F0FF", 1.5, null, 0, "#BFD4FF"), lichtA, 2); inst(new THREE.OctahedronGeometry(.05, 0), lit("#FFF4D8", 1.5, null, 0, "#FFE0A0"), lichtB, 2);
      const lampe = []; for (let i = 0; i < NB; i++) lampe.push([A + (B - A) * (i + .5) / NB, 5.35, 0]); inst(new THREE.SphereGeometry(.2, 10, 7), lit("#FFF1CF", 1.6, null, 0, "#FFCF80"), lampe, 1); inst(new THREE.CylinderGeometry(.012, .012, 2.8, 4), sockel, lampe.map(([x, y, z]) => [x, y + 1.5, z]), 2);
      { const x = A + 4.6 + 4 * 5.27; box(L("#4A2E1C"), x - .55, x + .55, 5.5, 6.6, -.55, .55, 1); }   // Marktuhr
      const uhr = canvasTex(96, 96, c => { c.fillStyle = "#4A2E1C"; c.fillRect(0, 0, 96, 96); c.fillStyle = "#F6F0DF"; c.beginPath(); c.arc(48, 48, 38, 0, 7); c.fill(); c.strokeStyle = "#222"; c.lineWidth = 3; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.beginPath(); c.moveTo(48 + Math.cos(a) * 29, 48 + Math.sin(a) * 29); c.lineTo(48 + Math.cos(a) * 35, 48 + Math.sin(a) * 35); c.stroke(); } c.lineWidth = 5; c.beginPath(); c.moveTo(48, 48); c.lineTo(48, 20); c.moveTo(48, 48); c.lineTo(28, 57); c.stroke(); }); dispose.push(uhr);
      { const x = A + 4.6 + 4 * 5.27, m = lit("#FFFFFF", .7, uhr); m.emissiveMap = uhr; for (const s of [-1, 1]) M(new THREE.PlaneGeometry(1, 1).rotateY(s * Math.PI / 2).translate(x + s * .57, 6.05, 0), m, 1); }
      g.userData.top = 11; g.userData.crowd = { rects: [[A, -2.6, B, 2.6, .17]], ok: () => true };
      return g;
    },

    // ---------- Old Royal Naval College (Christopher Wren, 1696–1712): King William Court und Queen Mary Court mit den Zwillingskuppeln ----------
    // Bezug: Achse Queen's House – Themse; lokal +x zeigt nach Süden die Achse entlang, ±z zu den beiden Höfen (King William +z, Queen Mary −z).
    // Je Hof 106 × 69 m Portland-Stein, zur Achse hin Kolonnade aus gekuppelten dorischen Säulen mit Balustrade, an der Nordecke der Kuppelturm:
    // Pavillon mit Säulenportikus und Giebel, Tambour mit acht Säulenpaaren, Attika mit Uhren, bleigraue Rippenkuppel, Laterne, goldene Wetterfahne (rund 50 m).
    ornc() {
      const g = new THREE.Group(), { M, box, cyl, lathe, inst, balu } = helper(g);
      const stone = lit("#EEEAE0", .55, fassade("#EEEAE0", "#4E5A63", "#FAF8F2", "rgba(150,140,120,.2)", true), 4.5), plain = lit("#EAE5D9", .5), roof = L("#7E868B"), lead = lit(BLEI, .35), dark = L("#2F3438"), gold = lit(GOLD, .6);
      const bal = []; const cols = [], colsS = [];
      for (const sd of [1, -1]) { const v = z => sd * z, V0 = 16.9, V1 = 85.9;
        // Flügel um einen Innenhof (Höhe 16 m), Pavillon an der Nordecke (19 m)
        // Fotos: das flache Bleidach liegt zurückgesetzt hinter einer Balustrade auf der Traufkante
        // Das Gelände fällt vom Hof zu den Flügeln und zur Themse um bis zu 2,5 m: Steinsockel bis in den Boden, sonst schweben die Außenseiten
        const fuss = (x0, x1, z0, z1) => box(plain, x0 - .15, x1 + .15, -4, .3, Math.min(v(z0 - .15), v(z1 + .15)), Math.max(v(z0 - .15), v(z1 + .15)));
        const wing = (x0, x1, z0, z1, h) => { fuss(x0, x1, z0, z1); box(stone, x0, x1, 0, h, Math.min(v(z0), v(z1)), Math.max(v(z0), v(z1))); box(roof, x0 + 1.6, x1 - 1.6, h, h + 1.3, Math.min(v(z0 + 1.6), v(z1 - 1.6)), Math.max(v(z0 + 1.6), v(z1 - 1.6)));
          box(plain, x0 - .3, x1 + .3, h - 1.1, h - .3, Math.min(v(z0 - .3), v(z1 + .3)), Math.max(v(z0 - .3), v(z1 + .3)), 1);
          const e = .35; for (const [a, b, c, d] of [[x0 + e, z0 + e, x1 - e, z0 + e], [x0 + e, z1 - e, x1 - e, z1 - e], [x0 + e, z0 + e, x0 + e, z1 - e], [x1 - e, z0 + e, x1 - e, z1 - e]]) bal.push(...balu(plain, a, v(b), c, v(d), h + .02, 1, .95)); };
        wing(-35, 53, 22, 35.5, 16); wing(-53, 53, 72, 85.9, 16); wing(-53, -39, 35.7, 71.8, 16.1); wing(39, 53, 35.7, 71.8, 15.9);
        // Kolonnade zur Achse: gekuppelte Säulen, Gebälk, Balustrade obenauf
        box(plain, -35, 52.7, -4, .9, Math.min(v(V0 - 1.2), v(22)), Math.max(v(V0 - 1.2), v(22)));
        for (let x = -32.5; x < 52; x += 4.1) for (const dx of [0, 1.25]) cols.push([x + dx, .9, v(V0 + .6)]);
        box(plain, -35, 52.7, 9.4, 10.8, Math.min(v(V0 - .1), v(22.1)), Math.max(v(V0 - .1), v(22.1)));
        bal.push(...balu(plain, -35, v(V0 + .1), 52.7, v(V0 + .1), 10.8));
        // Kuppelpavillon mit Portikus nach Norden (zur Themse) und zur Achse
        const px0 = -53, px1 = -35, pz0 = V0 - 1, pz1 = 35.6, cx = -44, cz = v(26.3);
        fuss(px0 + .05, px1 + .1, pz0 - .1, pz1 + .1); box(stone, px0, px1, 0, 19, Math.min(v(pz0), v(pz1)), Math.max(v(pz0), v(pz1)));
        box(plain, px0 - .4, px1 + .4, 18.2, 19.6, Math.min(v(pz0 - .4), v(pz1 + .4)), Math.max(v(pz0 - .4), v(pz1 + .4)), 1);
        for (const k of [-1.5, -.5, .5, 1.5]) for (const dz of [-.6, .6]) colsS.push([px0 - 2.2, 1, cz + v(k * 3.6 + dz)]);
        box(plain, px0 - 3.6, px0 + .2, -4, 1, cz - 8.5, cz + 8.5); box(plain, px0 - 3.7, px0 + .1, 12.4, 14.2, cz - 8.2, cz + 8.2);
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
    queenshouse(mk) {
      // Nach Fotos (Nordseite mit Hufeisentreppe, Luftbild): unten Bossenwerk, oben glatter Putz, sieben Fensterachsen, Mittelteil leicht vorgezogen,
      // oben Gesims und Balustrade mit Postamenten, flaches Bleidach mit niedrigem Walmdach in der Mitte und vier weißen Schornsteinen.
      const g = new THREE.Group(), { M, box, inst, balu } = helper(g);
      const quader = rep(canvasTex(128, 128, c => { c.fillStyle = "#EFECE3"; c.fillRect(0, 0, 128, 128); c.fillStyle = "rgba(120,110,95,.5)";
        for (let y = 0; y < 128; y += 16) c.fillRect(0, y, 128, 2); for (let y = 0; y < 128; y += 16) for (let x = (y / 16) % 2 ? 0 : 32; x < 128; x += 64) c.fillRect(x, y, 2, 16); }));
      const unten = lit("#FFFFFF", .6, quader, 3.4), oben = lit("#F3F1EA", .6), weiss = lit("#F8F6F0", .6), dach = L("#8C9397"), dk = L("#2E343A");
      const scheibe = rep(canvasTex(64, 128, c => { c.fillStyle = "#33404A"; c.fillRect(0, 0, 64, 128); c.fillStyle = "#F4F2EC"; for (let x = 0; x <= 64; x += 21) c.fillRect(x - 2, 0, 4, 128); for (let y = 0; y <= 128; y += 21) c.fillRect(0, y - 2, 64, 4); }), 2);
      const glasM = lit("#FFFFFF", .5, scheibe, 0, "#FFD9A0");
      const X = 17, Z = 18, H0 = 7, H1 = 12.6;
      box(unten, -X, X, -1.2, H0, -Z, Z); box(weiss, -X - .2, X + .2, H0, H0 + .4, -Z - .2, Z + .2, 1); box(oben, -X + .05, X - .05, H0 + .4, H1, -Z + .05, Z - .05);
      box(weiss, -X - .45, X + .45, H1, H1 + .8, -Z - .45, Z + .45);
      // Fassaden: je Seite eine Gruppe, lokal +z zeigt nach außen, x läuft an der Wand entlang
      const seite = (nx, nz, d, achsen, mitte, ohne) => { const w = new THREE.Group(); g.add(w); w.position.set(nx * d, 0, nz * d); w.rotation.y = Math.atan2(nx, nz);
        const B = (m, ...q) => { const o = box(m, ...q); g.remove(o); w.add(o); return o; };
        if (mitte) { B(unten, -6.8, 6.8, -1.2, H0, -.02, .3); B(oben, -6.8, 6.8, H0 + .4, H1, -.07, .25); }
        achsen.forEach(u => { const z0 = mitte && Math.abs(u) < 6.8 ? .3 : 0, z1 = mitte && Math.abs(u) < 6.8 ? .25 : -.05;
          B(weiss, u - .95, u + .95, 3.45, 6.75, z0, z0 + .08, 1); B(glasM, u - .75, u + .75, 3.6, 6.6, z0 + .11, z0 + .13, 1);   // Erdgeschoss
          if (ohne && ohne(u)) return;
          const rund = mitte && u === 0, top = rund ? 11.9 : 11.4;
          B(weiss, u - .95, u + .95, 8.25, top + .15, z1, z1 + .08, 1); B(glasM, u - .75, u + .75, 8.4, top, z1 + .11, z1 + .13, 1);
          if (rund) { const bo = new THREE.Mesh(new THREE.CircleGeometry(.75, 12, 0, Math.PI), glasM); bo.position.set(u, top, z1 + .13); bo.userData.lv = 1; w.add(bo);
            B(weiss, u - 1, u + 1, 7.4, 8.25, z1, z1 + .14, 1); }
          else B(weiss, u - 1.15, u + 1.15, top + .25, top + .45, z1, z1 + .2, 1); }); };
      const A7 = [-14, -9.3, -4.6, 0, 4.6, 9.3, 14], A7s = [-13.3, -8.8, -4.4, 0, 4.4, 8.8, 13.3];
      seite(-1, 0, X, A7, true); seite(1, 0, X, A7, false, u => Math.abs(u) < 7); seite(0, 1, Z, A7s); seite(0, -1, Z, A7s);
      // Loggia: Nische im Obergeschoss nach Süden, davor sechs ionische Säulen
      box(dk, X - .2, X + .02, H0 + .9, H1 - .5, -7.5, 7.5); const ion = []; for (let k = 0; k < 6; k++) ion.push([X + .9, H0 + .4, -6.5 + k * 2.6]);
      inst(new THREE.CylinderGeometry(.32, .38, 4.6, 10).translate(0, 2.3, 0), weiss, ion); inst(new THREE.BoxGeometry(.95, .3, .95).translate(0, 4.7, 0), weiss, ion, 1);
      box(weiss, X + .1, X + 1.7, H0 + .4, H0 + .65, -8, 8); box(weiss, X + .2, X + 1.6, H1 - .6, H1, -8, 8);
      // Balustrade mit Postamenten, Bleidach, niedriges Walmdach mit Laterne, vier Schornsteine
      const bal = []; for (const [a, b, c, d] of [[-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z], [-X, Z, -X, -Z]]) bal.push(...balu(weiss, a, b, c, d, H1 + .8, 1, .9));
      for (const u of [-1, 1]) for (const v of [-1, 1]) box(weiss, u * X - .45, u * X + .45, H1 + .8, H1 + 1.85, v * Z - .45, v * Z + .45, 1);
      for (const v of [-6.8, 6.8]) { box(weiss, -X - .45, -X + .45, H1 + .8, H1 + 1.85, v - .45, v + .45, 1); }
      box(dach, -X + 1, X - 1, H1 + .8, H1 + 1.1, -Z + 1, Z - 1);
      M(new THREE.ConeGeometry(9.9, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.05).translate(0, H1 + 1.1 + 1.3, 0), dach);
      M(new THREE.CylinderGeometry(1.3, 1.5, 1, 8).translate(0, H1 + 3.9, 0), lit("#C9D3D8", .3), 1);
      for (const u of [-1, 1]) for (const v of [-1, 1]) { box(weiss, u * 9.5 - .9, u * 9.5 + .9, H1 + 1.1, H1 + 4.6, v * 12.5 - .7, v * 12.5 + .7); box(weiss, u * 9.5 - 1.05, u * 9.5 + 1.05, H1 + 4.6, H1 + 4.95, v * 12.5 - .85, v * 12.5 + .85, 1); }
      // Nordterrasse (2,6 m hoch) mit Balustrade über die ganze Breite, darunter Tür mit Rundbogen; davor die Hufeisentreppe: zwei Läufe, die von der
      // Mitte nach außen schwingen und vorn unten auslaufen, mit geschwungener Balustrade
      const TH = 2.6, TX = -X - 4.6; box(oben, TX, -X - .02, -1.2, TH, -Z + .3, Z - .3); box(weiss, TX - .1, -X - .02, TH, TH + .12, -Z + .2, Z - .2, 1);
      bal.push(...balu(weiss, TX + .25, -Z + .6, TX + .25, -2.4, TH + .12, 1, .85), ...balu(weiss, TX + .25, 2.4, TX + .25, Z - .6, TH + .12, 1, .85));
      box(oben, TX - 2, TX, -1.2, TH, -2.4, 2.4); box(L("#CFCBC0"), TX - 6.2, TX - 1.9, -1.2, .05, -2.3, 2.3); box(weiss, TX - 6.6, TX - 6.2, -1.2, -.12, -2.3, 2.3, 1); box(weiss, TX - 2.1, TX, TH, TH + .12, -2.5, 2.5, 1); bal.push(...balu(weiss, TX - 1.85, -2.4, TX - 1.85, 2.4, TH + .12, 1, .85));
      box(dk, TX - 2.07, TX - 2.05, 0, 1.9, -.65, .65, 1); { const bo = new THREE.Mesh(new THREE.CircleGeometry(.65, 10, 0, Math.PI), dk); bo.position.set(TX - 2.06, 1.9, 0); bo.rotation.y = -Math.PI / 2; bo.userData.lv = 1; g.add(bo); }
      const stufe = new THREE.BoxGeometry(1, 1, 1), stufen = [], R = 3.4, xL = TX - 1;
      const cs = Math.cos(mk.rot || 0), sn = Math.sin(mk.rot || 0), welt = (x, z) => hAt(mk.x + x * cs + z * sn, mk.z - x * sn + z * cs), boden = (x, z) => welt(x, z) - welt(-26, 12);   // Boden unter (x, z), gemessen vom Vorplatz
      for (const sd of [-1, 1]) { const cx = xL - R, cz = sd * 2.4, N = 13, rail = [[], []];
        for (let k = 0; k < N; k++) { const t = (k + .5) / N, th = t * Math.PI / 2, y = TH * (1 - k / N), px = cx + R * Math.cos(th), pz = cz + sd * R * Math.sin(th);
          const o = new THREE.Mesh(stufe, weiss); o.scale.set(2.1, y + 1.2, R * Math.PI / 2 / N + .08); o.position.set(px, y / 2 - .6, pz); o.rotation.y = sd * th; o.castShadow = o.receiveShadow = true; g.add(o);
          [R - 1.1, R + 1.1].forEach((rr, i) => rail[i].push([cx + rr * Math.cos(th), y, cz + sd * rr * Math.sin(th)])); }
        // unten weiter mit Stufen, bis der Boden erreicht ist: Er liegt auf der einen Seite gut einen halben Meter tiefer
        for (let k = 0; k < 9; k++) { const y = -TH / N * k, xk = cx - (k + .5) * .34, bo = boden(xk, cz + sd * R); if (y < bo + .05) break; box(weiss, xk - .17, xk + .17, Math.min(-1.2, bo - .5), y, cz + sd * (R - 1.1) - .2, cz + sd * (R + 1.1) + .2); }
        rail.forEach(r => { for (let k = 0; k + 1 < r.length; k++) { const [a, b] = [r[k], r[k + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), o = M(new THREE.BoxGeometry(l + .05, .16, .3), weiss, 1);
            o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .85, (a[2] + b[2]) / 2); o.rotation.set(0, -Math.atan2(b[2] - a[2], b[0] - a[0]), Math.atan2(b[1] - a[1], l)); bal.push([a[0], a[1] + .4, a[2]]); } }); }
      inst(new THREE.CylinderGeometry(.09, .12, .72, 5), weiss, bal, 2);
      // Kolonnaden (1807) zu den Flügeln des Museums: offener Säulengang mit dorischen Säulen und flachem Dach, je Seite gut 40 m.
      // Die alte Straße unter den Kolonnaden liegt gut 2 m höher als der Vorplatz im Norden, darum stehen sie auf einem Sockel (KH)
      const sl = [], KH = 2.25; for (const sd of [-1, 1]) { const z0 = sd * (Z + .02), z1 = sd * (Z + 42);
        for (let z = Z + 1.6; z < Z + 42; z += 3.2) for (const x of [-2.4, 2.4]) sl.push([x, KH, sd * z]);
        box(weiss, -2.9, 2.9, KH + 4.9, KH + 5.7, Math.min(z0, z1), Math.max(z0, z1)); box(dach, -2.7, 2.7, KH + 5.7, KH + 6, Math.min(z0, z1), Math.max(z0, z1)); box(L("#CFCBC0"), -3, 3, -1.2, KH + .04, Math.min(z0, z1), Math.max(z0, z1), 1); }
      inst(new THREE.CylinderGeometry(.3, .36, 4.9, 10).translate(0, 2.45, 0), weiss, sl);
      g.userData.top = 17; g.userData.baseAt = [-26, 12]; return g;   // Höhe vom Vorplatz im Norden: Das Gelände fällt unter dem Haus um gut 2 m ab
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
      // ---- Nachbarbauten am Meridian-Hof (Ursprung = Mitte Flamsteed House; Lage aus OSM; Formen nach Sketchfab-Scan „Greenwich Observatory“ von nari4d, CC BY, und Fotos) ----
      const hRel = (x, z) => hAt(mk.x + x, mk.z + z) - hAt(mk.x, mk.z);
      const gelbTex = rep(canvasTex(128, 128, c => { c.fillStyle = "#CFC4AE"; c.fillRect(0, 0, 128, 128);
        for (let r = 0; r < 16; r++) for (let k = -1; k < 6; k++) { const v = hash(r * 17 + k * 3 + 5), x = k * 26 + (r % 2) * 13; c.fillStyle = `rgb(${150 + v * 40 | 0},${118 + v * 30 | 0},${84 + v * 22 | 0})`; c.fillRect(x + 1, r * 8 + 1, 24, 6); } }));
      const gelb = lit("#FFFFFF", .16, gelbTex, 1.6), rotZ = L("#B8573C"), ziegeldach = lit("#9A5A45", .05), schiefer = L("#5F646A");
      // Satteldach: First entlang x (ax 0) oder entlang z (ax 1), Giebel weiß eingefasst
      const sattel = (m, x0, x1, z0, z1, y, h, ax) => { const sh = new THREE.Shape(), w = ax ? x1 - x0 : z1 - z0; sh.moveTo(-w / 2 - .25, 0); sh.lineTo(w / 2 + .25, 0); sh.lineTo(0, h); sh.lineTo(-w / 2 - .25, 0);
        const L2 = ax ? z1 - z0 : x1 - x0, geo = new THREE.ExtrudeGeometry(sh, { depth: L2 + .3, bevelEnabled: false }).translate(0, 0, -(L2 + .3) / 2);
        if (!ax) geo.rotateY(Math.PI / 2); return M(geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2), m); };
      // Haus mit Erdgeschoss-/Obergeschoss-Fenstern (weiße Schiebefenster, rote Scheitrechte Bögen), Gurtgesims, Traufgesims; Nordseite = Hofseite (z0)
      const haus = (x0, x1, z0, z1, H, achsen, ohne = []) => { const b = Math.min(hRel(x0, z0), hRel(x1, z0)) - .05;
        box(gelb, x0, x1, b - 2.5, b + H, z0, z1); box(weiss, x0 - .08, x1 + .08, b + 3.55, b + 3.8, z0 - .08, z1 + .08, 1); box(weiss, x0 - .15, x1 + .15, b + H, b + H + .4, z0 - .15, z1 + .15);
        const dx = (x1 - x0) / achsen; for (let k = 0; k < achsen; k++) { const x = x0 + dx * (k + .5); if (ohne.includes(k)) continue;
          for (const [y0, y1] of [[1.1, 3.1], [4.5, 6.4]]) { if (y1 + .6 > H) continue; box(weiss, x - .62, x + .62, b + y0, b + y1, z0 - .07, z0 - .02, 1); box(glas, x - .5, x + .5, b + y0 + .1, b + y1 - .1, z0 - .1, z0 - .07, 1); box(weiss, x - .52, x + .52, b + (y0 + y1) / 2 - .03, b + (y0 + y1) / 2 + .03, z0 - .17, z0 - .13, 2);
            box(rotZ, x - .75, x + .75, b + y1, b + y1 + .4, z0 - .06, z0 - .02, 1);
            // Rückseite (Süden) gleich
            box(weiss, x - .62, x + .62, b + y0, b + y1, z1 + .02, z1 + .07, 1); box(glas, x - .5, x + .5, b + y0 + .1, b + y1 - .1, z1 + .1, z1 + .13, 1); box(rotZ, x - .75, x + .75, b + y1, b + y1 + .4, z1 + .02, z1 + .06, 1); } }
        return b; };
      // Teleskop-Galerie (Bradley-Meridian): Ziegeldach mit weißem Dachspalt
      const bG = haus(13, 28.95, 14.1, 22.5, 7.2, 6, [2]); sattel(ziegeldach, 13, 28.95, 14.1, 22.5, bG + 7.6, 3, 0);
      box(weiss, 19.6, 20.6, bG + 1, bG + 7.7, 14.02, 14.06, 1); box(L("#2A2E33"), 19.8, 20.4, bG + 1.1, bG + 7.6, 13.98, 14.02, 1); box(weiss, 19.7, 20.5, bG + 7.6, bG + 10.7, 18.2, 18.4, 1);
      // Transit House (Airys Meridiankreis): Giebel nach Norden, dunkler Spalt mit roter Linie über der Tür, durch die die Nulllinie läuft
      const MX = 32.3, bT = haus(29, 35.9, 13.7, 25.6, 7.2, 2); sattel(ziegeldach, 29, 35.9, 13.7, 25.6, bT + 7.6, 2.6, 1);
      const gS = new THREE.Shape(); gS.moveTo(-3.75, 0); gS.lineTo(3.75, 0); gS.lineTo(0, 2.85); gS.lineTo(-3.75, 0);
      M(new THREE.ExtrudeGeometry(gS, { depth: .35, bevelEnabled: false }).translate(32.45, bT + 7.6, 13.36), weiss);
      box(weiss, MX - .85, MX + .85, bT, bT + 9.2, 13.6, 13.66, 1); box(L("#1E2226"), MX - .55, MX + .55, bT + 3.3, bT + 9, 13.47, 13.6, 1);
      box(new THREE.MeshBasicMaterial({ color: "#E0201C" }), MX - .05, MX + .05, bT + 3.3, bT + 9, 13.4, 13.44, 1); box(glas, MX - .5, MX + .5, bT, bT + 2.9, 13.55, 13.6, 1);
      // östlich vom Transit House: Ziegeldach mit Dachspalt; davor (nördlich) des Kuppelturms der Giebelbau mit drei roten Rundbögen, Inschrift
      // „THE ROYAL OBSERVATORY“ und Rundbogenfenster in der Mitte (Fotos Commons „Great Equatorial Building“)
      const bM = haus(36.05, 44, 14.2, 25.7, 7.2, 3); sattel(ziegeldach, 36.05, 44, 14.2, 25.7, bM + 7.6, 2.6, 0); box(weiss, 39.5, 40.5, bM + 7.6, bM + 10.3, 19.8, 20, 1);
      const GX0 = 44.05, GX1 = 52.9, GZ = 17.4, GM = (GX0 + GX1) / 2, bO = haus(GX0, GX1, GZ, 25.7, 7.6, 3, [0, 1, 2]); sattel(ziegeldach, GX0, GX1, GZ, 25.7, bO + 8, 2.5, 1);
      M(new THREE.ExtrudeGeometry(gS, { depth: .35, bevelEnabled: false }).scale(1.25, .9, 1).translate(GM, bO + 8, GZ - .35), weiss);
      const bogen = (x, y0, y1, r, z, m, t) => { box(m, x - r, x + r, y0, y1, z - t, z, 1); M(new THREE.CylinderGeometry(r, r, t, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, y1, z - t / 2), m, 1); };
      for (const dx of [-2.9, 0, 2.9]) { bogen(GM + dx, bO, bO + 2.2, 1.25, GZ - .03, rotZ, .04); bogen(GM + dx, bO - .1, bO + 2.2, .95, GZ - .08, L("#2A2E33"), .04);
        if (dx) { box(weiss, GM + dx - .62, GM + dx + .62, bO + 4.5, bO + 6.35, GZ - .07, GZ - .02, 1); box(glas, GM + dx - .5, GM + dx + .5, bO + 4.6, bO + 6.3, GZ - .14, GZ - .1, 1); box(rotZ, GM + dx - .75, GM + dx + .75, bO + 6.4, bO + 6.8, GZ - .06, GZ - .02, 1); } }
      bogen(GM, bO + 4.2, bO + 6.3, 1, GZ - .03, rotZ, .04); bogen(GM, bO + 4.4, bO + 6.3, .75, GZ - .08, weiss, .04); bogen(GM, bO + 4.55, bO + 6.3, .6, GZ - .13, glas, .03);
      lvTag(g, 1, () => { const tx = canvasTex(512, 48, c => { c.fillStyle = "#F4F1E8"; c.fillRect(0, 0, 512, 48); c.fillStyle = "#3A3A3A"; c.font = "30px Georgia, serif"; c.textAlign = "center"; c.fillText("THE  ROYAL  OBSERVATORY", 256, 35); }); dispose.push(tx);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(7, .5), new THREE.MeshLambertMaterial({ map: tx })); pl.rotation.y = Math.PI; pl.position.set(GM, bO + 3.67, GZ - .13); g.add(pl); });
      // Great Equatorial Building: achteckiger Turm aus gelbem Backstein, weiße Bänder, Balkon mit weißer Brüstung, blassgrüne gerippte Zwiebelkuppel mit Geländer obenauf
      const ex = 56, ez = 30.5, he = hRel(ex, ez) - .05, oct = new THREE.CylinderGeometry(5.2, 5.2, 1, 8, 1).rotateY(Math.PI / 8);
      M(oct.clone().scale(1, 10.5, 1).translate(ex, he + 3.15, ez), gelb);
      for (const [y, h, r] of [[3.9, .3, 5.3], [8.1, .5, 5.4]]) M(oct.clone().scale(r / 5.2, h, r / 5.2).translate(ex, he + y + h / 2, ez), weiss, 1);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, ap = 5.2 * Math.cos(Math.PI / 8), w = new THREE.Group(); g.add(w); w.position.set(ex + Math.sin(a) * ap, he, ez - Math.cos(a) * ap); w.rotation.y = -a;
        const B = (m, ...q) => { const o = box(m, ...q); g.remove(o); w.add(o); return o; };
        for (const [y0, y1] of [[1, 3.4], [4.8, 7.3]]) { B(weiss, -.75, .75, y0, y1, -.07, .02); B(glas, -.6, .6, y0 + .12, y1 - .12, -.1, -.07); B(rotZ, -.9, .9, y1, y1 + .45, -.06, .02); } }
      M(new THREE.CylinderGeometry(6.2, 6.2, .3, 24).translate(ex, he + 8.75, ez), weiss);
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; box(weiss, ex + Math.cos(a) * 5.45 - .15, ex + Math.cos(a) * 5.45 + .15, he + 7.9, he + 8.6, ez + Math.sin(a) * 5.45 - .15, ez + Math.sin(a) * 5.45 + .15, 1); }
      const ring = []; for (let k = 0; k < 24; k++) { const a0 = k / 24 * Math.PI * 2, a1 = (k + 1) / 24 * Math.PI * 2; ring.push(...balu(weiss, ex + Math.cos(a0) * 6, ez + Math.sin(a0) * 6, ex + Math.cos(a1) * 6, ez + Math.sin(a1) * 6, he + 8.9, 1, 1)); }
      inst(new THREE.CylinderGeometry(.07, .09, .82, 5), weiss, ring, 2);
      cyl(gelb, ex, he + 8.9, he + 10.1, ez, 4.9, 4.9, 24); 
      const zw = lit("#C8D2C4", .3), prof = [[5.15, 0], [5.6, 1], [5.95, 2.3], [5.85, 3.7], [5.3, 5.1], [4.3, 6.4], [3, 7.4], [1.7, 8], [1.1, 8.2], [0, 8.25]];
      lathe(zw, ex, he + 10.1, ez, prof, 40);
      lvTag(g, 1, () => { const rip = L("#B3BFB0"); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2;
        for (let i = 0; i + 2 < prof.length; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], R0 = r0 + .16, R1 = r1 + .16, l = Math.hypot(R1 - R0, y1 - y0), o = M(new THREE.BoxGeometry(.12, l, .12), rip, 1);
          o.position.set(ex + Math.cos(a) * (R0 + R1) / 2, he + 10.1 + (y0 + y1) / 2, ez + Math.sin(a) * (R0 + R1) / 2); o.rotation.set(0, -a, Math.atan2(-(R1 - R0), y1 - y0)); } }
        const gel = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; gel.push([ex + Math.cos(a) * 1.25, he + 18.75, ez + Math.sin(a) * 1.25]); }
        inst(new THREE.CylinderGeometry(.03, .03, .9, 4), dunkel, gel, 2); M(new THREE.TorusGeometry(1.25, .04, 4, 24).rotateX(Math.PI / 2).translate(ex, he + 19.2, ez), dunkel, 2); });
      // Peter Harrison Planetarium: Bronzekegel, schräg abgeschnitten; die Glasfläche liegt parallel zum Himmelsäquator (zeigt nach Norden zum Polarstern)
      { const px = 83, pz = 94, pb = hRel(px, pz) - 1.2, rb = 7.6, rt = 2.6, H = 15, cot = 1 / Math.tan(51.48 * Math.PI / 180), y0 = 6.2, N = 48;
        const pos = [], idx = [], top = [];
        for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), k = (rt - rb) / H;
          const y = (y0 + cot * rb * s) / (1 - cot * k * s), r = rb + k * y; pos.push(c * rb, 0, s * rb, c * r, y, s * r); top.push([c * r, y, s * r]); }
        for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        const kg = new THREE.BufferGeometry(); kg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); kg.setIndex(idx); kg.computeVertexNormals();
        // Patina wie auf den Fotos: dunkle Bronze mit grünlichen und braunen Flecken, senkrechte Nahtlinie
        const uv = []; for (let i = 0; i <= N; i++) uv.push(i / N * 6, 0, i / N * 6, 2); kg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        const pat = rep(canvasTex(256, 256, c => { c.fillStyle = "#4A4740"; c.fillRect(0, 0, 256, 256); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
          for (let k = 0; k < 900; k++) { const x = r() * 256, y = r() * 256, q = r(); c.fillStyle = q < .45 ? `rgba(95,128,112,${.15 + r() * .25})` : q < .75 ? `rgba(120,90,60,${.12 + r() * .2})` : `rgba(30,30,28,${.15 + r() * .2})`;
            c.beginPath(); c.ellipse(x, y, 2 + r() * 9, 1.5 + r() * 6, r() * 3, 0, 7); c.fill(); }
          c.fillStyle = "rgba(20,20,18,.5)"; c.fillRect(0, 0, 2, 256); }), 8);
        M(kg.translate(px, pb, pz), new THREE.MeshPhongMaterial({ color: "#FFFFFF", map: pat, specular: "#7A7466", shininess: 30, side: THREE.DoubleSide }));
        // niedrige Brüstung aus Bronzetafeln rund um den Kegel, mit dünnen Pfosten
        const rr = rb + 1.8, bh = hRel(px, pz) - .05; M(new THREE.CylinderGeometry(rr, rr, 1.1, 48, 1, true).translate(px, bh + .55, pz), new THREE.MeshLambertMaterial({ color: "#7A5C46", side: THREE.DoubleSide }), 1);
        lvTag(g, 1, () => { for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; cyl(L("#3A3A38"), px + Math.cos(a) * (rr + .06), bh, bh + 1.2, pz + Math.sin(a) * (rr + .06), .05, .05, 6, 1); } });
        const gp = [0, y0, 0], gi = []; top.forEach(q => gp.push(...q)); for (let i = 1; i <= N; i++) gi.push(0, i + 1, i);
        const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp.map((v, i) => v + (i % 3 === 1 ? .02 : 0)), 3)); gg.setIndex(gi); gg.computeVertexNormals();
        M(gg.translate(px, pb, pz), new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, color: "#C3CDD3", specular: "#FFFFFF", shininess: 90, emissive: C("#1C2A36") }));
        // Altazimuth Pavilion (Fotos Commons): niedriger Bau aus orangerotem Terrakotta-Backstein, Vorbau mit Segmentgiebel und Rundfenster nach Norden,
        // je drei weiße Rundbogenfenster, silbern gerippte Kuppel mit Spitze
        const ax = 74, az = 72, ab = hRel(ax, az) - .05, terra = lit("#E08A66", .16, ziegelTex, 1.6), stein = L("#E6CDAE"), R8 = 4.4;
        M(new THREE.CylinderGeometry(R8, R8, 8, 8).rotateY(Math.PI / 8).translate(ax, ab + 2, az), terra); M(new THREE.CylinderGeometry(R8 + .25, R8 + .25, .5, 8).rotateY(Math.PI / 8).translate(ax, ab + 6.25, az), stein);
        const ap = R8 * Math.cos(Math.PI / 8);
        for (const [k, nx, nz] of [[0, 1, 0], [1, 0, 1], [2, -1, 0]]) { const w = new THREE.Group(); g.add(w); w.position.set(ax + nx * ap, ab, az + nz * ap); w.rotation.y = Math.atan2(nx, nz); const B = (m, ...q) => { const o = box(m, ...q); g.remove(o); w.add(o); return o; };
          for (const dx of [-1.1, 0, 1.1]) { B(weiss, dx - .42, dx + .42, 1.4, 4.4, -.02, .06); B(glas, dx - .3, dx + .3, 1.55, 4.25, .06, .1); B(stein, dx - .5, dx + .5, 4.4, 4.75, -.02, .08); } }
        box(terra, ax - 1.6, ax + 1.6, ab - 1, ab + 6.6, az - ap - 1.9, az - ap + .5); box(stein, ax - 1.75, ax + 1.75, ab + 6.6, ab + 6.9, az - ap - 2.05, az - ap + .5);
        M(new THREE.CylinderGeometry(1.75, 1.75, .4, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, .55, 1).translate(ax, ab + 6.86, az - ap - 1.8), terra);
        box(L("#3A3F44"), ax - .6, ax + .6, ab, ab + 3, az - ap - 1.96, az - ap - 1.9, 1); box(stein, ax - .8, ax + .8, ab + 3, ab + 3.3, az - ap - 1.98, az - ap - 1.9, 1);
        M(new THREE.CylinderGeometry(.35, .35, .1, 16).rotateX(Math.PI / 2).translate(ax, ab + 5, az - ap - 1.97), stein, 1);
        const sil = lit("#C2C7CB", .2), kp = [[3.7, 0], [3.65, 1], [3.3, 2.1], [2.6, 3], [1.5, 3.6], [.5, 3.85], [0, 3.9]];
        cyl(stein, ax, ab + 6.5, ab + 7.3, az, 3.9, 3.9, 24); lathe(sil, ax, ab + 7.3, az, kp, 32);
        lvTag(g, 1, () => { const rp = L("#A9AEB2"); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (let i = 0; i + 2 < kp.length; i++) { const [r0, y0] = kp[i], [r1, y1] = kp[i + 1], R0 = r0 + .12, R1 = r1 + .12, l = Math.hypot(R1 - R0, y1 - y0), o = M(new THREE.BoxGeometry(.08, l, .08), rp, 1);
          o.position.set(ax + Math.cos(a) * (R0 + R1) / 2, ab + 7.3 + (y0 + y1) / 2, az + Math.sin(a) * (R0 + R1) / 2); o.rotation.set(0, -a, Math.atan2(-(R1 - R0), y1 - y0)); } } });
        cyl(L("#3A3F44"), ax, ab + 11.1, ab + 12.8, az, .05, .12, 6); }
      // zwei kleine Nebengebäude südlich der Teleskop-Galerie im selben gelben Backstein (OSM 268533460, 268533453)
      { const b1 = haus(12.6, 21, 23.2, 32.2, 7.2, 3); sattel(ziegeldach, 12.6, 21, 23.2, 32.2, b1 + 7.6, 2.4, 1);
        const b2 = haus(5.6, 10.9, 33.6, 39.8, 4.4, 2); sattel(ziegeldach, 5.6, 10.9, 33.6, 39.8, b2 + 4.8, 1.8, 0); }
      // South Building (heute Astronomy Centre, 1890–99): Kreuzbau aus rotem Terrakotta mit hellen Bändern, abgeschrägte Ecktürmchen, in der Mitte
      // achteckiger Tambour mit glänzend schwarzer Kuppel (Fotos Commons; Grundriss OSM 268533442)
      { const sx = 98, sz = 126.8, sb = hRel(sx, sz) - .05, H = 13, tr = lit("#C25A3C", .16, ziegelTex, 1.6), cr = L("#E8D2B0"), schwarz = new THREE.MeshPhongMaterial({ color: "#1A1B1E", specular: "#9AA0A8", shininess: 80 });
        const arm = (x0, x1, z0, z1, h, ax) => { box(tr, x0, x1, sb - 3, sb + h, z0, z1);
          for (const y of [4.3, 8.6]) box(cr, x0 - .12, x1 + .12, sb + y, sb + y + .45, z0 - .12, z1 + .12, 1); box(cr, x0 - .25, x1 + .25, sb + h, sb + h + .6, z0 - .25, z1 + .25);
          sattel(ziegeldach, x0, x1, z0, z1, sb + h + .6, 2.6, ax);
          lvTag(g, 1, () => { const fw = (u0, u1, fix, nrm, alongX) => { const n = Math.max(1, Math.floor((u1 - u0) / 2.6)), d = (u1 - u0) / n;
              for (let k = 0; k < n; k++) { const u = u0 + d * (k + .5); for (const [y0, y1] of [[1.2, 3.6], [5.2, 7.9], [9.4, 11.8]]) { const f = nrm * .04, q = [u - .55, u + .55];
                if (alongX) { box(cr, q[0] - .12, q[1] + .12, sb + y0 - .15, sb + y1 + .15, fix + f, fix + f * 2.5, 1); box(glas, q[0], q[1], sb + y0, sb + y1, fix + f * 2.5, fix + f * 3.5, 1); }
                else { box(cr, fix + f, fix + f * 2.5, sb + y0 - .15, sb + y1 + .15, q[0] - .12, q[1] + .12, 1); box(glas, fix + f * 2.5, fix + f * 3.5, sb + y0, sb + y1, q[0], q[1], 1); } } } };
            fw(x0, x1, z0, -1, 1); fw(x0, x1, z1, 1, 1); fw(z0, z1, x0, -1, 0); fw(z0, z1, x1, 1, 0); }); };
        arm(95, 101, 110.6, 142.7, H, 1); arm(82.2, 113.3, 124.05, 129.55, H - .4, 0);
        // abgeschrägte Ecktürmchen in den vier Winkeln des Kreuzes
        for (const [cx, cz] of [[93.2, 122.2], [102.9, 122.2], [93.2, 131.4], [102.9, 131.4]]) { const t = box(tr, -1.7, 1.7, sb - 3, sb + H + 1.4, -1.2, 1.2); t.geometry.rotateY(Math.PI / 4).translate(cx, 0, cz);
          const k = box(cr, -1.85, 1.85, sb + H + 1.4, sb + H + 1.9, -1.35, 1.35); k.geometry.rotateY(Math.PI / 4).translate(cx, 0, cz); }
        // Tambour und Kuppel
        const ty = sb + H + 2.4; M(new THREE.CylinderGeometry(4.3, 4.3, 3.6, 8).rotateY(Math.PI / 8).translate(sx, ty + 1.8, sz), tr); M(new THREE.CylinderGeometry(4.55, 4.55, .5, 8).rotateY(Math.PI / 8).translate(sx, ty + 3.85, sz), cr);
        lathe(schwarz, sx, ty + 4.1, sz, [[4.35, 0], [4.3, 1.1], [3.9, 2.3], [3.1, 3.3], [2, 3.95], [.9, 4.25], [0, 4.3]], 32);
        cyl(cr, sx, ty + 8.3, ty + 9.3, sz, .5, .45, 8); lathe(schwarz, sx, ty + 9.3, sz, [[.6, 0], [.45, .4], [0, .7]], 12); cyl(L("#3A3F44"), sx, ty + 9.9, ty + 11, sz, .04, .04, 6); }
      // Kleinigkeiten im Garten nach Fotos (Commons): Rest von Herschels 40-Fuß-Teleskop, Delfin-Sonnenuhr (Christopher St J Daniel, 1977), Gagarin-Statue
      lvTag(g, 1, () => { const bronze = new THREE.MeshPhongMaterial({ color: "#3E4A44", specular: "#8FA096", shininess: 45 }), eisen = new THREE.MeshPhongMaterial({ color: "#5A5E60", specular: "#7A7E80", shininess: 25 }), holz = L("#6B5137");
        // 40-Fuß-Teleskop: dunkles Eisenrohr (1,2 m dick, gut 3,5 m lang) mit Nietringen, schräg auf einem Holzbock neben dem Weg
        { const tx = 36, tz = 41, ty = hRel(tx, tz) - .05, T = new THREE.Group(); g.add(T); T.position.set(tx, ty, tz); T.rotation.y = -.5;
          const A = o => { g.remove(o); T.add(o); return o; }, rohr = new THREE.Group(); T.add(rohr); rohr.position.set(0, 1.15, 0); rohr.rotation.x = .3;
          const R = o => { g.remove(o); rohr.add(o); return o; };
          R(M(new THREE.CylinderGeometry(.6, .6, 3.7, 20).rotateX(Math.PI / 2), eisen)); R(M(new THREE.CircleGeometry(.58, 20).translate(0, 0, -1.86).rotateY(Math.PI), L("#202224")));
          for (const z of [-1.8, -.9, 0, .9, 1.8]) R(M(new THREE.TorusGeometry(.62, .035, 4, 24).translate(0, 0, z), eisen, 1));
          for (const [x0, x1, z0, z1, y1] of [[-.9, .9, -1.1, -.9, .55], [-.9, .9, .9, 1.1, 1.15], [-.95, -.75, -1.3, 1.3, .25], [.75, .95, -1.3, 1.3, .25]]) A(box(holz, x0, x1, 0, y1, z0, z1)); }
        // Delfin-Sonnenuhr: gebogenes Bronzeband (Stundenskala) auf einem Felsen aus Wellen, darüber zwei Delfine im Bogen, die Schwanzflossen bilden den Schattenwerfer
        { const dx = 30, dz = 28.6, dy = hRel(dx, dz) - .05, D = new THREE.Group(); g.add(D); D.position.set(dx, dy, dz); const A = o => { g.remove(o); D.add(o); return o; };
          const fels = new THREE.IcosahedronGeometry(.55, 3), fp = fels.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i); const w = 1 + Math.sin(y * 9 + x * 4) * .08 + Math.sin(z * 11) * .05;
            fp.setXYZ(i, x * w * (1.1 - y * .25), (y + .55) * 1.85, z * w * .85); }
          fels.computeVertexNormals(); A(M(fels, L("#3B4640")));
          A(M(new THREE.CylinderGeometry(1.3, 1.3, .6, 24, 1, true, -.75, 1.5).rotateX(Math.PI / 2).translate(0, 2.05 + 1.3, 0), new THREE.MeshPhongMaterial({ color: "#3A3F3A", specular: "#8FA096", shininess: 45, side: THREE.DoubleSide })));
          for (const sx of [-1, 1]) { const kurve = new THREE.CatmullRomCurve3([[sx * .9, 2.45, 0], [sx * 1.2, 3.2, 0], [sx * .95, 3.8, 0], [sx * .35, 3.8, 0], [sx * .1, 3.4, 0]].map(q => new THREE.Vector3(...q)));
            const kp = new THREE.TubeGeometry(kurve, 16, .24, 8), pp = kp.attributes.position; for (let i = 0; i < pp.count; i++) { const u = Math.floor(i / 9) / 16, w = .35 + Math.sin(Math.min(1, u * 1.3) * Math.PI) * .8; const c = kurve.getPoint(u);
              pp.setXYZ(i, c.x + (pp.getX(i) - c.x) * w, c.y + (pp.getY(i) - c.y) * w, c.z + (pp.getZ(i) - c.z) * w); } kp.computeVertexNormals(); A(M(kp, bronze));
            A(M(new THREE.ConeGeometry(.12, .45, 4).rotateZ(sx * 2.4).translate(sx * .86, 2.3, 0), bronze));   // Schnauze
            A(M(new THREE.BoxGeometry(.5, .06, .26).rotateZ(sx * .5).translate(sx * .05, 3.3, 0), bronze));      // Schwanzflosse
            A(M(new THREE.ConeGeometry(.1, .32, 3).translate(sx * 1.27, 3.3, 0), bronze)); } }        // Rückenflosse
        // Gagarin-Statue (Giles Penny, 2011) vor dem South Building: Figur im Raumanzug auf einer Kugel mit geschwungenem Band, auf dunklem Sockel
        { const gx = 88, gz = 116.5, gy = hRel(gx, gz) - .05, S = new THREE.Group(); g.add(S); S.position.set(gx, gy, gz); S.rotation.y = Math.PI; const A = o => { g.remove(o); S.add(o); return o; };
          const met = new THREE.MeshPhongMaterial({ color: "#8E9396", specular: "#D0D4D6", shininess: 50 }), sockel = L("#45484C");
          A(box(sockel, -.9, .9, 0, .12, -.9, .9)); A(box(sockel, -.45, .45, .12, 2.1, -.45, .45));
          A(M(new THREE.SphereGeometry(.55, 16, 12).translate(0, 2.55, 0), met));
          A(M(new THREE.TorusGeometry(.75, .08, 6, 24, Math.PI * 1.3).scale(1, 1.4, .4).rotateY(.4).translate(.1, 3.1, 0), met));
          const F = new THREE.Group(); F.position.set(0, 3.05, 0); S.add(F); const P = o => { g.remove(o); F.add(o); return o; };
          for (const sx of [-1, 1]) P(M(new THREE.CapsuleGeometry(.13, .75, 3, 8).rotateZ(sx * .08).translate(sx * .14, .5, 0), met));
          P(M(new THREE.CapsuleGeometry(.24, .55, 4, 10).translate(0, 1.2, 0), met)); P(M(new THREE.SphereGeometry(.17, 10, 8).translate(0, 1.75, .02), met));
          P(M(new THREE.CapsuleGeometry(.08, .62, 3, 6).rotateZ(-2.5).translate(.42, 1.75, 0), met)); P(M(new THREE.CapsuleGeometry(.08, .55, 3, 6).rotateZ(.5).translate(-.36, 1.15, 0), met)); } });
      // Nullmeridian: Stahlband zwischen Granitstreifen quer durch den Hof bis zur Tür des Transit House, nachts grüner Laser nach Norden
      for (let z = 1; z < 13.6; z += 1) { const y = hRel(MX, z + .5); box(L("#A8A7A2"), MX - .7, MX + .7, y + .02, y + .1, z, z + 1, 1); box(lit("#C9B27A", .4), MX - .05, MX + .05, y + .1, y + .14, z, z + 1, 1); }
      // Meridian-Skulptur aus Edelstahl am Nordende der Linie: Polachse zum Polarstern, zwei Bänder in der Meridianebene, Ring in der Äquatorebene
      lvTag(g, 1, () => { const st = new THREE.MeshPhongMaterial({ color: "#C7CDD2", specular: "#FFFFFF", shininess: 70, side: THREE.DoubleSide }), sx = MX, sz = 2.3, sy = hRel(sx, sz), phi = 51.48 * Math.PI / 180;
        const S = new THREE.Group(); g.add(S); S.position.set(sx, sy + 2.1, sz); const A = o => { g.remove(o); S.add(o); };
        const ach = M(new THREE.CylinderGeometry(.07, .07, 6, 8), st, 1); ach.rotation.x = -(Math.PI / 2 - phi); A(ach);
        for (const [dx, t0] of [[-.22, .3], [.22, Math.PI + .3]]) { const b2 = M(new THREE.CylinderGeometry(1.85, 1.85, .38, 40, 1, true, t0, 4.6).rotateZ(Math.PI / 2).translate(dx, 0, 0), st, 1); A(b2); }
        const rg = M(new THREE.TorusGeometry(2.3, .05, 6, 48), st, 1); rg.rotation.x = phi; A(rg);
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, sp = M(new THREE.CylinderGeometry(.015, .015, 2.3, 3).rotateZ(Math.PI / 2).translate(1.15, 0, 0).rotateY(a), st, 2); const w = new THREE.Group(); w.add(sp); w.rotation.x = phi - Math.PI / 2; g.remove(sp); S.add(w); } });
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
