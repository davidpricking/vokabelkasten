// Plätze, die in den Kartendaten nur als schmale Wege stehen, nach dem Luftbild gezeichnet: Belag, Linien, Kies, dazu Hecken, Steinbänke und Brüstungen.
// Angaben in stadt.json unter "plaetze" je Viertel, alles in Metern: boden [Belag], kies, flaechen [[Farbe, Punkte]], linien [[Breite, Punkte]], sand [Umriss] (Kiesfelder im Belag, darf fehlen; mit sandwege: 1 gelten sie als eigene Wege), hecken [Umriss], baenke [[x1, z1, x2, z2]], bruestung [Linienzug], nullpunkt [x, z]
import * as THREE from "../vendor/three.module.min.js";
export const imFeld = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
export function platz(P) {
  const feld = (g, S, x0, z0, p, zu) => { g.beginPath(); p.forEach(([x, z], k) => k ? g.lineTo((x - x0) * S, (z - z0) * S) : g.moveTo((x - x0) * S, (z - z0) * S)); if (zu) g.closePath(); };
  return { P,
    // Weg liegt überwiegend auf dem Platz: nicht als eigener Streifen malen (gehen kann man dort weiter)
    verdeckt(p) { let n = 0, m = 0; for (let k = 1; k < p.length; k++) for (let t = 0; t < 1; t += .1) { n++; const X = p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, Z = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t; if (P.sandwege && P.sand.some(s => imFeld(X, Z, s)) || imFeld(p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t, P.boden) || imFeld(p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t, P.kies)) m++; } return m > n * .6; },
    male(g, S, x0, z0) { const f = (p, c) => { feld(g, S, x0, z0, p, true); g.fillStyle = c; g.fill(); }; g.lineCap = "butt"; g.lineJoin = "miter";
      f(P.kies, "#E6D6B2"); f(P.boden, "#CFC9BD"); for (const [c, p] of P.flaechen) f(p, c); for (const p of P.sand || []) f(p, "#E4D5B4");
      for (const [b, p] of P.linien) { feld(g, S, x0, z0, p); g.strokeStyle = "#EFE2C4"; g.lineWidth = Math.max(1, b * S); g.stroke(); }
      for (const p of P.hecken) { f(p, "#5B7A3E"); g.strokeStyle = "#E3DCCB"; g.lineWidth = .35 * S; g.stroke(); }
      if (P.nullpunkt) { const [x, z] = P.nullpunkt, X = (x - x0) * S, Z = (z - z0) * S, kreis = (r, c) => { g.beginPath(); g.arc(X, Z, r * S, 0, 7); g.fillStyle = c; g.fill(); }; kreis(.95, "#A39A8A"); kreis(.8, "#E9E0CC"); kreis(.34, "#8A6A2E");
        g.beginPath(); for (let k = 0; k < 16; k++) { const r = (k % 2 ? .13 : .34) * S, a = k * Math.PI / 8; g.lineTo(X + Math.cos(a) * r, Z + Math.sin(a) * r); } g.closePath(); g.fillStyle = "#E2B95A"; g.fill(); }
      g.lineCap = g.lineJoin = "round"; },
    maske(g, S, x0, z0) { g.fillStyle = "#000"; feld(g, S, x0, z0, P.kies, true); g.fill(); g.fillStyle = "#FFF"; feld(g, S, x0, z0, P.boden, true); g.fill(); g.fillStyle = "#000"; for (const p of P.sand || []) { feld(g, S, x0, z0, p, true); g.fill(); } },
    bauen({ scene, hGround, linie, hash }) { const g = new THREE.Group(), pos = [], col = [], C = new THREE.Color();
      const dreieck = (a, b, c, f) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(f.r, f.g, f.b); }, vier = (a, b, c, d, f) => { dreieck(a, b, c, f); dreieck(a, c, d, f); };
      const saeule = (p, h, farbe, tief = 1.2) => { let fl = 0; p.forEach(([x, z], i) => { const [u, v] = p[(i + 1) % p.length]; fl += x * v - u * z; }); if (fl < 0) p = p.slice().reverse();      // Umlauf so, dass die Wände nach außen zeigen
        const y0 = Math.min(...p.map(q => hGround(...q))), y1 = Math.max(...p.map(q => hGround(...q))) + h, f = new THREE.Color(farbe), n = p.length;
        for (let i = 0; i < n; i++) { const [x, z] = p[i], [u, v] = p[(i + 1) % n], L = Math.hypot(u - x, v - z), N = Math.max(1, Math.round(L / 1.2)); for (let k = 0; k < N; k++) { const A = k / N, B = (k + 1) / N, X = x + (u - x) * A, Z = z + (v - z) * A, U = x + (u - x) * B, V = z + (v - z) * B; C.copy(f).multiplyScalar(farbe === HECKE ? .82 + hash(X * 3.1 + Z) * .3 : .97 + hash(X + Z) * .06); vier([X, y0 - tief, Z], [X, y1, Z], [U, y1, V], [U, y0 - tief, V], C); } }
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), [])) { C.copy(f).multiplyScalar(1.12); const t = i => [p[i][0], y1, p[i][1]]; dreieck(t(a), t(c), t(b), C); }
        p.forEach((q, i) => linie(...q, ...p[(i + 1) % n], .1)); };
      const HECKE = "#4F7337", STEIN = "#D9D0BC", balken = (a, b, w, h, f, tief) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / L * w / 2, z = (b[0] - a[0]) / L * w / 2; saeule([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], h, f, tief); };
      for (const p of P.hecken) saeule(p, .95, HECKE); for (const [a, b, c, d] of P.baenke) balken([a, b], [c, d], .75, .48, STEIN); for (const p of P.bruestung) for (let k = 1; k < p.length; k++) balken(p[k - 1], p[k], .32, .85, STEIN);
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; g.add(m); scene.add(g); return g; } };
}
