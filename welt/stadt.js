// Stadt-Welt: ein Baukasten für die Welten aller Sprachen. Jede Stadt liefert nur Daten (welt/<stadt>/stadt.json
// und je Stadtteil eine Datei aus tools/stadt-osm.mjs). Jedes Wort, das sitzt (ab Fach 3), baut ein echtes Haus;
// jede geschaffte Unit lichtet den Nebel über dem nächsten Viertel. Häuser mit Wörtern ab Fach 5 kann man betreten.
// Kartendaten © OpenStreetMap-Mitwirkende, ODbL. three.js liegt in vendor/ (MIT).
import * as THREE from "../vendor/three.module.min.js";
import { blattTextur } from "./blaetter.js";
import { dachBau, ueblich } from "./dach.js";
import { kanalLesen, kanalBauen } from "./kanal.js";
import { bahnLesen, bahnBauen } from "./bahn.js";
import { laedenBauen } from "./laeden.js";
import { fernBauen } from "./fernformen.js";

const SIT = 3;                                            // ab diesem Fach sitzt ein Wort
const tierOf = lv => lv >= 7 ? 3 : lv >= 5 ? 2 : lv >= SIT ? 1 : 0;   // 0 grau, 1 steht, 2 Geranien und Laden offen, 3 goldenes Dach

// ---------- kleine Helfer ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const backOut = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function hash(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }
// Mansarde für jeden Grundriss: Ring um D nach innen schieben (Löcher = Innenhöfe nach außen), bei engen Stellen kleiner versuchen.
// Gibt { ring, holes } zurück, je Punkt genau ein innerer Punkt, oder null, wenn auch der kleinste Versuch sich selbst schneidet.
function versatz(q, D) {
  const n = q.length; let a = 0; for (let k = 0; k < n; k++) { const p = q[k], r = q[(k + 1) % n]; a += p[0] * r[1] - r[0] * p[1]; }
  const sg = a > 0 ? 1 : -1, out = [];
  for (let k = 0; k < n; k++) {
    const p0 = q[(k + n - 1) % n], p1 = q[k], p2 = q[(k + 1) % n];
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const n1x = -sg * (p1[1] - p0[1]) / l1, n1z = sg * (p1[0] - p0[0]) / l1, n2x = -sg * (p2[1] - p1[1]) / l2, n2z = sg * (p2[0] - p1[0]) / l2;
    const dd = 1 + n1x * n2x + n1z * n2z;
    if (dd >= .5) out.push([p1[0] + (n1x + n2x) / dd * D, p1[1] + (n1z + n2z) / dd * D]);
    else { const bl = Math.hypot(n1x + n2x, n1z + n2z); if (bl < .2) return null; out.push([p1[0] + (n1x + n2x) / bl * D, p1[1] + (n1z + n2z) / bl * D]); }   // spitze Ecke: Gehrung kürzen
  }
  for (let k = 0; k < n; k++) { const a0 = q[k], b0 = q[(k + 1) % n], c0 = out[k], d0 = out[(k + 1) % n]; if ((b0[0] - a0[0]) * (d0[0] - c0[0]) + (b0[1] - a0[1]) * (d0[1] - c0[1]) <= 0) return null; }   // Kante umgeklappt
  return out;
}
function schneidet(rings) {
  const S = []; for (const r of rings) for (let k = 0; k < r.length; k++) S.push([r[k], r[(k + 1) % r.length]]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (let i = 0; i < S.length; i++) { const [a, b] = S[i]; const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
    for (let j = i + 1; j < S.length; j++) { const [c, d] = S[j]; if (c === a || c === b || d === a || d === b) continue;
      if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < z0 || Math.min(c[1], d[1]) > z1) continue;
      if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) return true; } }
  return false;
}
function mansarde(pts, holes, D) {
  if (pts.length > 160) return null;
  for (const f of [1, .6, .35]) { const d = D * f; if (d < .45) break;
    const ring = versatz(pts, d); if (!ring) continue;
    const hs = holes.map(h => versatz(h, -d)); if (hs.some(h => !h)) continue;
    if (!schneidet([ring, ...hs])) return { ring, holes: hs, d };
  }
  return null;
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const C = c => new THREE.Color(c);
const decode = (arr, from) => { const pts = []; for (let i = from; i + 1 < arr.length; i += 2) pts.push([arr[i] / 10, arr[i + 1] / 10]); return pts; };
function ccw(pts) { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s < 0 ? pts.reverse() : pts; }
const pathLen = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
function at(path, d) {      // Punkt und Richtung bei Strecke d auf einer Linie
  const p = path.p; d = clamp(d, 0, path.len);
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (d <= l || i === p.length - 1) { const t = l ? Math.min(1, d / l) : 0; return { x: lerp(p[i - 1][0], p[i][0], t), z: lerp(p[i - 1][1], p[i][1], t), a: Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) }; }
    d -= l;
  }
  return { x: p[0][0], z: p[0][1], a: 0 };
}

// Sonnenstand (vereinfachte NOAA-Formel): Höhe und Richtung in Grad, Richtung ab Norden im Uhrzeigersinn.
function sunPos(date, LAT, LON) {
  const r = Math.PI / 180, d = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const L = (280.46 + .9856474 * d) % 360, g = ((357.528 + .9856003 * d) % 360) * r;
  const lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, eps = (23.439 - 4e-7 * d) * r;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = ((gmst * 15 + LON) * r - ra), la = LAT * r;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt: alt / r, az: az / r };
}
// Mondstand (gekürzte Mondformel, auf etwa ein halbes Grad genau) und Anteil der hellen Fläche
function mondPos(date, LAT, LON) {
  const r = Math.PI / 180, d = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const L = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * r, F = (93.272 + 13.22935 * d) * r, D = (297.85 + 12.190749 * d) * r, Ms = (357.528 + .9856003 * d) * r;
  const lam = (L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + .658 * Math.sin(2 * D) + .214 * Math.sin(2 * M) - .186 * Math.sin(Ms) - .114 * Math.sin(2 * F)) * r;
  const be = (5.128 * Math.sin(F) + .281 * Math.sin(M + F) + .278 * Math.sin(M - F) + .173 * Math.sin(2 * D - F)) * r, eps = 23.439 * r;
  const ra = Math.atan2(Math.sin(lam) * Math.cos(eps) - Math.tan(be) * Math.sin(eps), Math.cos(lam)), dec = Math.asin(Math.sin(be) * Math.cos(eps) + Math.cos(be) * Math.sin(eps) * Math.sin(lam));
  const H = ((18.697374558 + 24.06570982441908 * d) % 24 * 15 + LON) * r - ra, la = LAT * r;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  const g = (357.528 + .9856003 * d) * r, ls = (280.46 + .9856474 * d + 1.915 * Math.sin(g)) * r, w = Math.acos(clamp(Math.cos(be) * Math.cos(lam - ls), -1, 1));
  return { alt: alt / r - .95 * Math.cos(alt), az: az / r, hell: (1 - Math.cos(w)) / 2, zu: Math.sin(lam - ls) > 0 };   // Der Mond ist nah: Von der Erdoberfläche aus steht er bis zu ein Grad tiefer
}
// Himmelsfarben je nach Sonnenhöhe: [Grad, oben, Horizont, Sonnenlicht, Stärke, Himmelslicht, Bodenlicht, Stärke]
const SKY = [
  [-90, "#0A1430", "#1F2D5C", "#9DB0F0", .55, "#6A7CC0", "#2A3050", 1.0],
  [-10, "#12204D", "#33407A", "#A2B2F2", .6, "#7584C4", "#2E3456", 1.0],
  [-3, "#2C3A7C", "#F08A6A", "#FF9C6B", .7, "#8C86C0", "#4A3C48", .75],
  [4, "#4F7FCB", "#FFC08A", "#FFC48A", 1.7, "#B8CAEA", "#9A8670", 1.15],
  [15, "#5DA2E6", "#CFE7F7", "#FFF0D8", 2.2, "#D6E7F8", "#C8B898", 1.3],
  [90, "#4C97E6", "#D8EEFA", "#FFFFFF", 2.4, "#E2EEFA", "#D0C2A4", 1.35]
];
function skyAt(alt) {
  let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1), c = k => C(a[k]).lerp(C(b[k]), t);
  return { top: c(1), hor: c(2), sun: c(3), sunI: lerp(a[4], b[4], t), hemi: c(5), ground: c(6), hemiI: lerp(a[7], b[7], t), night: clamp((2 - alt) / 10, 0, 1) };
}
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), c); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const puffTex = () => canvasTex(128, 128, g => { for (let k = 0; k < 7; k++) { const x = 30 + hash(k) * 68, y = 44 + hash(k + 9) * 44, r = Math.min(24 + hash(k + 3) * 24, x, 128 - x, y, 128 - y), gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(.6, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
// Sacré-Cœur: Quadermauerwerk, Steinplatten-Dach, Schuppen der Kuppeln (hell, die Materialfarbe tönt), einmal erzeugt
let SCT = null;
function scTex() { if (SCT) return SCT; const rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const wall = rep(canvasTex(256, 256, g => { g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 8; r++) { let x = -hash(r) * 80; while (x < 256) { const w = 50 + hash(r * 31 + x) * 46, v = 244 + Math.round(hash(r * 7 + x * 3) * 11);
      g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x + 1.5, r * 32 + 1.5, w - 3, 29); x += w; } }
    g.fillStyle = "rgba(160,150,130,.32)"; for (let r = 0; r <= 8; r++) g.fillRect(0, r * 32 - 1, 256, 2); for (let r = 0; r < 8; r++) { let x = -hash(r) * 80; while (x < 256) { const w = 50 + hash(r * 31 + x) * 46; g.fillRect(x - 1, r * 32, 2.2, 32); x += w; } } }));
  const slab = rep(canvasTex(128, 128, g => { g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const v = 238 + Math.round(hash(r * 9 + c) * 14); g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); }
    g.fillStyle = "rgba(120,110,95,.6)"; for (let r = 0; r <= 8; r++) g.fillRect(0, r * 16 - 1, 128, 2); }));
  const scales = (nx, ny) => { const t = canvasTex(128, 128, g => { g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); for (let r = -1; r < 9; r++) for (let c = -1; c < 9; c++) { const x = c * 16 + (r % 2 ? 8 : 0) + 8, y = r * 16;
      g.beginPath(); g.arc(x, y, 8.5, 0, Math.PI); g.fillStyle = `rgb(${246 + (r + c) % 3 * 3},${244 + (r + c) % 3 * 3},${236 + (r + c) % 3 * 3})`; g.fill(); g.strokeStyle = "rgba(140,128,108,.65)"; g.lineWidth = 1.6; g.stroke(); } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.repeat.set(nx, ny); return t; };
  return SCT = { wall, slab, scaleB: scales(9, 4), scaleS: scales(4, 2) }; }
const glowTexMake = () => canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,240,200,1)"); gr.addColorStop(.3, "rgba(255,190,110,.55)"); gr.addColorStop(1, "rgba(255,170,80,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

// ---------- Geometrie-Sammler: viele Kästen und Flächen in eine Zeichnung ----------
const BOX36 = (() => { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(); return { p: g.attributes.position.array, n: g.attributes.normal.array }; })();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3();
// Ein Wahrzeichen aus vielen Teilen zu wenigen Zeichnungen verschweißen (je Material eine), bewegte Teile (userData.spin) und fertige Netze mit Punktfarben (userData.netz) bleiben einzeln
function mergeStatic(g) {
  g.updateMatrixWorld(true); const keep = new Set(), groups = new Map(), drop = [];
  if (g.userData.spin) g.userData.spin.traverse(o => keep.add(o));
  g.traverse(o => { if (!o.isMesh || keep.has(o) || o.userData.netz || Array.isArray(o.material)) return; const lv = o.userData.lv || 0, k = o.material.uuid + "|" + lv; if (!groups.has(k)) groups.set(k, { mat: o.material, lv, list: [] }); groups.get(k).list.push(o); drop.push(o); });
  for (const { mat, lv, list } of groups.values()) {
    const pos = [], nor = [], uv = [], useUV = !!mat.map, M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3();
    const add = (geo, m) => { const q = geo.index ? geo.toNonIndexed() : geo, P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv; N3.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(_v.x, _v.y, _v.z); _s.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); nor.push(_s.x, _s.y, _s.z); if (useUV) uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
      if (q !== geo) q.dispose(); };
    for (const o of list) { if (o.isInstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, M4); add(o.geometry, M4.premultiply(o.matrixWorld)); } else add(o.geometry, o.matrixWorld); }
    const tri = mat.userData && mat.userData.tri;
    if (tri) for (let i = 0; i < pos.length; i += 9) { const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
      for (let j = 0; j < 3; j++) { const x = pos[i + j * 3], y = pos[i + j * 3 + 1], z = pos[i + j * 3 + 2], o = (i / 3 + j) * 2;
        if (ny >= nx && ny >= nz) { uv[o] = x / tri; uv[o + 1] = z / tri; } else if (nx >= nz) { uv[o] = z / tri; uv[o + 1] = y / tri; } else { uv[o] = x / tri; uv[o + 1] = y / tri; } } }
    const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    if (useUV) geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, mat); m.castShadow = lv < 2 && !(mat.transparent && !mat.depthWrite); m.receiveShadow = true; m.userData.lv = lv; g.add(m); }   // Glas wirft keinen Schatten
  drop.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
}
function Bag() { return { p: [], n: [], c: [], u: [], id: [] }; }
function vert(bag, x, y, z, nx, ny, nz, c, id, u = 0, v = 0) { bag.p.push(x, y, z); bag.n.push(nx, ny, nz); bag.c.push(c.r, c.g, c.b); bag.u.push(u, v); bag.id.push(id); }
function box(bag, x, y, z, ry, sx, sy, sz, c, id, rx = 0) {
  _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0)), _s.set(sx, sy, sz)); _n3.setFromMatrix4(_m.clone().makeRotationFromQuaternion(_q));
  const P = BOX36.p, N = BOX36.n, e = _m.elements, ne = _n3.elements;
  for (let i = 0; i < 36; i++) {
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    vert(bag, e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14],
      ne[0] * nx + ne[3] * ny + ne[6] * nz, ne[1] * nx + ne[4] * ny + ne[7] * nz, ne[2] * nx + ne[5] * ny + ne[8] * nz, c, id);
  }
}
function meshOf(bag, mat, shadow = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(bag.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(bag.n, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(bag.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(bag.u, 2));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; m.userData.ids = bag.id; return m;
}

const CSS = `
.stw.runde .s-lbl.bubble,.stw.runde #s-banner,.stw.runde .s-top,.stw.runde .s-bottom,.stw.runde #s-fix,.stw.runde .s-skip,.stw.runde #s-sheet{display:none !important}
.stw .s-lbl.s-rw{font-size:18px;font-weight:800;padding:6px 14px;border-width:3px;box-shadow:0 4px 14px rgba(0,0,0,.3);transition:background .4s}
.stw .s-lbl.s-rw.ok{animation:rwOk .6s}.stw .s-lbl.s-rw.nein{animation:rwNo .5s}
@keyframes rwOk{50%{scale:1.3}}@keyframes rwNo{25%,75%{margin-left:-8px}50%{margin-left:8px}}
.stw{position:fixed;inset:0;z-index:60;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;font-family:inherit;color:#1A1D26;background:#7FB2E5}
.stw canvas{display:block;width:100%;height:100%;touch-action:none}
.stw [hidden]{display:none!important}
.stw .s-top{position:absolute;left:0;right:0;top:0;display:flex;gap:8px;align-items:center;padding:calc(10px + env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) 0 max(12px,env(safe-area-inset-left,0px));pointer-events:none}
.stw .s-top>*{pointer-events:auto}
.stw .s-btn{appearance:none;border:0;border-radius:14px;background:rgba(255,253,248,.95);color:#1A1D26;font:700 15px/1 inherit;font-family:inherit;min-height:44px;min-width:44px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 0 rgba(0,0,0,.18);cursor:pointer}
.stw .s-btn:active{transform:translateY(1px);box-shadow:none}
.stw .s-btn[disabled]{opacity:.6}
.stw .s-sign{flex:1;min-width:0;background:var(--s-ink,#1C3F94);color:#fff;border:2px solid #fff;outline:2px solid var(--s-ink,#1C3F94);border-radius:10px;padding:6px 12px;font-weight:800;font-size:17px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stw .s-sign small{display:block;font-weight:400;font-size:12px;opacity:.92;margin-top:2px}
.stw .s-bottom{position:absolute;left:0;right:0;bottom:0;display:grid;gap:8px;padding:0 max(12px,env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px));pointer-events:none}
.stw .s-bottom>*{pointer-events:auto;max-width:460px}
.stw .s-hint{background:#F2B705;color:#3A2A00;justify-content:flex-start;text-align:left}
.stw .s-task{display:flex;align-items:center;gap:8px;background:#1C3F94;color:#fff;border-radius:16px;padding:8px 10px 8px 14px;box-shadow:0 6px 20px rgba(0,0,0,.2);font-weight:800;font-size:17px;pointer-events:auto}
.stw .s-task small{display:block;font-weight:400;font-size:13px;opacity:.85}
.stw .s-task .s-btn{min-height:38px;min-width:38px;padding:0 10px}
.stw .s-goal{background:rgba(255,253,248,.95);border-radius:18px;padding:12px 14px;box-shadow:0 6px 20px rgba(0,0,0,.18)}
.stw .s-goal .r{display:flex;justify-content:space-between;gap:10px;font-size:14px;color:#4A5060}
.stw .s-goal b.n{display:block;font-size:19px;line-height:1.15;margin:2px 0 8px}
.stw .s-bar{height:10px;border-radius:6px;background:#E6E2D8;overflow:hidden}
.stw .s-bar i{display:block;height:100%;background:linear-gradient(90deg,#F2B705,#FF8A3D);border-radius:6px;transition:width .6s}
.stw.fest .s-bottom{display:none}.stw.schau .s-bottom,.stw.schau .s-top,.stw.schau .s-lbl{visibility:hidden}.stw .s-time{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 7px;background:rgba(20,22,28,.55);color:#fff;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border-radius:14px;padding:4px 12px;font-size:14px}
.stw .s-time input{flex:1;accent-color:#F2B705;height:32px;min-width:60px;width:0}.stw .s-time span:first-child{min-width:0}
.stw .s-time span{font-variant-numeric:tabular-nums;min-width:3em}
.stw .s-time button{min-height:30px;padding:0 8px}
.stw .s-ziel{position:relative}.stw .s-ziel .s-goal{padding-right:58px}
.stw .s-ziel .s-zu{position:absolute;right:8px;top:8px;background:rgba(26,29,38,.08);box-shadow:none}
.stw .s-klapp{display:flex;flex-wrap:wrap;gap:8px}
.stw .s-klapp button{appearance:none;border:1px solid rgba(255,255,255,.35);border-radius:14px;background:rgba(20,22,28,.5);color:#fff;font:700 14px/1.1 inherit;font-family:inherit;min-height:44px;padding:0 12px;text-shadow:0 1px 2px rgba(0,0,0,.6);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);cursor:pointer}
.stw .s-osm{position:absolute;right:max(10px,env(safe-area-inset-right,0px));top:calc(62px + env(safe-area-inset-top,0px));font-size:11px;color:#fff;text-shadow:0 1px 2px #000;pointer-events:auto}
.stw .s-osm a{color:#fff}
.stw .s-sheet{position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translate(-50%,130%);width:min(440px,calc(100% - 24px));max-height:70%;overflow:auto;background:rgba(255,253,248,.97);border-radius:22px;padding:16px 18px 18px;box-shadow:0 12px 40px rgba(0,0,0,.3);transition:transform .35s cubic-bezier(.2,.9,.3,1.2);z-index:3}
.stw .s-sheet.on{transform:translate(-50%,0)}
.stw .s-en{font-weight:800;font-size:32px;line-height:1.05;color:var(--s-ink,#1C3F94);margin:4px 44px 2px 0;overflow-wrap:anywhere}
.stw .s-de{font-size:18px;color:#3A4050}
.stw .s-fact{width:100%;border-collapse:collapse;margin:8px 0 4px;font-size:15px;color:#2A2F3C}.stw .s-fact th{text-align:left;font-weight:700;padding:4px 10px 4px 0;vertical-align:top;white-space:nowrap;color:#6A5A3A}.stw .s-fact td{padding:4px 0}.stw .s-fact tr+tr{border-top:1px solid rgba(0,0,0,.08)}
.stw .s-h{font-weight:800;font-size:15px;margin:12px 0 4px;color:#1A1D26}.stw .s-list{margin:0;padding-left:20px;font-size:15px;color:#3A4050;line-height:1.4}.stw .s-list li+li{margin-top:4px}
.stw .s-w{font-weight:500;min-height:38px}
.stw .s-how{margin-top:10px;font-size:15px;background:#F3EFE5;border-radius:12px;padding:10px 12px;color:#2E3340}
.stw .s-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.stw .s-pill{font-size:13px;background:#EDE8DC;border-radius:999px;padding:4px 10px;color:#3A4050;white-space:nowrap}
.stw .s-pill.gold{background:#FFE7A0;color:#6B4D00}
.stw .s-x{position:absolute;right:10px;top:10px;min-height:40px;min-width:40px;background:#EDE8DC}
.stw .s-act{background:var(--s-ink,#1C3F94);color:#fff}
.stw .s-act.red{background:#D7263D}
.stw .s-quiz{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.stw .s-quiz .s-btn{justify-content:center;font-size:16px;min-height:52px}
.stw .s-quiz .s-btn.ok{background:#2E7D4F;color:#fff}
.stw .s-quiz .s-btn.no{background:#D7263D;color:#fff}
.stw .s-banner{position:absolute;left:50%;top:28%;transform:translate(-50%,-50%) scale(.8);opacity:0;pointer-events:none;text-align:center;transition:all .35s cubic-bezier(.2,.9,.3,1.4);z-index:4;width:min(92vw,520px)}
.stw .s-banner.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.stw .s-banner .s-sign{display:inline-block;flex:none;font-size:clamp(22px,6vw,34px);padding:10px 20px;white-space:normal;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.stw .s-banner .s-sign small{font-size:15px;margin-top:6px}
.stw .s-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.stw .s-lbl{position:absolute;left:0;top:0;font-weight:800;font-size:13px;line-height:1;background:var(--s-ink,#1C3F94);color:#fff;border:1.5px solid #fff;border-radius:7px;padding:5px 8px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);will-change:transform}
.stw .s-lbl.lock{background:rgba(255,255,255,.88);color:#5A6070}
.stw .s-lbl.fern{background:rgba(255,255,255,.9);color:var(--s-ink,#1C3F94);font-size:12px;font-weight:700}
.stw .s-lbl.wort{background:#FFF8E7;color:var(--s-ink,#1C3F94);border:2px solid var(--s-ink,#1C3F94);border-radius:4px;font-size:14px;font-family:Georgia,serif;font-weight:700;padding:4px 8px}
.stw .s-lbl.wort.grau{background:#E4E4E4;color:#666;border-color:#999}
.stw .s-lbl.frage{background:#FFF3C4;color:#2A2A2A;border:2px solid #E0A000;border-radius:14px;font-size:15px;padding:6px 10px}
.stw .s-lbl.word{background:#fff;color:var(--s-ink,#1C3F94);border-color:var(--s-ink,#1C3F94);font-size:16px}
.stw .s-lbl.bubble{background:#fff;color:#2A2A2A;border:2px solid #F2B233;border-radius:14px;font-size:15px;padding:6px 10px}
.stw .s-lbl.bubble::after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-6px;border:6px solid transparent;border-top-color:#F2B233;border-bottom:0}
.stw .s-lbl.tap{pointer-events:auto;cursor:pointer}
.stw .s-skip{position:absolute;right:max(12px,env(safe-area-inset-right,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:4}
.stw .s-room{position:absolute;inset:0;z-index:5;pointer-events:none}
.stw .s-room .s-top{pointer-events:none}
.stw .s-rl{position:absolute;left:0;top:0;z-index:1;pointer-events:auto;cursor:pointer;font-weight:800;font-size:15px;line-height:1;background:#fff;color:var(--s-ink,#1C3F94);border:2px solid var(--s-ink,#1C3F94);border-radius:9px;padding:6px 9px;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.stw .s-rl small{display:block;font-weight:400;font-size:12px;color:#3A4050;margin-top:3px}
.stw .s-rl.found{background:var(--s-ink,#1C3F94);color:#fff}
.stw .s-rline{position:absolute;left:0;top:0;z-index:0;height:2px;background:rgba(255,255,255,.95);box-shadow:0 0 0 1px var(--s-ink,#1C3F94);transform-origin:0 50%;pointer-events:none}
.stw .s-rline::after{content:"";position:absolute;right:-5px;top:-3px;width:8px;height:8px;border-radius:50%;background:#fff;border:2px solid var(--s-ink,#1C3F94)}
.stw .s-rl.found small{color:#DDE4F5}
.stw .s-fade{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s;z-index:8}
.stw .s-fade.on{opacity:1}
.stw .s-geh{position:absolute;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));display:none;justify-content:center;gap:10px;z-index:9;pointer-events:none}
.stw.gehen .s-geh{display:flex}.stw.gehen .s-bottom,.stw.gehen #s-dist,.stw.gehen #s-find{display:none}.stw.gehen .s-sheet.on~.s-geh{display:none}
.stw .s-geh .s-btn{pointer-events:auto;min-width:62px;height:62px;font-size:26px;border-radius:31px;touch-action:none}
.stw .s-geh #s-gvor{min-width:120px;font-size:20px}.stw .s-geh #s-gtempo{font-size:24px}.stw .s-geh #s-gvor.an{background:#1C3F94;color:#fff}
.stw .s-load{position:absolute;inset:0;display:grid;place-items:center;font-weight:800;font-size:20px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.4)}
.stw .s-lade{z-index:30;background:#7FB2E5;align-content:center;gap:14px;text-align:center;padding:24px;transition:opacity .5s}.stw .s-lade.weg{opacity:0;pointer-events:none}
.stw .s-startbild{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}.stw .s-lade.bild{align-content:end;padding-bottom:max(72px,calc(env(safe-area-inset-bottom) + 60px));text-shadow:0 1px 6px rgba(0,0,0,.8)}
.stw .s-lade.bild::before{content:"";position:absolute;inset:55% 0 0;z-index:-1;background:linear-gradient(transparent,rgba(15,25,50,.55))}
.stw .s-lade small{display:block;font-size:15px;font-weight:600;opacity:.9;margin-top:4px}
.stw .s-linie{display:inline-block;border-radius:999px;padding:4px 14px;font-size:16px;text-shadow:none}.stw .s-halt{background:#1C3F94;color:#fff;border:3px solid #fff;border-radius:6px;padding:8px 16px;margin:10px auto 14px;font-size:24px;width:fit-content;max-width:80vw;text-shadow:none}
.stw .s-karte{display:block;width:min(100%,300px);margin:6px auto;border-radius:6px;box-shadow:0 3px 14px rgba(0,0,0,.35)}
.stw .s-bar{width:min(70vw,320px);height:10px;border-radius:6px;background:rgba(255,255,255,.35);overflow:hidden;margin:0 auto}
.stw .s-bar i{display:block;height:100%;width:100%;background:#fff;border-radius:6px;transform-origin:left;transform:scaleX(.04);animation:s-lade var(--d,6s) cubic-bezier(.2,.6,.4,1) forwards}
@keyframes s-lade{to{transform:scaleX(.92)}}
@media (prefers-reduced-motion: reduce){.stw .s-sheet,.stw .s-banner{transition:none}}
`;

// Wie viele Häuser warten auf ihren Bau? (für die Kachel; ohne Daten nutzbar)
export function pending(cards, state) {
  const all = [state, ...Object.values(state.tv || {})], have = new Set(all.flatMap(s => (s.built || []).map(b => b.id)));
  return cards.filter(c => c.level >= SIT && !have.has(c.id)).length + all.reduce((n, s) => n + Math.max(0, (s.built || []).length - (s.seen || 0)), 0);
}

export function makeWorld(cityUrl, opt = {}) {
  return { open: (root, api) => openCity(cityUrl, root, api, opt), pending, vorladen: st => vorladen(cityUrl, st) };
}

// Vorladen (David 19.12.): Wer Französisch lernt, bekommt die Dateien seines Viertels schon im Hintergrund,
// damit die Welt beim Öffnen nicht so lange lädt. Nur laden, nichts bauen; sw.js legt die Dateien im Offline-Speicher ab.
// Nicht über mobile Daten und nicht im Datensparmodus.
// Fertige Netze der Wahrzeichen (city.netze: Bauart -> Datei in modelle/): vor dem Bauen geladen, denn die Baustelle misst die Form.
// "VKM2": Kopf, Kasten, Punkte als 16 bit, Indizes, Farben je Punkt (tools/modelle/)
const NETZ = {};
// Neuer Bautyp oder Platz für ein Wahrzeichen (stadt.json „marken“): So bleiben die großen Viertel-Dateien unverändert und kein Gerät lädt sie neu
function markenNeu(city, teil, d) { const neu = city.marken?.[teil.replace(/\.json$/, "")]; if (neu) for (const m of d.landmarks || []) if (neu[m.name]) Object.assign(m, neu[m.name]);
  for (const m of d.landmarks || []) if (m.brunnen && d.fountains) d.fountains = d.fountains.filter((_, i, a) => { const k = i - i % 2; return Math.hypot(a[k] / 10 - m.x, a[k + 1] / 10 - m.z) > m.brunnen; });   // Brunnen, den das Wahrzeichen selbst mitbringt
  for (const [i, r] of Object.entries(city.grundrisse?.[teil.replace(/\.json$/, "")] || {})) if (d.b?.[i]) d.b[i] = [...d.b[i].slice(0, 5), ...r];   // Nachbarhaus, das ein Wahrzeichen überdecken würde, mit berichtigtem Grundriss
  for (const [i, r] of Object.entries(city.strassen?.[teil.replace(/\.json$/, "")] || {})) if (d.roads?.[i]) d.roads[i] = r; }   // einzelne Straßen mit berichtigtem Verlauf (abgeschnittene Brückenrampen)
async function netzeLaden(city, cityUrl, marken) {
  await Promise.all([...new Set(marken.map(m => m.type))].filter(t => city.netze?.[t] && !NETZ[t]).map(async t => { try {
    const r = await fetch(new URL("modelle/" + city.netze[t], cityUrl)); if (!r.ok) throw r.status; const b = await r.arrayBuffer(), dv = new DataView(b), nv = dv.getUint32(4, true), ni = dv.getUint32(8, true);
    const lo = [0, 1, 2].map(i => dv.getFloat32(12 + i * 4, true)), hi = [0, 1, 2].map(i => dv.getFloat32(24 + i * 4, true)), q = new Uint16Array(b, 36, nv * 3), pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = lo[i % 3] + q[i] / 65535 * (hi[i % 3] - lo[i % 3]);
    const at = Math.ceil((36 + nv * 6) / 4) * 4; const en = at + ni * 4 + nv * 3; NETZ[t] = { pos, idx: new Uint32Array(b, at, ni), farbe: new Uint8Array(b, at + ni * 4, nv * 3), rumpf: b.byteLength >= en + 4 ? dv.getUint32(en, true) : ni };  } catch (e) { console.warn("Netz nicht geladen", t, e); } }));
}
// Feine Fassadenteile für die Nähe ("VKM3": Punkte und Bildlage 16 bit, Indizes, Richtungen 8 bit; dazu <name>.webp Farbe und <name>-n.webp Feinform)
async function feinLaden(cityUrl, name) {
  const u = e => new URL("modelle/" + name + e, cityUrl), r = await fetch(u(".vkm")); if (!r.ok) throw r.status; const b = await r.arrayBuffer(), dv = new DataView(b), nv = dv.getUint32(4, true), ni = dv.getUint32(8, true);
  const lo = [0, 1, 2].map(i => dv.getFloat32(12 + i * 4, true)), hi = [0, 1, 2].map(i => dv.getFloat32(24 + i * 4, true)), q = new Uint16Array(b, 36, nv * 3), pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = lo[i % 3] + q[i] / 65535 * (hi[i % 3] - lo[i % 3]);
  const at = Math.ceil((36 + nv * 10) / 4) * 4, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Uint16Array(b, 36 + nv * 6, nv * 2), 2, true));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(b, at + ni * 4, nv * 3), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, at, ni), 1));
  const L = new THREE.TextureLoader(), [farbe, form] = await Promise.all([L.loadAsync(u(".webp").href), L.loadAsync(u("-n.webp").href)]); farbe.colorSpace = THREE.SRGBColorSpace; farbe.anisotropy = form.anisotropy = 4; return { g, farbe, form };
}
async function vorladen(cityUrl, state = {}) {
  const net = navigator.connection; if (!navigator.onLine || net?.saveData || net?.type === "cellular") return false;
  const city = await (await fetch(cityUrl)).json(), fr = Math.min(city.teile.length, state.frei || 1), TK = t => t.replace(/\.json$/, "");
  const teil = city.teile.slice(0, fr).find(t => TK(t) === state.auf) || city.teile[fr - 1] || city.teile[0];
  const urls = [new URL(teil, cityUrl), new URL("boden-" + TK(teil) + ".webp", cityUrl), ...(city.daecher ? [new URL(city.daecher + teil, cityUrl)] : []),
    ...["baeume.json", "autos4.json", "figuren-fern.json", "figuren3.json", "../vendor/GLTFLoader.js", "../vendor/BufferGeometryUtils.js", "../vendor/meshopt_decoder.module.js", "tiere/eichhoernchen.glb", ...(city.rehe ? ["tiere/hirsch.glb"] : [])].map(f => new URL(f, import.meta.url)), ...Object.values(city.netze || {}).map(f => new URL("modelle/" + f, cityUrl))];
  for (const u of urls) { try { const r = await fetch(u); if (r.ok) await r.arrayBuffer(); } catch (e) {} }   // nacheinander, damit das Handy nicht stockt
  await stadtVorladen(city, cityUrl);
  return true;
}

// Danach die ganze übrige Stadt (David 23.12.): alle 500-m-Kacheln, je Stadt 4 bis 5 MB Download und rund 12 MB Speicher.
// Nur was im Offline-Speicher noch fehlt; bricht das Laden ab, geht es beim nächsten Start weiter.
// Nur im WLAN: Das iPhone verrät die Verbindungsart nicht, dort kommen die Kacheln wie bisher erst beim Hinfliegen.
async function stadtVorladen(city, cityUrl) {
  const wlan = () => { const net = navigator.connection; return navigator.onLine && !net?.saveData && (net?.type ? net.type !== "cellular" : !/iPhone|iPod|Android/.test(navigator.userAgent)); };
  if (!city.kacheln || !wlan() || !navigator.serviceWorker?.controller || !window.caches) return;   // ohne sw.js würde nichts gespeichert
  try {
    const platz = await navigator.storage?.estimate?.(); if (platz?.quota && platz.quota - platz.usage < 60e6) return;
    const KU = new URL(city.kacheln, cityUrl), ixU = new URL("index.json", KU), ix = await (await fetch(ixU)).json();
    await new Promise(r => setTimeout(r, 1500));   // sw.js legt die Übersicht nebenbei ab: erst dann ist der richtige Speicher zu erkennen
    const nr = k => +k.match(/\d+$/)[0], namen = (await caches.keys()).filter(k => /-kacheln-\d+$/.test(k)).sort((a, b) => nr(b) - nr(a));
    let da = null; for (const k of namen) { const c = await caches.open(k); if (await c.match(ixU, { ignoreSearch: true })) { da = new Set((await c.keys()).map(q => new URL(q.url).pathname)); break; } }
    if (!da) return;
    const fehlt = Object.keys(ix.k).map(k => new URL(k + ".json", KU)).filter(u => !da.has(u.pathname));
    let fehler = 0; const holen = async () => { while (fehlt.length && fehler < 5 && wlan()) { try { const r = await fetch(fehlt.shift()); if (r.ok) await r.arrayBuffer(); else fehler++; } catch (e) { fehler++; } } };
    await Promise.all([holen(), holen(), holen()]);
  } catch (e) {}
}

// Startbild (David 23.12.): Beim Schließen merkt sich das Gerät ein kleines Bild der Stadt; beim nächsten Öffnen steht es sofort da, dahinter wird gebaut.
// Liegt nur auf dem Gerät (Cache „welt-startbild“, ein Bild je Stadtteil), nicht im Spielstand. sw.js lässt diesen Speicher bei Updates stehen.
const BILDER = "welt-startbild", bildUrl = (cityUrl, teil) => cityUrl.replace(/stadt\.json.*$/, "startbild-" + (teil || "0") + ".jpg");
async function bildLaden(cityUrl, teil, haeuser) {
  try { if (!(await caches.has(BILDER))) return null; const r = await (await caches.open(BILDER)).match(bildUrl(cityUrl, teil)); if (!r || +r.headers.get("x-haeuser") > haeuser) return null;   // mehr Häuser als im Spielstand: Bild gehört zu einem anderen Stand
    return URL.createObjectURL(await r.blob()); } catch (e) { return null; } }
// Himmel hinter der Stadt: Verlauf wie im Stil der Seite, für Bilder aus der Grafik (die ist dort durchsichtig)
function himmel(g, el, h) { const st = getComputedStyle(el).backgroundImage.match(/rgb\([^)]*\)/g) || ["#7FB2E5", "#CFE7F7"], v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, st[0]); v.addColorStop(.75, st[1] || st[0]); return v; }
function bildMerken(cityUrl, teil, haeuser, quelle) {
  try { const k = Math.min(1, 900 / Math.max(quelle.width, quelle.height)), c = document.createElement("canvas"); c.width = Math.round(quelle.width * k); c.height = Math.round(quelle.height * k);
    const g = c.getContext("2d"); g.fillStyle = himmel(g, quelle.parentElement, c.height); g.fillRect(0, 0, c.width, c.height);
    g.drawImage(quelle, 0, 0, c.width, c.height);
    c.toBlob(b => { if (b) caches.open(BILDER).then(q => q.put(bildUrl(cityUrl, teil), new Response(b, { headers: { "content-type": "image/jpeg", "x-haeuser": String(haeuser) } }))).catch(() => {}); }, "image/jpeg", .72); } catch (e) {} }

// Offen gehaltene Stadt (David 23.12.): Beim Schließen bleibt die fertige Stadt im Arbeitsspeicher, das nächste Öffnen ist dann fast sofort da.
// Höchstens eine, höchstens 10 Minuten, und nur 1 Minute, wenn die App im Hintergrund liegt. Schwache Geräte und iPhones (wenig Speicher je Seite) räumen gleich auf.
let GEPARKT = null;
const parkenOk = () => !(navigator.deviceMemory < 4) && !/iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

const LEICHT = "vokabelkasten.welt.leicht2";   // „1“ = leichte Darstellung (Sparmodus) nach einem echten Grafik-Absturz
async function openCity(cityUrl, root, api, opt = {}) {
  { const g = GEPARKT; GEPARKT = null; if (g) { const da = g.cityUrl === cityUrl && g.root === root && g.state === api.state && !api._auf && !api.teil && g.zurueck(api); if (da) return da; g.weg(); } }
  const api0 = api;
  if (!document.getElementById("stadt-css")) { const st = document.createElement("style"); st.id = "stadt-css"; st.textContent = CSS; document.head.append(st); }
  const el = document.createElement("div"); el.className = "stw";
  // Ladebalken (David 22.12.): Das Bauen blockiert die Seite, darum läuft der Balken als CSS-Übergang (läuft auch, während gerechnet wird).
  // Dauer = zuletzt gemessene Ladezeit auf diesem Gerät. Dazu ein kurzer Satz in der Fremdsprache.
  const T0 = performance.now(); let ladeS = 6; try { ladeS = clamp(+localStorage.getItem("vokabelkasten.welt.ladezeit") || 6, 2, 30); } catch (e) {}
  const SAETZE_L = /barcelona/.test(cityUrl) ? [["¡Construimos la ciudad!", "Wir bauen die Stadt!"], ["¡Bienvenidos a Barcelona!", "Willkommen in Barcelona!"], ["¿Listos?", "Seid ihr bereit?"]] : /london/.test(cityUrl) ? [["Let's build the city!", "Wir bauen die Stadt!"], ["Welcome to London!", "Willkommen in London!"], ["Are you ready?", "Bist du bereit?"]]
    : [["On construit la ville !", "Wir bauen die Stadt!"], ["Bienvenue à Paris !", "Willkommen in Paris!"], ["Tu es prêt ?", "Bist du bereit?"]];
  const [sF, sD] = SAETZE_L[Math.floor(Math.random() * SAETZE_L.length)];
  el.innerHTML = `<div class="s-load s-lade"><div>${esc(sF)}<small>${esc(sD)}</small></div><div class="s-bar"><i></i></div></div>`;
  if (api._fahrt) { const f = api._fahrt; el.querySelector(".s-lade > div").innerHTML = `<div class="s-linie" style="background:${f.farbe};color:${f.schrift}">🚇 ${esc(f.linie)}</div><div class="s-halt">${esc(f.halt)}</div>${esc(f.satz)}<br>${esc(f.dazu)}<small>${esc(f.de)}</small>`; }
  root.append(el);
  const ladeEl = el.querySelector(".s-lade"), balken = ladeEl.querySelector("i");
  balken.style.setProperty("--d", ladeS + "s");
  let startbild = false; const bildTeil = api.teil ? null : api._auf || api.state.auf, bildStand = bildTeil && (api.state.tv?.[bildTeil] || api.state).built?.length;
  const bildDa = !bildStand ? null : bildLaden(cityUrl, bildTeil, bildStand).then(async u => { if (!u) return; const im = new Image(); im.src = u; await im.decode(); if (!ladeEl.isConnected || ladeEl.classList.contains("weg")) return; startbild = true;
    im.className = "s-startbild"; im.alt = ""; ladeEl.prepend(im); ladeEl.classList.add("bild"); setTimeout(() => URL.revokeObjectURL(u), 1000); await new Promise(q => requestAnimationFrame(() => setTimeout(q))); }).catch(() => {});
  let city, data, teilFile;
  try {
    city = await (await fetch(cityUrl)).json();
    // Stadtteil: api.teil (Tests) wählt fest; sonst der zuletzt besuchte der freigespielten (state.auf), anfangs der erste
    const R0 = api.state, fr = Math.min(city.teile.length, R0.frei || 1), TK = t => t.replace(/\.json$/, "");
    teilFile = city.teile.find(t => api.teil && t.startsWith(api.teil)) || city.teile.slice(0, fr).find(t => TK(t) === (api._auf || R0.auf)) || city.teile[fr - 1] || city.teile[0];
    // Dachformen aus LiDAR (nur London, tools/dachformen.py) gleichzeitig holen; fehlt die Datei, bleiben die einfachen Dächer
    const dp = city.daecher ? fetch(new URL(city.daecher + teilFile, cityUrl)).then(r => r.ok ? r.json() : null).catch(() => null) : null;
    data = await (await fetch(new URL(teilFile, cityUrl))).json(); const dd = await dp; if (dd?.d?.length === data.b.length) data.dach = dd.d;
    markenNeu(city, teilFile, data);
    if (city.kanal?.[TK(teilFile)]) data.kanal = await fetch(new URL(city.kanal[TK(teilFile)], cityUrl)).then(r => r.ok ? r.json() : null).catch(() => null);   // Kanal mit Schleusen; ohne Datei bleibt der Boden zu
    if (city.bahn?.[TK(teilFile)]) data.bahn = await fetch(new URL(city.bahn[TK(teilFile)].datei, cityUrl)).then(r => r.ok ? r.json() : null).catch(() => null);   // Bahnviadukt
    if (city.netze) await netzeLaden(city, cityUrl, data.landmarks);
  } catch (e) {
    el.querySelector(".s-load").textContent = "Die Welt konnte nicht geladen werden.";
    const b = document.createElement("button"); b.className = "s-btn"; b.style.cssText = "position:absolute;left:14px;top:14px"; b.textContent = "✕"; b.onclick = () => { el.remove(); api.onClose(); }; el.append(b);
    return;
  }
  if (bildDa) await Promise.race([bildDa, new Promise(q => setTimeout(q, 300))]);   // erst das Startbild malen, dann bauen (das Bauen blockiert die Seite)
  el.style.setProperty("--s-ink", city.farbe || "#1C3F94");
  const [LAT, LON] = data.origin;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
  // leichte Darstellung für schwache Handys: wird gemerkt, sobald die Grafik einmal abgestürzt ist (oder ?leicht in der Adresse)
  // Bis w49 schaltete schon das normale Schließen der Welt die leichte Darstellung ein (close() gibt die Grafik frei, das sah aus wie ein Absturz).
  // Darum zählt der alte Vermerk nicht mehr; stürzt die Grafik wirklich ab, setzt sie den neuen (LEICHT) und die Welt öffnet sich leicht neu.
  let lite = /[?&]leicht/.test(location.search); try { localStorage.removeItem("vokabelkasten.welt.leicht"); lite = lite || localStorage.getItem(LEICHT) === "1"; } catch (e) {}

  // ---------- Gelände: echte Höhen (IGN) als Raster, sonst ein Hügel aus den Daten ----------
  const HL = data.hill, DEM = data.dem, EXTW = data.radius + 260, GNW = DEM ? (small ? 320 : 480) : small ? 120 : 170;
  const demH = DEM ? Float32Array.from(DEM.h, v => v / 10) : null;
  const hRaw = DEM ? (x, z) => { const n = DEM.n, fx = clamp((x - DEM.x0) / DEM.step, 0, n - 1.001), fz = clamp((z - DEM.z0) / DEM.step, 0, n - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * n + i;
      return (demH[k] * (1 - u) + demH[k + 1] * u) * (1 - v) + (demH[k + n] * (1 - u) + demH[k + n + 1] * u) * v; }
    : null;
  // feines Raster (1 m) am Hügel; zum Rand hin über 12 m in das grobe Raster übergeblendet
  const DF = data.demf, dfH = DF ? Float32Array.from(DF.h, v => v / 10) : null;
  const hFine = (x, z, c) => { const fx = (x - DF.x0) / DF.step, fz = (z - DF.z0) / DF.step; if (fx < 0 || fz < 0 || fx > DF.nx - 1.001 || fz > DF.nz - 1.001) return c;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * DF.nx + i, h = (dfH[k] * (1 - u) + dfH[k + 1] * u) * (1 - v) + (dfH[k + DF.nx] * (1 - u) + dfH[k + DF.nx + 1] * u) * v;
    const e = Math.min(fx, fz, DF.nx - 1 - fx, DF.nz - 1 - fz) * DF.step, f = clamp(e / 12, 0, 1); return c + (h - c) * f * f * (3 - 2 * f); };
  const hBase = DEM ? (DF ? (x, z) => hFine(x, z, hRaw(x, z)) : hRaw) : null;
  // Stützmauern (OSM): hinter der Mauer liegt eine Ebene auf Höhe der Mauerkrone (aufgefüllt bis der Hang höher ist), am Ende sanft auslaufend
  const RW = [], RWB = new Map(), RWC = 16, RWD = 22;
  if (DEM && !DF && data.walls) data.walls.forEach(r => { if (r[0] !== 1) return; const p = decode(r, 2), H = r[1] / 10;     // mit feinen LiDAR-Höhen nicht nötig
    for (let k = 0; k + 1 < p.length; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], l = Math.hypot(bx - ax, bz - az); if (l < .3) continue;
      let nx = (bz - az) / l, nz = -(bx - ax) / l; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (hBase(mx + nx * 4, mz + nz * 4) < hBase(mx - nx * 4, mz - nz * 4)) { nx = -nx; nz = -nz; }          // n zeigt zur hohen Seite
      const lo = Math.min(hBase(ax - nx * 1.5, az - nz * 1.5), hBase(bx - nx * 1.5, bz - nz * 1.5)), hi = Math.max(hBase(mx + nx * 4, mz + nz * 4), lo + 1.5), top = H > 1 ? Math.max(lo + H, hi) : hi;
      const w = { ax, az, bx, bz, l, nx, nz, top }; RW.push(w);
      for (let cx = Math.floor((Math.min(ax, bx) - RWD) / RWC); cx <= Math.floor((Math.max(ax, bx) + RWD) / RWC); cx++) for (let cz = Math.floor((Math.min(az, bz) - RWD) / RWC); cz <= Math.floor((Math.max(az, bz) + RWD) / RWC); cz++) { const key = cx * 4096 + cz; if (!RWB.has(key)) RWB.set(key, []); RWB.get(key).push(w); } } });
  const hGround = DEM ? (x, z) => { const h0 = hBase(x, z), list = RW.length && RWB.get(Math.floor(x / RWC) * 4096 + Math.floor(z / RWC)); if (!list) return h0;
      let h = h0; for (const w of list) { const dx = w.bx - w.ax, dz = w.bz - w.az, t = ((x - w.ax) * dx + (z - w.az) * dz) / (w.l * w.l); if (t < -.02 || t > 1.02) continue;
        const sd = (x - w.ax - dx * t) * w.nx + (z - w.az - dz * t) * w.nz; if (sd < 0 || sd > RWD) continue;
        const f = clamp((sd - RWD * .6) / (RWD * .4), 0, 1), lift = Math.max(0, w.top - h0) * (1 - f * f * (3 - 2 * f)); h = Math.max(h, h0 + lift); }
      return h; }
    : HL ? (x, z) => { const dx = x - HL.xz[0], dz = z - HL.xz[1]; return HL.height * Math.exp(-Math.pow((dx * dx + dz * dz) / (HL.sigma * HL.sigma), (HL.power || 2) / 2)); } : () => 0;

  // Brücken (OSM bridge=yes): Fahrbahn gerade von Ufer zu Ufer, mindestens 5 m über dem Wasser; Autos und Leute gehen darüber, das Gelände darunter bleibt
  const WL = data.waterLevel != null ? data.waterLevel / 10 : null, BR = [], BRB = new Map(), BRC = 16, BRUECKE = new Map();
  (data.bridges || []).forEach(i => { const r = data.roads[i]; if (!r) return; const p = decode(r, 2), w = r[0] / 10 / 2 + .6; let L = 0; const cum = [0];
    for (let k = 1; k < p.length; k++) cum.push(L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])); if (L < 4) return;
    const lift = h => WL != null && h < WL + 3 ? WL + 6 : h, h0 = lift(hGround(...p[0])), h1 = lift(hGround(...p.at(-1))), deck = d => { const t = d / L, lin = h0 + (h1 - h0) * t; return WL != null && L > 40 ? Math.max(lin, WL + 5 + 1.2 * Math.sin(Math.PI * t)) : lin; };
    for (let k = 0; k + 1 < p.length; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], l = cum[k + 1] - cum[k]; if (l < .1) continue; const sg = { ax, az, bx, bz, l, w, d0: cum[k], deck, ri: i };
      BR.push(sg); for (let cx = Math.floor((Math.min(ax, bx) - w) / BRC); cx <= Math.floor((Math.max(ax, bx) + w) / BRC); cx++) for (let cz = Math.floor((Math.min(az, bz) - w) / BRC); cz <= Math.floor((Math.max(az, bz) + w) / BRC); cz++) { const key = cx * 4096 + cz; if (!BRB.has(key)) BRB.set(key, []); BRB.get(key).push(sg); } } });
  const bridgeAt = (x, z) => { const list = BR.length && BRB.get(Math.floor(x / BRC) * 4096 + Math.floor(z / BRC)); if (!list) return null; let best = null;
    for (const b of list) { const dx = b.bx - b.ax, dz = b.bz - b.az, t = clamp(((x - b.ax) * dx + (z - b.az) * dz) / (b.l * b.l), 0, 1); if (Math.hypot(x - b.ax - dx * t, z - b.az - dz * t) > b.w) continue;
      const h = b.deck(b.d0 + t * b.l); if (best === null || h > best) best = h; } return best; };
  const hAt = BR.length ? (x, z) => { const g = hGround(x, z), b = bridgeAt(x, z); return b !== null && b > g ? b : g; } : hGround;

  // ---------- Häuser aus den Daten ----------
  const DIST = data.districts;                    // [Name, x, z, Vorsprung]
  const N = data.b.length, meta = new Array(N);
  for (let i = 0; i < N; i++) {
    const row = data.b[i], pts = ccw(decode(row, 5));
    let a = 0, cx = 0, cz = 0, lo = 1e9;
    for (let k = 0, j = pts.length - 1; k < pts.length; j = k++) a += (pts[j][0] + pts[k][0]) * (pts[j][1] - pts[k][1]);
    a = Math.abs(a / 2); pts.forEach(p => { cx += p[0]; cz += p[1]; lo = Math.min(lo, hAt(p[0], p[1])); }); cx /= pts.length; cz /= pts.length;
    const kind = row[1], g = hAt(cx, cz);
    const est = kind === 6 ? 4 + hash(i) * 3 : a < 25 ? 3.2 : (g > (HL?.height ?? 60) * .55 ? 2 + Math.floor(hash(i) * 3) : 4 + Math.floor(hash(i + 7) * 3)) * 3.1 + .8;
    const df = data.dach?.[i] || null, h = df ? (df.length > 2 ? Math.max(df[5], df[6]) : df[1]) / 10 : row[0] ? row[0] / 10 : est;   // gemessen: h bis zum First
    let d = 0, dd = 1e9; DIST.forEach(([, x, z, bonus], k) => { const q = Math.hypot(cx - x, cz - z) - bonus; if (q < dd) { dd = q; d = k; } });
    meta[i] = { i, pts, x: cx, z: cz, a, h, g, lo: lo - .5, top: g + h, kind, name: row[2] >= 0 ? data.names[row[2]] : "", shop: row[3], r: Math.sqrt(a / Math.PI), d, df, dach: data.dachstoff ? +data.dachstoff[i] || 0 : 0, st: data.stockwerke ? parseInt(data.stockwerke[i], 36) || 0 : 0 };
  }
  // Plätze aus rotem Ziegel mit Werksteinecken und hohen Schieferdächern (Place des Vosges): Häuser im Ring [innen, außen] um das Wahrzeichen
  (data.landmarks || []).forEach(mk => { if (!mk.ziegel) return; const cr = Math.cos(mk.rot || 0), sr = Math.sin(mk.rot || 0), [ri, ra] = mk.ziegel;
    meta.forEach(m => { const dx = m.x - mk.x, dz = m.z - mk.z, q = Math.max(Math.abs(dx * cr - dz * sr), Math.abs(dx * sr + dz * cr)); if (q > ri && q < ra) m.ziegel = 1; }); });
  // Reihenfolge je Viertel: vom Mittelpunkt nach außen
  // Häuser, die zu einem Wahrzeichen gehören (stadt.json „mitgebaut“, z. B. der Louvre-Palast zur Pyramide): kein Wort baut sie, sie wachsen mit der Baustelle
  const MITBAU = new Map(); Object.entries((city.mitgebaut || {})[teilFile.replace(/\.json$/, "")] || {}).forEach(([nm, l]) => { const mk = data.landmarks.find(m => m.name === nm); if (mk) l.forEach(i => i < N && MITBAU.set(i, mk)); });
  // Für einzelne mitgebaute Häuser gibt es eine eigene Bauart (opt.mitbau, z. B. welt/paris/louvre.js): Sie steht statt des einfachen Hauses da
  const PALAST = new Map(); for (const i of MITBAU.keys()) { const f = opt.mitbau?.[teilFile.replace(/\.json$/, "") + ":" + i]; if (f) PALAST.set(i, { f, g: null }); }
  // Häuser, an deren Stelle ein Wahrzeichen selbst gebaut ist (stadt.json „ersetzt“, z. B. das Eingangshaus vom Greenwich Market): Sie fallen weg, die Nummern der übrigen Häuser bleiben, damit Spielstände passen
  const ERSETZT = new Set(Object.values((city.ersetzt || {})[teilFile.replace(/\.json$/, "")] || {}).flat());
  const order = DIST.map(([, x, z], d) => meta.filter(m => m.d === d && !MITBAU.has(m.i) && !ERSETZT.has(m.i)).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)).map(m => m.i));
  const MARKS = data.landmarks;

  // ---------- Spielstand: wie bei Camden { built: [{id,en,de,t,b}], seen, dist, dSeen, tier, wait } + mk (gezeigte Wahrzeichen) ----------
  // Jeder Stadtteil hat seinen eigenen Spielstand: der erste liegt wie bisher direkt in api.state, die anderen in api.state.tv[name].
  // Neue Wörter bauen nur im neuesten freigespielten Stadtteil; ist er ganz offen (alle Viertel), wird der nächste frei (David 10.12.2026: „Nächstes Viertel nach Fertigstellung“).
  const ROOT = api.state, TKEY = f => f.replace(/\.json$/, ""), tIdx = city.teile.indexOf(teilFile), tKey = TKEY(teilFile);
  ROOT.tv = ROOT.tv || {}; const stOf = i => i === 0 ? ROOT : ROOT.tv[TKEY(city.teile[i])];
  const W = tIdx <= 0 ? ROOT : (ROOT.tv[tKey] = ROOT.tv[tKey] || {});
  const frei = () => Math.min(city.teile.length, ROOT.frei || 1), bauHier = api.teil ? true : tIdx === frei() - 1;
  if (!api.teil) ROOT.auf = tKey;
  (ROOT.tn = ROOT.tn || {})[tKey] = data.name;
  const elseIds = new Set(), elseDist = new Set(); city.teile.forEach((t, i) => { const s2 = i === tIdx ? null : stOf(i); if (s2) { (s2.built || []).forEach(b => elseIds.add(b.id)); (s2.dist || []).forEach(k => elseDist.add(k)); } });
  api = { ...api, teile: () => city.teile.slice(0, frei()).map(t => ({ key: TKEY(t), name: ROOT.tn[TKEY(t)] || (city.teilnamen || {})[TKEY(t)] || TKEY(t) })),
    switchTeil: k => { const f = (city.fahrt || {})[k]; openCity(cityUrl, root, { ...api0, teil: undefined, _auf: k, _fahrt: f }, opt); if (f) sprichAlle([[f.satz], [f.dazu]]); } };   // Fahrt mit Métro oder Tube: die Ansage läuft, während das neue Viertel lädt
  // Neuaufbau (David 04.12.2026): alte Spielstände einmal leeren, damit jeder die Stadt samt Baustellen neu entstehen sieht; der Lernstand bleibt, die Häuser kommen aus den sitzenden Wörtern zurück
  const NEUBAU = 1; if ((W.neubau || 0) < NEUBAU) { if (W.built?.length) { W.built = []; W.seen = 0; W.mk = []; W.tier = {}; } W.neubau = NEUBAU; }
  // Jahreszeit aus dem Datum (api.jahreszeit überschreibt, z. B. für Tests): Winter Schnee auf Dächern, Dezember Lichterketten, Frühling Blüten, Herbst buntes Laub
  const JZ = api.jahreszeit || (() => { const d = new Date(), m = d.getMonth() + 1, t = d.getDate(); return m === 12 || m <= 2 ? "winter" : (m === 3 && t >= 20) || m === 4 || (m === 5 && t <= 10) ? "fruehling" : m === 10 || m === 11 ? "herbst" : "sommer"; })();
  const SNOW = JZ === "winter" && city.wetter !== "mittelmeer" ? .55 : 0, XMAS = api.jahreszeit ? JZ === "winter" : new Date().getMonth() === 11, SNOWC = new THREE.Color("#F2F5F8");
  W.built = W.built || []; W.seen = W.seen || 0; W.dist = W.dist || []; W.dSeen = W.dSeen ?? W.dist.length; W.tier = W.tier || {}; W.mk = W.mk || [];
  const owner = new Int32Array(N).fill(-1), slotAt = DIST.map(() => 0), cnt = DIST.map(() => 0);
  const openD = () => Math.min(DIST.length - 1, W.dist.length);
  function nextSlot(atA = slotAt, n = cnt) {
    let best = -1, bf = 2;
    for (let d = 0; d <= openD(); d++) {
      const o = order[d]; while (atA[d] < o.length && owner[o[atA[d]]] >= 0) atA[d]++;
      if (atA[d] < o.length && n[d] / o.length < bf) { bf = n[d] / o.length; best = d; }
    }
    return best < 0 ? -1 : order[best][atA[best]];
  }
  const place = (b, k) => { owner[b] = k; cnt[meta[b].d]++; };
  if (W.built.some(w => w.b == null || w.b >= N)) W.built.forEach(w => w.b = null);
  W.built.forEach(w => { if (ERSETZT.has(w.b) || PALAST.has(w.b)) w.b = null; });   // ein Wort-Haus an dieser Stelle zieht auf den nächsten freien Bauplatz um
  W.built.forEach((w, k) => { if (w.b != null) place(w.b, k); });
  W.built.forEach((w, k) => { if (w.b == null) { w.b = nextSlot(); if (w.b >= 0) place(w.b, k); } });
  if (W.built.some(w => w.b < 0)) { W.built = W.built.filter(w => w.b >= 0); owner.fill(-1); cnt.fill(0); W.built.forEach((w, k) => place(w.b, k)); }
  let units = api.units ? api.units() : [];
  if (bauHier) units.filter(u => u.done && !W.dist.includes(u.key) && !elseDist.has(u.key) && !(W.alt || []).includes(u.key)).forEach(u => { if (W.dist.length < DIST.length - 1) W.dist.push(u.key); });
  const have = new Set(W.built.map(b => b.id)), wait = [];
  if (bauHier) api.cards().filter(c => c.level >= SIT && !have.has(c.id) && !elseIds.has(c.id)).forEach(c => {
    let b = nextSlot();
    while (b < 0 && W.dist.length < DIST.length - 1) { W.dist.push("voll:" + W.dist.length); b = nextSlot(); }
    if (b < 0) { wait.push(c.id); return; }
    place(b, W.built.length); W.built.push({ id: c.id, en: c.en, de: c.de, t: Date.now(), b });
  });
  W.wait = wait;
  // ganz offen → nächster Stadtteil frei; die wartenden Wörter bauen dort weiter
  let neuTeil = null; W.nd = DIST.length;
  if (bauHier && !api.teil && W.dist.length >= DIST.length - 1 && frei() < city.teile.length) { ROOT.frei = frei() + 1; neuTeil = TKEY(city.teile[ROOT.frei - 1]); ROOT.neu = ROOT.bau = neuTeil; (ROOT.tv[neuTeil] = ROOT.tv[neuTeil] || {}).alt = units.filter(u => u.done).map(u => u.key);   // schon geschaffte Units öffnen dort nichts mehr
    ROOT.tn[neuTeil] = (city.teilnamen || {})[neuTeil] || neuTeil; (ROOT.to = ROOT.to || {})[neuTeil] = (city.teilorte || {})[neuTeil] || "in " + ROOT.tn[neuTeil]; }
  else if (ROOT.neu && !api.teil && TKEY(city.teile[frei() - 1]) === ROOT.neu && tIdx !== frei() - 1) neuTeil = ROOT.neu;
  if (tKey === ROOT.neu) delete ROOT.neu;
  let fresh = Math.max(0, W.built.length - W.seen), startBuilt = W.built.length - fresh;
  const levelOf = new Map(api.cards().map(c => [c.id, c.level]));
  const tierNow = w => tierOf(levelOf.get(w.id) ?? SIT);
  const newDist = []; for (let d = W.dSeen + 1; d <= openD(); d++) newDist.push(d);
  api.save();

  let built = startBuilt, shownD = W.dSeen;                    // so viele Einträge aus W.built stehen schon; so viele Viertel sind ohne Nebel
  const shownTier = {};                                        // Stufe, die ein Haus gerade zeigt
  W.built.forEach((w, k) => { shownTier[w.b] = k < startBuilt ? Math.min(tierNow(w), W.tier[w.id] ?? 1) : tierNow(w); if (tierNow(w) < (W.tier[w.id] ?? 1)) shownTier[w.b] = tierNow(w); });
  const ups = []; for (let k = 0; k < startBuilt; k++) { const w = W.built[k]; if (tierNow(w) > (W.tier[w.id] ?? 1) && tierNow(w) >= 2) ups.push(k); else W.tier[w.id] = tierNow(w); }
  const isBuilt = b => owner[b] >= 0 && owner[b] < built;
  const builtIn = d => { let n = 0; for (let k = 0; k < built; k++) if (meta[W.built[k].b].d === d) n++; return n; };
  const markOn = m => m.d <= shownD && builtIn(m.d) > m.at;

  // ---------- Szene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: small ? "default" : "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1 : small ? 1.5 : 2));
  renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  el.prepend(renderer.domElement);   // Ladebalken bleibt stehen (nicht neu einfügen, sonst springt er zurück)
  // Stürzt die Grafik ab (zu wenig Grafikspeicher), die Welt in der leichten Darstellung neu öffnen
  let geparkt = false, parkUhr = 0, parkTag = "", bereit = false, ERGEBNIS = null;   // offen gehalten (parken/zurueck)
  let relaunch = null, geschlossen = false;   // geschlossen: close() gibt die Grafik selbst frei, das ist kein Absturz
  renderer.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); if (relaunch || geschlossen) return; if (geparkt) { wegwerfen(); return; }   // im Hintergrund holt sich das Handy den Speicher zurück: still aufräumen
    try { localStorage.setItem(LEICHT, "1"); } catch (e2) {}
    relaunch = lite ? "fail" : "lite"; setTimeout(() => restart(), 50); });
  renderer.debug.onShaderError = (gl, prog, vs, fs) => { console.warn("Welt: Shader-Fehler", gl.getProgramInfoLog(prog)); if (!relaunch && !lite) { try { localStorage.setItem(LEICHT, "1"); } catch (e) {} relaunch = "lite"; setTimeout(() => restart(), 50); } };
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#CFE7F7", 900, 3200);
  const camera = new THREE.PerspectiveCamera(42, 1, 2, 6000);
  const dispose = [];                                          // Texturen zum Aufräumen

  // Fassaden: eine Fensterachse je 3,6 m, ein Stockwerk je 3,1 m; Balkongitter und Fensterläden; nachts manche Fenster hell
  // Sätze der Stadt in ihrer Sprache: ohne Angabe in stadt.json Französisch (Paris), London setzt sie in city.saetze auf Englisch
  const SAETZE = Object.assign({ rufe: ["Attention !", "On y va !", "Bravo !", "Encore une pierre !", "Doucement !", "C'est lourd !", "Super !", "À droite !"],
    satzN: [["Regarde, {w} !", "Schau, {d}!"], ["J'adore {w} !", "Ich liebe {d}!", 1], ["Où est {w} ?", "Wo ist {d}?"], ["Tu vois {w} ?", "Siehst du {d}?", 1], ["Voilà {w} !", "Da ist {d}!"], ["Il me faut {w}.", "Ich brauche {d}.", 1]],
    satz0: [["Bonjour !", "Guten Tag!"], ["Il fait beau aujourd'hui.", "Heute ist schönes Wetter."], ["On va au café ?", "Gehen wir ins Café?"], ["Paris est magnifique !", "Paris ist wunderschön!"], ["Bonne journée !", "Einen schönen Tag!"], ["À bientôt !", "Bis bald!"]],
    voila: "Voilà {w} !", trouve: "Trouve {w} !", bravoVoila: "Bravo ! Voilà {w}.", bravoCest: "Bravo ! C'est {w}.", oui: "Oui, {w} !", toutBrille: "Bravo ! Tout brille !", bienJoue: "Bien joué !",
    hoehen: "Höhen © IGN" }, city.saetze || {}), SZ_ = (k, w) => SAETZE[k].replace("{w}", w);
  const FAC = city.fassade || {}, LONDON = FAC.stil === "london", BARCELONA = FAC.stil === "barcelona";   // London: Backstein-Reihenhäuser mit Schiebefenstern statt Pariser Fensterläden, Balkone und Mansarden
  // Fassadenbilder: gerechnet in 64 Einheiten je Fensterachse, gemalt mit FQ-facher Schärfe (auf Augenhöhe sieht man sie aus zwei Metern)
  const FQ = lite ? 2 : 4;
  // Glas mit gespiegeltem Himmel, Vorhang oder dunklem Zimmer dahinter
  const glas = (g, x, y, w, h, z) => { const v = g.createLinearGradient(x, y, x + w * .4, y + h); v.addColorStop(0, "#8FA6B8"); v.addColorStop(.35, "#5B6E80"); v.addColorStop(.6, "#36434F"); v.addColorStop(1, "#4B5A68"); g.clearRect(x, y, w, h); g.globalAlpha = .8; g.fillStyle = v; g.fillRect(x, y, w, h); g.globalAlpha = 1;   // Alpha .8 = Glas, daran erkennt es glasPatch()
    if (z % 3 === 0) { g.fillStyle = "rgba(240,235,224,.55)"; g.fillRect(x, y, w * .2, h); g.fillRect(x + w * .8, y, w * .2, h); g.fillStyle = "rgba(120,110,95,.25)"; for (let k = 0; k < 3; k++) { g.fillRect(x + w * .05 * (k + .6), y, .25, h); g.fillRect(x + w * (.83 + .05 * k), y, .25, h); } }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = "rgba(255,255,255,.13)"; g.beginPath(); g.moveTo(x + w * .15, y + h); g.lineTo(x + w * .6, y); g.lineTo(x + w * .85, y); g.lineTo(x + w * .4, y + h); g.fill(); g.restore();
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x, y, w, .7); g.fillRect(x, y, .5, h); };
  const putz = (g, w, h) => { for (let k = 0; k < 900; k++) { g.fillStyle = k % 2 ? "rgba(90,70,50,.035)" : "rgba(255,255,255,.05)"; g.fillRect(hash(k * 1.7) * w, hash(k * 2.9) * h, 1 + hash(k) * 5, .5 + hash(k + 3) * 2); } };
  const blumen = (g, x, y, n, dx, f) => { for (let k = 0; k < n * 3; k++) { g.fillStyle = ["#3F7A35", "#2F6428", "#5B9447"][k % 3]; g.beginPath(); g.ellipse(x + k * dx / 3, y + hash(k * 3.1) * 2.4, 1.5, .9, hash(k) * 3, 0, 7); g.fill(); }
    for (let k = 0; k < n * 2; k++) { g.fillStyle = (k + f) % 3 ? "#D7263D" : "#F0708A"; const bx = x + (k + hash(k * 5.3) * .6) * dx / 2, by = y - 1.6 + hash(k * 7.7) * 3; for (const [q, w] of [[-.55, 0], [.55, 0], [0, -.55], [0, .5]]) { g.beginPath(); g.arc(bx + q, by + w, .62, 0, 7); g.fill(); } g.fillStyle = "rgba(255,235,190,.8)"; g.fillRect(bx - .2, by - .2, .4, .4); } };
  const facade = (night, flowers) => canvasTex(256 * (night ? 1 : FQ), 256 * (night ? 1 : FQ), g => {
    if (!night) g.scale(FQ, FQ); g.fillStyle = night ? "#000" : "#FFFFFF"; g.fillRect(0, 0, 256, 256); if (!night) putz(g, 256, 256);
    if (LONDON) { if (!night) { for (let y = 0; y < 256; y += 4) for (let x = (y / 4) % 2 * 8 - 8; x < 256; x += 16) { const t = hash(((x + 256) % 256) * .37 + y * 1.3); g.fillStyle = t < .5 ? `rgba(60,30,15,${.13 * (1 - t * 2)})` : `rgba(255,235,210,${.16 * (t * 2 - 1)})`; g.fillRect(x, y, 16, 4); }
        g.fillStyle = "rgba(235,225,210,.30)"; for (let y = 0; y < 256; y += 4) { g.fillRect(0, y, 256, .5); for (let x = (y / 4) % 2 * 8; x < 256; x += 16) g.fillRect(x, y, .5, 4); } g.fillStyle = "rgba(50,30,20,.16)"; for (let y = 0; y < 256; y += 4) g.fillRect(0, y + .5, 256, .35); }
      for (let cx = 0; cx < 4; cx++) for (let cy = 0; cy < 4; cy++) { const x = cx * 64, y = cy * 64, lit = ((cx * 7 + cy * 13) % 5) < 2;
        if (night) { g.fillStyle = lit ? "#FFC97A" : "#000"; g.fillRect(x + 22, y + 10, 20, 42); continue; }
        g.fillStyle = "rgba(247,240,226,.8)"; g.fillRect(x + 18, y + 4.5, 28, 5.5); g.fillStyle = "rgba(80,60,40,.35)"; for (let k = 1; k < 7; k++) g.fillRect(x + 18 + k * 4, y + 4.5, .3, 5.5);   // Sturz aus Ziegeln
        g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x + 19, y + 9.6, 26, 45); g.fillStyle = "#F4F1EA"; g.fillRect(x + 20, y + 10.4, 24, 44);
        glas(g, x + 22.5, y + 12.8, 19, 18.6, cx + cy * 2); glas(g, x + 22.5, y + 33.4, 19, 18.4, cx + cy * 2);   // Schiebefenster, zwei Flügel
        g.fillStyle = "#F4F1EA"; g.fillRect(x + 31.4, y + 12.8, 1.2, 39); g.fillRect(x + 22.5, y + 21.6, 19, .8); g.fillRect(x + 22.5, y + 42.2, 19, .8); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + 20, y + 33, 24, .5);   // Sprossen
        g.fillStyle = "#EFEBE1"; g.fillRect(x + 18, y + 54, 28, 2.6); g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x + 18, y + 56.6, 28, .9);   // Fensterbank
        if (flowers) { g.fillStyle = "#3B3A38"; g.fillRect(x + 21, y + 50.5, 22, 3.8); blumen(g, x + 22, y + 48.6, 7, 2.9, cx + cy); } }
      return; }
    if (BARCELONA) {   // Eixample: hohe Balkontüren mit Holzläden, Steinrahmen mit Sturz, Zierband zwischen den Stockwerken; das Geländer ist echt gebaut (house())
      for (let cx = 0; cx < 4; cx++) for (let cy = 0; cy < 4; cy++) { const x = cx * 64, y = cy * 64, lit = ((cx * 7 + cy * 13) % 5) < 2, zu = (cx * 5 + cy * 3) % 4;
        if (night) { g.fillStyle = lit ? "#FFC97A" : "#000"; g.fillRect(x + 23, y + 13, 18, 46); continue; }
        g.fillStyle = "rgba(120,85,55,.16)"; g.fillRect(x, y + 1.6, 64, 3); g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(x, y + .6, 64, 1); g.fillStyle = "rgba(80,55,35,.3)"; g.fillRect(x, y + 4.6, 64, .5);
        g.strokeStyle = "rgba(120,80,50,.28)"; g.lineWidth = .5; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(x + 4 + k * 8, y + 3.1, 1.1, 0, 7); g.stroke(); }   // Zierband (Sgraffito)
        g.fillStyle = "rgba(70,50,30,.35)"; g.fillRect(x + 17.6, y + 7.4, 29, 56.6); g.fillStyle = "#F1E9DA"; g.fillRect(x + 18, y + 8, 28, 56); g.fillRect(x + 15.6, y + 6.4, 32.8, 3); g.fillStyle = "rgba(80,60,40,.4)"; g.fillRect(x + 15.6, y + 9.4, 32.8, .6);   // Steinrahmen, Sturz
        g.fillStyle = "rgba(90,70,50,.35)"; g.beginPath(); g.moveTo(x + 29.6, y + 6); g.lineTo(x + 34.4, y + 6); g.lineTo(x + 33.2, y + 11.6); g.lineTo(x + 30.8, y + 11.6); g.fill();   // Schlussstein
        glas(g, x + 22, y + 12, 20, 48, cx + cy * 3); g.fillStyle = "#6B4A33"; for (const [a, b, c, d] of [[22, 12, 20, 1.6], [22, 12, 1.5, 48], [40.5, 12, 1.5, 48], [31, 12, 2, 48], [22, 22, 20, 1.2], [22, 51, 20, 9]]) g.fillRect(x + a, y + b, c, d);
        g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + 23.6, y + 52.4, 7, 6); g.fillRect(x + 33.2, y + 52.4, 7, 6);
        const latten = (a, w, h) => { g.fillStyle = FAC.laden || "#5E7360"; g.fillRect(x + a, y + 12, w, h); for (let k = 0; k * 1.5 < h - 1; k++) { g.fillStyle = "rgba(0,0,0,.24)"; g.fillRect(x + a, y + 12.6 + k * 1.5, w, .5); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(x + a, y + 13.1 + k * 1.5, w, .3); } };
        if (zu === 1) latten(22, 20, 22); else if (zu === 2) latten(22, 9, 48); else { latten(18.6, 3.2, 48); latten(42.2, 3.2, 48); }   // Rollladen halb unten, ein Flügel zu oder beide offen
        if (lite) { g.fillStyle = "#1C1E24"; g.fillRect(x + 16, y + 44, 32, .9); for (let k = 0; k <= 16; k++) g.fillRect(x + 16 + k * 2, y + 44, .5, 19); }
        if (flowers) { g.fillStyle = "#A8603C"; for (const a of [18, 25, 39]) g.fillRect(x + a, y + 57, 6, 6); blumen(g, x + 19, y + 54.6, 8, 3.1, cx + cy); } }
      return; }
    for (let cx = 0; cx < 4; cx++) for (let cy = 0; cy < 4; cy++) {
      const x = cx * 64, y = cy * 64, lit = ((cx * 7 + cy * 13) % 5) < 2;
      if (night) { g.fillStyle = lit ? "#FFC97A" : "#000"; g.fillRect(x + 20, y + 12, 24, 38); continue; }
      g.fillStyle = "rgba(120,100,80,.16)"; g.fillRect(x, y + 60, 64, .8); g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x, y + 60.8, 64, 2); g.fillStyle = "rgba(90,70,50,.22)"; g.fillRect(x, y + 62.8, 64, .9);   // Gesims
      g.fillStyle = "rgba(110,90,70,.20)"; g.fillRect(x + 17.4, y + 9, 29.2, 42); g.fillStyle = "#FFFFFF"; g.fillRect(x + 18, y + 9.5, 28, 41); g.fillStyle = "rgba(90,70,50,.35)"; g.fillRect(x + 18, y + 11.4, 28, .6);   // Steinrahmen
      glas(g, x + 20, y + 12, 24, 38, cx + cy * 3); g.fillStyle = "#F3EDE1"; g.fillRect(x + 20, y + 12, 24, 1.4); g.fillRect(x + 20, y + 12, 1.3, 38); g.fillRect(x + 42.7, y + 12, 1.3, 38); g.fillRect(x + 31, y + 12, 2, 38); g.fillRect(x + 20, y + 22, 24, 1); g.fillRect(x + 20, y + 33, 24, 1);
      g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x + 31.9, y + 13.4, .3, 36);
      for (const lx of [x + 11.6, x + 45]) { g.fillStyle = "rgba(60,45,30,.3)"; g.fillRect(lx + .5, y + 12.6, 7.6, 38.4); g.fillStyle = FAC.laden || "#7D95AC"; g.fillRect(lx, y + 12, 7.4, 38);   // Läden mit Lamellen
        for (let k = 0; k < 24; k++) { if (k === 11 || k === 12) continue; g.fillStyle = "rgba(0,0,0,.20)"; g.fillRect(lx + 1, y + 13.6 + k * 1.46, 5.4, .55); g.fillStyle = "rgba(255,255,255,.20)"; g.fillRect(lx + 1, y + 14.15 + k * 1.46, 5.4, .3); } }
      g.fillStyle = "#1C1E24"; g.fillRect(x + 18, y + 39.6, 28, .9); g.fillRect(x + 18, y + 49, 28, .7); for (let k = 0; k <= 14; k++) g.fillRect(x + 18 + k * 1.97, y + 40, .45, 9.4);   // Fenstergitter
      g.strokeStyle = "#1C1E24"; g.lineWidth = .4; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(x + 20 + k * 3.94, y + 44.6, 1.4, 0, 7); g.stroke(); }
      if (flowers) { g.fillStyle = "#6B4A2E"; g.fillRect(x + 17, y + 46.4, 30, 5); g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(x + 17, y + 46.4, 30, .8); blumen(g, x + 18.5, y + 44.4, 9, 3.1, cx + cy); }
    }
  }, !night);
  const facT = facade(false), facF = facade(false, true), facN = facade(true); [facT, facF, facN].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; dispose.push(t); });
  // Fensterglas spiegelt tagsüber den Himmel, flach von der Seite gesehen stärker (Fresnel). Glas steht im Alphakanal des Fassadenbilds (siehe glas()), bei den fernen Kacheln (farbe) an der Farbe erkannt (David 23.12.)
  const GLANZ = { value: 1 }, ABEND = { value: 0 };   // ABEND 0 bis 1: Fenster gehen einzeln an, jedes zu seiner Zeit
  function glasPatch(mat, farbe) { if (mat.userData.glas) return mat; mat.userData.glas = 1; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); sh.uniforms.uGlanz = GLANZ; sh.uniforms.uAbend = ABEND;
      sh.fragmentShader = "uniform float uGlanz, uAbend;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        #ifdef USE_EMISSIVEMAP
        { vec2 fe = floor(vEmissiveMapUv * ${farbe ? "8.0" : "4.0"}); float wann = fract(sin(dot(mod(fe, 97.0), vec2(12.9898, 78.233))) * 43758.5453) * 0.9; totalEmissiveRadiance *= smoothstep(wann, wann + 0.08, uAbend); }
        #endif`).replace("#include <map_fragment>", `#include <map_fragment>
        float glas = 0.0;
        #ifdef USE_MAP
${farbe ? "{ vec3 sc = sampledDiffuseColor.rgb; float bd = sc.b - sc.r; glas = 0.5 * step(dot(sc, vec3(0.3, 0.59, 0.11)), 0.12) * smoothstep(0.02, 0.04, bd); }" : "glas = clamp((1.0 - sampledDiffuseColor.a) * 5.0, 0.0, 1.0);"}
        #endif`).replace("#include <opaque_fragment>", `#include <opaque_fragment>
        #ifdef USE_FOG
        { float fr = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0); fr = 0.2 + 0.8 * fr * fr * fr;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 0.7, glas * fr * uGlanz * 0.45); }
        #endif`); };
    mat.customProgramCacheKey = () => pk + (farbe ? "|glasf2" : "|glas2"); mat.needsUpdate = true; return mat; }
  const wallMat = glasPatch(new THREE.MeshLambertMaterial({ map: facT, vertexColors: true, emissive: C("#FFB860"), emissiveMap: facN, emissiveIntensity: 0 }));
  const wallMatF = glasPatch(new THREE.MeshLambertMaterial({ map: facF, vertexColors: true, emissive: C("#FFB860"), emissiveMap: facN, emissiveIntensity: 0 }));   // mit Geranien (ab Fach 5)
  // Erdgeschoss: untere Bildhälfte Ladenfronten und Haustüren (eine Achse je 3,6 m), obere Hälfte schmiedeeisernes Balkongitter (durchsichtig zwischen den Stäben)
  const shopTex = night => canvasTex(256 * (night ? 1 : FQ), 128 * (night ? 1 : FQ), g => {
    if (!night) g.scale(FQ, FQ); g.clearRect(0, 0, 256, 128); g.fillStyle = night ? "#000" : "#E6DCCB"; g.fillRect(0, 60, 256, 68); if (night) g.fillRect(0, 0, 256, 128);
    if (!night) { g.save(); g.beginPath(); g.rect(0, 64, 256, 64); g.clip(); g.translate(0, 64); putz(g, 256, 64); g.restore();
      const E = "#24272C"; g.fillStyle = E; g.fillRect(0, .4, 256, 5); g.fillRect(0, 9.5, 256, 1.6); g.fillRect(0, 50, 256, 4.5); for (let k = 0; k < 128; k++) g.fillRect(k * 2, 5, .82, 46);
      g.strokeStyle = E; g.lineWidth = .7; for (let k = 0; k < 32; k++) { const x = k * 8 + 4.4; for (const w of [-1, 1]) { g.beginPath(); g.ellipse(x + w * 2, 24, 1.9, 7, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x + w * 2, 38, 1.9, 5, 0, 0, 7); g.stroke(); } g.beginPath(); g.ellipse(x, 31, 1.2, 3.4, 0, 0, 7); g.fill(); } }
    for (let k = 0; k < 4; k++) { const x = k * 64, Y = 64, kind = [0, 1, 0, 2][k], fr = ["#1F4D3A", "#7A1F2B", "#1F2A44"][k % 3];
      if (night) { if (kind === 1) { g.fillStyle = "#6A4A20"; g.fillRect(x + 24, Y + 16, 16, 9); } else { g.fillStyle = "#FFD08A"; g.fillRect(x + 10, Y + 18, 44, 34); } continue; }
      if (kind === 1) {                                                           // Haustür mit Oberlicht, Kassetten, Messinggriff und Stufe
        g.fillStyle = "rgba(90,70,50,.25)"; g.fillRect(x + 18, Y + 10, 28, 54); g.fillStyle = "#F4EDDF"; g.fillRect(x + 19, Y + 10, 26, 54); g.fillStyle = "rgba(60,40,25,.6)"; g.fillRect(x + 21.4, Y + 13.4, 21.2, 50);
        g.fillStyle = "#5A3E2A"; g.fillRect(x + 22, Y + 14, 20, 48); glas(g, x + 23.4, Y + 15.4, 17.2, 8.6, 1); g.fillStyle = "#5A3E2A"; g.fillRect(x + 31.6, Y + 15, .8, 9);
        for (const px of [x + 23.6, x + 33]) for (const [py, h] of [[27, 13], [42, 5], [49, 10]]) { g.fillStyle = "rgba(0,0,0,.38)"; g.fillRect(px, Y + py, 7.4, h); g.fillStyle = "#6B4B33"; g.fillRect(px + .6, Y + py + .7, 6.4, h - 1); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(px + .6, Y + py + h - .6, 6.4, .3); }
        g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(x + 31.8, Y + 25, .4, 37); g.fillStyle = "#D9B23A"; g.beginPath(); g.arc(x + 34, Y + 44.5, .8, 0, 7); g.fill(); g.fillRect(x + 28.6, Y + 38, 2.2, .7);
        g.fillStyle = "#BDB3A2"; g.fillRect(x + 18, Y + 61.6, 28, 2.4); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + 18, Y + 61.6, 28, .5); continue; }
      g.fillStyle = "rgba(60,45,30,.35)"; g.fillRect(x + 5.4, Y + 9.4, 53.2, 54.6); g.fillStyle = fr; g.fillRect(x + 6, Y + 10, 52, 54);   // Holzfront: Schildband, Auslage, Sockel
      g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(x + 6, Y + 10, 52, .7); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x + 6, Y + 17, 52, .8); g.strokeStyle = "#C9A227"; g.lineWidth = .35; g.strokeRect(x + 9, Y + 11.5, 46, 4.4);
      const tuer = x + 40; for (const [gx, w] of [[x + 9.5, 28.5]]) { const v = g.createLinearGradient(0, Y + 19, 0, Y + 51); v.addColorStop(0, "#5B6B78"); v.addColorStop(.5, "#6F6455"); v.addColorStop(1, "#8A7253"); g.fillStyle = v; g.fillRect(gx, Y + 19, w, 32.5);
        if (k === 0) for (const [ry, n] of [[33, 9], [42.5, 7], [51, 8]]) { for (let q = 0; q < n; q++) { const h = 2.4 + hash(q * 3.3 + ry + k) * 4, bw = w / n * .72; g.fillStyle = ["#C98B4A", "#E8D9B8", "#B4483A", "#5F8A5A", "#D9B65A", "#8FA9BF"][Math.floor(hash(q * 1.9 + ry * 2 + k * 5) * 6)]; g.fillRect(gx + w / n * (q + .14), Y + ry - h, bw, h); g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(gx + w / n * (q + .14), Y + ry - h, bw * .3, h); } g.fillStyle = "#4A3828"; g.fillRect(gx, Y + ry, w, .6); }   // Regale
        else if (k === 2) { for (const lx of [5, 14, 23]) { g.fillStyle = "#2A2420"; g.fillRect(gx + lx - .15, Y + 19, .3, 7); g.fillStyle = "#FFE3A8"; g.beginPath(); g.arc(gx + lx, Y + 27, 1.7, 0, 7); g.fill(); }   // Café: Lampen, Theke, halbhoher Vorhang
          g.fillStyle = "#5A3F2C"; g.fillRect(gx + 3, Y + 36, w - 6, 6); g.fillStyle = "#EFE7D6"; g.fillRect(gx, Y + 40, w, 11.5); g.fillStyle = "rgba(120,100,75,.28)"; for (let q = 0; q < 15; q++) g.fillRect(gx + q * w / 15, Y + 40, .7, 11.5); g.fillStyle = "#C9A227"; g.fillRect(gx, Y + 39.4, w, .7); }
        else { for (const [px, c] of [[5, "#A33B4C"], [11.5, "#2F5D7A"], [22, "#D8C39A"]]) { g.fillStyle = "#E7DCC8"; g.beginPath(); g.ellipse(gx + px, Y + 27.4, 1.1, 1.5, 0, 0, 7); g.fill(); g.fillRect(gx + px - .4, Y + 28.6, .8, 1.6); g.fillStyle = c; g.beginPath(); g.moveTo(gx + px - 2.4, Y + 30); g.lineTo(gx + px + 2.4, Y + 30); g.lineTo(gx + px + 1.5, Y + 36); g.lineTo(gx + px + 3, Y + 44); g.lineTo(gx + px - 3, Y + 44); g.lineTo(gx + px - 1.5, Y + 36); g.fill(); g.fillStyle = "#3A3430"; g.fillRect(gx + px - .25, Y + 44, .5, 6); g.fillRect(gx + px - 1.6, Y + 49.6, 3.2, .6); }   // Mode: Büsten mit Kleidern
          g.fillStyle = "#6E5A45"; g.fillRect(gx, Y + 50.2, w, 1.3); }
        g.save(); g.beginPath(); g.rect(gx, Y + 19, w, 32.5); g.clip(); g.fillStyle = "rgba(190,212,230,.26)"; g.fillRect(gx, Y + 19, w, 10); g.fillStyle = "rgba(255,255,255,.15)"; g.beginPath(); g.moveTo(gx + 3, Y + 52); g.lineTo(gx + 15, Y + 19); g.lineTo(gx + 22, Y + 19); g.lineTo(gx + 10, Y + 52); g.fill(); g.restore();
        g.fillStyle = fr; g.fillRect(gx + w / 2 - .5, Y + 19, 1, 32.5); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(gx, Y + 19, w, .8); g.fillRect(gx, Y + 19, .5, 32.5); }
      for (let q = 0; q < 2; q++) { g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x + 10 + q * 14.4, Y + 54, 13, 7.4); g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(x + 10.7 + q * 14.4, Y + 54.7, 11.6, 6); }
      g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(tuer - .6, Y + 18.6, 15.6, 45.4); g.fillStyle = fr; g.fillRect(tuer, Y + 19, 14.4, 45); glas(g, tuer + 2, Y + 21, 10.4, 29, 1); g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(tuer + 2, Y + 53, 10.4, 8.4); g.fillStyle = "#D9B23A"; g.fillRect(tuer + 1, Y + 40, .7, 5);
      g.fillStyle = "rgba(60,45,30,.35)"; g.fillRect(x + 6, Y + 62.8, 52, 1.2); }
  });
  const shopT = shopTex(false), shopN = shopTex(true); [shopT, shopN].forEach(t => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; dispose.push(t); });
  const groundMat = new THREE.MeshLambertMaterial({ map: shopT, alphaTest: .4, vertexColors: true, emissive: C("#FFC070"), emissiveMap: shopN, emissiveIntensity: 0, side: THREE.DoubleSide });
  wallMat.side = wallMatF.side = THREE.DoubleSide;
  const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // ---------- Dach-Baustein (David 22.12.2026: „Dächer schön, nicht nur flach und einfarbig“) ----------
  // Muster im Shader aus Weltlage und Neigung, darum ohne UV und für alle Dächer gleich: schräge Flächen als Schiefer/Ziegel (London)
  // oder Zinkbahnen mit Falzen (Paris), flache Dächer als Kies mit Bahnen; dazu Wetterspuren. Ferne Muster blenden weich aus (kein Flimmern).
  const DACH = city.dach || (BARCELONA ? { reihe: .3, breite: .3, falz: 0, moos: .05 } : LONDON ? { reihe: .24, breite: .34, falz: 0, moos: .5 } : { reihe: 1.6, breite: .55, falz: 1, moos: .15 });
  function dachPatch(mat) { if (mat.userData.dach) return mat; mat.userData.dach = 1; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r);
      sh.vertexShader = "varying vec3 vDW; varying vec3 vDN;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvDW = (modelMatrix * vec4(transformed, 1.0)).xyz; vDN = mat3(modelMatrix) * objectNormal;");
      sh.fragmentShader = "varying vec3 vDW; varying vec3 vDN;\nfloat dH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat dN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dH(i), dH(i + vec2(1, 0)), f.x), mix(dH(i + vec2(0, 1)), dH(i + vec2(1, 1)), f.x), f.y); }\n" +
        sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 n = normalize(vDN); float fl = smoothstep(0.86, 0.96, abs(n.y));
          vec2 hz = normalize(n.xz + vec2(1e-4)); float al = dot(vDW.xz, vec2(-hz.y, hz.x));
          float rv = vDW.y / ${DACH.reihe.toFixed(3)}, rr = floor(rv), fr = fract(rv), cv = al / ${DACH.breite.toFixed(3)} + mod(rr, 2.0) * 0.5, cc = floor(cv), fc = fract(cv), th = dH(vec2(rr, cc) + 0.37);
          float edge = smoothstep(0.0, 0.07, fc) * smoothstep(1.0, 0.93, fc);
          float sch = ${DACH.falz ? "(0.95 + 0.07 * dH(vec2(cc, 3.1))) * mix(0.72, 1.0, edge) * mix(0.96, 1.0, smoothstep(0.0, 0.04, fr))" : "(0.86 + 0.24 * th) * mix(0.68, 1.0, smoothstep(0.0, 0.2, fr)) * mix(0.82, 1.0, edge)"};
          float aa = clamp(1.6 - 2.2 * max(fwidth(rv), fwidth(cv)), 0.0, 1.0); sch = mix(0.92, sch, aa);
          vec2 pg = abs(fract(vDW.xz / 3.4 + 0.5) - 0.5); float sm = min(pg.x, pg.y), aa2 = clamp(1.6 - 2.2 * fwidth(vDW.x / 3.4), 0.0, 1.0);
          float kies = (0.84 + 0.2 * dN(vDW.xz * 2.7) + 0.1 * dN(vDW.xz * 9.0)) * mix(1.0, mix(0.74, 1.0, smoothstep(0.0, 0.03, sm)), aa2) * mix(0.8, 1.0, smoothstep(0.35, 0.55, dN(vDW.xz * 0.45 + 4.1)));
          float alt = 0.9 + 0.2 * dN(vDW.xz * 0.31 + vDW.y * 0.17), k = mix(sch, kies, fl) * alt;
          float moos = ${(+DACH.moos || 0).toFixed(2)} * (1.0 - fl) * smoothstep(0.62, 0.85, dN(vDW.xz * 0.6 + vDW.y * 0.9)) * (1.0 - smoothstep(0.0, 0.35, fr));
          diffuseColor.rgb = mix(diffuseColor.rgb * k, vec3(0.33, 0.38, 0.24) * k, moos * 0.55); }`); };
    mat.customProgramCacheKey = () => pk + "|dach"; mat.needsUpdate = true; return mat; }
  const roofMat = dachPatch(flatMat.clone());
  const WALLS = FAC.waende || ["#F1E4CC", "#EFDCC0", "#F6EEDF", "#E9D6BA", "#F3E2CF", "#E4D8C6"];
  const ROOFC = C(FAC.dach || "#9AA6B2").lerp(SNOWC, SNOW), DACHF = (FAC.dachfarben || (BARCELONA ? ["#B96F52", "#AD634A", "#C27F62", "#A8705A", "#B5A08A"] : LONDON ? ["#5E6670", "#6A707A", "#535B66", "#5E6670", "#9C4A35"] : ["#9AA6B2", "#8E99A5", "#A3ADB8", "#7F8B97"])).map(c => C(c).lerp(SNOWC, SNOW)), GOLD = C("#C9A227"), DACHZ = ["#A4553F", "#9A4C3A", "#B0634A"].map(c => C(c).lerp(SNOWC, SNOW)), DACHS = ["#4F5862", "#58616B", "#474F59"].map(c => C(c).lerp(SNOWC, SNOW)), GREY = C("#B8B2A8"), CHIM = C(BARCELONA ? "#C2A07E" : "#B5523B"), TOPF = C("#C8764F"), FIRST = C("#7C6E68").lerp(SNOWC, SNOW), AWN = (FAC.markisen || ["#D7263D", "#1C3F94", "#2E7D4F", "#B5452A", "#1F2A44"]).map(C);

  // Ein Haus: Wände mit Fenstern, Mansarddach aus Zink, Schornsteine, Markise beim Laden, Geranien und goldener First je nach Fach
  // Dreieck so ordnen, dass seine Vorderseite nach oben zeigt
  const upTri = (t, P) => { const [a, b, c] = t.map(k => P[k]); return (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0 ? [t[0], t[2], t[1]] : t; };
  // Steht vor Kante k eines Hauses Luft oder ein Nachbarhaus? (Raster 30 m, Ergebnis je Haus gemerkt)
  let NACHBAR = null; const inHaus = (x, z, q) => { let c = false; for (let k = 0, j = q.length - 1; k < q.length; j = k++) { const [ax, az] = q[k], [bx, bz] = q[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  function wandFrei(m, k, nx, nz) { const M = m.frei || (m.frei = []); if (M[k] != null) return M[k];
    if (!NACHBAR) { NACHBAR = new Map(); meta.forEach(o => { const X = o.pts.map(p => p[0]), Z = o.pts.map(p => p[1]); for (let a = Math.floor(Math.min(...X) / 30); a <= Math.floor(Math.max(...X) / 30); a++) for (let b = Math.floor(Math.min(...Z) / 30); b <= Math.floor(Math.max(...Z) / 30); b++) { const q = a * 4096 + b; if (!NACHBAR.has(q)) NACHBAR.set(q, []); NACHBAR.get(q).push(o); } }); }
    const a = m.pts[k], b = m.pts[(k + 1) % m.pts.length]; let zu = 0; for (const t of [.2, .5, .8]) { const x = a[0] + (b[0] - a[0]) * t + nx, z = a[1] + (b[1] - a[1]) * t + nz; if ((NACHBAR.get(Math.floor(x / 30) * 4096 + Math.floor(z / 30)) || []).some(o => o.h > 6 && inHaus(x, z, o.pts))) zu++; }
    return M[k] = zu < 2; }
  function house(i, walls, other, tier, off = [0, 0, 0], gnd = groundBag, dach = other) {
    const m = meta[i], pts = m.pts, [ox, oy, oz] = off, top = m.top + oy, lo = m.lo + oy, n = pts.length;
    const wc = tier === 0 ? GREY : m.ziegel ? C(["#B45A44", "#A9503C", "#B8624A"][i % 3]) : C(WALLS[i % WALLS.length]), gy0 = m.g + oy, split = m.h > 6 ? gy0 + 3.8 : lo;   // Erdgeschoss mit Läden und Türen
    let sa = 0; for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n]; sa += a[0] * b[1] - b[0] * a[1]; }
    const sg = sa > 0 ? 1 : -1;                                   // Außennormale einer Kante (dx, dz) ist sg·(dz, −dx)
    // Dach mit First (gemessene oder übliche Form); die Wände reichen dann bis unter die Dachfläche (Giebel)
    const FD = m.df?.length > 2 ? dachBau(pts, m.df, THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), [])) : null, gT = m.g + oy;
    // Fensterreihen = echte Stockwerke (Paris: BD TOPO), sonst aus der Höhe; immer ganze Reihen, keine halben Fenster unter dem Dach (David 23.12.)
    const upH = top - split, nF = (() => { const g = Math.max(1, Math.round(upH / 3.1)); if (!m.st) return g; for (const k of [m.st - (split > lo ? 1 : 0), m.st - (split > lo ? 2 : 1)]) if (k >= 1 && upH / k >= 2.6 && upH / k <= 4.4) return k; return g; })(), fh = upH / nF;
    const GV = gnd === walls ? 1 : .5; let u = 0, longest = 0, le = 0; const u0s = [];                // Erdgeschoss-Bild: untere Hälfte Läden, obere Balkongitter
    // fb < 1: unten dunkler (am Wandfuß kommt weniger Himmelslicht an), Häuser stehen dann fest auf der Straße
    const quad = (bag, x0, z0, x1, z1, y0, y1, nx, nz, u0, u1, v0, v1, c, fb = 1) => { const cb = fb < 1 ? c.clone().multiplyScalar(fb) : c;
      [[x0, y0, z0, u0, v0, cb], [x1, y0, z1, u1, v0, cb], [x1, y1, z1, u1, v1, c], [x0, y0, z0, u0, v0, cb], [x1, y1, z1, u1, v1, c], [x0, y1, z0, u0, v1, c]]
        .forEach(([x, y, z, uu, vv, cc]) => vert(bag, x + ox, y, z + oz, nx, 0, nz, cc, i, uu, vv)); };
    for (let k = 0; k < n; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0); if (len < .05) continue;
      if (len > longest) { longest = len; le = k; }
      const nx = sg * (z1 - z0) / len, nz = -sg * (x1 - x0) / len, u0 = u / 14.4, u1 = (u + len) / 14.4;
      if (split > lo) quad(gnd, x0, z0, x1, z1, lo, split, nx, nz, u0, u1, ((lo - split) / 3.8 + 1) * GV, GV, wc, .68);
      if (FD) { const S = FD.wand(pts[k], pts[(k + 1) % n]), ud = q => u + Math.hypot(q[0] - x0, q[1] - z0);
        for (let q = 0; q + 1 < S.length; q++) { const a = S[q], b = S[q + 1], ya = Math.max(split, gT + a[2]), yb = Math.max(split, gT + b[2]), ua = ud(a) / 14.4, ub = ud(b) / 14.4;
          [[a, split, ua], [b, split, ub], [b, yb, ub], [a, split, ua], [b, yb, ub], [a, ya, ua]].forEach(([p, y, uu]) => vert(walls, p[0] + ox, y, p[1] + oz, nx, 0, nz, wc, i, uu, (y - split) / 12.4)); } }
      else quad(walls, x0, z0, x1, z1, split, top, nx, nz, u0, u1, 0, nF / 4, wc, split > lo ? 1 : .8);
      u0s[k] = u; u += len;
    }
    // Dach: Mansarde aus Zink (Ring nach innen geschoben), bei verwinkelten Grundrissen ein flaches Dach mit Brüstung
    // Dachart aus dem Dachmaterial (IGN BD TOPO, data.dachstoff): 1 Ziegel = steiles Walmdach, 2 Schiefer / 3 Zink = Mansarde, 4 Beton / 9 Sonstiges = flach
    const da = BARCELONA && !m.ziegel ? 4 : m.dach, steil = da === 1 && !LONDON && tier !== 0;
    const D = steil ? clamp(m.r * .75, 1.5, 7) : LONDON ? clamp(m.r * .45, 1, 3.2) : clamp(m.r * .35, .8, 2.2), MS = da === 4 || da === 9 || FD || m.df?.[0] === 1 ? null : mansarde(pts, [], D), inner = MS ? MS.ring : [];
    const rh = steil && MS ? Math.min(6.5, MS.d * .85) : m.ziegel ? Math.min(6.5, m.h * .5) : LONDON ? Math.min(3.4, m.h * .35) : Math.min(2.6, m.h * .3);
    const rc = tier === 3 ? GOLD : tier === 0 ? C("#8E9196") : da === 1 ? DACHZ[i % DACHZ.length] : da === 2 ? DACHS[i % DACHS.length] : DACHF[Math.floor(hash(i * 3.17) * DACHF.length)];
    let ok = !!MS, tris = ok ? THREE.ShapeUtils.triangulateShape(inner.map(p => new THREE.Vector2(p[0], p[1])), []) : [];
    if (FD) {
      for (const f of FD.flaechen) for (const [x, y, z] of f.p) vert(dach, x + ox, gT + y, z + oz, f.n[0], f.n[1], f.n[2], rc, i);
      if (FD.first) { const [ax, az, bx, bz] = FD.first, l = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), fy = gT + FD.y, ex = (bx - ax) / l, ez = (bz - az) / l;
        box(other, (ax + bx) / 2 + ox, fy - .14, (az + bz) / 2 + oz, ry, l - .08, .3, .34, tier === 3 ? C("#F2C230") : rc.r > rc.b * 1.3 ? rc.clone().multiplyScalar(.8) : FIRST, i);   // Firstziegel
        if (m.h > 5) { const cx = bx - ex * .75 + ox, cz = bz - ez * .75 + oz, cl = clamp(m.r * .5, 1.2, 2.2); box(other, cx, fy - .9, cz, ry, .8, 2, cl, CHIM, i);   // Schornstein an der Brandmauer, mit Tonköpfen
          if (!small) for (const q of [-.3, 0, .3]) box(other, cx - ez * q * cl, fy + 1.08, cz + ex * q * cl, ry, .26, .5, .26, TOPF, i); } }
      else if (m.h > 5) { const a = pts[le], b = pts[(le + 1) % n]; box(other, lerp(lerp(a[0], b[0], .2), m.x, .2) + ox, gT + FD.traufe, lerp(lerp(a[1], b[1], .2), m.z, .2) + oz, 0, .9, FD.y - FD.traufe + 1.4, 1.6, CHIM, i); }
    } else if (!ok || !tris.length) {
      for (let k = 0; k < n; k++) { const [x0, z0] = pts[k], [x1, z1] = pts[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0) || 1; quad(other, x0, z0, x1, z1, top, top + .9, sg * (z1 - z0) / len, -sg * (x1 - x0) / len, 0, 0, 0, 0, wc); }
      tris = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []);
      tris.forEach(t => upTri(t, pts).forEach(k => vert(dach, pts[k][0] + ox, top + .3, pts[k][1] + oz, 0, 1, 0, rc, i)));
      if (m.h > 5) box(other, m.x + ox, top, m.z + oz, 0, 1.1, 1.6, .8, CHIM, i);
      // flache Dächer: Lüftungskästen, Oberlichter und Treppenhaus-Aufbau, je nach Größe (Lage zwischen Mitte und Ecken, darum immer innen)
      if (m.a > 120) { const ry = Math.atan2(pts[(le + 1) % n][1] - pts[le][1], pts[(le + 1) % n][0] - pts[le][0]), nn = Math.min(6, 2 + Math.floor(m.a / 250));
        for (let q = 0; q < nn; q++) { const p = pts[Math.floor(hash(i * 7.1 + q) * n)], f = .3 + hash(i + q * 3.3) * .3, x = lerp(m.x, p[0], f) + ox, z = lerp(m.z, p[1], f) + oz, art = hash(i * 1.7 + q);
          if (art < .45) box(other, x, top + .34, z, -ry, 1.4, .9, 1, C("#9A9C98"), i); else if (art < .8) box(other, x, top + .34, z, -ry, 2.2, .35, 1.4, C("#7E99AE"), i); else box(other, x, top + .34, z, -ry, 3, 2.4, 2.6, C(WALLS[i % WALLS.length]), i); } }
    } else {
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, a = pts[k], b = pts[j], c2 = inner[j], d2 = inner[k];
        const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1, nx = sg * ez / l * .8, nz = -sg * ex / l * .8;
        [[a, top], [b, top], [c2, top + rh], [a, top], [c2, top + rh], [d2, top + rh]].forEach(([p, y]) => vert(dach, p[0] + ox, y, p[1] + oz, nx, .6, nz, rc, i));
      }
      tris.forEach(t => upTri(t, inner).forEach(k => vert(dach, inner[k][0] + ox, top + rh, inner[k][1] + oz, 0, 1, 0, rc, i)));
      if (m.h > 5) for (const f of LONDON ? [-.35, .3, .05, .62] : [-.35, .3]) { const p = inner[Math.floor(hash(i + f) * n)]; box(other, lerp(p[0], m.x, .15) + ox, top + rh - .2, lerp(p[1], m.z, .15) + oz, 0, 1.1, 1.9, .8, CHIM, i); }
    }
    if (tier === 3 && !FD) box(other, m.x + ox, top + (ok ? rh : .3), m.z + oz, 0, Math.min(4, m.r), .5, .5, C("#F2C230"), i);
    // Pariser Details: durchgehende schmiedeeiserne Balkone im 2. und 5. Stock, Dachgauben in der Mansarde
    const IRON = C("#24272C"), GAUBE = C("#EDE6D8");
    for (let k = 0; k < n; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0); if (len < 4) continue;
      const nx = sg * (z1 - z0) / len, nz = -sg * (x1 - x0) / len, ry = Math.atan2(-(z1 - z0), x1 - x0), mx = (x0 + x1) / 2 + ox, mz = (z0 + z1) / 2 + oz;
      // Barcelona: Balkone vor den Türen aller Stockwerke, im ersten Stock einer über die ganze Breite; nur an Wänden, die nicht am Nachbarhaus stehen
      if (BARCELONA && !lite && split > lo && tier > 0 && wandFrei(m, k, nx, nz)) { const ex = (x1 - x0) / len, ez = (z1 - z0) / len, uA = u0s[k], W = C("#FFFFFF"), ST = C("#CFC3AC"), stufe = (x, z, y, bw, t) => {
          const P = (a, b) => [x + ex * a + nx * b, z + ez * a + nz * b], A = P(-bw / 2, t), B = P(bw / 2, t), A0 = P(-bw / 2, 0), B0 = P(bw / 2, 0);
          quad(other, A[0], A[1], B[0], B[1], y - .14, y, nx, nz, 0, 0, 0, 0, ST); for (const [h, up] of [[y, 1], [y - .14, -1]]) [A0, A, B, A0, B, B0].forEach(p => vert(other, p[0] + ox, h, p[1] + oz, 0, up, 0, ST, i));
          if (GV === 1) quad(other, A[0], A[1], B[0], B[1], y, y + .9, nx, nz, 0, 0, 0, 0, IRON);
          else { quad(gnd, A[0], A[1], B[0], B[1], y, y + .95, nx, nz, 0, bw / 14.4, .54, .998, W); for (const [q, q0, r] of [[A, A0, -1], [B, B0, 1]]) quad(gnd, q[0], q[1], q0[0], q0[1], y, y + .95, ex * r, ez * r, 0, t / 14.4, .54, .998, W); } };
        for (let f = 1; f < nF; f++) { const y = split + (f - 1) * fh; if (f === 1 && len > 8) { stufe((x0 + x1) / 2, (z0 + z1) / 2, y, len - .8, .85); continue; }
          for (let q = Math.ceil((uA - 1.8) / 3.6); ; q++) { const c = q * 3.6 + 1.8 - uA; if (c > len - 1) break; if (c > 1) stufe(x0 + ex * c, z0 + ez * c, y, 1.75, .5); } } }
      for (const f of [2, 5]) if (!LONDON && !BARCELONA && nF >= f && split > lo) { const y = split + (f - 1) * fh; box(other, mx + nx * .45, y - .05, mz + nz * .45, ry, len - .4, .12, .9, C("#B9B0A0"), i); 
        if (GV === 1) box(other, mx + nx * .88, y, mz + nz * .88, ry, len - .4, .9, .06, IRON, i);
        else { const ex = (x1 - x0) / len, ez = (z1 - z0) / len, A = [x0 + ex * .2 + nx * .88, z0 + ez * .2 + nz * .88], B = [x1 - ex * .2 + nx * .88, z1 - ez * .2 + nz * .88], W = C("#FFFFFF"); quad(gnd, A[0], A[1], B[0], B[1], y + .07, y + 1, nx, nz, 0, (len - .4) / 14.4, .54, .998, W);   // Gitter mit Stäben, dazu die kurzen Seiten
          for (const Q of [A, B]) quad(gnd, Q[0], Q[1], Q[0] - nx * .86, Q[1] - nz * .86, y + .07, y + 1, ex, ez, 0, .06, .54, .998, W); } }
      if (ok && !steil && MS.d >= .8 && m.h > 9 && !LONDON) { const cnt = Math.min(6, Math.floor(len / 3.6)); for (let d = 0; d < cnt; d++) { const t = (d + .5) / cnt, px = x0 + (x1 - x0) * t + ox, pz = z0 + (z1 - z0) * t + oz;
        box(other, px - nx * .9, top + .2, pz - nz * .9, ry, 1.3, 1.6, 1.4, GAUBE, i); box(other, px - nx * .9, top + 1.8, pz - nz * .9, ry, 1.5, .3, 1.6, rc, i); } }
    }
    // Vorderseite: die längste Wand; dort Markise und Blumenkästen
    const [x0, z0] = pts[le], [x1, z1] = pts[(le + 1) % pts.length], len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    const nx = sg * (z1 - z0) / len, nz = -sg * (x1 - x0) / len;
    const mx = (x0 + x1) / 2 + ox, mz = (z0 + z1) / 2 + oz, gy = gy0;
    if ((m.shop || m.kind === 2) && tier > 0) box(other, mx + nx * 1, gy + 3, mz + nz * 1, ry, Math.min(len * .8, 12), .22, 2, AWN[i % AWN.length], i, .35);
  }
  // Fotoreihen-Probe (17.12.): Stil der Häuser ohne Wort, Nebel in den Straßen
  const STIL = { look: "leer", obj: null, matWeiss: new THREE.MeshLambertMaterial({ color: "#F4F1EA", side: THREE.DoubleSide }), matDunkel: wallMat.clone(), matStrich: new THREE.LineBasicMaterial({ color: "#5B5750", transparent: true, opacity: .75 }) };
  let modellLook = false; try { modellLook = localStorage.getItem("vokabelkasten.welt.look") === "modell"; } catch (e) {}
  const ML = { t: 0, sp: [], m: null };
  let city3 = null, city3F = null, cityG = null, cityOther = null, cityRoof = null, plates = null, groundBag = null;
  let LAEDEN = null; const LSTEHT = i => isBuilt(i) && !growing.some(g => g.i === i);   // bunte Ladenfronten (stadt.json „laeden“) hängen nur an Häusern, die fertig sind
  function rebuild() {
    const walls = Bag(), wallsF = Bag(), other = Bag(), roofs = Bag(), pl = Bag(); groundBag = Bag();
    for (let k = 0; k < W.built.length; k++) { const b = W.built[k].b, t = shownTier[b] ?? 1; if (k < built && !growing.some(g => g.i === b)) house(b, t >= 2 ? wallsF : walls, other, t, undefined, undefined, roofs); }
    for (const i of MITBAU.keys()) if (mitFertig(i) && !PALAST.has(i)) house(i, walls, other, 1, undefined, undefined, roofs);
    // freie Bauplätze in offenen Vierteln: helle Grundplatten, damit man sieht, wo die Stadt wachsen wird
    const SL = STIL.look, sW = SL !== "leer" ? Bag() : null, sO = SL !== "leer" ? Bag() : null;
    for (let d = 0; d <= shownD; d++) for (const i of order[d]) if (!isBuilt(i) && !markHide.has(i) && sW) house(i, sW, sO, SL === "normal" ? 1 : 0, [0, 0, 0], sW);   // Fotoreihen-Probe: Häuser ohne Wort stehen als Modell/Skizze/dunkles Haus
    if (STIL.obj) { STIL.obj.forEach(o => { scene.remove(o); o.geometry.dispose(); }); STIL.obj = null; }
    if (sW) { const mat = SL === "normal" ? STIL.matDunkel : STIL.matWeiss, a1 = meshOf(sW, mat), a2 = meshOf(sO, mat); STIL.obj = [a1, a2]; a1.castShadow = a1.receiveShadow = a2.receiveShadow = true;
      if (SL === "skizze") { const e1 = new THREE.LineSegments(new THREE.EdgesGeometry(a1.geometry, 25), STIL.matStrich), e2 = new THREE.LineSegments(new THREE.EdgesGeometry(a2.geometry, 25), STIL.matStrich); STIL.obj.push(e1, e2); }
      STIL.obj.forEach(o => scene.add(o)); }
    for (let d = 0; d <= shownD; d++) for (const i of order[d]) if (!isBuilt(i) && !markHide.has(i) && !sW) { const m = meta[i]; const tri = THREE.ShapeUtils.triangulateShape(m.pts.map(p => new THREE.Vector2(p[0], p[1])), []); const c = C("#E9E2D3"); tri.forEach(t => [t[0], t[2], t[1]].forEach(k => vert(pl, m.pts[k][0], hAt(m.pts[k][0], m.pts[k][1]) + .35, m.pts[k][1], 0, 1, 0, c, i))); }
    [city3, city3F, cityG, cityOther, cityRoof, plates].forEach(o => { if (o) { scene.remove(o); o.geometry.dispose(); } });
    city3 = meshOf(walls, wallMat); city3F = meshOf(wallsF, wallMatF); cityG = meshOf(groundBag, groundMat); cityOther = meshOf(other, flatMat); cityRoof = meshOf(roofs, roofMat); plates = meshOf(pl, Object.assign(flatMat.clone(), { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), false); plates.receiveShadow = true;
    scene.add(city3, city3F, cityG, cityOther, cityRoof, plates); if (ML.bereit) weissStep(); LAEDEN?.zeigen(LSTEHT);
  }
  const markHide = new Set(ERSETZT);
  // „Modell + Licht“: alle Häuser des Viertels stehen von Anfang an weiß da (Davids Wahl 23.12.2026), jedes Wort gibt einem Haus Farbe. Einmal gebaut, danach nur ein- und ausgeblendet.
  let weiss = null; const weissSteht = i => !!weiss?.g.visible && weiss.nr.has(i) && !isBuilt(i);
  function weissStep() { if (!modellLook || !kach || !KUL) { if (weiss) weiss.g.visible = false; if (plates) plates.visible = true; return; }
    if (!weiss) { const L = meta.filter(m => !markHide.has(m.i) && !MITBAU.has(m.i));
      weiss = kach.modell(L.map(m => ({ h: m.top - m.lo - 2.5, rc: 0, da: m.dach || 0, st: m.st || 0, pts: m.pts, holes: [], sd: m.i, y: m.lo, df: null }))); weiss.nr = new Map(L.map((m, n) => [m.i, n])); scene.add(weiss.g); }
    weiss.g.visible = true; if (plates) plates.visible = false; for (const [i, n] of weiss.nr) weiss.zeig(n, !isBuilt(i)); }
  // Mitgebaute Häuser: solange die Baustelle läuft, bis zur Bauhöhe geschnitten; danach stehen sie fest im Stadtbild (rebuild)
  const mitFertig = i => MITBAU.has(i) && owner[i] < 0 && markOn(MITBAU.get(i)) && bauP(MITBAU.get(i)) >= 1 && !mitG.has(i), mitG = new Map();
  // Eigene Bauart: einmal gebaut, wächst mit der Baustelle nach oben (Schnittebene), Einzelheiten nur in der Nähe
  function palastStep(P, i, mk, an, p) { if (an && !P.g) { const m = meta[i]; P.g = P.f({ THREE, C, canvasTex, glowing, dispose, lite, y0: hAt(mk.x, mk.z) }); P.pl = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); P.g.traverse(o => { if (o.isMesh) o.userData.mark = mk; }); m.gaenge = P.g.userData.gaenge; m.kuppeln = P.g.userData.kuppeln; m.top = P.g.position.y + P.g.userData.dach; scene.add(P.g); applyTime(); }
    if (!P.g) return; P.g.visible = !!an; if (!an) return; const bau = p < 1; P.pl.constant = P.g.position.y + .3 + P.g.userData.hoch * p;
    if (P.bau !== bau) { P.bau = bau; for (const m of P.g.userData.mat) { m.clippingPlanes = bau ? [P.pl] : null; m.side = bau ? THREE.DoubleSide : THREE.FrontSide; m.needsUpdate = true; } } P.g.userData.nah(camera.position); }
  function mitbauStep() { for (const [i, mk] of MITBAU) { if (owner[i] >= 0) continue; const q = sites.find(x => x.mk === mk), an = q ? q.o.visible : markOn(mk), p = q ? q.p : 1; if (PALAST.has(i)) { palastStep(PALAST.get(i), i, mk, an, p); continue; } let G = mitG.get(i);
    if (an && p < 1 && !G) { const m = meta[i], a = Bag(), b = Bag(), c = Bag(), d = Bag(), pl = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), M = x => new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: [pl], side: THREE.DoubleSide, ...x });
      house(i, a, b, 1, undefined, c, d); const g = new THREE.Group(); g.add(meshOf(a, M({ map: facT })), meshOf(c, M({ map: facT })), meshOf(b, M({})), meshOf(d, M({}))); scene.add(g); mitG.set(i, G = { g, pl, m, alt: null }); }
    if (!G) continue; if (an && p >= 1) { scene.remove(G.g); G.g.children.forEach(x => { x.geometry.dispose(); x.material.dispose(); }); mitG.delete(i); rebuild(); continue; }
    G.g.visible = !!an; G.pl.constant = G.m.lo + .3 + (G.m.top + 9 - G.m.lo) * p; } }

  // ---------- Boden: Hang, Straßen, Grün als Bild von oben ----------
  const EXT = EXTW, GN = GNW, KANAL = data.kanal ? kanalLesen(data.kanal, EXTW) : null, BAHN = data.bahn ? bahnLesen(data.bahn) : null, FEST = [];   // FEST: feste Bauten, die keine Wahrzeichen sind (Kanal, Viadukt), Wände und Hindernisse beim Gehen und Fliegen
  // Bodenbild: Grün, Fluss, Plätze und Wege. Einmal grob für das ganze Viertel, dazu ein scharfes Nahbild rund um den Blickpunkt (bodenNah)
  const bbx = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return [a, b, c, d]; };
  const BD = { green: data.green.map(a => ({ k: a[0], p: decode(a, 1) })), plazas: (data.plazas || []).map(a => ({ p: decode(a, 0) })), water: (data.water || []).map(a => ({ p: decode(a, 0) })),
    roads: data.roads.map(r => ({ w: r[0] / 10, k: r[1], p: decode(r, 2) })), rail: data.rail.map(a => ({ p: decode(a, 0) })).filter(a => !BAHN?.nah(...a.p[a.p.length >> 1])) };   // unter dem Viadukt liegen keine Gleise
  for (const l of Object.values(BD)) for (const o of l) o.b = bbx(o.p);
  function paintGround(g, TXp, x0, z0, span) {
    const S = TXp / span, XX = x => (x - x0) * S, XZ = z => (z - z0) * S, M = 12, inB = o => o.b[2] > x0 - M && o.b[0] < x0 + span + M && o.b[3] > z0 - M && o.b[1] < z0 + span + M, sel = l => l.filter(inB);
    const S0 = TX / (2 * EXT), dot = 3 / S0;      // Körnung in Metern wie im groben Bild, damit beide Bilder gleich aussehen
    g.fillStyle = city.boden || "#D9CCB4"; g.fillRect(0, 0, TXp, TXp);
    for (let k = 0; k < 9000; k++) { const x = -EXT + hash(k * 3) * 2 * EXT, z = -EXT + hash(k * 7) * 2 * EXT; if (x < x0 - dot || x > x0 + span || z < z0 - dot || z > z0 + span) continue;
      g.fillStyle = `rgba(${90 + hash(k) * 60},${80 + hash(k + 1) * 50},${60 + hash(k + 2) * 40},.05)`; g.fillRect(XX(x), XZ(z), dot * S, dot * S); }
    sel(BD.green).forEach(a => { g.fillStyle = a.k === 1 ? "#9BAA8A" : a.k === 2 ? "#6E9A4E" : "#7FAE63"; g.beginPath(); a.p.forEach(([x, z], k) => k ? g.lineTo(XX(x), XZ(z)) : g.moveTo(XX(x), XZ(z))); g.fill(); });
    if (WL != null) { g.fillStyle = "#4F7FA3"; const st = Math.max(1, Math.min(3, 3 * S0 / S * 2)), xa = Math.max(-EXT, x0), za = Math.max(-EXT, z0), xb = Math.min(EXT, x0 + span), zb = Math.min(EXT, z0 + span);
      for (let z = za; z < zb; z += st) for (let x = xa; x < xb; x += st) if (hGround(x + st / 2, z + st / 2) < WL + .2) g.fillRect(XX(x), XZ(z), st * S + 1, st * S + 1); }   // Fluss
    // Wege klar gezeichnet: Fußwege hell mit Rand, Treppen mit Stufen, Fahrstraßen dunkler Asphalt mit Bordstein, Hauptstraßen mit Mittellinie
    g.lineCap = g.lineJoin = "round";
    const pth = p => { g.beginPath(); p.forEach(([x, z], k) => k ? g.lineTo(XX(x), XZ(z)) : g.moveTo(XX(x), XZ(z))); };
    const poly = (p, fill, edge) => { pth(p); g.closePath(); g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1, .4 * S); g.stroke(); } };
    sel(BD.plazas).forEach(a => poly(a.p, "#E7DDCB", "#BDB09A"));                                       // Plätze gepflastert
    sel(BD.water).forEach(a => poly(a.p, "#8FC3DA", "#E9E2D4")); if (KANAL) for (const f of KANAL.flaechen) poly(f.r[0], "#5D746E");                                        // Brunnenbecken
    const RD = sel(BD.roads), line = r => pth(r.p);
    const foot = RD.filter(r => r.k === 0 || r.k === 4), car = RD.filter(r => r.k > 0 && r.k < 4).sort((a, b) => a.w - b.w);
    foot.forEach(r => { line(r); g.strokeStyle = "#A89C88"; g.lineWidth = Math.max(2.5, (r.w + (span < 200 ? .36 : 1)) * S); g.stroke(); });
    foot.forEach(r => { line(r); g.strokeStyle = r.k === 4 ? "#E6DED0" : "#F4EEE2"; g.lineWidth = Math.max(1.5, r.w * S); g.stroke();
      if (r.k === 4) { g.lineCap = "butt"; g.strokeStyle = "#9C907C"; g.setLineDash([.18 * S, .42 * S]); g.stroke(); g.setLineDash([]); g.lineCap = "round"; } });
    car.forEach(r => { line(r); g.strokeStyle = "#CFC6B6"; g.lineWidth = (r.w + 3.2) * S; g.stroke(); });           // Gehsteig
    car.forEach(r => { line(r); g.strokeStyle = "#8F877B"; g.lineWidth = (r.w + (span < 200 ? .3 : .5)) * S; g.stroke(); });            // Bordstein
    car.forEach(r => { line(r); g.strokeStyle = r.k === 1 ? "#77746F" : "#6B6966"; g.lineWidth = r.w * S; g.stroke(); });
    car.filter(r => r.k > 1 && r.w >= 9).forEach(r => { line(r); g.strokeStyle = "rgba(245,243,235,.85)"; g.lineWidth = Math.max(1, .18 * S); g.setLineDash([3 * S, 4 * S]); g.stroke(); g.setLineDash([]); });
    // Nur im scharfen Nahbild: Zebrastreifen an Kreuzungen und Gullys am Bordstein (David 23.12.)
    if (S >= 3) { const KN = new Map(), kk = ([x, z]) => Math.round(x * 2) * 100003 + Math.round(z * 2);
      for (const r of car) r.p.forEach((q, k) => KN.set(kk(q), (KN.get(kk(q)) || 0) + (k === 0 || k === r.p.length - 1 ? 1 : 2)));
      g.strokeStyle = "rgba(246,244,238,.92)"; g.lineCap = "butt";
      for (const r of car) { if (r.w < 5) continue;
        r.p.forEach((q, k) => { if ((KN.get(kk(q)) || 0) < 3) return;
          for (const j of [k - 1, k + 1]) { const o = r.p[j]; if (!o) continue; const dx = o[0] - q[0], dz = o[1] - q[1], L = Math.hypot(dx, dz); if (L < 12) continue;
            const ux = dx / L, uz = dz / L, d = r.w / 2 + 3.5, cx = q[0] + ux * d, cz = q[1] + uz * d, hw = r.w / 2 - .3;
            g.beginPath(); g.moveTo(XX(cx - uz * hw), XZ(cz + ux * hw)); g.lineTo(XX(cx + uz * hw), XZ(cz - ux * hw)); g.lineWidth = 3 * S; g.setLineDash([.5 * S, .5 * S]); g.stroke(); g.setLineDash([]); } }); }
      g.fillStyle = "#3B3A38";
      for (const r of car) for (let k = 1; k < r.p.length; k++) { const [ax, az] = r.p[k - 1], [bx, bz] = r.p[k], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let t = 9 + hash(ax + az) * 10; t < L - 6; t += 24) for (const sd of [-1, 1]) { const e = sd * (r.w / 2 - .35), x = ax + ux * t - uz * e, z = az + uz * t + ux * e; g.fillRect(XX(x) - .3 * S, XZ(z) - .3 * S, .6 * S, .6 * S); } }
      g.lineCap = "round"; }
    sel(BD.rail).forEach(a => { const p = a.p; g.strokeStyle = "#B3AEA6"; g.lineWidth = 6 * S; pth(p); g.stroke(); });
  }
  const TX = lite ? 1536 : small ? 2048 : 4096, groundT = canvasTex(TX, TX, g => paintGround(g, TX, -EXT, -EXT, 2 * EXT));
  groundT.anisotropy = 8; dispose.push(groundT);
  const gGeo = new THREE.PlaneGeometry(2 * EXT, 2 * EXT, GN, GN).rotateX(-Math.PI / 2);
  { const P = gGeo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hGround(P.getX(i), P.getZ(i))); gGeo.computeVertexNormals(); }
  // Boden wird in der Tiefe leicht nach hinten geschoben: liegt ein Bauwerk genau auf Geländehöhe (Terrasse, Platz, Sockel), gewinnt immer das Bauwerk – kein Flackern
  const ground = new THREE.Mesh(gGeo, new THREE.MeshLambertMaterial({ map: groundT, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 })); ground.receiveShadow = true; scene.add(ground);
  // Scharfes Nahbild: 320 m um den Blickpunkt, 3- bis 4-mal feiner als das grobe Bild; wird neu gemalt, wenn der Blickpunkt weit genug wandert
  const WT = { value: 0 }, WETTER = { schatten: { value: 0 }, lampN: { value: 0 }, schnee: { value: 0 }, schneeH: { value: 1 }, art: "klar", b: 0 }, NAHAUS = /[?&]nahaus/.test(location.search), NAH = { span: 320, n: lite ? 1024 : 2048, rect: { value: new THREE.Vector3(1e6, 1e6, 1) }, cx: 1e9, cz: 1e9 };
  { const cv = document.createElement("canvas"); cv.width = cv.height = NAH.n; NAH.g = cv.getContext("2d"); NAH.tex = new THREE.CanvasTexture(cv); NAH.tex.colorSpace = THREE.SRGBColorSpace; NAH.tex.anisotropy = 8; dispose.push(NAH.tex);
    NAH.map = { value: NAH.tex }; const gm = ground.material;
    gm.onBeforeCompile = sh => { sh.uniforms.uNahM = NAH.map; sh.uniforms.uNahR = NAH.rect; sh.uniforms.uWolkS = WETTER.schatten; sh.uniforms.uWT = WT; sh.uniforms.uLampM = NAH.lamp; sh.uniforms.uNahMask = NAH.mask; sh.uniforms.uLampN = WETTER.lampN; if (KANAL) { sh.uniforms.uKanal = { value: KANAL.tex }; sh.uniforms.uKanalE = { value: KANAL.EXT }; }
      sh.vertexShader = "varying vec2 vNahW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvNahW = (modelMatrix * vec4(transformed, 1.0)).xz;");
      sh.fragmentShader = "uniform sampler2D uNahM, uLampM, uNahMask; uniform vec3 uNahR; uniform float uWolkS, uWT, uLampN; varying vec2 vNahW;\n" + (KANAL ? "uniform sampler2D uKanal; uniform float uKanalE;\n" : "") + sh.fragmentShader.replace("#include <clipping_planes_fragment>", KANAL ? "#include <clipping_planes_fragment>\n if (texture2D(uKanal, vNahW / (2.0 * uKanalE) + 0.5).r > 0.5) discard;" : "#include <clipping_planes_fragment>").replace("#include <map_fragment>", `#include <map_fragment>
  { vec2 q = (vNahW - uNahR.xy) / uNahR.z; float e = smoothstep(0.0, 0.1, min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)));
    if (e > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * texture2D(uNahM, vec2(q.x, 1.0 - q.y)).rgb, e);
    // Struktur aus der Nähe: Gras mit Flecken und Halmen, Steinplatten mit Fugen auf Pflaster (Maske), feine Körnung im Asphalt; blendet mit dem Abstand aus
    float fw = length(fwidth(vNahW)), nah = e * (1.0 - smoothstep(0.06, 0.3, fw));
    if (nah > 0.0) { vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), lum = dot(c, vec3(0.3, 0.59, 0.11));
      #define HN(v) fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453)
      #define VN(v) mix(mix(HN(floor(v)), HN(floor(v) + vec2(1, 0)), smoothstep(0.0, 1.0, fract(v).x)), mix(HN(floor(v) + vec2(0, 1)), HN(floor(v) + vec2(1, 1)), smoothstep(0.0, 1.0, fract(v).x)), smoothstep(0.0, 1.0, fract(v).y))
      float n1 = VN(vNahW * 1.3), n2 = VN(vNahW * 7.0 + 3.1), n3 = HN(floor(vNahW * 22.0));
      float gras = step(c.b * 1.15, c.g) * step(c.r * 1.05, c.g), pfl = texture2D(uNahMask, vec2(q.x, 1.0 - q.y)).r * (1.0 - gras), asph = (1.0 - gras) * (1.0 - pfl) * step(hi - lo, 0.06) * step(lum, 0.25);
      vec2 sq = vNahW / vec2(0.6, 0.4); sq.x += floor(sq.y) * 0.5; vec2 fq = (0.5 - abs(fract(sq) - 0.5)) * vec2(0.6, 0.4); float fuge = 1.0 - smoothstep(0.004, 0.012 + fw, min(fq.x, fq.y));
      float plat = HN(floor(sq)) - 0.5;
      diffuseColor.rgb *= 1.0 + nah * (gras * ((n1 - 0.5) * 0.22 + (n2 - 0.5) * 0.14 + (n3 - 0.5) * 0.1) + pfl * (-0.22 * fuge + plat * 0.07 + (n2 - 0.5) * 0.05) + asph * ((n3 - 0.5) * 0.10 + (VN(vNahW * 60.0) - 0.5) * 0.30 * (1.0 - smoothstep(0.004, 0.02, fw)) + (n1 - 0.5) * 0.10)); } }
  if (uWolkS > 0.0) { vec2 w = vNahW * 0.0045 + vec2(uWT * 0.010, uWT * 0.004); vec2 i = floor(w), f = fract(w); f = f * f * (3.0 - 2.0 * f);
    #define H2(v) fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453)
    float n = mix(mix(H2(i), H2(i + vec2(1, 0)), f.x), mix(H2(i + vec2(0, 1)), H2(i + vec2(1, 1)), f.x), f.y);
    diffuseColor.rgb *= 1.0 - uWolkS * smoothstep(0.45, 0.75, n); }`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(1.0, 0.78, 0.48) * texture2D(uLampM, vMapUv).r * uLampN * 0.55;`); };
    gm.customProgramCacheKey = () => "bodennah"; }
  // Lichtflecken der Laternen auf dem Boden: einmal in ein kleines Bild gemalt, nachts als warmes Leuchten dazugegeben (viel billiger als echte Lampenlichter)
  { const LS = lite ? 512 : 1024, S = LS / (2 * EXT), lp = decode(data.lamps, 0); NAH.lamp = { value: canvasTex(LS, LS, g => { g.fillStyle = "#000"; g.fillRect(0, 0, LS, LS);
      for (const [x, z] of lp) { const cx = (x + EXT) * S, cz = (z + EXT) * S, r = 7 * S, gr = g.createRadialGradient(cx, cz, 0, cx, cz, r); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(cx - r, cz - r, 2 * r, 2 * r); } }, false) };
    dispose.push(NAH.lamp.value); }
  // Maske fürs Nahbild: weiß, wo gepflastert ist (Plätze, Fußwege, Gehsteige), damit dort aus der Nähe Steinplatten mit Fugen erscheinen
  { const n = lite ? 512 : 1024, cv = document.createElement("canvas"); cv.width = cv.height = n; NAH.mg = cv.getContext("2d"); NAH.mn = n; NAH.mtex = new THREE.CanvasTexture(cv); NAH.mask = { value: NAH.mtex }; dispose.push(NAH.mtex); }
  function paintMask(x0, z0, span) { const g = NAH.mg, n = NAH.mn, S = n / span, P = (x, z) => [(x - x0) * S, (z - z0) * S], M = 12, inB = o => o.b[2] > x0 - M && o.b[0] < x0 + span + M && o.b[3] > z0 - M && o.b[1] < z0 + span + M;
    const pth = p => { g.beginPath(); p.forEach(([x, z], k) => k ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))); };
    g.fillStyle = "#000"; g.fillRect(0, 0, n, n); g.lineCap = g.lineJoin = "round"; g.fillStyle = g.strokeStyle = "#FFF";
    BD.plazas.filter(inB).forEach(a => { pth(a.p); g.closePath(); g.fill(); });
    const RD = BD.roads.filter(inB); RD.filter(r => r.k === 0).forEach(r => { pth(r.p); g.lineWidth = Math.max(1, r.w * S); g.stroke(); });
    const car = RD.filter(r => r.k > 0 && r.k < 4); car.forEach(r => { pth(r.p); g.lineWidth = (r.w + 3.2) * S; g.stroke(); }); g.strokeStyle = "#000"; car.forEach(r => { pth(r.p); g.lineWidth = (r.w + .5) * S; g.stroke(); }); }
  function bodenNah() {
    if (NAHAUS) return;
    // Beim Spazieren reicht ein kleiner Ausschnitt um einen herum, dafür 3-mal so scharf (rund 5 cm je Bildpunkt).
    // Sonst dort, wo der Blick in der Bildmitte den Boden trifft, etwas zur Kamera hin. Nicht am Blickpunkt: Der kann hinter einem Hügel liegen,
    // dann blieb der Hang davor unscharf (David 23.12., Treppen am Sacré-Cœur).
    let mx = cam.tx, mz = cam.tz;
    if (!geh.an) {
      const c = camera.position, d = _v.set(cam.tx, cam.ty, cam.tz).sub(c), L = d.length(); d.divideScalar(L || 1); let t = 4;
      while (t < L && c.y + d.y * t > hAt(clamp(c.x + d.x * t, -EXTW, EXTW), clamp(c.z + d.z * t, -EXTW, EXTW))) t += Math.max(4, t * .04);
      t = Math.min(t, L); if (t > 450) return;       // von weit oben sieht man den Unterschied nicht
      const q = Math.max(t * .8, t - 110); mx = c.x + d.x * q; mz = c.z + d.z * q; }
    const span = geh.an || cam.dist < 40 ? 104 : 320, G = span / 8, cx = Math.round(mx / G) * G, cz = Math.round(mz / G) * G; if (span === NAH.span && Math.abs(cx - NAH.cx) < G * 1.5 && Math.abs(cz - NAH.cz) < G * 1.5) return;
    NAH.span = span; NAH.cx = cx; NAH.cz = cz; const x0 = cx - NAH.span / 2, z0 = cz - NAH.span / 2;
    const t0 = performance.now(); paintGround(NAH.g, NAH.n, x0, z0, NAH.span); NAH.tex.needsUpdate = true; paintMask(x0, z0, NAH.span); NAH.mtex.needsUpdate = true; NAH.rect.value.set(x0, z0, NAH.span); NAH.ms = performance.now() - t0; }
  if (DF) {      // feines Geländenetz über dem Hügel; das grobe Netz darunter wird dort etwas abgesenkt
    const W2 = (DF.nx - 1) * DF.step, D2 = (DF.nz - 1) * DF.step, st = Math.max(small ? 2.5 : 1.5, DF.step * 1.5), fGeo = new THREE.PlaneGeometry(W2, D2, Math.round(W2 / st), Math.round(D2 / st)).rotateX(-Math.PI / 2).translate(DF.x0 + W2 / 2, 0, DF.z0 + D2 / 2);
    const P = fGeo.attributes.position, UV = fGeo.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, hGround(x, z)); UV.setXY(i, (x + EXT) / (2 * EXT), (EXT - z) / (2 * EXT)); }
    fGeo.computeVertexNormals(); const fine = new THREE.Mesh(fGeo, ground.material); fine.receiveShadow = true; scene.add(fine);
    const G = gGeo.attributes.position, cell = 2 * EXT / GN; for (let i = 0; i < G.count; i++) { const x = G.getX(i), z = G.getZ(i); if (x > DF.x0 + cell && x < DF.x0 + W2 - cell && z > DF.z0 + cell && z < DF.z0 + D2 - cell) G.setY(i, G.getY(i) - 2); }
    G.needsUpdate = true; }
  // Fluss: eine Wasserfläche auf Höhe des Wasserspiegels; sie zeigt sich nur dort, wo das Gelände tiefer liegt
  // Wasser bewegt sich: kleine Wellen (Summe mehrerer Sinuswellen) kippen die Normale, die Sonne glitzert darauf, flach geblickt spiegelt es den Himmel
  const SOW = { uSoD: { value: new THREE.Vector3(0, 1, 0) }, uSoF: { value: C("#000") } };   // Sonne im Wasser: Richtung und Farbe mal Stärke (sonneSetzen)
  const wellen = farbe => { const wm = new THREE.MeshPhongMaterial({ color: farbe, specular: C("#9C9482"), shininess: 60, transparent: true, opacity: .92, emissive: C("#0A1A2A"), emissiveIntensity: .2, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
    wm.onBeforeCompile = sh => { sh.uniforms.uWT = WT; Object.assign(sh.uniforms, SOW); sh.vertexShader = "varying vec2 vWW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWW = (modelMatrix * vec4(transformed, 1.0)).xz;");
      sh.fragmentShader = "uniform float uWT; uniform vec3 uSoD, uSoF; varying vec2 vWW; vec2 wNeig;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { vec2 p = vWW; float t = uWT; vec2 d = vec2(0.0);
    d += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.9 + t * 1.3) * 0.06; d += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 1.7 + t * 1.9) * 0.04;
    d += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 3.1 + t * 2.6) * 0.025; d += vec2(-0.93, -0.37) * cos(dot(p, vec2(-0.93, -0.37)) * 5.3 + t * 3.4) * 0.015;
    d += vec2(0.62, -0.78) * cos(dot(p, vec2(0.62, -0.78)) * 2.3 + sin(p.x * 0.05 + t * 0.3) * 2.0 + t * 2.1) * 0.035; d += vec2(-0.99, 0.12) * cos(dot(p, vec2(-0.99, 0.12)) * 4.1 + sin(p.y * 0.07) * 3.0 + t * 2.9) * 0.02;
    wNeig = d; normal = normalize(normal + (viewMatrix * vec4(d.x, 0.0, d.y, 0.0)).xyz); }`).replace("#include <opaque_fragment>", `{ float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 4.0); outgoingLight = mix(outgoingLight, vec3(0.62, 0.74, 0.86) * min(1.0, 1.6 * length(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)), fr * 0.45);
  // tiefe Sonne: glitzernder Streifen auf dem Wasser, vom Betrachter zur Sonne hin
  vec2 hin = normalize(vWW - cameraPosition.xz), so = normalize(uSoD.xz + 1e-5); float weit = smoothstep(120.0, 420.0, length(vWW - cameraPosition.xz)), q = length(hin - so + wNeig * 0.35 * (1.0 - weit)), gl = mix(smoothstep(-0.03, 0.11, wNeig.x * so.x + wNeig.y * so.y), 0.4, weit);   // weit weg glatt, sonst entstehen Streifenmuster
  outgoingLight += uSoF * (exp(-q * q * 220.0) * (0.3 + 1.1 * gl) + exp(-q * q * 14.0) * 0.16); }
#include <opaque_fragment>`); };
    wm.customProgramCacheKey = () => "wellen2"; return wm; };
  if (KANAL) { const km = wellen("#6B7D70"); km.opacity = 1; km.emissive.set("#141C18"); km.emissiveIntensity = .5; km.transparent = false; FEST.push(kanalBauen(KANAL, { scene, wasserMat: km, hGround, hash, lite: small })); }
  if (WL != null) { const wm = wellen("#4F7FA3");
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(2 * EXT, 2 * EXT, 1, 1).rotateX(-Math.PI / 2).translate(0, WL + .15, 0), wm); wp.receiveShadow = true; scene.add(wp); }
  // Boote auf dem Fluss: Schnellboot (wie die Linienboote auf der Themse), Ausflugsschiff, Lastkahn. Sie halten einen festen Abstand zum Ufer
  // (Abstandsfeld auf 8-m-Raster) und fahren so dem Flusslauf nach; am Rand der Welt tauchen sie an einer anderen Stelle wieder auf
  const BOOTE = []; let zumWasser = null;
  if (WL != null) { const st = 8, nx = Math.ceil(2 * EXT / st), D = new Float32Array(nx * nx).fill(1e4), Q = [], idx = (x, z) => clamp(Math.floor((z + EXT) / st), 0, nx - 1) * nx + clamp(Math.floor((x + EXT) / st), 0, nx - 1);
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) if (hGround(-EXT + (i + .5) * st, -EXT + (j + .5) * st) >= WL - .2) { D[j * nx + i] = 0; Q.push(j * nx + i); }
    for (let q = 0; q < Q.length; q++) { const k = Q[q], i = k % nx, j = (k - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nx) continue; const n = b * nx + a; if (D[n] > D[k] + st) { D[n] = D[k] + st; Q.push(n); } } }
    let dMax = 0; for (const v of D) if (v < 1e4 && v > dMax) dMax = v;
    { const L = new Float32Array(nx * nx).fill(1e4), Q2 = []; for (let k = 0; k < D.length; k++) if (D[k] > 0) { L[k] = 0; Q2.push(k); }       // Abstand an Land zum Wasser (für das Wasserrauschen)
      for (let q = 0; q < Q2.length; q++) { const k = Q2[q], i = k % nx, j = (k - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nx) continue; const m = b * nx + a; if (L[m] > L[k] + st) { L[m] = L[k] + st; Q2.push(m); } } }
      if (Q2.length) zumWasser = (x, z) => L[idx(x, z)]; }
    const Dt = Math.min(45, dMax * .4), dAt = (x, z) => D[idx(x, z)], grad = (x, z) => { const gx = dAt(x + st, z) - dAt(x - st, z), gz = dAt(x, z + st) - dAt(x, z - st), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
    const ziele = []; for (let k = 0; k < D.length; k++) if (Math.abs(D[k] - Dt) < st * .6) ziele.push(k);
    if (dMax > 24 && ziele.length > 20) {
      const W = C("#F4F2EC"), DK = C("#22344F"), RT = C("#B5322C"), HZ = C("#5A4636"), GR = C("#3E4246"), fen = new THREE.MeshLambertMaterial({ color: "#1F2A33", emissive: C("#FFD99A"), emissiveIntensity: 0 });
      const typ = [
        { v: 11, teile: [[DK, 18, 1.6, 5.2, 0], [W, 12, 2.2, 4.4, 1.6], [RT, 12.2, .25, 4.5, 3.8]], fen: [11.8, .8, 4.5, 2.6] },        // Schnellboot
        { v: 4.5, teile: [[W, 26, 2, 6.4, 0], [W, 20, 2.4, 5.6, 2], [DK, 20.4, .2, 5.8, 4.4], [W, 8, 1.4, 4, 4.6]], fen: [19.6, .9, 5.7, 3] },   // Ausflugsschiff
        { v: 3, teile: [[GR, 34, 1.8, 7.6, 0], [HZ, 26, .9, 6.8, 1.8], [W, 3.2, 2.6, 4, 1.8]], fen: [3, .7, 4.1, 3.2] } ];               // Lastkahn mit Steuerhaus hinten
      const mk = t => { const g = new THREE.Group(); t.teile.forEach(([c, l, h, b, y], k) => { const m = new THREE.Mesh(k ? new THREE.BoxGeometry(b, h, l) : new THREE.CylinderGeometry(1, 1, 1, 6).rotateY(Math.PI / 6).scale(b / 2, h, l / 1.73).translate(0, h / 2, 0), new THREE.MeshLambertMaterial({ color: c }));
          m.position.y = y + (k ? h / 2 : 0); if (t === typ[2] && k === 2) m.position.z = -12; m.castShadow = true; g.add(m); });
        const [l, h, b, y] = t.fen, f = new THREE.Mesh(new THREE.BoxGeometry(b, h, l), fen); f.position.set(0, y, t === typ[2] ? -12 : 0); g.add(f); scene.add(g); return g; };
      const n = lite ? 3 : 6;
      for (let k = 0; k < n; k++) { const t = typ[k % 3], b = { t, g: mk(t), x: 0, z: 0, dx: 1, dz: 0, v: t.v * (.85 + hash(k * 13) * .3) };
        b.neu = () => { const c = ziele[Math.floor(Math.random() * ziele.length)]; b.x = -EXT + (c % nx + .5) * st; b.z = -EXT + (Math.floor(c / nx) + .5) * st; const [gx, gz] = grad(b.x, b.z), s0 = Math.random() < .5 ? 1 : -1; b.dx = -gz * s0; b.dz = gx * s0; };
        b.neu(); BOOTE.push(b); }
      BOOTE.schritt = dt => { fen.emissiveIntensity = NIGHT * .9; for (const b of BOOTE) { const [gx, gz] = grad(b.x, b.z), k = clamp((Dt - dAt(b.x, b.z)) * .015, -.35, .35);
        b.dx += gx * k * dt * 3; b.dz += gz * k * dt * 3; const l = Math.hypot(b.dx, b.dz); b.dx /= l; b.dz /= l; b.x += b.dx * b.v * dt; b.z += b.dz * b.v * dt;
        if (Math.abs(b.x) > EXT - 20 || Math.abs(b.z) > EXT - 20 || dAt(b.x + b.dx * 20, b.z + b.dz * 20) < 6) b.neu();
        b.g.position.set(b.x, WL + .1 + Math.sin(T * 1.3 + b.v) * .05, b.z); b.g.rotation.set(Math.sin(T * .9 + b.v) * .015, Math.atan2(b.dx, b.dz), 0); } }; } }
  // Brücken: Fahrbahnplatte, Brüstung und Pfeiler im Wasser
  if (BR.length) { const drueber = (q, x, z) => { const dx = q.bx - q.ax, dz = q.bz - q.az, t = clamp(((x - q.ax) * dx + (z - q.az) * dz) / (q.l * q.l), 0, 1); return Math.hypot(x - q.ax - dx * t, z - q.az - dz * t) < q.w; };   // keine Brüstung mitten auf einer breiten Brücke aus mehreren Straßen
    const eigene = Object.entries((city.brueckenbau || {})[teilFile.replace(/\.json$/, "")] || {}), sack = new Map(eigene.map(([n]) => [n, Bag()])), allg = Bag(), sackVon = i => { const e = eigene.find(e => e[1].includes(i)); return e ? sack.get(e[0]) : allg; };   // Brücken, die ein Wahrzeichen selbst baut: die einfache Form weicht, sobald es steht
    const sc = C("#CDBFA6"), pc = C("#BBAE95"), rc = C("#6F6B66");
    BR.forEach(b => { const bb = sackVon(b.ri), ry = Math.atan2(b.bx - b.ax, b.bz - b.az), n = Math.max(1, Math.ceil(b.l / 3)), nx = (b.bz - b.az) / b.l, nz = -(b.bx - b.ax) / b.l;
      for (let j = 0; j < n; j++) { const t = (j + .5) / n, x = b.ax + (b.bx - b.ax) * t, z = b.az + (b.bz - b.az) * t, h = b.deck(b.d0 + t * b.l), g = hGround(x, z); if (h - g < .8) continue;
        box(bb, x, h - 1.4, z, ry, b.w * 2, 1.38, b.l / n + .05, sc, 0); box(bb, x, h - .02, z, ry, b.w * 2 - 2.4, .04, b.l / n + .05, rc, 0);
        for (const sd of [-1, 1]) if (!KANAL || !BR.some(q => q.ri !== b.ri && drueber(q, x + nx * (b.w - .2) * sd, z + nz * (b.w - .2) * sd))) box(bb, x + nx * (b.w - .25) * sd, h, z + nz * (b.w - .25) * sd, ry, .5, 1.05, b.l / n + .05, pc, 0); }
      for (let d = 12; d < b.l; d += 26) { const t = d / b.l, x = b.ax + (b.bx - b.ax) * t, z = b.az + (b.bz - b.az) * t, h = b.deck(b.d0 + d), g = hGround(x, z); if (h - g < 4) continue;
        box(bb, x, g - 1, z, ry, b.w * 2 + .6, h - 1.4 - g + 1, 3.2, pc, 0); } });
    for (const [n, bb] of [[null, allg], ...sack]) if (bb.p.length) { const bm = meshOf(bb, flatMat); bm.castShadow = bm.receiveShadow = true; scene.add(bm); if (n) BRUECKE.set(n, bm); } }
  // Treppen (OSM) als echte Stufen mit Wangen links und rechts
  { const st = [], ch = [];
    data.roads.filter(r => r[1] === 4).forEach(r => { const p = decode(r, 2), w = r[0] / 10;
      for (let k = 0; k + 1 < p.length; k++) { const [x0, z0] = p[k], [x1, z1] = p[k + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .3) continue;
        const ry = Math.atan2(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l, n = Math.max(1, Math.round(l / .45));
        for (let j = 0; j < n; j++) { const t = (j + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = hAt(x, z);
          st.push([x, y, z, ry, w, l / n]); for (const sd of [-1, 1]) ch.push([x + nx * (w / 2 + .2) * sd, y, z + nz * (w / 2 + .2) * sd, ry, .35, l / n]); } } });
    const mk = (arr, col, hgt) => { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, -.5, 0), new THREE.MeshLambertMaterial({ color: col }), Math.max(1, arr.length));
      arr.forEach(([x, y, z, ry, w, d], k) => { _m.compose(_v.set(x, y + hgt, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(w, 1.2, d + .03)); I.setMatrixAt(k, _m); }); I.count = arr.length; I.receiveShadow = true; scene.add(I); return I; };
    mk(st, "#E4DBCB", .12); mk(ch, "#C9BEAB", .7); }
  // Für das Spazieren: 25-m-Raster über Wege, Plätze und Hindernisse
  const Raster = () => { const G = new Map(), Z = 25; return { rein(x0, z0, x1, z1, o) { for (let a = Math.floor(x0 / Z); a <= Math.floor(x1 / Z); a++) for (let b = Math.floor(z0 / Z); b <= Math.floor(z1 / Z); b++) { const k = a * 100003 + b; (G.get(k) || G.set(k, []).get(k)).push(o); } },
    bei: (x, z) => G.get(Math.floor(x / Z) * 100003 + Math.floor(z / Z)) || [] }; };
  const inRing = (x, z, q) => { let c = false; for (let k = 0, j = q.length - 1; k < q.length; j = k++) if ((q[k][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[k][0]) * (z - q[k][1]) / (q[j][1] - q[k][1]) + q[k][0]) c = !c; return c; };
  // Begehbar ist, was im Bodenbild als Platz, Weg, Straße oder Gehsteig gemalt ist, dazu blanker Boden (Höfe, Vorplätze); nicht Wiese und Gleise
  const BELAG = Raster(); BD.plazas.forEach(a => BELAG.rein(...a.b, { q: a.p }));
  BD.roads.forEach(r => { const w = r.w / 2 + (r.k > 0 && r.k < 4 ? 2 : .3); for (let k = 1; k < r.p.length; k++) { const [ax, az] = r.p[k - 1], [bx, bz] = r.p[k]; BELAG.rein(Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w, { ax, az, dx: bx - ax, dz: bz - az, w }); } });
  const WIESE = Raster(); BD.green.forEach(a => WIESE.rein(...a.b, { q: a.p })); BD.rail.forEach(a => { for (let k = 1; k < a.p.length; k++) { const [ax, az] = a.p[k - 1], [bx, bz] = a.p[k]; WIESE.rein(Math.min(ax, bx) - 3, Math.min(az, bz) - 3, Math.max(ax, bx) + 3, Math.max(az, bz) + 3, { ax, az, dx: bx - ax, dz: bz - az, w: 3 }); } });
  const belagBei = (x, z) => imRaster(BELAG, x, z) || !imRaster(WIESE, x, z), imRaster = (R, x, z) => R.bei(x, z).some(o => { if (o.q) return inRing(x, z, o.q); const f = clamp(((x - o.ax) * o.dx + (z - o.az) * o.dz) / (o.dx * o.dx + o.dz * o.dz || 1), 0, 1); return Math.hypot(x - o.ax - o.dx * f, z - o.az - o.dz * f) <= o.w; });
  // Hindernisse: Linien (Zäune, Mauern, Hecken, Beckenränder) und Kreise (Bänke, Stühle, Tische, Bäume, Laternen …)
  const HIND = Raster(), linie = (x0, z0, x1, z1, b) => { const w = b / 2 + .25; HIND.rein(Math.min(x0, x1) - w, Math.min(z0, z1) - w, Math.max(x0, x1) + w, Math.max(z0, z1) + w, { ax: x0, az: z0, dx: x1 - x0, dz: z1 - z0, w }); }, kreis = (x, z, r) => HIND.rein(x - r - 3, z - r - 3, x + r + 3, z + r + 3, { x, z, r });
  const kreuzt = (ax, az, bx, bz, o) => { const ex = bx - ax, ez = bz - az, n = ex * o.dz - ez * o.dx; if (Math.abs(n) < 1e-6) return -1; const t = ((o.ax - ax) * o.dz - (o.az - az) * o.dx) / n, u = ((o.ax - ax) * ez - (o.az - az) * ex) / n; return t >= 0 && t <= 1 && u >= -.001 && u <= 1.001 ? t : -1; };
  // Wo ein Weg durch Zaun, Mauer oder Hecke führt, ist in Wirklichkeit ein Tor: dort eine Lücke lassen
  function mitToren([x0, z0], [x1, z1]) { const l = Math.hypot(x1 - x0, z1 - z0), zu = new Set(), L = []; if (l < .2) return [];
    for (let d = 0; ; d = Math.min(l, d + 12)) { for (const o of BELAG.bei(x0 + (x1 - x0) * d / l, z0 + (z1 - z0) * d / l)) { if (o.q || zu.has(o)) continue; zu.add(o); const t = kreuzt(x0, z0, x1, z1, o); if (t < 0) continue;
        const sin = Math.abs((x1 - x0) * o.dz - (z1 - z0) * o.dx) / l / Math.hypot(o.dx, o.dz), g = Math.min(o.w * 2.5, o.w / sin) / l; L.push([t - g, t + g]); } if (d >= l) break; }
    L.sort((a, b) => a[0] - b[0]); const out = []; let von = 0; for (const [a, b] of [...L, [1, 1]]) { if ((a - von) * l > .3) out.push([x0 + (x1 - x0) * von, z0 + (z1 - z0) * von, x0 + (x1 - x0) * Math.min(1, a), z0 + (z1 - z0) * Math.min(1, a)]); von = Math.max(von, b); } return out; }
  // Mauern, Stützmauern, Zäune und Geländer, Hecken (OSM) folgen dem Gelände
  if (data.walls) { const weg = new Set((city.mauerweg || {})[teilFile.replace(/\.json$/, "")] || []);   // OSM-Mauern, an deren Stelle ein Wahrzeichen steht (stadt.json „mauerweg“)
    const balu = [], wb = Bag(), sC = C("#DCD3C3"), hC = C("#3F7A35"), fC = C("#6E757C"), aC = C("#4B443C"); let arcRun = 0;
    const quad = (a, b, c, d, nx, ny, nz, col) => { for (const q of [a, b, c, a, c, d]) vert(wb, q[0], q[1], q[2], nx, ny, nz, col, 0); };
    data.walls.forEach((r, nr) => { if (weg.has(nr)) return; const kind = r[0], hh = r[1] / 10, p = decode(r, 2);
      if (kind === 1) for (let k = 1; k < p.length; k++) linie(...p[k - 1], ...p[k], .5);
      if (kind === 1) {     // Stützmauer als durchgehendes Band: unten der tiefe Hang, oben die hohe Seite plus Brüstung, mit Deckplatte
        const pts = []; for (let k = 0; k + 1 < p.length; k++) { const [x0, z0] = p[k], [x1, z1] = p[k + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .2) continue;
          const nx = (z1 - z0) / l, nz = -(x1 - x0) / l, n = Math.max(1, Math.ceil(l / 2));
          for (let j = 0; j <= n; j++) { if (j === 0 && pts.length) continue; const x = x0 + (x1 - x0) * j / n, z = z0 + (z1 - z0) * j / n, a = hAt(x + nx * 3, z + nz * 3), b = hAt(x - nx * 3, z - nz * 3), y = hAt(x, z);
            pts.push({ x, z, nx, nz, top: Math.max(a, b, y) + .15, bot: Math.min(a, b, y) - .4, low: a < b ? 1 : -1, gy: Math.min(a, b) }); } }     // OSM-Höhe zählt ab dem unteren Hang, oben nur 1 m Brüstung
        for (let k = 1; k < pts.length - 1; k++) pts[k].top = (pts[k - 1].top + 2 * pts[k].top + pts[k + 1].top) / 4;
        for (let k = 0; k + 1 < pts.length; k++) { const A = pts[k], B = pts[k + 1];
          for (const sd of [-1, 1]) { const ox = A.nx * .35 * sd, oz = A.nz * .35 * sd;
            quad([A.x + ox, A.bot, A.z + oz], [B.x + ox, B.bot, B.z + oz], [B.x + ox, B.top, B.z + oz], [A.x + ox, A.top, A.z + oz], A.nx * sd, 0, A.nz * sd, sC); }
          const ox = A.nx * .5, oz = A.nz * .5;
          quad([A.x - ox, A.top, A.z - oz], [B.x - ox, B.top, B.z - oz], [B.x + ox, B.top, B.z + oz], [A.x + ox, A.top, A.z + oz], 0, 1, 0, C("#E9E2D4"));
          const l = Math.hypot(B.x - A.x, B.z - A.z), ry = Math.atan2(B.x - A.x, B.z - A.z);                        // Balustrade: Docken, Handlauf, Pfeiler
          for (let d = .2; d < l; d += .42) balu.push([A.x + (B.x - A.x) * d / l, A.top + (B.top - A.top) * d / l, A.z + (B.z - A.z) * d / l]);
          box(wb, (A.x + B.x) / 2, (A.top + B.top) / 2 + .82, (A.z + B.z) / 2, ry, .42, .14, l + .05, C("#EEE8DC"), 0);
          if (k % 3 === 0) box(wb, A.x, A.top, A.z, ry, .5, 1.05, .5, C("#E9E2D4"), 0);
          // Hohe Stützmauern (ab 5 m) bekommen auf der tiefen Seite Bogennischen mit Pfeilern dazwischen, wie die Mauern am Hang von Montmartre
          arcRun += l; const hw = A.top - A.gy;
          if (hw > 5 && arcRun > 7) { arcRun = 0; const sd = A.low, fx = A.nx * .37 * sd, fz = A.nz * .37 * sd, tx = (B.x - A.x) / l, tz = (B.z - A.z) / l, cx = A.x + fx, cz = A.z + fz;
            const w = Math.min(1.7, hw * .22), rh = Math.min(hw * .5, 6), y0 = A.gy - .1, P = (u, v) => [cx + tx * u, y0 + v, cz + tz * u];
            quad(P(-w, 0), P(w, 0), P(w, rh), P(-w, rh), A.nx * sd, 0, A.nz * sd, aC);
            for (let s2 = 0; s2 < 8; s2++) { const a0 = s2 / 8 * Math.PI, a1 = (s2 + 1) / 8 * Math.PI; for (const q of [P(0, rh), P(Math.cos(a0) * w, rh + Math.sin(a0) * w), P(Math.cos(a1) * w, rh + Math.sin(a1) * w)]) vert(wb, q[0], q[1], q[2], A.nx * sd, 0, A.nz * sd, aC, 0); }
            box(wb, A.x + A.nx * .5 * sd - tx * 3.5, y0, A.z + A.nz * .5 * sd - tz * 3.5, ry, .5, rh + w + .8, .9, C("#D2C8B6"), 0); } }
        return; }
      for (let k = 0; k + 1 < p.length; k++) for (const [x0, z0, x1, z1] of mitToren(p[k], p[k + 1])) { const l = Math.hypot(x1 - x0, z1 - z0); linie(x0, z0, x1, z1, kind === 3 ? 1.1 : kind ? .06 : .45);
        const ry = Math.atan2(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l, n = Math.max(1, Math.ceil(l / 2.5));
        for (let j = 0; j < n; j++) { const t = (j + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, len = l / n + .04, y = hAt(x, z);
          if (kind === 0) { box(wb, x, y - .3, z, ry, .45, (hh || 1.8) + .3, len, sC, 0); box(wb, x, y + (hh || 1.8), z, ry, .6, .15, len, sC, 0); }
          else if (kind === 3) box(wb, x, y - .2, z, ry, 1.1, (hh || 1.4) + .2, len, hC, 0);
        }
        if (kind === 2) { const n2 = Math.max(1, Math.ceil(l / 2)), H2 = hh || 1.1;     // Zaun/Geländer: durchgehende Handläufe, die dem Hang folgen
          for (let j = 0; j < n2; j++) { const xa = x0 + (x1 - x0) * j / n2, za = z0 + (z1 - z0) * j / n2, xb = x0 + (x1 - x0) * (j + 1) / n2, zb = z0 + (z1 - z0) * (j + 1) / n2, ya = hAt(xa, za), yb = hAt(xb, zb);
            for (const [hy, th] of [[H2, .07], [.3, .04]]) quad([xa, ya + hy - th, za], [xb, yb + hy - th, zb], [xb, yb + hy, zb], [xa, ya + hy, za], nx, 0, nz, fC); } }
        if (kind === 2) for (let d = 0; d <= l; d += 2) { const x = x0 + (x1 - x0) * d / l, z = z0 + (z1 - z0) * d / l; box(wb, x, hAt(x, z) - .2, z, ry, .06, (hh || 1.1) + .2, .06, fC, 0); } } });
    const wm = meshOf(wb, flatMat); wm.receiveShadow = true; scene.add(wm);
    if (balu.length) { const bI = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .11, .68, 6).translate(0, .48, 0), new THREE.MeshLambertMaterial({ color: "#EEE8DC" }), balu.length);
      balu.forEach(([x, y, z], k) => { _m.makeTranslation(x, y, z); bI.setMatrixAt(k, _m); }); bI.castShadow = true; scene.add(bI); } }
  // Brunnenbecken: niedriger Steinrand entlang der echten Form
  if (data.water) { const rb = Bag(), rc = C("#E4DCCC");
    data.water.forEach(a => { const p = decode(a, 0); for (let k = 0; k < p.length; k++) { const [x0, z0] = p[k], [x1, z1] = p[(k + 1) % p.length], l = Math.hypot(x1 - x0, z1 - z0); if (l < .1) continue; linie(x0, z0, x1, z1, .45);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; box(rb, mx, hAt(mx, mz) - .2, mz, Math.atan2(x1 - x0, z1 - z0), .45, .75, l + .2, rc, 0); } });
    scene.add(meshOf(rb, flatMat)); }
  // Bänke (zur nächsten Straße gedreht) und Brunnen; Trinkbrunnen als grüne Wallace-Brunnen
  if (data.benches) { const bp = decode(data.benches, 0), seg = [];
    data.roads.forEach(r => { const p = decode(r, 2); for (let k = 1; k < p.length; k++) seg.push(p[k - 1], p[k]); });
    // nächste Straße über ein 25-m-Raster suchen statt über alle Straßenstücke (gleiches Ergebnis, auch bei Gleichstand das erste Stück)
    const BG = 25, BS = new Map(), bk = (i, j) => i * 65536 + j;
    for (let k = 0; k < seg.length; k += 2) { const a = seg[k], b = seg[k + 1];
      for (let i = Math.floor(Math.min(a[0], b[0]) / BG); i <= Math.floor(Math.max(a[0], b[0]) / BG); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / BG); j <= Math.floor(Math.max(a[1], b[1]) / BG); j++) { const q = bk(i, j); (BS.get(q) || BS.set(q, []).get(q)).push(k); } }
    const face = (x, z) => { let bd = 1e9, bkk = -1, ry = 0; const ci = Math.floor(x / BG), cj = Math.floor(z / BG);
      const test = k => { const a = seg[k], b = seg[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), qx = a[0] + t * dx, qz = a[1] + t * dz, d = Math.hypot(x - qx, z - qz);
        if (d < bd || (d === bd && k < bkk)) { bd = d; bkk = k; ry = Math.atan2(qx - x, qz - z); } };
      for (let r = 0; r <= 200; r++) {   // Ring um Ring; fertig, sobald nichts Näheres mehr außerhalb liegen kann
        for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; const L = BS.get(bk(i, j)); if (L) for (const k of L) test(k); }
        if (bd < r * BG) break; }
      return ry; };
    const bench = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, .08, .5).translate(0, .45, 0), new THREE.MeshLambertMaterial({ color: "#3D5A45" }), bp.length), back = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, .45, .06).translate(0, .75, -.24), new THREE.MeshLambertMaterial({ color: "#3D5A45" }), bp.length), legs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, .45, .4).translate(0, .22, 0), new THREE.MeshLambertMaterial({ color: "#2B2E31" }), bp.length);
    bp.forEach(([x, z], k) => { const ry = face(x, z); for (const d of [-.6, 0, .6]) kreis(x + Math.cos(ry) * d, z - Math.sin(ry) * d, .3); _m.compose(_v.set(x, hAt(x, z), z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)); bench.setMatrixAt(k, _m); back.setMatrixAt(k, _m); _s.set(1, 1, .25); _m.compose(_v, _q, _s); legs.setMatrixAt(k, _m); });
    bench.castShadow = back.castShadow = true; scene.add(bench, back, legs); }
  // Straßenmöbel aus OSM: Métro-Eingänge im Guimard-Stil (grünes Gusseisen, zwei Leuchten, Schild), Litfaßsäulen (Colonnes Morris), Zeitungskioske
  let streetGlow = null;
  if (data.street?.length) { const sb = Bag(), gI = C("#2F5A45"), sign = C("#E9DFA8"), globes = [], cols = [], kios = [], tel = [], post = [], halt = [], tube = [], BCN = city.moebel === "barcelona", LON = city.moebel === "london" || BCN;   // Barcelona: gelbe Briefkästen, Metro-Raute, rotes Haltestellenschild
    const segs = []; data.roads.forEach(r => { if (r[1] < 1) return; const p = decode(r, 2); for (let k = 1; k < p.length; k++) segs.push(p[k - 1], p[k]); });
    const along = (x, z) => { let bd = 1e9, ry = 0; for (let k = 0; k < segs.length; k += 2) { const a = segs[k], b = segs[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
      if (d < bd) { bd = d; ry = Math.atan2(dx, dz); } } return ry; };
    for (let k = 0; k + 2 < data.street.length; k += 3) { const x = data.street[k] / 10, z = data.street[k + 1] / 10, kind = data.street[k + 2], y = hAt(x, z); kreis(x, z, kind === 1 ? .8 : kind === 2 ? 1.4 : kind === 3 ? .6 : kind === 4 ? .3 : kind === 5 || LON ? .1 : 1.2);
      if (kind === 1) { cols.push([x, y, z]); continue; } if (kind === 2) { kios.push([x, y, z, along(x, z)]); continue; }
      if (kind >= 3) { if (LON) [tel, post, halt][kind - 3].push([x, y, z, along(x, z)]); continue; }
      if (LON) { tube.push([x, y, z, along(x, z)]); continue; }   // London: U-Bahn-Eingang mit Roundel-Schild statt Guimard-Métro
      const ry = along(x, z), cs = Math.cos(ry), sn = Math.sin(ry), W = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
      // Geländer als U um die Treppe (quer 1.8 m, längs 4 m), offen an der Seite mit den Leuchten
      for (let d = -2; d <= 2.01; d += .5) for (const sx of [-.9, .9]) { const [px, pz] = W(sx, d); box(sb, px, y, pz, ry, .06, 1, .06, gI, 0); }
      for (let d = -.9; d <= .91; d += .45) { const [px, pz] = W(d, -2); box(sb, px, y, pz, ry, .06, 1, .06, gI, 0); }
      for (const sx of [-.9, .9]) { const [px, pz] = W(sx, 0); box(sb, px, y + 1, pz, ry, .1, .08, 4.1, gI, 0); }
      { const [px, pz] = W(0, -2); box(sb, px, y + 1, pz, ry, 1.9, .08, .1, gI, 0); }
      { const [px, pz] = W(0, 0); box(sb, px, y - .02, pz, ry, 1.7, .06, 4, C("#2B2926"), 0); for (let d = -1.6; d < 2; d += .4) { const [sx2, sz2] = W(0, d); box(sb, sx2, y + .01, sz2, ry, 1.6, .03, .06, C("#4A4640"), 0); } }   // Treppenschacht
      // zwei geschwungene Masten mit Leuchten und das Schild „Métropolitain“ dazwischen
      for (const sx of [-.9, .9]) { const [px, pz] = W(sx, 2); box(sb, px, y, pz, ry, .12, 2.4, .12, gI, 0);
        const [qx, qz] = W(sx * .8, 2.05); box(sb, qx, y + 2.35, qz, ry, .1, .7, .1, gI, 0, -.25); const [gx, gz] = W(sx * .7, 2.2); globes.push([gx, y + 3.15, gz]); }
      { const [px, pz] = W(0, 2); box(sb, px, y + 2.35, pz, ry, 1.7, .32, .08, sign, 0); box(sb, px, y + 2.3, pz, ry, 1.9, .06, .12, gI, 0); box(sb, px, y + 2.69, pz, ry, 1.9, .06, .12, gI, 0); } }
    if (sb.p.length) { const sm = meshOf(sb, flatMat); sm.castShadow = true; scene.add(sm); }
    if (globes.length) { const gm = new THREE.MeshLambertMaterial({ color: "#F29A3A", emissive: C("#FF9A30"), emissiveIntensity: 0 }), gl = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 8, 6).scale(1, 1.4, 1), gm, globes.length);
      globes.forEach(([a, b2, c2], k) => { _m.makeTranslation(a, b2, c2); gl.setMatrixAt(k, _m); }); scene.add(gl); streetGlow = gm; }
    if (cols.length) { const pt = canvasTex(128, 64, c2 => { const pc = ["#C8102E", "#F4D35E", "#2E86AB", "#F6F1E6", "#3D3D3D", "#90BE6D"]; for (let k = 0; k < 8; k++) { c2.fillStyle = pc[k % 6]; c2.fillRect(k * 16, 0, 16, 64); c2.fillStyle = "rgba(255,255,255,.6)"; c2.fillRect(k * 16 + 3, 10 + (k % 3) * 8, 10, 4); } }); dispose.push(pt);
      const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(.62, .62, 2.4, 12).translate(0, 1.6, 0), new THREE.MeshLambertMaterial({ map: pt }), cols.length);
      const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(.2, .75, .7, 12).translate(0, 3.15, 0), new THREE.MeshLambertMaterial({ color: "#2F5A45" }), cols.length);
      const foot = new THREE.InstancedMesh(new THREE.CylinderGeometry(.75, .8, .4, 12).translate(0, .2, 0), new THREE.MeshLambertMaterial({ color: "#2F5A45" }), cols.length);
      cols.forEach(([a, b2, c2], k) => { _m.makeTranslation(a, b2, c2); body.setMatrixAt(k, _m); cap.setMatrixAt(k, _m); foot.setMatrixAt(k, _m); }); body.castShadow = true; scene.add(body, cap, foot); }
    if (kios.length) { const km = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.4, 1.4, 2.6, 6).translate(0, 1.3, 0), new THREE.MeshLambertMaterial({ color: "#2F5A45" }), kios.length),
      kr = new THREE.InstancedMesh(new THREE.ConeGeometry(1.8, 1.1, 6).translate(0, 3.15, 0), new THREE.MeshLambertMaterial({ color: "#264A39" }), kios.length),
      kb = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 1, .1).translate(0, 1.6, 1.25), new THREE.MeshLambertMaterial({ color: "#F3E9D2" }), kios.length);
      kios.forEach(([a, b2, c2, ry], k) => { _m.compose(_v.set(a, b2, c2), _q.setFromEuler(_e.set(0, ry + Math.PI / 2, 0)), _s.set(1, 1, 1)); km.setMatrixAt(k, _m); kr.setMatrixAt(k, _m); kb.setMatrixAt(k, _m); }); km.castShadow = true; scene.add(km, kr, kb); }
    // London: rote Telefonzelle K6 (Sprossenfenster, gewölbtes Dach, weißes Schild „TELEPHONE“), roter Briefkasten (Pillar Box), Bushaltestelle mit Roundel, U-Bahn-Schild
    const setz = (list, ...ims) => { list.forEach(([a, b2, c2, ry], k) => { _m.compose(_v.set(a, b2, c2), _q.setFromEuler(_e.set(0, ry + Math.PI / 2, 0)), _s.set(1, 1, 1)); ims.forEach(im => im.setMatrixAt(k, _m)); }); ims.forEach(im => { im.castShadow = true; scene.add(im); }); };
    if (tel.length) { const tt = canvasTex(64, 128, c2 => { c2.fillStyle = "#C8102E"; c2.fillRect(0, 0, 64, 128); c2.fillStyle = "#26323C"; for (let r = 0; r < 8; r++) for (let q2 = 0; q2 < 3; q2++) c2.fillRect(9 + q2 * 16, 22 + r * 11, 13, 9);
        c2.fillStyle = "#F4F1E8"; c2.fillRect(8, 4, 48, 12); c2.fillStyle = "#1A1A1A"; c2.font = "bold 8px sans-serif"; c2.textAlign = "center"; c2.fillText("TELEPHONE", 32, 13); }); dispose.push(tt);
      const rot = new THREE.MeshLambertMaterial({ color: "#C8102E" });
      setz(tel, new THREE.InstancedMesh(new THREE.BoxGeometry(.9, 2.25, .9).translate(0, 1.27, 0), new THREE.MeshLambertMaterial({ map: tt }), tel.length),
        new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, .15, 1.04).translate(0, .07, 0), rot, tel.length),
        new THREE.InstancedMesh(new THREE.SphereGeometry(.62, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .45, 1).translate(0, 2.36, 0), rot, tel.length)); }
    if (post.length) setz(post, new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .25, 1.25, 12).translate(0, .75, 0), new THREE.MeshLambertMaterial({ color: BCN ? "#F2C200" : "#C8102E" }), post.length),
      new THREE.InstancedMesh(new THREE.SphereGeometry(.29, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .55, 1).translate(0, 1.37, 0), new THREE.MeshLambertMaterial({ color: BCN ? "#1D3F8B" : "#B80E28" }), post.length),
      new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .31, .14, 12).translate(0, .07, 0), new THREE.MeshLambertMaterial({ color: "#1A1A1A" }), post.length));
    if (halt.length || tube.length) { const raute = blau => canvasTex(128, 128, c2 => { c2.fillStyle = "#F4F1E8"; c2.fillRect(0, 0, 128, 128); c2.fillStyle = "#C8102E"; c2.textAlign = "center";
          if (blau) { c2.beginPath(); c2.moveTo(64, 6); c2.lineTo(122, 64); c2.lineTo(64, 122); c2.lineTo(6, 64); c2.fill(); c2.fillStyle = "#FFFFFF"; c2.font = "bold 56px sans-serif"; c2.fillText("M", 64, 84); } else { c2.fillRect(0, 0, 128, 84); c2.fillStyle = "#FFFFFF"; c2.font = "bold 40px sans-serif"; c2.fillText("BUS", 64, 58); c2.fillStyle = "#3A3D42"; for (let k = 0; k < 3; k++) c2.fillRect(18, 93 + k * 10, 92 - k * 18, 4); } });
      const ro = (blau, txt) => canvasTex(128, 128, c2 => { c2.fillStyle = blau ? "#F4F1E8" : "#FFFFFF"; c2.fillRect(0, 0, 128, 128); c2.strokeStyle = "#DC241F"; c2.lineWidth = 16; c2.beginPath(); c2.arc(64, 64, 40, 0, Math.PI * 2); c2.stroke();
        c2.fillStyle = blau ? "#0019A8" : "#DC241F"; c2.fillRect(8, 54, 112, 20); c2.fillStyle = "#FFFFFF"; c2.font = "bold 14px sans-serif"; c2.textAlign = "center"; c2.fillText(txt, 64, 69); });
      const pfahl = new THREE.MeshLambertMaterial({ color: "#5C6066" });
      for (const [list, blau, txt, h] of [[halt, 0, "BUS STOP", 2.6], [tube, 1, "UNDERGROUND", 3.2]]) { if (!list.length) continue; const tx = BCN ? raute(blau) : ro(blau, txt); dispose.push(tx);
        setz(list, new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .05, h, 6).translate(0, h / 2, 0), pfahl, list.length),
          new THREE.InstancedMesh(new THREE.BoxGeometry(.06, .62, .62).translate(0, h + .2, .36), new THREE.MeshLambertMaterial({ map: tx }), list.length)); } } }
  if (data.fountains) { const fb = Bag(), sC = C("#D9D0C0"), wC = C("#7FB2D0"), gC = C("#24513A");
    for (let k = 0; k + 2 < data.fountains.length; k += 3) { const x = data.fountains[k] / 10, z = data.fountains[k + 1] / 10, y = hAt(x, z); kreis(x, z, data.fountains[k + 2] ? 2.9 : .4);
      if (data.fountains[k + 2]) { for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; box(fb, x + Math.sin(t) * 2.6, y - .2, z + Math.cos(t) * 2.6, t, 1.4, .8, .35, sC, 0); }
        box(fb, x, y, z, 0, 4.8, .45, 4.8, wC, 0); box(fb, x, y, z, 0, .5, 1.8, .5, sC, 0); box(fb, x, y + 1.8, z, 0, 1.2, .2, 1.2, sC, 0); }
      else { box(fb, x, y, z, 0, .5, 2.2, .5, gC, 0); box(fb, x, y + 2.2, z, Math.PI / 4, .9, .5, .9, gC, 0); } }
    scene.add(meshOf(fb, flatMat)); }
  const outer = new THREE.Mesh(new THREE.RingGeometry(EXT * .98, 9000, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: city.boden || "#D2C4AA" })); outer.position.y = -.3; outer.receiveShadow = true; scene.add(outer);

  // Bäume (OSM) und Laternen
  const funiPts = data.funi.flatMap(a => decode(a, 0)), nearFuni = (x, z) => funiPts.some((q, k) => k && Math.hypot(x - q[0], z - q[1]) < 60 && (() => { const p0 = funiPts[k - 1], dx = q[0] - p0[0], dz = q[1] - p0[1], l = dx * dx + dz * dz || 1, t = clamp(((x - p0[0]) * dx + (z - p0[1]) * dz) / l, 0, 1); return Math.hypot(x - p0[0] - t * dx, z - p0[1] - t * dz) < 7; })());
  const treePts = decode(data.trees, 0).map((p, k) => [p[0], p[1], (data.treeH?.[k] || 0) / 10]).filter(([x, z]) => !nearFuni(x, z) && !KANAL?.nass(x, z) && !BAHN?.nah(x, z, 6) && !(data.landmarks || []).some(({ baumfrei: b }) => b && x > b[0] && x < b[2] && z > b[1] && z < b[3]) && !(data.landmarks || []).some(m => ({ wall: 9, carousel: 10, windmill: 8, redmill: 14 })[m.type] > Math.hypot(x - m.x, z - m.z)));   // Wahrzeichen frei halten     // Höhe aus LiDAR, wenn vorhanden    // keine Bäume auf den Gleisen
  const BAUMUP = new THREE.Vector3(0, 1, 0), ZERO4 = new THREE.Matrix4().makeScale(0, 0, 0), _fcB = new THREE.Color();
  // Krone aus mehreren kantigen Blätterbüscheln (Licht oben, Schatten innen/unten), Stamm einer Platane mit Rindenflecken und Astgabel – alles im Code, 0 KB
  function krone() { const parts = [[0, .02, 0, .82], [.52, .2, .12, .56], [-.46, .14, -.24, .6], [-.04, .48, .34, .54]];
    const P = [], Nn = [], Cc = []; parts.forEach(([x, y, z, r], k) => { const g = new THREE.IcosahedronGeometry(r, 1).toNonIndexed(), a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { const vx = a.getX(i), vy = a.getY(i), vz = a.getZ(i), j = 1 + (hash(k * 31 + Math.round(vx * 97) + Math.round(vy * 57) * 7 + Math.round(vz * 37) * 13) - .5) * .3;
        const px = x + vx * j, py = y + vy * j, pz = z + vz * j, l = Math.hypot(vx, vy, vz); P.push(px, py, pz); Nn.push(vx / l, vy / l, vz / l);
        const sh = clamp(.6 + .34 * (py + .8) / 1.6 + .1 * Math.hypot(px, pz), .45, 1.08) * (.93 + hash(k * 7.7 + Math.round(vx * 41) + Math.round(vy * 23) * 5) * .14); Cc.push(sh, sh * 1.02, sh * .9); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3)); return g; }
  // Blätterkrone (David 19.12.): statt glatter Kugeln ein dunkler Kern plus Blätterbüschel-Karten mit der gemalten Blatt-Textur.
  // So sehen ferne Bäume schon nach Blättern aus und der Wechsel zu den echten Baumarten fällt kaum auf. Gruppe 0 = Kern, Gruppe 1 = Karten.
  function blattKrone(kern, nK, gr) { const P = [...kern.attributes.position.array], Nn = [...kern.attributes.normal.array], U = [], Cc = kern.attributes.color ? [...kern.attributes.color.array] : [];
    const nc = P.length / 3; if (!Cc.length) for (let i = 0; i < nc; i++) Cc.push(.62, .64, .56); else for (let i = 0; i < Cc.length; i++) Cc[i] *= .72; for (let i = 0; i < nc; i++) U.push(.5, .5);
    const parts = [[0, .02, 0, .82], [.52, .2, .12, .56], [-.46, .14, -.24, .6], [-.04, .48, .34, .54]], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < nK; k++) { const [px, py, pz, pr] = parts[k % 4], th = hash(k * 3.7) * 6.283, ph = Math.acos(1 - 2 * (.08 + hash(k * 5.3) * .84)) * .8;
      v.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)); const cx = px + v.x * pr * .78, cy = py + v.y * pr * .78, cz = pz + v.z * pr * .78;
      a.crossVectors(v, up).normalize(); if (a.lengthSq() < .01) a.set(1, 0, 0); b.crossVectors(v, a).normalize(); const rot = hash(k * 9.1) * 6.283, ca = Math.cos(rot), sa = Math.sin(rot);
      const ax = a.clone().multiplyScalar(ca).addScaledVector(b, sa).multiplyScalar(gr), bx = b.clone().multiplyScalar(ca).addScaledVector(a, -sa).multiplyScalar(gr);
      const q = [[-1, -1, .06, .06], [1, -1, .94, .06], [1, 1, .94, .94], [-1, -1, .06, .06], [1, 1, .94, .94], [-1, 1, .06, .94]], sh = clamp(.78 + .3 * (cy + .6) / 1.4, .7, 1.12);
      for (const [s1, s2, u, w] of q) { P.push(cx + ax.x * s1 + bx.x * s2, cy + ax.y * s1 + bx.y * s2, cz + ax.z * s1 + bx.z * s2); const n = v.clone().add(new THREE.Vector3(0, .35, 0)).normalize(); Nn.push(n.x, n.y, n.z); U.push(u, w); Cc.push(sh, sh * 1.02, sh * .9); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3));
    g.addGroup(0, nc, 0); g.addGroup(nc, P.length / 3 - nc, 1); return g; }
  const kronTex = blattTextur(THREE, "linde", 7), kronMat = () => [new THREE.MeshLambertMaterial({ color: "#FFFFFF", vertexColors: true }), new THREE.MeshLambertMaterial({ map: kronTex, alphaTest: .5, side: THREE.DoubleSide, vertexColors: true })];
  dispose.push(kronTex);
  function stamm() { const g = new THREE.CylinderGeometry(.2, .3, 1, 7, 3).toNonIndexed(), a = g.attributes.position, Cc = [], ast = [];
    for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + .5);
    for (let i = 0; i < a.count; i += 3) { const f = hash(Math.round(a.getX(i) * 50) + Math.round(a.getY(i) * 30) * 7 + i), c = f < .35 ? [.80, .78, .66] : f < .6 ? [.55, .52, .44] : [.66, .62, .52]; for (let k = 0; k < 3; k++) Cc.push(...c); }
    for (const [dx, dz] of [[.35, .1], [-.3, -.2], [.05, .38]]) { const b = new THREE.CylinderGeometry(.06, .12, .55, 5).toNonIndexed(); b.rotateZ(-dx * 1.4); b.rotateX(dz * 1.4); b.translate(dx * .4, 1.0, dz * .4);
      const ba = b.attributes.position; for (let i = 0; i < ba.count; i++) { ast.push(ba.getX(i), ba.getY(i), ba.getZ(i)); Cc.push(.6, .57, .48); } }
    const P = [...a.array, ...ast], G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3)); G.computeVertexNormals(); return G; }
  const KRONEN = Raster(); treePts.forEach(([x, z, th], i) => { kreis(x, z, .35); const s = th ? clamp(th / 2.75, 1.4, 7.5) : 2.6 + hash(i) * 2.2, r = s * .85; KRONEN.rein(x - r, z - r, x + r, z + r, { x, z, y: hAt(x, z) + s * 1.75, r }); });
  const treeI = new THREE.InstancedMesh(blattKrone(krone().scale(.8, .8, .8), lite ? 14 : 22, .5), kronMat(), Math.max(1, treePts.length));
  const trunkI = new THREE.InstancedMesh(stamm(), new THREE.MeshLambertMaterial({ color: "#B4A88F", vertexColors: true }), Math.max(1, treePts.length));
  treePts.forEach(([x, z, th], i) => { const s = th ? clamp(th / 2.75, 1.4, 7.5) : 2.6 + hash(i) * 2.2, y = hAt(x, z); _m.compose(_v.set(x, y + s * 1.6, z), _q.setFromAxisAngle(BAUMUP, hash(i * 3.1) * 6.28), _s.set(s, s * 1.15, s)); treeI.setMatrixAt(i, _m); treeI.setColorAt(i, C(["#4F8A3C", "#5C9A44", "#3F7A35", "#6AA04E"][i % 4]));
    _m.compose(_v.set(x, y, z), _q.setFromAxisAngle(BAUMUP, hash(i * 3.1) * 6.28), _s.set(.75 + s * .1, s * 1.3, .75 + s * .1)); trunkI.setMatrixAt(i, _m); });
  treeI.count = trunkI.count = treePts.length; treeI.castShadow = true; scene.add(treeI, trunkI);
  if (JZ !== "sommer" && JZ !== "winter" && treePts.length) { const c = new THREE.Color(), BL = ["#F4C2D0", "#FFFFFF", "#F7D6E0"].map(C), HB = ["#D98C2B", "#C9682A", "#E3B23C", "#A8502A"].map(C);
    for (let i = 0; i < treePts.length; i++) { treeI.getColorAt(i, c); const h = hash(i * 1.7);
      if (JZ === "winter") c.lerp(C("#7F8B78"), .5).lerp(SNOWC, .35); else if (JZ === "fruehling") { if (h < .35) c.copy(BL[i % 3]); } else c.lerp(HB[i % 4], h < .7 ? .75 : .25); treeI.setColorAt(i, c); }
    treeI.instanceColor.needsUpdate = true; }
  // Detailstufe: echte Kronen nur in der Nähe der Kamera, weiter weg die einfache Kugel (spart Dreiecke auf dem Handy)
  const BAUM = { R: lite ? 160 : 450, x: 1e9, z: 1e9, M: [], S: [], C: [], near: null };
  const treeF = new THREE.InstancedMesh(blattKrone(new THREE.IcosahedronGeometry(.78, 0).toNonIndexed(), lite ? 8 : 12, .55), kronMat(), Math.max(1, treePts.length));
  const trunkF = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .35, 1, 5).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: "#6B5544" }), Math.max(1, treePts.length));
  if (treePts.length) { for (let i = 0; i < treePts.length; i++) { const a = new THREE.Matrix4(), b = new THREE.Matrix4(); treeI.getMatrixAt(i, a); trunkI.getMatrixAt(i, b); BAUM.M.push(a); BAUM.S.push(b); treeI.getColorAt(i, _fcB); BAUM.C.push(_fcB.clone()); treeF.setColorAt(i, _fcB); }
    treeF.count = trunkF.count = treePts.length; treeF.castShadow = true; scene.add(treeF, trunkF); [treeI, trunkI, treeF, trunkF].forEach(m => m.frustumCulled = false); BAUM.near = new Uint8Array(treePts.length).fill(2); }
  // Echte Baumarten in der Nähe (Blender-Baumgenerator, welt/baeume.json): Äste + Blätterkarten, Blätter im Browser gemalt, Wind im Shader
  const ARTEN = { an: false, liste: [], zeit: { value: 0 }, R: lite ? 90 : 150, RM: lite ? 160 : 450 };   // echte Arten bis 150 m, Zwischenstufe (gleiche Art, einfacher) bis 450 m (Handy-Sparmodus 90 m), dahinter die Büschel-Kronen
  // Übergang Kugelkrone ⇄ Blätter: in einem Streifen vor ARTEN.RM stehen beide, ein Punktraster blendet weich über (nah mehr Blätter, fern mehr Kugel)
  const DZ = { uRM: { value: 0 }, uBand: { value: lite ? 40 : 70 } };
  function ditherPatch(mat, s) { const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); sh.uniforms.uRM = DZ.uRM; sh.uniforms.uBand = DZ.uBand;
      sh.vertexShader = "varying float vBD;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ vec4 o0 = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vBD = distance(o0.xz, cameraPosition.xz); }\n#else\nvBD = 1e6;\n#endif");
      sh.fragmentShader = "varying float vBD; uniform float uRM, uBand;\n" + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n{ float bf = smoothstep(uRM - uBand, uRM, vBD), bh = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453); if (" + (s > 0 ? "bh >= bf" : "bh < bf") + ") discard; }"); };
    mat.customProgramCacheKey = () => pk + "|dz" + s; mat.needsUpdate = true; }
  const ARTW = [["platane", .34], ["kastanie", .16], ["linde", .15], ["ahorn", .15], ["schnurbaum", .1], ["kirsche", .1]];
  const artVon = i => { let h = hash(i * 5.37 + 1.1), k = 0; for (; k < ARTW.length - 1; k++) { if ((h -= ARTW[k][1]) < 0) break; } return k; };
  (async () => { try { const d = await (await fetch(new URL("./baeume.json", import.meta.url))).json(); if (!alive || !treePts.length) return;
    ARTW.forEach(([art], ai) => { const t = d[art]; if (!t) return;
      const ga = new THREE.BufferGeometry(); ga.setAttribute("position", new THREE.Float32BufferAttribute(t.ast, 3)); ga.computeVertexNormals();
      const gb = new THREE.BufferGeometry(), a = t.blatt, n = a.length / 3; for (let c = 0; c < a.length; c += 18) { for (let k = 0; k < 3; k++) { let m = 0; for (let j = 0; j < 6; j++) m += a[c + 3 * j + k]; m /= 6; for (let j = 0; j < 6; j++) a[c + 3 * j + k] = m + (a[c + 3 * j + k] - m) * 1.4; } } gb.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); gb.setAttribute("uv", new THREE.Float32BufferAttribute(t.uv, 2));
      let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += a[3 * i]; cy += a[3 * i + 1]; cz += a[3 * i + 2]; } cx /= n; cy /= n; cz /= n;
      const Nn = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = a[3 * i] - cx, y = (a[3 * i + 1] - cy) * 1.3 + .3, z = a[3 * i + 2] - cz, l = Math.hypot(x, y, z) || 1; Nn.set([x / l, y / l, z / l], 3 * i); } gb.setAttribute("normal", new THREE.BufferAttribute(Nn, 3));
      const bm = new THREE.MeshLambertMaterial({ map: blattTextur(THREE, art, ai + 1), alphaTest: .5, side: THREE.DoubleSide });
      bm.onBeforeCompile = sh => { sh.uniforms.uWind = ARTEN.zeit; sh.vertexShader = "uniform float uWind;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat wph = instanceMatrix[3].x * .07 + instanceMatrix[3].z * .05;\n#else\nfloat wph = 0.;\n#endif\ntransformed.x += sin(uWind * 1.6 + wph + position.y * 1.3) * .035 * max(0., position.y - .8); transformed.z += cos(uWind * 1.3 + wph) * .025 * max(0., position.y - .8);");
        sh.fragmentShader = sh.fragmentShader.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;"); };
      bm.customProgramCacheKey = () => "blatt";
      const cap = treePts.length, ast = new THREE.InstancedMesh(ga, new THREE.MeshLambertMaterial({ color: art === "platane" ? "#BDB39A" : art === "kirsche" ? "#5E4A40" : "#6E5E4E" }), cap), bl = new THREE.InstancedMesh(gb, bm, cap);
      // Zwischenstufe: nur die dicken Äste (größte Dreiecke), jede 3. Blätterkarte, dafür größer
      const ta = t.ast, nt = ta.length / 9, ar = [];
      for (let k = 0; k < nt; k++) { const o = 9 * k, ux = ta[o + 3] - ta[o], uy = ta[o + 4] - ta[o + 1], uz = ta[o + 5] - ta[o + 2], vx = ta[o + 6] - ta[o], vy = ta[o + 7] - ta[o + 1], vz = ta[o + 8] - ta[o + 2]; ar.push([Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), k]); }
      ar.sort((p, q) => q[0] - p[0]); const am = []; ar.slice(0, Math.ceil(nt * .3)).forEach(([, k]) => { for (let j = 0; j < 9; j++) am.push(ta[9 * k + j]); });
      const gaM = new THREE.BufferGeometry(); gaM.setAttribute("position", new THREE.Float32BufferAttribute(am, 3)); gaM.computeVertexNormals();
      const pm = [], um = [], nm = []; for (let c = 0, ci = 0; c < a.length; c += 18, ci++) { if (ci % 3) continue; let mx = 0, my = 0, mz = 0; for (let j = 0; j < 6; j++) { mx += a[c + 3 * j]; my += a[c + 3 * j + 1]; mz += a[c + 3 * j + 2]; } mx /= 6; my /= 6; mz /= 6;
        for (let j = 0; j < 6; j++) { pm.push(mx + (a[c + 3 * j] - mx) * 1.6, my + (a[c + 3 * j + 1] - my) * 1.6, mz + (a[c + 3 * j + 2] - mz) * 1.6); const v = c / 3 + j; um.push(t.uv[2 * v], t.uv[2 * v + 1]); nm.push(Nn[3 * v], Nn[3 * v + 1], Nn[3 * v + 2]); } }
      const gbM = new THREE.BufferGeometry(); gbM.setAttribute("position", new THREE.Float32BufferAttribute(pm, 3)); gbM.setAttribute("uv", new THREE.Float32BufferAttribute(um, 2)); gbM.setAttribute("normal", new THREE.Float32BufferAttribute(nm, 3));
      const astM = new THREE.InstancedMesh(gaM, ast.material, cap), blM = new THREE.InstancedMesh(gbM, bm, cap);
      for (const m of [ast, bl, astM, blM]) { m.count = 0; m.frustumCulled = false; m.castShadow = m === ast || m === bl; scene.add(m); } bl.setColorAt(0, _fcB); blM.setColorAt(0, _fcB);
      ditherPatch(bm, -1);
      if (!ast.material.userData.dz) { ditherPatch(ast.material, -1); ast.material.userData.dz = 1; }
      ARTEN.liste.push({ art, ast, bl, astM, blM }); });
    if (ARTEN.liste.length) { [].concat(treeI.material).forEach(m => ditherPatch(m, 1)); DZ.uRM.value = ARTEN.RM; }
    ARTEN.an = true; baumLod(true); } catch (e) { console.warn("Baumarten nicht geladen", e); } })();
  const _bq = new THREE.Quaternion(), _bm = new THREE.Matrix4(), _bv = new THREE.Vector3(), _bs = new THREE.Vector3();
  const ZEIG = { treeI: BAUM.M.slice(), trunkI: BAUM.S.slice(), treeF: BAUM.M.slice(), trunkF: BAUM.S.slice() };   // je Baum die Lage oder ZERO4 (ausgeblendet)
  function baumLod(force) { if (!treePts.length) return; const cx = camera.position.x, cz = camera.position.z; if (!force && Math.hypot(cx - BAUM.x, cz - BAUM.z) < 25) return; BAUM.x = cx; BAUM.z = cz;
    let ch = false; for (let i = 0; i < treePts.length; i++) { const nr = Math.hypot(treePts[i][0] - cx, treePts[i][1] - cz) < BAUM.R ? 1 : 0; if (nr === BAUM.near[i]) continue; BAUM.near[i] = nr; ch = true;
      ZEIG.treeI[i] = nr ? BAUM.M[i] : ZERO4; ZEIG.trunkI[i] = nr ? BAUM.S[i] : ZERO4; ZEIG.treeF[i] = nr ? ZERO4 : BAUM.M[i]; ZEIG.trunkF[i] = nr ? ZERO4 : BAUM.S[i]; }
    if (ARTEN.an) { ARTEN.liste.forEach(A => A.n = A.m = 0); for (let i = 0; i < treePts.length; i++) { const d = Math.hypot(treePts[i][0] - cx, treePts[i][1] - cz); if (BAUM.near[i] !== 1 || d > ARTEN.RM) { if (BAUM.near[i] === 1) { ZEIG.treeI[i] = BAUM.M[i]; ZEIG.trunkI[i] = BAUM.S[i]; } continue; } ZEIG.treeI[i] = d > ARTEN.RM - DZ.uBand.value ? BAUM.M[i] : ZERO4; ZEIG.trunkI[i] = ZERO4;
        const A = ARTEN.liste[artVon(i) % ARTEN.liste.length], voll = d <= ARTEN.R, n = voll ? A.n++ : A.m++, ma = voll ? A.ast : A.astM, mb = voll ? A.bl : A.blM; BAUM.M[i].decompose(_bv, _bq, _bs); const [x, z] = treePts[i], y = hAt(x, z), sc = _bs.x;
        _bm.compose(_bv.set(x, y, z), _bq, _bs.set(sc, sc * (.92 + hash(i * 2.1) * .16), sc)); ma.setMatrixAt(n, _bm); mb.setMatrixAt(n, _bm); mb.setColorAt(n, _fcB.copy(BAUM.C[i]).multiplyScalar(1.3)); }
      ARTEN.liste.forEach(A => { A.ast.count = A.n; A.astM.count = A.m; A.bl.count = A.n; A.blM.count = A.m;   // Blätter immer, auch im Winter (David 19.12.: sonst Krone in der Ferne, nah nur Stöckchen)
        for (const m of [A.ast, A.bl, A.astM, A.blM]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }); ch = true; }
    // nur sichtbare Bäume an die Grafikkarte geben, dicht gepackt (vorher rechnete sie auch alle ausgeblendeten mit, je Baum über 400 Dreiecke)
    if (ch) for (const [k, m] of [["treeI", treeI], ["trunkI", trunkI], ["treeF", treeF], ["trunkF", trunkF]]) { const Z = ZEIG[k], bunt = k === "treeI" || k === "treeF"; let n = 0;
      for (let i = 0; i < Z.length; i++) if (Z[i] !== ZERO4) { m.setMatrixAt(n, Z[i]); if (bunt) m.setColorAt(n, BAUM.C[i]); n++; }
      m.count = n; m.instanceMatrix.needsUpdate = true; if (bunt) m.instanceColor.needsUpdate = true; } }
  // Dezember: Lichterketten in den Bäumen (leuchten nur abends)
  let xmas = null;
  if (XMAS && treePts.length) { const P2 = [], C2 = [], LC = ["#FF4D4D", "#FFD34D", "#4DFF88", "#4DA6FF", "#FFFFFF"].map(C);
    treePts.forEach(([x, z, th], i) => { const s = th ? clamp(th / 2.75, 1.4, 7.5) : 2.6 + hash(i) * 2.2, y = hAt(x, z) + s * 1.6;
      for (let k = 0; k < 10; k++) { const a = k * 2.4 + i, e = (k / 10 - .5) * 1.6; P2.push(x + Math.cos(a) * s * 1.02 * Math.cos(e * .8), y + e * s * .7, z + Math.sin(a) * s * 1.02 * Math.cos(e * .8)); const cc = LC[(k + i) % 5]; C2.push(cc.r, cc.g, cc.b); } });
    const g2 = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(P2, 3)).setAttribute("color", new THREE.Float32BufferAttribute(C2, 3));
    xmas = new THREE.Points(g2, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false })); scene.add(xmas); }
  const glowT = glowTexMake(); dispose.push(glowT);
  // Laternen, die ein Wahrzeichen selbst mitbringt (Streifen [x1, z1, x2, z2, Abstand]), und solche mitten im Fluss entfallen
  const ohneL = city.ohneLaternen?.[teilFile.replace(/\.json$/, "")] || [], nass = (x, z) => WL != null && hAt(x, z) <= WL;
  const lampPts = decode(data.lamps, 0).filter(([x, z]) => !ohneL.some(([a, b, c, d, r]) => { const t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); return Math.hypot(x - a - t * (c - a), z - b - t * (d - b)) < r; }) && !nass(x, z)); let lampHead = null;
  // Laternen: dunkelgrüner (Paris) bzw. schwarzer Mast (London, city.laternenfarbe) mit Laternenkopf (Licht kommt nachts dazu)
  if (lampPts.length) { const LAMPC = city.laternenfarbe || "#2E3B33", post = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .13, 4.4, 6).translate(0, 2.2, 0), new THREE.MeshLambertMaterial({ color: LAMPC }), lampPts.length),
      head = new THREE.InstancedMesh(new THREE.CylinderGeometry(.32, .18, .6, 6).translate(0, 4.75, 0), new THREE.MeshLambertMaterial({ color: "#F5E7B8", emissive: C("#FFD98A"), emissiveIntensity: .15 }), lampPts.length),
      cap = new THREE.InstancedMesh(new THREE.ConeGeometry(.38, .35, 6).translate(0, 5.2, 0), new THREE.MeshLambertMaterial({ color: LAMPC }), lampPts.length);
    lampPts.forEach(([x, z], k) => { kreis(x, z, .13); _m.makeTranslation(x, hAt(x, z), z); post.setMatrixAt(k, _m); head.setMatrixAt(k, _m); cap.setMatrixAt(k, _m); });
    post.castShadow = true; scene.add(post, head, cap); lampHead = head.material; }
  // Café-Terrassen: vor jedem Café runde Tischchen mit zwei Stühlen auf der Seite zur nächsten Straße
  let cafeNah = () => {};
  { const segs = []; data.roads.forEach(r => { if (r[1] === 4) return; const p = decode(r, 2); for (let k = 1; k < p.length; k++) segs.push(p[k - 1], p[k]); });
    // Raster 25 m: jede Strecke liegt in allen Zellen, die sie mit 25 m Rand berührt (vorher jede Strecke für jede Café-Kante: auf dem Handy viele Sekunden)
    const SG = new Map(), sk = (x, z) => Math.floor(x / 25) * 65536 + Math.floor(z / 25);   // Zahl statt Text als Schlüssel: spart beim Öffnen spürbar Zeit
    for (let s2 = 0; s2 < segs.length; s2 += 2) { const A = segs[s2], B = segs[s2 + 1];
      for (let gx = Math.floor((Math.min(A[0], B[0]) - 25) / 25); gx <= Math.floor((Math.max(A[0], B[0]) + 25) / 25); gx++)
        for (let gz = Math.floor((Math.min(A[1], B[1]) - 25) / 25); gz <= Math.floor((Math.max(A[1], B[1]) + 25) / 25); gz++) { const k = gx * 65536 + gz, q = SG.get(k); if (q) q.push(s2); else SG.set(k, [s2]); } }
    const tables = [], chairs = [];
    for (let i = 0; i < N; i++) { const m = meta[i]; if (m.shop !== 2 || m.d > 5) continue; let best = null, bd = 25;
      for (let k = 0; k < m.pts.length; k++) { const a = m.pts[k], b = m.pts[(k + 1) % m.pts.length], ex = b[0] - a[0], ez = b[1] - a[1], el = Math.hypot(ex, ez); if (el < 3) continue;
        const nx = ez / el, nz = -ex / el, mx = (a[0] + b[0]) / 2 + nx * 2.2, mz = (a[1] + b[1]) / 2 + nz * 2.2;
        if (Math.hypot(mx - m.x, mz - m.z) < Math.hypot((a[0] + b[0]) / 2 - m.x, (a[1] + b[1]) / 2 - m.z)) continue;                   // nur Außenseite
        for (const s2 of SG.get(sk(mx, mz)) || []) { const A = segs[s2], B = segs[s2 + 1], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1, t = clamp(((mx - A[0]) * dx + (mz - A[1]) * dz) / l2, 0, 1), d = Math.hypot(mx - A[0] - t * dx, mz - A[1] - t * dz);
          if (d < bd) { bd = d; best = { a, ex, ez, el, nx, nz }; } } }
      if (!best) continue; const n = Math.min(4, Math.floor(best.el / 2.6));
      for (let j = 0; j < n; j++) { const f = (j + .5) / n, x = best.a[0] + best.ex * f + best.nx * 1.9, z = best.a[1] + best.ez * f + best.nz * 1.9, y = hAt(x, z);
        tables.push([x, y, z]); const wi = Math.atan2(best.ex, best.ez), dr = q => (hash(tables.length * 3.7 + q) - .5) * .5; chairs.push([x + best.ex / best.el * .55, y, z + best.ez / best.el * .55, wi + Math.PI + dr(1)], [x - best.ex / best.el * .55, y, z - best.ez / best.el * .55, wi + dr(2)]); } }
    tables.forEach(t => kreis(t[0], t[2], .32)); chairs.forEach(t => kreis(t[0], t[2], .25));
    if (tables.length) { const T1 = new THREE.InstancedMesh(new THREE.CylinderGeometry(.32, .06, .74, 10).translate(0, .37, 0), new THREE.MeshLambertMaterial({ color: "#D9D4CB" }), tables.length),
        C1 = new THREE.InstancedMesh(new THREE.BoxGeometry(.38, .82, .38).translate(0, .41, 0), new THREE.MeshLambertMaterial({ color: "#8A3B2E" }), chairs.length);
      const setz = (im, L) => { L.forEach(([x, y, z], k) => { _m.makeTranslation(x, y, z); im.setMatrixAt(k, _m); }); im.castShadow = true; im.frustumCulled = false; scene.add(im); }; setz(T1, tables); setz(C1, chairs);
      // Aus der Nähe echte Bistrotische und Stühle mit Lehne und Beinen (nur rund um die Kamera, sonst die einfachen Formen)
      const FR = lite ? 45 : 70, fein = (teile, max) => { const b = Bag(); teile.forEach(([x, y, z, w, h, d, c, rx = 0]) => box(b, x, y, z, 0, w, h, d, C(c), 0, rx)); const im = new THREE.InstancedMesh(meshOf(b, flatMat).geometry, new THREE.MeshLambertMaterial({ vertexColors: true }), max); im.count = 0; im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; };
      const HO = LONDON ? "#4A3526" : "#8C5A33", SI = LONDON ? "#6B4A33" : "#D8C39A", LE = LONDON ? "#6B4A33" : "#A33B2C", EI = "#23262B";
      const T2 = fein([[0, .7, 0, .5, .035, .5, "#E9E5DC"], [0, .7, 0, .62, .035, .3, "#E9E5DC"], [0, .7, 0, .3, .035, .62, "#E9E5DC"], [0, .04, 0, .05, .67, .05, EI], [0, 0, 0, .44, .04, .07, EI], [0, 0, 0, .07, .04, .44, EI], [.12, .735, .06, .075, .07, .075, "#FFFFFF"], [-.13, .735, -.08, .075, .07, .075, "#FFFFFF"]], 60);
      const C2 = fein([[0, .43, 0, .38, .035, .38, SI], [-.165, 0, .165, .03, .43, .03, HO], [.165, 0, .165, .03, .43, .03, HO], [-.165, 0, -.165, .03, .86, .03, HO], [.165, 0, -.165, .03, .86, .03, HO], [0, .56, -.165, .3, .11, .02, LE], [0, .74, -.165, .36, .13, .025, LE]], 120);
      let ox = 1e9, oz = 1e9; const alt = [new Set(), new Set()];
      cafeNah = () => { const { x, z } = camera.position; if (Math.hypot(x - ox, z - oz) < 8) return; ox = x; oz = z;
        [[tables, T1, T2], [chairs, C1, C2]].forEach(([L, grob, f2], q) => { for (const k of alt[q]) { _m.makeTranslation(...L[k]); grob.setMatrixAt(k, _m); } alt[q].clear(); let n = 0;
          const N2 = []; L.forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - camera.position.y, p[2] - z); if (d < FR) N2.push([d, k]); }); N2.sort((a, b) => a[0] - b[0]);
          for (const [, k] of N2) { if (n >= f2.instanceMatrix.count) break; const p = L[k]; _m.makeRotationY(p[3] || 0).setPosition(p[0], p[1], p[2]); f2.setMatrixAt(n++, _m); _m.makeScale(0, 0, 0); grob.setMatrixAt(k, _m); alt[q].add(k); }
          f2.count = n; f2.instanceMatrix.needsUpdate = grob.instanceMatrix.needsUpdate = true; }); }; } }
  const lamps = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lampPts.flatMap(([x, z]) => [x, hAt(x, z) + 5, z]), 3)),
    new THREE.PointsMaterial({ map: glowT, size: 14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  scene.add(lamps);

  // Die Stadt ringsum bis zum Horizont, dazu ein fernes Wahrzeichen (z. B. der Eiffelturm)
  let ringMesh = null;
  {
    // echte Häuser ringsum (data.ring aus OSM: Mitte, Breite, Tiefe, Höhe in dm), sonst zufällige Kästen; darunter ein weiter Boden bis in den Dunst
    const KA = !!city.kacheln, RG = KA ? null : data.ring, nR = RG ? Math.min(RG.length / 5, lite ? 2000 : small ? 4500 : 9000) : 0, n = KA ? 0 : RG ? nR : small ? 500 : 900, farB = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: "#FFFFFF" }), n),
      farR = new THREE.InstancedMesh(new THREE.CylinderGeometry(Math.SQRT1_2 * .62, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: FAC.dach || "#7E8E9C" }), n);
    for (let k = 0; k < n; k++) { let x, z, h, w, d, ry = 0;
      if (RG) { x = RG[k * 5] / 10; z = RG[k * 5 + 1] / 10; w = RG[k * 5 + 2] / 10; d = RG[k * 5 + 3] / 10; h = RG[k * 5 + 4] / 10 + hash(k * 9.1) * .8; }   // kleine Höhenstreuung: keine deckungsgleichen Dachflächen
      else { const a = hash(k * 1.3) * 6.28, r = data.radius + 120 + hash(k * 2.7) * 1300; x = Math.cos(a) * r; z = Math.sin(a) * r; h = 12 + hash(k) * 12; w = 12 + hash(k * 5) * 14; d = w * .8; ry = a; }
      const rh = Math.min(3, w * .3, d * .3), y = hAt(x, z) - 1;
      _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_v.set(x, y, z), _q, _s.set(w, h + 1, d)); farB.setMatrixAt(k, _m); farB.setColorAt(k, C(WALLS[k % WALLS.length]));
      _m.compose(_v.set(x, y + h + 1, z), _q, _s.set(w + .01, rh, d + .01)); farR.setMatrixAt(k, _m); }
    if (RG || KA) { const R0 = EXTW * .97, R1 = data.radius + (KA ? 3600 : 1700), rg = new THREE.RingGeometry(R0, R1, 96, lite ? 10 : KA ? 48 : 24).rotateX(-Math.PI / 2), P = rg.attributes.position, UV = rg.attributes.uv;
      // Fluss im Ring (city.fluss: OSM-Uferflächen, z. B. die Seine) als Bild auf dem Boden: scharfe Ufer, keine zweite Fläche, also kein Flackern
      let fmap = null, inRiver = () => false;
      if (city.fluss && !KA) { const TS = lite || small ? 1024 : 2048, cv = document.createElement("canvas"), g2 = cv.getContext("2d"), KX = Math.cos(LAT * Math.PI / 180) * 111320, px = v => (v + R1) / (2 * R1) * TS;
        cv.width = cv.height = TS; g2.fillStyle = city.boden || "#D9CCB4"; g2.fillRect(0, 0, TS, TS); g2.beginPath();
        city.fluss.forEach(r => { let lo = r[1], la = r[2]; for (let k = 1; k < r.length; k += 2) { if (k > 1) { lo += r[k]; la += r[k + 1]; } const x = px((lo / 1e5 - LON) * KX), z = px(-(la / 1e5 - LAT) * 110540); k > 1 ? g2.lineTo(x, z) : g2.moveTo(x, z); } g2.closePath(); });
        g2.fillStyle = "#4F7FA3"; g2.fill("evenodd"); g2.strokeStyle = "#C9BBA2"; g2.lineWidth = Math.max(1, TS / 1600); g2.stroke();   // Kaimauer als feiner Rand
        const px2 = g2.getImageData(0, 0, TS, TS).data; inRiver = (x, z) => { const i = (clamp(Math.floor(px(z)), 0, TS - 1) * TS + clamp(Math.floor(px(x)), 0, TS - 1)) * 4; return px2[i + 2] > px2[i] + 30; };
        fmap = new THREE.CanvasTexture(cv); fmap.anisotropy = 4; if ("colorSpace" in fmap) fmap.colorSpace = THREE.SRGBColorSpace; }
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), inSq = Math.abs(x) < EXTW - 2 && Math.abs(z) < EXTW - 2;
        let y = hAt(clamp(x, -EXTW, EXTW), clamp(z, -EXTW, EXTW)) - (inSq ? 4 : 1.1); if (!inSq && WL != null && inRiver(x, z)) y = WL - .3; P.setY(i, y);
        UV.setXY(i, (x + R1) / (2 * R1), 1 - (z + R1) / (2 * R1)); }
      rg.computeVertexNormals(); const fg = ringMesh = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: fmap ? "#FFFFFF" : city.boden || "#D9CCB4", map: fmap, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 8 })); fg.receiveShadow = true; scene.add(fg);
      // Ganz Paris: Bodenbild aus tools/paris-kacheln.py (Straßen, Brücken, Parks, Seine); Ufer im Bild senken das Gelände auf Wasserhöhe
      if (KA) new THREE.TextureLoader().load(new URL("boden-" + teilFile.replace(/\.json$/, "") + ".webp", cityUrl).href, tx => { tx.anisotropy = 4; if ("colorSpace" in tx) tx.colorSpace = THREE.SRGBColorSpace;
        fg.material.map = tx; fg.material.color.set("#FFFFFF"); fg.material.needsUpdate = true; if (WL == null) return;
        const TS = 512, cv = document.createElement("canvas"); cv.width = cv.height = TS; const c2 = cv.getContext("2d"); c2.drawImage(tx.image, 0, 0, TS, TS); const px2 = c2.getImageData(0, 0, TS, TS).data;
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (Math.abs(x) < EXTW - 2 && Math.abs(z) < EXTW - 2) continue; const k = (clamp(Math.floor((z + R1) / (2 * R1) * TS), 0, TS - 1) * TS + clamp(Math.floor((x + R1) / (2 * R1) * TS), 0, TS - 1)) * 4;
          if (px2[k + 2] > px2[k] + 30) P.setY(i, WL - .3); }
        P.needsUpdate = true; rg.computeVertexNormals(); }); }
    farB.receiveShadow = true; scene.add(farB, farR);
  }

  // ---------- Ganz Paris ringsum (city.kacheln, tools/paris-kacheln.py): echte OSM-Häuser in 500-m-Kacheln. Nah mit Fenstern und Mansarddach, mittel genaue Grundrisse,
  // fern Häuserblöcke als Klötze; Wechsel weich (Raster-Überblendung). Eine Kachel wird erst geladen, wenn sie in Sicht kommt (dann bleibt sie offline im Welt-Speicher).
  // Die Kulisse entwickelt sich mit (David 23.12.2026): blass wie ein Modell, jedes gebaute Wort färbt die nächsten Häuser, vom ersten Stadtteil nach außen. Farbe heißt gelernt, nur dort brennt nachts Licht.
  // Anteil = gebaute Wörter / alle Wörter im Kasten (mindestens KMIN); der höchste Stand bleibt (localStorage), damit Buntes bunt bleibt.
  const KUL = (() => { const tm = (city.teilmitte || {})[TKEY(city.teile[0])]; if (!city.kacheln || !tm) return null;
    const KMIN = 500, KW = 90, kx = Math.cos(LAT * Math.PI / 180) * 111320, x = (tm[1] - LON) * kx, z = -(tm[0] - LAT) * 110540, r0 = tm[2], key = "vokabelkasten.welt.kulisse." + city.stadt;
    const ids = new Set(); city.teile.forEach((t, i) => { const q = i === tIdx ? W : stOf(i); (q?.built || []).forEach(b => ids.add(b.id)); });
    let alt = 0; try { alt = +localStorage.getItem(key) || 0; } catch (e) {}
    const ziel = () => Math.max(alt, Math.min(1, ids.size / Math.max(KMIN, api.cards().length))); let soll = ziel();
    const uR = { value: 0 }; let RM = 0, f = alt, warte = 1;
    const rVon = a => a >= 1 ? 1e6 : r0 - 170 + 170 * Math.min(1, a * 50) + Math.max(0, RM - r0) * Math.pow(a, 1.6);   // anfangs wenige Häuser je Wort, später viele: so bleibt der Fortschritt vom ersten Stadtteil aus lange sichtbar
    return { x, z, uR, get soll() { return soll; }, neu() { W.built.forEach(b => ids.add(b.id)); alt = Math.max(alt, f); soll = ziel(); if (soll > f) warte = 1; }, dist: (px, pz) => Math.hypot(px - x, pz - z), streu: h => (h - .5) * 160,
      rand(r) { RM = Math.max(RM, r); uR.value = rVon(f); },   // äußerste Kachel
      los() { if (warte === 1) warte = 0; }, setz(a) { f = a; warte = 2; uR.value = rVon(a); },
      schritt(dt) { if (!RM || warte || f >= soll) return null; const von = uR.value; f = Math.min(soll, f + dt * Math.max(.004, soll - alt) / 3.5); uR.value = rVon(f); if (f >= soll) try { localStorage.setItem(key, String(soll)); } catch (e) {} return [von, uR.value]; },
      patch(mat) { mat.userData.kul = 1; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey.call(mat); mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); sh.uniforms.uKulR = uR; sh.uniforms.uKulT = GLANZ; sh.uniforms.uKulW = NB.uWeiss;   // bei „Modell + Licht“ heller, passend zum weißen Boden
       
        sh.vertexShader = "attribute float kD; varying float vKD;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvKD = kD;");
        sh.fragmentShader = "uniform float uKulR, uKulT, uKulW; varying float vKD;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n float kulF = 1.0 - smoothstep(uKulR - ${KW.toFixed(1)}, uKulR, vKD); totalEmissiveRadiance *= kulF;`)
          .replace("#include <fog_fragment>", "{ float kg = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(mix(vec3(0.62, 0.72, 1.25), vec3(0.97, 0.955, 0.93), uKulT) * mix(kg * 0.62 + 0.42 * smoothstep(0.02, 0.3, kg), kg * 0.42 + 0.6 * smoothstep(0.02, 0.3, kg), uKulW), gl_FragColor.rgb, kulF); }\n#include <fog_fragment>"); };
        mat.customProgramCacheKey = () => pk + "|kul"; return mat; } }; })();
  const kach = (() => {
    if (!city.kacheln) return null;
    const KU = new URL(city.kacheln, cityUrl), tiles = [], KR = data.radius, kxT = Math.cos(LAT * Math.PI / 180) * 111320;
    const NEAR = lite ? 0 : small ? 380 : 650, MID = lite ? 0 : small ? 1000 : 1600, FAR = lite ? 1800 : 3500, BUDGET = lite ? 4 : small ? 6 : 10;   // Sparmodus: nur ferne Häuserblöcke
    const STONE = WALLS.map(c => C(c)), ROOF = ["#5E6B78", "#66737F", "#56606B", "#707B86"].map(c => C(c).lerp(SNOWC, SNOW)),
      PALC = [null, "#6F7A85", "#A8553E", "#7A5A44", "#E8E2D2", "#6FA08A", "#9FB8C8", "#2E3238", "#D4AF37", "#8C959E"].map((c, k) => c && (k === 8 ? C(c) : C(c).lerp(SNOWC, SNOW))), roofOf = (rc, sd) => PALC[rc] || ROOF[sd & 3];
    // Fassade: 8 × 8 Fenster je Bild; nachts leuchtet ein Teil davon warm (eigenes Leuchtbild, Zufall fest)
    const WN = 8, mkCv = () => { const c = document.createElement("canvas"); c.width = c.height = 64 * WN; return [c, c.getContext("2d")]; }, cvTex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb && "colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const [cA, x] = mkCv(), [cB, y] = mkCv(); x.fillStyle = "#fff"; x.fillRect(0, 0, 64 * WN, 64 * WN); y.fillStyle = "#000"; y.fillRect(0, 0, 64 * WN, 64 * WN);
    for (let a = 0; a < WN; a++) for (let b = 0; b < WN; b++) { const X = a * 64, Y = b * 64;
      x.fillStyle = "#3D4A5A"; x.fillRect(X + 20, Y + 12, 24, 38); x.fillStyle = "#6B7B8E"; x.fillRect(X + 22, Y + 14, 9, 16); x.fillStyle = "#2A2E33"; x.fillRect(X + 16, Y + 50, 32, 3); x.fillStyle = "#D9CDB6"; x.fillRect(X, Y + 60, 64, 4);
      const r = hash(a * 31 + b * 7 + .5); if (r < .38) { y.fillStyle = r < .08 ? "#B8C8FF" : r < .2 ? "#FFD9A0" : "#FFC070"; y.fillRect(X + 21, Y + 13, 22, 36); } }
    x.fillStyle = "#fff"; x.fillRect(0, 0, 8, 8); y.fillStyle = "#000"; y.fillRect(0, 0, 8, 8);   // Ecke für Dächer: weiß, nie beleuchtet
    const winTex = cvTex(cA, true), litTex = cvTex(cB, true), RUV = [1 / 64 / WN * 3, 1 - 1 / 64 / WN * 3];
    const wallMat = glasPatch(new THREE.MeshLambertMaterial({ map: winTex, vertexColors: true, emissive: C("#FFFFFF"), emissiveMap: litTex, emissiveIntensity: 0 }), true), vcMat = dachPatch(new THREE.MeshLambertMaterial({ vertexColors: true })); if (KUL) { KUL.patch(wallMat); KUL.patch(vcMat); }
    let NI = 0;
    const fadeMats = o => { const mats = []; o.traverse(m => { if (!m.material) return; const c = m.material.clone(), F = { value: 1 }, I = { value: 0 }, vor = m.material.onBeforeCompile, vk = m.material.userData.dach ? "d" : ""; c.userData = { fade: 1, F, I, kul: m.material.userData.kul };
      c.onBeforeCompile = (sh, r) => { vor?.call(c, sh, r); sh.uniforms.uF = F; sh.uniforms.uInv = I; sh.fragmentShader = "uniform float uF; uniform float uInv;\n" + sh.fragmentShader.replace("void main() {", "void main() {\n float hh = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));\n if (uF < .999 && (uInv < .5 ? hh >= uF : hh < uF)) discard;"); };
      c.customProgramCacheKey = () => "kfade" + (c.map ? 1 : 0) + vk; m.material = c; mats.push(c); }); o.userData.mats = mats; };
    const setFade = (o, f, inv) => { for (const m of o.userData.mats) { m.userData.F.value = f; m.userData.I.value = inv; } };
    const drop = o => { scene.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material?.userData?.fade) c.material.dispose(); }); };
    const mkGeo = (P, Cc, U, K) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3)); if (U) g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); if (K) g.setAttribute("kD", new THREE.Float32BufferAttribute(K, 1)); g.computeVertexNormals(); return g; };
    const ccwOf = pts => { let a = 0; for (let k = 0; k < pts.length; k++) { const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length]; a += ax * bz - bx * az; } return a > 0; };
    // London: Häuser mit gemeinsamer Wand (OSM-Reihenhäuser teilen sich Ecken) bekommen den First quer dazu, also längs der Straße
    const formen = H => { const E = new Map(), ek = p => Math.round(p[0] * 4) + "," + Math.round(p[1] * 4), kk = (a, b) => { const u = ek(a), v = ek(b); return u < v ? u + "|" + v : v + "|" + u; };
      for (const o of H) o.pts.forEach((p, k) => { const q = kk(p, o.pts[(k + 1) % o.pts.length]); E.set(q, (E.get(q) || 0) + 1); });
      for (const o of H) { if (o.holes.length) continue; let lb = 2, br = null; o.pts.forEach((p, k) => { const q = o.pts[(k + 1) % o.pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > lb && E.get(kk(p, q)) > 1) { lb = l; br = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
        o.df = ueblich(o.pts, o.h, br); } };
    const roofTris = (pts, y, c, RP, RC, holes = []) => { const v2 = pts.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(v2)) v2.reverse();
      const hs = holes.map(h => { const a = h.map(p => new THREE.Vector2(p[0], p[1])); if (!THREE.ShapeUtils.isClockWise(a)) a.reverse(); return a; }), all = v2.concat(...hs);
      for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(v2, hs)) { for (const q of [a, d, b]) RP.push(all[q].x, y, all[q].y); for (let k = 0; k < 3; k++) RC.push(c.r, c.g, c.b); } };
    // Berühmte Bauten (city.fern): Pyramide ersetzt den OSM-Glasblock, Opéra-Haus bekommt die Höhe unter der Kuppel
    const FERN = (city.fern || []).map(f => ({ ...f, x: (f.lon - LON) * kxT, z: -(f.lat - LAT) * 110540 }));
    for (const f of FERN.slice()) for (const [tx, tz, b, t] of f.tuerme || []) FERN.push({ art: "weg", rw: Math.min(b, t) / 2, x: f.x + tx, z: f.z + tz });   // Hochhäuser aus fernformen.js: kein OSM-Klotz an derselben Stelle
    if (city.horizont) FERN.push({ art: "weg", rw: 75, x: (city.horizont.lon - LON) * kxT, z: -(city.horizont.lat - LAT) * 110540 });   // Eiffelturm ist in OSM ein Haus: kein 210-m-Klotz
    const baseY = (x, z) => hAt(clamp(x, -EXTW, EXTW), clamp(z, -EXTW, EXTW)) - 2.2;
    // Häuser des eigenen Viertels reichen über den Radius hinaus: dieselben OSM-Häuser aus den Kacheln dort weglassen (sonst doppelte Wände, Flackern)
    const inPoly = (x, z, q) => { let c = false; for (let k = 0, j = q.length - 1; k < q.length; j = k++) { const [ax, az] = q[k], [bx, bz] = q[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
    const CLR = (data.landmarks || []).filter(m => m.clear && m.x != null);
    const WEG = [];   // Wahrzeichen der Nachbarviertel (weg(f)): dasselbe OSM-Haus aus den Kacheln weglassen   // Wahrzeichen am Rand: dasselbe Haus aus den Kacheln ebenfalls weglassen
    const OWN = new Map(), oKey = (x, z) => Math.floor(x / 25) * 4096 + Math.floor(z / 25);
    data.b.forEach(row => { const q = decode(row, 5), cx = q.reduce((a, p) => a + p[0], 0) / q.length, cz = q.reduce((a, p) => a + p[1], 0) / q.length; if (Math.hypot(cx, cz) < KR - 80) return;
      const k = oKey(cx, cz); if (!OWN.has(k)) OWN.set(k, []); OWN.get(k).push({ q, cx, cz }); });
    const ownHit = (pts, cx, cz) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of OWN.get(oKey(cx + a * 25, cz + b * 25)) || []) if (inPoly(cx, cz, o.q) || inPoly(o.cx, o.cz, pts) || Math.hypot(o.cx - cx, o.cz - cz) < 4 || pts.filter(p => inPoly(p[0], p[1], o.q)).length * 2 >= pts.length || o.q.filter(p => inPoly(p[0], p[1], pts)).length * 2 >= o.q.length) return true; return false; };
    function decodeTile(t, raw) { const H = [], ox = t.ax, oz = t.bz;
      for (let fi = 0; fi < raw.h.length; fi++) { const f = raw.h[fi], rings = []; let x = 0, z = 0, k = 1; while (k < f.length) { const n = f[k++], r = []; for (let q = 0; q < n; q++, k += 2) { x += f[k]; z += f[k + 1]; r.push([ox + x / 4 * t.sx, oz + z / 4]); } rings.push(r); }
        const pts = rings[0], cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length; const dc = Math.hypot(cx, cz); if (dc < KR || (dc < KR + 120 && ownHit(pts, cx, cz)) || CLR.some(m => Math.hypot(m.x - cx, m.z - cz) < m.clear) || WEG.some(f => f(cx, cz))) continue;
        let hh = (f[0] % 1000) / 2; for (const q of FERN) if (Math.hypot(q.x - cx, q.z - cz) < (q.art === "pyramide" ? 8 : q.rw || 25)) { if (q.art === "pyramide" || q.art === "weg") hh = -1; else if (q.haus) hh = q.haus; } if (hh < 0) continue;
        H.push({ h: hh, rc: Math.floor(f[0] / 1000), da: raw.d ? +raw.d[fi] || 0 : 0, st: raw.s ? parseInt(raw.s[fi], 36) || 0 : 0, pts, holes: rings.slice(1), sd: (f.length * 7 + f[1]) | 0, y: baseY(cx, cz) }); }
      if (LONDON) formen(H); t.H = H; }
    // Wand von a nach b (außen links), Dach auf Höhe; Mansarde bei hohen Häusern
    function buildHouses(t, win) { const WP = [], WU = [], WC = [], RP = [], RC = [], KWd = [], KRf = [];   // KWd/KRf: Abstand des Hauses für die Farbwelle (KUL), je Ecke gleich, damit nie ein Haus halb bunt ist
      let KST = 0, kd = null; const kVoll = () => { if (kd == null) return; while (KWd.length < WP.length / 3) KWd.push(kd); while (KRf.length < RP.length / 3) KRf.push(kd); };
      const wall = (ax, az, bx, bz, y0, y1, c, u0) => { const l = Math.hypot(bx - ax, bz - az), u = Math.max(1, Math.round(l / 3.2)); WP.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
        const hv = Math.max(.5, y1 - y0 + u0), g = Math.max(1, Math.round(hv / 3.1)), nf = [KST, KST - 1].find(k => k >= 1 && hv / k >= 2.6 && hv / k <= 4.4) || g, fk = hv / nf;   // ganze Fensterreihen, echte Stockwerke wenn bekannt
        const v0 = u0 / fk / WN, v1 = nf / WN, uu = u / WN, o = hash(ax * .37 + az * .11); WU.push(o, v0, o + uu, v0, o + uu, v1, o, v0, o + uu, v1, o, v1); for (let k = 0; k < 6; k++) { const f = k === 0 || k === 1 || k === 3 ? .78 : 1; WC.push(c.r * f, c.g * f, c.b * f); } };   // Wandfuß dunkler
      // Dreieck mit Vorderseite nach oben in die Dachliste
      const upT = (A, B, Cc, r) => { if ((B[2] - A[2]) * (Cc[0] - A[0]) - (B[0] - A[0]) * (Cc[2] - A[2]) < 0) [B, Cc] = [Cc, B]; for (const q of [A, B, Cc]) { RP.push(q[0], q[1], q[2]); RC.push(r.r, r.g, r.b); } };
      for (const { h, rc, da, st, pts, holes, sd, y, df } of t.H) { kVoll(); t.R?.push([WP.length / 3, RP.length / 3]); if (KUL) kd = t.blass ? 1e9 : KUL.dist(pts[0][0], pts[0][1]) + KUL.streu(hash(sd * .37)); KST = st || 0; const c = STONE[sd % STONE.length], r = !rc && da === 1 ? DACHZ[sd % 3] : !rc && da === 2 ? DACHS[sd % 3] : roofOf(rc, sd), ccw = ccwOf(pts), top = y + 2.5 + h, u0 = -2.2;
        if (df) { const D = dachBau(pts, df, THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), [])), yb = y + 2.5;
          for (const f of D.flaechen) for (const [px, py, pz] of f.p) { RP.push(px, yb + py, pz); RC.push(r.r, r.g, r.b); }
          for (let k = 0; k < pts.length; k++) { const S = D.wand(pts[k], pts[(k + 1) % pts.length]); if (!ccw) S.reverse();
            let l = 0; const o = hash(S[0][0] * .37 + S[0][1] * .11), L0 = Math.hypot(S.at(-1)[0] - S[0][0], S.at(-1)[1] - S[0][1]) || 1, uf = Math.max(1, Math.round(L0 / 3.2)) / WN / L0, vv = yy => (yy - y - 2.2) / 3.1 / WN;
            for (let q = 0; q + 1 < S.length; q++) { const [bx, bz, bh] = S[q], [ax, az, ah] = S[q + 1], l1 = l + Math.hypot(ax - bx, az - bz), ua = o + (L0 - l1) * uf, ub = o + (L0 - l) * uf, ya = yb + ah, y2 = yb + bh; l = l1;
              WP.push(ax, y, az, bx, y, bz, bx, y2, bz, ax, y, az, bx, y2, bz, ax, ya, az); WU.push(ua, vv(y), ub, vv(y), ub, vv(y2), ua, vv(y), ub, vv(y2), ua, vv(ya)); for (let v = 0; v < 6; v++) WC.push(c.r, c.g, c.b); } }
          if (win && D.first) { const [ax, az, bx, bz] = D.first, nx = -(bz - az), nz = bx - ax, nl = Math.hypot(nx, nz), ex = nz / nl, ez = -nx / nl, wx = nx / nl, wz = nz / nl, sx = bx - ex * .8, sz = bz - ez * .8, k1 = CHIM, y1 = yb + D.y - .8, y2 = yb + D.y + 1.1;   // Schornstein am Firstende
            const Q = [[-.4, -.8], [.4, -.8], [.4, .8], [-.4, .8]].map(([a, b]) => [sx + ex * a + wx * b, sz + ez * a + wz * b]);
            for (let k = 0; k < 4; k++) { const [px, pz] = Q[k], [qx, qz] = Q[(k + 1) % 4]; RP.push(px, y1, pz, qx, y2, qz, qx, y1, qz, px, y1, pz, px, y2, pz, qx, y2, qz); for (let v = 0; v < 6; v++) RC.push(k1.r, k1.g, k1.b); }
            RP.push(Q[0][0], y2, Q[0][1], Q[2][0], y2, Q[2][1], Q[1][0], y2, Q[1][1], Q[0][0], y2, Q[0][1], Q[3][0], y2, Q[3][1], Q[2][0], y2, Q[2][1]); for (let v = 0; v < 6; v++) RC.push(k1.r, k1.g, k1.b); }
          continue; }
        const steil = da === 1 && !LONDON, MS = !BARCELONA && (h > 12 || steil) && da !== 4 && da !== 9 ? mansarde(pts, holes, steil ? 6 : clamp(h * .12, .9, 2)) : null, mh = MS ? steil ? Math.min(5.5, MS.d * .85) : Math.min(4, h * .2) : 0, hw = steil && MS ? top : top - mh, tp = hw + mh;   // Mansarde auch bei verwinkelten Häusern und um Innenhöfe
        const ring = (q, out) => { for (let k = 0; k < q.length; k++) { const [ax, az] = q[k], [bx, bz] = q[(k + 1) % q.length]; if (out) wall(bx, bz, ax, az, y, out === 2 && !MS ? top : hw, c, u0); else wall(ax, az, bx, bz, y, out === 2 && !MS ? top : hw, c, u0); } };
        if (ccw) ring(pts, 1); else ring(pts.slice().reverse(), 1);
        for (const ho of holes) ring(ccwOf(ho) ? ho.slice().reverse() : ho, 2);
        if (MS) { [[pts, MS.ring], ...holes.map((ho, k) => [ho, MS.holes[k]])].forEach(([q, w]) => { for (let k = 0; k < q.length; k++) { const j = (k + 1) % q.length, a = [q[k][0], hw, q[k][1]], b = [q[j][0], hw, q[j][1]], c2 = [w[j][0], tp, w[j][1]], d2 = [w[k][0], tp, w[k][1]];
            upT(a, b, c2, r); upT(a, c2, d2, r); } });
          roofTris(MS.ring, tp, r, RP, RC, MS.holes); } else roofTris(pts, top, r, RP, RC, holes); }
      kVoll(); const g = new THREE.Group(); g.add(new THREE.Mesh(mkGeo(WP, WC, WU, KUL && KWd), wallMat), new THREE.Mesh(mkGeo(RP, RC, null, KUL && KRf), vcMat)); return g; }
    const CELL = 20, NC = 500 / CELL;
    function buildFar(t) { const cov = new Float32Array(NC * NC), hs = new Float32Array(NC * NC), ys = new Float32Array(NC * NC), ox = t.ax, oz = t.bz, cw = CELL * t.sx;
      for (const { h, pts, y } of t.H) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        let ar = 0; for (let k = 0; k < pts.length; k++) { const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length]; ar += ax * bz - bx * az; } const fill = Math.min(1, Math.abs(ar) / 2 / Math.max(1, (x1 - x0) * (z1 - z0)));
        for (let a = Math.max(0, Math.floor((x0 - ox) / cw)); a <= Math.min(NC - 1, Math.floor((x1 - ox) / cw)); a++) for (let b = Math.max(0, Math.floor((z0 - oz) / CELL)); b <= Math.min(NC - 1, Math.floor((z1 - oz) / CELL)); b++) {
          const ov = (Math.min(x1, ox + (a + 1) * cw) - Math.max(x0, ox + a * cw)) * (Math.min(z1, oz + (b + 1) * CELL) - Math.max(z0, oz + b * CELL)) / (cw * CELL) * fill; if (ov <= 0) continue; const q = b * NC + a; cov[q] += ov; hs[q] += ov * h; ys[q] += ov * y; } }
      const P = [], Cc = [], U = [], K = [], box = (x0, z0, x1, z1, y, h, c, r) => { const q = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
        for (let k = 0; k < 4; k++) { const [ax, az] = q[k], [bx, bz] = q[(k + 1) % 4]; P.push(ax, y, az, bx, y, bz, bx, y + h, bz, ax, y, az, bx, y + h, bz, ax, y + h, az); for (let v = 0; v < 6; v++) Cc.push(c.r, c.g, c.b);
          const uu = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3.2)) / WN, v0 = -2.2 / 3.1 / WN, v1 = (h - 2.2) / 3.1 / WN, o = hash(ax * .37 + az * .11); U.push(o, v0, o + uu, v0, o + uu, v1, o, v0, o + uu, v1, o, v1); }
        P.push(x0, y + h, z0, x1, y + h, z1, x1, y + h, z0, x0, y + h, z0, x0, y + h, z1, x1, y + h, z1); for (let v = 0; v < 6; v++) { Cc.push(r.r, r.g, r.b); U.push(...RUV); }
        if (KUL) { const s = KUL.streu(hash(x0 * .13 + z0 * .7)); for (let v = P.length / 3 - 30; v < P.length / 3; v++) K.push(KUL.dist(P[v * 3], P[v * 3 + 2]) + s); } };
      for (let b = 0; b < NC; b++) { let a = 0; while (a < NC) { const q = b * NC + a; if (cov[q] < .3) { a++; continue; } const hq = Math.max(3, Math.round(hs[q] / cov[q] / 3) * 3), yq = ys[q] / cov[q]; let e = a + 1;
        while (e < NC && cov[b * NC + e] >= .3 && Math.max(3, Math.round(hs[b * NC + e] / cov[b * NC + e] / 3) * 3) === hq) e++;
        const sd = Math.abs(t.i * 7 + t.j * 13 + a * 3 + b); box(ox + a * cw + 1, oz + b * CELL + 1, ox + e * cw - 1, oz + (b + 1) * CELL - 1, yq, hq + 2.2, STONE[((sd % STONE.length) + STONE.length) % STONE.length], ROOF[sd & 3]); a = e; } }
      return new THREE.Mesh(mkGeo(P, Cc, U, KUL && K), wallMat); }
    let idx = null, loading = 0, acc = 0;
    fetch(new URL("index.json", KU)).then(r => r.json()).then(ix => { idx = ix; const [la0, lo0] = ix.o, kx0 = Math.cos(la0 * Math.PI / 180) * 111320, sx = kxT / kx0, ax0 = (lo0 - LON) * kxT, bz0 = -(la0 - LAT) * 110540;
      for (const key in ix.k) { const [i, j] = key.split("_").map(Number), ax = ax0 + i * ix.tile * sx, bz = bz0 + j * ix.tile, cx = ax + ix.tile * sx / 2, cz = bz + ix.tile / 2;
        KUL?.rand(KUL.dist(cx, cz)); if (Math.hypot(cx, cz) + ix.tile * .75 < KR) continue;   // ganz im eigenen Stadtteil
        tiles.push({ key, i, j, ax, bz, sx, cx, cz, H: null, st: 0, lv: {}, to: null, from: null, f: 1 }); } }).catch(() => {});
    function step(dt) { if (!tiles.length) return;
      for (const t of tiles) if (t.from) { t.f = Math.min(1, t.f + dt / .7); const a = t.lv[t.from], b = t.lv[t.to]; if (!a || !b) { if (a) a.visible = false; t.from = null; continue; } setFade(b, t.f, 0); setFade(a, t.f, 1); if (t.f >= 1) { a.visible = false; setFade(b, 1, 0); t.from = null; } }
      acc -= dt; if (acc > 0) return; acc = .2;
      const cp = camera.position, t0 = performance.now(), FERN_R = lite ? FAR : FAR + clamp(cam.dist - 1300, 0, 700) * 1.2;   // weit herausgezoomt reicht die Kulisse bis in den mitgerückten Dunst
      for (const t of tiles) for (const l in t.lv) for (const m of t.lv[l].userData.mats) if (m.emissiveIntensity !== undefined && m.emissiveIntensity !== NI) m.emissiveIntensity = NI;
      for (const t of tiles) t.d = Math.hypot(t.cx - cp.x, t.cz - cp.z, Math.max(0, cp.y - 250) * .9);
      for (const t of tiles.slice().sort((a, b) => a.d - b.d)) { const want = t.d < NEAR ? "near" : t.d < MID ? "mid" : t.d < FERN_R ? "far" : null;
        if (want && !t.st && loading < 4) { t.st = 1; loading++; fetch(new URL(t.key + ".json", KU)).then(r => r.json()).then(raw => { decodeTile(t, raw); t.st = 2; }).catch(e => { console.warn("Kachel", t.key, e); t.st = 0; }).finally(() => loading--); }
        if (want && t.st === 2 && !t.lv[want] && performance.now() - t0 < BUDGET) { const o = want === "far" ? buildFar(t) : buildHouses(t, want === "near"); o.traverse(m => { m.matrixAutoUpdate = false; m.updateMatrix(); }); fadeMats(o); o.visible = false; scene.add(o); t.lv[want] = o; }
        const target = want && t.lv[want] ? want : want ? t.to : null;
        if (target !== t.to) { if (t.from && t.lv[t.from]) t.lv[t.from].visible = false; t.from = t.to && t.lv[t.to] ? t.to : null; t.to = target; t.f = t.from && t.to ? 0 : 1;
          if (t.to) { t.lv[t.to].visible = true; setFade(t.lv[t.to], t.f, 0); } if (t.from) { if (t.to) setFade(t.lv[t.from], 0, 1); else { t.lv[t.from].visible = false; t.from = null; } } }
        for (const l of ["near", "mid", "far"]) { const o = t.lv[l]; if (!o || l === t.to || l === t.from) continue; o.visible = false; if (!(t.pre && l === "near") && t.d > (l === "near" ? NEAR * 1.5 : l === "mid" ? MID * 1.3 : FERN_R * 1.3)) { drop(o); delete t.lv[l]; } }
        if (!want && t.H && t.d > FERN_R * 1.6 && !t.pre) { t.H = null; t.st = 0; } }
      preStep(t0); }
    // weg(f): Häuser, für die f(x, z) wahr ist, fallen weg; schon gebaute Kacheln in der Nähe werden neu gelesen
    const weg = (f, x, z, r) => { WEG.push(f); for (const t of tiles) if (t.H && Math.hypot(t.cx - x, t.cz - z) < r + 400) { for (const l in t.lv) drop(t.lv[l]); t.lv = {}; t.to = t.from = null; t.f = 1; t.H = null; t.st = 0; } };
    // Vorladen (Paris-Lernrunde): Kacheln um den nächsten Halt holen und die nahe Stufe unsichtbar fertig bauen
    const pre = (x, z, r = 560) => { for (const t of tiles) t.pre = x != null && Math.hypot(t.cx - x, t.cz - z) < r; };
    const preStep = t0 => { for (const t of tiles) { if (!t.pre) continue;
      if (!t.st && loading < 4) { t.st = 1; loading++; fetch(new URL(t.key + ".json", KU)).then(r => r.json()).then(raw => { decodeTile(t, raw); t.st = 2; }).catch(() => { t.st = 0; }).finally(() => loading--); }
      if (t.st === 2 && NEAR && !t.lv.near && performance.now() - t0 < BUDGET) { const o = buildHouses(t, true); o.traverse(m => { m.matrixAutoUpdate = false; m.updateMatrix(); }); fadeMats(o); o.visible = false; scene.add(o); t.lv.near = o; } } };
    const preFertig = () => tiles.filter(t => t.pre).every(t => t.st === 2 && (!NEAR || t.lv.near));
    // Weiße Häuser für „Modell + Licht“ (weissBau): Häuser des eigenen Viertels in der Bauweise der Kulisse, immer blass; weg(n) nimmt Haus n heraus, sobald ein Wort es baut
    const modell = H => { const t = { H, R: [], blass: 1 }, g = buildHouses(t, false), P = g.children.map(c => c.geometry.attributes.position); fadeMats(g); g.traverse(m => { m.matrixAutoUpdate = false; m.castShadow = !lite; m.receiveShadow = true; });
      const alt = P.map(p => p.array.slice()), da = new Uint8Array(H.length).fill(1);
      return { g, zeig(n, an) { if (!!da[n] === an) return; da[n] = an ? 1 : 0; P.forEach((p, k) => { const a = t.R[n][k] * 3, b = n + 1 < t.R.length ? t.R[n + 1][k] * 3 : p.array.length; if (an) p.array.set(alt[k].subarray(a, b), a); else p.array.fill(0, a, b); p.needsUpdate = true; }); }, ende: () => drop(g) }; };
    return { step, tiles, modell, weg, pre, preFertig, night: v => { NI = v * .9; } };
  })();
  let eiffel = null;
  const hzNear = city.horizont && Math.hypot((city.horizont.lon - LON) * Math.cos(LAT * Math.PI / 180) * 111320, (city.horizont.lat - LAT) * 110540) < data.radius;   // im eigenen Viertel steht das Wahrzeichen selbst
  if (city.horizont && !hzNear) {
    const hz = city.horizont, dx = (hz.lon - LON) * Math.cos(LAT * Math.PI / 180) * 111320, dz = -(hz.lat - LAT) * 110540, l = Math.hypot(dx, dz), D = city.kacheln ? l : Math.min(l, data.radius + 1500);   // mit Ganz Paris am echten Ort
    const iron = new THREE.MeshLambertMaterial({ color: "#6B5A48", emissive: C("#FFB547"), emissiveIntensity: 0, fog: D < 2600 }), g = new THREE.Group();
    [[new THREE.CylinderGeometry(9, 34, 60, 4, 1, true), 30], [new THREE.BoxGeometry(30, 3, 30), 60], [new THREE.CylinderGeometry(4, 9, 80, 4), 100], [new THREE.BoxGeometry(12, 3, 12), 140], [new THREE.CylinderGeometry(.6, 4, 60, 4), 170]]
      .forEach(([geo, y]) => { if (geo.type === "CylinderGeometry") geo.rotateY(Math.PI / 4); const o = new THREE.Mesh(geo.translate(0, y, 0), iron); g.add(o); });
    g.position.set(dx / l * D, 0, dz / l * D); g.scale.setScalar(1.3); scene.add(g);
    const sp = []; for (let k = 0; k < 220; k++) { const y = hash(k) * 195, w = y < 60 ? lerp(34, 9, y / 60) : y < 140 ? lerp(9, 4, (y - 60) / 80) : lerp(4, .6, (y - 140) / 55); sp.push(g.position.x + (hash(k * 3) * 2 - 1) * w * .9, y * 1.3, g.position.z + (hash(k * 5) * 2 - 1) * w * .9); }
    const spark = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: "#FFFFFF", size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(spark); eiffel = { iron, spark, g, x: g.position.x, z: g.position.z, top: 195 * 1.3 + 6 };
  }
  // Ganz Paris: berühmte Bauten ringsum als erkennbare Umrisse (city.fern: Kuppeln, Louvre-Pyramide); im eigenen Viertel steht das echte Wahrzeichen.
  // Weiter als der Nebel reicht bleiben sie sichtbar, dafür blasser (Farbe Richtung Dunst).
  const fernMats = [], fernPos = [], fernBlass = [], kulNeu = [], BLASS = C("#EFEBE3");   // fernBlass: blass, bis die Farbwelle (KUL) sie erreicht
  // Farbwelle weiterlaufen lassen; erreicht sie ein Wahrzeichen, kommt eine kleine Meldung
  function kulStep(dt) { if (!KUL) return; const w = KUL.schritt(dt);
    for (const o of fernBlass) { const an = o.d < KUL.uR.value; if (an === o.an) continue; const neu = o.an === false && an && w; o.an = an;
      for (const [m, c, gl] of o.mats) { m.color.copy(an ? c : BLASS); if (gl) { gl[1] = an ? o.licht : 0; m.emissiveIntensity = gl[1] * ab(.45, .62); } } if (neu) kulNeu.push(o.f.name); }
    if (kulNeu.length && !w) { banner(`🎨 ${kulNeu.slice(0, 3).join(", ")}`, "Deine Farbe ist dort angekommen", 2800); kulNeu.length = 0; } }
  // Was unter dem Horizont liegt, versinkt im Dunst (je nach Blickhöhe). Sonst schweben ferne Bauten, weil der Boden dort schon die Farbe des Himmels hat.
  const versinken = (m, k) => { m.onBeforeCompile = sh => { sh.uniforms.uDf = { value: scene.fog.color }; sh.uniforms.uDk = { value: k }; sh.vertexShader = "varying vec3 vDw;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvDw = (modelMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying vec3 vDw; uniform vec3 uDf; uniform float uDk;\n" + sh.fragmentShader.replace("#include <colorspace_fragment>", "{ vec3 d = vDw - cameraPosition; gl_FragColor.rgb = mix(gl_FragColor.rgb, uDf, uDk * (1. - smoothstep(-.012, .004, d.y / length(d.xz)))); }\n#include <colorspace_fragment>"); }; m.customProgramCacheKey = () => "versinken"; };
  if (city.kacheln) (city.fern || []).forEach(f => { const dx = (f.lon - LON) * Math.cos(LAT * Math.PI / 180) * 111320, dz = -(f.lat - LAT) * 110540, l = Math.hypot(dx, dz);
    if ((data.landmarks || []).some(m => m.x != null && Math.hypot(m.x - dx, m.z - dz) < 90) || l < data.radius + 60) return;   // im Viertel selbst: echtes Wahrzeichen bzw. Häuser wachsen erst mit den Wörtern
    const far = l > 2600, haze = clamp((l - 2600) / 3000, 0, .55), M = (col, em, map, nacht) => { const m = new THREE.MeshLambertMaterial({ color: C(col).lerp(C("#CFE7F7"), haze), emissive: C(em || "#FFC27A"), emissiveIntensity: 0, fog: !far, ...(map && { map, emissiveMap: nacht || map }) }); if (far) versinken(m, l > 3600 ? 1 : .45); fernMats.push([m, f.licht ?? .35]); return m; };
    const form = fernBauen(THREE, f, M, canvasTex), g = form || new THREE.Group(), y0 = hAt(clamp(dx, -EXTW, EXTW), clamp(dz, -EXTW, EXTW)) - 2;
    if (form); else if (f.art === "pyramide") { const py = new THREE.Mesh(new THREE.ConeGeometry(f.b * .7071, f.h, 4, 1, true).rotateY(Math.PI / 4).translate(0, f.h / 2 + 2, 0), M("#9FB4C4", "#FFE6B0")); py.rotation.y = -(f.dreh || 0) * Math.PI / 180; g.add(py); }
    else { const dm = M(f.farbe, f.farbe === "#D9B03C" ? "#FFD36A" : null), st = M("#E6DCC6");
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(f.r + 2, f.r + 3, f.dt, 20).translate(0, f.dt / 2, 0), st));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(f.r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), dm); cap.scale.y = f.sy; cap.position.y = f.dt; g.add(cap);
      const lt = f.dt + f.r * f.sy; if (f.top > lt) g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, f.top - lt + .5, 8).translate(0, (lt + f.top) / 2 - .5, 0), f.farbe === "#D9B03C" ? dm : st)); }
    g.position.set(dx, y0, dz); g.traverse(m => { m.updateMatrix(); m.matrixAutoUpdate = false; }); scene.add(g); fernPos.push({ f, g, x: dx, y: y0 + (f.top || f.h + 2) + 6, z: dz });
    const mats = new Set(); g.traverse(m => m.material && mats.add(m.material)); fernBlass.push({ f, d: KUL ? KUL.dist(dx, dz) : 0, mats: [...mats].map(m => [m, m.color.clone(), fernMats.find(q => q[0] === m)]), an: null, licht: f.licht ?? .35 }); });

  // ---------- Wahrzeichen (selbst gebaut, Ort aus den Daten) ----------
  const L = c => new THREE.MeshLambertMaterial({ color: c });
  const stone = new THREE.MeshLambertMaterial({ color: "#F6F1E6", emissive: C("#FFE9C2"), emissiveIntensity: 0 });
  const glowing = [...fernMats];                               // Materialien, die nachts leuchten: [Material, Stärke]
  if (BAHN) FEST.push(bahnBauen(BAHN, { scene, hGround, hash, lite: small, glowing, canvasTex, dispose, schild: city.bahn[teilFile.replace(/\.json$/, "")].schild }));
  { const l = (city.laeden || {})[teilFile.replace(/\.json$/, "")]; if (l) { LAEDEN = laedenBauen(l, { scene, haus: i => meta[i], hGround, lite: small, glowing, dispose }); LAEDEN.zeigen(LSTEHT); } }
  if (lampHead) glowing.push([lampHead, 1]);
  if (streetGlow) glowing.push([streetGlow, 1]);
  // Bauteile einer Detailstufe zuordnen: alles, was f() neu an g hängt, bekommt die Stufe n (1 mittel, 2 nah)
  const lvTag = (g, n, f) => { const had = new Set(g.children); f(); g.children.forEach(c => { if (!had.has(c)) c.traverse(o => o.userData.lv = n); }); };
  // Spitzbogen-Fenster (gotisch) als Instanzen: Einträge [x, y(unten), z, Drehung, Breite, Gesamthöhe]; je Seitenverhältnis eine Form, damit die Spitze gleich steil bleibt
  const pShape = (hw, h) => { const sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(-hw, h); sh.absarc(hw, h, 2 * hw, Math.PI, Math.PI * 2 / 3, true); sh.absarc(-hw, h, 2 * hw, Math.PI / 3, 0, true); sh.lineTo(hw, 0); sh.lineTo(-hw, 0); return sh; };
  const pGeos = new Map(), pointedWins = (g, list, mat, lv, dz = 1) => { const by = new Map();
    list.forEach(e => { const r = Math.max(.2, Math.round(((e[5] - .866 * e[4]) / e[4]) * 4) / 4), k = String(r); if (!pGeos.has(k)) pGeos.set(k, new THREE.ExtrudeGeometry(pShape(.5, r), { depth: .4, bevelEnabled: false, curveSegments: 4 })); if (!by.has(k)) by.set(k, []); by.get(k).push(e); });
    for (const [k, l] of by) { const I = new THREE.InstancedMesh(pGeos.get(k), mat, l.length); l.forEach(([x, y, z, ry, w], i) => { _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0, "YXZ")), _s.set(w, w, dz)); I.setMatrixAt(i, _m); }); I.userData.lv = lv; g.add(I); } };
  const VIEWD = { pantheon: 200, pyramide: 110, vosges: 40, carrousel: 70, pompidou: 260, eustache: 210, arc: 190, sacrecoeur: 170, notredame: 190, eiffel: 480, chapelle: 110, conciergerie: 120, chaillot: 260, birhakeim: 200 };
  // ---------- Reliefs aus Höhenbildern (Farbbild mit Schattenfugen + Normalenbild) und Foto-Tiefenreliefs, für alle Bauwerke ----------
  const hTex = (H, w, h, o = {}) => { const c = document.createElement("canvas").getContext("2d");
    const blur = (A, r) => { const B = new Float32Array(w * h), C2 = new Float32Array(w * h);
      for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += A[y * w + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { B[y * w + x] = s / (2 * r + 1); s += A[y * w + Math.min(w - 1, x + r + 1)] - A[y * w + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += B[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { C2[y * w + x] = s / (2 * r + 1); s += B[Math.min(h - 1, y + r + 1) * w + x] - B[Math.max(0, y - r) * w + x]; } } return C2; };
    const NH = o.hp ? (() => { const B = blur(H, o.hp); return H.map((v, i) => v - B[i]); })() : H, S = blur(NH, 1), Bl = blur(H, o.ao || 7), base = o.base || [226, 216, 194], ns = o.ns || 5;
    const col = c.createImageData(w, h), nrm = c.createImageData(w, h), cd = col.data, nd = nrm.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, hx = S[y * w + Math.min(w - 1, x + 1)] - S[y * w + Math.max(0, x - 1)], hy = S[Math.min(h - 1, y + 1) * w + x] - S[Math.max(0, y - 1) * w + x];
      let nx = -hx * ns, ny = hy * ns; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l;
      const sh = Math.max(.5, Math.min(1.1, .9 + .16 * H[i] + (H[i] - Bl[i]) * 1.3 + (hx + hy) * .6));
      const sd = o.detail ? sh * (1 + (Math.max(.12, o.detail[i]) - .5) * o.detK) : sh, bs = o.dark && o.detail && o.detail[i] < .04 ? o.dark : base; cd[i * 4] = bs[0] * sd; cd[i * 4 + 1] = bs[1] * sd; cd[i * 4 + 2] = bs[2] * sd; cd[i * 4 + 3] = o.alpha ? (H[i] > .04 ? 255 : 0) : 255;
      nd[i * 4] = (nx * .5 + .5) * 255; nd[i * 4 + 1] = (ny * .5 + .5) * 255; nd[i * 4 + 2] = (1 / l * .5 + .5) * 255; nd[i * 4 + 3] = 255; }
    if (o.paint) o.paint(cd, w, h);
    const mk = (d, srgb) => { const k = document.createElement("canvas"); k.width = w; k.height = h; k.getContext("2d").putImageData(d, 0, 0); const t = new THREE.CanvasTexture(k); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); } dispose.push(t); return t; };
    const m = new THREE.MeshLambertMaterial({ map: mk(col, true), normalMap: mk(nrm, false) }); if (o.alpha) { m.alphaTest = .5; m.side = THREE.DoubleSide; } return m; };
  // Figurengruppen aus freien Fotos (Wikimedia Commons, Quellen in stadt.json): Tiefe per Depth Anything V2 Small (Apache 2.0),
  // Wand abgezogen → Höhenbild welt/paris/reliefs/*.png (16 bit in Rot/Grün); daraus Netz (grob) + Licht-Feinheiten (Normalenbild)
  const photoRelief = g => (file, wm, hm, dm, place, o = {}) => { const holder = new THREE.Group(); if (o.lv) holder.userData.lv = o.lv; g.add(holder);
    fetch(new URL("reliefs/" + file, cityUrl)).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" })).then(bm => {
      const w = bm.width, h = bm.height, cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(bm, 0, 0); if (bm.close) bm.close();
      const px = c.getImageData(0, 0, w, h).data, H = new Float32Array(w * h), Dt = o.det ? new Float32Array(w * h) : null; for (let i = 0; i < w * h; i++) { H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 65535; if (Dt) Dt[i] = px[i * 4 + 2] / 255; }
      const st = Math.max(o.step || (lite ? 6 : 4), small && !lite ? 7 : 0), gw = Math.floor((w - 1) / st) + 1, gh = Math.floor((h - 1) / st) + 1, pos = new Float32Array(gw * gh * 3), uv = new Float32Array(gw * gh * 2), hv = new Float32Array(gw * gh), idx = [];
      const at = (x, y) => { let sm = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sm += H[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))]; return sm / 9; };
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const k = j * gw + i, x = Math.min(w - 1, i * st), y = Math.min(h - 1, j * st), v = at(x, y); hv[k] = v;
        pos[k * 3] = (x / (w - 1) - .5) * wm * (o.flip ? -1 : 1); pos[k * 3 + 1] = (1 - y / (h - 1)) * hm; pos[k * 3 + 2] = v * dm - (o.sink ?? .08); uv[k * 2] = x / (w - 1); uv[k * 2 + 1] = 1 - y / (h - 1); }
      for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const a = j * gw + i, b = a + 1, cc = a + gw, d = cc + 1; if (!o.full && hv[a] + hv[b] + hv[cc] + hv[d] < .004) continue; if (o.flip) idx.push(a, b, cc, b, d, cc); else idx.push(a, cc, b, b, cc, d); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, hTex(H, w, h, { ns: o.ns || 40, ao: o.ao || 10, base: o.base || [234, 226, 208], hp: o.hp || 8, paint: o.paint, detail: Dt, detK: o.det, dark: o.dark })); mesh.castShadow = mesh.receiveShadow = true; place(mesh); holder.add(mesh);
      let p = holder; while (p && !p.userData.site) p = p.parent; if (p) p.userData.site.adopt(mesh); }).catch(() => {}); };
  // Vollplastik aus einem Foto (tools/foto-statue): Bild doppelt breit, links Vorderseite, rechts Rückseite; R/G = z (16 bit, −1…1 m), B = Abstand zum Umriss
  // (128 = Rand, 40 je Zelle). Beide Seiten treffen sich am Umriss, Randpunkte rücken auf die genaue Kante; Textur = Fotoschattierung, von der Seite projiziert.
  // Frei geformtes Netz (z. B. Arm mit Hand einer Statue, tools/foto-statue/arm.py) als Bytes in einem Grauwert-PNG: Kopf n, m, Indexbreite, Ursprung xyz + Maßstab, dann uint16-Punkte und Dreiecke
  // Mehrere Fassungen einer Figur je Blickrichtung: o.view "vorn" zeigt das Foto auf echten Tiefen, wenn man aus dem Bereich o.von–o.bis (Grad, Blickrichtung um die Figur) schaut, sonst das Seitenmodell (o.view "seite"); harter Wechsel, kein Rauschen
  const viewSwap = [], _vs = new THREE.Vector3(), D2R = Math.PI / 180;
  const stepViewSwap = () => { const act = new Map(); for (const e of viewSwap) { const hd = e[0].parent; if (!hd) continue; if (!act.has(hd.parent)) { _vs.copy(camera.position); hd.worldToLocal(_vs); act.set(hd.parent, { az: Math.atan2(_vs.x, -_vs.z), el: Math.atan2(_vs.y - 2.1, Math.hypot(_vs.x, _vs.z)), e: null }); }
      const b = act.get(hd.parent); if (e[1] && b.az >= e[2] && b.az < e[3] && b.el < .33) b.e = e; }   // Fotos sind von unten aufgenommen: von oben (> 19°) das Seitenmodell
    for (const e of viewSwap) { const hd = e[0].parent; if (!hd) continue; const a = act.get(hd.parent).e, on = e[1] ? e === a : !a || (e[4] !== "alle" && !e[4].includes(a[1])); if (e[0].userData.vsOn !== on) { e[0].userData.vsOn = on; e[0].material.visible = on; } } };
  const vsAdd = (mesh, o) => { if (o.view) viewSwap.push([mesh, o.view === "seite" ? null : o.view, (o.von ?? 0) * D2R, (o.bis ?? 0) * D2R, o.ohne || "alle"]); };
  const shapeMesh = g => (file, place, o = {}) => { const holder = new THREE.Group(); if (o.lv) holder.userData.lv = o.lv; g.add(holder);
    fetch(new URL("reliefs/" + file, cityUrl)).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" })).then(bm => {
      const cv = document.createElement("canvas"); cv.width = bm.width; cv.height = bm.height; const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(bm, 0, 0); if (bm.close) bm.close();
      const px = c.getImageData(0, 0, cv.width, cv.height).data, u8 = new Uint8Array(px.length / 4); for (let i = 0; i < u8.length; i++) u8[i] = px[i * 4]; const buf = u8.buffer;   // Bytes stecken verlustfrei im Grauwert-PNG
      const [n, m, ib] = new Uint32Array(buf, 0, 3), f = new Float32Array(buf, 12, 4), q = new Uint16Array(buf, 28, n * 3), pos = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i++) pos[i] = f[i % 3] + q[i] * f[3];
      const ibb = ib & 15, ie = 28 + n * 6 + m * 3 * ibb, idx = ibb === 4 ? new Uint32Array(buf.slice(28 + n * 6, ie)) : new Uint16Array(buf.slice(28 + n * 6, ie));
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
      if (ib & 32) { const uq = new Uint16Array(buf.slice(ie, ie + n * 4)), uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) uv[i] = uq[i] / 65535; geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }   // Bildkoordinaten (Foto)
      const mat = new THREE.MeshLambertMaterial({ color: o.color || (o.tex ? "#F6F2E8" : "#D3CFC6"), emissive: C(o.selbst ? "#FFFFFF" : "#FFE9C4"), emissiveIntensity: 0 }); if (!o.selbst) glowing.push([mat, .35]);   // selbst: Foto trägt sein Licht schon, leuchtet etwas aus sich
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; place(mesh); holder.add(mesh);
      if (o.tex) new THREE.TextureLoader().load(new URL("reliefs/" + o.tex, cityUrl).href, t => { if ("colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.map = t; if (o.selbst) { mat.emissiveMap = t; mat.emissiveIntensity = o.selbst; } mat.needsUpdate = true; });
      vsAdd(mesh, o);
      let p = holder; while (p && !p.userData.site) p = p.parent; if (p) { const st2 = p.userData.site; if (o.ab != null) { (st2.late ||= []).push([mesh, o.ab]); siteLevel(st2, st2.p); } else st2.adopt(mesh); } }).catch(() => {}); };
  const photoStatue = g => (file, tex, step, place, o = {}) => { const holder = new THREE.Group(); if (o.lv) holder.userData.lv = o.lv; g.add(holder);
    fetch(new URL("reliefs/" + file, cityUrl)).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" })).then(bm => {
      const IW = bm.width, W = IW / 2, H = bm.height, cv = document.createElement("canvas"); cv.width = IW; cv.height = H; const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(bm, 0, 0); if (bm.close) bm.close();
      const px = c.getImageData(0, 0, IW, H).data, st = o.st || 1, at = (i, j, k) => 4 * (j * IW + i + k * W), cl = (v, n) => Math.min(n - 1, Math.max(0, v));
      const z = (i, j, k) => { const q = at(i, j, k); return (px[q] * 256 + px[q + 1]) / 65535 * 2 - 1; }, sd = (i, j) => (px[at(cl(i, W), cl(j, H), 0) + 2] - 128) / 40, ins = (i, j) => i < W && j < H && px[at(i, j, 0) + 2] >= 128;
      const pos = [], uv = [], idx = [], vid = new Map(), vert = (i, j, k) => { const key = (k * H + j) * W + i; let v = vid.get(key); if (v !== undefined) return v;
        let x = i, y = j; const s = sd(i, j); if (s < 0) { const gx = sd(i + 1, j) - sd(i - 1, j), gy = sd(i, j + 1) - sd(i, j - 1), gl = Math.hypot(gx, gy) || 1, mv = Math.min(-s, st); x += gx / gl * mv; y += gy / gl * mv; }
        v = pos.length / 3; vid.set(key, v); pos.push(x * step, (H - 1 - y) * step, z(i, j, k)); uv.push(x / (W - 1), 1 - y / (H - 1)); return v; };
      for (let j = 0; j < H - 1; j += st) for (let i = 0; i < W - 1; i += st) { const i1 = Math.min(i + st, W - 1), j1 = Math.min(j + st, H - 1), q = [[i, j], [i1, j], [i1, j1], [i, j1]], n = q.map(([a, b]) => ins(a, b));
        if (!n.some(Boolean)) continue; const tris = n[0] && n[2] || !(n[1] && n[3]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
        for (const t of tris) { if (!t.some(k => n[k])) continue; for (const k of [0, 1]) { const v = t.map(e => vert(q[e][0], q[e][1], k)); idx.push(...(k ? [v[0], v[2], v[1]] : v)); } } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ color: o.color || "#F6F2E8", emissive: C("#FFE9C4"), emissiveIntensity: 0 }); glowing.push([mat, .35]);
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; place(mesh); holder.add(mesh);
      vsAdd(mesh, o);
      new THREE.TextureLoader().load(new URL("reliefs/" + tex, cityUrl).href, t => { if ("colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; for (const m of new Set([mat, mesh.material])) { m.map = t; m.needsUpdate = true; } });
      // auf einer Baustelle: mitschneiden, oder mit o.ab erst ab diesem Baufortschritt als Ganzes aufsetzen (Standbild kommt zuletzt auf den Sockel)
      let p = holder; while (p && !p.userData.site) p = p.parent; if (p) { const st2 = p.userData.site; if (o.ab != null) { (st2.late ||= []).push([mesh, o.ab]); siteLevel(st2, st2.p); } else st2.adopt(mesh); } }).catch(() => {}); };
  // Statuen als kompaktes Netz (Silhouetten-Hülle aus freien Fotos, tools/statue-huelle.py): "VKM1", Punkte, Indizes, Kasten, Punkte als 16 bit
  const vkmCache = {}, loadVKM = file => vkmCache[file] ||= fetch(new URL("modelle/" + file, cityUrl)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => {
    const dv = new DataView(b), nv = dv.getUint32(4, true), ni = dv.getUint32(8, true), lo = [0, 1, 2].map(i => dv.getFloat32(12 + i * 4, true)), hi = [0, 1, 2].map(i => dv.getFloat32(24 + i * 4, true));
    const q = new Uint16Array(b.slice(36, 36 + nv * 6)), pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) { const a = i % 3; pos[i] = lo[a] + q[i] / 65535 * (hi[a] - lo[a]); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b.slice(36 + nv * 6, 36 + nv * 6 + ni * 4)), 1)); geo.computeVertexNormals(); return geo; });
  const BUILD = {
    label() { const g = new THREE.Group(); g.userData.top = 25; return g; },
    pantheon() {
      // Panthéon nach Fotos (Wikimedia Commons): griechisches Kreuz 112 × 84 m, fensterlose Mauern mit Girlandenfries, Gesims und Balustrade,
      // flache Schieferdächer; Portikus mit korinthischen Säulen, Giebel mit Relief (David d'Angers) und Inschrift „AUX GRANDS HOMMES …“;
      // über der Vierung der Tambour mit 32 Säulen im Kreis, Balustrade, Attika mit Rundbogenfenstern, bleigraue Rippenkuppel, Laterne mit Kreuz (83 m)
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#EADFC6", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), st2 = new THREE.MeshLambertMaterial({ color: "#DDD0B4", emissive: C("#FFE2B0"), emissiveIntensity: 0 }), dk = L("#3A3630");
      const slate = new THREE.MeshLambertMaterial({ color: C("#8A939C").lerp(SNOWC, SNOW * .8), map: scTex().slab }), lead = L("#8E959C"), gold = L("#C9A227"); st.userData.tri = 3.6; slate.userData.tri = 2.4; glowing.push([st, .55], [st2, .45]);
      const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      const BX = [[], [], []], bx = (lv, x, y, z, sx, sy, sz, ry = 0) => BX[lv].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz)));
      const CX = 8, Y0 = 1.2, WH = 26;                                                                // Vierung, Sockeloberkante, Mauerhöhe
      // Sockel und Kreuzarme (Langhaus etwas höher als das Querhaus, damit keine Flächen aufeinanderliegen)
      M(new THREE.BoxGeometry(100, 5.2, 45).translate(CX, Y0 - 2.6, 0), st2); M(new THREE.BoxGeometry(45, 5.1, 88).translate(CX, Y0 - 2.65, 0), st2);
      M(new THREE.BoxGeometry(96, WH, 41).translate(CX, Y0 + WH / 2, 0)); M(new THREE.BoxGeometry(41, WH - .2, 84).translate(CX, Y0 - .1 + (WH - .2) / 2, 0));
      const NX0 = CX - 48, NX1 = CX + 48, TX0 = CX - 20.5, TX1 = CX + 20.5;
      // Gesims (Kranzgesims) und Girlandenfries rundum
      M(new THREE.BoxGeometry(97.6, 1.4, 42.6).translate(CX, Y0 + WH + .2, 0), st2).userData.lv = 1; M(new THREE.BoxGeometry(42.6, 1.3, 85.6).translate(CX, Y0 + WH + .1, 0), st2).userData.lv = 1;
      const walls = [[NX0, -20.5, TX0, -20.5], [TX1, -20.5, NX1, -20.5], [NX1, -20.5, NX1, 20.5], [NX1, 20.5, TX1, 20.5], [TX0, 20.5, NX0, 20.5],
        [TX0, -20.5, TX0, -42], [TX0, -42, TX1, -42], [TX1, -42, TX1, -20.5], [TX1, 20.5, TX1, 42], [TX1, 42, TX0, 42], [TX0, 42, TX0, 20.5]];
      const swag = new THREE.TorusGeometry(1.5, .22, 4, 10, Math.PI).rotateZ(Math.PI), swags = [], posts = [];
      walls.forEach(([x0, z0, x1, z1], wi) => { const L2 = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L2, uz = (z1 - z0) / L2, nx = uz, nz = -ux, ry = Math.atan2(-uz, ux);   // Außennormale (Umlauf im Uhrzeigersinn)
        for (let s = 2.2; s < L2 - 1.5; s += 3.6) swags.push([x0 + ux * s + nx * .12, Y0 + WH - 2.2, z0 + uz * s + nz * .12, ry]);
        for (let s = .4; s < L2 - .35; s += .62) posts.push([x0 + ux * s + nx * -.3, z0 + uz * s + nz * -.3]);
        lvTag(g, 1, () => { const r = M(new THREE.BoxGeometry(L2, .3, .5).translate(L2 / 2, 0, 0), st2); r.geometry.rotateY(ry).translate(x0 + nx * -.3, Y0 + WH + 2.2 + (wi % 2) * .06, z0 + nz * -.3); }); });
      lvTag(g, 1, () => { const I = new THREE.InstancedMesh(swag, st2, swags.length); swags.forEach(([x, y, z, ry], k) => { _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)); I.setMatrixAt(k, _m); }); g.add(I); });
      posts.forEach(([x, z]) => bx(2, x, Y0 + WH + 1.45, z, .26, 1.3, .26));
      // flache Satteldächer der Kreuzarme
      const gable = (hw, h, len) => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-hw, 0), new THREE.Vector2(hw, 0), new THREE.Vector2(0, h)]), { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
      M(gable(19.6, 6.5, 94).rotateY(Math.PI / 2).translate(CX, Y0 + WH + .95, 0), slate); M(gable(19.4, 6.2, 82).translate(CX, Y0 + WH + .85, 0), slate);
      // Tür in der Säulenhalle
      M(new THREE.BoxGeometry(.4, 9, 5).translate(NX0 - .15, Y0 + 4.5, 0), dk); for (const z of [-11, 11]) M(new THREE.BoxGeometry(.4, 6.5, 3.4).translate(NX0 - .15, Y0 + 5, z), dk).userData.lv = 1;
      // Portikus: Stufen, korinthische Säulen (Schaft, Basis, Kapitell, Deckplatte)
      for (let k = 0; k < 4; k++) M(new THREE.BoxGeometry(17 + k * .9, .4, 40 + k * 1.2).translate(NX0 - 8.5 - k * .45, Y0 - .12 - k * .4, 0), st2);
      const PCOL = []; for (const z of [-17, -10.2, -3.4, 3.4, 10.2, 17]) PCOL.push([NX0 - 14.5, z]); for (const z of [-17, -10.2, 10.2, 17]) { PCOL.push([NX0 - 8.5, z]); PCOL.push([NX0 - 3, z]); }
      const colG = new THREE.CylinderGeometry(.82, .95, 17.6, 16).translate(0, 8.8 + .6, 0), capG = new THREE.CylinderGeometry(1.25, .85, 1.9, 12).translate(0, 18.2 + .95, 0), abG = new THREE.BoxGeometry(2.7, .5, 2.7).translate(0, 21.35, 0), baseG = new THREE.CylinderGeometry(1.2, 1.25, .6, 12).translate(0, .3, 0);
      PCOL.forEach(([x, z]) => { M(colG.clone().translate(x, Y0, z)); lvTag(g, 1, () => { M(capG.clone().translate(x, Y0, z), st2); M(abG.clone().translate(x, Y0, z), st2); M(baseG.clone().translate(x, Y0, z), st2); }); });
      lvTag(g, 2, () => PCOL.forEach(([x, z]) => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.BoxGeometry(.5, .7, .14).translate(0, 0, 1.18).rotateY(a).translate(x, Y0 + 19.6, z), st2); } }));
      const PX0 = NX0 - 16.2, EY = Y0 + 21.6;                                                          // Vorderkante Gebälk, Unterkante Gebälk
      M(new THREE.BoxGeometry(16.4, 3.6, 39.2).translate(NX0 - 8.1, EY + 1.8, 0)); M(new THREE.BoxGeometry(17.2, 1.1, 40.4).translate(NX0 - 8.4, EY + 4.15, 0), st2);
      // Inschrift im Fries
      const insc = canvasTex(1024, 64, c => { c.fillStyle = "#E3D7BD"; c.fillRect(0, 0, 1024, 64); c.fillStyle = "#3E3528"; c.font = "bold 34px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("AUX GRANDS HOMMES LA PATRIE RECONNAISSANTE", 512, 34, 960); }); dispose.push(insc);
      lvTag(g, 1, () => { const p = new THREE.Mesh(new THREE.PlaneGeometry(34, 1.8), new THREE.MeshLambertMaterial({ map: insc })); p.rotation.y = -Math.PI / 2; p.position.set(NX0 - 16.36, EY + 2.3, 0); g.add(p); });
      // Giebel: Giebelfeld mit Relief (die Patrie in der Mitte verteilt Kränze, links Gelehrte und Künstler, rechts Soldaten), Schräggesimse, Dach
      const PH = 7.6, PW = 19.4, PY = EY + 4.7;
      M(gable(PW, PH, 15.6).rotateY(Math.PI / 2).translate(NX0 - 8.4 + .4, PY, 0));
      // Giebelfeld als Tiefenrelief aus dem Foto (Fronton Pantheon Paris 2016-12-03, CC BY-SA 4.0): Hochpass der Tiefe, außerhalb des Dreiecks Höhe 0 (dort kein Netz)
      photoRelief(g)("pan-giebel.png", (PW - 1.6) * 2 / .93, 6.4 / .76, .85, m => { m.position.set(NX0 - 15.83, PY - .01, 0); m.rotation.y = -Math.PI / 2; }, { sink: 0, ns: 40, ao: 8, hp: 6, base: [232, 220, 196], step: lite ? 7 : 4, lv: 1 });
      const SL = Math.hypot(PW + 1, PH + .4), SA = Math.atan2(PH + .4, PW + 1);
      for (const s of [-1, 1]) { const r = M(new THREE.BoxGeometry(17, .9, SL).translate(0, .45, -s * SL / 2).rotateX(s * SA).translate(NX0 - 8.4, PY - .3, s * (PW + 1)), st2);
        M(new THREE.BoxGeometry(16.6, .35, SL - .6).translate(0, 1.07, -s * (SL - .6) / 2).rotateX(s * SA).translate(NX0 - 8.4, PY - .3, s * (PW + .7)), slate); }
      M(new THREE.BoxGeometry(16.9, .7, 40.1).translate(NX0 - 8.4, PY + .05, 0), st2).userData.lv = 1;
      // Kuppelbau über der Vierung
      const DY = Y0 + WH + 1;
      M(new THREE.BoxGeometry(36, 5, 36).translate(CX, DY + 2.5, 0)); M(new THREE.CylinderGeometry(17, 17.4, 4, 40).translate(CX, DY + 7.02, 0), st2);
      const D0 = DY + 9, CH = 12.6;                                                                  // Säulenfuß, Säulenhöhe
      M(new THREE.CylinderGeometry(12.6, 12.6, CH + 1.4, 32).translate(CX, D0 + .02 + (CH + 1.4) / 2, 0));
      const dcol = new THREE.CylinderGeometry(.6, .7, CH, 12).translate(0, CH / 2, 0), dcap = new THREE.CylinderGeometry(.92, .62, 1.1, 10).translate(0, CH + .55, 0);
      for (let k = 0; k < 32; k++) { const a = (k + .5) / 32 * Math.PI * 2, x = CX + Math.cos(a) * 15.2, z = Math.sin(a) * 15.2; M(dcol.clone().translate(x, D0, z)); lvTag(g, 1, () => M(dcap.clone().translate(x, D0, z), st2));
        if (k % 2 === 0) bx(0, CX + Math.cos(a + .1) * 12.66, D0 + 6, Math.sin(a + .1) * 12.66, 2.2, 7, .3, -a - .1 + Math.PI / 2); }
      M(new THREE.CylinderGeometry(16.3, 16.3, 2.6, 40).translate(CX, D0 + CH + 1.1 + 1.3, 0)); M(new THREE.CylinderGeometry(16.9, 16.5, .8, 40).translate(CX, D0 + CH + 3.7 + .4, 0), st2);
      const BY = D0 + CH + 4.5;
      lvTag(g, 1, () => M(new THREE.TorusGeometry(16.1, .18, 4, 48).rotateX(Math.PI / 2).translate(CX, BY + 1.3, 0), st2));
      for (let k = 0; k < 110; k++) { const a = k / 110 * Math.PI * 2; bx(2, CX + Math.cos(a) * 16.1, BY + .6, Math.sin(a) * 16.1, .24, 1.2, .24); }
      M(new THREE.CylinderGeometry(13.4, 13.6, 6.6, 36).translate(CX, BY + 3.3, 0)); M(new THREE.CylinderGeometry(14.1, 13.7, .8, 36).translate(CX, BY + 6.9, 0), st2);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, ry = -a + Math.PI / 2; bx(0, CX + Math.cos(a) * 13.52, BY + 3, Math.sin(a) * 13.52, 1.3, 2.4, .3, ry);
        lvTag(g, 2, () => M(new THREE.CylinderGeometry(.65, .65, .3, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(ry + Math.PI / 2).translate(CX + Math.cos(a) * 13.55, BY + 4.2, Math.sin(a) * 13.55), dk)); }
      const KY = BY + 7.3, KR = 13.5;
      M(new THREE.SphereGeometry(KR, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1).translate(CX, KY, 0), lead);
      lvTag(g, 1, () => { for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; M(new THREE.TorusGeometry(KR + .06, .13, 3, 16, Math.PI / 2).scale(1, 1.05, 1).rotateY(-a).translate(CX, KY, 0), L("#7A8188")); } });
      const LY = KY + KR * 1.05 - .8;
      M(new THREE.CylinderGeometry(3.4, 3.6, 1.4, 20).translate(CX, LY + .7, 0), st2); M(new THREE.CylinderGeometry(2.3, 2.3, 4.2, 16).translate(CX, LY + 3.5, 0));
      lvTag(g, 1, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.CylinderGeometry(.22, .25, 3.6, 6).translate(CX + Math.cos(a) * 2.9, LY + 3.2, Math.sin(a) * 2.9)); }
        for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2; bx(0, CX + Math.cos(a) * 2.34, LY + 3.3, Math.sin(a) * 2.34, .8, 1.8, .2, -a + Math.PI / 2); } });
      M(new THREE.CylinderGeometry(3.3, 3.2, .6, 20).translate(CX, LY + 5.9, 0), st2); M(new THREE.SphereGeometry(2.9, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .75, 1).translate(CX, LY + 6.2, 0), lead);
      M(new THREE.CylinderGeometry(.3, .45, 1.2, 8).translate(CX, LY + 8.9, 0), lead); M(new THREE.SphereGeometry(.45, 8, 6).translate(CX, LY + 9.8, 0), gold);
      M(new THREE.BoxGeometry(.25, 2.4, .25).translate(CX, LY + 11.2, 0), dk); M(new THREE.BoxGeometry(.25, .25, 1.4).translate(CX, LY + 11.7, 0), dk);
      for (let lv = 0; lv <= 2; lv++) if (BX[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lv === 0 ? dk : st2, BX[lv].length); BX[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; I.castShadow = lv < 2; g.add(I); }
      g.userData.top = 83; return g;
    },     // nur Name und Ort (das Gebäude kommt aus den Daten)
    pyramide() {
      // Louvre-Pyramide nach Fotos (Wikimedia Commons, Benh LIEU SONG): Glaspyramide 35,4 m breit, 21,6 m hoch, Rautengitter aus Stahl,
      // Eingang auf der Westseite mit flachem Vordach, drei kleine Pyramiden (Norden, Süden, Osten), dreieckige Wasserbecken im Granitpflaster
      const g = new THREE.Group(), B = 17.7, H = 21.6, Y0 = .3;
      const lat = (n, w2) => canvasTex(512, 512, c => { c.clearRect(0, 0, 512, 512); c.fillStyle = "rgba(196,214,226,.5)"; c.beginPath(); c.moveTo(0, 512); c.lineTo(512, 512); c.lineTo(256, 0); c.fill();
        c.strokeStyle = "rgba(62,68,74,1)"; c.lineWidth = w2; const P = (u, v) => [u * 512, (1 - v) * 512];
        for (let k = 0; k <= n; k++) { const t = k / n;   // Linien parallel zur linken Kante (u − v/2 = t) und zur rechten (u + v/2 = 1 − t)
          let [a, b2] = [P(t, 0), P(t + (1 - t) / 2, 1 - t)]; c.beginPath(); c.moveTo(...a); c.lineTo(...b2); c.stroke();
          [a, b2] = [P(1 - t, 0), P((1 - t) / 2, 1 - t)]; c.beginPath(); c.moveTo(...a); c.lineTo(...b2); c.stroke(); }
        c.lineWidth = w2 * 2.2; c.beginPath(); c.moveTo(0, 512); c.lineTo(512, 512); c.lineTo(256, 0); c.closePath(); c.stroke(); });
      const glass = n => { const m = new THREE.MeshLambertMaterial({ map: lat(n, n > 10 ? 2.2 : 4), transparent: true, side: THREE.DoubleSide, depthWrite: false, emissive: C("#FFE2A8"), emissiveIntensity: 0 }); glowing.push([m, .75]); return m; };
      const pyr = (b, h, m, x = 0, z = 0, y = Y0) => { const pos = [], uv = [], cs = [[-b, -b], [b, -b], [b, b], [-b, b]];
        for (let i = 0; i < 4; i++) { const [ax, az] = cs[i], [bx2, bz] = cs[(i + 1) % 4]; pos.push(bx2, 0, bz, ax, 0, az, 0, h, 0); uv.push(0, 0, 1, 0, .5, 1); }
        const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
        const o = new THREE.Mesh(geo.translate(x, y, z), m); g.add(o); return o; };
      const granite = L("#B9B4AA"), steel = L("#5A6168"), water = new THREE.MeshLambertMaterial({ color: "#3F7FB8", emissive: C("#9CC6E8"), emissiveIntensity: 0 });
      glowing.push([water, .25]);
      const M = (geo, m = granite) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      // Granitrand um die Pyramide; innen der Blick hinunter in die Halle (dunkel)
      for (const [w, d, x, z, h] of [[2 * B + 1.7, 1.05, 0, -B - .275, .62], [2 * B + 1.7, 1.05, 0, B + .275, .62], [1.05, 2 * B, -B - .275, 0, .6], [1.05, 2 * B, B + .275, 0, .6]]) M(new THREE.BoxGeometry(w, h, d).translate(x, Y0 + .02 - h / 2 - (h < .61 ? .07 : 0), z));
      M(new THREE.BoxGeometry(2 * B - .2, .5, 2 * B - .2).translate(0, Y0 - .4, 0), L("#A39C90"));   // Blick hinunter in die helle Halle
      pyr(B, H, glass(18));
      // Kanten (Stahlprofile) und Spitze
      lvTag(g, 1, () => { for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = new THREE.Vector3(sx * B, Y0, sz * B), b2 = new THREE.Vector3(0, Y0 + H, 0), d = b2.clone().sub(a), l = d.length();
        const e = M(new THREE.BoxGeometry(.28, l, .28), steel); e.position.copy(a.clone().add(b2).multiplyScalar(.5)); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); } });
      // Eingang im Westen: Glastür-Kasten mit flachem Vordach vor der Glasfläche
      const door = new THREE.MeshLambertMaterial({ color: "#2F3A44", emissive: C("#FFD89A"), emissiveIntensity: 0 }); glowing.push([door, .8]);
      M(new THREE.BoxGeometry(2.2, 3, 7.4).translate(-B - 1.6, Y0 + 1.5, 0), door);
      M(new THREE.BoxGeometry(3.4, .3, 8.6).translate(-B - 1.9, Y0 + 3.2, 0), steel);
      // kleine Pyramiden (Lichtschächte)
      const small = glass(5);
      for (const [x, z] of [[0, 45], [46, 0], [0, -45]]) { pyr(3.9, 4.76, small, x, z); M(new THREE.BoxGeometry(8.8, .5, 8.8).translate(x, Y0 - .26, z)); }
      // dreieckige Wasserbecken: je zwei neben jeder kleinen Pyramide (Steinrand, Wasser etwas tiefer)
      const tri = (pts, y, h, m) => { const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return M(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), m); };
      for (const [ux, uz] of [[0, 1], [1, 0], [0, -1]]) for (const sd of [-1, 1]) {
        const vx = -uz * sd, vz = ux * sd, P = (u, v) => [ux * u + vx * v, uz * u + vz * v], inset = (pt, c2, f) => [c2[0] + (pt[0] - c2[0]) * f, c2[1] + (pt[1] - c2[1]) * f];
        const tp = [P(B + 4, 7), P(B + 4, B + 3), P(B + 23, 7)], cen = [(tp[0][0] + tp[1][0] + tp[2][0]) / 3, (tp[0][1] + tp[1][1] + tp[2][1]) / 3];
        tri(tp, Y0 - .55, .95, granite); tri(tp.map(q => inset(q, cen, .9)), Y0 - .5, .75, water);
      }
      g.userData.top = H + 2; return g;
    },
    vosges() {
      // Reiterstandbild Ludwig XIII. im Square Louis XIII (Dupaty und Cortot, weißer Marmor, 1829), nach Fotos (Wikimedia Commons):
      // hoher Sockel mit Inschrift auf zwei Stufen, Pferd im Schritt mit erhobenem linkem Vorderbein auf einem Baumstumpf, Reiter mit Mantel und ausgestrecktem rechtem Arm.
      // Die 36 Ziegelhäuser ringsum kommen aus den Daten ("ziegel"), Gitter, Brunnen und Linden aus OSM.
      const g = new THREE.Group(), mar = new THREE.MeshLambertMaterial({ color: "#E7E3DA", emissive: C("#FFE9C4"), emissiveIntensity: 0 }), st = new THREE.MeshLambertMaterial({ color: "#D8D1C3", emissive: C("#FFE9C4"), emissiveIntensity: 0 });
      glowing.push([mar, .35], [st, .3]);
      const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      M(new THREE.BoxGeometry(6.4, .4, 5).translate(0, .15, 0)); M(new THREE.BoxGeometry(5.6, .4, 4.2).translate(0, .5, 0));
      M(new THREE.BoxGeometry(4.6, .4, 3.2).translate(0, .88, 0)); M(new THREE.BoxGeometry(4.1, 3.4, 2.7).translate(0, 2.75, 0)); M(new THREE.BoxGeometry(4.7, .45, 3.3).translate(0, 4.62, 0));
      const insc = canvasTex(512, 256, c => { c.fillStyle = "#D8D1C3"; c.fillRect(0, 0, 512, 256); c.fillStyle = "#6E675C"; c.textAlign = "center"; c.font = "bold 54px serif"; c.fillText("LOUIS XIII", 256, 80);
        c.font = "30px serif"; c.fillText("1610 – 1643", 256, 128); c.font = "20px serif"; ["CETTE STATUE", "ŒUVRE DE DUPATY ET CORTOT", "ÉLEVÉE LE 4 NOVEMBRE 1829"].forEach((t, k) => c.fillText(t, 256, 170 + k * 26)); });
      lvTag(g, 1, () => { for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshLambertMaterial({ map: insc })); p.position.set(0, 2.9, sd * 1.4); if (sd < 0) p.rotation.y = Math.PI; g.add(p); } });
      // Ross und Reiter als echtes 3D-Netz (tools/ludwig13/LIESMICH.md): Grundform Scan „Equestrian statue of Marcus Aurelius“ (alessio.langella), nach den Fotos umgeformt;
      // Gesicht nach der Büste „Gustav II Adolf“ (blenderizm), linke Hand „Hand Gesture1“ (Nol22), Stiefel „Renaissance Boots“ (RomarovArt), Schweif aus „Louis XIV à Versailles“ (pattarrian),
      // alle Sketchfab, CC BY 4.0; Mäntel mit Blender-Stoffsimulation, Locken, Mähne, Lederschurz und Zügel gerechnet
      const h = new THREE.Group(); h.position.y = 4.85; g.add(h); h.userData.lv = 1;
      const pl = new THREE.Mesh(new THREE.BoxGeometry(4.3, .3, 1.6).translate(0, .1, 0), mar); pl.castShadow = pl.receiveShadow = true; pl.userData.lv = 1; h.add(pl);
      shapeMesh(h)(lite ? "louis13-3d-lite.png" : "louis13-3d.png", m => { m.position.set(0, .25, 0); }, { color: "#E2DDD2", lv: 1, ab: .85 });
      g.userData.top = 9; return g;
    },
    carrousel() {
      // Arc de Triomphe du Carrousel (Percier und Fontaine, 1806–1808) nach Fotos (Wikimedia Commons, u. a. Danyel SALVADOR CC BY-SA 4.0, PA00085992):
      // 23 m breit, 7,3 m tief, Attika 18,4 m; Mittelbogen und zwei Seitenbögen, quer dazu je ein Bogen in den Schmalseiten; acht freistehende Säulen
      // aus rosa Marmor mit Bronze-Kapitellen auf hohen Sockeln, darüber Soldatenfiguren; Reliefs über den Seitenbögen und an der Attika (Höhenbilder aus Fotos),
      // Gebälk mit rotem Marmorband, Inschrift in der Mitte, oben die Quadriga (grüne Bronze) mit Wagenlenkerin und zwei vergoldeten Siegesgöttinnen
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#EADFCB", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), st2 = new THREE.MeshLambertMaterial({ color: "#F1E9DA", emissive: C("#FFE2B0"), emissiveIntensity: 0 });
      const vein = canvasTex(64, 256, c => { c.fillStyle = "#C98E86"; c.fillRect(0, 0, 64, 256); for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(${240 - k * 5},${222 - k * 4},${214 - k * 4},.55)`; c.lineWidth = 1 + (k % 3); c.beginPath(); let x = (k * 23) % 64; c.moveTo(x, 0); for (let y = 0; y <= 256; y += 16) { x += Math.sin(k * 7 + y * .05) * 5; c.lineTo(x, y); } c.stroke(); } });
      const pink = new THREE.MeshLambertMaterial({ map: vein, emissive: C("#FFD8C0"), emissiveIntensity: 0 }), red = L("#9C4C40"), bronze = L("#3F4A42"), patina = L("#4F8A78"), gold = L("#D2A92E");
      st.userData.tri = 3.2; glowing.push([st, .55], [st2, .5], [pink, .35]);
      const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const HW = 11.5, HD = 3.65, TOP = 12.5, EN = 14.9, AT = 18.4, ext = (pts, depth, along) => { const s = new THREE.Shape(); pts.forEach(([a, b], k) => k ? s.lineTo(a, b) : s.moveTo(a, b)); 
        const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 18 }); return along === "x" ? geo.translate(0, 0, -depth / 2).rotateY(Math.PI / 2) : geo.translate(0, 0, -depth / 2); };
      const arc = (cx, w, sp, n = 18) => { const r = w / 2, p = []; for (let k = 0; k <= n; k++) { const a = Math.PI - k / n * Math.PI; p.push([cx + Math.cos(a) * r, sp + Math.sin(a) * r]); } return p; };
      // Mittelteil mit großem Bogen, Bogenzwickel über den Seitenbögen, Außenpfeiler mit dem Querbogen
      M(ext([[-5.1, -.5], [-2.3, -.5], ...arc(0, 4.6, 7.55), [2.3, -.5], [5.1, -.5], [5.1, TOP], [-5.1, TOP]], 2 * HD));
      for (const sd of [-1, 1]) { const a0 = sd * 5.1, a1 = sd * 7.9, lo = Math.min(a0, a1), hi = Math.max(a0, a1);
        M(ext([...arc((lo + hi) / 2, 2.8, 4.45), [hi, TOP], [lo, TOP]], 2 * HD));
        const o = M(ext([[-HD, -.5], [-1.4, -.5], ...arc(0, 2.8, 4.45).map(([z, y]) => [z, y]), [1.4, -.5], [HD, -.5], [HD, TOP], [-HD, TOP]], 3.6, "x")); o.position.x = sd * 9.7; }
      // Kämpfergesims, Fries mit Rundscheiben auf Kapitellhöhe, Gebälk mit rotem Marmorband, Kranzgesims, Attika
      for (const sd of [-1, 1]) M(new THREE.BoxGeometry(HW - 2.2, .35, 2 * HD + .3).translate(sd * (HW + 2.5) / 2, 7.7, 0), st2);
      M(new THREE.BoxGeometry(2 * HW + .16, 1.15, 2 * HD + .16).translate(0, 11.45, 0), st2);
      M(new THREE.BoxGeometry(2 * HW + .3, .6, 2 * HD + .3).translate(0, TOP + .3, 0), st2); M(new THREE.BoxGeometry(2 * HW + .2, .8, 2 * HD + .2).translate(0, TOP + 1, 0), red);
      M(new THREE.BoxGeometry(2 * HW + .9, .95, 2 * HD + .9).translate(0, TOP + 1.88, 0), st2);
      M(new THREE.BoxGeometry(2 * HW - .6, AT - EN - .2, 2 * HD - .6).translate(0, EN - .1 + (AT - EN - .2) / 2, 0)); M(new THREE.BoxGeometry(2 * HW - .3, .45, 2 * HD - .3).translate(0, AT - .1, 0), st2);
      lvTag(g, 2, () => { for (const sd of [-1, 1]) for (let x = -10.5; x <= 10.6; x += 1.5) M(new THREE.TorusGeometry(.32, .07, 4, 12).translate(x, 11.45, sd * (HD + .1)), st2); });
      const insc = canvasTex(1024, 320, c => { c.fillStyle = "#EEE6D6"; c.fillRect(0, 0, 1024, 320); c.fillStyle = "#6B6255"; c.textAlign = "center"; c.font = "bold 30px serif";
        ["L'ARMÉE FRANÇAISE EMBARQUÉE À BOULOGNE MENAÇAIT L'ANGLETERRE.", "UNE TROISIÈME COALITION ÉCLATE SUR LE CONTINENT.", "LES FRANÇAIS VOLENT DE L'OCÉAN AU DANUBE.", "VIENNE EST PRISE. LA CAMPAGNE EST TERMINÉE EN TROIS MOIS."].forEach((t, k) => c.fillText(t, 512, 70 + k * 64, 980)); });
      lvTag(g, 1, () => { for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), new THREE.MeshLambertMaterial({ map: insc })); p.position.set(0, 16.5, sd * (HD - .24)); if (sd < 0) p.rotation.y = Math.PI; g.add(p); } });
      // Reliefs (Höhenbilder aus dem Foto): über den Seitenbögen und an der Attika, mit Rahmen
      const rel = photoRelief(g), relief = (file, w, h, x, y, sd, flip, zf = HD + .02) => { rel(file, w, h, .35, m => { m.position.set(x, y - h / 2, sd * zf); if (sd < 0) m.rotation.y = Math.PI; }, { flip, full: 1, sink: -.03, ns: 45, hp: 6, ao: 6, step: lite ? 8 : 4, lv: 1 });
        for (const [dy, hh] of [[h / 2 + .1, .2], [-h / 2 - .1, .2]]) M(new THREE.BoxGeometry(w + .4, hh, .3).translate(x, y + dy, sd * (zf + .13)), st2); };
      for (const sd of [-1, 1]) { relief("car-relief1.png", 4.2, 2.2, -sd * 7.0, 9.3, sd); relief("car-relief2.png", 4.2, 2.2, sd * 7.0, 9.3, sd); relief("car-attika.png", 5.2, 2.6, -sd * 7.2, 16.65, sd, 0, HD - .28); relief("car-attika.png", 5.2, 2.6, sd * 7.2, 16.65, sd, 1, HD - .28); }
      // Säulen: hoher Sockel, Bronzebasis, Schaft aus rosa Marmor, korinthisches Bronzekapitell; Gebälk verkröpft, darauf je ein Soldat
      for (const sd of [-1, 1]) for (const x of [-10.3, -4.3, 4.3, 10.3]) { const z = sd * (HD + 1.05);
        M(new THREE.BoxGeometry(2.3, 3.3, 2.3).translate(x, 1.65, sd * (HD + .9)), st2); M(new THREE.BoxGeometry(2.5, .25, 2.5).translate(x, 3.42, sd * (HD + .9)), st2);
        M(new THREE.CylinderGeometry(.75, .8, .45, 16).translate(x, 3.77, z), bronze); M(new THREE.CylinderGeometry(.54, .6, 7.45, 18).translate(x, 7.72, z), pink);
        M(new THREE.CylinderGeometry(.85, .56, 1.1, 16).translate(x, 12.0, z), bronze);
        lvTag(g, 2, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.BoxGeometry(.32, .5, .14).rotateX(-.35).translate(0, 0, .72).rotateY(a).translate(x, 11.75, z), bronze); } });
        M(new THREE.BoxGeometry(2.1, EN - TOP + .4, 2.2).translate(x, (TOP + EN) / 2 - .1, sd * (HD + .95)), st2);
        M(new THREE.BoxGeometry(1.4, .7, 1.4).translate(x, EN + .4, z), st2);
        lvTag(g, 1, () => { const fy = EN + .75; M(new THREE.CapsuleGeometry(.34, 1.1, 3, 8).translate(x, fy + .9, z), st2); M(new THREE.SphereGeometry(.22, 10, 8).translate(x, fy + 1.95, z), st2);
          M(new THREE.CylinderGeometry(.2, .2, .42, 10).translate(x, fy + 2.3, z), st2); M(new THREE.CylinderGeometry(.04, .04, 1.9, 5).translate(x + .42, fy + 1.1, z), st2); M(new THREE.ConeGeometry(.55, 1.2, 10).translate(x, fy + .35, z), st2); }); }
      // Quadriga: Sockel, vier Pferde nebeneinander (Blick zum Louvre, lokal −z), Wagen mit Lenkerin, zwei vergoldete Siegesgöttinnen
      M(new THREE.BoxGeometry(8.3, .6, 3.8).translate(0, AT + .4, 0), st2);
      const q = new THREE.Group(); q.position.y = AT + .7; q.userData.lv = 1; g.add(q);
      const Q = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.userData.lv = 1; q.add(o); return o; };
      const cap = (r, l, s = 8) => new THREE.CapsuleGeometry(r, l, 3, s);
      // Pferd (Blick −z): Rumpf mit Brust und Kruppe, gebogener Hals mit Mähne, schmaler Kopf mit Maul und Ohren, Beine aus Ober-/Unterschenkel und Huf; ein Vorderbein erhoben
      const cyl = (r0, r1, l, s = 7) => new THREE.CylinderGeometry(r0, r1, l, s), leg = (x, z, up, lx = 0) => { if (up) { Q(cyl(.13, .1, .5), patina, x, 1.12, z - .18, -1.25); Q(cyl(.08, .065, .48), patina, x, .9, z - .3, .45); Q(cyl(.075, .09, .12), patina, x, .68, z - .2, .45); return; }
        Q(cyl(.14, .1, .55), patina, x, 1.05, z, lx); Q(cyl(.075, .065, .62), patina, x, .5, z + lx * .4); Q(cyl(.075, .1, .12, 7), patina, x, .2, z + lx * .4); };
      [-2.4, -.8, .8, 2.4].forEach((x, i) => { const z = -.3;
        Q(cap(.4, 1.15, 10), patina, x, 1.55, z, Math.PI / 2); Q(new THREE.SphereGeometry(.44, 10, 8).scale(.95, 1.05, 1), patina, x, 1.62, z - .75); Q(new THREE.SphereGeometry(.45, 10, 8).scale(1, 1, 1.1), patina, x, 1.62, z + .78);
        Q(cyl(.2, .34, .95, 9), patina, x, 2.2, z - 1.05, -.62); Q(new THREE.BoxGeometry(.07, .22, .95), patina, x, 2.38, z - .98, -.62 + Math.PI / 2 - .05);
        Q(cyl(.17, .1, .7, 8).scale(.8, 1, 1), patina, x, 2.5, z - 1.62, .85); Q(new THREE.SphereGeometry(.16, 8, 6).scale(.85, 1, 1), patina, x, 2.72, z - 1.45);
        for (const dx of [-.07, .07]) Q(new THREE.ConeGeometry(.05, .2, 4), patina, x + dx, 2.92, z - 1.4, -.2);
        Q(cap(.09, .55, 6), patina, x, 1.45, z + 1.35, .55);
        const r = i % 2 ? 1 : -1; leg(x - .2 * r, z - .7, 0, 0); leg(x + .2 * r, z - .7, 1); leg(x - .2, z + .75, 0, .12); leg(x + .2, z + .75, 0, -.1);
        Q(new THREE.BoxGeometry(.7, .12, 1.9), patina, x, .06, z); });
      Q(new THREE.BoxGeometry(2, 1, 1.4), patina, 0, 1.1, 1.3); Q(new THREE.CylinderGeometry(.75, .75, .14, 16), patina, -1.05, .8, 1.3, 0, 0, Math.PI / 2); Q(new THREE.CylinderGeometry(.75, .75, .14, 16), patina, 1.05, .8, 1.3, 0, 0, Math.PI / 2);
      Q(cap(.3, 1.1), patina, 0, 2.5, 1.35); Q(new THREE.SphereGeometry(.22, 10, 8), patina, 0, 3.45, 1.35); Q(new THREE.ConeGeometry(.6, 1.6, 10), patina, 0, 1.95, 1.4);
      for (const sx of [-1, 1]) { const x = sx * 3.75; Q(cap(.3, 1.2), gold, x, 1.25, .3); Q(new THREE.SphereGeometry(.22, 10, 8), gold, x, 2.25, .3); Q(new THREE.ConeGeometry(.62, 1.5, 10), gold, x, .75, .3);
        Q(new THREE.BoxGeometry(.1, 1.4, .7), gold, x - sx * .35, 1.6, .55, 0, 0, sx * .35); Q(cap(.06, .6, 5), gold, x + sx * .32, 2.15, .1, 0, 0, -sx * .8); }
      g.userData.top = 23; return g;
    },
    pompidou() {
      // Centre Pompidou (Piano und Rogers, 1977) nach Fotos (Wikimedia Commons): 166 × 60 m, 42 m hoch, sechs Ebenen; vor der Glashaut die weißen Stahlstützen
      // mit den gegossenen Gerberetten (Kragarme je Geschoss), außen Zugstangen und Kreuzverbände; auf der Westseite (Piazza) Laubengänge und die Rolltreppe im Glasrohr
      // im Zickzack bis oben, auf der Ostseite bunte Rohre (Luft blau, Wasser grün, Strom gelb, Wege rot), auf Dach und Piazza weiße Lüftungstrompeten
      const g = new THREE.Group(), gt = canvasTex(128, 128, c => { c.fillStyle = "#7D93A0"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#93A9B5"; c.fillRect(0, 0, 128, 60); c.fillStyle = "#E4E8E8";
        for (let x = 0; x < 128; x += 32) c.fillRect(x, 0, 4, 128); c.fillRect(0, 0, 128, 5); c.fillRect(0, 62, 128, 3); });
      gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(40, 6);
      const glass = new THREE.MeshLambertMaterial({ map: gt, emissive: C("#FFE3B0"), emissiveIntensity: 0 }), white = L("#ECEDEA"), steel = L("#DADDDD"), red = L("#C8372D");
      const tube = new THREE.MeshLambertMaterial({ color: "#C9DCE4", transparent: true, opacity: .5, emissive: C("#FFD9A0"), emissiveIntensity: 0, depthWrite: false }); glowing.push([glass, .55], [tube, .7]);
      const M = (geo, m = white) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const LX = 82, CZ = 23, FZ = 29.5, LV = 7, NL = 6, H = NL * LV;
      M(new THREE.BoxGeometry(2 * LX - 2, H, 2 * CZ).translate(0, H / 2, 0), glass);
      for (let k = 1; k <= NL; k++) M(new THREE.BoxGeometry(2 * LX - 1.2, .55, 2 * CZ + .8).translate(0, k * LV - .2, 0));          // Geschossdecken
      const bars = [[], [], []], up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
      const bar = (a, b2, t, lv) => { A.set(...a); B.set(...b2); const d = B.clone().sub(A), l = d.length(); bars[lv].push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(t, l, t))); };
      const NB = 13, BW = 2 * LX / NB, CZ2 = CZ + 1.6;
      for (const sd of [-1, 1]) { const z = sd * FZ;
        for (let i = 0; i <= NB; i++) { const x = -LX + i * BW;
          M(new THREE.CylinderGeometry(.5, .5, H + 1, 12).translate(x, (H + 1) / 2, sd * CZ2), steel);                                  // Stütze
          M(new THREE.CylinderGeometry(.2, .2, H + .6, 6).translate(x, (H + .6) / 2, z), steel);                                          // Zugstange außen
          for (let k = 1; k <= NL; k++) { const gl = FZ + .35 - CZ2;                                                                    // Gerberette: Kragarm, innen hoch, außen schlank
            M(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(gl, .2), new THREE.Vector2(gl, .65), new THREE.Vector2(0, 1.25)]), { depth: .45, bevelEnabled: false })
              .translate(0, 0, -.225).rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2).translate(x, k * LV - .1, sd * CZ2), steel);
            lvTag(g, 2, () => M(new THREE.SphereGeometry(.42, 8, 6).translate(x, k * LV + .5, sd * CZ2), steel)); } }
        for (let k = 1; k <= NL; k++) M(new THREE.BoxGeometry(2 * LX, .4, .4).translate(0, k * LV + .4, z + sd * .05), steel);
        for (let i = 0; i < NB; i++) for (let k = 0; k < NL; k++) { const x0 = -LX + i * BW + .5, x1 = x0 + BW - 1, y0 = k * LV + .9, y1 = (k + 1) * LV + .1, zz = z + sd * .35;
          bar([x0, y0, zz], [x1, y1, zz], .12, 2); bar([x1, y0, zz], [x0, y1, zz], .12, 2); } }
      // Laubengänge auf der Westseite mit Geländer
      for (let k = 1; k < NL; k++) { const y = k * LV - .1; M(new THREE.BoxGeometry(2 * LX - 1, .25, FZ - CZ - .7).translate(0, y, -(CZ + .3 + (FZ - CZ - .7) / 2)), steel);
        lvTag(g, 1, () => M(new THREE.BoxGeometry(2 * LX - 1, .12, .12).translate(0, y + 1.15, -(FZ - .55)), white));
        for (let x = -LX + 1; x < LX - .5; x += 2) bar([x, y + .1, -(FZ - .55)], [x, y + 1.15, -(FZ - .55)], .07, 2); }
      // Rolltreppe im Glasrohr: schräg von links unten nach rechts oben, mit waagerechten Absätzen, oben die Galerie über die ganze Länge; rote Unterseite, weiße Ringe
      const EZ = -FZ - 2.2, run = (x0, y0, x1, y1) => { const a = new THREE.Vector3(x0, y0, EZ), b2 = new THREE.Vector3(x1, y1, EZ), d = b2.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
        const o = M(new THREE.CylinderGeometry(1.5, 1.5, l, 14, 1, true), tube); o.position.copy(a.clone().add(b2).multiplyScalar(.5)); o.quaternion.copy(q); o.castShadow = false;
        const tw = y0 === y1 ? .8 : .9, tr = M(new THREE.BoxGeometry(tw, l, tw), red); tr.position.copy(a.clone().add(b2).multiplyScalar(.5)).y -= 1.55; tr.quaternion.copy(q);
        lvTag(g, 2, () => { for (let t = 1; t < l; t += 2.2) { const r = M(new THREE.TorusGeometry(1.52, .07, 4, 14).rotateX(Math.PI / 2), white); r.position.copy(a.clone().lerp(b2, t / l)); r.quaternion.copy(q); } });
        bar([x0, y0 - 1.5, EZ], [x0, Math.floor((y0 - 1) / LV) * LV + .4, -FZ], .2, 1); };
      for (let k = 0; k < 5; k++) { const x0 = -60 + k * 26, y0 = LV + k * LV + 1.6; run(x0, y0, x0 + 20, y0 + LV); if (k < 4) run(x0 + 20.5, y0 + LV, x0 + 25.5, y0 + LV); }
      run(-LX + 2, H - 4.4, 70, H - 4.4);
      // bunte Versorgungsrohre an der Ostseite: dicke blaue Luftschächte mit Bögen oben, grüne Wasser-, gelbe Strom-, rote Aufzugsrohre; dazu waagerechte Sammelrohre
      const PC = ["#2B6CB0", "#3C9A4B", "#E8C531", "#C8372D", "#2B6CB0", "#ECEDEA", "#3C9A4B", "#2B6CB0"].map(L);
      for (let i = 0; i < 26; i++) { const x = -LX + 4 + i * 6.1, r = [1.1, .55, .4, .7][i % 4], h = H + 3 + (i % 3) * 2, z = FZ + 2.2 + (i % 2) * 1.8, m = PC[i % PC.length];
        M(new THREE.CylinderGeometry(r, r, h, 12).translate(x, h / 2, z), m);
        if (r > 1) lvTag(g, 1, () => { M(new THREE.TorusGeometry(2 * r, r, 8, 10, Math.PI / 2).rotateY(Math.PI / 2).translate(x, h, z + 2 * r), m); M(new THREE.CylinderGeometry(r * 1.05, r * 1.05, .4, 12).rotateX(Math.PI / 2).translate(x, h + 2 * r, z + 2 * r + .1), white); }); }
      for (const [y, r, m, dz] of [[H - 3, .6, PC[1], 1.6], [H - 6.5, .45, PC[2], 2.6], [LV * 2 + 2, .7, PC[0], 1.4]]) M(new THREE.CylinderGeometry(r, r, 2 * LX - 2, 10).rotateZ(Math.PI / 2).translate(0, y, FZ + dz), m);
      // Dach: Lüftungstürme; Piazza: weiße Lüftungstrompeten
      lvTag(g, 1, () => { for (let i = 0; i < 6; i++) M(new THREE.CylinderGeometry(1.6, 1.6, 4, 14).translate(-60 + i * 24, H + 2.2, 8 - (i % 2) * 14));
        for (let x = -LX + 1; x < LX; x += 2) bar([x, H + .1, CZ + .2], [x, H + 1.2, CZ + .2], .07, 2), bar([x, H + .1, -CZ - .2], [x, H + 1.2, -CZ - .2], .07, 2); });
      const trumpet = (x, z, h, r, ry) => { M(new THREE.CylinderGeometry(r, r * 1.1, h, 16).translate(x, h / 2, z));
        const b = M(new THREE.TorusGeometry(r * 1.5, r, 10, 10, Math.PI / 2).rotateY(-Math.PI / 2).translate(0, h, -r * 1.5)); b.rotation.y = ry; b.position.set(x, 0, z);
        const o = M(new THREE.CylinderGeometry(r * 1.3, r * 1.12, .9, 16, 1, true).rotateX(Math.PI / 2).translate(0, h + r * 1.5, -r * 1.5 - .4)); o.rotation.y = ry; o.position.set(x, 0, z);
        const d = M(new THREE.CircleGeometry(r * 1.12, 16).rotateY(Math.PI).translate(0, h + r * 1.5, -r * 1.5 - .3), L("#2A2E33")); d.rotation.y = ry; d.position.set(x, 0, z); };
      trumpet(-30, -44, 6, 1.1, 0); trumpet(-24, -45, 5, .9, .6); trumpet(48, -43, 6.5, 1.2, -.4);
      for (const [x, z, ry] of [[-50, 12, 2], [30, -10, -1], [64, 14, 3]]) { const o = new THREE.Group(); g.add(o); o.position.set(x, H, z); o.rotation.y = ry; o.userData.lv = 1;
        const m1 = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3, 14).translate(0, 1.5, 0), white), m2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 1, 10, 10, Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 3, -1.5), white);
        const m3 = new THREE.Mesh(new THREE.CircleGeometry(.98, 14).rotateY(Math.PI).translate(0, 4.5, -1.52), L("#2A2E33")); [m1, m2, m3].forEach(m => { m.castShadow = true; m.userData.lv = 1; o.add(m); }); }
      for (let lv = 0; lv <= 2; lv++) if (bars[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, bars[lv].length); bars[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; I.castShadow = lv < 2; g.add(I); }
      g.userData.top = 46; return g;
    },
    eustache() {
      // Saint-Eustache (1532–1632) nach Fotos (Wikimedia Commons, u. a. Wilfredor CC0, Szilas CC BY-SA 4.0): gotisches Gerüst mit Renaissance-Schmuck, 105 m lang, Gewölbe 33 m;
      // hohes Schieferdach mit Balustraden, Rundbogenfenster mit Maßwerk in drei Reihen (Kapellen, Seitenschiffe, Obergaden), doppelte Strebebögen mit Fialen,
      // Querhausfassaden mit Portal, Galerie, großer Rose und Giebel mit Okulus zwischen zwei achteckigen Treppentürmen mit Laternen, Chorumgang mit Kapellen,
      // offene Laterne über der Vierung, klassische Westfassade (1754) mit dorischer und ionischer Säulenordnung und nur einem fertigen Turm
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#E6DBC4", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), st2 = L("#D9CDB3");
      const slate = new THREE.MeshLambertMaterial({ color: C("#6E7884").lerp(SNOWC, SNOW * .8), map: scTex().slab }), glass = new THREE.MeshLambertMaterial({ color: "#2E3550", emissive: C("#FFC870"), emissiveIntensity: 0 }), lead = L("#5E6670"), dk = L("#2A2724");
      st.userData.tri = 4; slate.userData.tri = 2.4; glowing.push([st, .5], [glass, .45]);
      const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const bars = [[], [], []], up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
      const bar = (a, b2, t, lv = 2) => { A.set(...a); B.set(...b2); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); bars[lv].push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      const gable = (len, w, h, x, y, z, rotY, m = slate) => { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return M(new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(rotY).translate(x, y, z), m); };
      const pinnacle = (x, y, z, h, r = .6, lv = 1) => lvTag(g, lv, () => { M(new THREE.BoxGeometry(r * 1.6, h * .45, r * 1.6).translate(x, y + h * .22, z)); M(new THREE.ConeGeometry(r, h * .6, 4).rotateY(Math.PI / 4).translate(x, y + h * .75, z), st2); });
      // Rundbogen (Breite 2hw, Höhe h bis zum Scheitel) als Punktliste; Fenster mit Glas, vorstehendem Rahmen, Pfosten und Okulus im Bogenfeld
      const archPts = (hw, h, n = 12) => { const p = [[-hw, 0], [hw, 0]], sp = h - hw; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI; p.push([Math.cos(a) * hw, sp + Math.sin(a) * hw]); } return p; };
      const shp = pts => new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
      const W = (x, y, z, ry, w, h, lv = 1, m = glass, go = .06) => { const hw = w / 2, nx = Math.sin(ry), nz = Math.cos(ry), at = (geo, d) => geo.rotateY(ry).translate(x + nx * d, y, z + nz * d);
        lvTag(g, lv, () => { M(at(new THREE.ShapeGeometry(shp(archPts(hw, h))), go), m);
          const fr = shp(archPts(hw + .32, h + .32).map(([a, b]) => [a, b - .3])); fr.holes.push(new THREE.Path(archPts(hw, h).map(([a, b]) => new THREE.Vector2(a, b)).reverse()));
          M(at(new THREE.ExtrudeGeometry(fr, { depth: .34, bevelEnabled: false, curveSegments: 12 }), -.06), st2); });
        if (w > 1.6) lvTag(g, 2, () => { M(at(new THREE.BoxGeometry(.16, h - hw, .16).translate(0, (h - hw) / 2, 0), .14), st2);
          M(at(new THREE.TorusGeometry(hw * .42, .07, 4, 12).translate(0, h - hw * .62, 0), .14), st2);
          for (const s of [-1, 1]) M(at(new THREE.TorusGeometry(hw * .5, .06, 4, 8, Math.PI).translate(s * hw * .5, h - hw - .1, 0), .14), st2); }); };
      const NH = 33, X0 = -40, X1 = 47, TX = 4, QH = 17.9;
      // Baukörper: Kapellen und Seitenschiffe, Mittelschiff, Querhaus, Chorhaupt, Chorumgang, Dächer
      for (const [a, b] of [[X0, TX - 7.5], [TX + 7.5, X1 - .3]]) M(new THREE.BoxGeometry(b - a, 18, 44).translate((a + b) / 2, 9, 0));   // Seitenschiffe/Kapellen (am Querhaus offen für das Portalrelief)
      M(new THREE.BoxGeometry(X1 - X0 + 9, NH, 17).translate((X0 + X1) / 2 - 4.5, NH / 2, 0));
      M(new THREE.BoxGeometry(15, QH, 43.5).translate(TX, QH / 2, 0)); M(new THREE.BoxGeometry(15, NH - .1 - QH, 47).translate(TX, QH + (NH - .1 - QH) / 2, 0));
      M(new THREE.CylinderGeometry(8.5, 8.5, NH - .2, 20, 1, false, Math.PI, Math.PI).translate(X0 - 9, (NH - .2) / 2, 0));
      M(new THREE.CylinderGeometry(21, 21, 17.9, 24, 1, false, Math.PI, Math.PI).translate(X0, 8.95, 0));
      M(new THREE.CylinderGeometry(21.6, 22.4, 1.6, 24, 1, false, Math.PI, Math.PI).translate(X0, 18.6, 0), slate);
      M(new THREE.BoxGeometry(X1 - X0, 1.4, 45).translate((X0 + X1 - .3) / 2, 18.65, 0), slate);
      gable(X1 - X0 + 9, 17.6, 13, (X0 + X1) / 2 - 4.5, NH, 0, Math.PI / 2); gable(47.6, 15.6, 12.4, TX, NH - .05, 0, 0);
      M(new THREE.ConeGeometry(8.9, 13, 20, 1, false, Math.PI, Math.PI).translate(X0 - 9, NH + 6.5, 0), slate);
      // Traufgesims und Balustrade am Mittelschiff, am Seitenschiffdach ein Gesims
      for (const sd of [-1, 1]) { M(new THREE.BoxGeometry(X1 - X0 + 8.6, .55, .7).translate((X0 + X1) / 2 - 4.5, NH - .6, sd * 8.7), st2);
        lvTag(g, 1, () => M(new THREE.BoxGeometry(X1 - X0 + 8.4, .22, .32).translate((X0 + X1) / 2 - 4.5, NH + .95, sd * 8.62), st2));
        for (let x = X0 - 8.5; x < X1 - .3; x += .55) if (Math.abs(x - TX) > 8) bar([x, NH - .05, sd * 8.62], [x, NH + .86, sd * 8.62], .16);
        M(new THREE.BoxGeometry(X1 - X0 - .1, .5, .8).translate((X0 + X1 - .3) / 2, 18.1, sd * 22.2), st2); }
      // Fenster: Kapellen unten, Seitenschiff-Obergaden, Mittelschiff-Obergaden (Rundbögen mit Maßwerk); dazwischen Strebepfeiler mit Fialen und doppelte Strebebögen
      for (let x = X0 + 3; x < X1 - 2; x += 6.5) if (Math.abs(x - TX) > 9) for (const sd of [-1, 1]) { const ry = sd > 0 ? 0 : Math.PI;
        W(x, 21.5, sd * 8.5, ry, 3.4, 10); W(x, 4, sd * 22, ry, 3, 8.5); }
      for (let x = X0 + 6.25; x < X1 - 2; x += 6.5) if (Math.abs(x - TX) > 9) for (const sd of [-1, 1]) {
        M(new THREE.BoxGeometry(1.8, 22, 2.6).translate(x, 11, sd * 23)); M(new THREE.BoxGeometry(2.1, .5, 2.9).translate(x, 15, sd * 23), st2); pinnacle(x, 22, sd * 23, 6, .8);
        M(new THREE.BoxGeometry(1.2, 10, 1.8).translate(x, 23, sd * 15.5)); pinnacle(x, 28, sd * 15.5, 5, .6);
        for (const [a, b, l] of [[[x, 25.5, sd * 22.3], [x, 26.5, sd * 16.4], 1.8], [[x, 27, sd * 14.6], [x, 30, sd * 9], 2.2], [[x, 21.5, sd * 14.6], [x, 24.5, sd * 9], 2]])
          lvTag(g, 1, () => { const P0 = new THREE.Vector3(...a), P2 = new THREE.Vector3(...b), P1 = P0.clone().lerp(P2, .5); P1.y += l; const crv = new THREE.QuadraticBezierCurve3(P0, P1, P2);
            M(new THREE.TubeGeometry(crv, 8, .42, 4, false)); lvTag(g, 2, () => M(new THREE.TubeGeometry(crv, 8, .2, 4, false).translate(0, .6, 0), st2)); }); }
      // Chorumgang und Chor: Fenster je Facette, Strebepfeiler mit Strebebögen zum Chorhaupt
      for (let k = 0; k < 24; k++) { const a = Math.PI + (k + .5) / 24 * Math.PI, r = 21; if (k % 2) W(X0 + Math.sin(a) * r, 4, Math.cos(a) * r, a, 2, 8, 1, glass, .35); }
      for (let k = 0; k < 20; k++) { const a = Math.PI + (k + .5) / 20 * Math.PI, r = 8.5; if (k % 2 === 0) W(X0 - 9 + Math.sin(a) * r, 21.5, Math.cos(a) * r, a, 1.1, 8.5, 1, glass, .35); }
      for (let k = 1; k < 6; k++) { const a = Math.PI + k / 6 * Math.PI, s = Math.sin(a), c = Math.cos(a), px = X0 + s * 22, pz = c * 22;
        M(new THREE.BoxGeometry(1.8, 22, 2.6).rotateY(a).translate(px, 11, pz)); pinnacle(px, 22, pz, 6, .8);
        lvTag(g, 1, () => { const crv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(px, 24.5, pz), new THREE.Vector3(X0 - 4.5 + s * 15, 31, c * 15), new THREE.Vector3(X0 - 9 + s * 8.6, 30, c * 8.6)); M(new THREE.TubeGeometry(crv, 10, .42, 4, false)); }); }
      // Querhausfassaden: Portal mit Bogenläufen, Galerie, große Rose mit Maßwerk, Steingiebel mit Okulus, achteckige Treppentürme mit offenen Laternen
      for (const sd of [-1, 1]) { const z = sd * 23.5, ry = sd > 0 ? 0 : Math.PI, f = d => z + sd * d;
        M(new THREE.ExtrudeGeometry(shp([[-7.4, 0], [7.4, 0], [0, 11]]), { depth: .8, bevelEnabled: false }).translate(0, 0, -.4).translate(TX, NH, z), st);
        M(new THREE.CylinderGeometry(4.25, 4.25, .3, 32).rotateX(Math.PI / 2).translate(TX, 23, f(-.05)), glass);
        lvTag(g, 1, () => { M(new THREE.TorusGeometry(4.45, .4, 6, 32).translate(TX, 23, f(.2)), st2); M(new THREE.TorusGeometry(1.3, .22, 5, 18).translate(TX, 23, f(.2)), st2);
          M(new THREE.CylinderGeometry(1.1, 1.1, .3, 16).rotateX(Math.PI / 2).translate(TX, NH + 4.6, f(.35)), glass); M(new THREE.TorusGeometry(1.25, .22, 5, 16).translate(TX, NH + 4.6, f(.5)), st2); });
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); bar([TX + c * 1.4, 23 + s * 1.4, f(.15)], [TX + c * 4.2, 23 + s * 4.2, f(.15)], .2, 1);
          const a2 = (k + .5) / 12 * Math.PI * 2; lvTag(g, 2, () => M(new THREE.TorusGeometry(.55, .08, 4, 10).translate(TX + Math.cos(a2) * 3.3, 23 + Math.sin(a2) * 3.3, f(.16)), st2)); }
        M(new THREE.BoxGeometry(15.4, .6, 1.1).translate(TX, NH - .1, f(.3)), st2); M(new THREE.BoxGeometry(15.4, .5, .9).translate(TX, QH + .2, f(.2)), st2);
        // unterer Teil der Querhausfassade (Portal mit Statuen, Fensterreihe, Gesims) als Tiefenrelief aus dem Foto (Paris (75001) Église Saint-Eustache – Façade sud, CC BY 2.0)
        photoRelief(g)("eu-quer.png", 11, QH, 2.2, m => { m.position.set(TX, 0, f(-1.68)); m.rotation.y = ry; }, { full: 1, sink: 0, ns: 40, ao: 8, hp: 8, step: lite ? 6 : 3, lv: 1 });
        for (const s of [-1, 1]) M(new THREE.BoxGeometry(1.7, QH - .1, 1.85).translate(TX + s * 6.35, (QH - .1) / 2, f(-.92)));
        for (const dx of [-8.5, 8.5]) { const tx = TX + dx, tz = z - sd * .6;
          M(new THREE.CylinderGeometry(1.6, 1.7, NH + 3, 8).translate(tx, (NH + 3) / 2, tz));
          for (const y of [12, 22, NH - .2]) M(new THREE.CylinderGeometry(1.85, 1.85, .5, 8).translate(tx, y, tz), st2);
          M(new THREE.CylinderGeometry(1.95, 1.95, .5, 8).translate(tx, NH + 3.2, tz), st2);
          for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2; bar([tx + Math.cos(a) * 1.35, NH + 3.4, tz + Math.sin(a) * 1.35], [tx + Math.cos(a) * 1.35, NH + 6.4, tz + Math.sin(a) * 1.35], .3, 1); }
          M(new THREE.CylinderGeometry(.9, .9, 3, 8).translate(tx, NH + 4.9, tz), dk); M(new THREE.CylinderGeometry(1.75, 1.75, .45, 8).translate(tx, NH + 6.6, tz), st2);
          M(new THREE.SphereGeometry(1.5, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.3, 1).translate(tx, NH + 6.8, tz), lead); M(new THREE.ConeGeometry(.3, 2.2, 6).translate(tx, NH + 9.8, tz), lead); } }
      // Laterne über der Vierung: achteckiger Bleisockel, offene Glockenstube, Kuppel, kleine Laterne und Kreuz
      { const y0 = 41;
        M(new THREE.CylinderGeometry(2.4, 2.6, 6, 8).translate(TX, y0 + 3, 0), lead); M(new THREE.CylinderGeometry(2.7, 2.7, .45, 8).translate(TX, y0 + 6.2, 0), st2);
        M(new THREE.CylinderGeometry(1.5, 1.5, 4.4, 8).translate(TX, y0 + 8.6, 0), dk);
        for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2; bar([TX + Math.cos(a) * 2.2, y0 + 6.4, Math.sin(a) * 2.2], [TX + Math.cos(a) * 2.2, y0 + 10.8, Math.sin(a) * 2.2], .45, 1); }
        M(new THREE.CylinderGeometry(2.65, 2.65, .5, 8).translate(TX, y0 + 11, 0), st2); M(new THREE.SphereGeometry(2.4, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1).translate(TX, y0 + 11.2, 0), lead);
        M(new THREE.CylinderGeometry(.55, .55, 1.8, 8).translate(TX, y0 + 15, 0), lead); M(new THREE.SphereGeometry(.6, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(TX, y0 + 15.9, 0), lead);
        M(new THREE.BoxGeometry(.18, 2.2, .18).translate(TX, y0 + 17.4, 0), dk); M(new THREE.BoxGeometry(1, .18, .18).translate(TX, y0 + 17.9, 0), dk); }
      // Westfassade (1754): unten dorische, oben ionische Säulen vor einer Vorhalle, Giebel; Nordturm mit Bogenöffnungen und Bleikuppel, Südturm unvollendet
      const FX = X1 + 5;
      M(new THREE.BoxGeometry(5.5, 30, 40).translate(X1 + 2.25, 15, 0));
      M(new THREE.BoxGeometry(3.2, 14, 22).translate(FX - 1.5, 7, 0), dk);                                                                   // Vorhalle (tief, dunkel)
      for (const [y, h] of [[13.6, 1.6], [28.4, 1.5]]) { M(new THREE.BoxGeometry(3.2, h, 23).translate(FX + .8, y + h / 2, 0), st2); }
      M(new THREE.BoxGeometry(5.7, 1.1, 40.6).translate(X1 + 2.3, 15.3, 0), st2); M(new THREE.BoxGeometry(5.7, 1.1, 40.6).translate(X1 + 2.3, 30.3, 0), st2);
      M(new THREE.ExtrudeGeometry(shp([[-11.5, 0], [11.5, 0], [0, 5.5]]), { depth: 3, bevelEnabled: false }).rotateY(Math.PI / 2).translate(FX - .7, 29.8, 0), st2);
      for (const z of [-9.5, -5.5, -1.8, 1.8, 5.5, 9.5]) { M(new THREE.BoxGeometry(1.7, 1, 1.7).translate(FX + 1, .5, z), st2); M(new THREE.CylinderGeometry(.6, .66, 12.1, 14).translate(FX + 1, 7.05, z), st2);
        M(new THREE.BoxGeometry(1.5, .45, 1.5).translate(FX + 1, 13.33, z), st2); M(new THREE.CylinderGeometry(.5, .56, 11.6, 14).translate(FX + 1, 22.2, z), st2);
        lvTag(g, 2, () => { for (const s of [-1, 1]) M(new THREE.CylinderGeometry(.24, .24, 1.2, 8).rotateX(Math.PI / 2).translate(FX + 1 + .45, 27.9, z + s * .55), st2); }); }
      W(FX, 16.4, 0, Math.PI / 2, 4, 9.5, 1); W(FX + .1, .3, 0, Math.PI / 2, 4, 9);
      for (const z of [-15.6, 15.6]) W(FX, 5, z, Math.PI / 2, 2.6, 7, 1, dk);
      M(new THREE.BoxGeometry(9, 44, 9).translate(X1 + 1, 22, -15.6)); M(new THREE.BoxGeometry(9.6, .9, 9.6).translate(X1 + 1, 44.2, -15.6), st2);
      M(new THREE.BoxGeometry(7.4, 9, 7.4).translate(X1 + 1, 49.1, -15.6)); M(new THREE.BoxGeometry(8, .7, 8).translate(X1 + 1, 53.8, -15.6), st2);
      for (const [ry, dx, dz] of [[Math.PI / 2, 4.5, 0], [Math.PI, 0, -4.5], [0, 0, 4.5]]) { W(X1 + 1 + dx, 33, -15.6 + dz, ry, 3, 9, 1, dk); W(X1 + 1 + dx * .82, 45.8, -15.6 + dz * .82, ry, 2.2, 6, 1, dk); }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) M(new THREE.CylinderGeometry(.55, .6, 12, 10).translate(X1 + 1 + sx * 4.6, 37.8, -15.6 + sz * 4.6), st2);
      M(new THREE.SphereGeometry(3.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(X1 + 1, 54.15, -15.6), lead);
      M(new THREE.CylinderGeometry(.9, .9, 3, 8).translate(X1 + 1, 59, -15.6), st2); M(new THREE.SphereGeometry(1, 8, 6).scale(1, .7, 1).translate(X1 + 1, 60.6, -15.6), lead);
      M(new THREE.BoxGeometry(9, 33.5, 9).translate(X1 + 1, 16.75, 15.6)); M(new THREE.BoxGeometry(9.6, .8, 9.6).translate(X1 + 1, 33.9, 15.6), st2);
      // Laterne der Marienkapelle
      M(new THREE.CylinderGeometry(3, 3, 6, 12).translate(X0 - 22, 21, 0)); M(new THREE.SphereGeometry(3.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(X0 - 22, 24, 0), lead); M(new THREE.CylinderGeometry(.8, .8, 3, 8).translate(X0 - 22, 28.6, 0), st2);
      for (const lv of [1, 2]) if (bars[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lv === 1 ? st : st2, bars[lv].length); bars[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; g.add(I); }
      g.userData.top = 62; return g;
    },
    notredame() {
      // Notre-Dame (gotisch): Westfassade mit drei Spitzbogen-Portalen samt Bogenläufen, Königsgalerie, Fensterrose mit Maßwerk, Großer Galerie und zwei Türmen (69 m)
      // mit hohen Schallöffnungen; Schiff mit Obergaden, Seitenschiffe mit Strebebögen und Fialen, Querhaus mit Rosen und Giebeln, Chor mit Strebebögen, Vierungsturm 96 m
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#EADFC8", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), lead = new THREE.MeshLambertMaterial({ color: "#7A8996", map: scTex().slab }), copper = L("#5E8C78"), dk = L("#2E2B27"), glass = L("#2B3350"), shade = L("#CFC1A5");
      st.userData.tri = 4.2; lead.userData.tri = 2.4; glowing.push([st, .5]); const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const bars = [[], [], []], up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
      const bar = (a, b2, t, lv = 2) => { A.set(...a); B.set(...b2); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); bars[lv].push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      // Strebebogen: gebogener Steinbalken vom Strebepfeiler zur Hochschiffwand, darauf eine schmale Abdeckung
      const fly = (a, b2, lift, lv = 1) => { const P0 = new THREE.Vector3(...a), P2 = new THREE.Vector3(...b2), P1 = P0.clone().lerp(P2, .5); P1.y += lift;
        const crv = new THREE.QuadraticBezierCurve3(P0, P1, P2); lvTag(g, lv, () => { M(new THREE.TubeGeometry(crv, 10, .5, 4, false)); M(new THREE.TubeGeometry(crv.clone(), 10, .26, 4, false).translate(0, .78, 0), shade); }); };
      // Spitzbogen als Form (Breite 1, Höhe 1 bis zum Kämpfer, Spitze darüber), für Fenster, Portale, Bogenläufe
      const pShape = (hw, h) => { const sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(-hw, h); sh.absarc(hw, h, 2 * hw, Math.PI, Math.PI * 2 / 3, true); sh.absarc(-hw, h, 2 * hw, Math.PI / 3, 0, true); sh.lineTo(hw, 0); sh.lineTo(-hw, 0); return sh; };
      const wins = [[], []];        // [x, y, z, ry, w, h] je Stufe (1 mittel, 2 nah)
      const win = (x, y, z, ry, w, h, lv = 1) => wins[lv].push([x, y, z, ry, w, h]);
      const gable = (len, w, h, x, y, z, rotY = 0, m = lead) => { const sh = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return M(new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(rotY + Math.PI / 2).translate(x, y, z), m); };
      const pinnacle = (x, y, z, h, r = .6) => lvTag(g, 2, () => { M(new THREE.BoxGeometry(r * 1.6, h * .45, r * 1.6).translate(x, y + h * .22, z)); M(new THREE.ConeGeometry(r, h * .6, 4).rotateY(Math.PI / 4).translate(x, y + h * .75, z)); });
      // Hauptschiff mit Obergaden-Fenstern, Bleidach, Brüstung auf der Traufe
      M(new THREE.BoxGeometry(98, 33, 14).translate(5, 16.5, 0)); gable(98, 14.4, 10, 5, 33, 0); M(new THREE.BoxGeometry(99, 1, 15).translate(5, 33, 0), shade).userData.lv = 1; M(new THREE.BoxGeometry(98, .5, .5).translate(5, 43.2, 0), L("#C9A24A")).userData.lv = 1;
      for (let x = -40; x <= 50; x += 6) if (Math.abs(x - 8) > 8) for (const sd of [-1, 1]) win(x, 23, sd * 7.05, sd > 0 ? 0 : Math.PI, 2.6, 7);
      for (let x = -43; x <= 53; x += .7) for (const sd of [-1, 1]) bar([x, 33.5, sd * 7.2], [x, 34.4, sd * 7.2], .14);
      // Seitenschiffe mit Pultdach, Fenstern, Strebepfeilern, Strebebögen und Fialen
      for (const sd of [-1, 1]) { M(new THREE.BoxGeometry(92, 20, 11).translate(2, 10, sd * 12.5)); M(new THREE.BoxGeometry(92, 1.2, 12.4).rotateX(sd * -.3).translate(2, 21.5, sd * 11.8), lead);
        for (let x = -40; x <= 44; x += 7.5) { M(new THREE.BoxGeometry(2, 22, 2.6).translate(x, 11, sd * 19.2)); pinnacle(x, 22, sd * 19.2, 6, .7);
          if (Math.abs(x - 8) > 9) { fly([x, 24.5, sd * 19], [x, 30.5, sd * 7.4], 3.2); lvTag(g, 1, () => { const sh = new THREE.Shape([new THREE.Vector2(-2.6, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(0, 3.2)]); M(new THREE.ExtrudeGeometry(sh, { depth: .6, bevelEnabled: false }).translate(x + 3.75, 17.6, sd * 18.05 - .3)); }); }
          win(x + 3.75, 7, sd * 18.05, sd > 0 ? 0 : Math.PI, 2.8, 7); } }
      // Querhaus mit Rosen, Spitzgiebeln und Portalen
      M(new THREE.BoxGeometry(14, 33, 48).translate(8, 16.5, 0)); gable(48, 14.4, 10, 8, 33, 0, Math.PI / 2);
      for (const sd of [-1, 1]) { const z = sd * 24.05; lvTag(g, 1, () => { M(new THREE.CylinderGeometry(6, 6, .4, 28).rotateX(Math.PI / 2).translate(8, 21, z), glass); M(new THREE.TorusGeometry(6.2, .5, 6, 28).translate(8, 21, z + sd * .15)); });
        for (let k = 0; k < 8; k++) lvTag(g, 2, () => M(new THREE.BoxGeometry(12, .22, .3).rotateZ(k * Math.PI / 8).translate(8, 21, z + sd * .25)));
        lvTag(g, 1, () => { const sh = new THREE.Shape([new THREE.Vector2(-7, 0), new THREE.Vector2(7, 0), new THREE.Vector2(0, 9)]); M(new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }).translate(8, 33, z - .5)); });
        win(8, 2, z, sd > 0 ? 0 : Math.PI, 5, 7); pinnacle(1.5, 33, z, 8, .8); pinnacle(14.5, 33, z, 8, .8); }
      // Chor mit Apsis, Kapellenkranz-Dach und Strebebögen
      M(new THREE.CylinderGeometry(13, 13, 33, 20, 1, false, 0, Math.PI).translate(54, 16.5, 0)); M(new THREE.ConeGeometry(13.6, 10, 20, 1, false, 0, Math.PI).translate(54, 38, 0), lead);
      M(new THREE.CylinderGeometry(22, 22, 20, 20, 1, false, 0, Math.PI).translate(54, 10, 0)); M(new THREE.ConeGeometry(23, 4, 20, 1, false, 0, Math.PI).translate(54, 22, 0), lead);
      for (let k = 0; k < 7; k++) { const a = (k + .5) / 7 * Math.PI, ca = Math.sin(a), sa = Math.cos(a);
        M(new THREE.BoxGeometry(2.2, 22, 2.2).translate(54 + ca * 23, 11, sa * 23)); pinnacle(54 + ca * 23, 22, sa * 23, 6, .7);
        fly([54 + ca * 23, 24.5, sa * 23], [54 + ca * 13.4, 31, sa * 13.4], 3.4); pinnacle(54 + ca * 23, 22, sa * 23, 9, .9);
        win(54 + ca * 13.05, 23, sa * 13.05, a, 2.4, 6); win(54 + ca * 22.05, 6, sa * 22.05, a, 2.6, 7); }
      // Vierungsturm (Viollet-le-Duc, 2024 neu): achteckiger Unterbau mit Spitzbogen-Öffnungen und Fialen, zweites Geschoss, schlanke Spitze mit Rippen,
      // Krabben und Ringen, Kreuz mit Hahn; davor auf den Dachfirsten die zwölf Apostel in Grünspan (je Dacharm drei, nach unten gestaffelt)
      { const SX = 8, SY = 43;
        M(new THREE.CylinderGeometry(3.7, 3.9, 9, 8).translate(SX, SY + 4.5, 0), lead); M(new THREE.CylinderGeometry(4.2, 4.2, .6, 8).translate(SX, SY + 9.2, 0), shade);
        M(new THREE.CylinderGeometry(2.8, 3.2, 6, 8).translate(SX, SY + 12.5, 0), lead); M(new THREE.CylinderGeometry(3.2, 3.2, .5, 8).translate(SX, SY + 15.6, 0), shade);
        M(new THREE.CylinderGeometry(.15, 2.6, 34, 8).translate(SX, SY + 32.8, 0), lead); M(new THREE.SphereGeometry(.35, 8, 6).translate(SX, SY + 50, 0), L("#C9A24A"));
        M(new THREE.BoxGeometry(.25, 3, .25).translate(SX, SY + 51.6, 0), dk); M(new THREE.BoxGeometry(1.4, .25, .25).translate(SX, SY + 52.2, 0), dk); M(new THREE.BoxGeometry(.5, .5, .2).translate(SX, SY + 53.3, 0), L("#C9A24A"));
        for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a);
          win(SX + c * 3.72, SY + .6, s2 * 3.72, -a + Math.PI / 2, 1.5, 7.2); win(SX + c * 2.92, SY + 10.3, s2 * 2.92, -a + Math.PI / 2, 1, 4.4);
          const a2 = k / 8 * Math.PI * 2, c2 = Math.cos(a2), s3 = Math.sin(a2);
          bar([SX + c2 * 3.9, SY + 15.8, s3 * 3.9], [SX + c2 * .25, SY + 49.5, s3 * .25], .32, 1);                                                         // Rippen
          M(new THREE.BoxGeometry(.9, 10.5, .9).translate(SX + c2 * 4.3, SY + 5.2, s3 * 4.3)); lvTag(g, 1, () => M(new THREE.ConeGeometry(.6, 4.5, 4).rotateY(Math.PI / 4).translate(SX + c2 * 4.3, SY + 12.7, s3 * 4.3), lead));
          lvTag(g, 2, () => { for (let t = .08; t < .95; t += .07) { const r = 3.9 * (1 - t) + .25 * t; M(new THREE.BoxGeometry(.5, .5, .5).translate(SX + c2 * (r + .3), SY + 15.8 + t * 33.7, s3 * (r + .3)), lead); } }); }
        lvTag(g, 1, () => { for (const t of [.25, .5, .72]) { const r = 2.6 * (1 - t) + .15 * t + .15; M(new THREE.TorusGeometry(r, .16, 4, 8).rotateX(Math.PI / 2).translate(SX, SY + 15.8 + t * 34, 0), shade); } });
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < 3; k++) { const d = 5.5 + k * 2.2, x = SX + dx * d, z = dz * d, y = 42.6 - k * 1.3;
          lvTag(g, 1, () => { M(new THREE.CylinderGeometry(.32, .42, 2.1, 6).translate(x, y + 1.05, z), copper); M(new THREE.SphereGeometry(.24, 6, 5).translate(x, y + 2.3, z), copper); M(new THREE.BoxGeometry(.9, .3, .9).translate(x, y - .15, z), copper); }); } }
      // Westfassade: Block, Strebepfeiler, drei Portale mit Bogenläufen, Königsgalerie, Rose, Große Galerie, Türme
      const FX = -57.1;
      // Unterer Teil der Fassade = Tiefenrelief aus Foto (Benh LIEU SONG, CC BY-SA 3.0): Portale mit Gewänden, Tympana, Bogenläufen, Königsgalerie.
      // Der Block steht dort 4,5 m zurück, damit die Portale wirklich tief in die Wand gehen.
      const RH = 21.45, RD = 8, RW = .558 * RD;                                                         // Reliefhöhe, Tiefenbereich, Wandebene im Relief
      M(new THREE.BoxGeometry(9.58, RH + .05, 42).translate(-47.79, (RH + .05) / 2, 0)); M(new THREE.BoxGeometry(14, 45 - RH, 42).translate(-50, RH + (45 - RH) / 2, 0));
      photoRelief(g)("nd-fassade.png", 42, RH, RD, m => { m.position.set(FX + .1 + RW, 0, 0); m.rotation.y = -Math.PI / 2; }, { full: 1, sink: 0, ns: 30, ao: 8, hp: 10, det: .5, base: [240, 226, 198], dark: [128, 96, 70], step: lite ? 8 : 5 });   // Türen (im Höhenbild markiert): Holz
      M(new THREE.BoxGeometry(3.4, .7, 42.4).translate(-56.7, RH + .3, 0), shade);                                  // Gesims über der Königsgalerie
      for (const z of [-21, -7.5, 7.5, 21]) { M(new THREE.BoxGeometry(2.6, 44 - RH, 2.8).translate(FX - 1.2, RH + (44 - RH) / 2, z)); M(new THREE.BoxGeometry(3, .7, 3.2).translate(FX - 1.3, 26, z), shade); }
      for (const sd of [-1, 1]) M(new THREE.BoxGeometry(6.6, RH, 1.4).translate(-56.3, RH / 2, sd * 21.7));        // äußere Hälfte der Eck-Strebepfeiler unten
      for (const z of [-21, -8, 8, 21]) { M(new THREE.BoxGeometry(1.8, 24, 2).translate(-56.6, 57, z)); pinnacle(-56.6, 69, z, 4, .6); }
      M(new THREE.CylinderGeometry(4.8, 4.8, .4, 32).rotateZ(Math.PI / 2).translate(FX - .1, 29, 0), glass);                            // Rose
      lvTag(g, 1, () => { M(new THREE.TorusGeometry(5, .55, 6, 32).rotateY(Math.PI / 2).translate(FX - .3, 29, 0)); M(new THREE.TorusGeometry(2.2, .3, 6, 24).rotateY(Math.PI / 2).translate(FX - .3, 29, 0)); });
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; bar([FX - .35, 29 + Math.sin(a) * 2.2, Math.cos(a) * 2.2], [FX - .35, 29 + Math.sin(a) * 4.8, Math.cos(a) * 4.8], .22, 1);
        const a2 = (k + .5) / 12 * Math.PI * 2; lvTag(g, 1, () => M(new THREE.TorusGeometry(.62, .1, 4, 12).rotateY(Math.PI / 2).translate(FX - .4, 29 + Math.sin(a2) * 4.1, Math.cos(a2) * 4.1))); }
      for (const z of [-14, 14]) win(FX - .05, 24.5, z, -Math.PI / 2, 4, 6.5);
      M(new THREE.BoxGeometry(1.2, .8, 42.2).translate(FX - .3, 36.2, 0), shade).userData.lv = 1; M(new THREE.BoxGeometry(.4, 6, 41.6).translate(FX + .2, 40, 0), L("#6B6255")).userData.lv = 1;   // Große Galerie
      for (let z = -20.5; z <= 20.5; z += 1.05) bar([FX - .3, 37, z], [FX - .3, 43, z], .28);
      M(new THREE.BoxGeometry(1.2, .8, 42.2).translate(FX - .3, 43.4, 0), shade).userData.lv = 1;
      for (const sd of [-1, 1]) { const tz = sd * 14.5; M(new THREE.BoxGeometry(14, 24, 13).translate(-50, 57, tz));                  // Türme
        lvTag(g, 1, () => M(new THREE.BoxGeometry(14.6, 1.2, 13.6).translate(-50, 69.4, tz)));
        for (const [dx, dz, ry] of [[-7.05, 0, -Math.PI / 2], [0, 6.55, 0], [0, -6.55, Math.PI], [7.05, 0, Math.PI / 2]]) for (const o of [-2.4, 2.4]) {
          const ox = ry === 0 || ry === Math.PI ? o : 0, oz = ry === 0 || ry === Math.PI ? 0 : o, X = -50 + dx + ox, Z = tz + dz + oz;
          win(X, 47, Z, ry, 2.2, 15); win(X, 46.6, Z, ry, 3.3, 16.2, 1); wins[1][wins[1].length - 1][6] = 1;                     // Glas + heller Rahmen
          const nx = Math.round(Math.sin(ry)) * .36, nz = Math.round(Math.cos(ry)) * .36; bar([X + nx, 47, Z + nz], [X + nx, 59, Z + nz], .28, 1);   // Mittelpfosten
          for (let k = -1; k <= 1; k += 2) { const ax = ry === 0 || ry === Math.PI ? k * .55 : 0, az = ry === 0 || ry === Math.PI ? 0 : k * .55; win(X + ax, 65, Z + az, ry, .8, 2.6); } }
        for (const [cx, cz] of [[-56.6, -6.1], [-56.6, 6.1], [-43.4, -6.1], [-43.4, 6.1]]) { M(new THREE.BoxGeometry(1.6, 24, 1.6).translate(cx, 57, tz + cz)); for (const y of [50, 60]) M(new THREE.BoxGeometry(1.9, .5, 1.9).translate(cx, y, tz + cz), shade); }
        lvTag(g, 1, () => { M(new THREE.BoxGeometry(14.4, .6, 13.4).translate(-50, 63.3, tz), shade); M(new THREE.BoxGeometry(14.4, .6, 13.4).translate(-50, 45.4, tz), shade); });
        for (let x = -56.6; x <= -43.4; x += .6) { bar([x, 70, tz - 6.6], [x, 71.1, tz - 6.6], .16); bar([x, 70, tz + 6.6], [x, 71.1, tz + 6.6], .16); }
        for (let z = tz - 6.6; z <= tz + 6.6; z += .6) { bar([-56.8, 70, z], [-56.8, 71.1, z], .16); bar([-43.2, 70, z], [-43.2, 71.1, z], .16); }
        for (const [cx, cz] of [[-56.35, -5.85], [-56.35, 5.85], [-43.65, -5.85], [-43.65, 5.85]]) pinnacle(cx, 70, tz + cz, 3.4, .5); }
      // Fenster als Instanzen: Glas (dunkel) und Bogenläufe der Portale (hell, gestaffelt)
      // h = Gesamthöhe bis zur Spitze: je Seitenverhältnis eine eigene Form, damit die Spitze immer gleich steil bleibt
      const geos = new Map(), shapeFor = (w, h) => { const r = Math.max(.2, Math.round(((h - .866 * w) / w) * 4) / 4), k = String(r); if (!geos.has(k)) geos.set(k, new THREE.ExtrudeGeometry(pShape(.5, r), { depth: .4, bevelEnabled: false, curveSegments: 4 })); return k; };
      const inst = (list, mat, lv, dz) => { const by = new Map(); list.forEach(e => { const k = shapeFor(e[4], e[5]); if (!by.has(k)) by.set(k, []); by.get(k).push(e); });
        for (const [k, l] of by) { const I = new THREE.InstancedMesh(geos.get(k), mat, l.length); l.forEach(([x, y, z, ry, w], i) => { _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0, "YXZ")), _s.set(w, w, dz)); I.setMatrixAt(i, _m); }); I.userData.lv = lv; g.add(I); } };
      inst(wins[1].filter(w => !w[6]), dk, 1, 1); inst(wins[1].filter(w => w[6]), shade, 2, .6);
      for (const lv of [1, 2]) if (bars[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lv === 1 ? st : shade, bars[lv].length); bars[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; g.add(I); }
      g.userData.top = 100; g.userData.baseAt = [-68, 0]; return g;
    },
    chapelle() {
      // Sainte-Chapelle: Unterkapelle, darüber die Oberkapelle fast nur aus 15 m hohen Glasfenstern zwischen Strebepfeilern mit Fialen,
      // Westfassade mit Vorhalle, Fensterrose und Giebel zwischen zwei Türmchen, steiles Bleidach mit Goldkamm, schlanker Dachreiter (75 m)
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#EDE3CD", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), lead = new THREE.MeshLambertMaterial({ color: "#5E6E7C", map: scTex().slab }), gold = L("#C9A227"), shade = L("#D3C6AC");
      const glass = new THREE.MeshLambertMaterial({ color: "#2C3158", emissive: C("#8A5CFF"), emissiveIntensity: 0 }); st.userData.tri = 3.2; lead.userData.tri = 2; glowing.push([st, .5], [glass, 1]);
      const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      const W1 = [], W2 = [], FR = [];
      M(new THREE.BoxGeometry(30, 9, 13).translate(-2, 4.5, 0)); M(new THREE.BoxGeometry(30, 15, 11).translate(-2, 16.5, 0)); M(new THREE.CylinderGeometry(5.5, 5.5, 24, 7, 1, false, 0, Math.PI).translate(13, 12, 0));
      M(new THREE.BoxGeometry(31, .8, 12).translate(-2, 24.4, 0), shade).userData.lv = 1;
      const sh = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(0, 13)]); M(new THREE.ExtrudeGeometry(sh, { depth: 30, bevelEnabled: false }).translate(0, 0, -15).rotateY(Math.PI / 2).translate(-2, 24.8, 0), lead);
      M(new THREE.ConeGeometry(6, 12, 7, 1, false, 0, Math.PI).translate(13, 30.8, 0), lead);
      const iron = L("#2E3338"); lvTag(g, 2, () => { for (let x = -16.5; x <= 13; x += .9) M(new THREE.ConeGeometry(.22, .9, 4).translate(x, 38.2, 0), iron); for (let x = -15.6; x <= 12; x += 2.7) M(new THREE.SphereGeometry(.28, 6, 4).translate(x, 38.85, 0), gold); M(new THREE.BoxGeometry(30, .2, .2).translate(-2, 37.8, 0), iron); });   // Firstkamm
      // Strebepfeiler in drei Absätzen (unten tief, oben schlank) mit Wasserschlag-Gesims, oben Wasserspeier
      for (let x = -15; x <= 10; x += 5) for (const sd of [-1, 1]) { M(new THREE.BoxGeometry(1.6, 9.5, 3.6).translate(x, 4.75, sd * 6.7)); M(new THREE.BoxGeometry(1.4, 9.1, 3).translate(x, 13.95, sd * 6.5)); M(new THREE.BoxGeometry(1.2, 6.5, 2.4).translate(x, 21.65, sd * 6.3));
        lvTag(g, 1, () => { M(new THREE.BoxGeometry(1.75, .3, 3.75).translate(x, 9.62, sd * 6.7), shade); M(new THREE.BoxGeometry(1.55, .3, 3.15).translate(x, 18.55, sd * 6.5), shade); });
        lvTag(g, 2, () => M(new THREE.BoxGeometry(.38, .38, 2.2).rotateX(sd * .25).translate(x, 23.4, sd * 8.3)));
        if (x < 10) { W1.push([x + 2.5, 10, sd * 5.55, sd > 0 ? 0 : Math.PI, 3.4, 14]); W2.push([x + 2.5, 1.5, sd * 6.55, sd > 0 ? 0 : Math.PI, 2, 4.5]); FR.push([x + 2.5, 24.5, sd * 5.6, sd > 0 ? 0 : Math.PI, 3.6, 3]); } }
      for (let k = 0; k < 5; k++) { const a = (k + .5) / 5 * Math.PI; W1.push([13 + Math.sin(a) * 5.45, 10, Math.cos(a) * 5.45, a, 2.8, 14]); }
      // Westfassade: Vorhalle mit zwei Geschossen, Rose, Giebel, zwei Treppentürmchen
      M(new THREE.BoxGeometry(4, 15, 12).translate(-19, 7.5, 0)); M(new THREE.BoxGeometry(4.4, .6, 12.4).translate(-19, 15.3, 0), shade).userData.lv = 1;
      W2.push([-21.05, 1, -2.6, -Math.PI / 2, 3.2, 6], [-21.05, 1, 2.6, -Math.PI / 2, 3.2, 6]);
      M(new THREE.CylinderGeometry(3.6, 3.6, .4, 28).rotateZ(Math.PI / 2).translate(-17.2, 21, 0), glass);
      lvTag(g, 1, () => M(new THREE.TorusGeometry(3.8, .4, 6, 28).rotateY(Math.PI / 2).translate(-17.4, 21, 0)));
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; lvTag(g, 2, () => M(new THREE.BoxGeometry(.2, 3.6, .2).translate(0, 1.8, 0).rotateX(a).translate(-17.45, 21, 0))); }
      lvTag(g, 1, () => { const gs = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(0, 11)]); M(new THREE.ExtrudeGeometry(gs, { depth: .8, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(-17.1, 25, 0)); });
      for (const sd of [-1, 1]) { M(new THREE.CylinderGeometry(1.3, 1.3, 32.5, 8).translate(-17.5, 16.25, sd * 6.3)); M(new THREE.ConeGeometry(1.4, 6.5, 8).translate(-17.5, 35.75, sd * 6.3), lead);
        lvTag(g, 2, () => M(new THREE.TorusGeometry(1.35, .12, 4, 8).rotateX(Math.PI / 2).translate(-17.5, 24, sd * 6.3))); }
      // Kleinteile als Instanzen (Brüstungspfosten, Maßwerkpfosten, Krabben)
      const BX = [[], [], []], bx = (lv, x, y, z, sx, sy, sz, ry = 0) => BX[lv].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz)));
      const tri = (w, h, d) => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), { depth: d, bevelEnabled: false });
      // Wimperge (spitze Ziergiebel) über jedem Oberfenster, Maßwerk im Fenster, durchbrochene Brüstung an der Traufe
      for (let x = -12.5; x <= 7.5; x += 5) for (const sd of [-1, 1]) { const z = sd * 5.86;
        lvTag(g, 1, () => { const t = tri(4.2, 4.6, .45); t.translate(0, 0, -.22); if (sd < 0) t.rotateY(Math.PI); M(t.translate(x, 22.6, z)); });
        lvTag(g, 2, () => { M(new THREE.TorusGeometry(.75, .09, 4, 14).translate(x, 25.1, z + sd * .25)); for (const o of [-.85, 0, .85]) bx(2, x + o, 15.5, sd * 5.62, .16, 11, .16); M(new THREE.TorusGeometry(1, .1, 4, 16).translate(x, 21.6, sd * 5.65)); for (let k = 0; k < 4; k++) bx(2, x + (k < 2 ? -1 : 1) * (1.9 - (k % 2) * 1.2), 23 + (k % 2) * 2.4, z, .35, .5, .35); }); }
      for (let x = -17; x <= 12.5; x += .55) for (const sd of [-1, 1]) bx(2, x, 25.4, sd * 5.9, .14, 1, .14);
      for (const sd of [-1, 1]) lvTag(g, 1, () => { M(new THREE.BoxGeometry(30, .25, .35).translate(-2, 25.95, sd * 5.84), shade); M(new THREE.BoxGeometry(30, .3, .5).translate(-2, 24.85, sd * 5.9), shade); });
      // Strebepfeiler-Spitzen höher und mit Krabben
      for (let x = -15; x <= 10; x += 5) for (const sd of [-1, 1]) lvTag(g, 1, () => { M(new THREE.BoxGeometry(1.1, 4, 1.1).translate(x, 26, sd * 6.6)); M(new THREE.ConeGeometry(.75, 5.5, 4).rotateY(Math.PI / 4).translate(x, 30.7, sd * 6.6), st); for (let k = 0; k < 3; k++) bx(2, x, 29 + k * 1.4, sd * 6.6, 1.5 - k * .35, .3, 1.5 - k * .35); });
      // Engel auf dem Chorende des Dachs
      lvTag(g, 2, () => { const bz = L("#4A4A40"); M(new THREE.CylinderGeometry(.25, .45, 2, 6).translate(15.5, 37.4, 0), bz); M(new THREE.SphereGeometry(.25, 6, 5).translate(15.5, 38.6, 0), bz); M(new THREE.BoxGeometry(.1, 1.6, 1.4).translate(15.3, 38, 0), bz); M(new THREE.BoxGeometry(.08, 1.2, .08).translate(15.5, 39.4, 0), gold); });
      // Rose: Maßwerk mit 24 Speichen und Kreiskranz, darüber Wimperg mit Krabben
      lvTag(g, 1, () => { for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; M(new THREE.BoxGeometry(.14, 2.2, .14).translate(0, 2.5, 0).rotateX(a).translate(-17.64, 21, 0), shade); }
        for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * Math.PI * 2; M(new THREE.TorusGeometry(.5, .08, 4, 10).rotateY(Math.PI / 2).translate(-17.5, 21 + Math.sin(a) * 2.9, Math.cos(a) * 2.9), shade); } M(new THREE.TorusGeometry(1.1, .12, 4, 14).rotateY(Math.PI / 2).translate(-17.5, 21, 0), shade); });
      // Galerie über der Rose: Gesims, Brüstung mit Pfosten
      lvTag(g, 1, () => { M(new THREE.BoxGeometry(1.2, .3, 11).translate(-17.9, 25, 0), shade); M(new THREE.BoxGeometry(.3, .2, 10.4).translate(-18.3, 26.15, 0), shade); });
      for (let z = -4.8; z <= 4.8; z += .48) bx(2, -18.3, 25.6, z, .14, 1, .14);
      // Oratorium Ludwigs XI. an der Südseite: kleiner zweigeschossiger Anbau mit Giebel
      M(new THREE.BoxGeometry(3.8, 11.5, 3.2).translate(-2.5, 5.75, 7.85)); W2.push([-2.5, 1.2, 9.46, 0, 1.6, 3.4], [-2.5, 6.6, 9.46, 0, 1.4, 3]);
      lvTag(g, 1, () => { const t = tri(3.9, 2.4, 3.3); M(t.translate(-2.5, 11.45, 6.2), lead); });
      // Vorhalle: zwei Geschosse mit Bögen
      for (const z of [-3.6, 0, 3.6]) { W2.push([-21.05, 9.2, z, -Math.PI / 2, 2.6, 4.6]); lvTag(g, 2, () => bx(2, -21.1, 4.5, z + 1.8, .5, 9, .5)); }
      // Türmchen: Krone aus Fialen
      for (const sd of [-1, 1]) lvTag(g, 1, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.ConeGeometry(.22, 1.6, 4).translate(-17.5 + Math.cos(a) * 1.45, 33.3, sd * 6.3 + Math.sin(a) * 1.45), gold); }
        for (let y = 4; y < 28; y += 6) W2.push([-17.5 - 1.32, y, sd * 6.3, -Math.PI / 2, .5, 1.8]); });
      // Dachreiter (Flèche, 1853): achteckig, durchbrochen in drei Geschossen mit Fialenkranz, darüber die schlanke Spitze mit Krabben, Krone und Kreuz
      { const SX = 2, Y0 = 37;
        M(new THREE.CylinderGeometry(2, 2.3, 3, 8).translate(SX, Y0 + 1.5, 0), lead);
        const tiers = [[Y0 + 3, 2.1, 5.5], [Y0 + 8.5, 1.75, 4.5], [Y0 + 13, 1.4, 3.6]];
        tiers.forEach(([y, r, h], ti) => { M(new THREE.CylinderGeometry(r * .55, r * .55, h, 8).translate(SX, y + h / 2, 0), L("#2A2F36"));                         // dunkler Kern = Durchblick
          for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a);
            M(new THREE.BoxGeometry(.32, h, .32).translate(SX + c * r, y + h / 2, s2 * r), lead);
            lvTag(g, 1, () => M(new THREE.ConeGeometry(.28, 2.2 - ti * .4, 4).translate(SX + c * (r + .35), y + h + .9, s2 * (r + .35)), lead));
            const a2 = (k + .5) / 8 * Math.PI * 2; lvTag(g, 2, () => { const t = tri(1.3 * r * .7, 1.1, .12); t.rotateY(-a2 + Math.PI / 2); M(t.translate(SX + Math.cos(a2) * r * .93, y + h - .3, Math.sin(a2) * r * .93), lead); }); }
          M(new THREE.CylinderGeometry(r + .1, r + .1, .35, 8).translate(SX, y + h, 0), lead); });
        M(new THREE.ConeGeometry(1.25, 24, 8).translate(SX, Y0 + 16.6 + 12, 0), lead);
        lvTag(g, 2, () => { for (let t = .1; t < .92; t += .09) { const r = 1.25 * (1 - t), y = Y0 + 16.6 + t * 24; for (let k = 0; k < 8; k += 2) { const a = k / 8 * Math.PI * 2; bx(2, SX + Math.cos(a) * (r + .15), y, Math.sin(a) * (r + .15), .3, .4, .3); } } });
        M(new THREE.TorusGeometry(.5, .1, 4, 10).rotateX(Math.PI / 2).translate(SX, Y0 + 33, 0), gold); M(new THREE.BoxGeometry(.18, 3, .18).translate(SX, Y0 + 42, 0), gold); M(new THREE.BoxGeometry(1.2, .18, .18).translate(SX, Y0 + 42.8, 0), gold);
        lvTag(g, 1, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.ConeGeometry(.3, 3, 4).translate(SX + Math.cos(a) * 2.5, Y0 + 1.5, Math.sin(a) * 2.5), gold); } }); }
      for (let lv = 1; lv <= 2; lv++) if (BX[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lv === 1 ? st : shade, BX[lv].length); BX[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; g.add(I); }
      pointedWins(g, W1, glass, 0, 1); pointedWins(g, W2, glass, 1, 1); pointedWins(g, FR, shade, 2, .5);
      g.userData.top = 82; g.userData.baseAt = [-26, 0]; return g;
    },
    conciergerie() {
      // Conciergerie am Quai: drei runde Türme (César, Argent, Bonbec) mit Zinnenkranz und spitzen Schieferdächern, dazwischen der Palastflügel mit Gauben,
      // rechts der eckige Uhrturm mit der berühmten Uhr (blaues Zifferblatt, goldener Rahmen)
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#E2D6BE", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), slate = new THREE.MeshLambertMaterial({ color: "#5B6672", map: scTex().slab }), dk = L("#2E2B27"), shade = L("#CBBE9F"), gold = L("#C9A227");
      st.userData.tri = 3.6; slate.userData.tri = 2.2; glowing.push([st, .5]); const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      const W = [];
      M(new THREE.BoxGeometry(100, 18, 12).translate(57, 9, -6)); M(new THREE.BoxGeometry(99.8, 7, 10.9).translate(57, 21, -6.5), slate);
      const BX = [[], [], []], bx = (lv, x, y, z, sx, sy, sz) => BX[lv].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
      // Palastflügel: drei Reihen Kreuzstockfenster, Gesimse, reich verzierte Gauben mit Spitzgiebel und Fialen, Schornsteine; unten die Kaimauer
      M(new THREE.BoxGeometry(104, 5, 15.8).translate(57, -2.4, -3.9), L("#BFB39A"));
      for (const y of [7.6, 14.8]) M(new THREE.BoxGeometry(100.4, .5, .6).translate(57, y, .1), L("#CBBE9F")).userData.lv = 1;
      M(new THREE.BoxGeometry(100.6, .9, 1).translate(57, 17.8, 0), L("#CBBE9F")).userData.lv = 1;
      for (let x = 10; x <= 104; x += 3.6) { if ([52.7, 64.7, 106].some(tx => Math.abs(x - tx) < 6.2)) continue;
        for (const [y, h] of [[1.2, 4.2], [8.8, 4.6], [15.6, 1.6]]) { bx(0, x, y + h / 2, .08, 1.7, h, .2); bx(2, x, y + h / 2, .2, .16, h, .14); bx(2, x, y + h * .62, .2, 1.7, .16, .14); bx(1, x, y - .15, .25, 2.1, .3, .3); }
        lvTag(g, 1, () => { M(new THREE.BoxGeometry(2, 3.4, 1.4).translate(x, 20, -.4)); bx(1, x, 19.8, .35, 1.2, 2.2, .1);
          const gs = new THREE.Shape([new THREE.Vector2(-1.1, 0), new THREE.Vector2(1.1, 0), new THREE.Vector2(0, 2.4)]); M(new THREE.ExtrudeGeometry(gs, { depth: .4, bevelEnabled: false }).translate(x, 21.7, -.1));
          M(new THREE.ConeGeometry(1.2, 2.6, 4).rotateY(Math.PI / 4).translate(x, 23, -1), slate); });
        lvTag(g, 2, () => { for (const o of [-1.15, 1.15]) { M(new THREE.BoxGeometry(.3, 2.2, .3).translate(x + o, 22.6, .1)); M(new THREE.ConeGeometry(.2, 1, 4).translate(x + o, 24.2, .1)); } }); }
      for (const x of [18, 36, 80, 96]) { M(new THREE.BoxGeometry(1.4, 6, 2.4).translate(x, 26, -8)); M(new THREE.BoxGeometry(1.7, .5, 2.7).translate(x, 29.2, -8)); }
      M(new THREE.BoxGeometry(100, .6, 4).translate(57, 24.6, -7.5), slate);
      for (const x of [52.7, 64.7, 106]) { const bon = x > 100; M(new THREE.CylinderGeometry(5, 5.6, 26, 20).translate(x, 13, 0)); M(new THREE.CylinderGeometry(5.6, 5.1, 1.6, 20).translate(x, 26.8, 0)).userData.lv = 1;
        lvTag(g, 1, () => { for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; bx(1, x + Math.cos(a) * 5.25, 25.4, Math.sin(a) * 5.25, .5, 1.2, .5); } M(new THREE.CylinderGeometry(5.7, 5.7, .5, 20).translate(x, .4, 0), L("#CBBE9F")); });
        for (const a of [-.9, .9, -2.3]) for (const y of [3, 10, 17]) bx(1, x + Math.sin(a) * 5.15, y, Math.cos(a) * 5.15, .45, 1.6, .45);
        if (!bon) lvTag(g, 1, () => { M(new THREE.CylinderGeometry(.9, 1, 4, 8).translate(x + 3.2, 30, -2.6)); M(new THREE.ConeGeometry(1, 3, 8).translate(x + 3.2, 33.5, -2.6), slate); });
        lvTag(g, 2, () => { for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; M(new THREE.BoxGeometry(.9, 1, .5).translate(x + Math.cos(a) * 5.4, 28.1, Math.sin(a) * 5.4)); } });
        if (bon) { M(new THREE.CylinderGeometry(4.6, 4.6, 3, 20).translate(x, 29, 0)); M(new THREE.ConeGeometry(4.8, 6, 20).translate(x, 33.5, 0), slate); } else M(new THREE.ConeGeometry(5.3, 17, 20).translate(x, 36, 0), slate); lvTag(g, 2, () => M(new THREE.CylinderGeometry(.06, .12, 2.4, 4).translate(x, 43.6, 0), gold));
        for (const y of [6, 14]) W.push([x, y, 5.1, 0, 1.4, 3.5]); }
      M(new THREE.BoxGeometry(10, 36, 10).translate(0, 18, 0)); M(new THREE.ConeGeometry(7.4, 10, 4).rotateY(Math.PI / 4).translate(0, 41, 0), slate);
      lvTag(g, 1, () => { M(new THREE.BoxGeometry(10.8, 1, 10.8).translate(0, 35.8, 0)); for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) M(new THREE.ConeGeometry(.7, 3, 4).translate(dx, 37.8, dz), slate); });
      M(new THREE.CylinderGeometry(2.4, 2.4, .4, 24).rotateX(Math.PI / 2).translate(0, 24, 5.1), L("#1C3F94")); lvTag(g, 1, () => M(new THREE.BoxGeometry(6.6, 6.6, .3).translate(0, 24, 5.05), gold));
      lvTag(g, 2, () => { for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; M(new THREE.BoxGeometry(.18, .5, .1).translate(0, 1.95, 0).rotateZ(a).translate(0, 24, 5.35), gold); }
        M(new THREE.BoxGeometry(.18, 1.6, .1).translate(0, .8, 0).rotateZ(.6).translate(0, 24, 5.4), gold); M(new THREE.BoxGeometry(.18, 1.1, .1).translate(0, .55, 0).rotateZ(-1.9).translate(0, 24, 5.4), gold);
        const gs = new THREE.Shape([new THREE.Vector2(-3.3, 0), new THREE.Vector2(3.3, 0), new THREE.Vector2(0, 2.6)]); M(new THREE.ExtrudeGeometry(gs, { depth: .4, bevelEnabled: false }).translate(0, 27.3, 4.9), gold); });
      W.push([0, 30, 5.05, 0, 2.4, 4.5]);
      // Uhrturm: Eckturm mit Spitzhelm, Pechnasenkranz, Laterne mit Glockenkäfig und Spitze, schmale Fenster
      M(new THREE.CylinderGeometry(1.6, 1.6, 34, 10).translate(5.4, 17, -5.4)); M(new THREE.ConeGeometry(1.9, 6, 10).translate(5.4, 37, -5.4), slate);
      lvTag(g, 1, () => { for (let k = -4.5; k <= 4.5; k += 1) for (const [dx, dz] of [[k, 5.2], [k, -5.2], [5.2, k], [-5.2, k]]) bx(1, dx, 34.6, dz, .5, .9, .5);
        M(new THREE.BoxGeometry(3, 4, 3).translate(0, 47.5, 0)); M(new THREE.ConeGeometry(2.4, 5, 4).rotateY(Math.PI / 4).translate(0, 52, 0), slate); M(new THREE.CylinderGeometry(.05, .1, 2, 4).translate(0, 55.5, 0), gold); });
      lvTag(g, 2, () => { for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) M(new THREE.BoxGeometry(dx ? .1 : 1.6, 2.4, dz ? .1 : 1.6).translate(dx, 47.6, dz), dk); });
      for (const y of [6, 13, 18]) { W.push([-5.05, y, 0, -Math.PI / 2, 1.2, 3]); W.push([0, y, -5.05, Math.PI, 1.2, 3]); }
      for (let lv = 0; lv <= 2; lv++) if (BX[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lv === 0 ? dk : lv === 1 ? shade : st, BX[lv].length); BX[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; I.castShadow = lv < 2; g.add(I); }
      pointedWins(g, W, dk, 1, 1);
      g.userData.top = 56; return g;
    },
    chaillot(mk) {
      // Palais de Chaillot (1937): die zwei OSM-Grundrisse (Pavillons mit geschwungenen Flügeln) als Kalkstein-Bau mit Pilastern, hohen Fensterbahnen,
      // Gesims, Attika und Brüstung; auf der Esplanade dazwischen die vergoldeten Bronzefiguren auf Sockeln, Blick zum Eiffelturm
      const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: "#E9DFCB", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 }), pil = L("#F1E8D6"), dk = L("#3A3833"), gold = L("#C9A23A"), slab = L("#D9CDB5");
      stone.userData.tri = 3.4; glowing.push([stone, .5], [pil, .4]);
      const M = (geo, m = stone) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const BX = [[], [], []], bx = (lv, x, y, z, sx, sy, sz, ry) => BX[lv].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz)));
      const y0 = hAt(mk.x, mk.z), cr = Math.cos(mk.rot || 0), sr = Math.sin(mk.rot || 0), world = (x, z) => [mk.x + x * cr + z * sr, mk.z - x * sr + z * cr];
      const polys = (mk.polys || []).map(p => { const pts = []; for (let k = 1; k < p.length; k += 2) pts.push([p[k] / 10, p[k + 1] / 10]); return { h: p[0] / 10, pts }; });
      const inside = (x, z) => polys.some(({ pts }) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; });
      for (const { h, pts } of polys) {
        let a2 = 0, cx = 0, cz = 0, lo = 1e9; pts.forEach(([x, z], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; a2 += x * z2 - x2 * z; cx += x; cz += z; const [wx, wz] = world(x, z); lo = Math.min(lo, hAt(wx, wz)); });
        cx /= pts.length; cz /= pts.length; const [wcx, wcz] = world(cx, cz), top = hAt(wcx, wcz) + h * .82 - y0, bot = lo - .6 - y0, H = top - bot, sgn = a2 > 0 ? 1 : -1;
        const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
        M(new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, bot, 0));
        M(new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, top + .02, 0), slab);                  // Dachterrasse
        pts.forEach(([x, z], i) => { const [x2, z2] = pts[(i + 1) % pts.length], dx = x2 - x, dz = z2 - z, len = Math.hypot(dx, dz); if (len < 1.5) return;
          const ry = -Math.atan2(dz, dx), nx = sgn * dz / len, nz = -sgn * dx / len, mx = (x + x2) / 2, mz = (z + z2) / 2;   // Außennormale
          bx(1, mx + nx * .35, top - .9, mz + nz * .35, len + .02, 1.6, .7, ry);                                                          // Gesims
          bx(1, mx + nx * .25, bot + 1.4, mz + nz * .25, len + .01, 1.2, .5, ry);                                                         // Sockelband
          bx(1, mx - nx * .3, top + 1, mz - nz * .3, len - .2, 1.3, .45, ry);                                                             // Attika-Brüstung
          const n = Math.floor(len / 4.2); for (let k = 0; k <= n; k++) { const t = n ? (k / n) * (len - 1) + .5 : len / 2, px = x + dx / len * t, pz = z + dz / len * t;
            bx(1, px + nx * .18, (bot + top) / 2, pz + nz * .18, .9, H - 3.6, .36, ry);                                                  // Pilaster
            if (k < n) { const t2 = t + (len - 1) / n / 2, qx = x + dx / len * t2, qz = z + dz / len * t2;
              bx(0, qx + nx * .06, bot + 3 + (H - 6.4) / 2, qz + nz * .06, 2, H - 6.4, .2, ry);                                          // hohe Fensterbahn
              bx(2, qx + nx * .26, bot + 3 + (H - 6.4) * .62, qz + nz * .26, 1.7, .18, .1, ry); } } });                                    // Kämpfer
      }
      // Esplanade zwischen den Pavillons: vergoldete Figuren auf Sockeln, in zwei Reihen entlang der Achse zum Eiffelturm
      const ax = [Math.SQRT1_2, Math.SQRT1_2], pp = [-ax[1], ax[0]];
      const half = sd => { for (let s = 2; s < 60; s += .5) if (inside(pp[0] * s * sd, pp[1] * s * sd)) return s; return 25; };
      const s1 = half(1), s2 = half(-1);
      for (const [sd, s] of [[1, s1], [-1, s2]]) for (let k = -2; k <= 1; k++) { const o = s - 3.5, x = pp[0] * o * sd + ax[0] * (k * 7 + 3.5), z = pp[1] * o * sd + ax[1] * (k * 7 + 3.5), [wx, wz] = world(x, z), yy = hAt(wx, wz) - y0;
        M(new THREE.BoxGeometry(1.6, 2.4, 1.6).translate(x, yy + 1.2, z), pil);
        lvTag(g, 1, () => { M(new THREE.CylinderGeometry(.35, .55, 2.4, 8).translate(x, yy + 3.6, z), gold); M(new THREE.SphereGeometry(.28, 8, 6).translate(x, yy + 5.05, z), gold); M(new THREE.BoxGeometry(.9, .7, .45).translate(x, yy + 4.4, z), gold); }); }
      lvTag(g, 1, () => { for (const [sd, s] of [[1, s1], [-1, s2]]) { const o = s - .4, [wx, wz] = world(pp[0] * o * sd, pp[1] * o * sd), yy = hAt(wx, wz) - y0; M(new THREE.BoxGeometry(.5, 1.1, 60).rotateY(-Math.atan2(ax[1], ax[0]) + Math.PI / 2).translate(pp[0] * o * sd, yy + .55, pp[1] * o * sd), slab); } });
      for (let lv = 0; lv <= 2; lv++) if (BX[lv].length) { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lv === 0 ? dk : pil, BX[lv].length); BX[lv].forEach((m, k) => I.setMatrixAt(k, m)); I.userData.lv = lv; I.castShadow = true; g.add(I); }
      g.userData.top = 40; return g;
    },
    birhakeim(mk) {
      // Pont de Bir-Hakeim (1905): unten die Straßenbrücke auf grünen Stahlbögen mit durchbrochenen Zwickeln und Steinpfeilern,
      // darüber in der Mitte der Métro-Viadukt auf Paaren gusseiserner Säulen mit Laternen; auf der Schwaneninsel der steinerne Bogenbau
      // und das Reiterstandbild „La France renaissante“. Achse: lokal x von Ufer zu Ufer (±120 m), Insel bei x = 0
      const g = new THREE.Group(), steel = new THREE.MeshLambertMaterial({ color: "#5D6B5C", emissive: C("#FFD58A"), emissiveIntensity: 0 }), stone = new THREE.MeshLambertMaterial({ color: "#D8CCB4", map: scTex().wall, emissive: C("#FFE2B0"), emissiveIntensity: 0 });
      const dkS = L("#3E463E"), rail = L("#6E6A62"), bronze = L("#3F5E4E"), lampG = new THREE.MeshBasicMaterial({ color: "#FFE6A8" }); stone.userData.tri = 3; glowing.push([steel, .35], [stone, .45]);
      const M = (geo, m = steel) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      const BX = [[], [], []], bx = (lv, a, b2, t, m = 0) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b2), d = B.clone().sub(A), l = d.length(); BX[lv].push([new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(t, l, t)), m]); };
      const y0 = hAt(mk.x, mk.z), cr = Math.cos(mk.rot || 0), sr = Math.sin(mk.rot || 0), deckAt = x => { const wx = mk.x + x * cr, wz = mk.z - x * sr; return hAt(wx, wz) - y0; };
      const wl = (WL != null ? WL : y0 - 8) - y0, piers = [-120, -83, -46, -10, 10, 46, 83, 120];
      // Steinpfeiler mit spitzen Vorköpfen
      for (const px of piers) { const top = deckAt(px) - 1.4, h = top - wl + 2; if (h < 1) continue; M(new THREE.BoxGeometry(Math.abs(px) === 120 ? 6 : 4.2, h, 26).translate(px, wl - 2 + h / 2, 0), stone);
        for (const sd of [-1, 1]) M(new THREE.CylinderGeometry(2.1, 2.1, h, 4).rotateY(Math.PI / 4).scale(1, 1, 1.4).translate(px, wl - 2 + h / 2, sd * 13.2), stone); }
      // Bögen unter der Fahrbahn: je Feld vier Bogenrippen quer verteilt, darüber Zwickelpfosten bis zum Längsträger
      for (let k = 0; k + 1 < piers.length; k++) { const xa = piers[k] + 2.1, xb = piers[k + 1] - 2.1; if (xa > -11 && xb < 11) continue;
        for (const z of [-12.6, -4.5, 4.5, 12.6]) { const edge = Math.abs(z) > 12, pts = [];
          for (let i = 0; i <= 16; i++) { const t = i / 16, x = xa + (xb - xa) * t, dk = deckAt(x); pts.push([x, Math.min(dk - 1.6, wl + 1.5 + (deckAt((xa + xb) / 2) - 2.2 - wl - 1.5) * Math.sin(Math.PI * t)), z]); }
          for (let i = 0; i < 16; i++) bx(edge ? 0 : 1, pts[i], pts[i + 1], edge ? .9 : .7);
          if (edge) for (let i = 1; i < 16; i++) { const [x, y] = pts[i], dk = deckAt(x) - 1.2; if (dk - y > .6) { bx(1, [x, y, z], [x, dk, z], .3); if (i % 2 && i < 15) bx(2, [x, y, z], [pts[i + 1][0], deckAt(pts[i + 1][0]) - 1.2, z], .18); } } } }
      // Längsträger und Geländer an beiden Außenseiten, Laternen
      for (let x = -120; x < 120; x += 4) { const x2 = x + 4, a = deckAt(x), b2 = deckAt(x2);
        for (const sd of [-1, 1]) { bx(0, [x, a - .7, sd * 13.4], [x2, b2 - .7, sd * 13.4], 1.3); bx(1, [x, a + 1.05, sd * 13.6], [x2, b2 + 1.05, sd * 13.6], .12);
          for (let q = 0; q < 4; q++) bx(2, [x + q, a + (b2 - a) * q / 4, sd * 13.6], [x + q, a + (b2 - a) * q / 4 + 1.05, sd * 13.6], .07); } }
      // Métro-Viadukt: Säulenpaare alle 6 m, Kapitelle, Längsträger, Fahrbahnplatte, Geländer, Gleise; die Säulen tragen Laternen
      const VH = 7.4, colGeo = new THREE.CylinderGeometry(.32, .38, 1, 8), cols = [];
      for (let x = -117; x <= 117; x += 6) { if (Math.abs(x) < 12) continue; const d = deckAt(x);
        for (const z of [-3.2, 3.2]) { cols.push([x, d, z]); lvTag(g, 1, () => { M(new THREE.BoxGeometry(1, .5, 1).translate(x, d + VH - .7, z), dkS); M(new THREE.BoxGeometry(.9, .35, .9).translate(x, d + .2, z), dkS); });
          lvTag(g, 2, () => { M(new THREE.SphereGeometry(.28, 8, 6).translate(x, d + 4.2, z + (z > 0 ? .5 : -.5)), lampG); M(new THREE.BoxGeometry(.08, .08, .5).translate(x, d + 4.5, z + (z > 0 ? .3 : -.3)), dkS); }); } }
      { const I = new THREE.InstancedMesh(colGeo, steel, cols.length); cols.forEach(([x, d, z], k) => { _m.compose(_v.set(x, d + VH / 2, z), _q.identity(), _s.set(1, VH, 1)); I.setMatrixAt(k, _m); }); I.castShadow = true; g.add(I); }
      for (let x = -120; x < 120; x += 6) { const x2 = Math.min(120, x + 6), a = deckAt(x) + VH, b2 = deckAt(x2) + VH;
        for (const sd of [-1, 1]) { bx(0, [x, a + .3, sd * 3.9], [x2, b2 + .3, sd * 3.9], 1.1); bx(1, [x, a + 1.55, sd * 3.95], [x2, b2 + 1.55, sd * 3.95], .14);
          for (let q = 0; q < 6; q++) bx(2, [x + q, a + .9 + (b2 - a) * q / 6, sd * 3.95], [x + q, a + 1.55 + (b2 - a) * q / 6, sd * 3.95], .08);
          lvTag(g, 1, () => { const cx = (x + x2) / 2, cy = (a + b2) / 2; M(new THREE.TorusGeometry(1.55, .12, 4, 12, Math.PI).rotateY(0).translate(cx, cy - 1.05, sd * 3.9), steel); }); }
        M(new THREE.BoxGeometry(x2 - x, .5, 6.5).translate((x + x2) / 2, (a + b2) / 2 + .75, 0).rotateZ(0), dkS);
        for (const z of [-2.1, -.7, .7, 2.1]) bx(2, [x, a + 1.08, z], [x2, b2 + 1.08, z], .12, 1); }
      // Steinerner Bogenbau auf der Insel unter dem Viadukt
      { const d = deckAt(0); for (const sx of [-1, 1]) M(new THREE.BoxGeometry(5, VH + 1.6, 9).translate(sx * 7.5, d + (VH + 1.6) / 2, 0), stone);
        M(new THREE.BoxGeometry(20, 2.2, 9).translate(0, d + VH + 1.9, 0), stone); M(new THREE.BoxGeometry(20.6, .5, 9.6).translate(0, d + VH + 3.2, 0), stone);
        M(new THREE.TorusGeometry(5, .7, 6, 24, Math.PI).translate(0, d + VH - 2.4, 4.4), stone); M(new THREE.TorusGeometry(5, .7, 6, 24, Math.PI).translate(0, d + VH - 2.4, -4.4), stone);
        for (const sd of [-1, 1]) lvTag(g, 2, () => { M(new THREE.CylinderGeometry(.3, .4, 3, 6).translate(sd * 7.5, d + VH + 4.9, 0), bronze); M(new THREE.SphereGeometry(.3, 8, 6).translate(sd * 7.5, d + VH + 6.6, 0), bronze); }); }
      // Reiterstandbild „La France renaissante“ an der Inselspitze flussaufwärts
      { const d = deckAt(0), z = 15.5; M(new THREE.BoxGeometry(3.4, 6, 3).translate(0, d - 2.6, z), stone);
        lvTag(g, 1, () => { const h = new THREE.Group(); h.position.set(0, d + .4, z); h.rotation.y = Math.PI / 2; h.userData.lv = 1; g.add(h);
          [[new THREE.BoxGeometry(.9, 1, 2.4).translate(0, 1.4, 0)], [new THREE.BoxGeometry(.55, 1.1, .55).rotateX(-.6).translate(0, 2.2, 1.1)], [new THREE.BoxGeometry(.45, .45, .9).translate(0, 2.6, 1.6)], [new THREE.CylinderGeometry(.28, .35, 1.2, 6).translate(0, 2.4, -.1)], [new THREE.SphereGeometry(.24, 6, 5).translate(0, 3.2, -.1)],
           [new THREE.BoxGeometry(.12, 1.8, .12).rotateX(-.4).translate(.25, 3.6, .3)], ...[[-.3, .9], [.3, .9], [-.3, -.9], [.3, -.9]].map(([lx, lz]) => [new THREE.BoxGeometry(.18, 1, .18).translate(lx, .45, lz)])].forEach(([geo]) => { const o = new THREE.Mesh(geo, bronze); o.castShadow = true; h.add(o); }); }); }
      for (let lv = 0; lv <= 2; lv++) { for (const mi of [0, 1]) { const list = BX[lv].filter(e => e[1] === mi); if (!list.length) continue;
        const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mi ? rail : (lv === 2 ? dkS : steel), list.length); list.forEach(([m], k) => I.setMatrixAt(k, m)); I.userData.lv = lv; I.castShadow = lv < 2; g.add(I); } }
      g.userData.top = 22; return g;
    },
    bouquinistes(mk) {
      // grüne Bücherkästen der Bouquinistes auf der Ufermauer, aufgeklappt mit bunten Büchern
      const g = new THREE.Group(), gr = L("#2F5A45"), bk = ["#C8102E", "#F4D35E", "#2E86AB", "#F6F1E6", "#6B4226"].map(L);
      for (let k = 0; k < 14; k++) { const x = (k - 6.5) * 2.4, b = new THREE.Mesh(new THREE.BoxGeometry(2, .7, .9).translate(x, 1.35, 0), gr); b.castShadow = true; g.add(b);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(2, .05, .9).translate(0, .45, 0), gr); lid.position.set(x, 1.7, -.45); lid.rotation.x = -1.2; g.add(lid);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, .7).translate(x, 1.76, 0), bk[k % 5])); }
      g.userData.top = 6; return g;
    },
    eiffel() {
      // Eiffelturm (330 m) als Gitterwerk: vier Beine bis zur zweiten Etage, darüber der Schaft bis zur Spitze, Bögen zwischen den Beinen, drei Plattformen
      const g = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: "#86705A", emissive: C("#FFB547"), emissiveIntensity: 0 }), glassE = new THREE.MeshLambertMaterial({ color: "#8FA3AE", emissive: C("#FFD58A"), emissiveIntensity: 0 }), stoneE = L("#CFC3AC"); glowing.push([iron, 1.1, 1], [glassE, .9]);
      const mats = [], mats1 = [], mats2 = [], A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      const bar = (a, b, t, lv = 0) => { A.set(...a); B.set(...b); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); [mats, mats1, mats2][lv].push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      const lerp3 = (y, pts) => { for (let k = 1; k < pts.length; k++) if (y <= pts[k][0]) { const [y0, v0] = pts[k - 1], [y1, v1] = pts[k], t = (y - y0) / (y1 - y0); return v0 + (v1 - v0) * (t * t * .35 + t * .65); } return pts.at(-1)[1]; };
      const cAt = y => lerp3(y, [[0, 50], [57, 28], [115, 13]]), wAt = y => lerp3(y, [[0, 12.5], [57, 8], [115, 6]]);
      const legLv = []; for (let y = 0; y <= 115.01; y += 115 / 16) legLv.push(y);
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const corners = y => { const c = cAt(y), w = wAt(y); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [sx * c + a * w, y, sz * c + b * w]); };
        for (let k = 0; k + 1 < legLv.length; k++) { const P = corners(legLv[k]), Q = corners(legLv[k + 1]);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; bar(P[i], Q[i], 1.1); bar(P[i], Q[j], .45); bar(P[j], Q[i], .45); bar(Q[i], Q[j], .4);
            const mid = (u, v, t) => u.map((e, n) => e + (v[n] - e) * t), Pm = mid(P[i], P[j], .5), Qm = mid(Q[i], Q[j], .5), Cm = mid(mid(P[i], Q[i], .5), mid(P[j], Q[j], .5), .5);
            bar(Pm, Qm, .3, 1); bar(mid(P[i], Q[i], .5), mid(P[j], Q[j], .5), .25, 1);
            for (const [u, v] of [[P[i], Qm], [Pm, Q[i]], [Pm, Q[j]], [P[j], Qm]]) bar(mid(u, v, .5), Cm, .14, 2); } } }
      const sAt = y => 5 + 14 * Math.pow((276 - y) / 161, 1.6), shaft = []; for (let y = 115; y <= 276.01; y += 161 / 20) shaft.push(y);
      for (let k = 0; k + 1 < shaft.length; k++) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * sAt(shaft[k]), shaft[k], b * sAt(shaft[k])]), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * sAt(shaft[k + 1]), shaft[k + 1], b * sAt(shaft[k + 1])]);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; bar(P[i], Q[i], 1); bar(P[i], Q[j], .4); bar(P[j], Q[i], .4); bar(Q[i], Q[j], .35);
          const mid = (u, v, t) => u.map((e, n) => e + (v[n] - e) * t); bar(mid(P[i], P[j], .5), mid(Q[i], Q[j], .5), .22, 1); } }
      for (let f = 0; f < 4; f++) { const rot = f * Math.PI / 2, pts = []; for (let k = 0; k <= 16; k++) { const th = k / 16 * Math.PI, x = 38 * Math.cos(th), y = 22 + 29 * Math.sin(th), z = -(cAt(y) + wAt(y)) * .98; pts.push([x * Math.cos(rot) - z * Math.sin(rot), y, x * Math.sin(rot) + z * Math.cos(rot)]); }
        for (let k = 0; k < 16; k++) { bar(pts[k], pts[k + 1], .9); if (k % 2 === 0) { const t = pts[k]; bar(t, [t[0] * .985, Math.max(22, t[1] - 3.5), t[2] * .985], .3, 1); } } }
      const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), iron, mats.length); mats.forEach((m, k) => I.setMatrixAt(k, m)); I.castShadow = true; g.add(I);
      const M = (geo, m = iron, lv = 0) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; if (lv) o.userData.lv = lv; g.add(o); return o; };
      const ring = (y, half, w, h, m = iron, lv = 0) => { for (const [a, b2] of [[0, 1], [1, 0]]) for (const sd of [-1, 1]) M(new THREE.BoxGeometry(a ? half * 2 + w : w, h, b2 ? half * 2 + w : w).translate(a ? 0 : sd * half, y, b2 ? 0 : sd * half), m, lv); };
      // Steinsockel unter den vier Füßen
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) M(new THREE.BoxGeometry(26, 2.4, 26).translate(sx * 50, 1.2, sz * 50), stoneE);
      // 1. Etage (57 m): Plattform als Ring, Fries mit kleinen Bögen außen, verglaste Pavillons, Geländer
      ring(55.2, 31, 12, 1.4); ring(58.8, 31.6, 11, 3, glassE); ring(60.6, 32.2, 12.6, .5);
      lvTag(g, 1, () => { for (const sd of [-1, 1]) for (let k = -18; k <= 18; k++) { const o = k * 2.05; for (const [x, z] of [[o, sd * 37.6], [sd * 37.6, o]]) M(new THREE.TorusGeometry(.8, .16, 3, 8, Math.PI).rotateY(x === o ? 0 : Math.PI / 2).translate(x, 56.2, z)); } });
      lvTag(g, 2, () => { for (const sd of [-1, 1]) for (let k = -37; k <= 37; k += 1.2) for (const [x, z] of [[k, sd * 38.2], [sd * 38.2, k]]) bar([x, 60.8, z], [x, 62, z], .1, 2); });
      // 2. Etage (115 m): Plattform, verglaste Halle in der Mitte, Galerie mit Geländer
      M(new THREE.BoxGeometry(42, 1.6, 42).translate(0, 114.4, 0)); M(new THREE.BoxGeometry(30, 4, 30).translate(0, 117.2, 0), glassE); M(new THREE.BoxGeometry(31, .5, 31).translate(0, 119.4, 0));
      M(new THREE.BoxGeometry(20, 3, 20).translate(0, 121.1, 0), glassE); M(new THREE.BoxGeometry(21, .4, 21).translate(0, 122.8, 0));
      lvTag(g, 2, () => { for (let k = -20.5; k <= 20.5; k += 1.1) for (const [x, z] of [[k, 20.8], [k, -20.8], [20.8, k], [-20.8, k]]) bar([x, 115.2, z], [x, 116.4, z], .1, 2); });
      // Spitze (276 m): Glas-Kabine, Aussichtsplattform mit Geländer, darüber Laterne, Leuchtfeuer und schlanke Antennen
      M(new THREE.BoxGeometry(17, 1.2, 17).translate(0, 274.6, 0)); M(new THREE.BoxGeometry(12, 4, 12).translate(0, 277.4, 0), glassE); M(new THREE.BoxGeometry(14, .8, 14).translate(0, 279.8, 0));
      M(new THREE.BoxGeometry(9, 3.2, 9).translate(0, 281.8, 0)); M(new THREE.BoxGeometry(10.4, .5, 10.4).translate(0, 283.6, 0));
      M(new THREE.CylinderGeometry(2.6, 3.4, 5, 8).translate(0, 286.4, 0)); M(new THREE.CylinderGeometry(1.4, 2.4, 4, 8).translate(0, 290.8, 0)); M(new THREE.SphereGeometry(1.6, 10, 8).translate(0, 293.5, 0), glassE);
      M(new THREE.CylinderGeometry(.35, .7, 18, 6).translate(0, 304, 0)); M(new THREE.CylinderGeometry(.18, .3, 16, 6).translate(0, 321, 0));
      lvTag(g, 1, () => { for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2]]) M(new THREE.CylinderGeometry(.12, .12, 10, 4).translate(dx, 300, dz)); for (let k = 0; k < 3; k++) M(new THREE.BoxGeometry(2.2, .8, 2.2).translate(0, 299 + k * 5, 0)); });
      lvTag(g, 2, () => { for (let k = -8; k <= 8; k += .9) for (const [x, z] of [[k, 8.4], [k, -8.4], [8.4, k], [-8.4, k]]) bar([x, 275.2, z], [x, 276.4, z], .08, 2); });
      for (const [lv, list] of [[1, mats1], [2, mats2]]) if (list.length) { const J = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), iron, list.length); list.forEach((m, k) => J.setMatrixAt(k, m)); J.userData.lv = lv; g.add(J); }
      g.userData.top = 330; return g;
    },
    sacrecoeur() {
      // Nachbau nach Fotos in echten Maßen (Süden = +z): Sockel mit Terrasse, Vorhalle mit drei Bögen, Mittelbau mit Fenstern, Christus-Nische und Giebel zwischen zwei Türmchen,
      // Seitenteile mit Rosen im Bogen, Satteldächer, Vierungsturm mit zweistöckigem Tambour (Fenster + Säulengang), eiförmige Hauptkuppel mit Schuppen und Säulen-Laterne,
      // vier kleine Kuppeln, Apsis mit gestuftem Dach und Kapellenkranz (zwei Fensterreihen), Glockenturm im Norden mit Blendbögen, Glockenstube und Haube
      const T = scTex(), g = new THREE.Group(), M = (geo, mat = wall) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      const tex = (c, map, tri) => { const m = new THREE.MeshLambertMaterial({ color: c, map, emissive: C("#FFE9C2"), emissiveIntensity: 0 }); if (tri) m.userData.tri = tri; return m; };
      const wall = tex("#F7F2E7", T.wall, 4.8), base = tex("#E4DBC9", T.wall, 4.8), roofT = tex("#E6E0D3", T.slab, 3.2), scaleB = tex("#F2EDE2", T.scaleB), scaleS = tex("#F2EDE2", T.scaleS);
      const roofM = tex("#ECE6DA"), deep = L("#2F2C29"), blind = L("#B9B09F"), shade = L("#DCD4C4"), bronze = L("#4E7A64");
      glowing.push([wall, .55], [base, .45], [roofT, .4], [scaleB, .5], [scaleS, .5], [roofM, .5]);
      const bars = [], bars1 = [], dents = [], cols = [], arches = [], up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
      const bar = (a, b2, t, lv = 2) => { A.set(...a); B.set(...b2); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); (lv === 1 ? bars1 : bars).push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      // Eiform mit leichter Spitze als Drehkörper; UV läuft rundherum (u) und nach oben (v) für das Schuppenmuster
      const prof = (r, h, t) => [Math.max(.01, r * Math.pow(Math.max(0, 1 - Math.pow(t, 2.1)), .55) * (1 - .06 * t)), h * t];
      const domeGeo = (r, h, n = 32) => { const pts = []; for (let k = 0; k <= 18; k++) pts.push(new THREE.Vector2(...prof(r, h, k / 18))); return new THREE.LatheGeometry(pts, n); };
      const ring = (x, z, r, n, f) => { for (let k = 0; k < n; k++) { const a = (k + .5) / n * Math.PI * 2; f(x + Math.cos(a) * r, z + Math.sin(a) * r, -a + Math.PI / 2, a); } };
      const cross = (x, y, z, s = 1) => { M(new THREE.BoxGeometry(.3 * s, 3 * s, .3 * s).translate(x, y + 1.5 * s, z), bronze); M(new THREE.BoxGeometry(1.5 * s, .3 * s, .3 * s).translate(x, y + 2.1 * s, z), bronze); };
      const lantern = (x, y, z, r, h, n, mat) => {                     // Laterne: Säulenkranz, Gesims, kleine Kuppel, Spitze, Kugel, Kreuz
        M(new THREE.CylinderGeometry(r * 1.15, r * 1.2, h * .12, 16).translate(x, y + h * .06, z)); M(new THREE.CylinderGeometry(r * .78, r * .78, h * .62, 16).translate(x, y + h * .43, z), blind);
        ring(x, z, r, n, (cx, cz) => cols.push([cx, y + h * .12, cz, r * .07, h * .62, 1])); M(new THREE.CylinderGeometry(r * 1.18, r * 1.05, h * .1, 16).translate(x, y + h * .79, z));
        M(domeGeo(r * 1.05, h * .5, 16).translate(x, y + h * .84, z), mat); M(new THREE.ConeGeometry(r * .22, h * .55, 8).translate(x, y + h * 1.55, z), roofM);
        M(new THREE.SphereGeometry(r * .2, 8, 6).translate(x, y + h * 1.85, z), roofM); cross(x, y + h * 1.9, z, r / 2.4); };
      // Tambour: Wand, Bogenfenster mit Pilastern, Gesims mit Konsolen
      const drum = (x, y, z, r, h, n, ww) => { M(new THREE.CylinderGeometry(r, r, h, 40).translate(x, y + h / 2, z)); M(new THREE.CylinderGeometry(r * 1.06, r * 1.08, h * .1, 40).translate(x, y + h * .05, z));
        ring(x, z, r + .03, n, (cx, cz, ry) => arches.push([cx, y + h * .78, cz, ry, ww, h * .62]));
        lvTag(g, 1, () => ring(x, z, r + .2, n, (cx, cz, ry, a) => { const da = Math.PI / n; M(new THREE.BoxGeometry(ww * .4, h * .82, .5).rotateY(-(a + da) + Math.PI / 2).translate(x + Math.cos(a + da) * (r + .2), y + h * .52, z + Math.sin(a + da) * (r + .2))); }));
        M(new THREE.CylinderGeometry(r * 1.09, r * 1.04, h * .08, 40).translate(x, y + h * .96, z), shade); ring(x, z, r + .02, Math.round(r * 6), (cx, cz, ry) => dents.push([cx, y + h * .92, cz, ry, Math.max(.35, r * .045)])); };
      // Türmchen mit Mini-Kuppel und Spitze
      const turret = (x, z, y0, h, r = 1.2) => { M(new THREE.CylinderGeometry(r, r * 1.08, h, 12).translate(x, y0 + h / 2, z)); M(new THREE.CylinderGeometry(r * 1.25, r * 1.25, .45, 12).translate(x, y0 + h, z), shade);
        M(domeGeo(r * 1.05, r * 1.9, 12).translate(x, y0 + h + .2, z), scaleS); lvTag(g, 1, () => { ring(x, z, r + .02, 4, (cx, cz, ry) => arches.push([cx, y0 + h - 1.2, cz, ry, r * .55, r * 1.6]));
          M(new THREE.ConeGeometry(r * .2, r * 1.6, 6).translate(x, y0 + h + r * 2.7, z), roofM); }); };
      // Satteldach als Prisma (längs z oder längs x) mit First
      const gable = (w, rh, d, x, y, z, alongX) => { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]);
        const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); if (alongX) geo.rotateY(Math.PI / 2); M(geo.translate(x, y, z), roofT);
        M(new THREE.BoxGeometry(alongX ? d - .1 : .7, .5, alongX ? .7 : d - .1).translate(x, y + rh, z), roofM); };   // First etwas kürzer als das Dach: keine deckungsgleichen Stirnflächen
      // Baukörper mit Sockelband, Gurtgesims, Konsolenfries, Dachgesims und Lisenen
      const body = (w, h, d, x, z) => { M(new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z)); M(new THREE.BoxGeometry(w + 1, 2, d + 1).translate(x, 1, z), base);
        M(new THREE.BoxGeometry(w + .8, .6, d + .8).translate(x, h * .58, z), shade); M(new THREE.BoxGeometry(w + 1.6, 1.2, d + 1.6).translate(x, h + .4, z)); M(new THREE.BoxGeometry(w + .6, 1.6, d + .6).translate(x, h + 1.6, z), shade);
        for (let k = -d / 2 + 1; k <= d / 2 - 1; k += 1.5) for (const sx of [-1, 1]) dents.push([x + sx * (w / 2 + .1), h - .3, z + k, Math.PI / 2, .5]);
        for (let k = -w / 2 + 1; k <= w / 2 - 1; k += 1.5) for (const sz of [-1, 1]) dents.push([x + k, h - .3, z + sz * (d / 2 + .1), 0, .5]);
        lvTag(g, 1, () => { for (let k = -d / 2 + 3; k <= d / 2 - 2; k += 6) for (const sx of [-1, 1]) M(new THREE.BoxGeometry(.6, h - 2, 1.4).translate(x + sx * (w / 2 + .3), h / 2 + 1, z + k));
          for (let k = -w / 2 + 3; k <= w / 2 - 2; k += 6) for (const sz of [-1, 1]) M(new THREE.BoxGeometry(1.4, h - 2, .6).translate(x + k, h / 2 + 1, z + sz * (d / 2 + .3))); }); };

      // ---- Sockel mit Terrasse und Brüstung (verdeckt das Gelände unter dem Bau, steht auf Vorplatzhöhe)
      M(new THREE.BoxGeometry(64, 14, 112).translate(0, -7.08, -6), base); M(new THREE.BoxGeometry(65, .7, 113).translate(0, -.35, -6), L("#EDE6D8"));
      for (let x = -31; x <= 31; x += .55) bar([x, 0, 50], [x, .85, 50], .16); for (let z = -61; z <= 49; z += .55) for (const sx of [-1, 1]) bar([sx * 32, 0, z], [sx * 32, .85, z], .16);
      M(new THREE.BoxGeometry(64, .22, .5).translate(0, .95, 50)); for (const sx of [-1, 1]) M(new THREE.BoxGeometry(.5, .22, 111).translate(sx * 32, .95, -6));

      // ---- Schiff und Querhaus mit Satteldächern
      body(30, 24, 62, 0, -2); body(52, 22, 24, 0, -4);
      gable(30.4, 7, 60, 0, 26.4, -2, false); gable(24.4, 6.2, 51.5, 0, 24.4, -4, true);
      for (const sx of [-1, 1]) { for (let z = -26; z <= 22; z += 6) if (Math.abs(z + 4) > 13) arches.push([sx * 15.05, 18.5, z, Math.PI / 2, 2.2, 7], [sx * 15.05, 9, z, Math.PI / 2, 1.4, 4]); for (const z of [-12, -4, 4]) arches.push([sx * 26.05, 15, z, Math.PI / 2, 2.6, 8]); }
      for (const x of [-20, -12, 12, 20]) arches.push([x, 15, 8.05, 0, 2.6, 8], [x, 15, -16.05, Math.PI, 2.6, 8]);
      for (const sx of [-1, 1]) arches.push([sx * 26.05, 20.5, -4, Math.PI / 2, 1.2, 1.2]);
      for (const [x, z] of [[-26, 8], [26, 8], [-26, -16], [26, -16], [-15, -33], [15, -33]]) turret(x, z, 0, 27.5, 1.15);

      // ---- Vierung: quadratischer Unterbau, Tambour mit 16 Fenstern, Säulengang, Hauptkuppel mit Schuppen, Laterne (Kreuz bei ~86 m)
      const DX = 0, DZ = -4;
      M(new THREE.BoxGeometry(24, 5, 24).translate(DX, 28.5, DZ)); M(new THREE.BoxGeometry(25, .9, 25).translate(DX, 31.2, DZ), shade);
      for (let k = -11; k <= 11; k += 1.5) for (const [sx, sz] of [[k, 12.1], [k, -12.1]]) dents.push([DX + sx, 30.6, DZ + sz, 0, .45]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) turret(DX + sx * 11.2, DZ + sz * 11.2, 26, 8, 1);
      drum(DX, 31.6, DZ, 11.2, 12, 16, 2.4);
      M(new THREE.CylinderGeometry(10.4, 10.4, 5, 40).translate(DX, 46.1, DZ), blind);                                                          // Säulengang
      M(new THREE.CylinderGeometry(11.4, 11.6, .6, 40).translate(DX, 43.9, DZ));
      ring(DX, DZ, 10.95, 32, (cx, cz) => cols.push([cx, 44.2, cz, .2, 3.7, 1]));
      ring(DX, DZ, 10.95, 32, (cx, cz, ry, a) => { const d2 = Math.PI / 32; arches.push([DX + Math.cos(a + d2) * 10.45, 47.4, DZ + Math.sin(a + d2) * 10.45, -(a + d2) + Math.PI / 2, .85, 3.2]); });
      M(new THREE.CylinderGeometry(11.6, 11.3, 1.1, 40).translate(DX, 48.6, DZ)); M(new THREE.CylinderGeometry(11, 11.3, .5, 40).translate(DX, 49.4, DZ), shade);
      ring(DX, DZ, 11.45, 64, (cx, cz, ry) => dents.push([cx, 48.1, cz, ry, .35]));
      M(domeGeo(10.8, 22.5, 48).translate(DX, 49.6, DZ), scaleB);
      lvTag(g, 1, () => { for (const t of [.04]) { const [pr, py] = prof(10.95, 22.5, t); M(new THREE.TorusGeometry(pr, .3, 4, 40).rotateX(Math.PI / 2).translate(DX, 49.6 + py, DZ), shade); } });
      lantern(DX, 70.6, DZ, 2.5, 6.2, 12, scaleS);

      // ---- kleine Kuppeln: Sockel, hoher Tambour mit 8 Fenstern, Schuppenkuppel, Säulen-Laterne
      const small = (x, z, y0) => { M(new THREE.BoxGeometry(9.6, 3.5, 9.6).translate(x, y0 + 1.75, z)); M(new THREE.BoxGeometry(10.2, .6, 10.2).translate(x, y0 + 3.5, z), shade);
        drum(x, y0 + 3.6, z, 4.3, 9, 8, 1.4); M(domeGeo(4.5, 9.5, 28).translate(x, y0 + 12.7, z), scaleS); lantern(x, y0 + 21.6, z, 1.15, 3.4, 6, scaleS); };
      for (const sx of [-1, 1]) { small(sx * 14.4, 24.2, 25.4); M(new THREE.BoxGeometry(5, 25.4, 9.6).translate(sx * 16.9, 12.7, 24.2)); small(sx * 17, -18, 24); }

      // ---- Apsis mit oberer Fensterreihe, Strebepfeilern, Konsolenfries und gestuftem Kegeldach
      const AZ = -33;
      M(new THREE.CylinderGeometry(15, 15, 22, 40, 1, false, Math.PI / 2, Math.PI).translate(0, 11, AZ)); M(new THREE.CylinderGeometry(15.8, 15.8, 1.2, 40, 1, false, Math.PI / 2, Math.PI).translate(0, 22.4, AZ), shade);
      M(new THREE.CylinderGeometry(10, 15.9, 4, 40, 1, false, Math.PI / 2, Math.PI).translate(0, 25, AZ), roofT); M(new THREE.CylinderGeometry(10.4, 10.4, 1.2, 40, 1, false, Math.PI / 2, Math.PI).translate(0, 27.6, AZ));
      M(new THREE.CylinderGeometry(2.5, 10, 6, 40, 1, false, Math.PI / 2, Math.PI).translate(0, 31.2, AZ), roofT);
      for (let k = 0; k < 9; k++) { const a = Math.PI + (k + .5) / 9 * Math.PI; arches.push([Math.cos(a) * 15.05, 20, AZ + Math.sin(a) * 15.05, -a + Math.PI / 2, 1.5, 4.2]); }
      for (let k = 0; k < 40; k++) { const a = Math.PI + (k + .5) / 40 * Math.PI; dents.push([Math.cos(a) * 15.05, 22, AZ + Math.sin(a) * 15.05, -a + Math.PI / 2, .5]); }
      for (let k = 1; k < 8; k++) { const a = Math.PI + k / 8 * Math.PI; bar([Math.cos(a) * 15.9, 23, AZ + Math.sin(a) * 15.9], [Math.cos(a) * 10, 27, AZ + Math.sin(a) * 10], .45, 1); bar([Math.cos(a) * 10, 28.2, AZ + Math.sin(a) * 10], [Math.cos(a) * 2.5, 34.2, AZ + Math.sin(a) * 2.5], .4, 1); }
      lvTag(g, 1, () => { for (let k = 0; k <= 5; k++) { const a = Math.PI + k / 5 * Math.PI, x = Math.cos(a) * 15.6, z = AZ + Math.sin(a) * 15.6; M(new THREE.BoxGeometry(1.4, 21, 1.4).translate(x, 10.5, z)); M(new THREE.ConeGeometry(.9, 2.4, 4).rotateY(Math.PI / 4).translate(x, 22.2, z), roofM); } });
      // Kapellenkranz: fünf runde Kapellen mit zwei Fensterreihen, Gesimsen, Fries und flachem Kegeldach
      for (let k = 0; k < 5; k++) { const a = Math.PI + (k + .5) / 5 * Math.PI, x = Math.cos(a) * 15.5, z = AZ + Math.sin(a) * 15.5;
        M(new THREE.CylinderGeometry(4.4, 4.6, 14, 24).translate(x, 7, z)); M(new THREE.CylinderGeometry(4.75, 4.75, .5, 24).translate(x, 6.2, z), shade); M(new THREE.CylinderGeometry(4.9, 4.9, .8, 24).translate(x, 14.2, z), shade);
        M(new THREE.CylinderGeometry(.6, 4.9, 3.2, 24).translate(x, 16.2, z), roofT); M(new THREE.SphereGeometry(.55, 8, 6).translate(x, 17.9, z), roofM);
        for (let j = 0; j < 20; j++) { const b3 = j / 20 * Math.PI * 2; dents.push([x + Math.cos(b3) * 4.42, 13.7, z + Math.sin(b3) * 4.42, -b3 + Math.PI / 2, .4]); }
        for (const da of [-.85, -.42, 0, .42, .85]) { const aa = a + da; arches.push([x + Math.cos(aa) * 4.42, 12, z + Math.sin(aa) * 4.42, -aa + Math.PI / 2, 1, 3.4]); if (da !== -.42 && da !== .42) arches.push([x + Math.cos(aa) * 4.5, 4.4, z + Math.sin(aa) * 4.5, -aa + Math.PI / 2, 1.2, 3.2]); }
        lvTag(g, 1, () => { for (const da of [-1.07, -.64, -.21, .21, .64, 1.07]) { const aa = a + da; cols.push([x + Math.cos(aa) * 4.55, 7, z + Math.sin(aa) * 4.55, .18, 6.8, 1]); } }); }

      // ---- Vorderseite wie auf den Fotos: schmaler Mittelbau springt vor (Vorhalle mit drei Bögen, darüber Fenster, Christus-Nische, Giebel),
      //      die Seitenflügel mit den Rosen liegen zurück; dazwischen hohe Sockel mit den Reiterstandbildern
      const FZ = 44.5, SZ = 30, HW = 9.6;                                                         // Vorderkante Mittelbau, Seitenflügel, halbe Breite Mittelbau
      M(new THREE.BoxGeometry(HW * 2, 16, FZ - 29).translate(0, 8, (FZ + 29) / 2)); M(new THREE.BoxGeometry(HW * 2 + 1, 1.4, FZ - 28.5).translate(0, 16.4, (FZ + 29) / 2 + .25), shade); M(new THREE.BoxGeometry(HW * 2 + 1, 1.6, FZ - 28.5).translate(0, .8, (FZ + 29) / 2 + .25), base);
      for (let x = -HW + .6; x <= HW - .6; x += 1.4) dents.push([x, 15.6, FZ + .05, 0, .45]);
      for (const x of [-6.2, 0, 6.2]) { M(new THREE.BoxGeometry(4.4, 8.6, 2).translate(x, 5.9, FZ - .4), deep); M(new THREE.CylinderGeometry(2.2, 2.2, 2, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 10.2, FZ - .4), deep);
        M(new THREE.TorusGeometry(2.6, .4, 6, 24, Math.PI).translate(x, 10.2, FZ + .1));
        lvTag(g, 1, () => { M(new THREE.TorusGeometry(2.15, .22, 4, 20, Math.PI).translate(x, 10.2, FZ + .3), shade); M(new THREE.BoxGeometry(3.4, 7, .3).translate(x, 3.5, FZ - 1.3), L("#7A2E2A")); for (let k = 0; k < 3; k++) M(new THREE.BoxGeometry(.18, 8.2, .3).translate(x - 1.4 + k * 1.4, 5.6, FZ + .3), L("#3D3934")); }); }
      lvTag(g, 1, () => { for (const x of [-9.1, -3.1, 3.1, 9.1]) { cols.push([x, 1.6, FZ + .5, .45, 9.6, 1]); M(new THREE.BoxGeometry(1.2, .8, 1.2).translate(x, 11.6, FZ + .5), shade); } });
      for (let x = -HW + .4; x <= HW - .4; x += .5) bar([x, 17.1, FZ - .2], [x, 17.95, FZ - .2], .15); M(new THREE.BoxGeometry(HW * 2, .25, .5).translate(0, 18.1, FZ - .2));
      // Mittelbau oben: drei Fenster (Mitte hoch im Bogenrahmen), Gesims, Christus-Nische, Giebel mit Fialen, zwei Türmchen
      const UZ = 39;                                                                                // Vorderkante oberer Mittelbau
      M(new THREE.BoxGeometry(HW * 2 - 2, 20, UZ - 29).translate(0, 26, (UZ + 29) / 2)); M(new THREE.BoxGeometry(HW * 2 - 1, .8, UZ - 28.4).translate(0, 29.2, (UZ + 29) / 2), shade);
      arches.push([0, 25.5, UZ + .05, 0, 3, 8], [-3.6, 23.6, UZ + .05, 0, 1.6, 5.5], [3.6, 23.6, UZ + .05, 0, 1.6, 5.5]);
      M(new THREE.TorusGeometry(2.2, .35, 5, 20, Math.PI).translate(0, 25.5, UZ + .2)); M(new THREE.TorusGeometry(2.75, .45, 6, 24, Math.PI).translate(0, 34.9, UZ + .5)); M(new THREE.TorusGeometry(2.25, .25, 5, 24, Math.PI).translate(0, 34.9, UZ + .6), shade);
      // Christus-Nische wie am Original: helle Halbrund-Nische mit Kalotte, Statue mit Gewand und segnender Hand, Säulenpaare, Inschriftband
      { M(new THREE.BoxGeometry(3.9, 4.9, .1).translate(0, 32.45, UZ + .05), L("#D2C9B8")); M(new THREE.CircleGeometry(1.95, 20, 0, Math.PI).translate(0, 34.9, UZ + .06), L("#C9BFAD"));
        M(new THREE.BoxGeometry(4.6, .5, 1.6).translate(0, 29.75, UZ + .6), shade); M(new THREE.BoxGeometry(7.4, 1.1, .5).translate(0, 29, UZ + .25), shade);
        lvTag(g, 1, () => { for (let k = 0; k < 9; k++) M(new THREE.BoxGeometry(.42, .5, .1).translate(-3.1 + k * .78, 29, UZ + .52), L("#8A8172")); });
        const fig = L("#F6F2E9"), st = new THREE.Group(); st.position.set(0, 30, UZ + .85); st.scale.setScalar(1.2); g.add(st); const F = (geo, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo.translate(x, y, z), fig); o.castShadow = true; st.add(o); return o; };
        const robe = []; [[.66, 0], [.64, .3], [.55, 1.2], [.5, 2], [.56, 2.5], [.64, 2.82], [.48, 3.02], [.16, 3.15]].forEach(([r, y]) => robe.push(new THREE.Vector2(r, y)));
        F(new THREE.LatheGeometry(robe, 16).scale(1, 1, .62)); F(new THREE.CylinderGeometry(.11, .13, .2, 8), 0, 3.2, 0); F(new THREE.SphereGeometry(.22, 12, 10).scale(.95, 1.1, 1), 0, 3.5, .02);
        F(new THREE.SphereGeometry(.23, 10, 8).scale(1, 1.05, .9), 0, 3.56, -.06); F(new THREE.ConeGeometry(.15, .32, 8).rotateX(Math.PI), 0, 3.28, .12);
        const limb = (a, b2, r) => { const A2 = new THREE.Vector3(...a), B2 = new THREE.Vector3(...b2), d = B2.clone().sub(A2), o = F(new THREE.CylinderGeometry(r * .85, r, d.length(), 8)); o.position.copy(A2).add(B2).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, d.normalize()); };
        limb([.55, 2.85, 0], [.8, 2.4, .2], .17); limb([.8, 2.4, .2], [.72, 3.3, .38], .14); F(new THREE.BoxGeometry(.14, .2, .08), .72, 3.42, .4); F(new THREE.BoxGeometry(.05, .2, .05), .69, 3.6, .4); F(new THREE.BoxGeometry(.05, .2, .05), .75, 3.6, .4);                  // rechte Hand segnend erhoben
        limb([-.55, 2.85, 0], [-.62, 2.2, .22], .17); limb([-.62, 2.2, .22], [-.08, 2.55, .42], .14); F(new THREE.SphereGeometry(.08, 6, 5), .02, 2.6, .42);           // linke Hand an der Brust
        lvTag(st, 1, () => { for (const [x, z] of [[-.25, .37], [0, .4], [.22, .38], [-.4, .2], [.4, .22]]) F(new THREE.CylinderGeometry(.035, .06, 1.8, 5), x, .95, z); F(new THREE.BoxGeometry(1.1, .14, .5).rotateZ(-.5), -.05, 2.2, .33); F(new THREE.BoxGeometry(1.2, .14, .45).rotateZ(.35), .05, 1.35, .36); });
        F(new THREE.LatheGeometry([[.7, .9], [.62, 1.8], [.6, 2.6], [.66, 2.86], [.5, 3.05]].map(([r, y]) => new THREE.Vector2(r, y)), 14, Math.PI * .55, Math.PI * .9).scale(1.02, 1, .7));     // Mantel über Schultern und Rücken
        F(new THREE.BoxGeometry(1.5, .25, 1.1), 0, -.12, 0); }
      const ped = new THREE.Shape([new THREE.Vector2(-HW + .6, 0), new THREE.Vector2(HW - .6, 0), new THREE.Vector2(0, 6.5)]);
      M(new THREE.ExtrudeGeometry(ped, { depth: UZ - 28.6, bevelEnabled: false }).translate(0, 36, 29)); M(new THREE.BoxGeometry(HW * 2, .8, UZ - 28.1).translate(0, 36, (UZ + 29) / 2 + .05), shade);
      lvTag(g, 1, () => {  for (const sx of [-1, 1]) { for (const dx of [2.35, 3.0]) { cols.push([sx * dx, 30.1, UZ + .5, .24, 4.4, 1]); } M(new THREE.BoxGeometry(1.4, .45, .9).translate(sx * 2.68, 34.7, UZ + .5), shade); M(new THREE.BoxGeometry(1.4, .3, .9).translate(sx * 2.68, 30.15, UZ + .5), shade); cols.push([sx * 1.9, 19, UZ, .3, 6.5, 1]); }
        for (const [sx, s] of [[-1, 1], [1, -1]]) M(new THREE.BoxGeometry(11, .5, 1).rotateZ(s * Math.atan2(6.5, 9)).translate(sx * 4.5, 39.4, UZ + .1), shade);
        for (const [px, py] of [[-9, 36.4], [9, 36.4], [0, 42.4]]) { M(new THREE.BoxGeometry(1, 1.6, 1).translate(px, py + .8, UZ - 2)); M(new THREE.ConeGeometry(.7, 2.2, 4).rotateY(Math.PI / 4).translate(px, py + 2.7, UZ - 2), roofM); }
        M(new THREE.CylinderGeometry(1.1, 1.1, .4, 16).rotateX(Math.PI / 2).translate(0, 38.6, UZ + .4), deep); });
      for (const sx of [-1, 1]) turret(sx * (HW - .4), UZ + .2, 16, 25, 1.3);
      // zurückliegende Seitenflügel: tiefe Bogennische mit großer Rose (Maßwerk aus Kreisen), drei kleine Fenster, Ecktürmchen
      const rose = (x, y, z, r) => { M(new THREE.CylinderGeometry(r, r, .4, 32).rotateX(Math.PI / 2).translate(x, y, z), deep); M(new THREE.TorusGeometry(r + .15, .32, 6, 36).translate(x, y, z + .15));
        M(new THREE.TorusGeometry(r * .3, .16, 5, 20).translate(x, y, z + .2)); M(new THREE.CylinderGeometry(r * .12, r * .12, .3, 12).rotateX(Math.PI / 2).translate(x, y, z + .2));
        lvTag(g, 1, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.TorusGeometry(r * .27, .12, 4, 16).translate(x + Math.cos(a) * r * .6, y + Math.sin(a) * r * .6, z + .2));
          M(new THREE.BoxGeometry(.14, r * .28, .2).rotateZ(a - Math.PI / 2).translate(x + Math.cos(a) * r * .32 / .9 * .6, y + Math.sin(a) * r * .32 / .9 * .6, z + .2)); }
          for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * Math.PI * 2; M(new THREE.TorusGeometry(r * .09, .08, 4, 10).translate(x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9, z + .2)); } }); };
      for (const sx of [-1, 1]) { const X = sx * 14.6, W2 = 9.6;
        M(new THREE.BoxGeometry(W2, 30, 4).translate(X, 15, SZ - 2)); M(new THREE.BoxGeometry(W2 + .6, .8, 4.6).translate(X, 30.4, SZ - 2), shade); M(new THREE.BoxGeometry(W2 + .6, 1.6, 4.6).translate(X, .8, SZ - 2), base);
        for (let k = -4.2; k <= 4.2; k += 1.2) dents.push([X + k, 30, SZ + .05, 0, .4]);
        M(new THREE.BoxGeometry(W2 - 2.4, 13.5, .6).translate(X, 22.3, SZ - .22), blind);                                    // Nischenrückwand
        for (const dx of [-1, 1]) M(new THREE.BoxGeometry(1.2, 13.5, 1).translate(X + dx * (W2 / 2 - .6), 22.3, SZ + .2));      // Nischenpfeiler
        M(new THREE.TorusGeometry(3.6, .55, 6, 24, Math.PI).translate(X, 29, SZ + .2)); M(new THREE.TorusGeometry(3.05, .3, 5, 24, Math.PI).translate(X, 29, SZ + .3), shade);
        rose(X, 23.2, SZ - .05, 3); for (const dx of [-2, 0, 2]) arches.push([X + dx, 18.4, SZ - .05, 0, 1.1, 2.6]);
        M(new THREE.BoxGeometry(W2 - 1.2, .5, .8).translate(X, 16.2, SZ + .2), shade);
        arches.push([X, 10, SZ + .05, 0, 2.4, 6]); for (let k = -4.2; k <= 4.2; k += 1.4) dents.push([X + k, 14.8, SZ + .05, 0, .35]);
        turret(sx * 19.6, SZ, 0, 33, 1.2);
        // hoher Sockel mit Reiterstandbild (Jeanne d'Arc links, Ludwig IX. rechts) am Rand des Mittelbaus
        const PX = sx * (HW + 2.4), PZ = FZ - 5; M(new THREE.BoxGeometry(4, 16.4, 4.4).translate(PX, 8.2, PZ)); M(new THREE.BoxGeometry(4.6, .8, 5).translate(PX, 16.6, PZ), shade); M(new THREE.BoxGeometry(4.4, 1.6, 4.8).translate(PX, .8, PZ), base);
        arches.push([PX, 10, PZ + 2.25, 0, 1.6, 4.4]);
        const h = new THREE.Group(); h.userData.lv = 1; h.position.set(PX, 17, PZ); h.rotation.y = sx * .2; g.add(h);
        // echte Form aus Fotos (Jeanne d'Arc links, Ludwig IX. rechts) ersetzt die einfache Figur, sobald geladen
        [[new THREE.BoxGeometry(.9, 1, 2.4), 0, 1.4, 0], [new THREE.BoxGeometry(.55, 1.1, .55), 0, 2.1, 1.1], [new THREE.BoxGeometry(.45, .45, .9), 0, 2.5, 1.55], [new THREE.CylinderGeometry(.28, .35, 1.1, 6), 0, 2.4, -.1], [new THREE.SphereGeometry(.24, 6, 5), 0, 3.15, -.1],
          [new THREE.BoxGeometry(.1, 1.6, .1).rotateX(-.5), .3, 3.4, .2], [new THREE.BoxGeometry(.8, .5, 1.6), 0, .25, 0], ...[[-.3, .9], [.3, .9], [-.3, -.9], [.3, -.9]].map(([lx, lz]) => [new THREE.BoxGeometry(.18, 1, .18), lx, .9, lz])].forEach(([geo, a, b2, c2]) => { const o = new THREE.Mesh(geo.translate(a, b2, c2), bronze); o.castShadow = true; o.userData.lv = 1; h.add(o); }); }

      // ---- Glockenturm im Norden: Unterbau mit Portal, Schaft mit Eckpfeilern und hohen Blendbögen, schweres Gesims, Glockenstube, Säulenring, Haube, Laterne
      const CZ = -52;
      M(new THREE.BoxGeometry(12.4, 20, 12.4).translate(0, 10, CZ), base); M(new THREE.BoxGeometry(12.8, 1, 12.8).translate(0, 20.4, CZ), shade);
      M(new THREE.BoxGeometry(10.6, 27, 10.6).translate(0, 34, CZ)); M(new THREE.BoxGeometry(12.6, 1.8, 12.6).translate(0, 48.2, CZ), shade); M(new THREE.BoxGeometry(11.8, 1, 11.8).translate(0, 47, CZ));
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) M(new THREE.BoxGeometry(1.8, 27, 1.8).translate(sx * 5, 34, CZ + sz * 5));
      M(new THREE.BoxGeometry(10, 10, 10).translate(0, 54.1, CZ)); M(new THREE.BoxGeometry(11.2, 1, 11.2).translate(0, 59.6, CZ), shade);
      for (const r of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const P = (dx, dz) => new THREE.Vector3(dx, 0, dz).applyAxisAngle(up, r);
        { const q = P(0, 6.25); arches.push([q.x, 13.5, q.z + CZ, r, 3.6, 9]); }
        for (const dx of [-2.6, 0, 2.6]) { const q = P(dx, 5.35); arches.push([q.x, 44.5, q.z + CZ, r, 1.1, 20, 1]); }
        for (const dx of [-2.3, 2.3]) { const q = P(dx, 5.05); arches.push([q.x, 56.6, q.z + CZ, r, 3, 7.5]); }
        for (let k = -5.5; k <= 5.5; k += 1.1) { const q = P(k, 6.35); dents.push([q.x, 47.2, q.z + CZ, r, .5]); }
        for (let k = -4.5; k <= 4.5; k += 1.1) { const q = P(k, 5.05); dents.push([q.x, 59, q.z + CZ, r, .4]); }
        lvTag(g, 1, () => { for (const dx of [-3.9, -1.3, 1.3, 3.9]) { const q = P(dx, 5.5); M(new THREE.BoxGeometry(.5, 20, .4).rotateY(r).translate(q.x, 35, q.z + CZ)); }
          for (const dx of [-4.4, 0, 4.4]) { const q = P(dx, 5.2); cols.push([q.x, 49.2, q.z + CZ, .3, 8.6, 1]); } }); }
      M(new THREE.CylinderGeometry(4.4, 4.4, 4.2, 24).translate(0, 62.2, CZ)); ring(0, CZ, 4.42, 12, (cx, cz, ry) => arches.push([cx, 63.2, cz, ry, .8, 2.4]));
      M(new THREE.CylinderGeometry(4.9, 4.6, .7, 24).translate(0, 64.6, CZ), shade);
      M(domeGeo(4.7, 10, 28).translate(0, 64.9, CZ), scaleS); lantern(0, 74.4, CZ, .95, 2.8, 6, scaleS);

      // ---- Fenster (instanziert): dunkles Rechteck mit Halbkreis, helle Laibung; Säulen, Stäbe, Konsolen
      const archW = new THREE.BoxGeometry(1, 1, .4).translate(0, -.5, 0), archT = new THREE.CylinderGeometry(.5, .5, .4, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), archR = new THREE.TorusGeometry(.6, .09, 4, 12, Math.PI);
      const blindA = arches.filter(a => a[6]); arches.splice(0, arches.length, ...arches.filter(a => !a[6]));
      if (blindA.length) { const bW = new THREE.InstancedMesh(archW, L("#8F8676"), blindA.length), bT = new THREE.InstancedMesh(archT, L("#8F8676"), blindA.length);
        blindA.forEach(([x, y, z, ry, w, h], k) => { _q.setFromEuler(_e.set(0, ry, 0, "YXZ")); _m.compose(_v.set(x, y, z), _q, _s.set(w, h - w / 2, 1)); bW.setMatrixAt(k, _m); _m.compose(_v.set(x, y, z), _q, _s.set(w, w, 1)); bT.setMatrixAt(k, _m); }); g.add(bW, bT); }
      const wI = new THREE.InstancedMesh(archW, deep, arches.length), tI = new THREE.InstancedMesh(archT, deep, arches.length), rI = new THREE.InstancedMesh(archR, wall, arches.length);
      arches.forEach(([x, y, z, ry, w, h], k) => { _q.setFromEuler(_e.set(0, ry, 0, "YXZ"));
        _m.compose(_v.set(x, y, z), _q, _s.set(w, h - w / 2, 1)); wI.setMatrixAt(k, _m); _m.compose(_v.set(x, y, z), _q, _s.set(w, w, 1)); tI.setMatrixAt(k, _m); _m.compose(_v.set(x, y, z).add(new THREE.Vector3(0, 0, .2).applyQuaternion(_q)), _q, _s.set(w, w, w)); rI.setMatrixAt(k, _m); });
      rI.userData.lv = 1; g.add(wI, tI, rI);
      const CI = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.1, 1, 8).translate(0, .5, 0), wall, cols.length); cols.forEach(([x, y, z, r, h, lv], k) => { _m.compose(_v.set(x, y, z), _q.identity(), _s.set(r, h, r)); CI.setMatrixAt(k, _m); }); CI.userData.lv = 1; g.add(CI);
      const B1 = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roofM, bars1.length); bars1.forEach((m, k) => B1.setMatrixAt(k, m)); B1.userData.lv = 1; g.add(B1);
      const BI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roofM, bars.length); bars.forEach((m, k) => BI.setMatrixAt(k, m)); BI.userData.lv = 2; g.add(BI);
      const DI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.3, 1.1).translate(0, -.65, 0), wall, dents.length); dents.forEach(([x, y, z, ry, sc], k) => { _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0, "YXZ")), _s.set(sc, sc, sc)); DI.setMatrixAt(k, _m); }); DI.userData.lv = 1; g.add(DI);
      g.userData.top = 90; g.userData.baseAt = [0, 52]; return g;
    },
    windmill(mk, red = false) {
      // Moulin de la Galette: hölzerne Bockmühle auf Steinsockel; Moulin Rouge: Kabarett mit Leuchtband und roter Mühle auf dem Dach
      const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: red ? "#C8102E" : "#6B4A30", emissive: C(red ? "#FF2A4A" : "#000"), emissiveIntensity: 0 });
      const M = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      // mehrere Quader zu einer Geometrie (Flügelgitter, Leisten)
      const merge = list => { const pos = [], nor = []; list.forEach(([w, h, d, x, y, z, rz = 0]) => { const q = new THREE.BoxGeometry(w, h, d).toNonIndexed(); q.rotateZ(rz); q.translate(x, y, z); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); q.dispose(); });
        return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); };
      const sail = len => { const l = [[.35, len, .3, 0, len / 2 + .6, 0]]; for (const sx of [-1, 1]) l.push([.12, len * .78, .12, sx * .95, len * .58 + .6, .1]);
        for (let k = 0; k <= 7; k++) l.push([2.05, .1, .1, 0, len * .19 + .6 + k * len * .78 / 7, .1]); return merge(l); };
      const bladeM = new THREE.MeshLambertMaterial({ color: red ? "#D0142E" : "#E8DCC2", emissive: C(red ? "#FFB0C0" : "#000"), emissiveIntensity: 0 });
      let hubY, top, hubZ;
      if (red) {
        // nach Fotos: langer niedriger Kabarettbau mit roter Plakatfront, auf dem Dach links die rote achteckige Mühle
        // (zwei Reihen Bogenfenster, dunkles Kegeldach, rote Gitterflügel), davor weiße Leuchtbuchstaben „MOULIN ROUGE“;
        // rechts der Eingangsbau mit geschwungenem roten Leuchtschild und rot-weiß gestreiftem Türmchen
        // Maße nach den OSM-Nachbarn: Fronten der Nachbarhäuser bei z ≈ 3,9–4,4, links Haus bis x −14,6, rechts Eckhaus ab x 9,7 (bleibt stehen)
        const FZ = 4.6;                                                                                                   // Front des Kabarettbaus
        const poster = canvasTex(1024, 180, c2 => { c2.fillStyle = "#A50D24"; c2.fillRect(0, 0, 1024, 180);
          c2.fillStyle = "#5A0614"; c2.fillRect(30, 24, 340, 150); c2.fillStyle = "#7A0A1E"; c2.fillRect(630, 24, 364, 150);   // zwei große Plakatfelder
          const dancer = (x, col) => { const y = 50; c2.fillStyle = c2.strokeStyle = col; c2.beginPath(); c2.arc(x, y, 8, 0, 7); c2.fill(); c2.fillRect(x - 4, y + 7, 9, 22);
            c2.beginPath(); c2.moveTo(x - 4, y + 26); c2.lineTo(x - 26, y + 56); c2.lineTo(x + 26, y + 56); c2.lineTo(x + 5, y + 26); c2.fill();
            c2.lineWidth = 5; c2.beginPath(); c2.moveTo(x - 6, y + 54); c2.lineTo(x - 9, y + 112); c2.moveTo(x + 7, y + 52); c2.lineTo(x + 44, y + 4); c2.stroke(); };
          [110, 200, 290].forEach((x, k) => dancer(x, k % 2 ? "#FFFFFF" : "#F4C2CF")); [720, 815, 910].forEach((x, k) => dancer(x, k % 2 ? "#F4C2CF" : "#FFFFFF"));
          c2.fillStyle = "#24060C"; c2.fillRect(410, 44, 190, 136); c2.fillStyle = "#C9A227"; for (const x of [410, 457, 505, 552, 598]) c2.fillRect(x - 2, 44, 4, 136);   // Glastüren
          c2.fillStyle = "#FFF2B0"; for (let x = 6; x < 1024; x += 14) c2.fillRect(x, 7, 6, 6); }); dispose.push(poster);
        const sign = canvasTex(1024, 128, c2 => { c2.clearRect(0, 0, 1024, 128); c2.font = "bold 104px sans-serif"; c2.textAlign = "center"; c2.lineJoin = "round"; c2.lineWidth = 14; c2.strokeStyle = "#FFFFFF"; c2.strokeText("MOULIN ROUGE", 512, 106); c2.fillStyle = "#D0102A"; c2.fillText("MOULIN ROUGE", 512, 106); }); dispose.push(sign);
        const arc = canvasTex(512, 96, c2 => { c2.fillStyle = "#B30F28"; c2.fillRect(0, 0, 512, 96); c2.font = "bold 70px serif"; c2.textAlign = "center"; c2.fillStyle = "#FFE7A8"; c2.fillText("MOULIN ROUGE", 256, 74);
          c2.fillStyle = "#FFF2B0"; for (let x = 4; x < 512; x += 12) { c2.fillRect(x, 3, 5, 5); c2.fillRect(x, 88, 5, 5); } }); dispose.push(arc);
        const door = canvasTex(256, 256, c2 => { c2.fillStyle = "#1A0508"; c2.fillRect(0, 0, 256, 256); c2.fillStyle = "#6B4A1E"; for (let x = 10; x < 256; x += 22) c2.fillRect(x, 0, 4, 256);
          c2.font = "italic bold 64px serif"; c2.textAlign = "center"; c2.fillStyle = "#FFD86B"; c2.fillText("Féerie", 128, 110); }); dispose.push(door);
        const stripe = canvasTex(128, 32, c2 => { for (let k = 0; k < 16; k++) { c2.fillStyle = k % 2 ? "#FFFFFF" : "#C8102E"; c2.fillRect(k * 8, 0, 8, 32); } }); dispose.push(stripe);
        const bulbs = canvasTex(512, 16, c2 => { c2.fillStyle = "#3B2B26"; c2.fillRect(0, 0, 512, 16); c2.fillStyle = "#FFE9A8"; for (let x = 4; x < 512; x += 10) c2.fillRect(x, 5, 5, 6); }); dispose.push(bulbs);
        const lit = (t, i = 0) => new THREE.MeshLambertMaterial({ map: t, emissive: C("#FFFFFF"), emissiveMap: t, emissiveIntensity: i });
        const pm = lit(poster), sm = lit(sign), am = lit(arc), dm = lit(door), stm = lit(stripe), bm = lit(bulbs);
        sm.transparent = true; sm.alphaTest = .4; sm.side = am.side = THREE.DoubleSide;
        const rm = L("#B30F28"), dk = L("#3A3436"), cream = L("#EDE3D2"), white = L("#F6F3EC"), brown = L("#3B2B26");
        glowing.push([pm, .9], [sm, 1], [am, 1], [dm, .7], [stm, .5], [bm, 1]);
        // Kabarettbau: unten rote Plakatfront, darüber dunkles Vordach mit Glühbirnen, oben helle Brüstung mit weißem Geländer
        M(new THREE.BoxGeometry(24.05, 8, 18.4).translate(-2.43, 4, FZ - 9.2), [rm, cream, L("#7A0A1C"), rm, cream, rm]);
        M(new THREE.BoxGeometry(23.7, 4.3, .3).translate(-2.43, 2.15, FZ + .05), [rm, rm, rm, rm, pm, rm]);              // Plakatfront (steht 0,2 m vor)
        M(new THREE.BoxGeometry(23.95, .3, 2.7).rotateX(.1).translate(-2.43, 4.75, FZ + 1.2), brown);                   // Vordach
        M(new THREE.BoxGeometry(23.95, .55, .14).translate(-2.43, 4.5, FZ + 2.55), [brown, brown, brown, brown, bm, brown]);   // Lichterkante
        M(new THREE.BoxGeometry(24.25, .35, 18.6).translate(-2.43, 8.12, FZ - 9.2), L("#8A0A1E"));                      // Dachkante
        lvTag(g, 1, () => { const rail = []; for (let x = -14.2; x <= 9.4; x += 1.2) rail.push([.07, 1, .07, x, 8.8, FZ - .35]);
          rail.push([23.8, .09, .09, -2.43, 9.3, FZ - .35], [23.8, .06, .06, -2.43, 8.75, FZ - .35]); M(merge(rail), white); });
        M(new THREE.PlaneGeometry(16, 2).translate(-4.5, 9.35, FZ - .12), sm);                                            // Leuchtbuchstaben auf dem Dach
        // Mühle: achteckiger Turm hinten auf dem Dach, oben etwas schmaler, zwei Reihen Bogenfenster, weißes Band, dunkles Kegeldach mit roter Traufe
        const MX = -4, MZ = -3.5, MY = 1;
        M(new THREE.CylinderGeometry(3.1, 3.7, 9.5, 8).translate(MX, 11.75 + MY, MZ));
        M(new THREE.CylinderGeometry(3.45, 3.45, .35, 8).translate(MX, 12.2 + MY, MZ), L("#F3E6D0"));
        M(new THREE.CylinderGeometry(3.4, 3.15, .5, 8).translate(MX, 16.7 + MY, MZ), L("#8A0A1E"));
        M(new THREE.ConeGeometry(3.6, 3.4, 8).translate(MX, 18.65 + MY, MZ), dk);
        M(new THREE.SphereGeometry(.35, 8, 6).translate(MX, 20.5 + MY, MZ), L("#C9A227"));
        lvTag(g, 1, () => { for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2; if (Math.sin(a) < -.2) continue;
          for (const [y, r] of [[9.6, 3.33], [14.2, 3.07]]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.75, 1.4, .1), L("#2A0710")); w.position.set(MX + Math.cos(a) * r, y + MY, MZ + Math.sin(a) * r); w.rotation.y = -a + Math.PI / 2; g.add(w); } } });
        // Rechts (nach Fotos): ein eigener roter Rundbau, zwei Geschosse hoch, vor dem weißen Pariser Wohnhaus. Unten das große schwarze Gitter
        // „Féerie“ (Eingang in den Saal dahinter), oben das geschwungene Leuchtschild „MOULIN ROUGE“ und eine rote Brüstung, darauf das
        // gestreifte Türmchen. Das weiße Haus geht bis zum Boden durch (rechts die rote Billetterie) und ersetzt die OSM-Häuser hier (Aussparung bis x 19,15).
        const EX0 = 9.7, EX1 = 19.15, EZ0 = FZ - 18.35, EZF = 3.9, EX = (EX0 + EX1) / 2, EW = EX1 - EX0, ED = EZF - EZ0, TOP = 18;
        const facade = (cols, fl) => canvasTex(cols * 64, fl * 114 + 20, c2 => { c2.fillStyle = "#EEE6D6"; c2.fillRect(0, 0, cols * 64, fl * 114 + 20);
          for (let f = 0; f < fl; f++) { const y = 18 + f * 114; c2.fillStyle = "#D9CFBC"; c2.fillRect(0, y + 96, cols * 64, 8);
            for (let k = 0; k < cols; k++) { const x = k * 64 + 16; c2.fillStyle = "#C9BFAE"; c2.fillRect(x - 4, y - 4, 40, 84); c2.fillStyle = "#2E3440"; c2.fillRect(x, y, 32, 76); c2.fillStyle = "#58627A"; c2.fillRect(x + 15, y, 2, 76); }
            c2.fillStyle = "#1E2228"; if (f === 1 || f === 4) { c2.fillRect(0, y + 58, cols * 64, 4); for (let x = 2; x < cols * 64; x += 7) c2.fillRect(x, y + 58, 2, 18); c2.fillRect(0, y + 74, cols * 64, 3); } } });
        const fF = facade(3, 5), fS = facade(6, 5); dispose.push(fF, fS);
        const fFm = new THREE.MeshLambertMaterial({ map: fF }), fSm = new THREE.MeshLambertMaterial({ map: fS });
        M(new THREE.BoxGeometry(EW, TOP, ED).translate(EX, TOP / 2, EZ0 + ED / 2), [fSm, fSm, cream, cream, fFm, cream]);              // weißes Wohnhaus
        M(new THREE.BoxGeometry(EW + .3, .4, ED + .3).translate(EX, TOP + .15, EZ0 + ED / 2), L("#D9CFBC"));                              // Gesims
        M(new THREE.CylinderGeometry(Math.SQRT1_2 * .62, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(EW, 3.2, ED).translate(EX, TOP + .3 + 1.6, EZ0 + ED / 2), L("#5B6470"));   // Mansarddach
        M(new THREE.BoxGeometry(1.2, 2.4, .9).translate(EX1 - 2.2, TOP + 3.3, EZ0 + 3), L("#B5653E"));                                  // Schornstein
        M(new THREE.BoxGeometry(2.5, 4.2, .3).translate(EX1 - 1.4, 2.1, EZF + .1), rm);                                                // Billetterie (rote Ladenfront)
        // Rundbau: halbe Ellipse vor der Hausflucht (hinten steckt sie im Haus)
        const RX = EX0 + 4.1, RR = 3.9, RS = .62, RZ = EZF - .3, RH = 7.8;
        M(new THREE.CylinderGeometry(RR, RR, RH - .05, 28, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, RS).translate(RX, (RH - .05) / 2, RZ), rm);        // roter Körper
        M(new THREE.CylinderGeometry(RR + .1, RR + .1, 4.6, 28, 1, true, -Math.PI / 2.6, Math.PI / 1.3).scale(1, 1, (RR * RS + .1) / (RR + .1)).translate(RX, 2.3, RZ), dm);   // Gitter „Féerie“
        M(new THREE.CylinderGeometry(RR + .22, RR + .22, 2.2, 28, 1, true, -Math.PI / 2, Math.PI).scale(1, 1, (RR * RS + .22) / (RR + .22)).translate(RX, 6.1, RZ), am);       // Leuchtschild
        M(new THREE.CylinderGeometry(RR + .25, RR + .25, .3, 28, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, (RR * RS + .25) / (RR + .25)).translate(RX, RH + .15, RZ), L("#8A0A1E"));   // Deckplatte
        lvTag(g, 1, () => { const bal = []; for (let k = 0; k <= 16; k++) { const a = -Math.PI / 2 + k / 16 * Math.PI; bal.push([.12, .9, .12, RX + Math.sin(a) * RR, RH + .75, RZ + Math.cos(a) * RR * RS]); }
          M(merge(bal), rm); M(new THREE.TorusGeometry(RR, .07, 4, 28, Math.PI).rotateX(Math.PI / 2).scale(1, 1, RS).translate(RX, RH + 1.2, RZ), rm); });   // rote Brüstung
        M(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 8).translate(RX, RH + 1.45, RZ + 1.4), stm);
        M(new THREE.ConeGeometry(1.5, 1.7, 8).translate(RX, RH + 3.55, RZ + 1.4), stm);
        M(new THREE.ConeGeometry(.18, 1.1, 6).translate(RX, RH + 4.9, RZ + 1.4), L("#C9A227"));
        lvTag(g, 1, () => {
          // rote Blumenkübel vor dem Eingang
          const pot = L("#C0182F"), leaf = L("#4E8A3A");
          for (let x = 8.6; x <= 20.2; x += 2.9) { M(new THREE.CylinderGeometry(.5, .38, .9, 8).translate(x, .45, 10), pot); M(new THREE.SphereGeometry(.55, 8, 6).translate(x, 1.2, 10), leaf); }
          // links daneben: Haus mit grünen Markisen und ein grüner Zeitungskiosk
          for (const x of [-30.1, -26.2, -22.3, -18.4]) M(new THREE.BoxGeometry(3.6, .12, 1.9).rotateX(.38).translate(x, 3.1, FZ + .45), L("#2F6E4E"));
          const kg = L("#2E5A46"); M(new THREE.BoxGeometry(2.4, 2.5, 1.7).translate(-16.8, 1.25, 9.4), kg);
          M(new THREE.SphereGeometry(1.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .55, .8).translate(-16.8, 2.45, 9.4), kg);
          M(new THREE.SphereGeometry(.18, 6, 4).translate(-16.8, 3.4, 9.4), L("#C9A227"));
          M(new THREE.BoxGeometry(2.1, .5, .1).translate(-16.8, 2.1, 10.34), L("#F0E6C8"));
        });
        hubY = 15.6 + MY; hubZ = MZ + 3.9; top = 30; g.userData.hubX = MX;
      } else {
        const c0 = g.children.length;
        M(new THREE.CylinderGeometry(3.6, 5.2, 3.2, 10).translate(0, 1.6, 0), L("#B9AE9A"));                         // Steinsockel
        M(new THREE.CylinderGeometry(.7, 1.1, 4.5, 8).translate(0, 5.4, 0), L("#4A3424"));                           // Bock (Mittelpfosten)
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; M(new THREE.BoxGeometry(.35, 4.6, .35).translate(0, 2.3, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(.42)).applyMatrix4(new THREE.Matrix4().makeRotationY(a)).translate(Math.cos(a) * -1.2, 3.1, Math.sin(a) * 1.2), L("#4A3424")); }
        M(new THREE.BoxGeometry(4.6, 6, 5.4).translate(0, 10.6, 0));                                                    // Mühlenhaus aus Brettern
        for (let y = 8; y < 13.6; y += .75) M(new THREE.BoxGeometry(4.7, .08, 5.5).translate(0, y, 0), L("#55392A"));  // Bretterfugen
        const rf = new THREE.CylinderGeometry(.01, 3.6, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.18); M(rf.translate(0, 14.9, 0), L("#3E2A1E"));   // Satteldach-artig
        M(new THREE.BoxGeometry(.3, .3, 7).rotateX(-.75).translate(0, 6.5, -4.6), L("#4A3424"));                         // Sterz (Drehbalken hinten)
        M(new THREE.BoxGeometry(1.4, 2.6, .5).translate(0, 4.2, 2.9), L("#3A2A20"));                                     // Treppe/Tür
        hubY = 12.2; hubZ = 3; top = 22;
        // nach Fotos (Moulin Radet): die Mühle steht hoch über der Straßenecke auf einem grünen Gartenhügel hinter einer Mauer,
        // vorn ein weißer, efeubewachsener Torbogen zum Restaurant mit blauer Markise
        const LIFT = 4.5; for (let k = c0; k < g.children.length; k++) g.children[k].position.y += LIFT; hubY += LIFT; top += LIFT;
        M(new THREE.CylinderGeometry(8.2, 9.6, 7, 18).translate(0, LIFT - 3.5, 0), L("#6E9A4E"));                     // Gartenhügel
        M(new THREE.CylinderGeometry(10.1, 10.1, 3.2, 24, 1, true).translate(0, .6, 0), new THREE.MeshLambertMaterial({ color: "#E9E1D2", side: THREE.DoubleSide }));   // Gartenmauer
        M(new THREE.CylinderGeometry(10.25, 10.25, .25, 24, 1, true).translate(0, 2.3, 0), new THREE.MeshLambertMaterial({ color: "#5E8A44", side: THREE.DoubleSide }));   // Efeu auf der Mauerkrone
        const bush = L("#4F7F3A"); lvTag(g, 1, () => { for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + .3, r = 6.6 + (k % 3) * .7; M(new THREE.SphereGeometry(1.3 + (k % 2) * .5, 8, 6).translate(Math.cos(a) * r, LIFT + .6, Math.sin(a) * r), bush); } });
        // Torbogen mit Efeu, Markise des Restaurants
        const gate = new THREE.Shape(); gate.moveTo(-1.9, 0); gate.lineTo(-1.9, 2.6); gate.absarc(0, 2.6, 1.9, Math.PI, 0, true); gate.lineTo(1.9, 0); gate.lineTo(1.2, 0); gate.lineTo(1.2, 2.6); gate.absarc(0, 2.6, 1.2, 0, Math.PI, false); gate.lineTo(-1.2, 0);
        M(new THREE.ExtrudeGeometry(gate, { depth: .9, bevelEnabled: false }).translate(0, 0, 10.3), L("#F1ECE2"));
        lvTag(g, 1, () => { M(new THREE.TorusGeometry(1.95, .32, 5, 14, Math.PI).translate(0, 2.6, 10.75), bush); });
        M(new THREE.BoxGeometry(6, .2, 2).rotateX(.35).translate(6.2, 2.9, 11.1), L("#2E5C8A"));
      }
      const hub = new THREE.Group(); hub.position.set(g.userData.hubX || 0, hubY, hubZ); g.add(hub);
      M(new THREE.CylinderGeometry(.5, .5, 1.4, 8).rotateX(Math.PI / 2).translate(hub.position.x, hubY, hubZ - .4), L("#3A2A20"));
      const sg = sail(red ? 7.2 : 10.5);
      for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(sg, bladeM); bl.rotation.z = k * Math.PI / 2 + .3; bl.castShadow = true; hub.add(bl); }
      if (red) glowing.push([mat, .8], [bladeM, 1]);
      g.userData = { spin: hub, speed: red ? .6 : .25, top }; return g;
    },
    redmill(mk) { return BUILD.windmill(mk, true); },
    arc() {
      // Arc de Triomphe nach Fotos (Wikimedia Commons, Davids Fotos) und den Bauzeichnungen der Allgemeinen Bauzeitung 1838:
      // 44,8 × 22,2 m, 49,5 m hoch. Pfeiler mit Quaderfugen, Sockel und Profilfuß; vier Figurengruppen als vollplastische Gruppen
      // (Aufbruch, Triumph, Widerstand, Frieden), Kämpfergesims mit Mäander, großer Bogen mit Ruhmesgöttinnen in den Zwickeln,
      // Querbögen mit liegenden Gestalten; sechs Schlachtenreliefs und der umlaufende Fries als echte Reliefs (Höhenbild → Normalen),
      // Fenster im Fries der Schmalseiten; Gebälk mit Eierstab, Konsolen und Löwenköpfen; Attika mit 30 Schilden (Schlachtnamen)
      // und Schwerttafeln; Krone aus Palmetten und Masken; gestufter Dachaufbau mit Gitter; Kassettengewölbe; Grab mit Flamme.
      const g = new THREE.Group(), Y0 = .6, W = 22.4, D = 11.1, AR = 7.3, SP = 21.9 + Y0, TA = 4.22, TS = 14.46 + Y0, PW = W - AR, PX = (W + AR) / 2;
      const AT = 31.7 + Y0, AA = AT + 6.5;
      const st = L("#EEE7D7"), st2 = L("#E3DBC7"), st3 = L("#D8CEB6"), dark = L("#5A5248"), fig = L("#E6DECB");
      const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
      const boxes = (list, uv) => { const pos = [], nor = [], uvs = []; list.forEach(([w, h, d, x, y, z, ry = 0]) => { const q = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (ry) q.rotateY(ry); q.translate(x, y, z); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); if (uv) uvs.push(...q.attributes.uv.array); q.dispose(); });
        const b = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); if (uv) b.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); return b; };
      const merge = list => { const qs = list.map(q => q.index ? q.toNonIndexed() : q); let n = 0; qs.forEach(q => n += q.attributes.position.count);
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; qs.forEach(q => { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; });
        new Set([...qs, ...list]).forEach(q => q.dispose()); return new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)).setAttribute("normal", new THREE.BufferAttribute(nor, 3)); };
      let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280, rr = (a, b) => a + rnd() * (b - a);
      // Quaderfugen: Textur in Weltmaßen (Lage 0,55 m, Steine 1,2 m, versetzt), UV nach der Hauptrichtung der Fläche
      const ashT = canvasTex(256, 256, c => { c.fillStyle = "#EEE7D7"; c.fillRect(0, 0, 256, 256);
        for (let r = 0; r < 4; r++) for (let b = 0; b < 3; b++) { const x0 = (b + (r % 2) * .5) * 128 - 128, v = (r * 7 + b * 3) % 5; c.fillStyle = `rgba(${v % 2 ? "255,252,240" : "150,135,105"},${.03 + v * .012})`; c.fillRect(x0, r * 64, 128, 64); c.fillRect(x0 + 256, r * 64, 128, 64); }
        c.fillStyle = "rgba(120,105,80,.32)"; for (let r = 0; r < 4; r++) { c.fillRect(0, r * 64, 256, 2); for (let b = 0; b < 3; b++) c.fillRect(((b + (r % 2) * .5) * 128) % 256, r * 64, 2, 64); } });
      ashT.wrapS = ashT.wrapT = THREE.RepeatWrapping; ashT.anisotropy = 4; dispose.push(ashT); const stJ = new THREE.MeshLambertMaterial({ map: ashT });
      const wuv = (q, sx = 2.4, sy = 2.2) => { const p = q.attributes.position, n = q.attributes.normal, uv = new Float32Array(p.count * 2);
        for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
          if (ay > ax && ay > az) { uv[i * 2] = p.getX(i) / sx; uv[i * 2 + 1] = p.getZ(i) / sy; } else if (ax > az) { uv[i * 2] = p.getZ(i) / sx; uv[i * 2 + 1] = p.getY(i) / sy; } else { uv[i * 2] = p.getX(i) / sx; uv[i * 2 + 1] = p.getY(i) / sy; } }
        q.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return q; };

      // ---------- Reliefs: Höhenbild zeichnen → Farbbild mit Schattenfugen + Normalenbild für echtes Licht ----------
      const gr = v => { const k = Math.max(0, Math.min(255, v * 255 | 0)); return `rgb(${k},${k},${k})`; };
      const reliefMat = (w, h, draw, o = {}) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d");
        c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "lighten"; draw(c, w, h);
        const src = c.getImageData(0, 0, w, h).data, H = new Float32Array(w * h); for (let i = 0; i < w * h; i++) H[i] = src[i * 4] / 255;
        return hTex(H, w, h, o); };
      const rLimb = (c, x1, y1, x2, y2, w, v) => { c.lineCap = "round"; for (const [f, s] of [[1, .55], [.66, .8], [.33, 1]]) { c.strokeStyle = gr(v * s); c.lineWidth = Math.max(1, w * f); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } };
      const rBlob = (c, x, y, rx, ry, rot, v) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(Math.max(.5, rx), Math.max(.5, ry)); const q = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        q.addColorStop(0, gr(v)); q.addColorStop(.7, gr(v * .82)); q.addColorStop(1, gr(v * .5)); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
      const rPoly = (c, pts, v) => { c.fillStyle = gr(v); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };

      // ---------- Haltung einer Gestalt (gemeinsam für Reliefs und Figurengruppen): Winkel 0 = nach unten, positiv gegen den Uhrzeigersinn ----------
      const dv = a => [Math.sin(a), -Math.cos(a)];
      const pose = p => { const h = p.h || 5.6, d = p.dir || 1, st0 = p.st || "stand", t = p.lean || 0;
        const LEG = { stand: [[-.05, -.03], [.06, .03]], stride: [[.42 * d, .12 * d], [-.32 * d, -.6 * d]], kneel: [[1.45 * d, .05 * d], [-.3 * d, -1.5 * d]], sit: [[1.35 * d, .12 * d], [1.25 * d, .05 * d]],
          fly: [[-.45 * d, -.8 * d], [-.85 * d, -1.4 * d]], crouch: [[1.05 * d, -.25 * d], [.35 * d, -.9 * d]] }[st0];
        const legs = p.legs || LEG, up = [Math.sin(t), Math.cos(t)], pr = [Math.cos(t), -Math.sin(t)], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];
        const hip = [0, 0], nb = add(hip, up, .27 * h), neck = add(hip, up, .31 * h), ht = t + (p.tilt || 0), head = add(neck, [Math.sin(ht), Math.cos(ht)], .085 * h);
        const sL = add(nb, pr, -.115 * h), sR = add(nb, pr, .115 * h), aL = p.aL || [-.15, -.05], aR = p.aR || [.15, .05];
        const eL = add(sL, dv(aL[0]), .165 * h), hL = add(eL, dv(aL[1]), .15 * h), eR = add(sR, dv(aR[0]), .165 * h), hR = add(eR, dv(aR[1]), .15 * h);
        const pL = add(hip, pr, -.055 * h), pR = add(hip, pr, .055 * h), kL = add(pL, dv(legs[0][0]), .245 * h), fL = add(kL, dv(legs[0][1]), .245 * h), kR = add(pR, dv(legs[1][0]), .245 * h), fR = add(kR, dv(legs[1][1]), .245 * h);
        const J = { hip, nb, neck, head, sL, sR, eL, hL, eR, hR, pL, pR, kL, fL, kR, fR }, rot = p.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
        if (rot) for (const k in J) { const [x, y] = J[k]; J[k] = [x * cr - y * sr, x * sr + y * cr]; }
        let oy = p.y || 0; if (st0 !== "fly" && !p.free) oy -= Math.min(...["fL", "fR", "kL", "kR", "hip", "head"].map(k => J[k][1]));
        for (const k in J) J[k] = [J[k][0] + (p.x || 0), J[k][1] + oy];
        J.h = h; J.t = t + rot; J.up = [Math.sin(t + rot), Math.cos(t + rot)]; J.pr = [Math.cos(t + rot), -Math.sin(t + rot)]; return J; };
      const horseJ = (x, y, Lh, d, rear) => { const a = rear * d, ca = Math.cos(a), sa = Math.sin(a), c = [x, y + .62 * Lh], R = (dx, dy) => [c[0] + dx * ca - dy * sa, c[1] + dx * sa + dy * ca];
        const f = R(d * .4 * Lh, .06 * Lh), n = [f[0] + d * .2 * Lh, f[1] + .36 * Lh], hd = [n[0] + d * .2 * Lh, n[1] - .1 * Lh], fs = R(d * .3 * Lh, -.12 * Lh), hs = R(-d * .32 * Lh, -.08 * Lh);
        const fl = [0, 1].map(k => rear > .2 ? [fs, [fs[0] + d * (.22 + k * .06) * Lh, fs[1] - .06 * Lh + k * .08 * Lh], [fs[0] + d * (.2 + k * .1) * Lh, fs[1] - .3 * Lh + k * .1 * Lh]] : [fs, [fs[0] + d * (.04 + k * .08) * Lh, fs[1] - .27 * Lh], [fs[0] + d * k * .08 * Lh, y]]);
        const hl = [0, 1].map(k => [hs, [hs[0] - d * (.06 - k * .1) * Lh, (hs[1] + y) / 2 + .03 * Lh], [hs[0] - d * (.12 - k * .14) * Lh, y]]);
        return { c, a, f, n, hd, fl, hl, tail: [R(-d * .5 * Lh, .08 * Lh), R(-d * .62 * Lh, -.3 * Lh)], seat: R(-d * .02 * Lh, .2 * Lh), L: Lh, d }; };

      // ---------- Gestalten im Relief zeichnen ----------
      const rFig = (c, J, p, T, k, v) => { const h = J.h, P = q => T(q[0], q[1]), s = h * k;
        for (const [a, b, e] of [["pL", "kL", "fL"], ["pR", "kR", "fR"]]) { const A = P(J[a]), B = P(J[b]), E = P(J[e]); rLimb(c, ...A, ...B, .1 * s, v * .92); rLimb(c, ...B, ...E, .075 * s, v * .92); }
        const ch = P([J.hip[0] + J.up[0] * .2 * h, J.hip[1] + J.up[1] * .2 * h]), hp = P(J.hip);
        if (p.robe) { const ft = [(J.fL[0] + J.fR[0]) / 2, Math.min(J.fL[1], J.fR[1])], hem = [J.hip[0] + (ft[0] - J.hip[0]) * p.robe, J.hip[1] + (ft[1] - J.hip[1]) * p.robe], sp = Math.abs(J.fL[0] - J.fR[0]) / 2 + .1 * h;
          const W1 = .12 * h, top = J.hip, pts = [[top[0] - W1, top[1] + .06 * h], [top[0] + W1, top[1] + .06 * h], [hem[0] + sp, hem[1]], [hem[0] - sp, hem[1]]].map(P); rPoly(c, pts, v * .7);
          for (let i = 0; i < 5; i++) { const u = i / 4 - .5, a2 = P([top[0] + u * W1 * 1.4, top[1] + .04 * h]), b2 = P([hem[0] + u * sp * 1.8, hem[1] + .02 * h]); rLimb(c, ...a2, ...b2, .045 * s, v * .9); } }
        rBlob(c, ...hp, .1 * s, .11 * s, J.t, v * .9); rBlob(c, ...ch, .12 * s, .16 * s, J.t, v);
        for (const [a, b, e] of [["sL", "eL", "hL"], ["sR", "eR", "hR"]]) { const A = P(J[a]), B = P(J[b]), E = P(J[e]); rLimb(c, ...A, ...B, .07 * s, v); rLimb(c, ...B, ...E, .055 * s, v); }
        const hd = P(J.head); rBlob(c, ...hd, .068 * s, .08 * s, 0, v * 1.04);
        if (p.hat === "shako") rLimb(c, hd[0], hd[1] - .05 * s, hd[0], hd[1] - .17 * s, .11 * s, v * 1.04);
        if (p.hat === "bicorne") rBlob(c, hd[0], hd[1] - .06 * s, .14 * s, .045 * s, 0, v * 1.05);
        if (p.hat === "helm") { rBlob(c, hd[0], hd[1] - .02 * s, .078 * s, .07 * s, 0, v * 1.05); rLimb(c, hd[0] - .06 * s, hd[1] - .1 * s, hd[0] + .07 * s, hd[1] - .08 * s, .035 * s, v * 1.05); }
        if (p.gun) { const H2 = P(J.hR), dd = p.gun; rLimb(c, H2[0] - dd[0] * .25 * s, H2[1] + dd[1] * .25 * s, H2[0] + dd[0] * .6 * s, H2[1] - dd[1] * .6 * s, .028 * s, v); }
        if (p.sword) { const H2 = P(J[p.sword === "L" ? "hL" : "hR"]), a3 = p.sword === "L" ? (p.aL || [0, 0])[1] : (p.aR || [0, 0])[1], e2 = dv(a3); rLimb(c, ...H2, H2[0] + e2[0] * .38 * s, H2[1] - e2[1] * .38 * s, .03 * s, v * 1.05); }
        if (p.flag) { const H2 = P(J.hL), top = [H2[0] + .1 * s, H2[1] - .75 * s]; rLimb(c, H2[0] - .05 * s, H2[1] + .45 * s, ...top, .025 * s, v);
          rPoly(c, [top, [top[0] + p.flag * .4 * s, top[1] + .08 * s], [top[0] + p.flag * .36 * s, top[1] + .3 * s], [top[0], top[1] + .26 * s]], v * .7); }
        if (p.wings) for (const sd of [-1, 1]) { const b0 = P([J.nb[0] + sd * .05 * h, J.nb[1] - .05 * h]); for (let i = 0; i < 5; i++) { const a = sd * (.5 + i * .22), L2 = (.55 - i * .06) * s * p.wings; rLimb(c, ...b0, b0[0] + Math.sin(a) * L2, b0[1] - Math.cos(a) * L2, .07 * s, v * (.75 - i * .04)); } } };
      const rHorse = (c, X, T, k, v, rider) => { const P = q => T(q[0], q[1]), s = X.L * k;
        for (const lg of [...X.hl, ...X.fl]) { const A = P(lg[0]), B = P(lg[1]), E = P(lg[2]); rLimb(c, ...A, ...B, .11 * s, v * .9); rLimb(c, ...B, ...E, .07 * s, v * .9); }
        const tl = X.tail.map(P); rLimb(c, ...tl[0], ...tl[1], .08 * s, v * .85);
        rBlob(c, ...P(X.c), .5 * s, .2 * s, -X.a, v); const F = P(X.f), N = P(X.n), HD = P(X.hd); rLimb(c, ...F, ...N, .2 * s, v); rLimb(c, ...N, ...HD, .13 * s, v * 1.02); rBlob(c, ...HD, .08 * s, .06 * s, 0, v * 1.02);
        if (rider) { const S = X.seat; rFig(c, pose({ ...rider, st: "sit", dir: X.d, x: S[0], y: S[1] - .03 * (rider.h || 2.6), free: 1, legs: [[.5 * X.d, -.1 * X.d], [.45 * X.d, -.05 * X.d]] }), rider, T, k, v * 1.05); } };
      const rWheel = (c, x, y, r, v) => { c.lineCap = "round"; for (const [f, s] of [[1, .6], [.5, 1]]) { c.strokeStyle = gr(v * s); c.lineWidth = r * .22 * f; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; rLimb(c, x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, r * .1, v * .9); } rBlob(c, x, y, r * .18, r * .18, 0, v); };
      const pick = a => a[Math.floor(rnd() * a.length) % a.length], HATS = ["shako", "bicorne", "helm", "shako", null];
      const soldier = (x, h, d, v, kind) => { const k2 = kind || pick(["walk", "walk", "fight", "aim", "flag", "stand"]);
        const p = { x, h, dir: d, st: k2 === "stand" ? "stand" : "stride", hat: pick(HATS), lean: d * rr(-.05, .12) };
        if (k2 === "fight") { p.aR = [d * rr(2.2, 2.9), d * rr(2.4, 3.1)]; p.aL = [d * rr(.5, 1.2), d * rr(.6, 1.4)]; p.sword = "R"; p.lean = d * .18; }
        else if (k2 === "aim") { p.aR = [d * 1.35, d * 1.6]; p.aL = [d * 1.1, d * 1.5]; p.gun = [d * .97, .25]; }
        else if (k2 === "flag") { p.aL = [d * 2.4, d * 2.8]; p.flag = d; }
        else { p.aR = [d * rr(.1, .5), d * rr(1.6, 2.2)]; p.gun = [d * .12, .99]; p.aL = [-d * rr(.1, .4), -d * rr(0, .3)]; }
        return p; };
      // Szenen: Schlacht (mit Reiter), Trauerzug (Marceau), Reiterschlacht, Fries (Aufbruch und Heimkehr der Heere)
      const scene = (kind, wm, hm, k, sd, win) => (c, w, h) => { seed = sd; const T = (x, y) => [x * k, h - y * k];
        c.fillStyle = gr(.07); c.fillRect(0, 0, w, h);
        if (kind === "fries") { const fh = hm * .8, cx = wm / 2; let x = .5;
          while (x < wm - .4) { const d = x < cx ? 1 : -1, r = rnd();
            if (win && Math.abs(x - cx) < 1.4) { x = cx + 1.4; continue; }
            if (r < .14 && Math.abs(x - cx) > 3) { const X = horseJ(x + d * .9, .12, fh * .72, d, 0); rHorse(c, X, T, k, .85, { h: fh * .8, aR: [d * .4, d * 1.5], hat: pick(HATS) }); x += fh * 1.15; }
            else if (r < .22 && Math.abs(x - cx) > 4) { const X = horseJ(x + d * .5, .12, fh * .62, d, 0); rHorse(c, X, T, k, .8); const wx = x + (d > 0 ? -.5 : 1.6) * fh;
              rLimb(c, ...T(wx - .5 * fh, .55 * fh), ...T(wx + .5 * fh, .55 * fh), .35 * fh * k, .85); rWheel(c, ...T(wx - .3 * fh, .24 * fh), .22 * fh * k, .9); rWheel(c, ...T(wx + .3 * fh, .24 * fh), .22 * fh * k, .9);
              rFig(c, pose({ x: wx, y: .62 * fh, h: fh * .7, st: "sit", dir: d }), {}, T, k, .8); x += fh * 2; }
            else { const p = soldier(x, fh * rr(.92, 1.04), d, .9, pick(["walk", "walk", "flag", "stand", "walk"])); p.y = .1; rFig(c, pose(p), p, T, k, .9); x += fh * rr(.3, .42); } }
          if (win) { rLimb(c, ...T(cx - .75, hm * .1), ...T(cx - .75, hm * .9), .14 * k, .6); rLimb(c, ...T(cx + .75, hm * .1), ...T(cx + .75, hm * .9), .14 * k, .6); } return; }
        // Hintergrund: Reihe kleiner, flacher Gestalten (Bajonette, Fahnen, Häuser in der Ferne)
        for (let x = .3; x < wm; x += rr(.45, .7)) { const p = soldier(x, hm * .55, pick([1, -1]), .4); p.y = hm * .18 + rr(0, .25); rFig(c, pose(p), p, T, k, .38); }
        if (kind === "trauer") { const cx = wm * .5; rLimb(c, ...T(cx - 1.9, .95), ...T(cx + 1.9, .95), .5 * k, .8); for (const dx of [-1.6, 1.6]) rLimb(c, ...T(cx + dx, .1), ...T(cx + dx, .9), .18 * k, .75);
          rFig(c, pose({ x: cx - .2, y: 1.35, h: hm * .72, rot: -1.5, st: "stand", free: 1, aL: [.4, .2], aR: [.2, .1] }), { robe: .9 }, T, k, .95);
          for (const [dx, d] of [[-3.6, 1], [-2.7, 1], [-1.6, 1], [1.7, -1], [2.8, -1], [3.7, -1]]) { const p = { x: cx + dx, h: hm * rr(.66, .74), dir: d, st: "stand", lean: d * .22, tilt: d * .2, aL: [d * .9, d * 2.2], aR: [d * 1.2, d * 2.5], robe: rnd() < .5 ? .9 : 0, hat: rnd() < .4 ? "helm" : null };
            p.y = .05; rFig(c, pose(p), p, T, k, .88); } return; }
        for (let i = 0; i < 2 + (kind === "reiter" ? 1 : 0); i++) { const x = rr(.8, wm - .8); rFig(c, pose({ x, y: .28, h: hm * .62, rot: pick([1.5, -1.5]), free: 1, aL: [-1.2, -1.5], aR: [1, 1.3] }), { hat: pick(HATS) }, T, k, .8); }
        const horses = kind === "reiter" ? [wm * .22, wm * .5, wm * .78] : [wm * (kind === "napoleon" ? .55 : .38)];
        horses.forEach((hx, i) => { const d = kind === "reiter" ? (i % 2 ? -1 : 1) : (kind === "napoleon" ? 1 : -1); rHorse(c, horseJ(hx, .2, hm * .52, d, i === 1 || kind === "sabre" ? .45 : .15), T, k, .95,
          { h: hm * .62, aR: [d * 2.3, d * 2.8], aL: [d * .8, d * 1.2], sword: "R", hat: kind === "napoleon" && !i ? "bicorne" : pick(HATS) }); });
        let x = .35; while (x < wm - .3) { if (horses.some(hx => Math.abs(x - hx) < hm * .38)) { x += .3; continue; }
          const d = kind === "napoleon" && x > wm * .65 ? -1 : (x < wm / 2 ? 1 : -1), p = soldier(x, hm * rr(.66, .74), d, .9, kind === "napoleon" && x > wm * .65 ? pick(["stand", "walk"]) : undefined); p.y = .08;
          if (rnd() < .15) { p.rot = -d * .55; p.aL = [-2.6, -2.9]; p.aR = [2.5, 2.8]; delete p.gun; } rFig(c, pose(p), p, T, k, .9); x += rr(.6, .85); } };
      const hmRelief = photoRelief(g);
      // Rahmen der Reliefs: zwei Stufen, ringsum etwas vorstehend
      const panel = (cx, cy, cz, w, h, nx, nz, kind, sd, file, flip) => {
        if (file) hmRelief(file, w, h, .6, m => { m.position.set(cx, cy - h / 2, cz); m.rotation.y = nx ? nx * Math.PI / 2 : (nz < 0 ? Math.PI : 0); }, { flip, full: 1, sink: -.03, ns: 45, hp: 6, ao: 6, step: lite ? 8 : 5 });
        else { const k = 44, m = reliefMat(Math.round(w * k), Math.round(h * k), scene(kind, w, h, k, sd), { ns: 6 }), q = new THREE.PlaneGeometry(w, h);
          if (nx) q.rotateY(nx * Math.PI / 2); else if (nz < 0) q.rotateY(Math.PI); M(q.translate(cx + nx * .05, cy, cz + nz * .05), m); }
        const fr = []; for (const [b, o, t] of [[.32, .22, .3], [.22, file ? .9 : .55, .18]]) { const H = h + 2 * o, Wd = w + 2 * o, e = o - b / 2;
          const R = (a, l, bb, dy) => nx ? [t + .04, bb, l, cx + nx * (t / 2 - .02), cy + dy, cz + a] : [l, bb, t + .04, cx + a, cy + dy, cz + nz * (t / 2 - .02)];
          fr.push(R(0, Wd, b, H / 2 - b / 2), R(0, Wd, b, -H / 2 + b / 2));
          for (const sd2 of [-1, 1]) fr.push(nx ? [t + .04, H - 2 * b, b, cx + nx * (t / 2 - .02), cy, cz + sd2 * (w / 2 + e)] : [b, H - 2 * b, t + .04, cx + sd2 * (w / 2 + e), cy, cz + nz * (t / 2 - .02)]); }
        fr.push(nx ? [.5, .3, w + 1.4, cx + nx * .2, cy - h / 2 - .75, cz] : [w + 1.4, .3, .5, cx, cy - h / 2 - .75, cz + nz * .2]); M(boxes(fr), st3); };
      // Bänder als wiederholte Reliefkacheln: Mäander, Eierstab, Perlstab mit Faszien
      const keyT = (rx) => reliefMat(128, 64, (c) => { c.fillStyle = gr(.25); c.fillRect(0, 0, 128, 64); c.strokeStyle = gr(.9); c.lineWidth = 7; c.lineCap = "square";
        c.beginPath(); c.moveTo(4, 56); c.lineTo(4, 8); c.lineTo(52, 8); c.lineTo(52, 44); c.lineTo(20, 44); c.lineTo(20, 24); c.lineTo(36, 24); c.moveTo(4, 56); c.lineTo(128, 56); c.moveTo(68, 56); c.lineTo(68, 8); c.lineTo(116, 8); c.lineTo(116, 44); c.lineTo(84, 44); c.lineTo(84, 24); c.lineTo(100, 24); c.stroke();
        c.fillStyle = gr(.8); c.fillRect(0, 0, 128, 3); c.fillRect(0, 61, 128, 3); }, { rep: [rx, 1], ao: 3, ns: 4 });
      const eggT = (rx) => reliefMat(64, 48, (c) => { c.fillStyle = gr(.3); c.fillRect(0, 0, 64, 48); rBlob(c, 20, 26, 13, 17, 0, .95); rBlob(c, 52, 26, 13, 17, 0, .95);
        rLimb(c, 36, 8, 36, 40, 4, .85); rLimb(c, 4, 8, 4, 40, 4, .85); c.fillStyle = gr(.7); c.fillRect(0, 0, 64, 5); }, { rep: [rx, 1], ao: 3, ns: 4 });
      const fasT = (rx) => reliefMat(64, 64, (c) => { c.fillStyle = gr(.35); c.fillRect(0, 0, 64, 20); c.fillStyle = gr(.5); c.fillRect(0, 20, 64, 22); c.fillStyle = gr(.65); c.fillRect(0, 42, 64, 22);
        for (const x of [8, 40]) rBlob(c, x, 38, 7, 3.5, 0, .75); rBlob(c, 24, 38, 3, 3, 0, .72); rBlob(c, 56, 38, 3, 3, 0, .72); }, { rep: [rx, 1], ao: 2, ns: 3 });
      const coffer = (rx, ry) => { const t = canvasTex(128, 128, c => { c.fillStyle = "#CFC4AA"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#B3A78C"; c.fillRect(14, 14, 100, 100); c.fillStyle = "#C3B79C"; c.fillRect(24, 24, 80, 80);
        c.fillStyle = "#E6DECB"; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; c.beginPath(); c.ellipse(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14, 12, 6, a, 0, 7); c.fill(); } c.beginPath(); c.arc(64, 64, 7, 0, 7); c.fill(); });
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); dispose.push(t); return new THREE.MeshLambertMaterial({ map: t, side: THREE.BackSide }); };

      // ---------- Baukörper ----------
      M(new THREE.BoxGeometry(56, Y0, 34).translate(0, Y0 / 2, 0), L("#B7AD99"));                                     // Terrasse
      const side = new THREE.Shape(); side.moveTo(-D, 0); side.lineTo(-TA, 0); side.lineTo(-TA, TS - Y0); side.absarc(0, TS - Y0, TA, Math.PI, 0, true); side.lineTo(TA, 0); side.lineTo(D, 0); side.lineTo(D, SP - Y0); side.lineTo(-D, SP - Y0); side.lineTo(-D, 0);
      for (const sx of [-1, 1]) M(wuv(new THREE.ExtrudeGeometry(side, { depth: PW, bevelEnabled: false, curveSegments: 12 }).rotateY(Math.PI / 2).translate(sx > 0 ? AR : -W, Y0, 0)), stJ);
      const up = new THREE.Shape(); up.moveTo(-W, SP); up.lineTo(-AR, SP); up.absarc(0, SP, AR, Math.PI, 0, true); up.lineTo(W, SP); up.lineTo(W, AT); up.lineTo(-W, AT); up.lineTo(-W, SP);
      M(wuv(new THREE.ExtrudeGeometry(up, { depth: 2 * D, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -D)), stJ);
      const foot = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const zc = sz * (TA - .3 + D + .45) / 2, zd = D + .75 - TA;
        foot.push([PW + .9, 1.7, zd, sx * PX, Y0 + .85, zc], [PW + .5, .45, zd - .2, sx * PX, Y0 + 4.75, zc]); }
      M(boxes(foot), st2);
      // Kämpfergesims mit Mäander (umläuft die Pfeiler), Abdeckplatte, Lisenen an den Pfeilerkanten
      const kF = keyT(16), kS = keyT(23);
      for (const sx of [-1, 1]) { M(new THREE.BoxGeometry(PW + .9, 1.1, 2 * D + .9).translate(sx * PX, SP - 1.25, 0), [kS, kS, st3, st3, kF, kF]); M(new THREE.BoxGeometry(PW + 1.3, .62, 2 * D + 1.3).translate(sx * PX, SP - .42, 0), st3); }
      const lis = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { for (const ex of [W - .5, AR + .5]) lis.push([.9, 14.6, .18, sx * ex, Y0 + 12.5, sz * (D + .09)]);
        for (const ez of [D - .5, TA + .5]) lis.push([.18, 14.6, .9, sx * (W + .09), Y0 + 12.5, sz * ez]); }
      M(boxes(lis), st);
      // Gebälk: Architrav mit Faszien, Fries rundum (Schmalseiten mit Fenster), Eierstab, Konsolen, Kranzgesims
      // Fries aus Foto (Nordseite, Jebulon, CC0): Schmalseiten wie im Original mit Fenster, Langseiten aus Abschnitten desselben Zugs
      const win = (cd, w, h) => { for (let y = 0; y < h; y++) for (let x = Math.round(w * .481); x < w * .516; x++) { const i = (y * w + x) * 4, gx = (x % 8 < 2) || (y % 10 < 2); cd[i] = gx ? 70 : 38; cd[i + 1] = gx ? 66 : 36; cd[i + 2] = gx ? 60 : 34; } };
      for (const sx of [-1, 1]) hmRelief("arc-fries-seite.png", 2 * D + .2, 1.85, .38, m => { m.position.set(sx * (W + .1), AT + 2.25 - .925, 0); m.rotation.y = sx * Math.PI / 2; }, { full: 1, sink: -.03, ns: 40, ao: 6, hp: 6, paint: win, step: lite ? 10 : 6 });
      for (const sz of [-1, 1]) hmRelief("arc-fries-front.png", 2 * W + .2, 2.09, .38, m => { m.position.set(0, AT + 2.25 - 1.045, sz * (D + .1)); m.rotation.y = sz < 0 ? Math.PI : 0; }, { full: 1, sink: -.03, ns: 40, ao: 6, hp: 6, flip: sz < 0, step: lite ? 10 : 6 });
      const faF = fasT(2 * W / .9), faS = fasT(2 * D / .9);
      M(new THREE.BoxGeometry(2 * W + .3, .8, 2 * D + .3).translate(0, AT + .4, 0), [faS, faS, st2, st2, faF, faF]);
      M(new THREE.BoxGeometry(2 * W + .2, 2.9, 2 * D + .2).translate(0, AT + 2.25, 0), st2);
      const egF = eggT(2 * W / .55), egS = eggT(2 * D / .55);
      M(new THREE.BoxGeometry(2 * W + 1, 1.3, 2 * D + 1).translate(0, AT + 4.35, 0), [egS, egS, st3, st3, egF, egF]);
      M(new THREE.BoxGeometry(2 * W + 2.6, 1.5, 2 * D + 2.6).translate(0, AT + 5.75, 0), st2);
      // Attika: Sockel, Feld mit Rahmen je Schild, Gesims; gestufter Dachaufbau
      const attic = (wm, xs, bw) => { const k = 40, w = Math.round(wm * k), h = Math.round(4.2 * k); return reliefMat(w, h, c => { c.fillStyle = gr(.2); c.fillRect(0, 0, w, h); c.strokeStyle = gr(.55); c.lineWidth = 5;
        xs.forEach(x => c.strokeRect((wm / 2 + x - bw / 2) * k, 18, bw * k, h - 36)); c.fillStyle = gr(.45); c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); }, { ns: 4, ao: 4 }); };
      const atF = attic(2 * W - .4, Array.from({ length: 11 }, (_, k) => -W + 2.4 + k * (2 * W - 4.8) / 10), 3.1), atS = attic(2 * D - .4, [-7.6, -4, 4, 7.6], 2.8);
      M(wuv(new THREE.BoxGeometry(2 * W - .2, 1.6, 2 * D - .2).translate(0, AA + .8, 0)), stJ);
      M(new THREE.BoxGeometry(2 * W - .4, 4.2, 2 * D - .4).translate(0, AA + 3.7, 0), [atS, atS, st, st, atF, atF]);
      M(new THREE.BoxGeometry(2 * W + .3, 1.6, 2 * D + .3).translate(0, AA + 6.6, 0), [egS, egS, st2, st2, egF, egF]);
      M(new THREE.BoxGeometry(2 * W + .6, .9, 2 * D + .6).translate(0, AA + 7.85, 0), st3);
      M(new THREE.BoxGeometry(20.6, 1.3, 14).translate(0, AA + 8.95, 0), st2);
      M(new THREE.BoxGeometry(18.4, 1.4, 11.6).translate(0, AA + 10.3, 0), st);
      // Schlachtenreliefs (Osten = +z, zur Champs-Élysées): rechts Begräbnis Marceaus, links Abukir; Westen: Brücke von Arcole, Alexandria; Norden (+x) Austerlitz, Süden Jemappes
      panel(PX, Y0 + 26.6, D, 8.7, 3.55, 0, 1, "trauer", 31, "arc-marceau.png"); panel(-PX, Y0 + 26.6, D, 8.7, 3.65, 0, 1, "napoleon", 37, "arc-aboukir.png");
      panel(-PX, Y0 + 26.6, -D, 8.7, 3.7, 0, -1, "sabre", 41, "arc-arcole.png"); panel(PX, Y0 + 26.6, -D, 8.7, 3.65, 0, -1, "kampf", 43, "arc-alexandria.png");
      panel(W, Y0 + 26.6, 0, 17.0, 3.75, 1, 0, "napoleon", 47, "arc-austerlitz.png"); panel(-W, Y0 + 26.6, 0, 17.0, 3.75, -1, 0, "reiter", 53, "arc-jemappes.png");   // Süden: Schlacht bei Jemappes (Marochetti)

      const crowd = { rects: [[-27.3, -16.3, 27.3, 16.3, Y0]], ok: (x, z) => !(Math.abs(x) < 2 && Math.abs(z) < 3.2) && (!(Math.abs(x) < W + .8 && Math.abs(z) < D + .8) || Math.abs(x) < AR - .9 || Math.abs(z) < TA - .7) };   // Terrasse und Durchgänge, nicht in den Pfeilern
      lvTag(g, 1, () => {
        // Bogenläufe mit Schlussstein (Volute), Kassettengewölbe
        for (const sz of [-1, 1]) { M(new THREE.TorusGeometry(AR + .55, .45, 5, 28, Math.PI).translate(0, SP, sz * (D + .05)), st2); M(new THREE.TorusGeometry(AR + 1.05, .16, 4, 28, Math.PI).translate(0, SP, sz * (D + .05)), st3);
          M(new THREE.BoxGeometry(1.5, 2.4, .9).translate(0, SP + AR + .9, sz * (D + .35)), st3); M(new THREE.CylinderGeometry(.42, .42, 1.6, 10).rotateZ(Math.PI / 2).translate(0, SP + AR + .05, sz * (D + .6)), st3); }
        for (const sx of [-1, 1]) { M(new THREE.TorusGeometry(TA + .45, .35, 5, 18, Math.PI).rotateY(Math.PI / 2).translate(sx * (W + .05), TS, 0), st2);
          M(new THREE.BoxGeometry(.6, 1.6, 1.1).translate(sx * (W + .25), TS + TA + .7, 0), st3); }
        M(new THREE.CylinderGeometry(AR - .08, AR - .08, 2 * D - .1, 28, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, SP, 0), coffer(6, 4));
        for (const sx of [-1, 1]) M(new THREE.CylinderGeometry(TA - .08, TA - .08, PW - .1, 16, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(sx * PX, TS, 0), coffer(3, 3));
        // 30 Schilde mit den Schlachtnamen (Osten: Ulm … Dresde, wie auf dem Foto), dazwischen Schwerttafeln; Fenster in der Mitte der Schmalseiten
        const NAMES = { E: ["ULM", "AUSTERLITZ", "IENA", "FRIEDLAND", "SOMO-SIERRA", "ESLING", "WAGRAM", "MOSKOWA", "LUTZEN", "BAUTZEN", "DRESDE"],
          Wst: ["LODI", "CASTIGLIONE", "RIVOLI", "ARCOLE", "PYRAMIDES", "ABOUKIR", "ALKMAER", "ZURICH", "HELIOPOLIS", "MARENGO", "HOHENLINDEN"], N: ["VALMY", "JEMMAPES", "FLEURUS", "MONTENOTTE"], S: ["HANAU", "MONTMIRAIL", "MONTEREAU", "LIGNY"] };
        const shieldM = name => reliefMat(160, 160, c => { rBlob(c, 80, 80, 79, 79, 0, .7); c.strokeStyle = gr(.95); c.lineWidth = 9; c.beginPath(); c.arc(80, 80, 72, 0, 7); c.stroke();
          let fs = 30; c.font = `700 ${fs}px Georgia, serif`; while (c.measureText(name).width > 118 && fs > 12) { fs--; c.font = `700 ${fs}px Georgia, serif`; }
          c.globalCompositeOperation = "source-over"; c.fillStyle = gr(.38); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(name, 80, 82); }, { ns: 3, ao: 3, base: [232, 224, 206] });
        const rim = new THREE.CylinderGeometry(.95, .95, .24, 20, 1, true).rotateX(Math.PI / 2), face = new THREE.CircleGeometry(.95, 20), sw = [], swX = [];
        const shield = (x, y, z, ry, name) => { M(rim.clone().rotateY(ry).translate(x, y, z), st3); M(face.clone().translate(0, 0, .12).rotateY(ry).translate(x, y, z), shieldM(name)); };
        for (const sz of [-1, 1]) { const z = sz * (D - .2 + .12), list = sz > 0 ? NAMES.E : NAMES.Wst;
          for (let k = 0; k < 11; k++) { const x = -W + 2.4 + k * (2 * W - 4.8) / 10; shield(x, AA + 3.6, z, sz > 0 ? 0 : Math.PI, list[sz > 0 ? k : 10 - k]);
            if (k < 10) sw.push([.6, 3.2, .22, x + (2 * W - 4.8) / 20, AA + 3.7, sz * (D - .2 + .11)]); } }
        for (const sx of [-1, 1]) { const x = sx * (W - .2 + .12), list = sx > 0 ? NAMES.N : NAMES.S, zs = [-7.6, -4, 4, 7.6];
          zs.forEach((z, k) => shield(x, AA + 3.6, z, sx * Math.PI / 2, list[sx > 0 ? 3 - k : k]));
          for (const z of [-5.8, 5.8, -9.4, 9.4]) swX.push([.22, 3.2, .6, sx * (W - .2 + .11), AA + 3.7, z]);
          M(new THREE.BoxGeometry(.2, 1.8, 1.4).translate(sx * (W - .2 + .1), AA + 3.7, 0), dark); }
        const swordM = reliefMat(48, 256, c => { c.fillStyle = gr(.3); c.fillRect(0, 0, 48, 256); rLimb(c, 24, 40, 24, 236, 7, .95); rLimb(c, 10, 70, 38, 70, 7, .95); rBlob(c, 24, 50, 7, 14, 0, 1);
          for (let i = 0; i < 8; i++) { rBlob(c, 13, 120 + i * 14, 6, 9, -.5, .75); rBlob(c, 35, 120 + i * 14, 6, 9, .5, .75); } rBlob(c, 24, 22, 13, 13, 0, .85); }, { ns: 4, ao: 3 });
        M(boxes(sw, true), [st3, st3, st3, st3, swordM, swordM]); M(boxes(swX, true), [swordM, swordM, st3, st3, st3, st3]);
        // Konsolen unter dem Kranzgesims
        const den = []; for (let x = -W; x <= W + .01; x += 1.2) for (const sz of [-1, 1]) den.push([.45, .45, .8, x, AT + 4.72, sz * (D + .85)]);
        for (let z = -D + .5; z <= D - .4; z += 1.2) for (const sx of [-1, 1]) den.push([.8, .45, .45, sx * (W + .85), AT + 4.72, z]);
        M(boxes(den), st3);

        const yb = Y0 + 7;
        for (const [file, x0, sz, wm, hm] of [["arc-aufbruch.png", PX, 1, 11.0, 12.4], ["arc-triumph.png", -PX, 1, 9.2, 11.35], ["arc-widerstand.png", -PX, -1, 9.9, 12.4], ["arc-frieden.png", PX, -1, 10.0, 12.6]]) {
          M(new THREE.BoxGeometry(8.6, 2.1, 3.6).translate(x0, Y0 + 5.95, sz * (D + 1.75 - .05)), st2);
          hmRelief(file, wm, hm, 3.1, m => { m.position.set(x0, yb, sz * D); if (sz < 0) m.rotation.y = Math.PI; }); }
        // Ruhmesgöttinnen: schräges Foto (mg_6877) per Homographie auf die Zwickelfläche entzerrt, links gespiegelt
        for (const sz of [-1, 1]) for (const sx of [-1, 1]) hmRelief("arc-ruhm.png", 8.85, 8.95, 1.1, m => { m.position.set(sz * sx * 4.975, 23.2, sz * D); m.rotation.y = sz < 0 ? Math.PI : 0; }, { sink: .06, ns: 40, ao: 6, flip: sx < 0, step: lite ? 6 : 4 });
        // Liegende Gestalten über den Querbögen (Foto der Schmalseite „Artillerie“, gleiche Tiefenrechnung)
        for (const sx of [-1, 1]) hmRelief("arc-zwickel-seite.png", 9.84, 4.5, .9, m => { m.position.set(sx * W, TS + .89, 0); m.rotation.y = sx * Math.PI / 2; }, { sink: .05, ns: 40, ao: 6, step: lite ? 6 : 4 });
        // Grab des Unbekannten Soldaten mit Flamme
        M(new THREE.BoxGeometry(1.6, .12, 2.6).translate(0, Y0 + .06, 0), dark);
        const fl = new THREE.MeshLambertMaterial({ color: "#FF9A3C", emissive: C("#FF7A20"), emissiveIntensity: .6 }); glowing.push([fl, 1]);
        M(new THREE.ConeGeometry(.25, .9, 6).translate(0, Y0 + .57, -1.5), fl);
      });
      lvTag(g, 2, () => {
        // Krone: Palmetten im Wechsel mit Masken, Löwenköpfe am Kranzgesims, Gitter auf dem Dach, Poller rund um die Terrasse
        const top2 = AA + 8.3, ps = new THREE.Shape(); ps.moveTo(-.3, 0); for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12), r = i % 2 ? .38 : .62; ps.lineTo(Math.cos(a) * r * .8, .35 + Math.sin(a) * r); } ps.lineTo(.3, 0); ps.lineTo(-.3, 0);
        const palG = new THREE.ExtrudeGeometry(ps, { depth: .14, bevelEnabled: false, curveSegments: 2 }).translate(0, 0, -.07), maskG = merge([new THREE.SphereGeometry(.34, 10, 7).scale(1, 1.15, .6), new THREE.SphereGeometry(.1, 6, 4).translate(0, -.05, .2)]);
        const pal = [], mask = [], put = (arr, x, z, ry) => arr.push([x, z, ry]);
        let k = 0; for (let x = -W + .6; x <= W - .5; x += 1.3, k++) for (const sz of [-1, 1]) put(k % 2 ? mask : pal, x, sz * (D + .05), sz > 0 ? 0 : Math.PI);
        k = 0; for (let z = -D + 1.4; z <= D - 1.3; z += 1.3, k++) for (const sx of [-1, 1]) put(k % 2 ? mask : pal, sx * (W + .05), z, sx * Math.PI / 2);
        const inst = (geo, list, y, m) => { const I = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(); list.forEach(([x, z, ry], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = true; g.add(I); };
        inst(palG, pal, top2, st3); inst(maskG, mask, top2 + .45, st3);
        const lion = []; for (let x = -W; x <= W + .01; x += 2.4) for (const sz of [-1, 1]) lion.push([x, sz * (D + 1.32), sz > 0 ? 0 : Math.PI]);
        for (let z = -D + 1.2; z <= D - 1.1; z += 2.4) for (const sx of [-1, 1]) lion.push([sx * (W + 1.32), z, sx * Math.PI / 2]);
        inst(merge([new THREE.SphereGeometry(.3, 8, 6).scale(1, .95, .7), new THREE.SphereGeometry(.15, 6, 4).scale(1, .8, 1).translate(0, -.08, .2)]), lion, AT + 6.25, st3);
        const bars = []; for (let x = -W + .6; x <= W - .6; x += .45) for (const sz of [-1, 1]) bars.push([.05, 1.5, .05, x, top2 + .75, sz * (D - .5)]);
        for (let z = -D + .6; z <= D - .6; z += .45) for (const sx of [-1, 1]) bars.push([.05, 1.5, .05, sx * (W - .5), top2 + .75, z]);
        M(boxes(bars), L("#8C9096"));
        const bol = []; for (let x = -26; x <= 26; x += 2.6) for (const sz of [-1, 1]) bol.push([.35, 1, .35, x, Y0 + .5, sz * 16]);
        for (let z = -13.4; z <= 13.4; z += 2.6) for (const sx of [-1, 1]) bol.push([.35, 1, .35, sx * 27, Y0 + .5, z]);
        M(boxes(bol), L("#E9E3D6"));
      });
      g.userData = { top: 50, crowd }; return g;
    },
    carousel() {
      // Karussell am Fuß des Hügels: Plattform, verzierter Fries, gestreiftes Dach mit Krone, Pferde auf goldenen Stangen in zwei Ringen
      const g = new THREE.Group(), tex = canvasTex(256, 32, c2 => { for (let k = 0; k < 16; k++) { c2.fillStyle = k % 2 ? "#C8102E" : "#FFF6E8"; c2.fillRect(k * 16, 0, 16, 32); } }); dispose.push(tex);
      const fr = canvasTex(256, 32, c2 => { c2.fillStyle = "#F3E3B5"; c2.fillRect(0, 0, 256, 32); c2.fillStyle = "#C9A227"; c2.fillRect(0, 0, 256, 4); c2.fillRect(0, 28, 256, 4);
        for (let k = 0; k < 16; k++) { c2.fillStyle = "#7FA7C9"; c2.fillRect(k * 16 + 3, 8, 10, 16); c2.fillStyle = "#FFF6D8"; c2.beginPath(); c2.arc(k * 16 + 8, 16, 2, 0, 7); c2.fill(); } }); dispose.push(fr);
      const gold = new THREE.MeshLambertMaterial({ color: "#E2B93B", emissive: C("#FFC040"), emissiveIntensity: 0 }), cream = L("#F6EBD3");
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.6, .5, 32).translate(0, .25, 0), L("#9C7B4E")));
      const spin = new THREE.Group(); g.add(spin);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.2, 16, 1, true).translate(0, 7.6, 0), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); roof.castShadow = true;
      const frieze = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 1.1, 32, 1, true).translate(0, 5.45, 0), new THREE.MeshLambertMaterial({ map: fr, side: THREE.DoubleSide, emissive: C("#FFF2C0"), emissiveIntensity: 0 }));
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, .35, 32).translate(0, .7, 0), cream);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4.6, 12).translate(0, 3.1, 0), new THREE.MeshLambertMaterial({ color: "#B8D0E0", emissive: C("#FFF2C0"), emissiveIntensity: 0 }));
      const crown = new THREE.Mesh(new THREE.SphereGeometry(.7, 10, 8).translate(0, 9.6, 0), gold), flag = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.4, .05).translate(0, 10.5, 0), gold);
      spin.add(roof, frieze, deck, core, crown, flag);
      const horses = [], hc = ["#FFFFFF", "#F4E2C8", "#5B3A29", "#E9E1D2", "#2B2B2B"];
      const horse = col => { const h = new THREE.Group(), m = L(col);
        h.add(new THREE.Mesh(new THREE.BoxGeometry(.45, .55, 1.5), m)); const n = new THREE.Mesh(new THREE.BoxGeometry(.3, .75, .35).translate(0, .3, .7), m); n.rotation.x = -.35; h.add(n);
        h.add(new THREE.Mesh(new THREE.BoxGeometry(.28, .3, .6).translate(0, .75, 1.05), m)); for (const [x, z] of [[-.15, .55], [.15, .55], [-.15, -.55], [.15, -.55]]) h.add(new THREE.Mesh(new THREE.BoxGeometry(.1, .6, .1).translate(x, -.5, z), m));
        h.add(new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .5).translate(0, .31, -.05), L("#C8102E"))); return h; };
      for (const [r, n] of [[6.3, 12], [4.2, 8]]) for (let k = 0; k < n; k++) { const a = (k + (r < 5 ? .5 : 0)) / n * Math.PI * 2;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.4, 5).translate(0, 3.1, 0), gold); pole.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); spin.add(pole);
        const h = horse(hc[(k + n) % hc.length]); h.position.set(Math.cos(a) * r, 2.2, Math.sin(a) * r); h.rotation.y = -a; spin.add(h); horses.push(h); }
      glowing.push([gold, 1], [frieze.material, .8], [core.material, .7]); g.userData = { spin, speed: .5, horses, top: 12 }; return g;
    },
    tertre() {
      // Place du Tertre: rote und weiße Schirme, Staffeleien mit Bildern, Maler auf Hockern, dazwischen Caféstühle
      const g = new THREE.Group(), pole = L("#333"), wood = L("#7A5A3C"), skin = L("#E0B48C"), arts = ["#4D96FF", "#F4D35E", "#90BE6D", "#FF8FAB", "#C77DFF", "#F28C28"].map(L);
      for (let k = 0; k < 12; k++) { const x = (k % 4 - 1.5) * 9 + (hash(k) - .5) * 2.5, z = (Math.floor(k / 4) - 1) * 9 + (hash(k + 4) - .5) * 2.5, ry = hash(k + 9) * Math.PI * 2;
        const u = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.1, 8).translate(0, 3.2, 0), L(k % 2 ? "#C8102E" : "#F4EFE6")); u.position.set(x, 0, z); u.castShadow = true; g.add(u);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.2, 4).translate(0, 1.6, 0), pole); p.position.set(x, 0, z); g.add(p);
        const st = new THREE.Group(); st.position.set(x, 0, z); st.rotation.y = ry; g.add(st);
        for (const [lx, rz] of [[-.35, .12], [.35, -.12]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.8, .05).translate(0, .9, 0), wood); leg.position.set(1.2 + lx, 0, .6); leg.rotation.z = rz; leg.rotation.x = -.15; st.add(leg); }
        const pic = new THREE.Mesh(new THREE.BoxGeometry(.9, .7, .05), arts[k % 6]); pic.position.set(1.2, 1.35, .48); pic.rotation.x = -.15; st.add(pic);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(1, .8, .03), L("#F4EFE6")); fr.position.set(1.2, 1.35, .5); fr.rotation.x = -.15; st.add(fr); pic.position.z = .56;
        if (k % 3 !== 2) { const body = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, .75, 6).translate(0, .95, 0), L(["#2E4057", "#6B4226", "#3D3D3D"][k % 3])); body.position.set(1.2, 0, 1.55); st.add(body);
          const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), skin); head.position.set(1.2, 1.48, 1.55); st.add(head);
          const beret = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .06, 8), L("#1A1A1A")); beret.position.set(1.2, 1.6, 1.55); st.add(beret);
          const stool = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .55, 6).translate(0, .28, 0), wood); stool.position.set(1.2, 0, 1.6); st.add(stool); }
        const pal = new THREE.Mesh(new THREE.BoxGeometry(.4, .5, .4).translate(0, .25, 0), wood); pal.position.set(-.8, 0, .4); st.add(pal); }
      g.userData.top = 7; return g;
    },
    wall() {
      // Le Mur des je t'aime: 40 m² dunkelblaue Emaillekacheln (Raster), weiße Schrift in vielen Sprachen, rote Splitter, schlichter Rahmen
      const tex = canvasTex(512, 200, c2 => { c2.fillStyle = "#14234F"; c2.fillRect(0, 0, 512, 200);
        c2.strokeStyle = "#2E3E6E"; c2.lineWidth = 1; for (let x = 0; x <= 512; x += 21) { c2.beginPath(); c2.moveTo(x, 0); c2.lineTo(x, 200); c2.stroke(); } for (let y = 0; y <= 200; y += 14) { c2.beginPath(); c2.moveTo(0, y); c2.lineTo(512, y); c2.stroke(); }
        c2.fillStyle = "#F2F2F2"; c2.font = "italic 11px sans-serif";
        const Wd = ["je t'aime", "ich liebe dich", "I love you", "te quiero", "ti amo", "seni seviyorum", "eu te amo", "kocham cię", "ik hou van jou", "jeg elsker deg", "s'agapó", "volim te", "rakastan sinua"];
        for (let k = 0; k < 120; k++) c2.fillText(Wd[(k * 7) % Wd.length], (k % 8) * 64 + hash(k) * 20, 12 + Math.floor(k / 8) * 13 + hash(k + 3) * 4);
        c2.fillStyle = "#D7263D"; for (let k = 0; k < 18; k++) { const x = hash(k + 40) * 500, y = hash(k + 60) * 190; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + 6 + hash(k) * 8, y + 3); c2.lineTo(x + 2, y + 8); c2.fill(); } }); dispose.push(tex);
      const g = new THREE.Group(), fr = L("#B9AE9A"), m = new THREE.Mesh(new THREE.BoxGeometry(10.4, 4, .5).translate(0, 2.4, 0), [fr, fr, fr, fr, new THREE.MeshLambertMaterial({ map: tex }), fr]);
      m.castShadow = true; g.add(m);
      const fb = new THREE.Mesh(new THREE.BoxGeometry(11.4, 5, .4).translate(0, 2.3, -.3), L("#8C8270")); fb.castShadow = true; g.add(fb);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(11.6, .25, .9).translate(0, 4.9, -.1), L("#6E655A")));
      g.userData.top = 7; return g;
    },
    funicular(mk) {
      // Zwei Gleise mit Schwellen auf einem Betonbett am Hang, zwei schräge Glaskabinen, Stationen oben und unten
      const g = new THREE.Group(), by = hAt(mk.x, mk.z);
      const lines = (data.funi.length ? data.funi : [[(mk.x - 3) * 10, (mk.z + 54) * 10, (mk.x - 3) * 10, (mk.z - 54) * 10], [(mk.x + 3) * 10, (mk.z + 54) * 10, (mk.x + 3) * 10, (mk.z - 54) * 10]]).slice(0, 2)
        .map(a => { let p = decode(a, 0); if (hAt(...p[0]) > hAt(...p.at(-1))) p = p.reverse(); return { p, len: pathLen(p) }; });   // von unten nach oben
      if (lines.length === 1) lines.push({ p: lines[0].p.map(([x, z]) => [x + 5.5, z]), len: lines[0].len });
      const BED = .7, conc = L("#BDB6A8"), steel = L("#8A9099"), dark = L("#3B3F46"), wood = L("#6B5544");
      const local = (x, y, z) => new THREE.Vector3(x - mk.x, y - by, z - mk.z);
      const slab = (path, w, h, yOff, mat, side = 0, drop = 0) => { const p = path.p;
        for (let k = 0; k + 1 < p.length; k++) { const [x0, z0] = p[k], [x1, z1] = p[k + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .1) continue;
          const y0 = hAt(x0, z0), y1 = hAt(x1, z1), sx = (z1 - z0) / l * side, sz = -(x1 - x0) / l * side;
          const o = new THREE.Mesh(new THREE.BoxGeometry(w, h + drop, l + .05).translate(0, (h - drop) / 2, 0), mat);
          o.position.copy(local((x0 + x1) / 2 + sx, (y0 + y1) / 2 + yOff, (z0 + z1) / 2 + sz)); o.rotation.order = "YXZ"; o.rotation.y = Math.atan2(x1 - x0, z1 - z0); o.rotation.x = -Math.atan2(y1 - y0, l);
          o.castShadow = o.receiveShadow = true; g.add(o); } };
      const sleepers = [];
      lines.forEach(path => {
        slab(path, 3.4, BED, 0, conc, 0, 2.5);                                   // Gleisbett, reicht in den Hang hinein
        for (const s2 of [-.72, .72]) slab(path, .12, .16, BED + .12, steel, s2);   // Schienen
        slab(path, .05, .05, BED + .14, dark, 0);                                   // Zugseil zwischen den Schienen
        for (const s2 of [-.72, .72]) slab(path, .5, .14, BED, conc, s2);         // Betonbalken unter den Schienen
        // keine Schwellen: die Schienen liegen auf Betonbalken (wie auf dem Foto)
      });
      const slI = new THREE.InstancedMesh(new THREE.BoxGeometry(2.0, .1, .3), L("#A9A296"), sleepers.length);
      sleepers.forEach((q, k) => { _m.compose(local(q.x, hAt(q.x, q.z) + BED + .07, q.z), _q.setFromEuler(_e.set(0, q.a, 0, "YXZ")), _s.set(1, 1, 1)); slI.setMatrixAt(k, _m); });
      slI.receiveShadow = true; g.add(slI);
      // Treppe neben den Gleisen (außen an beiden Seiten)
      const steps = [];
      lines.forEach((path, li) => { const o = lines[1 - li], q0 = at(path, 1), q1 = at(o, 1), ox = q0.x - q1.x, oz = q0.z - q1.z, ol = Math.hypot(ox, oz) || 1;
        for (let d = .3; d < path.len; d += .42) { const q = at(path, d); steps.push([q.x + ox / ol * 3.3, q.z + oz / ol * 3.3, q.a]); } });
      const stI = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, .34, .46), L("#CFC6B6"), steps.length);
      steps.forEach(([x, z, a], k) => { _m.compose(local(x, hAt(x, z) + .1, z), _q.setFromEuler(_e.set(0, a, 0, "YXZ")), _s.set(1, 1, 1)); stI.setMatrixAt(k, _m); });
      stI.castShadow = stI.receiveShadow = true; g.add(stI);
      // Geländer aus Metall zwischen Gleis und Treppe: Pfosten alle 2 m, oben ein Handlauf
      const posts = []; lines.forEach((path, li) => { const o = lines[1 - li], q0 = at(path, 1), q1 = at(o, 1), ox = q0.x - q1.x, oz = q0.z - q1.z, ol = Math.hypot(ox, oz) || 1;
        for (let d = 1; d < path.len; d += 2) { const q = at(path, d); posts.push([q.x + ox / ol * 1.9, q.z + oz / ol * 1.9]); }
        slab({ p: path.p.map(([x, z]) => [x + ox / ol * 1.9, z + oz / ol * 1.9]), len: path.len }, .07, .07, 1.15, L("#8A9099")); });
      const poI = new THREE.InstancedMesh(new THREE.BoxGeometry(.06, 1.2, .06).translate(0, .6, 0), L("#8A9099"), posts.length);
      posts.forEach(([x, z], k) => { _m.compose(local(x, hAt(x, z), z), _q.identity(), _s.set(1, 1, 1)); poI.setMatrixAt(k, _m); }); g.add(poI);
      // Grünstreifen zwischen den Gleisen
      const mid = { p: lines[0].p.map((q, k) => { const r = lines[1].p[Math.min(k, lines[1].p.length - 1)]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; }) }; mid.len = pathLen(mid.p);
      slab(mid, Math.max(.6, Math.hypot(lines[0].p[0][0] - lines[1].p[0][0], lines[0].p[0][1] - lines[1].p[0][1]) - 3.4), BED + .15, 0, L("#5E8F45"));
      // Stationen: Glasdach auf Stützen über beiden Gleisen
      const glassRoof = new THREE.MeshLambertMaterial({ color: "#CFE3EE", transparent: true, opacity: .55, emissive: C("#FFE3A0"), emissiveIntensity: 0 });
      glowing.push([glassRoof, .6]);
      const frame = L("#2E3440");
      for (const end of [0, 1]) {
        const a = end ? at(lines[0], lines[0].len - 4) : at(lines[0], 4), b2 = end ? at(lines[1], lines[1].len - 4) : at(lines[1], 4);
        const cx = (a.x + b2.x) / 2, cz = (a.z + b2.z) / 2, y = hAt(cx, cz) + BED, ry = a.a, st = new THREE.Group();
        st.position.copy(local(cx, y, cz)); st.rotation.y = ry; g.add(st);
        const W2 = Math.hypot(a.x - b2.x, a.z - b2.z) + 5;
        const box2 = (w, h, d, x, yy, z, mat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, yy, z); o.castShadow = true; st.add(o); return o; };
        box2(W2 + 1, .25, 11, 0, 5.2, 0, glassRoof); box2(W2 + 1.2, .3, .3, 0, 5.28, 5.5, frame); box2(W2 + 1.2, .3, .3, 0, 5.28, -5.5, frame);
        for (const sx of [-W2 / 2, W2 / 2]) for (const sz of [-5, 0, 5]) box2(.25, 5.2, .25, sx, 2.6, sz, frame);
        box2(W2 + 2, 1.2, 12, 0, -.6, 0, conc);                                                     // Bahnsteig
        box2(W2, 3.2, .2, 0, 1.6, end ? 5.6 : -5.6, new THREE.MeshLambertMaterial({ color: "#E9F1F8", transparent: true, opacity: .35 }));   // Glaswand am Ende
        box2(W2 + 1.4, .9, .5, 0, 5.9, end ? 5.72 : -5.72, L("#1C3F94"));                                 // Schild
      }
      // Kabinen: Boden und Dach folgen der Steigung, Stirnseiten bleiben senkrecht (wie die echten Wagen)
      const grade = (hAt(...lines[0].p.at(-1)) - hAt(...lines[0].p[0])) / lines[0].len;
      const shear = geo => { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + P.getZ(i) * grade); geo.computeVertexNormals(); return geo; };
      const glass = new THREE.MeshLambertMaterial({ color: "#6F8FA6", emissive: C("#FFE3A0"), emissiveIntensity: 0 });
      glowing.push([glass, .7]);
      // wie die echten Wagen (Foto): Querschnitt sechseckig, unten schmal, oben breit; graues Blech, lange Seitenscheiben, großes Frontfenster, schwarzer Keil unten
      const metal = new THREE.MeshLambertMaterial({ color: "#C4CBD0" }), ridge = L("#8B9399"), black = L("#1E2126"), lampM = new THREE.MeshLambertMaterial({ color: "#F3E6B5", emissive: C("#FFE9A8"), emissiveIntensity: .3 });
      const hex = new THREE.Shape([[-.75, .35], [.75, .35], [1.38, 1.45], [1.34, 3.25], [1.0, 3.75], [-1.0, 3.75], [-1.34, 3.25], [-1.38, 1.45]].map(([x, y]) => new THREE.Vector2(x, y)));
      const cabins = lines.map(() => { const c = new THREE.Group(); c.name = "kabine";
        const add = (geo, mat) => { const o = new THREE.Mesh(shear(geo), mat); o.castShadow = true; c.add(o); return o; };
        const part = (w, h, d, y, mat, x = 0, z = 0) => add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), mat);
        add(new THREE.ExtrudeGeometry(hex, { depth: 10, bevelEnabled: false }).translate(0, 0, -5), metal);          // Wagenkasten
        for (const sx of [-1, 1]) { part(.05, 1.55, 9.3, 1.62, glass, sx * 1.39); for (const mz of [-3.5, -1.2, 1.2, 3.5]) part(.2, 1.6, .16, 1.6, L("#3B4248"), sx * 1.38, mz); for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(.04, .04, 9.8).translate(sx * (.85 + k * .15), .55 + k * .24, 0), ridge); }
        for (const sz of [-1, 1]) { part(2.3, 1.55, .2, 1.62, glass, 0, sz * 5); part(1.5, .22, .2, 1.3, lampM, 0, sz * 5);           // Frontfenster und Leuchtband
          for (let k = 0; k < 3; k++) part(2.1 - k * .3, .05, .05, .55 + k * .25, ridge, 0, sz * 5.03);
          part(1.76, .85, 1.3, -.45, black, 0, sz * 4.4); part(.3, .3, .1, -.35, L("#D0D0C8"), -.6, sz * 5.06); part(.3, .3, .1, -.35, L("#D0D0C8"), .6, sz * 5.06); }   // schwarzer Keil mit Puffern
        part(1.2, .5, 7, -.2, black);                                                                                // Fahrgestell
        for (const z of [-3.2, 3.2]) for (const x of [-.72, .72]) part(.3, .45, .6, -.25, black, x, z);              // Räder; alle Teile mindestens 5 cm neben Schienen und Balken, sonst flackert es
        g.add(c); return c; });
      g.userData = { cabins, paths: lines, base: [mk.x, by, mk.z], bed: BED, top: 14 }; return g;
    }
  };
  // Wahrzeichen anderer Städte (z. B. welt/london/bauten.js) kommen als eigenes Modul dazu, mit den Helfern von hier
  // netz(typ): Form mit Farben je Punkt aus einer fertigen Netzdatei (city.netze), null, wenn sie fehlt
  const netz = t => { const n = NETZ[t]; if (!n) return null; const g = new THREE.BufferGeometry(), c = new Float32Array(n.farbe.length), f = new THREE.Color(); for (let i = 0; i < c.length; i += 3) { f.setRGB(n.farbe[i] / 255, n.farbe[i + 1] / 255, n.farbe[i + 2] / 255, THREE.SRGBColorSpace); c[i] = f.r; c[i + 1] = f.g; c[i + 2] = f.b; }
    g.setAttribute("position", new THREE.BufferAttribute(n.pos.slice(), 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(n.idx.slice(), 1)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (!(Math.abs(N.getX(i)) + Math.abs(N.getY(i)) + Math.abs(N.getZ(i)) > 1e-6)) N.setXYZ(i, 0, 1, 0);   // entartete Dreiecke: sonst schwarze Punkte
    return g; };
  netz.rumpf = t => NETZ[t]?.rumpf;
  if (opt.bauten) Object.assign(BUILD, opt.bauten({ THREE, L, C, lvTag, glowing, canvasTex, dispose, lite, hAt, netz, WL }));
  // Wahrzeichen in Vierteln, über denen noch Nebel liegt, sind nicht zu sehen: Dort steht nur ein leerer Platzhalter (David 23.12.: schneller laden).
  // Neue Viertel öffnen sich nur beim Öffnen der Welt (openD), darum fehlt später nichts; stilApi „alle“ baut sie nach.
  const markLeer = mk => { const o = new THREE.Group(); o.position.set(mk.x, hAt(mk.x, mk.z), mk.z); Object.assign(o.userData, { mk, leer: true, grow: W.mk.includes(mk.name) ? 1 : 0 }); o.visible = false; scene.add(o); return o; };
  const markBau = mk => {
    const o = (BUILD[mk.type] || BUILD.label)(mk); if (mk.type !== "funicular" && !window.__noMerge) mergeStatic(o); o.rotation.y = mk.rot || 0;
    const ba = o.userData.baseAt, bp = ba ? new THREE.Vector3(ba[0], 0, ba[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.rotation.y) : null;   // Bauten auf Sockel: Höhe vom Vorplatz
    o.position.set(mk.x, bp ? hAt(mk.x + bp.x, mk.z + bp.z) : hAt(mk.x, mk.z), mk.z);
    o.traverse(c => { if (c.isMesh) c.userData.mark = mk; }); o.userData.mk = mk; o.userData.grow = W.mk.includes(mk.name) ? 1 : 0; o.visible = false; scene.add(o);
    return o;
  };
  MARKS.forEach(mk => meta.forEach(m => { if (Math.hypot(m.x - mk.x, m.z - mk.z) < 8) markHide.add(m.i); }));
  const marks = MARKS.map(mk => mk.d > openD() ? markLeer(mk) : markBau(mk));
  // ---------- Baustelle: Wahrzeichen mit „bau“ (Wörter bis fertig) entstehen Schicht für Schicht – mit Gerüst, Turmdrehkränen und Arbeitern ----------
  renderer.localClippingEnabled = true;
  // Wörter bauen Häuser, Grammatik baut Wahrzeichen (David 23.12.2026): Die ersten Häuser im Viertel eröffnen die Baustelle (mk.at), fertig wird sie nur mit Grammatik-Bausteinen (LERN.grammatikBausteine).
  // Der höchste Stand bleibt (ROOT.gp), Verbautes bleibt verbaut (ROOT.gb je Wahrzeichen). Was vor der Umstellung schon stand, bleibt als Anteil stehen (W.ga). Ohne api.gramPunkte (Vorschau, Tests) gibt es genug Bausteine.
  let GP = api.gramPunkte ? (ROOT.gp = Math.max(ROOT.gp || 0, api.gramPunkte() || 0)) : Infinity, GB = ROOT.gb = ROOT.gb || {}, gKey = mk => tKey + "|" + mk.name;
  if (!W.ga) { W.ga = {}; const g0 = Math.max(0, api.gram?.() || 0);
    if (built) MARKS.forEach(mk => { if (!mk.bau || !markOn(mk) || W.mk.includes(mk.name)) return; const b = builtIn(mk.d); W.ga[mk.name] = clamp((b + (b >= mk.at ? Math.min(g0, Math.floor(mk.bau * .4)) : 0) - mk.at) / mk.bau, 0, 1); }); }
  const bauK = mk => Math.max(1, Math.round(mk.bau / (city.bausteinTeiler || 6))), steineOffen = mk => Math.max(0, Math.ceil(bauK(mk) * (1 - (W.ga[mk.name] || 0)) - 1e-6) - (GB[gKey(mk)] || 0));
  const sites = [], bauP = mk => !mk.bau || W.mk.includes(mk.name) || !steineOffen(mk) ? 1 : clamp((W.ga[mk.name] || 0) + (GB[gKey(mk)] || 0) / bauK(mk), 0, .999), markDone = m => markOn(m) && bauP(m) >= 1;
  // freie Bausteine auf die offenen Baustellen geben, eine nach der anderen
  function verteile() { let frei = GP - Object.values(GB).reduce((a, b) => a + b, 0), neu = false;
    for (const mk of MARKS) { if (frei <= 0) break; if (!mk.bau || !markOn(mk) || W.mk.includes(mk.name)) continue; const n = Math.min(frei, steineOffen(mk)); if (n > 0) { GB[gKey(mk)] = (GB[gKey(mk)] || 0) + n; frei -= n; neu = true; } }
    if (neu) api.save(); }
  const steineTxt = n => `${n} ${n === 1 ? "Grammatik-Baustein" : "Grammatik-Bausteine"}`;
  const _NM = new THREE.Matrix4(), boxM = (bag, m4, c, q) => { _n3.setFromMatrix4(_NM.makeRotationFromQuaternion(q)); const P = BOX36.p, Nn = BOX36.n, e = m4.elements, ne = _n3.elements;
    for (let i = 0; i < 36; i++) { const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = Nn[i * 3], ny = Nn[i * 3 + 1], nz = Nn[i * 3 + 2];
      vert(bag, e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14], ne[0] * nx + ne[3] * ny + ne[6] * nz, ne[1] * nx + ne[4] * ny + ne[7] * nz, ne[2] * nx + ne[5] * ny + ne[8] * nz, c, 0); } };
  const UPV = new THREE.Vector3(0, 1, 0), _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion();
  // Stab von a nach b (Quadratprofil t)
  const strut = (bag, ax, ay, az, bx, by, bz, t, c) => { _sb.set(bx - ax, by - ay, bz - az); const l = _sb.length(); if (l < .01) return; _sq.setFromUnitVectors(UPV, _sb.divideScalar(l)); boxM(bag, _sm.compose(_sa.set(ax, ay, az), _sq, _s.set(t, l, t)), c, _sq); };
  const cube = (bag, x, y, z, sx, sy, sz, c, ry = 0) => box(bag, x, y, z, ry, sx, sy, sz, c, 0);
  let bauTempo = 1; const siteMat = new THREE.MeshLambertMaterial({ vertexColors: true }), beaconMat = new THREE.MeshBasicMaterial({ color: "#FF2A1A" }),
    floodMat = new THREE.MeshBasicMaterial({ color: "#FFF1C2", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    lampMat = new THREE.MeshBasicMaterial({ color: "#FFF6D8" });
  const BAU_WORTE = [["le chantier", "die Baustelle"], ["la grue", "der Kran"], ["l'ouvrier", "der Bauarbeiter"], ["l'échafaudage", "das Gerüst"], ["la pierre", "der Stein"], ["le casque", "der Helm"]],
    RUFE = SAETZE.rufe;
  function signTex(name) { const c = document.createElement("canvas"); c.width = 512; c.height = 320; const x = c.getContext("2d");
    x.fillStyle = "#F7F3E8"; x.fillRect(0, 0, 512, 320); x.fillStyle = "#F2B233"; x.fillRect(0, 0, 512, 70); for (let i = -2; i < 14; i++) { x.fillStyle = i % 2 ? "#F2B233" : "#222"; x.beginPath(); x.moveTo(i * 40, 320); x.lineTo(i * 40 + 20, 300); x.lineTo(i * 40 + 60, 300); x.lineTo(i * 40 + 40, 320); x.fill(); }
    x.fillStyle = "#1C1C1C"; x.font = "bold 46px sans-serif"; x.textAlign = "center"; x.fillText("🏗️ LE CHANTIER", 256, 52); x.fillStyle = "#1C3F94"; x.font = "bold 30px sans-serif"; x.fillText(name, 256, 112, 490);
    x.font = "24px sans-serif"; x.fillStyle = "#333"; BAU_WORTE.slice(1, 5).forEach(([f, d], i) => { x.textAlign = "right"; x.font = "bold 24px sans-serif"; x.fillText(f, 250, 156 + i * 34); x.textAlign = "left"; x.font = "24px sans-serif"; x.fillText("· " + d, 262, 156 + i * 34); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  function makeSite(o) {
    const mk = o.userData.mk; o.userData.grow = 1; o.scale.y = 1; o.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), M4 = new THREE.Matrix4(), MI = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), Cv = new THREE.Vector3(), Q = new THREE.Vector3();
    // 1. Wo steht in welcher Höhe Bauwerk? Belegung je 3-m-Schicht auf einem 2,5-m-Raster (Bauwerk-Koordinaten), aus Punkten auf allen Dreiecken
    const CS = 2.5, BH = 3, occ = new Map(), key = (i, k) => (i + 2000) * 4096 + k + 2000; let lo = 1e9, hi = -1e9, ix0 = 1e9, ix1 = -1e9, iz0 = 1e9, iz1 = -1e9;
    let li = NaN, lk = 0, lb = 0;
    const put = p => { const i = Math.floor(p.x / CS), k = Math.floor(p.z / CS), b = Math.max(0, Math.floor(p.y / BH)); if (p.y < lo) lo = p.y; if (p.y > hi) hi = p.y;
      if (i === li && k === lk && b === lb) return; li = i; lk = k; lb = b;                  // gleiche Zelle wie der Punkt davor: schon eingetragen
      let s = occ.get(b); if (!s) occ.set(b, s = new Set()); s.add(key(i, k));
      if (i < ix0) ix0 = i; if (i > ix1) ix1 = i; if (k < iz0) iz0 = k; if (k > iz1) iz1 = k; };
    o.traverse(c => { if (!c.isMesh || c.userData.siteOwn) return; const P = c.geometry.attributes.position, I = c.geometry.index, n = I ? I.count : P.count, mats = [];
      if (c.isInstancedMesh) for (let k = 0; k < c.count; k++) { c.getMatrixAt(k, M4); mats.push(MI.copy(inv).multiply(c.matrixWorld).multiply(M4).clone()); } else mats.push(MI.copy(inv).multiply(c.matrixWorld).clone());
      for (const mm of mats) for (let t = 0; t + 2 < n; t += 3) { const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, d = I ? I.getX(t + 2) : t + 2;
        A.fromBufferAttribute(P, a).applyMatrix4(mm); B.fromBufferAttribute(P, b).applyMatrix4(mm); Cv.fromBufferAttribute(P, d).applyMatrix4(mm);
        const e = Math.max(A.distanceTo(B), B.distanceTo(Cv), Cv.distanceTo(A)), m = clamp(Math.ceil(e / 1.6), 1, 24);
        if (m === 1) { put(Q.copy(A).add(B).add(Cv).divideScalar(3)); continue; }
        for (let u = 0; u <= m; u++) for (let v = 0; u + v <= m; v++) put(Q.set(0, 0, 0).addScaledVector(A, u / m).addScaledVector(B, v / m).addScaledVector(Cv, (m - u - v) / m)); } });
    if (!occ.size) return null;
    // 2. Außenränder je Schicht (Flutfüllung von außen) → Gerüstfelder: Mitte, Richtung nach außen, Schicht
    const spots = [];
    for (const [b, s] of [...occ].sort((p, q) => p[0] - q[0])) {
      const out = new Set(), st = []; for (let i = ix0 - 1; i <= ix1 + 1; i++) for (const k of [iz0 - 1, iz1 + 1]) st.push([i, k]); for (let k = iz0 - 1; k <= iz1 + 1; k++) for (const i of [ix0 - 1, ix1 + 1]) st.push([i, k]);
      while (st.length) { const [i, k] = st.pop(), kk = key(i, k); if (i < ix0 - 1 || i > ix1 + 1 || k < iz0 - 1 || k > iz1 + 1 || out.has(kk) || s.has(kk)) continue; out.add(kk); st.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]); }
      for (const kk of s) { const i = Math.floor(kk / 4096) - 2000, k = kk % 4096 - 2000;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (out.has(key(i + dx, k + dz)) && (!o.userData.geruest || o.userData.geruest((i + .5) * CS, (k + .5) * CS))) spots.push({ b, x: (i + .5) * CS + dx * (CS / 2 + .9), z: (k + .5) * CS + dz * (CS / 2 + .9), dx, dz }); } }
    // nur Gerüstsäulen, die am Boden stehen oder mindestens 3 Schichten (9 m) hoch durchgehen – keine Bohlen quer über schräge Dächer
    { const col = new Map(), b0 = spots.length ? Math.min(...spots.map(p => p.b)) : 0; spots.forEach(p => { const k = Math.round(p.x * 10) + "," + Math.round(p.z * 10) + "," + p.dx + "," + p.dz; if (!col.has(k)) col.set(k, []); col.get(k).push(p); });
      const keep = new Set(); for (const list of col.values()) { list.sort((a, b) => a.b - b.b); let g = [list[0]]; const flush = () => { if (g.length >= 3 || g[0].b <= b0 + 1) g.forEach(p => keep.add(p)); };
        for (let k = 1; k < list.length; k++) { if (list[k].b === list[k - 1].b + 1) g.push(list[k]); else { flush(); g = [list[k]]; } } flush(); }
      for (let k = spots.length - 1; k >= 0; k--) if (!keep.has(spots[k])) spots.splice(k, 1); }
    // 2b. Bauphasen: Fundament/Krypta → Mauern/Schiff → Kuppeln → Turm. Zone je Rasterzelle: 1 = Turm (hohe Gruppe neben der höchsten), sonst 0
    const nxC = ix1 - ix0 + 1, nzC = iz1 - iz0 + 1, colMax = new Int16Array(nxC * nzC).fill(-1);
    for (const [b, set] of occ) for (const kk of set) { const i = Math.floor(kk / 4096) - 2000 - ix0, k = kk % 4096 - 2000 - iz0; if (i >= 0 && k >= 0 && i < nxC && k < nzC && b > colMax[k * nxC + i]) colMax[k * nxC + i] = b; }
    const hs = [...colMax].filter(b => b >= 4).sort((a, b) => a - b), Hn = Math.max(12, ((hs[Math.floor(hs.length * .6)] ?? 3) + 1) * BH), zone = new Uint8Array(nxC * nzC);
    { const tall = b => b * BH >= Hn + 12, comp = new Int32Array(nxC * nzC).fill(-1), comps = [];
      for (let c0 = 0; c0 < nxC * nzC; c0++) if (tall(colMax[c0]) && comp[c0] < 0) { const st = [c0], cells = [], id = comps.length; comp[c0] = id; let mx = 0;
        while (st.length) { const c = st.pop(); cells.push(c); mx = Math.max(mx, colMax[c]); const i = c % nxC, k = (c - i) / nxC;
          for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, kk = k + dk, n = kk * nxC + ii; if (ii >= 0 && kk >= 0 && ii < nxC && kk < nzC && comp[n] < 0 && tall(colMax[n])) { comp[n] = id; st.push(n); } } }
        comps.push({ cells, mx }); }
      const top = comps.reduce((a, c) => c.mx > (a?.mx ?? -1) ? c : a, null);
      comps.forEach(c => { if (c !== top && c.mx >= top.mx * .75) c.cells.forEach(n => zone[n] = 1); }); }
    const hasT = zone.some(z => z), cryptTop = Math.min(6, Hn - 6), TOP = hi + .5;
    const cutAt = (z, p) => p >= 1 ? 1e6 : p < .15 ? lerp(lo, cryptTop, p / .15) : p < .5 ? lerp(cryptTop, Hn, (p - .15) / .35) : z ? (p < .85 ? Hn : lerp(Hn, TOP, (p - .85) / .15)) : lerp(Hn, TOP, Math.min(1, (p - .5) / ((hasT ? .85 : 1) - .5)));
    const zoneAt = (x, z) => { const i = Math.floor(x / CS) - ix0, k = Math.floor(z / CS) - iz0; return i >= 0 && k >= 0 && i < nxC && k < nzC ? zone[k * nxC + i] : 0; };
    for (const sp of spots) { const z = zoneAt(sp.x - sp.dx * (CS / 2 + .9), sp.z - sp.dz * (CS / 2 + .9)), yb = sp.b * BH; let a = 0, b = 1; for (let it = 0; it < 18; it++) { const m = (a + b) / 2; if (cutAt(z, m) >= yb) b = m; else a = m; } sp.t = b; sp.z0 = z; }
    spots.sort((a, b) => a.t - b.t);
    const zTex = new THREE.DataTexture(new Uint8Array(nxC * nzC * 4).map((v, j) => j % 4 === 0 ? zone[j >> 2] * 255 : 255), nxC, nzC); zTex.magFilter = zTex.minFilter = THREE.NearestFilter; zTex.needsUpdate = true;
    const bauU = { uCutA: { value: 1e6 }, uCutT: { value: 1e6 }, uZone: { value: zTex }, uGrid: { value: new THREE.Vector4(ix0 * CS, iz0 * CS, nxC * CS, nzC * CS) }, uInv: { value: inv.clone() } };
    // 3. Gerüst als Instanzen: Stiele (innen + außen), Bohlen, Geländer; sortiert nach Schicht, sichtbar bis zur Bauhöhe
    const nS = spots.length, poleG = new THREE.BoxGeometry(.07, BH, .07).translate(0, BH / 2, 0), plankG = new THREE.BoxGeometry(1, .06, 1), railG = new THREE.BoxGeometry(1, .05, .05);
    const poles = new THREE.InstancedMesh(poleG, new THREE.MeshLambertMaterial({ color: "#A9AFB6" }), nS * 2), planks = new THREE.InstancedMesh(plankG, new THREE.MeshLambertMaterial({ color: "#B07A45" }), nS), rails = new THREE.InstancedMesh(railG, new THREE.MeshLambertMaterial({ color: "#D8DCE0" }), nS * 2);
    spots.forEach((p, n) => { const y = p.b * BH + (p.dx > 0 ? 0 : p.dx < 0 ? .04 : p.dz > 0 ? .08 : .12), tx = p.dz, tz = -p.dx, ry = Math.atan2(tx, tz);   // tx/tz: entlang der Wand; je Richtung 4 cm höher (Ecken überlappen sonst)
      for (const [k, off] of [[0, -.4], [1, .4]]) { _m.compose(_v.set(p.x + p.dx * off + tx * CS / 2, y, p.z + p.dz * off + tz * CS / 2), _q.identity(), _s.set(1, 1, 1)); poles.setMatrixAt(n * 2 + k, _m); }
      _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_v.set(p.x, y + BH - .03, p.z), _q, _s.set(.8, 1, CS + .02)); planks.setMatrixAt(n, _m);
      for (const [k, h] of [[0, 1.05], [1, .5]]) { _m.compose(_v.set(p.x + p.dx * .42, y + BH + h, p.z + p.dz * .42), _q.setFromEuler(_e.set(0, ry + Math.PI / 2, 0)), _s.set(CS, 1, 1)); rails.setMatrixAt(n * 2 + k, _m); } });
    const g = new THREE.Group(); g.add(poles, planks, rails); [poles, planks, rails].forEach(m => { m.castShadow = !small && !lite; m.receiveShadow = true; m.userData.siteOwn = 1; m.count = 0; m.frustumCulled = false; });
    // 4. Turmdrehkräne: zwei Stück schräg gegenüber, Ausleger über dem Bau
    const xs = [ix0 * CS, (ix1 + 1) * CS], zs = [iz0 * CS, (iz1 + 1) * CS], cx = (xs[0] + xs[1]) / 2, cz = (zs[0] + zs[1]) / 2, SD = zs[1] - zs[0];
    const YEL = C("#F2B705"), GR = C("#8F8B84"), DK = C("#2B3440"), WH = C("#ECEFF1"), cranes = [];
    for (const [px, pz, ph] of [[xs[0] - 8, cz - SD * .22, 0], [xs[1] + 8, cz + SD * .28, 2.1]]) {
      _v.set(px, 0, pz).applyMatrix4(o.matrixWorld); const gy = hAt(_v.x, _v.z) - o.position.y, H = Math.max(30, hi - gy + 14), L = Math.max(36, Math.hypot(cx - px, cz - pz) + 12), w = 1.8, bag = Bag(), sl = Bag();
      cube(bag, 0, gy - .5, 0, 5, 1.2, 5, GR);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strut(bag, a * w / 2, gy, b * w / 2, a * w / 2, gy + H, b * w / 2, .14, YEL);
      for (let y = gy, n = 0; y < gy + H - .1; y += 2, n++) for (let f = 0; f < 4; f++) { const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a1, b1] = c4[f], [a2, b2] = c4[(f + 1) % 4];
        strut(bag, a1 * w / 2, y, b1 * w / 2, a2 * w / 2, y, b2 * w / 2, .08, YEL); if (n % 2) strut(bag, a1 * w / 2, y, b1 * w / 2, a2 * w / 2, y + 2, b2 * w / 2, .07, YEL); else strut(bag, a2 * w / 2, y, b2 * w / 2, a1 * w / 2, y + 2, b1 * w / 2, .07, YEL); }
      // drehender Oberteil (Koordinaten relativ zur Mastspitze): Drehkranz, Führerhaus, Turmspitze, Ausleger, Gegenausleger mit Ballast, Abspannungen
      cube(sl, 0, 0, 0, 2.8, .8, 2.8, DK); cube(sl, 1.2, -1.6, 1.9, 1.7, 2.2, 1.6, YEL); cube(sl, 1.2, -1.2, 2.7, 1.4, 1.2, .12, C("#35506B"));
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strut(sl, a * .9, .8, b * .9, 0, 8, 0, .12, YEL);
      for (const z of [-.8, .8]) strut(sl, 0, .9, z, L, .9, z, .12, YEL); strut(sl, 0, 2.4, 0, L, 2.1, 0, .12, YEL);
      for (let x = 0, n = 0; x < L - .1; x += 2.4, n++) { const x2 = Math.min(L, x + 2.4); strut(sl, x, .9, -.8, x, .9, .8, .06, YEL); for (const z of [-.8, .8]) strut(sl, n % 2 ? x : x2, .9, z, n % 2 ? x2 : x, 2.4 - x * .3 / L, 0, .06, YEL); }
      for (const z of [-.86, .86]) strut(sl, 0, .9, z, -15, .9, z, .14, YEL); cube(sl, -9, .64, 0, 12, .15, 1.8, C("#9A9489"));
      for (let k = 0; k < 4; k++) cube(sl, -14.4 + k * .82, -1.6, 0, .7, 2.5, 2.2, C("#B3AEA4"));
      strut(sl, 0, 8, 0, L * .62, 2.3, 0, .05, DK); strut(sl, 0, 8, 0, -15, 1, 0, .05, DK);
      const crane = new THREE.Group(), mast = meshOf(bag, siteMat, !small && !lite), slew = meshOf(sl, siteMat, !small && !lite), top = new THREE.Group(); top.position.set(px, gy + H, pz); top.add(slew); crane.add(mast, top); mast.position.set(px, 0, pz);
      const tb = Bag(); cube(tb, -.8, -.4, -1, 1.6, .5, 2, DK); const trolley = meshOf(tb, siteMat, false); top.add(trolley);
      const cable = new THREE.Mesh(new THREE.BoxGeometry(.05, 1, .05).translate(0, -.5, 0), new THREE.MeshLambertMaterial({ color: "#2A2A2A" })); trolley.add(cable);
      const lb = Bag(); cube(lb, -.35, -.9, -.35, .7, .9, .7, C("#E2A400")); cube(lb, -1.1, -2.1, -.9, 2.2, .14, 1.8, C("#8B6A43")); for (let k = 0; k < 6; k++) cube(lb, -.9 + (k % 3) * .62, -1.96, -.7 + Math.floor(k / 3) * .72, .56, .5, .64, C("#E9E1D0"));
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strut(lb, 0, -.9, 0, a * 1, -1.96, b * .8, .02, DK);
      const load = meshOf(lb, siteMat, !small && !lite); trolley.add(load);
      [mast, slew, trolley, load, cable].forEach(m => m.userData.siteOwn = 1); g.add(crane);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), beaconMat); beacon.position.set(0, 8.3, 0); const beacon2 = beacon.clone(); beacon2.position.set(L, 2.6, 0); top.add(beacon, beacon2); beacon.userData.siteOwn = beacon2.userData.siteOwn = 1;
      const pile = { x: px + (px < cx ? 4 : -4), y: gy + .64, z: pz + 3.6 }, base = Math.atan2(-(cz - pz), cx - px);
      cranes.push({ top, trolley, cable, load, L, H, gy, ph, base, pile, px, pz, pose: { a: base, r: L * .55, h: gy + H - 8 }, q: [], beacons: [beacon, beacon2] });
      // Material am Kranfuß: Paletten mit Steinen
      const pb = Bag(); for (let k = 0; k < 5; k++) { const ax = px + (k % 3) * 2.6 - 2.6 + (px < cx ? 4 : -4), az = pz + Math.floor(k / 3) * 2.8 + 2.2; cube(pb, ax, gy, az, 2.2, .14, 1.8, C("#8B6A43")); cube(pb, ax, gy + .14, az, 2, .5 + (k % 2) * .5, 1.6, C("#E9E1D0")); }
      const piles = meshOf(pb, siteMat, false); piles.userData.siteOwn = 1; g.add(piles);
    }
    // 5. Arbeiter mit Helm und Warnweste (Instanzen), laufen auf den Bohlen oder am Boden
    const wb = Bag(), NAVY = C("#2D3A55"), VEST = C("#FF7A1A"), SKIN = C("#E2B48C"), HELM = C("#F7D417");
    cube(wb, -.1, 0, 0, .14, .8, .18, NAVY); cube(wb, .1, 0, 0, .14, .8, .18, NAVY); cube(wb, 0, .78, 0, .44, .62, .26, VEST); cube(wb, 0, 1.02, 0, .46, .07, .28, C("#E8EDF0"));
    cube(wb, -.29, .82, 0, .11, .56, .13, VEST); cube(wb, .29, .82, 0, .11, .56, .13, VEST); cube(wb, 0, 1.4, 0, .22, .24, .22, SKIN); cube(wb, 0, 1.6, 0, .3, .12, .32, HELM); cube(wb, 0, 1.6, .12, .3, .03, .14, HELM);
    const wg = meshOf(wb, siteMat, false).geometry, NW = lite ? 10 : small ? 16 : 26, workers = new THREE.InstancedMesh(wg, siteMat, NW); workers.userData.siteOwn = 1; workers.count = 0; workers.frustumCulled = false; g.add(workers);
    const crew = Array.from({ length: NW }, (_, k) => ({ k, sp: -1, t: hash(k * 7.7) * 6, v: .8 + hash(k * 3.1) * .6, ground: k % 4 === 0, p: new THREE.Vector3(), weg: 0, yaw: 0, geht: false }));
    // Baustrahler an den vier Ecken: Mast, Lampe, Lichtkegel (nur abends sichtbar)
    const flood = [];
    for (const [fx, fz] of [[xs[0] - 5, zs[0] - 5], [xs[1] + 5, zs[0] - 5], [xs[1] + 5, zs[1] + 5], [xs[0] - 5, zs[1] + 5]]) { _v.set(fx, 0, fz).applyMatrix4(o.matrixWorld); const fy = hAt(_v.x, _v.z) - o.position.y, mb = Bag();
      strut(mb, fx, fy, fz, fx, fy + 16, fz, .25, C("#6E737A")); const pole = meshOf(mb, siteMat, false); pole.userData.siteOwn = 1; g.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, .8, 1.4), lampMat); head.position.set(fx, fy + 16.4, fz); head.userData.siteOwn = 1; g.add(head);
      const tx = cx - fx, ty = (lo + hi) * .35 - (fy + 16), tz = cz - fz, len = Math.hypot(tx, ty, tz), cone = new THREE.Mesh(new THREE.CylinderGeometry(.5, 11, len, 20, 1, true).translate(0, -len / 2, 0), floodMat);
      cone.position.copy(head.position); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(tx, ty, tz).normalize()); cone.userData.siteOwn = 1; cone.renderOrder = 5; g.add(cone); flood.push(cone); }
    // Bauschild mit Wörtern, neben dem Steinlager des ersten Krans, Schrift nach außen
    { const pl = cranes[0].pile, dx0 = pl.x - cx, dz0 = pl.z - cz, dl = Math.hypot(dx0, dz0) || 1, ux = dx0 / dl, uz = dz0 / dl, sx = pl.x + ux * 5 - uz * 6, sz = pl.z + uz * 5 + ux * 6, ry = Math.atan2(ux, uz), px = -uz * 3, pz = ux * 3;
      _v.set(sx, 0, sz).applyMatrix4(o.matrixWorld); const sy = hAt(_v.x, _v.z) - o.position.y, sb = Bag();
      strut(sb, sx + px, sy, sz + pz, sx + px, sy + 7.6, sz + pz, .18, C("#5C4632")); strut(sb, sx - px, sy, sz - pz, sx - px, sy + 7.6, sz - pz, .18, C("#5C4632"));
      const post = meshOf(sb, siteMat, false); post.userData.siteOwn = 1; g.add(post);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.5).rotateY(ry), new THREE.MeshLambertMaterial({ map: signTex(mk.name) })); face.position.set(sx + ux * .02, sy + 5.55, sz + uz * .02); face.userData.siteOwn = 1; g.add(face);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.8).rotateY(ry + Math.PI), new THREE.MeshLambertMaterial({ color: "#3E4650" })); back.position.set(sx - ux * .2, sy + 5.55, sz - uz * .2); back.userData.siteOwn = 1; g.add(back); }
    g.visible = false; o.add(g);
    // geschnittene Kopien der Bauwerk-Materialien (Schnittebene = aktuelle Bauhöhe); nachts leuchtende Materialien bleiben in der Liste
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6), clones = new Map();
    const clip = c => { const arr = [].concat(c.material).map(m => { if (!clones.has(m)) { const q = m.clone(); q.clippingPlanes = [plane]; q.clipShadows = true; q.userData.side0 = m.side; clones.set(m, q);
      const eigen = m.userData.eigen && m.onBeforeCompile;                         // eigener Shader-Zusatz des Wahrzeichens (z. B. Nachtstrahler der Sagrada Família) bleibt erhalten
      q.onBeforeCompile = (sh, r) => { if (eigen) eigen.call(q, sh, r); Object.assign(sh.uniforms, bauU); sh.vertexShader = "uniform mat4 uInv; varying vec3 vLP;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvLP = (uInv * modelMatrix * wq).xyz; }");
        sh.fragmentShader = "uniform float uCutA; uniform float uCutT; uniform sampler2D uZone; uniform vec4 uGrid; varying vec3 vLP;\n" + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat bCut = texture2D(uZone, (vLP.xz - uGrid.xy) / uGrid.zw).r > .5 ? uCutT : uCutA; if (vLP.y > bCut) discard;")
          .replace("#include <color_fragment>", "#include <color_fragment>\n{ float f = smoothstep(bCut - 1.8, bCut - .3, vLP.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.0, .9, .72) + vec3(.03, .02, 0.0), f * .85); }"); };   // Bauphasen-Schnitt je Zone + frische Steine sandfarben
      q.customProgramCacheKey = () => "bau-frisch" + (m.userData.eigen || "");
      const gl = glowing.find(x => x[0] === m); if (gl) glowing.push([q, gl[1]]); } return clones.get(m); }); c.material = Array.isArray(c.material) ? arr : arr[0]; };
    o.traverse(c => { if (c.isMesh && !c.userData.siteOwn) clip(c); });
    const s = { o, mk, g, plane, bauU, cutAt, hasT, Hn, phase: -1, flood, occ, ix0, ix1, iz0, iz1, clones: [...clones.values()], spots, poles, planks, rails, workers, crew, cranes, lo, hi, BH, CS, cx, cz, p: -1, force: null, finished: false, fall: 0, sparkT: 0 };
    s.adopt = c => { clip(c); s.clones = [...clones.values()]; siteLevel(s, s.p); };          // später geladene Teile (Foto-Reliefs) mitschneiden
    o.userData.site = s; sites.push(s); s.p = W.mk.includes(mk.name) ? 1 : bauP(mk); s.pGoal = s.pRes = s.p; s.finished = s.p >= 1; siteLevel(s, s.p); return s;
  }
  const PH_TYP = { luxembourg: ["Fundament und Arkaden", "Fenster und Pilaster", "Balustraden, Saal und Uhr", "Steildächer, Kamine und Fahne"], medicis: ["Stufen und langes Becken", "Säulen mit Tropfsteinen", "Grotte mit dem Riesen Polyphem", "Wappen und Flussgötter"], sorbonne: ["Fundament und Säulen", "Kapellen und Fenster", "Giebel und Dächer", "Kuppel mit Rippen und goldenes Kreuz"], valdegrace: ["Fundament und Vorhalle", "Kapellen und Fenster", "Giebel, Dächer und Fensterkranz", "Kuppel, Laterne und goldenes Kreuz"], etienne: ["Fundament und Portal", "Kapellen und bunte Fenster", "Rosette, Strebebögen und Dach", "Spitzgiebel und Glockenturm"], colonne: ["Marmorsockel und Gitter", "Bronzesockel mit Löwe und Hähnen", "Säule mit goldenen Namen", "Kapitell, Galerie und goldener Geist der Freiheit"], hoteldeville: ["Fundament und Sockel", "Fenster, Säulen und Figuren", "Uhr, Balustraden und Gesimse", "steile Dächer und Glockentürmchen"], pontneuf: ["Pfeiler im Fluss", "die runden Bögen", "Kanzeln, Fahrbahn und Brüstung", "Laternen und König Heinrich zu Pferd"], cuttysark: ["Kiel und Kupferrumpf", "der schwarze Rumpf", "Deck, Boote und Galionsfigur", "Masten und Rahen"], camdentown: ["Fundament und Schächte", "rote Kacheln und Eingänge", "halbrunde Fenster und Namensband", "Ziegelgeschoss und Dach"], stables: ["Pflaster und Fundamente", "Torbogen und Buden", "Ziegelhäuser und Läden in den Bögen", "Dächer, Schirme und Roboter"], roundhouse: ["Fundament im Kreis", "Ziegelmauer und Strebepfeiler", "Türen, Plakate und Anbau", "Kegeldach und Laterne"], camdenlock: ["Ufer und Fundamente", "Gewölbe und Schleusenhaus", "Dingwall-Haus und Terrasse", "Dächer und Trauerweiden"], greenwichmarket: ["Fundament und Pflaster", "Eingangshaus und Stände", "das Glasdach", "das Glasdach"], sagrada: ["Krypta und Fundament", "Fassaden und Kirchenschiff", "Dach und kleine Türme", "die großen Türme mit dem Kreuz"], sacrecoeur: ["Fundament und Krypta", "Mauern und Kirchenschiff", "die Kuppeln", "der Glockenturm"], notredame: ["Fundament", "Mauern und Kirchenschiff", "Dach und Strebebögen", "die Türme"],
    chapelle: ["Fundament", "Unterkapelle", "Oberkapelle mit Glasfenstern", "der Dachreiter"], conciergerie: ["Fundament", "Mauern", "Dächer", "die Türme"], eiffel: ["Fundament und Pfeiler", "die erste Etage", "die zweite Etage", "die Spitze"],
    arc: ["Fundament", "Pfeiler und Bögen", "Gesims und Reliefs", "die Attika"], chaillot: ["Fundament", "Mauern", "Dächer und Terrassen", "die Pavillons"], birhakeim: ["Fundament", "Pfeiler", "Fahrbahn", "die Metro-Brücke"],
    pyramide: ["Baugrube und Halle", "Stahlgerüst", "Glasscheiben", "die Spitze"], pantheon: ["Fundament und Krypta", "Mauern und Säulenhalle", "Tambour mit Säulenkranz", "die Kuppel"], redmill: ["Fundament", "Mauern", "Dach", "die Mühlenflügel"], windmill: ["Fundament", "Mauern", "Dach", "die Mühlenflügel"],
    carrousel: ["Fundament", "Pfeiler und Bögen", "Gesims und Reliefs", "die Quadriga"], eustache: ["Fundament", "Mauern und Kirchenschiff", "Dach und Strebebögen", "der Turm"],
    pompidou: ["Fundament", "Stahlgerüst", "Glasfassade", "Rohre und Rolltreppe"], vosges: ["Fundament", "Sockel", "Gesims und Reiterstandbild", "das Reiterstandbild"] },
    PHASEN_OF = s => PH_TYP[s.mk.type] || ["Fundament", "Mauern", "Dach", "der Turm"], phaseOf = (s, p) => p < .15 ? 0 : p < .5 ? 1 : p < .85 || !s.hasT ? 2 : 3;
  function siteLevel(s, p) {
    const cA = s.cutAt(0, p), cT = s.cutAt(1, p), y = Math.max(cA, s.hasT ? cT : cA);
    s.bauU.uCutA.value = cA; s.bauU.uCutT.value = cT; s.plane.constant = p >= 1 ? 1e6 : s.o.position.y + y + .01;
    s.clones.forEach(m => { const sd = p >= 1 ? m.userData.side0 : THREE.DoubleSide; if (m.side !== sd) { m.side = sd; m.needsUpdate = true; } });
    let n = 0; while (n < s.spots.length && s.spots[n].t <= p) n++;
    s.poles.count = n * 2; s.planks.count = n; s.rails.count = n * 2; [s.poles, s.planks, s.rails].forEach(m => m.instanceMatrix.needsUpdate = true); s.nSpots = n; s.y = y;
    const ph = phaseOf(s, p); if (s.phase >= 0 && ph > s.phase && p < 1 && s.o.visible) { const wp = s.o.position; label("🏗️ Neue Bauphase: " + PHASEN_OF(s)[ph], wp.x, wp.y + Math.min(y, s.hi) + 14, wp.z, "bubble", 4.5); api.sound?.("good"); } s.phase = ph;
    s.g.visible = p < 1 || s.fall > 0; (s.late || []).forEach(([h, a]) => h.visible = p >= a);
  }
  // Kran-Ablauf: Liste von Zielposen { a: Drehwinkel, r: Laufkatze, h: Hakenhöhe, d: Dauer, go: bei Ende }; Hakenhöhe in Bauwerk-Koordinaten
  const cranePose = (c, x, z) => ({ a: Math.atan2(-(z - c.pz), x - c.px), r: clamp(Math.hypot(x - c.px, z - c.pz), 4, c.L - 1) });
  function deliver(s, c, step) {
    const cand = s.spots.slice(Math.max(0, s.nSpots - 60), s.nSpots);
    const sp = cand.length ? cand[Math.floor(Math.random() * cand.length)] : { x: s.cx, z: s.cz, dx: 0, dz: 0 }, tx = sp.x - sp.dx * (s.CS / 2 + .9), tz = sp.z - sp.dz * (s.CS / 2 + .9);
    const P = cranePose(c, c.pile.x, c.pile.z), Tg = cranePose(c, tx, tz), hi = c.gy + c.H - 7, wall = () => Math.max((sp.b ?? 0) * s.BH + s.BH, c.gy) + 2.15;
    c.load.visible = false; c.q.push({ ...P, h: hi, d: 2 }, { ...P, h: c.pile.y + 2.1, d: 1.4, go: () => { c.load.visible = true; } }, { ...P, h: hi, d: 1.6 }, { ...Tg, h: hi, d: 2.2 },
      { ...Tg, h: wall, d: 1.5 }, { ...Tg, h: wall, d: .35, go: () => { c.load.visible = false; s.pGoal = Math.min(1, s.pGoal + step); _v.set(tx, (sp.b ?? 0) * s.BH + s.BH, tz).applyMatrix4(s.o.matrixWorld); burst(_v.x, _v.y, _v.z, 26, "dust"); api.sound?.("tap"); } },
      { ...Tg, h: hi, d: 1.2 });
  }
  function stepCrane(c, s, dt) {
    if (!c.q.length) { c.pose.a += Math.sin(T * .3 + c.ph) * dt * .03; }
    else { const g = c.q[0]; if (!g.t) { g.t = 0; g.from = { ...c.pose }; } g.t += dt / g.d; const k = ease(Math.min(1, g.t)), h = typeof g.h === "function" ? g.h() : g.h;
      let da = g.a - g.from.a; da = Math.atan2(Math.sin(da), Math.cos(da)); c.pose.a = g.from.a + da * k; c.pose.r = lerp(g.from.r, g.r, k); c.pose.h = lerp(g.from.h, h, k);
      if (g.t >= 1) { c.q.shift(); g.go?.(); } }
    c.top.rotation.y = c.pose.a; c.trolley.position.x = c.pose.r; const len = Math.max(1, c.gy + c.H - c.pose.h); c.cable.scale.y = len; c.load.position.y = -len;
    const blink = NIGHT > .15 && (T + c.ph) % 1.4 < .7; c.beacons.forEach(b => b.visible = blink);
  }
  function stepSite(s, dt) {
    if (!s.o.visible) return;
    const tgt = s.force ?? bauP(s.mk);
    if (s.finished && tgt < 1 && s.force != null) { s.finished = false; s.fall = 0; s.g.position.y = 0; s.g.scale.setScalar(1); s.p = s.pGoal = s.pRes = tgt; siteLevel(s, tgt); }   // Vorschau: Regler zurück
    if (!s.finished && s.force != null && s.force >= 1 && s.p < 1) { s.cranes.forEach(c => { c.q.length = 0; c.load.visible = false; }); s.pGoal = s.pRes = 1; s.p = .9999; }   // Vorschau: Regler ganz rechts = sofort fertig, dann fallen Gerüst und Kräne weg
    if (!s.finished) {
      if (tgt < s.pGoal - 1e-4) { s.pGoal = s.pRes = tgt; s.cranes.forEach(c => { c.q.length = 0; c.load.visible = true; }); }
      for (const c of s.cranes) if (!c.q.length && tgt > s.pRes + 1e-4) { const step = Math.min(tgt - s.pRes, Math.max(1 / (s.mk.bau || 60), (tgt - s.pGoal) / 3)); s.pRes += step; deliver(s, c, step); }
      const p = Math.abs(s.pGoal - s.p) < .001 ? s.pGoal : s.p + (s.pGoal - s.p) * Math.min(1, dt * 2.5); if (p !== s.p) { s.p = p; siteLevel(s, p); }
      if (s.p >= 1) { s.finished = true; s.fall = .001; const wp = s.o.position; for (let k = 0; k < 5; k++) setTimeout(() => alive && burst(wp.x + (Math.random() - .5) * 40, wp.y + s.hi + 10 + Math.random() * 20, wp.z + (Math.random() - .5) * 40, 90, "fire"), k * 450); api.sound?.("up"); } }
    if (s.fall > 0) { s.fall += dt / 2.2; const f = Math.min(1, s.fall); s.g.position.y = -f * f * (s.hi + 20); if (f >= 1) { s.fall = 0; s.g.visible = false; s.g.position.y = 0; } return; }
    if (s.finished) return;
    s.cranes.forEach(c => stepCrane(c, s, dt));
    s.talkT = (s.talkT ?? 2) - dt; if (s.talkT < 0) { s.talkT = 5 + Math.random() * 5; const d = camera.position.distanceTo(s.o.position);
      if (d < 320 && s.crew.length) { const w = s.crew[Math.floor(Math.random() * s.crew.length)], txt = RUFE[Math.floor(Math.random() * RUFE.length)]; _v.copy(w.p);
        label("💬 " + txt, _v.x, _v.y + 2.6, _v.z, "bubble", 3.2, () => api.say?.(txt)); } }
    s.flood.forEach(f => f.material.opacity = NIGHT * .16); s.flood[0].parent.children.forEach(m => { if (m.material === lampMat) m.visible = NIGHT > .15; });
    // Arbeiter: Bohlen der oberen Schichten oder Boden nahe den Kränen
    const W2 = s.workers; W2.count = s.crew.length;
    for (const w of s.crew) {
      if (w.sp < 0 || w.sp >= s.nSpots || (!w.ground && w.sp < s.nSpots - 160) || hash(w.k + Math.floor(T / 25)) < .02) {
        if (w.ground || !s.nSpots) { const c = s.cranes[w.k % s.cranes.length]; w.sp = 0; for (let n = 0; n < 24; n++) { const b = 14 + n * 1.5; w.gx = c.top.position.x + (hash(w.k * 1.9 + n * 3.7) - .5) * b; w.gz = c.top.position.z + (hash(w.k * 2.3 + n * 5.1) - .5) * b;   // nie auf dem Kanal
            if (!KANAL || ![-3, 0, 3].some(d => { _v.set(w.gx + d, 0, w.gz).applyMatrix4(s.o.matrixWorld); return KANAL.nass(_v.x, _v.z); })) break; } }
        else { const k0 = Math.max(0, s.nSpots - 120); w.sp = k0 + Math.floor(hash(w.k * 5.3 + T) * (s.nSpots - k0)); } }
      w.t += dt * w.v; const sw = Math.sin(w.t * .6), walk = Math.abs(Math.cos(w.t * .6)) > .2;
      let x, y, z, ry;
      if (w.ground) { x = w.gx + sw * 3; z = w.gz; _v.set(x, 0, z).applyMatrix4(s.o.matrixWorld); y = hAt(_v.x, _v.z) - s.o.position.y; ry = Math.cos(w.t * .6) > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { const p = s.spots[w.sp], tx = p.dz, tz = -p.dx; x = p.x + tx * sw * 2.2; z = p.z + tz * sw * 2.2; y = (p.b + 1) * s.BH; ry = Math.atan2(tx, tz) + (Math.cos(w.t * .6) > 0 ? 0 : Math.PI); }
      _m.compose(_v.set(x, y + (walk ? Math.abs(Math.sin(w.t * 6)) * .05 : 0), z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)); W2.setMatrixAt(w.k, _m);
      _v.set(x, y, z).applyMatrix4(s.o.matrixWorld); const weit = Math.hypot(_v.x - w.p.x, _v.z - w.p.z); w.weg += weit < 2 ? weit : 0; w.p.copy(_v); w.yaw = ry + s.o.rotation.y; w.geht = walk;
      if (arbeiter(w)) W2.setMatrixAt(w.k, _hide);   // als echte Figur; Klötzchen nur noch in der Ferne
      if (!w.ground && w.k === s.sparkW && !walk) { _v.set(x, y + 1, z).applyMatrix4(s.o.matrixWorld); burst(_v.x, _v.y, _v.z, 3, "spark"); } }
    W2.instanceMatrix.needsUpdate = true; s.sparkT -= dt; if (s.sparkT < 0) { s.sparkT = 3 + Math.random() * 4; s.sparkW = Math.floor(Math.random() * s.crew.length); }
  }
  // Fertige Wahrzeichen brauchen weder Gerüst noch Kran; nur die Vorschau mit dem Regler (bauVorschau, stilApi) rüstet sie nach
  const bauNoetig = o => o.userData.mk.bau && !o.userData.leer && !o.userData.site;
  marks.forEach(o => { if (bauNoetig(o) && !W.mk.includes(o.userData.mk.name)) makeSite(o); });
  const alleSites = () => { marks.forEach(o => { if (bauNoetig(o)) makeSite(o); }); return sites; };
  // Echte 3D-Modelle (frei lizenziert, Quelle in stadt.json) ersetzen die gebauten Wahrzeichen, sobald sie geladen sind
  const photoMats = [];
  (async () => {
    const want = marks.filter(o => !o.userData.leer && (city.modelle || {})[o.userData.mk.name]); if (!want.length) return;
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import("../vendor/GLTFLoader.js"), import("../vendor/meshopt_decoder.module.js")]);
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      for (const o of want) {
        const md = city.modelle[o.userData.mk.name], gl = await loader.loadAsync(new URL(md.datei, cityUrl).href); if (!alive) return;
        const m = gl.scene; m.traverse(c => { if (!c.isMesh) return; if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals(); const old = c.material, mat = new THREE.MeshLambertMaterial({ map: old.map, emissive: C("#FFFFFF"), emissiveMap: old.map, emissiveIntensity: .7 });
          old.dispose(); c.material = mat; photoMats.push(mat); c.castShadow = c.receiveShadow = true; c.userData.mark = o.userData.mk; });
        const holder = new THREE.Group(); holder.add(m); m.position.set(-md.mitte[0], -md.boden, -md.mitte[1]); holder.scale.setScalar(md.skala); holder.rotation.y = (md.dreh || 0) * Math.PI / 180;
        o.children.slice().forEach(c => { c.visible = false; }); o.add(holder);
        if (md.oben) o.userData.top = md.oben;
      }
      applyTime();
    } catch (e) { console.warn("Modell nicht geladen", e); }
  })();

  // ---------- Leben: Menschen gehen auf Wegen und Gassen ----------
  const roadsAll = data.roads.map(r => ({ w: r[0] / 10, k: r[1], p: decode(r, 2) })).filter(r => r.p.length > 1).map(r => ({ ...r, len: pathLen(r.p) }));
  const nearOpen = (x, z) => { for (let d = 0; d <= shownD; d++) if (Math.hypot(x - DIST[d][1], z - DIST[d][2]) < 330) return true; return false; };
  const walkways = roadsAll.filter(r => r.k !== 3 && r.len > 25);
  const PEOPLE = lite ? 70 : small ? 120 : 190, TOUR = lite ? 40 : small ? 80 : 150, ALLP = PEOPLE + TOUR;
  let showPeople = true; try { showPeople = localStorage.getItem("vokabelkasten.welt.menschen") !== "0"; } catch (e) {}
  const pGeo = { leg: new THREE.BoxGeometry(.17, .86, .2).translate(0, -.43, 0), arm: new THREE.BoxGeometry(.12, .68, .14).translate(0, -.34, 0), body: new THREE.CylinderGeometry(.2, .17, .66, 8).translate(0, 1.22, 0),
    hip: new THREE.BoxGeometry(.36, .2, .22).translate(0, .92, 0), head: new THREE.SphereGeometry(.12, 10, 8).scale(1, 1.15, 1).translate(0, 1.71, 0), hair: new THREE.SphereGeometry(.13, 10, 6, 0, 6.3, 0, 1.7).translate(0, 1.73, -.01),
    shoe: new THREE.BoxGeometry(.17, .09, .28).translate(0, -.86, .04) };
  const ppl = {}; for (const k in pGeo) { ppl[k] = new THREE.InstancedMesh(pGeo[k], new THREE.MeshLambertMaterial(), /leg|arm|shoe/.test(k) ? ALLP * 2 : ALLP); ppl[k].visible = showPeople; ppl[k].castShadow = !/hair|shoe/.test(k); ppl[k].frustumCulled = false; scene.add(ppl[k]); }
  const SKIN = ["#F1C9A5", "#E0AC84", "#C68863", "#8D5A3B", "#5C3A26", "#F5D6BE"], JACKET = ["#1F2A44", "#D7263D", "#F2B705", "#2E7D4F", "#F4EFE6", "#6C4AB6", "#E07A5F", "#3D405B", "#1C3F94", "#8E9AAF", "#B5452A", "#2A9D8F"];
  const PANTS = ["#2B3A55", "#1E1E24", "#4A5568", "#7A7466", "#3B5B92"], HAIR = ["#1B1410", "#3B2417", "#6B4423", "#B5894E", "#D8C08A", "#8A8A8A"];
  const people = [];
  function pickWay() { const near = walkways.filter(r => nearOpen(r.p[0][0], r.p[0][1])), pool = near.length ? near : walkways; return pool[Math.floor(Math.random() * pool.length)]; }
  for (let k = 0; k < PEOPLE; k++) {
    const kid = hash(k * 3.3) < .22, p = { k, s: kid ? .72 + hash(k) * .08 : .95 + hash(k + 1) * .12, ph: hash(k + 2) * 6.28, sp: 1.1 + hash(k + 5) * .5 };
    const r = walkways.length ? pickWay() : null; Object.assign(p, r ? { r, d: Math.random() * r.len, dir: Math.random() < .5 ? 1 : -1, side: (Math.random() < .5 ? -1 : 1) * Math.max(0, r.w / 2 - .9) } : { stand: true, x: (hash(k) - .5) * 40, z: 30 + hash(k + 9) * 6 });
    people.push(p);
    ppl.head.setColorAt(k, C(SKIN[k * 7 % SKIN.length])); ppl.hair.setColorAt(k, C(HAIR[k * 5 % HAIR.length]));
    const jc = C(JACKET[k * 11 % JACKET.length]), pc = C(PANTS[k * 3 % PANTS.length]); ppl.body.setColorAt(k, jc); ppl.hip.setColorAt(k, pc);
    for (const side of [0, 1]) { ppl.leg.setColorAt(k * 2 + side, pc); ppl.arm.setColorAt(k * 2 + side, jc); ppl.shoe.setColorAt(k * 2 + side, C(hash(k + side) < .3 ? "#F4EFE6" : "#1A1A1E")); }
  }
  const pM = new THREE.Matrix4(), pL = new THREE.Matrix4(), pR = new THREE.Matrix4();
  function placePerson(p, x, z, yaw, swing, bob, arm) {
    const zu = geh.an; if (zu) { const dx = x - camera.position.x, dz = z - camera.position.z, sn = Math.sin(yaw), cs = Math.cos(yaw), vor = Math.abs(dx * sn + dz * cs), quer = dx * cs - dz * sn;   // beim Spazieren weichen sie aus
      if (vor < 4 && Math.abs(quer) < 1.1) { const m = (quer < 0 ? -1.1 : 1.1) - quer, w = m * clamp((4 - vor) / 2.4, 0, 1); x += cs * w; z -= sn * w; } }
    p.weg = (p.weg || 0) + Math.min(1, Math.hypot(x - (p.px ?? x), z - (p.pz ?? z))); p.px = x; p.pz = z; p.yw = yaw;
    pM.compose(_v.set(x, (p.y ?? hAt(x, z)) + .86 * p.s + bob, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(p.s * 1.25)); pM.multiply(pL.makeTranslation(0, -.86, 0));
    for (const k of ["body", "hip", "head", "hair"]) ppl[k].setMatrixAt(p.k, pM);
    for (const side of [0, 1]) { const sg = side ? 1 : -1;
      pL.makeTranslation(sg * .1, .86, 0).multiply(pR.makeRotationX(swing * sg)); pL.premultiply(pM); ppl.leg.setMatrixAt(p.k * 2 + side, pL); ppl.shoe.setMatrixAt(p.k * 2 + side, pL);
      pL.makeTranslation(sg * .27, 1.5, 0).multiply(pR.makeRotationX(arm ? arm[side] : -swing * sg * .9)).multiply(pR.makeRotationZ(sg * (arm ? -.32 : .08))); pL.premultiply(pM); ppl.arm.setMatrixAt(p.k * 2 + side, pL);
      if (p.tour && side) { pL.multiply(pR.makeTranslation(.06, -.7, 0)); tx.phone.setMatrixAt(p.t, arm ? pL : _hide); } }
    if (p.tour) { pL.makeTranslation(0, 1.25, -.2); pL.premultiply(pM); tx.bag.setMatrixAt(p.t, p.bag ? pL : _hide); pL.makeTranslation(0, 1.82, .02); pL.premultiply(pM); tx.cap.setMatrixAt(p.t, p.cap ? pL : _hide);
      pL.makeTranslation(-.32, 1.15, .05); pL.premultiply(pM); tx.flag.setMatrixAt(p.t, p.guide ? pL : _hide); }
    figur(p, swing, arm);
  }

  // ---------- Echte Figuren (frei lizenzierte Modelle) in zwei Stufen ----------
  // Nah: welt/figuren3.json (tools/figuren/figuren3.py), fünf Menschen mit Gesicht, Händen und echter Gehbewegung; Knochenmatrizen je Bild liegen in einer kleinen Textur.
  // Weiter weg: welt/figuren-fern.json (tools/figuren/fern.py), einfache Figuren, Beine/Arme bewegt der Shader. Klötzchen sieht man nur noch winzig in der Ferne (David 23.12.).
  const FIG = { an: false, slots: [], nah: [], R: lite ? 45 : small ? 70 : 90, r: 40, N: lite ? 24 : small ? 40 : 60, z: 0, RF: lite ? 180 : small ? 280 : 400 };
  const FIGT = ["Haut", "Haar", "Oben", "Unten", "Schuh"];
  (async () => { try {
    const d = await (await fetch(new URL("./figuren-fern.json", import.meta.url))).json(); if (!alive) return;
    const u8 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer;
    d.figuren.forEach(f => { const NN = ALLP + 60;   // 60: Bauarbeiter
      const V = k => new THREE.Vector3(...f.piv[k]), uni = { uLL: { value: V("legL") }, uLR: { value: V("legR") }, uAL: { value: V("armL") }, uAR: { value: V("armR") } };
      const fig = { teile: {}, pose: null, n: 0, max: NN, kopf: f.kopf };
      const poseA = new THREE.InstancedBufferAttribute(new Float32Array(NN * 4), 4); poseA.setUsage(THREE.DynamicDrawUsage); fig.pose = poseA;
      const mk = (geo, cls) => { const m = new THREE.MeshLambertMaterial({ flatShading: true }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uni);
          sh.vertexShader = "attribute float teil; attribute vec4 pose; uniform vec3 uLL, uLR, uAL, uAR;\nmat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }\nmat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }\n" +
            sh.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
            mat3 fR = mat3(1.0); vec3 fP = vec3(0.0);
            if (teil > 0.5) { if (teil < 1.5) { fP = uLL; fR = rX(pose.x); } else if (teil < 2.5) { fP = uLR; fR = rX(-pose.x); } else if (teil < 3.5) { fP = uAL; fR = rX(pose.y) * rZ(pose.w); } else { fP = uAR; fR = rX(pose.z) * rZ(-pose.w); } }
            objectNormal = fR * objectNormal;`).replace("#include <begin_vertex>", "#include <begin_vertex>\nif (teil > 0.5) transformed = fP + fR * (transformed - fP);"); };
        m.customProgramCacheKey = () => "figur"; const im = new THREE.InstancedMesh(geo, m, NN); geo.setAttribute("pose", poseA); im.count = 0; im.frustumCulled = false; im.castShadow = cls === "oben" || cls === "unten"; im.visible = showPeople; scene.add(im); return im; };
      for (const [cls, g] of Object.entries(f.fern)) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(new Int16Array(u8(g.p))).map(v => v / 4000), 3));
        geo.setAttribute("teil", new THREE.BufferAttribute(new Float32Array(new Uint8Array(u8(g.t))), 1)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(u8(g.i)), 1)); geo.computeVertexNormals(); fig.teile[cls] = mk(geo, cls); }
      if (!fig.teile.haar) { const [x, y, z, r] = f.kopf; fig.teile.haar = mk(new THREE.SphereGeometry(r * 1.12, 10, 6, 0, 6.3, 0, 1.45).scale(1, .9, 1.05).translate(x, y - r * .78, z - r * .08).toNonIndexed(), "haar");
        fig.teile.haar.geometry.setAttribute("teil", new THREE.BufferAttribute(new Float32Array(fig.teile.haar.geometry.attributes.position.count), 1)); }
      FIG.slots.push(fig); });
    FIG.an = true;
    const n = await (await fetch(new URL("./figuren3.json", import.meta.url))).json(); if (!alive) return;
    n.figuren.forEach(f => FIG.nah.push(figurNah(f, n.knochen, n.bilder, u8))); } catch (e) { console.warn("Figuren nicht geladen", e); } })();
  function figurNah(f, NB, bilder, u8) {
    const geo = new THREE.BufferGeometry(), M = new Int16Array(u8(f.m)), tex = new THREE.DataTexture(new Float32Array(M).map(v => v / 12000), NB * 3, M.length / (NB * 12), THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(new Int16Array(u8(f.p))).map(v => v / 12000), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(u8(f.n)), 3, true));
    geo.setAttribute("kn", new THREE.BufferAttribute(new Uint8Array(u8(f.k)), 4)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(u8(f.i)), 1));
    const farben = FIGT.map(t => { const a = new THREE.InstancedBufferAttribute(new Float32Array(FIG.N * 3), 3); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("f" + t, a); return a; });
    const bild = new THREE.InstancedBufferAttribute(new Float32Array(FIG.N), 1); bild.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("bild", bild);
    const patch = (m, bunt) => { m.onBeforeCompile = sh => { sh.uniforms.uKn = { value: tex };
        sh.vertexShader = `uniform highp sampler2D uKn; attribute vec4 kn; attribute float bild;${bunt ? FIGT.map(t => ` attribute vec3 f${t};`).join("") + " varying vec3 vFig; varying vec2 vWeste;" : ""}
          mat4 knM(float b, int z){ int x = int(b + .5) * 3; return transpose(mat4(texelFetch(uKn, ivec2(x, z), 0), texelFetch(uKn, ivec2(x + 1, z), 0), texelFetch(uKn, ivec2(x + 2, z), 0), vec4(0., 0., 0., 1.))); }
          mat4 knB(int z){ return knM(kn.y, z) + (knM(kn.x, z) - knM(kn.y, z)) * (kn.z / 255.); }\n` +
          sh.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = mat3(fgM) * objectNormal;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = (fgM * vec4(transformed, 1.)).xyz;")
            .replace("void main() {", `void main() {
            int z0 = int(bild), z1 = z0 >= ${bilder} ? z0 : (z0 + 1) % ${bilder}; mat4 fgM = knB(z0); if (z1 != z0) fgM += (knB(z1) - fgM) * fract(bild);
            ${bunt ? "vFig = kn.w < .5 ? fHaut : kn.w < 1.5 ? fHaar : kn.w < 2.5 ? fOben : kn.w < 3.5 ? fUnten : kn.w < 4.5 ? fSchuh : kn.w < 5.5 ? vec3(.88) : kn.w < 6.5 ? vec3(.02) : fHaut * vec3(.8, .5, .48); vWeste = vec2(kn.w > 1.5 && kn.w < 2.5 && fOben.r > 1.5 ? 1. : 0., position.y); if (vWeste.x > .5) vFig.r = 1.;" : ""}`);
        if (bunt) sh.fragmentShader = "varying vec3 vFig; varying vec2 vWeste;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
          diffuseColor.rgb *= vFig; if (vWeste.x > .9 && (abs(vWeste.y - 1.06) < .028 || abs(vWeste.y - 1.2) < .028)) diffuseColor.rgb = vec3(.8, .82, .8);   // Leuchtstreifen der Warnweste`); };
      m.customProgramCacheKey = () => "figurNah" + bunt; return m; };
    const im = new THREE.InstancedMesh(geo, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), true), FIG.N); im.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
    im.count = 0; im.frustumCulled = false; im.castShadow = true; im.visible = showPeople; scene.add(im);
    return { im, farben, bild, n: 0, schritt: f.schritt, frau: f.frau, hand: f.hand, kopf: f.kopf, bilder };
  }
  const _fc = new THREE.Color();
  function figur(p, swing, arm) {
    if (!FIG.an || !showPeople) return; const wd = Math.hypot(p.px - camera.position.x, p.pz - camera.position.z); if (wd > FIG.RF) return;
    const art = p.k % 7 < 3 ? 1 : 0;
    if (wd < FIG.R) { FIG.z += wd < FIG.r; if (wd < FIG.r && FIG.nah.length && nahFigur(p, art, swing, arm)) return weg(p); }
    const fig = FIG.slots[art], n = fig.n++;
    if (fig.n > fig.max) { fig.n = fig.max; return; }
    for (const [cls, im] of Object.entries(fig.teile)) { im.setMatrixAt(n, pM);
      const src = cls === "haut" ? [ppl.head, p.k] : cls === "haar" ? [ppl.hair, p.k] : cls === "oben" ? [ppl.body, p.k] : cls === "unten" ? [ppl.hip, p.k] : [ppl.shoe, p.k * 2]; src[0].getColorAt(src[1], _fc); im.setColorAt(n, _fc); }
    fig.pose.setXYZW(n, swing, arm ? arm[1] : -swing * .9, arm ? arm[0] : swing * .9, arm ? -.32 : 0); weg(p); }
  function weg(p) { for (const k of ["body", "hip", "head", "hair"]) ppl[k].setMatrixAt(p.k, _hide); for (const sd of [0, 1]) for (const k of ["leg", "shoe", "arm"]) ppl[k].setMatrixAt(p.k * 2 + sd, _hide); }
  const nM = new THREE.Matrix4();
  function nahFigur(p, frau, swing, arm) {
    const pool = FIG.nah.filter(f => f.frau === frau), f = pool[Math.floor(p.k / 7) % pool.length]; if (!f || f.n >= FIG.N) return false; const n = f.n++, s = p.s * (geh.an ? 1 : 1.25);
    nM.compose(_v.set(p.px, p.y ?? hAt(p.px, p.pz), p.pz), _q.setFromEuler(_e.set(0, p.yw, 0)), _s.setScalar(s)); f.im.setMatrixAt(n, nM);
    f.bild.setX(n, arm ? f.bilder + (arm[1] ? 1 : 2) : swing === 0 ? f.bilder : ((p.weg / (f.schritt * s) + p.ph) % 1) * f.bilder);
    [[ppl.head, p.k], [ppl.hair, p.k], [ppl.body, p.k], [ppl.hip, p.k], [ppl.shoe, p.k * 2]].forEach(([q, i], t) => { q.getColorAt(i, _fc); f.farben[t].setXYZ(n, _fc.r, _fc.g, _fc.b); });
    if (p.tour) {                                                                 // Handy, Mütze und Rucksack an die feinere Figur anpassen
      if (arm && arm[1]) tx.phone.setMatrixAt(p.t, pL.makeTranslation(0, f.hand[1] + .05, f.hand[2] + .03).premultiply(nM)); else tx.phone.setMatrixAt(p.t, _hide);
      if (p.cap) { const c = f.kopf[1] / .125; tx.cap.setMatrixAt(p.t, pL.makeTranslation(0, f.kopf[0] - .085, f.kopf[2]).multiply(pR.makeScale(c, 1, c * 1.12)).premultiply(nM)); } }
    return true; }
  // Bauarbeiter: dieselben Figuren mit Warnweste (fOben.r = 2 schaltet im Shader die Leuchtstreifen ein), Arbeitshose und Helm
  const HELM = (() => { const pr = [[0, .125], [.055, .118], [.1, .085], [.124, .03], [.128, 0], [.165, -.008], [.165, -.02], [.12, -.02]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
    const im = new THREE.InstancedMesh(new THREE.LatheGeometry(pr, 14).scale(1, 1, 1.14), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 60); im.count = 0; im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; })();
  const ARB = { n: 0, liste: [], helm: ["#F2C614", "#F2C614", "#F4F4F0", "#F2C614", "#2F6DB5"].map(c => C(c)), haut: ["#E2B48C", "#C98F66", "#8D5A3B", "#EBC4A2"].map(c => C(c)), haar: ["#2B1D14", "#4A3322", "#15110F"].map(c => C(c)), hose: ["#2D3A55", "#3B4048", "#5A4A38"].map(c => C(c)), weste: C("#FF6A10"), schuh: C("#3A2A1C") };
  function arbeiter(w) { if (!FIG.an || ARB.liste.length >= 60 || Math.hypot(w.p.x - camera.position.x, w.p.y - camera.position.y, w.p.z - camera.position.z) > FIG.RF) return false; ARB.liste.push(w); return true; }
  function arbeiterSetzen() {
    ARB.liste.forEach((w, i) => { const k = w.k, wd = Math.hypot(w.p.x - camera.position.x, w.p.z - camera.position.z), farben = [ARB.haut[k % 4], ARB.haar[k % 3], ARB.weste, ARB.hose[k % 3], ARB.schuh];
      const pool = FIG.nah.filter(f => !f.frau), f = pool[k % (pool.length || 1)], nah = f && wd < FIG.R && f.n < FIG.N, sl = FIG.slots[0]; let kopf;
      nM.compose(w.p, _q.setFromEuler(_e.set(0, w.yaw, 0)), _s.setScalar(1));
      if (nah) { const n = f.n++; f.im.setMatrixAt(n, nM); f.bild.setX(n, w.geht ? ((w.weg / f.schritt + k * .37) % 1) * f.bilder : f.bilder + (k % 5 === 2 ? 2 : 0));
        farben.forEach((c, t) => f.farben[t].setXYZ(n, t === 2 ? 2 : c.r, c.g, c.b)); kopf = f.kopf; }
      else { if (sl.n >= sl.max) return; const n = sl.n++, sw = w.geht ? Math.sin(w.weg * 3.8 + k) * .55 : 0; for (const [cls, im] of Object.entries(sl.teile)) { im.setMatrixAt(n, nM); im.setColorAt(n, farben[["haut", "haar", "oben", "unten", "schuh"].indexOf(cls)]); }
        sl.pose.setXYZW(n, sw, -sw * .9, sw * .9, 0); kopf = [sl.kopf[1], sl.kopf[3] * 1.12, sl.kopf[2]]; }
      const c = kopf[1] / .108; HELM.setMatrixAt(i, pL.makeTranslation(0, kopf[0] - .1, kopf[2]).multiply(pR.makeScale(c, c, c)).premultiply(nM)); HELM.setColorAt(i, ARB.helm[k % 5]); });
    HELM.count = ARB.liste.length; HELM.instanceMatrix.needsUpdate = true; if (HELM.instanceColor) HELM.instanceColor.needsUpdate = true; ARB.liste.length = 0; }
  function figurenStart() { FIG.slots.forEach(f => f.n = 0); FIG.nah.forEach(f => f.n = 0); FIG.z = 0; }
  function figurenEnde() { arbeiterSetzen(); FIG.r = clamp(FIG.r * (FIG.z > FIG.N ? .93 : FIG.z < FIG.N * .8 ? 1.03 : 1), 6, FIG.R);     // viele Menschen auf einmal: feine Figuren nur für die nächsten
    FIG.nah.forEach(f => { f.im.count = f.n; f.im.visible = f.n > 0; f.im.instanceMatrix.needsUpdate = f.bild.needsUpdate = true; f.farben.forEach(a => a.needsUpdate = true); });
    FIG.slots.forEach(f => { for (const im of Object.values(f.teile)) { im.count = f.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.visible = f.n > 0; } f.pose.needsUpdate = true; }); }

  // ---------- Touristen: an offenen Wahrzeichen auf Vorplätzen – schauen, fotografieren, schlendern, Gruppen mit Fähnchen ----------
  const _hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const tGeo = { phone: new THREE.BoxGeometry(.09, .16, .02), bag: new THREE.BoxGeometry(.3, .38, .16), cap: new THREE.SphereGeometry(.135, 10, 5, 0, 6.3, 0, 1.25).scale(1, .8, 1),
    flag: new THREE.BufferGeometry().copy(new THREE.CylinderGeometry(.015, .015, 2.2, 5).translate(0, 1.0, 0)) };
  { const fl = new THREE.BoxGeometry(.42, .3, .015).translate(.22, 1.95, 0), a = tGeo.flag.toNonIndexed(), b = fl.toNonIndexed(), pos = new Float32Array(a.attributes.position.count * 3 + b.attributes.position.count * 3);
    pos.set(a.attributes.position.array); pos.set(b.attributes.position.array, a.attributes.position.array.length); tGeo.flag = new THREE.BufferGeometry(); tGeo.flag.setAttribute("position", new THREE.BufferAttribute(pos, 3)); tGeo.flag.computeVertexNormals(); }
  const tx = {}; for (const k in tGeo) { tx[k] = new THREE.InstancedMesh(tGeo[k], new THREE.MeshLambertMaterial({ color: { phone: "#1A1A1E", bag: "#fff", cap: "#fff", flag: "#fff" }[k] }), Math.max(1, TOUR)); tx[k].frustumCulled = false; tx[k].castShadow = k === "bag"; tx[k].visible = showPeople; scene.add(tx[k]); }
  const tours = [], tGroups = [], _rc = new THREE.Raycaster(), _rv = new THREE.Vector3(), _rn = new THREE.Vector3(), _dn = new THREE.Vector3(0, -1, 0); let placeGroups = () => {};
  if (TOUR) {
    const TJ = ["#E63946", "#F4A261", "#2A9D8F", "#E9C46A", "#F1FAEE", "#457B9D", "#FF6B6B", "#6A4C93", "#8AC926", "#FFFFFF", "#1982C4", "#FFCA3A"], FL = ["#E63946", "#FFCA3A", "#1982C4", "#8AC926", "#FF6B6B"];
    const plz = (data.plazas || []).map(a => decode(a, 0)).filter(q => q.length > 2);
    const inPoly = (x, z, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
    const zones = marks.filter(o => !o.userData.leer && !/^(label|funicular|wall)$/.test(o.userData.mk.type)).map((o, mi) => {
      const mk = o.userData.mk, cr = o.userData.crowd, rot = o.rotation.y, cs = Math.cos(rot), sn = Math.sin(rot);
      const box = new THREE.Box3().setFromObject(o), hx = (box.max.x - box.min.x) / 2, hz = (box.max.z - box.min.z) / 2, R = Math.max(hx, hz);
      // Standfläche per Strahl von oben: Boden oder flache, niedrige Fläche des Bauwerks (Vorplatz, Treppenabsatz); Dächer und Wände nie
      const surf = (x, z) => { const g0 = hAt(x, z); _rc.set(_rv.set(x, g0 + 90, z), _dn); _rc.far = 120; const h = _rc.intersectObject(o, true).find(q => q.object.visible !== false && !q.object.isSprite);
        if (!h || h.point.y < g0 + .05) return g0; if (h.point.y > g0 + 9) return null; _rn.copy(h.face.normal).transformDirection(h.object.matrixWorld); return _rn.y > .93 ? h.point.y : null; };
      let pick;
      if (cr) {                                                     // eigene Standflächen des Bauwerks (z. B. Terrasse des Arc)
        pick = rnd => { for (let n = 0; n < 40; n++) { const r = cr.rects[Math.floor(rnd() * cr.rects.length)], lx = r[0] + rnd() * (r[2] - r[0]), lz = r[1] + rnd() * (r[3] - r[1]);
          if (cr.ok && !cr.ok(lx, lz)) continue; return { x: mk.x + lx * cs + lz * sn, z: mk.z - lx * sn + lz * cs, y: o.position.y + r[4] }; } return null; };
      } else {
        const near = plz.filter(q => q.some(([x, z]) => Math.hypot(x - mk.x, z - mk.z) < R + 90));
        pick = rnd => { for (let n = 0; n < 60; n++) { let x, z;
          if (near.length && n < 45 && rnd() < .65) { const q = near[Math.floor(rnd() * near.length)]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; q.forEach(([a, b]) => { x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, b); z1 = Math.max(z1, b); });
            x = x0 + rnd() * (x1 - x0); z = z0 + rnd() * (z1 - z0); if (!inPoly(x, z, q)) continue; }
          else { const a = rnd() * 6.283, d = R + 3 + rnd() * 10; x = mk.x + Math.cos(a) * d; z = mk.z + Math.sin(a) * d; }
          if (Math.hypot(x - mk.x, z - mk.z) > R + 110) continue; const y = surf(x, z); if (y === null) continue; return { x, z, y }; } return null; };
      }
      return { o, mk, pick, surf: cr ? null : surf, cx: (box.min.x + box.max.x) / 2, cz: (box.min.z + box.max.z) / 2, ty: box.min.y + Math.min(30, (box.max.y - box.min.y) * .35) };
    });
    let t = 0, seed = 11; const rnd = () => hash(seed++ * 1.37);
    const okAt = (zn, x, z) => { const q = zn.o.userData.crowd; if (!q) return true; const rot = zn.o.rotation.y, dx = x - zn.mk.x, dz = z - zn.mk.z, lx = dx * Math.cos(rot) - dz * Math.sin(rot), lz = dx * Math.sin(rot) + dz * Math.cos(rot);
      return q.rects.some(r => lx > r[0] && lx < r[2] && lz > r[1] && lz < r[3]) && (!q.ok || q.ok(lx, lz)); };
    const zw = zones.flatMap(z => z.mk.at === 0 ? [z, z, z] : [z]);                    // Hauptwahrzeichen des Viertels bekommt mehr Besucher
    for (let gi = 0; zw.length && t < TOUR; gi++) {
      const zn = zw[gi % zw.length], n = Math.min(TOUR - t, [1, 1, 2, 2, 2, 3, 4, 5, 7, 9][Math.floor(rnd() * 10)]), fc = FL[Math.floor(rnd() * FL.length)], grp = { zn, members: [], placed: false };
      tGroups.push(grp);
      for (let i = 0; i < n; i++) {
        const k = PEOPLE + t, kid = rnd() < .15, p = { k, t, tour: 1, zn, grp, x: 0, z: 0, y: 0, s: kid ? .74 + rnd() * .08 : .95 + rnd() * .12, sp: .55 + rnd() * .35, ph: rnd() * 6.28,
          guide: n >= 5 && !i, bag: rnd() < .45, cap: rnd() < .35, st: "look", tm: rnd() * 6, yaw: 0 };
        tours.push(p); grp.members.push(p); t++;
        ppl.head.setColorAt(k, C(SKIN[Math.floor(rnd() * SKIN.length)])); ppl.hair.setColorAt(k, C(HAIR[Math.floor(rnd() * HAIR.length)]));
        const jc = C(p.guide ? fc : TJ[Math.floor(rnd() * TJ.length)]), pc = C(rnd() < .35 ? "#D9C9A3" : PANTS[Math.floor(rnd() * PANTS.length)]); ppl.body.setColorAt(k, jc); ppl.hip.setColorAt(k, pc);
        for (const side of [0, 1]) { ppl.leg.setColorAt(k * 2 + side, pc); ppl.arm.setColorAt(k * 2 + side, jc); ppl.shoe.setColorAt(k * 2 + side, C(rnd() < .5 ? "#F4EFE6" : "#1A1A1E")); }
        tx.bag.setColorAt(p.t, C(["#2B3A55", "#D7263D", "#F2B705", "#1A1A1E", "#2E7D4F"][Math.floor(rnd() * 5)])); tx.cap.setColorAt(p.t, C(["#F4EFE6", "#1C3F94", "#D7263D", "#F2B705"][Math.floor(rnd() * 4)])); tx.flag.setColorAt(p.t, C(fc)); tx.phone.setColorAt(p.t, C("#1A1A1E"));
      }
    }
    // Gruppen erst aufstellen, wenn ihr Wahrzeichen ganz steht (Strahltest braucht die fertige Form); wenige pro Bild
    placeGroups = () => { let budget = 2; for (const g of tGroups) { if (g.placed || !budget) continue; const o = g.zn.o; if (!o.visible || o.userData.grow < 1 || (o.userData.site && !o.userData.site.finished)) continue; budget--;
      const c = g.zn.pick(rnd); if (!c) continue; g.placed = true;
      g.members.forEach((p, i) => { let x = c.x, z = c.z, y = c.y;
        for (let n = 0; i && n < 8; n++) { const a = rnd() * 6.283, d = .8 + rnd() * (g.members.length > 4 ? 2.6 : 1.2), nx = c.x + Math.cos(a) * d, nz = c.z + Math.sin(a) * d;
          if (g.zn.surf) { const ny = g.zn.surf(nx, nz); if (ny === null || Math.abs(ny - c.y) > .6) continue; x = nx; z = nz; y = ny; break; } else if (okAt(g.zn, nx, nz)) { x = nx; z = nz; break; } }
        Object.assign(p, { x, z, y, gx: c.x, gz: c.z, tx: x, tz: z }); }); } };
  }
  function hidePerson(p) { for (const k of ["body", "hip", "head", "hair"]) ppl[k].setMatrixAt(p.k, _hide); for (const sd of [0, 1]) for (const k of ["leg", "shoe", "arm"]) ppl[k].setMatrixAt(p.k * 2 + sd, _hide);
    if (p.tour) for (const k in tx) tx[k].setMatrixAt(p.t, _hide); }
  for (let k = PEOPLE + tours.length; k < ALLP; k++) hidePerson({ k });
  for (let t = tours.length; t < TOUR; t++) for (const k in tx) tx[k].setMatrixAt(t, _hide);
  function stepTourist(p, dt) {
    const o = p.zn.o; if (!p.grp.placed || !o.visible || o.userData.grow < .95 || (o.userData.site && !o.userData.site.finished)) { hidePerson(p); return; }
    const look = Math.atan2(p.zn.cx - p.x, p.zn.cz - p.z); p.tm -= dt;
    if (p.tm <= 0) { const r = Math.random();
      if (p.guide) { p.st = "guide"; p.tm = 6 + Math.random() * 8; }
      else if (r < .32) { p.st = "photo"; p.tm = 2 + Math.random() * 4; }
      else if (r < .62) { p.st = "look"; p.tm = 3 + Math.random() * 7; }
      else { const a = Math.random() * 6.283, d = 1 + Math.random() * 5, nx = p.gx + Math.cos(a) * d, nz = p.gz + Math.sin(a) * d;
        const ny = p.zn.surf ? p.zn.surf(nx, nz) : p.y; if ((p.zn.surf ? ny !== null && Math.abs(ny - p.y) < .3 : okInZone(p.zn, nx, nz))) { p.st = "walk"; p.tx = nx; p.tz = nz; p.tm = 20; } else { p.st = "look"; p.tm = 2; } } }
    if (p.st === "walk") { const dx = p.tx - p.x, dz = p.tz - p.z, l = Math.hypot(dx, dz);
      if (l < .15) { p.st = "look"; p.tm = 2 + Math.random() * 5; } else { const v = Math.min(l, p.sp * dt); p.x += dx / l * v; p.z += dz / l * v; p.yaw = Math.atan2(dx, dz);
        const ph = T * p.sp * 6 / p.s + p.ph; placePerson(p, p.x, p.z, p.yaw, Math.sin(ph) * .4, Math.abs(Math.cos(ph)) * .035); return; } }
    if (p.st === "guide") { p.yaw = look + Math.PI + Math.sin(T * .4 + p.ph) * .6; placePerson(p, p.x, p.z, p.yaw, 0, 0, [Math.sin(T * 1.3 + p.ph) * .5 - .9, 0]); return; }
    p.yaw = look + Math.sin(T * .2 + p.ph) * (p.st === "photo" ? .08 : .45);
    placePerson(p, p.x, p.z, p.yaw, 0, 0, p.st === "photo" ? [-1.75, -1.75] : undefined);
  }
  function okInZone(zn, x, z) { const q = zn.o.userData.crowd, rot = zn.o.rotation.y, dx = x - zn.mk.x, dz = z - zn.mk.z, lx = dx * Math.cos(rot) - dz * Math.sin(rot), lz = dx * Math.sin(rot) + dz * Math.cos(rot);
    return q.rects.some(r => lx > r[0] && lx < r[2] && lz > r[1] && lz < r[3]) && (!q.ok || q.ok(lx, lz)); }

  // ---------- Verkehr: Autos, Taxis, Busse auf den Busstraßen; Rechtsverkehr, in London (city.linksverkehr) Linksverkehr ----------
  const SEITE = city.linksverkehr ? -1 : 1;   // 1 = rechte Fahrbahnseite; Rechtsvektor zur Fahrtrichtung (sin a, cos a) ist (−cos a, sin a)
  const carWays = roadsAll.filter(r => (r.k === 1 || r.k === 2 || r.k === 3) && r.len > 30);
  const ends = new Map(); const key = ([x, z]) => Math.round(x / 4) + "," + Math.round(z / 4);
  carWays.forEach(r => { for (const [pt, e] of [[r.p[0], 0], [r.p.at(-1), 1]]) { const kk = key(pt); if (!ends.has(kk)) ends.set(kk, []); ends.get(kk).push([r, e]); } });
  const CARS = carWays.length ? (small ? 30 : 50) : 0;
  const cGeo = { body: new THREE.BoxGeometry(1.75, .62, 4.1).translate(0, .62, 0), cab: new THREE.BoxGeometry(1.55, .55, 2.1).translate(0, 1.2, -.2), glass: new THREE.BoxGeometry(1.58, .4, 2.0).translate(0, 1.22, -.2),
    wheel: new THREE.CylinderGeometry(.33, .33, .24, 10).rotateZ(Math.PI / 2), lf: new THREE.BoxGeometry(.32, .14, .06), lr: new THREE.BoxGeometry(.32, .12, .06) };
  const car = {}; for (const k in cGeo) { car[k] = new THREE.InstancedMesh(cGeo[k], new THREE.MeshLambertMaterial({ color: { body: "#fff", cab: "#fff", glass: "#26323F", wheel: "#1A1A1E", lf: "#FFF6D8", lr: "#C8102E" }[k], emissive: C(k === "lf" ? "#FFF2C0" : k === "lr" ? "#FF2030" : "#000"), emissiveIntensity: 0 }), Math.max(1, k === "wheel" ? CARS * 4 : /lf|lr/.test(k) ? CARS * 2 : CARS));
    car[k].castShadow = /body|cab/.test(k); car[k].frustumCulled = false; car[k].count = k === "wheel" ? CARS * 4 : /lf|lr/.test(k) ? CARS * 2 : CARS; scene.add(car[k]); }
  const CARC = ["#C9584A", "#EFE9DC", "#4A78A6", "#6E9A78", "#E2B955", "#8796A3", "#D98F5C", "#F4F0E7", "#3E566E", "#9CBCCB"];   // matte, klare Farben wie bei einem Modell, passend zu Häusern und Bäumen
  const cars = [];
  for (let k = 0; k < CARS; k++) { const near = carWays.filter(r => nearOpen(r.p[0][0], r.p[0][1])), pool = near.length > 3 ? near : carWays, r = pool[Math.floor(hash(k * 1.7) * pool.length)];
    cars.push({ k, r, d: hash(k) * r.len, dir: hash(k * 3) < .5 ? 1 : -1, v: 7 + hash(k * 9) * 4 }); const c = C(CARC[k % CARC.length]); car.body.setColorAt(k, c); car.cab.setColorAt(k, c); }
  const headPos = new Float32Array(Math.max(1, CARS * 2) * 3), headGlow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(headPos, 3)),
    new THREE.PointsMaterial({ map: glowT, size: 9, color: "#FFF1C8", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  headGlow.frustumCulled = false; scene.add(headGlow);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function placeCar(c, x, z, yaw) {
    c.px = x; c.pz = z; c.yaw = yaw;
    const fx = Math.sin(yaw) * 2, fz = Math.cos(yaw) * 2, slope = Math.atan2(hAt(x + fx, z + fz) - hAt(x - fx, z - fz), 4);
    pM.compose(_v.set(x, hAt(x, z), z), _q.setFromEuler(_e.set(-slope, yaw, 0, "YXZ")), _s.set(1, 1, 1));
    for (const k of ["body", "cab", "glass"]) car[k].setMatrixAt(c.k, pM);
    [[-.82, 1.35], [.82, 1.35], [-.82, -1.35], [.82, -1.35]].forEach(([wx, wz], i) => { pL.makeTranslation(wx, .33, wz).premultiply(pM); car.wheel.setMatrixAt(c.k * 4 + i, pL); });
    [-.6, .6].forEach((lx, i) => { pL.makeTranslation(lx, .72, 2.06).premultiply(pM); car.lf.setMatrixAt(c.k * 2 + i, pL); pL.makeTranslation(lx, .78, -2.06).premultiply(pM); car.lr.setMatrixAt(c.k * 2 + i, pL);
      _v.set(lx, .72, 2.4).applyMatrix4(pM); headPos.set([_v.x, _v.y, _v.z], (c.k * 2 + i) * 3); });
    autoModell(c);
  }
  // ---------- Echte Autos (frei lizenzierte Modelle, welt/autos4.json aus tools/autos/autos3.py und schlicht.py): matte Farben ohne Glanz, Lack je Auto eingefärbt ----------
  // Die Klötzchen oben sind nur noch zu sehen, bis die Modelle geladen sind (David 23.12.: „noch alte Autos, relativ klobig“).
  const AUTO = { an: false, typen: [], N: Math.max(1, CARS) };
  (async () => { try {
    const d = await (await fetch(new URL("./autos4.json", import.meta.url))).json(); if (!alive) return;
    const u8 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer;
    // Schlicht und matt, kantig schattiert: keine Spiegelung, kein Glanz (David 23.12.: fotoähnliche Autos passen nicht in die Stadt)
    const mat0 = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), lackMat = mat0(), restMat = mat0(), lichtMat = AUTO.lichtMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const a of d.autos) { const ty = { teile: {}, n: 0, name: a.name, hoehe: a.hoehe };
      for (const [k, t] of Object.entries(a.teile)) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(new Int16Array(u8(t.p))).map(v => v / 1000), 3));
        geo.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(u8(t.n)), 3, true)); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(new Uint8Array(u8(t.c))).map(v => Math.pow(v / 255, 2.2)), 3)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(u8(t.i)), 1));
        let mat = k === "lack" ? lackMat : k === "licht" ? lichtMat : restMat;
        if (k === "rad") { mat = mat0();   // Räder drehen sich um ihre Achse: je Ecke Achsmitte (y, z), je Auto Drehwinkel
          const P = geo.attributes.position, ax = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const z = P.getZ(i), A = a.achsen.reduce((b, q) => Math.abs(q[1] - z) < Math.abs(b[1] - z) ? q : b); ax[2 * i] = A[0]; ax[2 * i + 1] = A[1]; }
          geo.setAttribute("achse", new THREE.BufferAttribute(ax, 2)); const roll = new THREE.InstancedBufferAttribute(new Float32Array(AUTO.N), 1); geo.setAttribute("roll", roll); ty.roll = roll;
          mat.onBeforeCompile = sh => { sh.vertexShader = "attribute vec2 achse; attribute float roll;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec2 d = transformed.yz - achse; float cr = cos(roll), sr = sin(roll); transformed.yz = achse + vec2(d.x * cr + d.y * sr, -d.x * sr + d.y * cr); }"); };
          mat.customProgramCacheKey = () => "rad"; }
        const im = new THREE.InstancedMesh(geo, mat, AUTO.N); im.count = 0; im.frustumCulled = false; im.castShadow = k === "lack"; scene.add(im); ty.teile[k] = im; }
      AUTO.typen.push(ty); }
    // Weicher Schatten direkt unter dem Auto: Der Sonnenschatten allein ist dafür zu grob, das Auto schien zu schweben
    { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 10, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.62)"); g.addColorStop(.6, "rgba(0,0,0,.4)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      AUTO.schatten = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 5).rotateX(-Math.PI / 2).translate(0, .07, 0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), AUTO.N); AUTO.schatten.count = 0; AUTO.schatten.frustumCulled = false; scene.add(AUTO.schatten); }
    AUTO.taxi = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, .2, .26), new THREE.MeshLambertMaterial({ color: city.taxischild || "#F4F1E4", emissive: C(city.taxischild || "#FFF3C0"), emissiveIntensity: .35 }), AUTO.N); AUTO.taxi.count = 0; AUTO.taxi.frustumCulled = false; scene.add(AUTO.taxi); AUTO.tn = 0;
    AUTO.an = true; } catch (e) { console.warn("Autos nicht geladen", e); } })();
  const _ac = new THREE.Color(), _tm = new THREE.Matrix4(), TAXI = C(city.taxifarbe || "#2C3036");
  function autoModell(c) {
    if (!AUTO.an || !c.r) return;
    const taxi = c.k % 6 === 2, ty = AUTO.typen[taxi ? 2 : c.k % AUTO.typen.length], n = ty.n++;
    if (ty.roll) { let dd = c.d - (c.ld ?? c.d); if (dd < 0) dd = c.d; c.ld = c.d; c.rl = ((c.rl || 0) + dd / .3) % 6.2832; ty.roll.array[n] = c.rl; }
    for (const [k, im] of Object.entries(ty.teile)) { im.setMatrixAt(n, pM); if (k === "lack") { car.body.getColorAt(c.k, _ac); im.setColorAt(n, taxi ? TAXI : _ac); } }
    AUTO.schatten.setMatrixAt(AUTO.sn++, pM);
    if (taxi) { _tm.makeTranslation(0, ty.hoehe + .06, -.15).premultiply(pM); AUTO.taxi.setMatrixAt(AUTO.tn++, _tm); }
    for (const k of ["body", "cab", "glass"]) car[k].setMatrixAt(c.k, ZERO); for (let i = 0; i < 4; i++) car.wheel.setMatrixAt(c.k * 4 + i, ZERO);
    for (let i = 0; i < 2; i++) { car.lf.setMatrixAt(c.k * 2 + i, ZERO); car.lr.setMatrixAt(c.k * 2 + i, ZERO); } }   // eigene Lampen am Modell, sonst schweben die alten davor
  function autosStart() { AUTO.typen.forEach(t => t.n = 0); AUTO.tn = AUTO.sn = 0; }
  function autosEnde() { if (!AUTO.an) return; AUTO.typen.forEach(t => { for (const im of Object.values(t.teile)) { im.count = t.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }); AUTO.schatten.count = AUTO.sn; AUTO.schatten.instanceMatrix.needsUpdate = true; AUTO.taxi.count = AUTO.tn; AUTO.taxi.instanceMatrix.needsUpdate = true; AUTO.typen.forEach(t => { if (t.roll) t.roll.needsUpdate = true; }); AUTO.lichtMat.color.setScalar(.85 + NIGHT * 1.6); }
  function stepCar(c, dt) {
    c.d += c.v * dt;
    if (c.d > c.r.len) {         // am Ende: in eine anschließende Straße einbiegen, sonst wenden
      const endPt = c.dir > 0 ? c.r.p.at(-1) : c.r.p[0], next = (ends.get(key(endPt)) || []).filter(([r]) => r !== c.r);
      if (next.length) { const [r, e] = next[Math.floor(Math.random() * next.length)]; c.r = r; c.dir = e === 0 ? 1 : -1; } else c.dir *= -1;
      c.d = 0;
    }
    const dd = c.dir > 0 ? c.d : c.r.len - c.d, p = at(c.r, dd), yaw = p.a + (c.dir > 0 ? 0 : Math.PI), lane = Math.min(2.6, c.r.w / 4);
    placeCar(c, p.x - Math.cos(yaw) * lane * SEITE, p.z + Math.sin(yaw) * lane * SEITE, yaw);
  }
  // Busse auf der längsten Busstraße
  const busRoads = roadsAll.filter(r => r.k === 3);
  const busPath = busRoads.length ? (() => { let best = busRoads[0]; busRoads.forEach(r => { if (r.len > best.len) best = r; }); return best; })() : null;
  const buses = busPath ? [0, 1, 2].map(k => { const g = new THREE.Group();
    (city.doppeldecker   // London: roter Doppeldecker (ganz rot, zwei dunkle Fensterbänder, schwarzes Zielschild vorn)
      ? [[new THREE.BoxGeometry(2.5, 4.1, 11.2).translate(0, 2.45, 0), city.busfarbe], [new THREE.BoxGeometry(2.54, .95, 10.6).translate(0, 1.95, -.2), "#22303C"], [new THREE.BoxGeometry(2.54, .9, 10.8).translate(0, 3.55, 0), "#22303C"],
         [new THREE.BoxGeometry(2.2, .42, .06).translate(0, 4.15, 5.62), "#111214"], [new THREE.BoxGeometry(1.6, .2, .04).translate(0, 4.15, 5.66), "#F2B705"], [new THREE.BoxGeometry(2.46, .08, 11.1).translate(0, 4.53, 0), "#B00E26"]]
      : [[new THREE.BoxGeometry(2.5, 1.4, 12).translate(0, 1.1, 0), "#F4EFE6"], [new THREE.BoxGeometry(2.52, 1.0, 11.6).translate(0, 2.3, 0), city.busfarbe || "#2E8B57"], [new THREE.BoxGeometry(2.54, .7, 11.4).translate(0, 2.25, 0), "#22303C"], [new THREE.BoxGeometry(2.4, .15, 11.8).translate(0, 2.88, 0), "#E9EEF0"]])
      .forEach(([geo, c]) => { const m = new THREE.Mesh(geo, L(c)); m.castShadow = true; g.add(m); });
    for (const wz of [-4, 4]) for (const wx of [-1.2, 1.2]) { const w = new THREE.Mesh(cGeo.wheel, L("#1A1A1E")); w.scale.setScalar(1.5); w.position.set(wx, .5, wz); g.add(w); }
    scene.add(g); return { g, d: busPath.len * k / 3, dir: k === 1 ? -1 : 1 }; }) : [];

  // ---------- Tauben: fliegen um das höchste Wahrzeichen, picken davor auf dem Platz ----------
  const home = MARKS.find(m => m.type === "sacrecoeur") || MARKS[0] || { x: 0, z: 0 }, homeY = hAt(home.x, home.z);
  const BIRDS = small ? 40 : 60, FLY = Math.round(BIRDS * .56);
  const bGeo = { body: new THREE.SphereGeometry(.5, 10, 8).scale(.62, .6, 1), head: new THREE.SphereGeometry(.22, 8, 6).translate(0, .32, .5), neck: new THREE.SphereGeometry(.28, 8, 6).scale(1, 1.1, .9).translate(0, .16, .36),
    tail: new THREE.BoxGeometry(.36, .06, .5).translate(0, .02, -.68), beak: new THREE.ConeGeometry(.06, .18, 4).rotateX(Math.PI / 2).translate(0, .3, .76), wing: new THREE.BoxGeometry(1, .05, .5).translate(.5, 0, 0) };
  const bird = {}; for (const k in bGeo) { bird[k] = new THREE.InstancedMesh(bGeo[k], L({ body: "#8C93A1", head: "#6B7280", neck: "#4F7A6B", tail: "#4A505C", beak: "#E8C9A0", wing: "#9AA2B0" }[k]), k === "wing" ? BIRDS * 2 : BIRDS); bird[k].castShadow = /body|wing/.test(k); bird[k].frustumCulled = false; scene.add(bird[k]); }
  const plaza = () => ({ x: home.x - 24 + Math.random() * 48, z: home.z + 34 + Math.random() * 10 });
  const birds = Array.from({ length: BIRDS }, (_, k) => k < FLY ? { fly: 1, r: 26 + hash(k) * 30, a: hash(k + 1) * 6.28, y: homeY + 30 + hash(k + 2) * 18, v: .3 + hash(k + 3) * .2, scatter: 0, ph: hash(k + 4) * 6 }
    : { fly: 0, ...plaza(), yaw: hash(k) * 6.28, ph: hash(k + 5) * 6, up: 0 });

  // ---------- Tiere im Park: Eichhörnchen hüpfen bei den Bäumen in Grünflächen nahe am Blickpunkt; Rehe grasen im Gehege (city.rehe je Teil: [x, z, r]) ----------
  const TIERE = (() => { const inGruen = (x, z) => BD.green.some(a => a.k !== 2 && x > a.b[0] && x < a.b[2] && z > a.b[1] && z < a.b[3] && (() => { let c = false; const p = a.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; })());
    const Lm = c => new THREE.MeshLambertMaterial({ color: c }), grauM = Lm("#8D8A86"), hellM = Lm("#D8D2C8"), braunM = Lm("#8A5E3C"), dunkelM = Lm("#3A2A20"), fellM = Lm("#A07048");
    const teil = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    // Eichhörnchen (etwas größer als echt, damit man es sieht): Körper, Kopf, Ohren, buschiger Schwanz aus drei Kugeln
    const eich = () => { const g = new THREE.Group(), k = new THREE.Group(); g.add(k); teil(k, new THREE.SphereGeometry(.16, 8, 6).scale(.8, .8, 1.3), grauM, 0, .17, 0); teil(k, new THREE.SphereGeometry(.1, 8, 6), grauM, 0, .3, .2);
      teil(k, new THREE.SphereGeometry(.07, 6, 4).scale(.9, .7, 1), hellM, 0, .12, .1); for (const sx of [-.05, .05]) teil(k, new THREE.ConeGeometry(.025, .07, 4), grauM, sx, .41, .2);
      teil(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .14, -.16], [0, .2, -.34], [0, .42, -.4], [0, .56, -.28], [0, .58, -.16]].map(q => new THREE.Vector3(...q))), 10, .085, 6), grauM, 0, 0, 0);
      for (const sx of [-.055, .055]) teil(k, new THREE.SphereGeometry(.022, 5, 4), dunkelM, sx, .33, .28); g.userData.k = k; g.scale.setScalar(1.5); scene.add(g); return g; };
    // Damhirsch: Körper, Hals, Kopf, vier Beine, heller Spiegel hinten; Kopf senkt sich zum Grasen
    const reh = (k) => { const g = new THREE.Group(); teil(g, new THREE.CapsuleGeometry(.32, .9, 4, 8).rotateX(Math.PI / 2), fellM, 0, .95, 0); teil(g, new THREE.SphereGeometry(.2, 6, 5), hellM, 0, .95, -.62);
      for (const [x, z] of [[-.17, .42], [.17, .42], [-.17, -.42], [.17, -.42]]) teil(g, new THREE.CylinderGeometry(.045, .035, .8, 5), braunM, x, .42, z);
      const hals = new THREE.Group(); hals.position.set(0, 1.12, .5); g.add(hals); teil(hals, new THREE.CylinderGeometry(.1, .14, .6, 6).rotateX(-.6), fellM, 0, .22, .14);
      const kopf = teil(hals, new THREE.SphereGeometry(.15, 7, 5).scale(.8, .8, 1.4), fellM, 0, .48, .36); teil(hals, new THREE.SphereGeometry(.05, 5, 4), dunkelM, 0, .44, .56);
      if (k % 3 === 0) for (const sx of [-1, 1]) { teil(hals, new THREE.CylinderGeometry(.02, .025, .45, 4).rotateZ(sx * .5), dunkelM, sx * .12, .74, .28); teil(hals, new THREE.BoxGeometry(.2, .03, .12).rotateZ(sx * .3), dunkelM, sx * .24, .94, .28); }
      g.userData.hals = hals; scene.add(g); return g; };
    const NE = lite ? 6 : 12, eh = Array.from({ length: NE }, () => ({ g: eich(), x: 0, z: 0, tx: 0, tz: 0, t: 0, ph: Math.random() * 6, ok: false })); let mitte = [1e9, 1e9];
    const verteilen = () => { mitte = [cam.tx, cam.tz]; let rr = 0; const nah = treePts.filter(([x, z]) => Math.abs(x - cam.tx) < 70 && Math.abs(z - cam.tz) < 70 && inGruen(x, z)).sort((a, b) => Math.hypot(a[0] - cam.tx, a[1] - cam.tz) - Math.hypot(b[0] - cam.tx, b[1] - cam.tz)).slice(0, 8);
      eh.forEach((e, i) => { const t = nah.length ? nah[rr++ % nah.length] : null; e.ok = !!t; e.g.visible = e.ok; if (!t) return; e.bx = t[0]; e.bz = t[1]; e.x = e.tx = t[0] + (Math.random() - .5) * 10; e.z = e.tz = t[1] + (Math.random() - .5) * 10; e.t = Math.random() * 3; }); };
    const rd = city.rehe?.[teilFile], NR = rd ? (lite ? 3 : 6) : 0, rehe = Array.from({ length: NR }, (_, k) => { const a = k / NR * 6.28, r = rd[2] * .4 * Math.random(); return { g: reh(k), x: rd[0] + Math.cos(a) * r, z: rd[1] + Math.sin(a) * r, yaw: Math.random() * 6.28, t: Math.random() * 5, gehen: 0, ph: Math.random() * 6 }; });
    // Echte Modelle (Sketchfab, CC BY, Quelle in stadt.json): Grauhörnchen und Rothirsch, erst laden, wenn Tiere zu sehen sind; bis dahin bleiben die einfachen Formen
    // Hirsch: Beine schwingen beim Gehen und der Hals senkt sich zum Grasen, beides im Vertex-Shader (Modell: Kopf zeigt nach +z, Füße bei y 0)
    let modelle = 0;
    const tierShader = (m, u, ganz) => { m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uPh, uGehen, uKopf;").replace("#include <begin_vertex>", `#include <begin_vertex>
        { float hw = smoothstep(.85, .25, transformed.y) * (1. - step(1., ${ganz ? "1." : "0."}));
          float s = sin(uPh + (transformed.z > 0. ? 0. : 3.14) + (transformed.x > 0. ? 3.14 : 0.)) * .32 * uGehen;
          transformed.z += (.85 - transformed.y) * s * hw;
          float kw = ${ganz ? "1." : "smoothstep(.3, .62, transformed.z) * smoothstep(.8, 1.1, transformed.y)"};
          vec2 q = transformed.yz - vec2(1.1, .42); float c = cos(uKopf * kw), sn = sin(uKopf * kw);
          transformed.yz = vec2(1.1, .42) + vec2(q.x * c - q.y * sn, q.x * sn + q.y * c); }`); };
      m.customProgramCacheKey = () => "hirsch" + (ganz ? 1 : 0); };
    const ladeModelle = async () => { modelle = 1;
      try { const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import("../vendor/GLTFLoader.js"), import("../vendor/meshopt_decoder.module.js")]);
        const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), url = f => new URL("tiere/" + f, import.meta.url).href;
        const lam = (old, farbe) => { const mat = new THREE.MeshLambertMaterial({ map: old.map, color: C(farbe || "#FFFFFF") }); old.dispose(); return mat; };
        const [eG, hG] = await Promise.all([loader.loadAsync(url("eichhoernchen.glb")), rehe.length ? loader.loadAsync(url("hirsch.glb")) : null]); if (!alive) return;
        // Paris hat rote Eichhörnchen, London graue: das graue Modell wird in Paris rotbraun getönt
        const eM = []; eG.scene.traverse(c => { if (c.isMesh) { c.material = lam(c.material, city.eichhoernchen === "grau" ? "#FFFFFF" : "#E0A070"); eM.push(c); } });
        for (const e of eh) { const m = eG.scene.clone(); m.traverse(c => { if (c.isMesh) c.castShadow = true; }); e.g.userData.k.children.forEach(c => { c.visible = false; }); e.g.userData.k.add(m); e.g.scale.setScalar(1.25); }
        if (hG) rehe.forEach((r, k) => { const u = { uPh: { value: 0 }, uGehen: { value: 0 }, uKopf: { value: 0 } }, m = hG.scene.clone(); r.u = u;
          m.traverse(c => { if (!c.isMesh) return; const geweih = /Geweih/.test(c.material.name), ganz = geweih || /Augen/.test(c.material.name);
            if (geweih && k % 3) { c.visible = false; return; }   // nur jeder dritte ist ein Hirsch mit Geweih, die anderen sind Hirschkühe (etwas kleiner)
            c.material = lam(c.material, geweih ? "#C9B79A" : null); tierShader(c.material, u, ganz); c.castShadow = true; });
          r.g.children.forEach(c => { c.visible = false; }); r.g.add(m); r.g.userData.hals.visible = false; r.g.scale.setScalar(k % 3 ? .88 : 1); });
        modelle = 2; } catch (e) { console.warn("Tiermodelle nicht geladen", e); } };
    return { info: () => eh.filter(e => e.ok).map(e => [Math.round(e.x), Math.round(e.z)]), step(dt) {
      const zeigen = cam.dist < 260 && NIGHT < .5; if (!modelle && (zeigen || (rehe.length && cam.dist < 450))) ladeModelle(); if (zeigen && Math.hypot(cam.tx - mitte[0], cam.tz - mitte[1]) > 70) verteilen();
      for (const e of eh) { e.g.visible = zeigen && e.ok; if (!e.g.visible) continue; e.t -= dt;
        if (e.t < 0) { if (Math.hypot(e.tx - e.x, e.tz - e.z) < .1) { e.tx = e.bx + (Math.random() - .5) * 12; e.tz = e.bz + (Math.random() - .5) * 12; e.t = .6 + Math.random() * 2.5; } }
        const dx = e.tx - e.x, dz = e.tz - e.z, l = Math.hypot(dx, dz), hop = l > .05 && e.t < 0;
        if (hop) { const v = Math.min(l, 2.6 * dt); e.x += dx / l * v; e.z += dz / l * v; e.g.rotation.y = Math.atan2(dx, dz); e.ph += dt * 14; } else e.ph = 0;
        e.g.position.set(e.x, hAt(e.x, e.z) + (hop ? Math.abs(Math.sin(e.ph)) * .25 : 0), e.z); e.g.userData.k.rotation.x = hop ? 0 : -.25 * (Math.sin(T * .7 + e.x) > .6 ? 1 : 0); }
      for (const r of rehe) { const sicht = Math.hypot(camera.position.x - r.x, camera.position.z - r.z) < 450; r.g.visible = sicht; if (!sicht) continue; r.t -= dt;
        if (r.t < 0) { r.gehen = Math.random() < .35 ? 1 : 0; r.t = 3 + Math.random() * 7; if (r.gehen) r.yaw += (Math.random() - .5) * 2; }
        const dxr = r.x - rd[0], dzr = r.z - rd[1]; if (Math.hypot(dxr, dzr) > rd[2] * .8) r.yaw = Math.atan2(-dxr, -dzr);
        if (r.gehen) { r.x += Math.sin(r.yaw) * .7 * dt; r.z += Math.cos(r.yaw) * .7 * dt; }
        r.g.position.set(r.x, hAt(r.x, r.z), r.z); r.g.rotation.y = r.yaw; r.g.userData.hals.rotation.x = r.gehen ? 0 : .9 + Math.sin(T * 2 + r.ph) * .08;
        if (r.u) { r.ph += dt * (r.gehen ? 5.5 : 0); r.u.uPh.value = r.ph; r.u.uGehen.value += ((r.gehen ? 1 : 0) - r.u.uGehen.value) * Math.min(1, dt * 4); r.u.uKopf.value += ((r.gehen ? 0 : 1.75 + Math.sin(T * .8 + r.ph) * .08) - r.u.uKopf.value) * Math.min(1, dt * 1.5); } } } }; })();

  // ---------- Wolken am Himmel, Nebel über geschlossenen Vierteln, Sterne ----------
  const puff = puffTex(); dispose.push(puff);
  // Wolkendecke: eine Kuppel um die Kamera, das Rauschbild zieht in zwei Lagen darüber. Wie dicht und wie dunkel, bestimmt das Wetter (wetterSetzen, David 23.12.).
  // Sie liegt ganz hinten (Tiefe am Anschlag); über blauem Himmel scheint der Verlauf hinter der Grafik durch
  const wolkBild = (() => { const n = 256, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), im = g.createImageData(n, n), glatt = t => t * t * (3 - 2 * t);
    const lagen = [4, 8, 16, 32, 64].map((f, l) => Float32Array.from({ length: f * f }, (_, k) => hash(k * 1.37 + l * 91.7)));   // Gitter mit Rand an Rand: Das Bild wiederholt sich ohne Naht
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, a = .5; for (let l = 0; l < 5; l++) { const f = 4 << l, L = lagen[l], u = x / n * f, w = y / n * f, i = u | 0, j = w | 0, p = glatt(u - i), q = glatt(w - j), i1 = (i + 1) % f, j1 = (j + 1) % f;
        v += a * lerp(lerp(L[j * f + i], L[j * f + i1], p), lerp(L[j1 * f + i], L[j1 * f + i1], p), q); a *= .5; }
      const k = (y * n + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = clamp((v / .97 - .5) * 1.7 + .5, 0, 1) * 255; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; dispose.push(t); return t; })();
  const HI = { uBild: { value: wolkBild }, uZeit: { value: 0 }, uDicht: { value: .4 }, uHell: { value: C("#fff") }, uDunkel: { value: C("#fff") }, uHor: { value: C("#fff") } };
  const wolken = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ uniforms: HI, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vR; void main() { vR = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }",
    fragmentShader: `uniform sampler2D uBild; uniform float uZeit, uDicht; uniform vec3 uHell, uDunkel, uHor; varying vec3 vR;
      void main() { vec3 r = normalize(vR); if (r.y < 0.0) discard; vec2 p = r.xz / (r.y + 0.16);
        float n = texture2D(uBild, p * 0.13 + vec2(uZeit, uZeit * 0.4)).r * 0.65 + texture2D(uBild, p * 0.31 + vec2(uZeit * 1.7, -uZeit * 0.3)).r * 0.35;
        float s = 1.0 - uDicht, a = smoothstep(s - 0.1, s + 0.16, n), dick = smoothstep(s, s + 0.45, n);
        float m = texture2D(uBild, p * 0.13 + vec2(uZeit, uZeit * 0.4) + vec2(0.02, 0.03)).r;                     // etwas versetzt: Die eine Seite der Wolke liegt im Licht
        vec3 f = mix(uHell, uDunkel, clamp(dick * 0.75 + (m - n) * 1.2, 0.0, 1.0));
        gl_FragColor = vec4(mix(uHor, f, smoothstep(0.0, 0.22, r.y)), a * smoothstep(0.0, 0.1, r.y));
        #include <colorspace_fragment>
      }` })); wolken.frustumCulled = false; wolken.renderOrder = -50; scene.add(wolken);
  const clouds = DIST.map((_, d) => { if (d <= W.dSeen) return null; const g = new THREE.Group(), o = order[d], n = Math.min(28, o.length);
    for (let k = 0; k < n; k++) { const m = meta[o[Math.floor(k * o.length / n)]], s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: .95 }));
      s.scale.set(110, 65, 1); s.position.set(m.x + (hash(k + d) - .5) * 30, m.g + 24 + hash(k * 1.7 + d) * 16, m.z + (hash(k * 2.3) - .5) * 30); g.add(s); }
    g.userData = { lift: 0 }; scene.add(g); return g; });
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 1800 }, (_, i) => { const k = Math.floor(i / 3), a = hash(k) * 6.28, e = .15 + hash(k + .5) * 1.3; return [Math.cos(a) * Math.cos(e) * 3000, Math.sin(e) * 3000, Math.sin(a) * Math.cos(e) * 3000][i % 3]; }), 3)),
    new THREE.PointsMaterial({ color: "#fff", size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  scene.add(stars);

  // ---------- Belohnung für Tage am Stück: ab 3 Tagen ein Heißluftballon, ab 7 drei, ab 14 abends Feuerwerk ----------
  const STREAK = Math.max(0, api.streak?.() || 0), BONUS = STREAK >= 14 ? 3 : STREAK >= 7 ? 2 : STREAK >= 3 ? 1 : 0, balloons = [];
  for (let k = 0; k < (BONUS >= 2 ? 3 : BONUS); k++) { const g = new THREE.Group(), cols = [["#D7263D", "#F6EEDF"], ["#1C3F94", "#F2C230"], ["#2E7D4F", "#F6EEDF"]][k],
      env = new THREE.SphereGeometry(12, 16, 12), pc = env.attributes.position, cc = [];
    for (let i = 0; i < pc.count; i++) { const x = pc.getX(i), y = pc.getY(i), z = pc.getZ(i); if (y < 0) pc.setY(i, y * (1.25 - .35 * Math.hypot(x, z) / 12)); const c = C(cols[Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 4)) % 2]); cc.push(c.r, c.g, c.b); }
    env.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3)); env.computeVertexNormals();
    const eM = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: C("#FF9A3C"), emissiveIntensity: 0 }), e = new THREE.Mesh(env, eM); e.position.y = 17; g.add(e);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4).translate(0, .8, 0), new THREE.MeshLambertMaterial({ color: "#8A6A4F" })));
    const rp = []; for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) rp.push(x, 1.6, z, x * 2.6, 5.2, z * 2.6); g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({ color: "#4A3B2E" })));
    g.userData = { a: hash(k + 3) * 6.28, r: 160 + k * 90, y: 150 + k * 35, sp: .012 + k * .004, eM }; scene.add(g); balloons.push(g); }
  let fwT = 2;
  // Leute auf der Straße sagen kurze französische Sätze mit gelernten Wörtern (antippen = vorlesen)
  const NOUN = city.saetze?.nomen ? new RegExp(city.saetze.nomen, "i") : /^(le |la |les |l'|l’|un |une |des )/i;
  // [französisch, deutsch, Akkusativ?]: gesagt wird nur, was der Spieler schon kann (eigene Wörter) plus feste Wendungen; antippen zeigt erst den Satz, auf Wunsch die Bedeutung
  const SATZ_N = SAETZE.satzN,
    SATZ_X = SAETZE.satzX || [["« {w} » – je connais ce mot !", "„{w}“ – das Wort kenne ich!"], ["Tu sais dire « {w} » ?", "Kannst du „{w}“ sagen?"], ["« {w} », c'est facile !", "„{w}“, das ist leicht!"]],
    SATZ_0 = SAETZE.satz0;
  const deAkk = (d, akk) => akk ? d.replace(/^der /, "den ").replace(/^ein /, "einen ") : d;
  const satzSheet = (fr, de) => { sheet(`<div class="s-h">Jemand sagt:</div><div class="s-en" style="font-size:24px">${esc(fr)}</div><div class="s-de" id="s-sde" hidden>${esc(de)}</div><div class="s-pills">${api.say ? `<button class="s-btn s-act" id="s-ssay">🔊 Noch mal</button>` : ""}<button class="s-btn" id="s-sde-b">Was heißt das?</button></div>`);
    api.say?.(fr); if ($("#s-ssay")) $("#s-ssay").onclick = () => api.say(fr); $("#s-sde-b").onclick = () => { $("#s-sde").hidden = false; $("#s-sde-b").hidden = true; }; };
  let talkT = 4;
  // Winter: Schneeflocken rund um die Kamera (nur nah)
  let flakes = null;
  if (SNOW && !lite) { const NF = small ? 700 : 1500, fp = new Float32Array(NF * 3); for (let k = 0; k < NF; k++) fp.set([(Math.random() - .5) * 360, Math.random() * 160, (Math.random() - .5) * 360], k * 3);
    flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)), new THREE.PointsMaterial({ color: "#FFFFFF", size: 2.2, sizeAttenuation: false, transparent: true, opacity: .85, depthWrite: false }));
    flakes.frustumCulled = false; scene.add(flakes); }
  function stepSnow(dt) { if (!flakes) return; flakes.visible = cam.dist < 700 && !inRoom && WETTER.art === "schnee";   // auch die Weihnachtsflocken richten sich nach dem Wetter
     if (!flakes.visible) return; const a = flakes.geometry.attributes.position, gy = hAt(clamp(cam.tx, -EXTW, EXTW), clamp(cam.tz, -EXTW, EXTW));
    flakes.position.set(cam.tx, gy, cam.tz);
    for (let k = 0; k < a.count; k++) { let y = a.getY(k) - dt * (3 + (k % 5)); if (y < 0) y += 160; a.setY(k, y); a.setX(k, a.getX(k) + Math.sin(T + k) * dt * .6); } a.needsUpdate = true;
    if (xmas) xmas.material.size = 3 + Math.sin(T * 3) * .6; }
  // Ausflugsschiffe auf der Seine (city.seine: Mittellinie aus tools/seine-mittellinie.py); Höhe = Wasserspiegel, außerhalb des Viertels vom Boden ringsum
  const boats = [];
  if (city.seine && !lite && city.seine.some(([la, lo]) => Math.hypot((lo - LON) * Math.cos(LAT * Math.PI / 180) * 111320, (la - LAT) * 110540) < data.radius + 2600)) { const KXs = Math.cos(LAT * Math.PI / 180) * 111320, SP = city.seine.map(([la, lo]) => [(lo - LON) * KXs, -(la - LAT) * 110540]), cum = [0];
    for (let k = 1; k < SP.length; k++) cum.push(cum[k - 1] + Math.hypot(SP[k][0] - SP[k - 1][0], SP[k][1] - SP[k - 1][1]));
    // nur der Abschnitt in Sichtweite des Viertels: dort pendeln die Schiffe hin und her
    const inR = SP.map(([x, z]) => Math.hypot(x, z) < data.radius + 2600), k0 = inR.indexOf(true), k1 = inR.lastIndexOf(true), D0 = k0 >= 0 ? cum[k0] : 0, LEN = k0 >= 0 ? Math.max(1, cum[k1] - D0) : 0;
    const at = d => { d = ((d % (2 * LEN)) + 2 * LEN) % (2 * LEN); const back = d > LEN, e = D0 + (back ? 2 * LEN - d : d); let k = 1; while (k < cum.length - 1 && cum[k] < e) k++; const t = (e - cum[k - 1]) / (cum[k] - cum[k - 1] || 1), [ax, az] = SP[k - 1], [bx, bz] = SP[k];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, a: Math.atan2(bx - ax, bz - az) + (back ? Math.PI : 0), side: back ? 1 : -1 }; };
    const hull = new THREE.MeshLambertMaterial({ color: "#F4F1EA" }), deck = new THREE.MeshLambertMaterial({ color: "#2B3A55" }), glass = new THREE.MeshLambertMaterial({ color: "#8FB4CC", emissive: C("#FFE0A0"), emissiveIntensity: 0 });
    glowing.push([glass, 1.2]);
    for (let k = 0; k < 6; k++) { const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 26).translate(0, .3, 0), hull), new THREE.Mesh(new THREE.ConeGeometry(2.6, 4, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1, .54, 1).translate(0, .3, 14.9), hull));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 19).translate(0, 2.05, -1), glass), new THREE.Mesh(new THREE.BoxGeometry(4.6, .25, 19.4).translate(0, 3.2, -1), deck));
      g.userData = { d: k * LEN / 3 + (k % 2) * LEN / 6, sp: 3.2 + hash(k) * 1.4, y: null, t: 0 }; scene.add(g); boats.push(g); }
    boats.at = at; boats.info = () => [k0, k1, D0, LEN, !!ringMesh, boats.map(g => g.userData.y)];
    var stepBoats = dt => { const ray = stepBoats.ray || (stepBoats.ray = new THREE.Raycaster()), cp = camera.position;
      boats.forEach(g => { const u = g.userData; u.d += u.sp * dt; const p = at(u.d); g.visible = Math.hypot(p.x - cp.x, p.z - cp.z) < 3000; if (!g.visible) return;
        const ox = p.x + Math.cos(p.a) * p.side * 9, oz = p.z - Math.sin(p.a) * p.side * 9;   // rechts fahren: zwei Spuren
        if ((u.t -= dt) < 0 || u.y == null) { u.t = .5; if (Math.abs(ox) < EXTW - 5 && Math.abs(oz) < EXTW - 5) u.y = WL != null ? WL : null; else if (ringMesh) { ray.set(_v.set(ox, 500, oz), _s.set(0, -1, 0)); const h = ray.intersectObject(ringMesh)[0]; u.y = h ? h.point.y : WL != null ? WL - .3 : null; } }
        if (u.y == null) { g.visible = false; return; }
        g.position.set(ox, u.y + .05 + Math.sin(T * 1.3 + u.d) * .06, oz); g.rotation.y = p.a; }); }; }
  // Stadtgeräusche, im Browser erzeugt (keine Tondateien): leises Stadtrauschen, tagsüber Vögel, Glocken zur vollen Stunde
  // und beim Antippen einer fertigen Kirche. Nur wenn in der App „Töne“ an sind (api.soundOn); startet nach der ersten Berührung.
  const KIRCHE = new Set(["notredame", "sacrecoeur", "chapelle"]);
  const snd = { ac: null, hum: null, birdT: 3, hour: new Date().getHours() };
  function audioStart() { if (snd.ac || !api.soundOn?.()) return; try {
    const ac = snd.ac = new (window.AudioContext || window.webkitAudioContext)(), n = ac.sampleRate * 4, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; const g = ac.createGain(); g.gain.value = 0;
    src.connect(lp); lp.connect(g); g.connect(ac.destination); src.start(); snd.hum = g; } catch (e) { snd.ac = null; } }
  function bell(t0, f, v = .12) { const ac = snd.ac; if (!ac) return; [[.5, 1], [1, .8], [1.19, .5], [1.5, .35], [2, .3], [2.51, .18], [3, .12]].forEach(([r, a]) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * r;
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v * a, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + 4.5 / Math.sqrt(r)); o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + 5); }); }
  function peal(n = 6) { if (!snd.ac) return; const t = snd.ac.currentTime + .05; for (let k = 0; k < n; k++) bell(t + k * 1.1, [392, 330, 294][k % 3], .1); }
  function chirp() { const ac = snd.ac, t = ac.currentTime + .02, f = 2600 + Math.random() * 1600; for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) { const o = ac.createOscillator(), g = ac.createGain(), a = t + k * .13;
    o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * (1.3 + Math.random() * .4), a + .08); g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.025, a + .015); g.gain.exponentialRampToValueAtTime(.0001, a + .1); o.connect(g); g.connect(ac.destination); o.start(a); o.stop(a + .12); } }
  // Wasser: gefiltertes Rauschen, das in Wellen an- und abschwillt; Möwen: kurze, abfallende Rufe. Beides nur nahe am Fluss, Möwen nur am Tag
  function wasserTon() { const ac = snd.ac, n = ac.sampleRate * 3, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 650; bp.Q.value = .7; const g = ac.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(ac.destination); src.start(); snd.wasser = g; snd.wbp = bp; }
  function moewe(v) { const ac = snd.ac, t = ac.currentTime + .02, f0 = 1400 + Math.random() * 600, n = 2 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const a = t + k * (.28 + Math.random() * .1), o = ac.createOscillator(), bp = ac.createBiquadFilter(), g = ac.createGain(); o.type = "sawtooth";
      o.frequency.setValueAtTime(f0 * 1.3, a); o.frequency.exponentialRampToValueAtTime(f0 * .72, a + .24); bp.type = "bandpass"; bp.frequency.value = f0 * 1.2; bp.Q.value = 2.5;
      g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.05 * v, a + .03); g.gain.exponentialRampToValueAtTime(.0001, a + .27); o.connect(bp); bp.connect(g); g.connect(ac.destination); o.start(a); o.stop(a + .3); } }
  function stepSound(dt) { if (!snd.ac) return; const on = api.soundOn?.() && !document.hidden, near = clamp(1 - (cam.dist - 120) / 1100, 0, 1);
    snd.hum.gain.setTargetAtTime(on ? .035 * near * (1 - NIGHT * .6) : 0, snd.ac.currentTime, .4);
    if (zumWasser) { if (!snd.wasser) wasserTon(); const nw = clamp(1 - zumWasser(cam.tx, cam.tz) / 140, 0, 1) * clamp(1 - (cam.dist - 60) / 600, 0, 1), sw = .5 + .5 * Math.sin(T * 1.1) * Math.sin(T * .37 + 1);
      snd.wasser.gain.setTargetAtTime(on ? .06 * nw * (.45 + .55 * sw) : 0, snd.ac.currentTime, .25); snd.wbp.frequency.setTargetAtTime(500 + 300 * sw, snd.ac.currentTime, .3);
      if (on && NIGHT < .3 && nw > .15 && (snd.moeweT = (snd.moeweT ?? 4) - dt) < 0) { snd.moeweT = 4 + Math.random() * 9; moewe(nw); } }
    if (!on) return;
    if (NIGHT < .3 && near > .5 && (snd.birdT -= dt) < 0) { snd.birdT = 2 + Math.random() * 6; chirp(); }
    const h = new Date().getHours(); if (h !== snd.hour) { snd.hour = h; if (MARKS.some(m => KIRCHE.has(m.type) && markDone(m)) && h >= 8 && h <= 21) peal(Math.min(12, h % 12 || 12)); } }
  function stepTalk(dt) { if (runde || el.classList.contains("fest") || gsAktiv || (talkT -= dt) > 0) return; talkT = 6 + Math.random() * 6; if (!showPeople || inRoom || cam.dist > 380 || !people.length) return;
    const vis = people.filter(p => p.px != null && Math.hypot(p.px - camera.position.x, p.pz - camera.position.z) < 260); if (!vis.length) return;
    const p = vis[Math.floor(Math.random() * vis.length)]; _v.set(p.px, hAt(p.px, p.pz) + 2.3, p.pz).project(camera); if (Math.abs(_v.x) > .9 || Math.abs(_v.y) > .9 || _v.z > 1) return;
    const ws = W.built.slice(0, built), w = ws.length && Math.random() < .75 ? ws[Math.floor(Math.random() * ws.length)] : null;
    // Frage an den Spieler (David 17.12.2026: „Antworten statt antippen“): ab 4 eigenen Wörtern etwa jedes dritte Mal
    if (ws.length >= 4 && Math.random() < .35) { const q = ws[Math.floor(Math.random() * ws.length)], fr2de = Math.random() < .35, txt = fr2de ? `« ${q.en} », c'est quoi ?` : `Comment dit-on « ${q.de} » ?`;
      label("❓ " + txt, p.px, hAt(p.px, p.pz) + 2.3, p.pz, "frage", 8, () => askSheet(q, fr2de)); return; }
    const L = w ? (NOUN.test(w.en) ? SATZ_N : SATZ_X) : SATZ_0, S2 = L[Math.floor(Math.random() * L.length)], txt = S2[0].replace("{w}", w ? w.en : ""), de = S2[1].replace("{d}", w ? deAkk(w.de, S2[2]) : "").replace("{w}", w ? w.en : "");
    label("💬 " + txt, p.px, hAt(p.px, p.pz) + 2.3, p.pz, "bubble", 4, () => satzSheet(txt, de)); }
  // ---------- Gespräche (David 22.12.2026): zwei Leute begegnen sich und reden kurz miteinander, oder jemand spricht das Kind an ----------
  // Texte in stadt.json „gespraeche“ (selbst geschrieben, keine Buchtexte). Gerätestimme mit zwei Tonlagen. Die Antworten des Kindes zählen NICHT im Karteikasten.
  const GS = city.gespraeche, SPR = city.sprache || "en-GB"; let gsT = 12, gsAktiv = null, gsZwang = null; // gsZwang nur für Tests: "frage" oder "dialog"
  const stimmen = () => { try { return speechSynthesis.getVoices().filter(v => v.lang.replace("_", "-").startsWith(SPR.slice(0, 2))); } catch (e) { return []; } };
  const sprich = (txt, wer) => { if (!api.say) return; if (!("speechSynthesis" in window)) return api.say(txt);
    try { const u = new SpeechSynthesisUtterance(txt), vs = stimmen(), eig = vs.filter(v => v.lang.replace("_", "-") === SPR); u.lang = SPR; u.rate = .9; u.pitch = wer ? 1.25 : .85;
      const wahl = eig.length ? eig : vs; if (wahl.length) u.voice = wahl[wer % wahl.length]; speechSynthesis.speak(u); } catch (e) { api.say(txt); } };
  const sprichAlle = (zeilen, wer0 = 0) => { try { speechSynthesis.cancel(); } catch (e) {} zeilen.forEach((z, k) => sprich(z[0], (wer0 + k) % 2)); };
  const normEn = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  function gespraechSheet(d) {
    sheet(`<div class="s-h">Zwei Leute reden miteinander:</div>${d.z.map((z, k) => `<div class="s-en" style="font-size:19px;margin:6px 0;text-align:${k % 2 ? "right" : "left"}">${k % 2 ? "" : "🧑 "}${esc(z[0])}${k % 2 ? " 👩" : ""}<div class="s-de gs-de" hidden style="font-size:14px">${esc(z[1])}</div></div>`).join("")}
      <div class="s-pills">${api.say ? `<button class="s-btn s-act" id="s-gsay">🔊 Noch mal</button>` : ""}<button class="s-btn" id="s-gde">Was heißt das?</button></div>`);
    if ($("#s-gsay")) $("#s-gsay").onclick = () => sprichAlle(d.z); $("#s-gde").onclick = () => { el.querySelectorAll("#s-sheet .gs-de").forEach(x => x.hidden = false); $("#s-gde").hidden = true; }; }
  function frageSheet(f) {
    const opts = f.a.slice().sort(() => Math.random() - .5), mic = SRC;
    sheet(`<div class="s-h">${esc(GS.anredeDe || "Jemand spricht dich an:")}</div><div class="s-en" style="font-size:22px">${esc(f.f[0])}</div><div class="s-de" id="s-fde" hidden>${esc(f.f[1])}</div>
      <div class="s-pills">${mic ? `<button class="s-btn s-act red" id="s-gmic">🎤 Laut antworten</button>` : ""}${api.say ? `<button class="s-btn s-act" id="s-fsay2">🔊</button>` : ""}<button class="s-btn" id="s-fdeb">Was heißt das?</button></div>
      <div class="s-quiz">${opts.map((o, k) => `<button class="s-btn" data-k="${k}">${esc(o[0])}</button>`).join("")}</div><div class="s-how" id="s-gres" hidden></div>`);
    sprichAlle([f.f], 1); if ($("#s-fsay2")) $("#s-fsay2").onclick = () => sprichAlle([f.f], 1); $("#s-fdeb").onclick = () => { $("#s-fde").hidden = false; $("#s-fdeb").hidden = true; };
    let fertig = false; const gut = opts.find(o => o[2]);
    const done = (o, gesagt) => { if (fertig) return; fertig = true; const ok = !!o[2]; el.querySelectorAll("#s-sheet .s-quiz .s-btn").forEach(x => { x.disabled = true; if (opts[+x.dataset.k][2]) x.classList.add("ok"); }); if ($("#s-gmic")) $("#s-gmic").disabled = true;
      api.sound?.(ok ? "good" : "bad"); const antw = ok ? f.dank : f.nein; sprichAlle([antw], 1);
      const r = $("#s-gres"); r.hidden = false; r.innerHTML = (ok ? `${gesagt ? "Super gesagt! " : "Passt! "}` : `Das passt hier nicht. Besser: <b>${esc(gut[0])}</b> (${esc(gut[1])})<br>`) + `Die Person sagt: „${esc(antw[0])}“ <small>(${esc(antw[1])})</small>`; };
    el.querySelectorAll("#s-sheet .s-quiz .s-btn").forEach(b => b.onclick = () => { const o = opts[+b.dataset.k]; if (!o[2]) b.classList.add("no"); done(o, false); });
    if ($("#s-gmic")) $("#s-gmic").onclick = () => { const btn = $("#s-gmic"), r = $("#s-gres"); let rec; try { rec = new SRC(); } catch (e) { btn.hidden = true; return; }
      rec.lang = SPR; rec.maxAlternatives = 5; rec.interimResults = false; btn.textContent = "🎤 Ich höre zu …";
      rec.onresult = e => { const alts = [...e.results[0]].map(a => normEn(a.transcript)), treffer = o => { const w = normEn(o[0]).split(" ").filter(x => x.length > 2); return alts.some(a => w.filter(x => (" " + a + " ").includes(" " + x + " ")).length >= Math.max(1, Math.ceil(w.length * .6))); };
        const o = opts.find(treffer); if (o) done(o, true); else { r.hidden = false; r.innerHTML = `Ich habe „${esc(alts[0] || "")}“ verstanden. Sag es noch einmal oder tipp die Antwort.`; } };
      rec.onerror = rec.onend = () => { if (!fertig) btn.textContent = "🎤 Laut antworten"; }; try { rec.start(); } catch (e) {} }; }
  function stepGespraech(dt) { if (el.classList.contains("fest")) return;   // während der Eröffnungsfeier redet nur das Fest
   
    if (!GS || runde || inRoom || !showPeople) return;
    if (gsAktiv) { const a = gsAktiv;
      if (a.k < 0) { // erst aufeinander zugehen, dann stehen bleiben
        if ((a.frist -= dt) < 0) { gsAktiv = null; return; }
        if (!a.sofort && Math.abs(a.p.d - a.q.d) > 1.4) return;
        const lang = a.d.z.reduce((t, z) => t + 1.6 + z[0].split(" ").length * .42, 0) + 2; a.p.halt = a.q.halt = lang; a.p.mit = a.q; a.q.mit = a.p; a.k = 0; a.t = .5; return; }
      a.t -= dt; if (a.t > 0) return; const z = a.d.z[a.k]; if (!z) { gsAktiv = null; return; }
      const sp = a.k % 2 ? a.q : a.p, dauer = 1.6 + z[0].split(" ").length * .42; label("💬 " + z[0], sp.px, hAt(sp.px, sp.pz) + 2.3, sp.pz, "bubble", dauer + .6, () => gespraechSheet(a.d));
      if (a.laut) sprich(z[0], a.k % 2); a.k++; a.t = dauer; return; }
    if ((gsT -= dt) > 0 || cam.dist > 300 || !people.length) return; gsT = 14 + Math.random() * 10;
    const vis = people.filter(p => p.px != null && Math.hypot(p.px - camera.position.x, p.pz - camera.position.z) < 220 && (_v.set(p.px, hAt(p.px, p.pz) + 2.3, p.pz).project(camera), Math.abs(_v.x) < .85 && Math.abs(_v.y) < .85 && _v.z < 1));
    if (!vis.length) return; const p = vis[Math.floor(Math.random() * vis.length)];
    const zw = gsZwang; gsZwang = null; if (GS.fragen?.length && (zw ? zw === "frage" : Math.random() < .4)) { const f = GS.fragen[Math.floor(Math.random() * GS.fragen.length)], an = GS.anrede?.[Math.floor(Math.random() * GS.anrede.length)] || "Excuse me!";
      if (p.r) { p.halt = 10; p.mit = { px: camera.position.x, pz: camera.position.z }; } label("🙋 " + an, p.px, hAt(p.px, p.pz) + 2.3, p.pz, "frage", 10, () => frageSheet(f)); if (Math.hypot(p.px - camera.position.x, p.pz - camera.position.z) < 120) sprich(an, 1); return; }
    // zwei Leute, die sich auf demselben Weg entgegenkommen; sonst zwei, die schon dicht beieinander sind
    const geher = vis.filter(o => o.r && !o.stand && !(o.halt > 0)), nah = o => Math.hypot(o.px - camera.position.x, o.pz - camera.position.z);
    let paar = null, best = 1e9;
    for (const a of geher) for (const b of geher) { if (a === b) continue; const vorn = (b.d - a.d) * a.dir;
      const gut = a.r === b.r && a.dir !== b.dir && vorn > 1.5 && vorn < 45 ? vorn : Math.hypot(a.px - b.px, a.pz - b.pz) < 5 ? 0 : -1; if (gut < 0) continue;
      const w = nah(a) + gut * 2; if (w < best) { best = w; paar = [a, b, gut === 0]; } }
    if (!paar) return;
    const art = WETTER.art, passend = GS.dialoge.filter(d => !d.wetter || d.wetter === art), d = passend[Math.floor(Math.random() * passend.length)];
    gsAktiv = { d, p: paar[0], q: paar[1], k: -1, t: 0, frist: 30, sofort: paar[2], laut: nah(paar[0]) < 140 }; }
  function stepBonus(dt) { balloons.forEach((g, k) => { const u = g.userData; u.a += dt * u.sp; g.position.set(home.x + Math.cos(u.a) * u.r, u.y + Math.sin(T * .4 + k) * 4, home.z + Math.sin(u.a) * u.r); u.eM.emissiveIntensity = NIGHT * (.35 + .25 * Math.max(0, Math.sin(T * 3 + k * 2))); });
    if (BONUS >= 3 && NIGHT > .5 && !inRoom && (fwT -= dt) < 0) { fwT = 2.5 + Math.random() * 3; const a = Math.random() * 6.28, r = Math.random() * 260; burst(home.x + Math.cos(a) * r, 120 + Math.random() * 60, home.z + Math.sin(a) * r, 90, "fire"); } }

  // Teilchen: Staub beim Bauen, Konfetti, Feuerwerk
  const PN = 1400, pPos = new Float32Array(PN * 3).fill(-999), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN), ptG = new THREE.BufferGeometry();
  ptG.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); ptG.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const sparks = new THREE.Points(ptG, new THREE.PointsMaterial({ size: 1.8, vertexColors: true, transparent: true, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
  let pN = 0; const CONF = ["#D7263D", "#F2B705", "#1C3F94", "#FFFFFF", "#2E7D4F", "#FF8FAB"].map(C);
  function burst(x, y, z, n, kind) {
    for (let k = 0; k < n; k++) { const i = pN = (pN + 1) % PN, a = Math.random() * 6.28, e = Math.random() * 1.5, sp = kind === "fire" ? 26 : kind === "spark" ? 3 + Math.random() * 3 : kind === "dust" ? 6 : 12 + Math.random() * 10;
      pPos.set([x, y, z], i * 3);
      pVel.set(kind === "fire" || kind === "spark" ? [Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp] : kind === "dust" ? [Math.cos(a) * sp, 2 + Math.random() * 3, Math.sin(a) * sp] : [Math.cos(a) * 6 * Math.random(), sp, Math.sin(a) * 6 * Math.random()], i * 3);
      (kind === "dust" ? C("#D9CFBD") : kind === "spark" ? C(k % 3 ? "#FFC14D" : "#FFF3B0") : CONF[(kind === "fire" ? n : k) % CONF.length]).toArray(pCol, i * 3);
      pLife[i] = kind === "fire" ? 1.8 : kind === "spark" ? .5 : kind === "dust" ? 1.1 : 2.4; }
  }

  // Licht
  const hemi = new THREE.HemisphereLight("#DDEBFA", "#C3B394", 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight("#FFFFFF", 2.4); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
  scene.add(sun, sun.target);

  // ---------- Oberfläche ----------
  const T_ = city.texte || {};
  el.insertAdjacentHTML("beforeend", `
    <div class="s-labels" id="s-labels"></div>
    <div class="s-top">
      <button class="s-btn" id="s-close" aria-label="Zurück">✕</button>
      <div class="s-sign"><span id="s-name">${esc(data.name)}</span><small id="s-count"></small></div>
      <button class="s-btn" id="s-dist" aria-label="Viertel">🗺️ <b id="s-dn"></b></button>
      <button class="s-btn" id="s-ppl" aria-label="Menschen ein- oder ausblenden">👥</button>
      <button class="s-btn" id="s-find" aria-label="Suchauftrag auf Französisch">🔎</button>
      <button class="s-btn" id="s-home" aria-label="Zur Übersicht">⌂</button>
    </div>
    <div class="s-osm">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende${DEM ? " · " + SAETZE.hoehen : ""}${city.modelle || city.quellen ? ` · <a href="#" id="s-src">Quellen</a>` : ""}</div>
    <div class="s-bottom" id="s-bottom">
      <button class="s-btn s-hint" id="s-hint" hidden></button>
      <button class="s-btn s-hint" id="s-fix" hidden></button>
      <div class="s-task" id="s-task" hidden></div>
      <div class="s-ziel" id="s-ziel"><div class="s-goal" id="s-goal"></div><button class="s-btn s-zu" data-klapp="ziel" aria-label="Nächstes Ziel einklappen" title="Einklappen">▾</button></div>
      <div class="s-klapp" id="s-klapp"><button data-klapp="ziel" aria-expanded="false">🎯 Nächstes Ziel ▴</button><button data-klapp="zeit" aria-expanded="false">☀️ Zeit, Wetter, Spazieren ▴</button></div>
      <div class="s-time" id="s-zeit"><button class="s-btn" id="s-sonne" aria-label="Sonnenaufgang, Sonnenuntergang, Mond und Panorama ansehen" title="Himmel ansehen">🌅</button><input type="range" id="s-hour" min="0" max="24" step=".05" aria-label="Tageszeit"><span id="s-clock"></span><button class="s-btn" id="s-now" hidden>Jetzt</button><button class="s-btn" id="s-look" aria-label="Aussehen: Modell und Licht ein- oder ausschalten" title="Modell + Licht">🎨</button><button class="s-btn" id="s-wetter" aria-label="Wetter wählen" title="Wetter">🌦️</button>${city.karte ? `<button class="s-btn" id="s-post" aria-label="Postkarte von deiner Stadt machen" title="Postkarte">📮</button>` : ""}<button class="s-btn" id="s-gehen" aria-label="Spazieren: auf der Straße gehen">🚶</button><button class="s-btn" data-klapp="zeit" aria-label="Zeit, Wetter und Spazieren einklappen" title="Einklappen">▾</button></div>
    </div>
    <div class="s-sheet" id="s-sheet" role="dialog" aria-live="polite"></div>
    <div class="s-banner" id="s-banner"></div>
    <div class="s-room" id="s-room" hidden><div class="s-labels" id="s-rlabels"></div><div class="s-top"><button class="s-btn" id="s-out" style="pointer-events:auto">← Raus</button><div class="s-sign"><span id="s-rtitle"></span><small id="s-rcount"></small></div></div></div>
    <div class="s-fade" id="s-fade"></div>
    <div class="s-geh" id="s-geh"><button class="s-btn" id="s-gdreh" aria-label="Umdrehen">↺</button><button class="s-btn" id="s-gvor" aria-label="Gehen (gedrückt halten)">▲ Gehen</button><button class="s-btn" id="s-gtempo" aria-label="Tempo wechseln">🚶</button><button class="s-btn" id="s-gaus" aria-label="Spazieren beenden">✕</button></div>`);
  const $ = s => el.querySelector(s);
  // Die beiden unteren Kacheln lassen sich einklappen (David 24.12.); dann steht dort ein halb durchsichtiger Knopf, der sagt, was dahinter steckt. Das Gerät merkt es sich.
  const KLAPP = "vokabelkasten.welt.klapp", zu = new Set(); try { (localStorage.getItem(KLAPP) || "").split(",").forEach(k => k && zu.add(k)); } catch (e) {}
  const klappZeigen = () => { for (const k of ["ziel", "zeit"]) { $("#s-" + k).hidden = zu.has(k); $(`#s-klapp [data-klapp=${k}]`).hidden = !zu.has(k); } $("#s-klapp").hidden = !zu.size; };
  el.querySelectorAll("[data-klapp]").forEach(b => b.onclick = () => { const k = b.dataset.klapp; if (!zu.delete(k)) zu.add(k); try { localStorage.setItem(KLAPP, [...zu].join(",")); } catch (e) {} klappZeigen(); });
  klappZeigen();

  function upcoming(max = 4000) { const atA = [...slotAt], n = [...cnt], out = [], saved = owner.slice(); while (out.length < max) { const b = nextSlot(atA, n); if (b < 0) break; out.push(b); owner[b] = 1e9; n[meta[b].d]++; } owner.set(saved); return out; }
  function hud() {
    verteile();
    let gold = 0; for (let k = 0; k < built; k++) if (shownTier[W.built[k].b] === 3) gold++;
    $("#s-count").textContent = `${built} ${built === 1 ? "Haus" : "Häuser"}${gold ? ` · ${gold} ${gold === 1 ? "goldenes Dach" : "goldene Dächer"}` : ""}`;
    $("#s-dn").textContent = `${shownD + 1}/${DIST.length}`;
    const next = MARKS.filter(m => m.d <= shownD && !markOn(m)).map(m => ({ m, left: m.at + 1 - builtIn(m.d) })).sort((a, b) => a.left - b.left)[0];
    if (next) { const pct = (1 - next.left / Math.max(next.m.at + 1, next.left)) * 100;
      $("#s-goal").innerHTML = `<div class="r"><span>Nächstes Wahrzeichen</span><span>noch <b>${next.left}</b> ${next.left === 1 ? "Wort" : "Wörter"}</span></div><b class="n">★ ${esc(next.m.name)}</b><div class="s-bar"><i style="width:${pct}%"></i></div>`; }
    const bauNext = MARKS.filter(m => m.d <= shownD && m.bau && markOn(m) && bauP(m) < 1).map(m => ({ m, left: steineOffen(m), p: bauP(m) }))[0];
    if (next && bauNext) $("#s-goal").insertAdjacentHTML("beforeend", `<div class="r" style="margin-top:6px"><span>🏗️ ${esc(bauNext.m.name)}</span><span>noch <b>${bauNext.left}</b> 🧩</span></div>`);
    else if (bauNext) $("#s-goal").innerHTML = `<div class="r"><span>🏗️ Baustelle</span><span>noch <b>${steineTxt(bauNext.left)}</b></span></div><b class="n">${esc(bauNext.m.name)}</b><div class="s-bar"><i style="width:${Math.round(bauNext.p * 100)}%"></i></div>`;
    else if (!next) $("#s-goal").innerHTML = shownD < DIST.length - 1 ? `<div class="r"><span>Alle Wahrzeichen hier stehen</span></div><b class="n">Schaff eine Unit, dann lichtet sich der Nebel über ${esc(DIST[shownD + 1][0])}</b>`
      : `<b class="n">Ganz ${esc(data.name)} ist offen!</b><div class="r"><span>${esc(T_.weiter || "Jedes neue Wort baut weiter.")}</span></div>`;
    marks.forEach(o => { const mk = o.userData.mk, on = markOn(mk) && (W.mk.includes(mk.name) || !!mk.bau); o.visible = on; if (BRUECKE.has(mk.name)) BRUECKE.get(mk.name).visible = !on; });
  }

  // Schilder über Wahrzeichen und aufsteigende Wörter
  const labels = [];
  function label(text, x, y, z, cls, life, onClick) { const d = document.createElement("div"); d.className = "s-lbl " + (cls || ""); d.textContent = text; if (onClick) { d.classList.add("tap"); d.onclick = e => { e.stopPropagation(); onClick(); }; } $("#s-labels").append(d); const Lb = { d, x, y, z, life, t: 0 }; labels.push(Lb); return Lb; }
  MARKS.forEach((m, i) => { const Lb = label(m.name, m.x, 0, m.z, "", 0, () => markSheet(m)); Lb.mark = m; Lb.top = marks[i].userData.top || 20; });
  // Schilder an den berühmten Bauten ringsum: antippen zeigt das französische Wort mit Aussprache
  // Hinfliegen: die Kamera darf dann über ganz Paris (bis an den Rand des Bodens); der Haus-Knopf bringt sie zurück ins Viertel
  const FLYMAX = data.radius + 3100;
  const fernSheet = (f, p) => { if (checkTask(null, { fern: f })) return; const fly = city.kacheln && p && Math.hypot(p.x, p.z) < FLYMAX;
    sheet(`<div class="s-en" style="font-size:24px">${esc(f.fr || f.name)}</div><div class="s-de">${esc(f.de || "")}</div><div class="s-pills">${api.say ? `<button class="s-btn s-act" id="s-fsay">🔊 Anhören</button>` : ""}${fly ? `<button class="s-btn s-act" id="s-ffly">✈️ Hinfliegen</button>` : ""}</div>`);
    api.sound?.("tap"); if ($("#s-fsay")) $("#s-fsay").onclick = () => api.say(f.fr || f.name); api.say?.(f.fr || f.name);
    if ($("#s-ffly")) $("#s-ffly").onclick = () => { hideSheet(); cam.frei = true; flyTo(p.x, p.y * .45, p.z, clamp(p.y * 3, 180, 420), 1.1, undefined, 3.2).then(() => arrive(f)); }; };
  // Ankunft (David 17.12.2026): ein kurzer Satz zum Bauwerk, gesprochen und als Banner (deutsch klein darunter)
  const arrive = f => { const nm = (f.fr || f.name).replace(/^(Le|La|Les|L'|The)\b/, m => m.toLowerCase()), fr = SZ_("voila", nm), de = (f.de || "").split(/(?<=\.)\s/)[0];
    api.say?.(fr); api.sound?.("up"); banner(fr, de, 3200); };
  const fernAll = fernPos.slice(); if (eiffel && city.horizont) fernAll.push({ f: city.horizont, x: eiffel.x, y: eiffel.top, z: eiffel.z });
  fernPos.forEach(p => p.lb = label(p.f.name, p.x, p.y, p.z, "fern", 0, () => fernSheet(p.f, p)));
  if (eiffel && city.horizont) { const p = { x: eiffel.x, y: eiffel.top, z: eiffel.z }; eiffel.lb = label(city.horizont.fr || city.horizont.name, p.x, p.y, p.z, "fern", 0, () => fernSheet(city.horizont, p)); }

  // ---------- Nachbarviertel (David 17.12.2026): freigespielte angrenzende Stadtteile zeigen ihre echten Wahrzeichen am echten Ort ----------
  // Erst die Sparfassung, ab etwa 400 m die volle; Häuser und Straßen ringsum kommen wie bisher aus den Kacheln. Gesperrte Nachbarn zeigen nichts davon (Nebel/Kacheln).
  // Ein Wahrzeichen erscheint, wenn es dort schon steht (W.mk des Nachbarn) oder der Nachbar ganz offen ist. Sparmodus: nur der nächste Nachbar.
  const nbPal = []; const nbMarks = [], NB_FULL = small ? 320 : 400;
  const nbBuild = (mk, full) => { const was = lite; lite = was || !full; let o; try { o = BUILD[mk.type](mk); } finally { lite = was; }
    if (!window.__noMerge) mergeStatic(o); return o; };
  const nbPlace = (o, mk) => { o.rotation.y = mk.rot || 0; const ba = o.userData.baseAt, bp = ba ? new THREE.Vector3(ba[0], 0, ba[1]).applyAxisAngle(UPV, o.rotation.y) : null;
    const px = mk.x + (bp ? bp.x : 0), pz = mk.z + (bp ? bp.z : 0); o.position.set(mk.x, hAt(clamp(px, -EXTW, EXTW), clamp(pz, -EXTW, EXTW)), mk.z);
    o.userData.mk = mk; o.userData.grow = 1; o.userData.lvNow = -1; scene.add(o); };
  if (city.kacheln && city.teilmitte) (async () => {
    const TM = city.teilmitte, kx = Math.cos(LAT * Math.PI / 180) * 111320, NBSKIP = /^(label|funicular|wall)$/;
    const list = city.teile.slice(0, frei()).map((f, i) => ({ f, i, m: TM[TKEY(f)] })).filter(t => t.i !== tIdx && t.m)
      .map(t => { const dx = (t.m[1] - LON) * kx, dz = -(t.m[0] - LAT) * 110540; return { ...t, l: Math.hypot(dx, dz) }; })
      .filter(t => t.l < data.radius + t.m[2] + 500).sort((a, b) => a.l - b.l).slice(0, lite ? 1 : 3);
    for (const t of list) {
      let nd; try { nd = await (await fetch(new URL(t.f, cityUrl))).json(); markenNeu(city, t.f, nd); if (city.netze) await netzeLaden(city, cityUrl, nd.landmarks || []); } catch (e) { continue; }
      if (!alive) return;
      const [la2, lo2] = nd.origin, k2 = Math.cos(la2 * Math.PI / 180) * 111320, st2 = stOf(t.i) || {}, ganz = t.i < frei() - 1;
      for (const m0 of nd.landmarks || []) {
        if (NBSKIP.test(m0.type) || !BUILD[m0.type] || m0.x == null || !(ganz || (st2.mk || []).includes(m0.name))) continue;
        const mk = { ...m0, x: (lo2 + m0.x / k2 - LON) * kx, z: m0.z - (la2 - LAT) * 110540, nb: 1 };
        if (MARKS.some(m => Math.hypot(m.x - mk.x, m.z - mk.z) < 60)) continue;   // steht schon im eigenen Viertel
        let o; try { o = nbBuild(mk, false); } catch (e) { console.warn("Nachbar", mk.name, e); continue; }
        // Grundriss (ohne Drehung): dieselben OSM-Häuser aus den Kacheln weglassen, sonst stehen zwei Bauten ineinander (Flackern)
        const bb = new THREE.Box3(), tb = new THREE.Box3(); o.updateMatrixWorld(true);
        o.traverse(q => { if (!q.isMesh) return; if (q.isInstancedMesh) { q.computeBoundingBox(); tb.copy(q.boundingBox); } else { q.geometry.computeBoundingBox(); tb.copy(q.geometry.boundingBox); }
          tb.applyMatrix4(q.matrixWorld); if ([tb.min.x, tb.min.z, tb.max.x, tb.max.z].every(Number.isFinite)) bb.union(tb); });   // einzelne leere Teile (NaN) nicht mitzählen
        const c = Math.cos(mk.rot || 0), s = Math.sin(mk.rot || 0), cl = mk.clear || 0;
        if (!isFinite(bb.min.x)) continue;
        const inside = (x, z) => { const dx = x - mk.x, dz = z - mk.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
          return Math.hypot(dx, dz) < cl || (lx > bb.min.x - 2 && lx < bb.max.x + 2 && lz > bb.min.z - 2 && lz < bb.max.z + 2); };
        // Viertel überlappen (Cité/Latin): liegt der Bau auf Bauplätzen des eigenen Viertels, ersetzt er sie, aber nie ein schon gebautes Wort-Haus
        const own = meta.filter(m => inside(m.x, m.z)); if (own.some(m => isBuilt(m.i))) { scene.remove(o); continue; }
        if (own.length) { own.forEach(m => markHide.add(m.i)); for (let d = 0; d < order.length; d++) order[d] = order[d].filter(i => !markHide.has(i)); rebuild(); }
        kach?.weg(inside, mk.x, mk.z, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z));
        nbPlace(o, mk);
        // einfache Fernform desselben Baus (Kuppel, Eiffelturm-Umriss) verschwindet
        fernPos.forEach(p => { if (p.g.visible && Math.hypot(p.x - mk.x, p.z - mk.z) < 120) { p.g.visible = false; p.lb.d.remove(); labels.splice(labels.indexOf(p.lb), 1); } });
        if (eiffel && mk.type === "eiffel" && eiffel.g.visible) { eiffel.g.visible = false; eiffel.spark.visible = false; eiffel.lb.d.remove(); labels.splice(labels.indexOf(eiffel.lb), 1); }
        const top = o.userData.top || 20, p = { x: mk.x, y: hAt(clamp(mk.x, -EXTW, EXTW), clamp(mk.z, -EXTW, EXTW)) + top + 6, z: mk.z };
        const f = { name: mk.name, fr: mk.name, de: ((city.wahrzeichen || {})[mk.name] || "") + " (" + (TM[TKEY(t.f)][3] || nd.name) + ")" };
        const lb = label(mk.name, p.x, p.y, p.z, "fern", 0, () => fernSheet(f, p));
        // gehört ein Palast dazu (opt.mitbau), steht auch er an seinem Platz
        for (const i of (city.mitgebaut?.[TKEY(t.f)] || {})[m0.name] || []) { const f2 = opt.mitbau?.[TKEY(t.f) + ":" + i]; if (!f2) continue; const q = decode(nd.b[i], 5).map(([x, z]) => [(lo2 + x / k2 - LON) * kx, z - (la2 - LAT) * 110540]);
          const drin = (x, z) => { let c = false; for (let a = 0, b = q.length - 1; a < q.length; b = a++) if ((q[a][1] > z) !== (q[b][1] > z) && x < (q[b][0] - q[a][0]) * (z - q[a][1]) / (q[b][1] - q[a][1]) + q[a][0]) c = !c; return c; };
          const m2 = meta.filter(m => drin(m.x, m.z)); if (m2.some(m => isBuilt(m.i))) continue; const P = f2({ THREE, C, canvasTex, glowing, dispose, lite: true, y0: o.position.y }); P.position.x = (lo2 - LON) * kx; P.position.z = -(la2 - LAT) * 110540; P.traverse(c => { if (c.isMesh) c.userData.mark = mk; }); scene.add(P); nbPal.push(P); applyTime();
          if (m2.length) { m2.forEach(m => markHide.add(m.i)); for (let d = 0; d < order.length; d++) order[d] = order[d].filter(i => !markHide.has(i)); rebuild(); } kach?.weg(drin, mk.x, mk.z, 900); }
        nbMarks.push({ o, mk, full: lite, lb });
        await new Promise(r => setTimeout(r, 30));   // nicht alles in einem Bild bauen
        if (!alive) return; } } })();
  // Nah heran: volle Fassung bauen und die Sparfassung danach entfernen
  let nbT = 0;
  function stepNb(dt) { if (!nbMarks.length) return; for (const P of nbPal) P.userData.nah(camera.position, P.position);
    for (const n of nbMarks) { const o = n.o, d = camera.position.distanceTo(o.position), t = o.userData.top || 20, n1 = Math.max(200, t * 3.6) * (small ? .8 : 1), n2 = Math.max(600, t * 8) * (small ? .8 : 1), L2 = d < n1 ? 2 : d < n2 ? 1 : 0;
      if (o.userData.lvNow !== L2) { o.userData.lvNow = L2; o.children.forEach(c => { if (c.userData.lv) c.visible = c.userData.lv <= L2; }); }
      const u = o.userData; if (u.spin) u.spin.rotation[u.horses ? "y" : "z"] += dt * u.speed; if (u.horses) u.horses.forEach((hh, k) => hh.position.y = 2 + Math.sin(T * 3 + k) * .5);
      if (n.old) { n.oldT -= dt; if (n.oldT <= 0) { scene.remove(n.old); n.old.traverse(q => { q.geometry?.dispose(); }); n.old = null; } } }
    nbT -= dt; if (nbT > 0) return; nbT = .5;
    const n = nbMarks.find(q => !q.full && (Math.hypot(camera.position.x - q.mk.x, camera.position.z - q.mk.z) < NB_FULL || (preP && Math.hypot(preP.x - q.mk.x, preP.z - q.mk.z) < NB_FULL * 1.3))); if (!n) return;
    n.full = true; let o; try { o = nbBuild(n.mk, true); } catch (e) { return; } nbPlace(o, n.mk); n.old = n.o; n.oldT = 2.5; n.o = o; }

  // ---------- Kamera: ein Finger dreht, zwei Finger zoomen und verschieben, Rad zoomt ----------
  const cam = { tx: 0, ty: 20, tz: 30, dist: 520, az: .35, pol: .95, hoch: 0 };   // hoch: Blick über den Blickpunkt hinaus nach oben, in den Himmel
  let fly = null, runde = null, preP = null;
  // Kamera nie unter die Straße (David 22.12.): mindestens 1 m über dem Boden an ihrem Ort (Brücken zählen als Boden)
  // Weiter Blick (David 24.12.): weit weg oder flach über der Stadt wird das Bild breiter, sonst sieht man hochkant nur einen schmalen Streifen
  const DMAX = lite ? 1300 : 2000, FLACH = d => d < 60 ? lerp(1.53, 1.32, THREE.MathUtils.smoothstep(d, 25, 60)) : Math.max(1.32, Math.min(1.5, Math.acos(Math.min(1, 45 / d))));   // Sparmodus lädt ferne Häuser nur bis 1800 m; flach nur, solange die Kamera 45 m über der Stadt bleibt
  const weitBlick = () => { if (runde || STIL.nb) return 42; const w = Math.max(THREE.MathUtils.smoothstep(cam.dist, 900, 1900), THREE.MathUtils.smoothstep(cam.pol, 1.2, 1.45), Math.min(1, cam.hoch * 5)); return 42 + w * (camera.aspect < 1 ? 16 : 6); };
  // Himmelsverlauf am echten Horizont ausrichten statt am Bildschirm: unten Dunstfarbe, 35° darüber die volle Himmelsfarbe
  const HIMMEL = { top: "", hor: "", o: null, u: null }, _blick = new THREE.Vector3();
  function himmelsVerlauf(neu) { const n = Math.asin(clamp(camera.getWorldDirection(_blick).y, -1, 1)), t = 2 * Math.tan(camera.fov * Math.PI / 360), wo = g => clamp(Math.round((.5 + Math.tan(clamp(n - g, -1.4, 1.4)) / t - (runde?.unten || 0)) * 100), -400, 400), u = wo(0), o = Math.min(wo(.61), u - 5);
    if (!neu && u === HIMMEL.u && o === HIMMEL.o) return; HIMMEL.u = u; HIMMEL.o = o; el.style.background = `linear-gradient(#${HIMMEL.top} ${o}%,#${HIMMEL.hor} ${u}%)`; }
  // Tief fliegen (David 29.12.2026: „auf vielleicht 1 m mit ausweichen von Gegenständen, Häusern“): unter 60 m Abstand sinkt der Blickpunkt bis auf 80 cm über den Boden, die Kamera auf etwa 1 m.
  // Steht zwischen Blickpunkt und Kamera etwas im Weg, schaut sie steiler von oben. Beim Schieben gleitet sie an Wänden entlang, vor einer Wand steigt sie auf und sinkt dahinter wieder.
  const TIEF = { w: 0, auf: 0, pol: 0, arm: 0, t: 0, key: "", halt: 0, druck: 0 }, TMIN = 5, TAUGE = .8;
  const tief = () => cam.dist < 60 && !fly && !tour && !runde && !pano && !STIL.nb && !geh.an;
  const boden = (x, z) => hAt(clamp(x, -EXTW, EXTW), clamp(z, -EXTW, EXTW));
  // Raumgitter eines Wahrzeichens (1,5 m), einmal beim ersten Näherkommen: so kann man auch unter Bögen durch und zwischen Säulen
  const VOX = new Map(), VM = 1.5, vk = (x, y, z) => (Math.floor(x / VM) + 4000) * 67108864 + (Math.floor(z / VM) + 4000) * 4096 + Math.floor(y / VM) + 1000;
  function markVox(g) { let R = VOX.get(g); if (R) return R; g.updateWorldMatrix(true, true); VOX.set(g, R = { box: new THREE.Box3().setFromObject(g).expandByScalar(1), S: null }); return R; }
  function voxFuellen(g, R) { const G = R.S = new Set(), im = new THREE.Matrix4(), mm = new THREE.Matrix4(), v = new THREE.Vector3();
    const lauf = o => { if (!o.visible && !(o.userData.lv > 0) || o.name === "kabine" || o.userData.spin) return; o.children.forEach(lauf); const mat = Array.isArray(o.material) ? o.material[0] : o.material, pos = o.geometry?.attributes?.position;
      if (!o.isMesh || !pos || mat.blending === THREE.AdditiveBlending || mat.transparent && mat.opacity < .15) return; const idx = o.geometry.index, n = idx ? idx.count : pos.count, W = new Float32Array(pos.count * 3);
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, im); mm.multiplyMatrices(o.matrixWorld, im); } else mm.copy(o.matrixWorld);
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mm); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
        for (let i = 0; i + 2 < n; i += 3) { const a = (idx ? idx.getX(i) : i) * 3, b = (idx ? idx.getX(i + 1) : i + 1) * 3, c = (idx ? idx.getX(i + 2) : i + 2) * 3, L = Math.max(Math.hypot(W[b] - W[a], W[b + 1] - W[a + 1], W[b + 2] - W[a + 2]), Math.hypot(W[c] - W[a], W[c + 1] - W[a + 1], W[c + 2] - W[a + 2]), Math.hypot(W[c] - W[b], W[c + 1] - W[b + 1], W[c + 2] - W[b + 2])), m = Math.min(400, Math.ceil(L / 1.2));
          for (let p = 0; p <= m; p++) for (let q = 0; q <= m - p; q++) { const f = p / m || 0, h = q / m || 0; G.add(vk(W[a] + (W[b] - W[a]) * f + (W[c] - W[a]) * h, W[a + 1] + (W[b + 1] - W[a + 1]) * f + (W[c + 1] - W[a + 1]) * h, W[a + 2] + (W[b + 2] - W[a + 2]) * f + (W[c + 2] - W[a + 2]) * h)); } } } };
    lauf(g); }
  // Steckt eine kleine Kugel (rund 60 cm) an dieser Stelle in Boden, Haus, Wahrzeichen, Baumkrone, Zaun oder Laterne?
  function belegt(x, y, z, ohneKrone) { const g = boden(x, z); if (y < g + .5) return true;
    for (const [a, b] of [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]]) { const m = hausBei(x + a, z + b); if (m && y < m.top + 2.5 + (m.kuppeln?.some(k => Math.hypot(x - k[0], z - k[1]) < k[2]) ? 18 : 0)) return true; }
    for (const P of PALAST.values()) if (P.g?.visible && y > g + 6 && y < P.g.position.y + P.g.userData.dach && imGang({ gaenge: P.g.userData.gaenge }, x, z)) return true;
    for (const o of FEST.length ? marks.concat(FEST) : marks) { if (!o.visible || o.userData.grow < 1) continue; const R = markVox(o), b = R.box; if (x < b.min.x || x > b.max.x || y < b.min.y || y > b.max.y || z < b.min.z || z > b.max.z) continue; if (!R.S) voxFuellen(o, R);
      if (y > g + 2 ? R.S.has(vk(x, y, z)) || R.S.has(vk(x, y - .6, z)) || R.S.has(vk(x + .6, y, z)) || R.S.has(vk(x - .6, y, z)) || R.S.has(vk(x, y, z + .6)) || R.S.has(vk(x, y, z - .6)) : R.S.has(vk(x, y + .4, z))) return true; }
    if (y < g + 4) for (const o of HIND.bei(x, z)) { if (o.r != null) { if (Math.hypot(x - o.x, z - o.z) < o.r + .4) return true; } else if (y < g + 2) { const f = clamp(((x - o.ax) * o.dx + (z - o.az) * o.dz) / (o.dx * o.dx + o.dz * o.dz || 1), 0, 1); if (Math.hypot(x - o.ax - o.dx * f, z - o.az - o.dz * f) < o.w + .3) return true; } }
    if (!ohneKrone) for (const o of KRONEN.bei(x, z)) if ((x - o.x) ** 2 + (z - o.z) ** 2 + (y - o.y) ** 2 < o.r * o.r) return true;
    return false; }
  // Wie weit ist der Blick vom Blickpunkt zur Kamera frei?
  function freieLaenge(x, y, z, pol, az, d) { const s = Math.sin(pol), dx = s * Math.sin(az), dy = Math.cos(pol), dz = s * Math.cos(az); for (let l = .7; ; l = Math.min(d, l + .7)) { if (belegt(x + dx * l, y + dy * l, z + dz * l)) return l - .7; if (l >= d) return d; } }
  function tiefSchritt() { const jetzt = performance.now(), dt = clamp((jetzt - TIEF.t) / 1000, 0, .1); TIEF.t = jetzt; const an = tief(), ww = an ? 1 - THREE.MathUtils.smoothstep(cam.dist, 18, 60) : 0; TIEF.w += clamp(ww - TIEF.w, -dt * 2.5, dt * 2.5);
    if (!an) { TIEF.key = ""; TIEF.pol += (cam.pol - TIEF.pol) * Math.min(1, dt * 8); if (TIEF.w <= 0) { TIEF.pol = cam.pol; TIEF.auf = TIEF.halt = 0; } TIEF.arm = cam.dist; return; }
    const g = boden(cam.tx, cam.tz), hoch = cam.ty - g > 25;   // schaut man weit oben auf einen Turm, bleibt man dort
    TIEF.yz = hoch ? cam.ty : lerp(cam.ty, g + TAUGE, TIEF.w);
    const key = [cam.tx, cam.tz, TIEF.yz, cam.dist, cam.az, cam.pol, TIEF.halt].map(v => v.toFixed(2)).join();
    if (key !== TIEF.key) { TIEF.key = key; const x = cam.tx, z = cam.tz, m = hausBei(x, z), ab = TIEF.yz + TIEF.halt; let y = Math.max(ab, TIEF.yz + TIEF.auf);
      if (belegt(x, y, z)) { if (m && y < m.top + 2.7) y = m.top + 2.7; for (let k = 0; k < 150 && belegt(x, y, z); k++) y += .7; } else while (y > ab && !belegt(x, Math.max(ab, y - .7), z)) y = Math.max(ab, y - .7);   // von oben her sinken, nicht durch ein Dach hindurch
      const sicht = () => { let best = cam.pol, bl = -1; for (let p = cam.pol; p > .2; p -= .08) { const l = freieLaenge(x, y, z, p, cam.az, cam.dist); if (l > bl + .5) { bl = l; best = p; } if (l >= cam.dist) break; } return [best, bl]; };
      let [best, bl] = sicht(); for (let n = 0; n < 12 && bl < 2.5; n++) { const y0 = y; while (y < y0 + 60 && !belegt(x, y, z)) y += .7; while (y < y0 + 90 && belegt(x, y, z)) y += .7; if (belegt(x, y, z) || y > y0 + 59) { y = y0; break; } [best, bl] = sicht(); }   // eingeschlossen (im Inneren eines Bauwerks): eine Etage höher
      TIEF.zauf = y - TIEF.yz; TIEF.zpol = best; TIEF.zarm = Math.max(.3, bl); }
    TIEF.auf += (TIEF.zauf - TIEF.auf) * Math.min(1, dt * (TIEF.zauf > TIEF.auf ? 9 : 3)); TIEF.pol += (TIEF.zpol - TIEF.pol) * Math.min(1, dt * 7); TIEF.arm += (Math.min(cam.dist, TIEF.zarm) - TIEF.arm) * Math.min(1, dt * 7); }
  function placeCam() { tiefSchritt(); const an = tief(), pol = an || TIEF.w > 0 ? TIEF.pol : cam.pol, ty = an ? TIEF.yz + TIEF.auf : TIEF.w > 0 ? lerp(cam.ty, (TIEF.yz ?? cam.ty) + TIEF.auf, TIEF.w) : cam.ty, s = Math.sin(pol); let d = an ? Math.min(TIEF.arm, cam.dist) : cam.dist;
    if (an) { const x = cam.tx + d * s * Math.sin(cam.az), z = cam.tz + d * s * Math.cos(cam.az); if (belegt(x, ty + d * Math.cos(pol), z)) d = Math.max(.3, freieLaenge(cam.tx, ty, cam.tz, pol, cam.az, d)); }   // während sie ausweicht, nie in der Wand
    const px = cam.tx + d * s * Math.sin(cam.az), pz = cam.tz + d * s * Math.cos(cam.az);
    camera.position.set(px, Math.max(ty + d * Math.cos(pol), boden(px, pz) + 1), pz); camera.lookAt(cam.tx, ty, cam.tz); if (cam.hoch) camera.rotateX(cam.hoch);
    const w = weitBlick(); if (Math.abs(w - camera.fov) > .05) { camera.fov = w; camera.updateProjectionMatrix(); } }
  function flyTo(x, y, z, dist, pol, az, dur = 1.6, hop, hoch) { if (geh.an) gehenSofortAus(); const f = { ...cam }; let a1 = az ?? cam.az; while (a1 - f.az > Math.PI) a1 -= 2 * Math.PI; while (a1 - f.az < -Math.PI) a1 += 2 * Math.PI;
    return new Promise(res => { fly = { f, t: { tx: x, ty: y, tz: z, dist, pol: pol ?? cam.pol, az: a1, hoch: hoch || 0 }, k: 0, dur: reduce ? .01 : dur, hop: hop ?? Math.min(260, Math.hypot(x - cam.tx, z - cam.tz) * .3), res }; }); }
  const ptrs = new Map(); let pinch0 = 0, mid0 = null, downAt = null;
  const cv = renderer.domElement;
  cv.addEventListener("pointerdown", () => audioStart(), { once: true });
  cv.addEventListener("pointerdown", () => { if (!fly && !pano) schauAus(); });
  cv.addEventListener("pointerdown", e => { try { cv.setPointerCapture(e.pointerId); } catch (x) { } ptrs.set(e.pointerId, [e.clientX, e.clientY]); downAt = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); mid0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } });
  cv.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (inRoom) { if (ptrs.size === 1) { rYaw = clamp(rYaw + dx * .004, -.9, .9); rPitch = clamp(rPitch + dy * .003, -.45, .3); } return; }
    if (fly || tour) return;
    if (geh.an) { if (ptrs.size === 1) { geh.yaw += dx * .005; geh.pitch = clamp(geh.pitch - dy * .004, -.7, .6); geh.zieh = 1.5; geh.seit = 99; } return; }
    if (ptrs.size === 1) { cam.az -= dx * .006;   // erst flacher, dann weiter hinauf in den Himmel; zurück umgekehrt
      const d = -dy * .004, v = d > 0 ? Math.min(d, Math.max(0, FLACH(cam.dist) - cam.pol)) : Math.min(0, d + cam.hoch); cam.hoch = clamp(cam.hoch + d - v, 0, .45); cam.pol = Math.max(.3, cam.pol + v); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (pinch0) zoom(pinch0 / d); pinch0 = d;
      if (mid0) { const k = Math.max(cam.dist, 30) / 700, mx = mid[0] - mid0[0], my = mid[1] - mid0[1], c = Math.cos(cam.az), s = Math.sin(cam.az); schieb(-(mx * c + my * s) * k, -(-mx * s + my * c) * k); } mid0 = mid; }
  });
  // Verschieben: der Blickpunkt folgt dem Gelände, sonst steckt er am Hang im Boden oder schwebt im Tal (David 22.12.)
  // Unter 60 m Abstand wird der Blick beim Heranholen von selbst flacher (tief fliegen); ganz nah geht es beim Weiterzoomen vorwärts
  function zoom(k) { const d = cam.dist * k; cam.dist = clamp(d, TMIN, Math.max(DMAX, Math.min(cam.dist, 2000)));
    if (cam.dist > 60) cam.pol -= .03; else if (k < 1) cam.pol = Math.max(cam.pol, lerp(1.46, .95, THREE.MathUtils.smoothstep(cam.dist, 8, 60)));   // beim Heranholen wieder steiler, sonst steckt die Kamera in Häusern
    cam.pol = Math.max(.3, Math.min(cam.pol, FLACH(cam.dist))); if (d < TMIN) { const v = Math.min(4, (TMIN / d - 1) * 30); schieb(-Math.sin(cam.az) * v, -Math.cos(cam.az) * v); } }
  function schieb(dx, dz) { const weg = Math.hypot(dx, dz), geht = (x, z) => { const h0 = boden(cam.tx, cam.tz); cam.tx = x; cam.tz = z; cam.ty += boden(x, z) - h0; };
    if (cam.dist > 30 || !tief() || !weg) return geht(cam.tx + dx, cam.tz + dz);
    const yaw = Math.atan2(dx, dz), n = Math.ceil(weg / .5), s = weg / n;
    for (let i = 0; i < n; i++) { const y = boden(cam.tx, cam.tz) + TAUGE + TIEF.auf + .2; let frei = null;
      const vx = cam.tx + Math.sin(yaw) * s, vz = cam.tz + Math.cos(yaw) * s; for (let h = 0; h < 2.9 && !frei; h += .7) if (!belegt(vx, y + h, vz)) frei = [vx, vz];   // über Zäune, Bänke und niedrige Mauern geht es einfach hinweg
      if (!frei) for (const q of [.5, -.5, 1.1, -1.1]) { const x = cam.tx + Math.sin(yaw + q) * s * Math.cos(q), z = cam.tz + Math.cos(yaw + q) * s * Math.cos(q); if (!belegt(x, y, z)) { frei = [x, z]; break; } }
      if (frei) { geht(...frei); TIEF.druck = 0; TIEF.halt = Math.max(0, TIEF.halt - s * .7); continue; }
      if ((TIEF.druck += s) < 4) continue; const x = cam.tx + Math.sin(yaw) * s, z = cam.tz + Math.cos(yaw) * s; let h = TIEF.auf; while (h < 40 && belegt(x, y - TIEF.auf + h, z)) h += .7;   // wer weiter gegen die Wand schiebt, steigt davor auf und fliegt darüber; über 40 m hohe Bauwerke nicht
      if (h < 40 && !belegt(cam.tx, y + 1, cam.tz, true) && !belegt(cam.tx, y + 2, cam.tz, true)) TIEF.halt = Math.min(h + 1, Math.max(TIEF.halt, TIEF.auf) + s * 2);
      else for (const q of [1.5, -1.5]) { const a = cam.tx + Math.sin(yaw + q) * s * .5, b = cam.tz + Math.cos(yaw + q) * s * .5; if (!belegt(a, y, b)) { geht(a, b); break; } } } }
  const up = e => { const was = ptrs.size; ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; mid0 = null; }
    if (was === 1 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 8 && performance.now() - downAt.t < 450) { if (pano) schauAus(); else tippen(e); } downAt = null; };
  // Einmal tippen öffnet Haus oder Wahrzeichen, zweimal an dieselbe Stelle bringt einen dorthin zum Spazieren (David 22.12.); das einzelne Tippen wartet darum kurz
  let tipp = null;   // Zeit aus dem Ereignis selbst: zählt auch dann richtig, wenn das Handy gerade rechnet
  function tippen(e) { if (inRoom) return tap(e); const alt = tipp; clearTimeout(alt?.uhr); tipp = null;
    if (alt && e.timeStamp - alt.e.timeStamp < 350 && Math.hypot(e.clientX - alt.e.clientX, e.clientY - alt.e.clientY) < 40) { if (alt.fertig) fly = null; return hierhin(e); }
    if (alt && !alt.fertig) tap(alt.e);
    const neu = tipp = { e, uhr: setTimeout(() => { neu.fertig = true; if (alive) tap(e); }, 300) }; }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); pinch0 = 0; mid0 = null; });
  cv.addEventListener("wheel", e => { e.preventDefault(); if (!inRoom && !geh.an) zoom(1 + Math.sign(e.deltaY) * .1); }, { passive: false });
  // Ziehen mit der Maus und gedrückter Umschalttaste verschiebt
  cv.addEventListener("pointermove", e => { if (e.shiftKey && ptrs.size === 1 && !inRoom) { const k = Math.max(cam.dist, 30) / 700, c = Math.cos(cam.az), s = Math.sin(cam.az); schieb(-(e.movementX * c + e.movementY * s) * k, -(-e.movementX * s + e.movementY * c) * k); cam.az += e.movementX * .006; cam.pol += e.movementY * .004; } });

  // ---------- Spazieren (David 22.12.2026): auf Augenhöhe die Straßen entlang gehen ----------
  // Straßen (OSM) als Netz: Knoten auf 0,5-m-Raster zusammengelegt. Gehen folgt der Straße; an Kreuzungen geht es in die Straße, in die man schaut.
  // Tempo beim Spazieren (David 28.12.2026: „sehr sehr langsam“): Gehen, Rennen, Fahrrad; der Knopf wechselt, die Wahl bleibt gespeichert
  const GEHTEMPO = [["🚶", "Gehen", 5], ["🏃", "Rennen", 10], ["🚲", "Fahrrad", 20]], GEHTEMPO_K = "vokabelkasten.welt.gehtempo";
  let gehTempo = 0; try { gehTempo = clamp(+localStorage.getItem(GEHTEMPO_K) || 0, 0, GEHTEMPO.length - 1); } catch (e) {}
  const geh = { an: false, yaw: 0, pitch: -.05, zieh: 0, v: 0, ziel: 0, a: null, b: null, s: 0, y: 0, netz: null, f: null, soll: 0, seit: 99, fuss: null, px: 0, pz: 0, ox: 0, oz: 0 };   // f: {x, z, weg}, solange man frei neben den Straßen geht
  function gehNetz() { if (geh.netz) return geh.netz; const K = new Map(), kn = (x, z) => { const k = Math.round(x * 2) * 100003 + Math.round(z * 2); let n = K.get(k); if (!n) K.set(k, n = { x, z, nb: [] }); return n; };
    data.roads.forEach(r => { const p = decode(r, 2); for (let k = 1; k < p.length; k++) { const a = kn(p[k - 1][0], p[k - 1][1]), b = kn(p[k][0], p[k][1]); if (a !== b && !a.nb.includes(b)) { a.nb.push(b); b.nb.push(a); const w = r[1] >= 1 && r[1] <= 3 ? r[0] / 10 : 0; (a.w ||= new Map()).set(b, w); (b.w ||= new Map()).set(a, w); } } });
    return geh.netz = [...K.values()].filter(n => n.nb.length); }
  const winkel = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const richtung = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const besteNb = (n, yaw, ohne) => { let best = null, bw = 1e9; for (const c of n.nb) { if (c === ohne && n.nb.length > 1) continue; const w = Math.abs(winkel(yaw, richtung(n, c))); if (w < bw) { bw = w; best = c; } } return best; };
  // Frei gehen (David 23.12.2026: auf dem Platz am Observatorium ging es nicht weiter): Auf Plätzen und breiten Wegen geht es frei
  // in Blickrichtung, nicht über Wiesen (Davids Wunsch). Häuser, Wahrzeichen, Wasser, Zäune, Möbel und der Rand der Stadt halten auf.
  const hausBei = (() => { let G = null; const K = (x, z) => Math.floor(x / 25) * 100003 + Math.floor(z / 25);
    return (x, z) => { if (!G) { G = new Map(); meta.forEach((m, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [px, pz] of m.pts) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
        for (let a = Math.floor(x0 / 25); a <= Math.floor(x1 / 25); a++) for (let b = Math.floor(z0 / 25); b <= Math.floor(z1 / 25); b++) { const k = a * 100003 + b; if (!G.has(k)) G.set(k, []); G.get(k).push(i); } }); }
      for (const i of G.get(K(x, z)) || []) { if ((!isBuilt(i) && !mitFertig(i) && !weissSteht(i)) || markHide.has(i)) continue; const q = meta[i].pts; let c = false; for (let k = 0, j = q.length - 1; k < q.length; j = k++) if ((q[k][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[k][0]) * (z - q[k][1]) / (q[j][1] - q[k][1]) + q[k][0]) c = !c; if (c && !imGang(meta[i], x, z)) return meta[i]; }
      return null; }; })();
  // Durchgang in einem Palast (Tor mit Gewölbe): dort ist der Weg frei
  function imGang(m, x, z) { for (const [a, b, w] of m.gaenge || []) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = ((x - a[0]) * dx + (z - a[1]) * dz) / l; if (t > -2 && t < l + 2 && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / l < w / 2 - .35) return true; } return false; }
  // Dreiecke der Wahrzeichen in einem 2-m-Raster (je Wahrzeichen einmal, sobald man es erreicht): so kann man Stufen und Treppen hinaufgehen und an Wänden stehen bleiben
  const MARKD = new Map(), MZ = 2;
  function markRaster(g) { let R = MARKD.get(g); if (R) return R; g.updateWorldMatrix(true, true); const box = new THREE.Box3().setFromObject(g); MARKD.set(g, R = { box, G: null }); return R; }
  function markFuellen(g, R) { const G = R.G = new Map(), im = new THREE.Matrix4(), mm = new THREE.Matrix4(), v = new THREE.Vector3(), oben = hAt(g.position.x, g.position.z) + 25;
    const lauf = o => { if (!o.visible && !(o.userData.lv > 0) || o.name === "kabine" || o.userData.laub || o.userData.spin) return; o.children.forEach(lauf); const mat = Array.isArray(o.material) ? o.material[0] : o.material, pos = o.geometry?.attributes?.position;
      if (!o.isMesh || !pos || mat.blending === THREE.AdditiveBlending || mat.transparent && mat.opacity < .15) return; const idx = o.geometry.index, n = idx ? idx.count : pos.count, W = new Float32Array(pos.count * 3);
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, im); mm.multiplyMatrices(o.matrixWorld, im); } else mm.copy(o.matrixWorld);
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mm); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
        for (let i = 0; i + 2 < n; i += 3) { const a = (idx ? idx.getX(i) : i) * 3, b = (idx ? idx.getX(i + 1) : i + 1) * 3, c = (idx ? idx.getX(i + 2) : i + 2) * 3; if (Math.min(W[a + 1], W[b + 1], W[c + 1]) > oben) continue;
          const t = [W[a], W[a + 1], W[a + 2], W[b], W[b + 1], W[b + 2], W[c], W[c + 1], W[c + 2]], x1 = Math.floor(Math.max(t[0], t[3], t[6]) / MZ), z1 = Math.floor(Math.max(t[2], t[5], t[8]) / MZ);
          for (let x = Math.floor(Math.min(t[0], t[3], t[6]) / MZ); x <= x1; x++) for (let z = Math.floor(Math.min(t[2], t[5], t[8]) / MZ); z <= z1; z++) { const q = x * 100003 + z, L = G.get(q); L ? L.push(t) : G.set(q, [t]); } } } };
    lauf(g); }
  const markBei = (x, z) => { const out = []; for (const g of FEST.length ? marks.concat(FEST) : marks) { if (!g.visible) continue; const R = markRaster(g), b = R.box; if (x < b.min.x - 1 || x > b.max.x + 1 || z < b.min.z - 1 || z > b.max.z + 1) continue; if (!R.G) markFuellen(g, R); const L = R.G.get(Math.floor(x / MZ) * 100003 + Math.floor(z / MZ)); if (L) out.push(L); } return out; };
  // Worauf steht man bei (x, z), wenn man von der Höhe y kommt? Gelände oder die höchste Fläche eines Wahrzeichens, die höchstens eine Stufe (45 cm) höher liegt
  function fussBei(x, z, y) { let h = hAt(x, z); for (const L of markBei(x, z)) for (const t of L) { const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-5) continue;
      const u = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, w = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d; if (u < 0 || w < 0 || u + w > 1) continue; const q = u * t[1] + w * t[4] + (1 - u - w) * t[7]; if (q > h && q <= y + .45) h = q; }
    return h; }
  // Steht zwischen zwei nahen Punkten auf Höhe y eine Wand eines Wahrzeichens?
  function wandBei(x0, z0, x1, z1, y) { const dx = x1 - x0, dz = z1 - z0; for (const L of markBei(x1, z1)) for (const t of L) { let p = null, q = null;   // Schnitt des Dreiecks mit der Höhe y: eine Strecke p–q
      for (let e = 0; e < 9; e += 3) { const f = (e + 3) % 9, a = t[e + 1] - y, b = t[f + 1] - y; if (a > 0 === b > 0) continue; const k = a / (a - b), c = [t[e] + (t[f] - t[e]) * k, t[e + 2] + (t[f + 2] - t[e + 2]) * k]; p ? q = c : p = c; }
      if (!q) continue; const ex = q[0] - p[0], ez = q[1] - p[1], n = dx * ez - dz * ex; if (Math.abs(n) < 1e-9) continue; const a = ((p[0] - x0) * ez - (p[1] - z0) * ex) / n, b = ((p[0] - x0) * dz - (p[1] - z0) * dx) / n; if (a >= 0 && a <= 1 && b >= 0 && b <= 1) return true; }
    return false; }
  // Ist der Weg von (x, z) in Richtung yaw auf w Meter frei? Auf einem eingezeichneten Weg (netz) zählen nur Wände, Zäune und Wahrzeichen: Kleinem weicht man dort aus (umGehen)
  function wegFrei(x, z, yaw, w, netz) { const sx = Math.sin(yaw), sz = Math.cos(yaw), drin = hausBei(x, z), nass = (a, b) => WL != null && hAt(a, b) < WL + .2 || !!KANAL?.nass(a, b) && hAt(a, b) < hGround(a, b) + .8, imWasser = nass(x, z), aufBelag = belagBei(x, z);
    const ab = (o, a, b) => { if (o.r != null) return Math.hypot(a - o.x, b - o.z) - o.r - .3; const f = clamp(((a - o.ax) * o.dx + (b - o.az) * o.dz) / (o.dx * o.dx + o.dz * o.dz || 1), 0, 1); return Math.hypot(a - o.ax - o.dx * f, b - o.az - o.dz * f) - o.w; };
    let y = fussBei(x, z, geh.fuss != null && Math.hypot(x - geh.px, z - geh.pz) < 3 ? geh.fuss : hAt(x, z)), xa = x, za = z;
    for (let d = Math.min(w, .25); ; d = Math.min(w, d + .25)) { const a = x + sx * d, b = z + sz * d; if (!drin && hausBei(a, b)) return false; const y0 = y, g = hAt(a, b); y = fussBei(a, b, y);
      const erhoeht = y > g + 1.2;                                       // auf einer Terrasse oder Treppe: dort zählt nicht, was unten steht (Zäune sind etwa 1 m hoch)
      if (!erhoeht) for (const o of HIND.bei(a, b)) if (netz ? o.r == null && kreuzt(x, z, a, b, o) >= 0 : ab(o, a, b) < 0 && ab(o, a, b) < ab(o, x, z)) return false;
      if (!netz) { if (aufBelag && !erhoeht && !belagBei(a, b) || !imWasser && nass(a, b) && y < g + .8 || y0 - y > 1) return false; const R = Math.hypot(a, b); if (R > data.radius && R > Math.hypot(x, z)) return false; }
      const yh = Math.max(y0, y); if (wandBei(xa, za, a, b, yh + .6) || wandBei(xa, za, a, b, yh + 1.3)) return false; xa = a; za = b;
      if (d >= w) break; }
    return true; }
  // Steht auf dem Weg eine Bank, ein Stuhl, ein Baum …, geht man seitlich vorbei: quer zur Laufrichtung (dx, dz) verschobene Stelle
  function umGehen(x, z, dx, dz) { let best = 0; for (const o of HIND.bei(x, z)) { if (o.r == null || o.r > 2) continue; const R = o.r + .35, ex = x - o.x, ez = z - o.z, l = Math.abs(ex * dx + ez * dz), q = ex * dz - ez * dx; if (l > R + 1.2 || Math.abs(q) > R) continue;
      const f = clamp((R + 1.2 - l) / 1.2, 0, 1), sd = q < 0 ? -1 : 1, geht = v => !hausBei(x + dz * v, z - dx * v) && !HIND.bei(x, z).some(i => i.r == null && kreuzt(x, z, x + dz * v * 1.1, z - dx * v * 1.1, i) >= 0);
      const v = [(sd * R - q) * f, (-sd * R - q) * f].find(geht) || 0; if (Math.abs(v) > Math.abs(best)) best = v; } return best; }   // nicht durch einen Zaun ausweichen, dann lieber zur anderen Seite
  // Beim Losgehen: dorthin, wohin man schaut. Nach hinten: Straße zurück. Zur Seite: frei über den Platz, wenn dort 3 m Platz ist (sonst weiter der Straße nach)
  function gehLos() { geh.ziel = 1; geh.soll = geh.yaw; geh.seit = 0; if (geh.f) return aufStrasse(); const w = Math.abs(winkel(geh.yaw, richtung(geh.a, geh.b))), p = gehPos();
    if (w > .7 && w < 2.45 && wegFrei(p.x, p.z, geh.yaw, 3)) geh.f = { x: p.x, z: p.z, weg: 0 };
    else if (w > Math.PI / 2) { const a = geh.a; geh.a = geh.b; geh.b = a; geh.s = Math.max(0, p.L - geh.s); } }
  function freiSchritt(weg) { const f = geh.f;
    for (const dreh of [0, .5, -.5, 1.1, -1.1]) { const y = geh.yaw + dreh; if (!wegFrei(f.x, f.z, y, weg + .8)) continue;     // an einer Wand entlang gleiten
      const s = weg * Math.cos(dreh); f.x += Math.sin(y) * s; f.z += Math.cos(y) * s; f.weg += s; if (f.weg > 6 && Math.floor(f.weg) !== Math.floor(f.weg - s)) aufStrasse(); return; }
    geh.v = 0; }
  // Liegt eine Straße direkt vor den Füßen und führt in Blickrichtung weiter, geht es auf ihr weiter
  function aufStrasse() { const { x, z } = geh.f;
    for (const a of gehNetz()) for (const b of a.nb) { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || .01, t = ((x - a.x) * dx + (z - a.z) * dz) / L; if (t < 0 || t > L) continue;
      const q = Math.abs((x - a.x) * dz - (z - a.z) * dx) / L; if (q > .8 && (q > Math.max(2, a.w?.get(b) ? a.w.get(b) / 2 + 2.2 : 0) || BD.plazas.some(o => x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3])) || Math.abs(winkel(geh.yaw, richtung(a, b))) > .5 || b.nb.length < 2 && L - t < 15) continue;
      Object.assign(geh, { a, b, s: t, f: null, ox: x - a.x - dx * t / L, oz: z - a.z - dz * t / L }); return; } }
  // Los geht es auf dem Straßenstück a → b, s Meter hinter a
  function gehenBei(a, b, s) { Object.assign(geh, { an: true, f: null, fuss: null, ox: 0, oz: 0, a, b, s, v: 0, ziel: 0, zieh: 0, pitch: -.05, yaw: richtung(a, b) }); seitlich(1); const p = gehPos(); geh.y = hAt(p.x, p.z) + 1.6; el.classList.add("gehen");
    camera.fov = 42; camera.near = .3; camera.far = 3000; camera.updateProjectionMatrix(); gehStep(0); }
  // Doppelt getippt: nächste Straße zur getippten Stelle suchen und dort weitergehen, Blick möglichst wie bisher
  function hierhin(e) { if (tour || fly || inRoom || runde || geh.sprung) return; const N = gehNetz(); if (!N.length) return;
    const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera);
    const h = ray.intersectObjects([city3, city3F, cityG, cityOther, cityRoof, ground, ...marks.filter(o => o.visible)], true)[0]; if (!h) return;   // Himmel
    const { x, z } = h.point; let best = null, bd = 1e18;
    for (const a of N) for (const b of a.nb) { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || .01, f = clamp(((x - a.x) * dx + (z - a.z) * dz) / (L * L), 0, 1), d = (a.x + dx * f - x) ** 2 + (a.z + dz * f - z) ** 2; if (d < bd) { bd = d; best = { a, b, L, f }; } }
    let { a, b, L, f } = best; const px = a.x + (b.x - a.x) * f, pz = a.z + (b.z - a.z) * f, blick = geh.an ? geh.yaw : cam.az + Math.PI;
    if (Math.abs(winkel(blick, richtung(a, b))) > Math.PI / 2) { [a, b] = [b, a]; f = 1 - f; }
    hideSheet(); geh.sprung = true; geh.ziel = 0; const wechsel = () => { $("#s-fade").classList.add("on"); setTimeout(() => { geh.sprung = false; if (!alive) return; if (!fly && !tour && !inRoom) gehenBei(a, b, f * L); $("#s-fade").classList.remove("on"); }, 380); };
    if (geh.an) wechsel(); else { cam.frei = true; flyTo(px, hAt(px, pz) + 2, pz, 75, .8, richtung(a, b) - Math.PI, 1.3, 0).then(wechsel); } }
  // Feine Fassadenteile (userData.fein = { teile, r, netz, rumpf, stoff }): erst in der Nähe laden, dann statt der groben Dreiecke zeigen. Nicht im Sparmodus, nicht auf der Baustelle.
  let feinT = 0;
  function feinStep(dt) { if (lite || (feinT -= dt) > 0) return; feinT = .4;
    for (const o of marks) { const f = o.userData.fein; if (!f) continue; const d = Math.hypot(camera.position.x - o.position.x, camera.position.z - o.position.z, (camera.position.y - o.position.y) * .6);
      const nah = o.visible && o.userData.grow >= 1 && (!o.userData.site || o.userData.site.finished) && d < f.r * (f.an ? 1.15 : 1);
      if (nah && !f.laedt && !navigator.connection?.saveData && (navigator.deviceMemory || 8) >= 4) { f.laedt = 1; (async () => { try { const L = []; for (const t of f.teile) { const x = await feinLaden(cityUrl, t); if (!alive) return; const m = new THREE.Mesh(x.g, f.stoff(x)); m.castShadow = m.receiveShadow = true; m.visible = false; m.raycast = () => {}; m.userData.siteOwn = 1; o.add(m); L.push(m); } f.netze = L; feinT = 0; } catch (e) { console.warn("Feine Fassade nicht geladen", e); f.netze = null; } })(); }
      if (f.netze && nah !== !!f.an) { f.an = nah; f.netze.forEach(m => { m.visible = nah; }); f.netz.geometry.setDrawRange(0, nah ? f.rumpf : Infinity); } } }
  function gehenAn() { if (geh.an || geh.sprung || tour || fly || inRoom) return; const N = gehNetz(); if (!N.length) return;
    // Start: nächste Kreuzung (mind. 2 Straßen) beim Blickpunkt, Blick in die längste Straße von dort
    // Nie unter oder in einem Wahrzeichen (Wege laufen in OSM auch durch Sockel und Tunnel): von oben schauen, ob etwas darüber steht
    const weit = n => (n.x - cam.tx) ** 2 + (n.z - cam.tz) ** 2 + (n.nb.length < 2 ? 1e6 : 0), da = marks.filter(o => o.visible), rr = new THREE.Raycaster(), von = new THREE.Vector3(), ab = new THREE.Vector3(0, -1, 0);
    const frei = n => { const g = hAt(n.x, n.z); rr.set(von.set(n.x, g + 150, n.z), ab); rr.far = 148; return !rr.intersectObjects(da, true).some(h => !h.object.isSprite && h.object.visible); };
    const L0 = N.map(n => [weit(n), n]).sort((x, y) => x[0] - y[0]).slice(0, 60).map(x => x[1]), a = L0.find(frei) || L0[0];
    let b = a.nb[0], bl = -1; for (const c of a.nb) { let L = 0, p = a, q = c; for (let k = 0; k < 30 && q; k++) { L += Math.hypot(q.x - p.x, q.z - p.z); const r = q.nb.length === 2 ? q.nb.find(x => x !== p) : null; p = q; q = r; } if (L > bl) { bl = L; b = c; } }
    $("#s-fade").classList.add("on"); hideSheet?.();
    setTimeout(() => { gehenBei(a, b, 0); $("#s-fade").classList.remove("on"); }, 380); }
  function gehenAus() { if (!geh.an || geh.sprung) return; $("#s-fade").classList.add("on"); geh.ziel = 0;
    setTimeout(() => { const p = gehPos(); geh.an = false; el.classList.remove("gehen"); camera.far = 6000; camera.near = 2; camera.updateProjectionMatrix();
      cam.tx = p.x; cam.tz = p.z; cam.ty = hAt(p.x, p.z); cam.dist = 160; cam.pol = .95; cam.hoch = 0; cam.az = geh.yaw + Math.PI; cam.frei = true; placeCam(); $("#s-fade").classList.remove("on"); }, 380); }
  // Flug (⌂, Aufträge, Wahrzeichen) beendet das Spazieren sofort; die Kamera startet dann über dem Spaziergänger
  function gehenSofortAus() { geh.an = false; geh.ziel = 0; el.classList.remove("gehen"); camera.far = 6000; camera.near = 2; camera.updateProjectionMatrix(); cam.ty = hAt(cam.tx, cam.tz); cam.dist = Math.max(cam.dist, 120); cam.hoch = 0; }
  const gehMitte = () => { const L = Math.hypot(geh.b.x - geh.a.x, geh.b.z - geh.a.z) || 1, f = clamp(geh.s / L, 0, 1), dx = (geh.b.x - geh.a.x) / L, dz = (geh.b.z - geh.a.z) / L; return { x: geh.a.x + dx * L * f, z: geh.a.z + dz * L * f, dx, dz, L }; };
  const gehPos = () => { if (geh.f) return { x: geh.f.x, z: geh.f.z, L: 0 }; const m = gehMitte(), x = m.x + geh.ox, z = m.z + geh.oz, q = umGehen(x, z, m.dx, m.dz); return { x: x + m.dz * q, z: z - m.dx * q, L: m.L }; };
  // Auf dem Gehweg rechts neben der Fahrbahn gehen, an Ecken weich hinüber (David 23.12.); wo dort ein Haus, Zaun oder eine Mauer steht, näher an die Mitte.
  // Dasselbe schwenkt nach einem Platz sanft auf den Weg ein
  function seitlich(kf) { const m = gehMitte(), rw = geh.a.w?.get(geh.b) || 0, off = rw ? rw / 2 + 1.6 : 0, ok = (x, z, ox, oz) => !hausBei(x + ox * 1.1, z + oz * 1.1) && !HIND.bei(x + ox, z + oz).some(o => o.r == null && kreuzt(x, z, x + ox * 1.1, z + oz * 1.1, o) >= 0);
    let k = off ? 1 : 0; for (; k > .05; k -= .2) if ([0, 1.5].every(v => ok(m.x + m.dx * v, m.z + m.dz * v, -m.dz * off * k, m.dx * off * k))) break; if (k < .05) k = 0;
    geh.ox += (-m.dz * off * k - geh.ox) * kf; geh.oz += (m.dx * off * k - geh.oz) * kf;
    for (let n = 0; n < 12 && !hausBei(m.x, m.z) && !ok(m.x, m.z, geh.ox, geh.oz); n++) { geh.ox *= .75; geh.oz *= .75; } }
  function gehStep(dt) {
    const jetzt = performance.now(); if (dt > 0) dt = Math.min(.25, (jetzt - (geh.t0 || jetzt)) / 1000) || dt; geh.t0 = jetzt;   // echte Zeit: auch bei wenig Bildern pro Sekunde gleich schnell
    const vmax = GEHTEMPO[gehTempo][2]; geh.v += (geh.ziel * vmax - geh.v) * Math.min(1, dt * (vmax > 5 ? 2.5 : 4));    // 5, 10 oder 20 m/s, weich anfahren und bremsen
    let weg = geh.v * dt, n = 0; geh.seit += weg;
    if (geh.f) { if (weg > .001) freiSchritt(weg); weg = 0; }
    if (weg > .001 && !geh.f) { const p = gehMitte(); if (!wegFrei(p.x, p.z, richtung(geh.a, geh.b), weg + .5, true)) { weg = 0; geh.v = 0; } }   // Wand oder Zaun quer über dem Weg
    while (weg > 0 && n++ < 20) { const L = Math.hypot(geh.b.x - geh.a.x, geh.b.z - geh.a.z) || .01, rest = L - geh.s;
      if (weg < rest) { geh.s += weg; weg = 0; break; }
      weg -= rest; const c = besteNb(geh.b, geh.yaw, geh.a), blick = geh.seit < 15 ? geh.soll : geh.yaw, quer = c && Math.abs(winkel(blick, richtung(geh.b, c))) > .8;   // gleich nach dem Losgehen zählt, wohin man da geschaut hat
      if (!c || c === geh.a && geh.b.nb.length === 1 || quer && wegFrei(geh.b.x, geh.b.z, blick, geh.seit < 15 ? 3 : 8)) { if (quer) geh.yaw = blick; geh.f = { x: geh.b.x + geh.ox, z: geh.b.z + geh.oz, weg: 0 }; freiSchritt(weg);
        if (geh.f && !geh.f.weg) { geh.f = null; geh.s = L; } break; }   // Ende des Wegs, oder er knickt weg und geradeaus ist Platz: frei weiter, sonst stehen bleiben; nie von selbst umdrehen
      geh.a = geh.b; geh.b = c; geh.s = 0; }
    geh.zieh = Math.max(0, geh.zieh - dt);
    if (!geh.f && geh.v > .3 && geh.zieh <= 0) geh.yaw += winkel(geh.yaw, richtung(geh.a, geh.b)) * Math.min(1, dt * 2.5);   // Blick folgt der Straße, solange man nicht selbst dreht
    if (!geh.f) seitlich(dt > 0 ? Math.min(1, dt * 2.5) : 0);
    const p = gehPos(), gx = clamp(p.x, -EXTW, EXTW), gz = clamp(p.z, -EXTW, EXTW); geh.fuss = fussBei(gx, gz, geh.fuss ?? hAt(gx, gz)); geh.px = p.x; geh.pz = p.z; const gy = geh.fuss + 1.6; geh.y += (gy - geh.y) * Math.min(1, dt * 8 || 1);
    const bob = Math.sin(T * 9) * Math.min(1, geh.v / 5) * .04 * (gehTempo === 2 ? .25 : 1);   // auf dem Fahrrad wippt es kaum
    const fov = 42 + clamp((geh.v - 5) / 15, 0, 1) * 8; if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }   // schneller: Blick etwas weiter
    camera.position.set(p.x, geh.y + bob, p.z); const cp = Math.cos(geh.pitch);
    camera.lookAt(p.x + Math.sin(geh.yaw) * cp, geh.y + bob + Math.sin(geh.pitch), p.z + Math.cos(geh.yaw) * cp);
    cam.tx = p.x; cam.tz = p.z; }
  { const vor = $("#s-gvor"), los = e => { e.preventDefault(); gehLos(); vor.classList.add("an"); try { vor.setPointerCapture(e.pointerId); } catch (x) {} }, halt = () => { geh.ziel = 0; vor.classList.remove("an"); };
    vor.addEventListener("pointerdown", los); vor.addEventListener("pointerup", halt); vor.addEventListener("pointercancel", halt); vor.addEventListener("lostpointercapture", halt);
    $("#s-gdreh").onclick = () => { if (geh.f) { geh.yaw += Math.PI; return; } const a = geh.a; geh.a = geh.b; geh.b = a; geh.s = Math.max(0, gehPos().L - geh.s); geh.yaw += Math.PI; geh.zieh = .6; geh.seit = 99; };
    const tb = $("#s-gtempo"), tz = () => { const [ic, na] = GEHTEMPO[gehTempo]; tb.textContent = ic; tb.title = tb.ariaLabel = `Tempo: ${na} (tippen zum Wechseln)`; };
    tb.onclick = () => { gehTempo = (gehTempo + 1) % GEHTEMPO.length; try { localStorage.setItem(GEHTEMPO_K, gehTempo); } catch (e) {} tz(); api.sound?.("tap"); }; tz();
    $("#s-gaus").onclick = gehenAus; $("#s-gehen").onclick = gehenAn; }

  // ---------- Antippen ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function tap(e) {
    const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    if (inRoom) { ray.setFromCamera(ptr, rCam); const h = ray.intersectObjects(room.objs)[0]; if (h) hitWord(h.object.userData.w); return; }
    if (tour || fly) return;
    ray.setFromCamera(ptr, camera);
    const sx = v => (v.x * .5 + .5) * r.width, sy = v => (-v.y * .5 + .5) * r.height, ex = e.clientX - r.left, ey = e.clientY - r.top;
    if (treasure && !treasure.found) { _v.copy(treasure.box.position).project(camera); if (Math.hypot(sx(_v) - ex, sy(_v) - ey) < 50) return findTreasure(); }
    const near = birds.filter(b => { if (b.fly) _v.set(home.x + Math.cos(b.a) * b.r, b.y, home.z + Math.sin(b.a) * b.r); else _v.set(b.x, hAt(b.x, b.z), b.z); _v.project(camera); return _v.z < 1 && Math.hypot(sx(_v) - ex, sy(_v) - ey) < 60; });
    if (near.length) { birds.forEach(b => { if (b.fly) b.scatter = 1; else if (!b.up && near.some(n => !n.fly && Math.hypot(n.x - b.x, n.z - b.z) < 14)) b.up = .001; }); api.sound?.("tap"); if (near.some(b => !b.fly)) return; }
    const hits = ray.intersectObjects([city3, city3F, cityG, cityOther, cityRoof, ...marks.filter(o => o.visible), ...[...PALAST.values()].flatMap(P => P.g?.visible ? [P.g] : []), ...(weiss?.g.visible ? [weiss.g] : [])], true);
    for (const h of hits) {
      if (h.object === city3 || h.object === city3F || h.object === cityG || h.object === cityOther || h.object === cityRoof) { const i = h.object.userData.ids[h.face.a]; if (i != null && isBuilt(i)) return select(i); if (i != null && MITBAU.has(i)) return markSheet(MITBAU.get(i)); continue; }
      if (h.object.userData.mark) return markSheet(h.object.userData.mark);
      if (h.object.parent === weiss?.g) { let b = -1, bd = 1e9; for (const m of meta) if (weissSteht(m.i)) { const d = Math.hypot(m.x - h.point.x, m.z - h.point.z) - m.r; if (d < bd) { bd = d; b = m.i; } } if (b >= 0) return showLot(b); }
    }
    if (hits.length === 0 || true) {                         // Bauplatz oder Nebel?
      const pl = ray.intersectObject(ground)[0]; if (pl) {
        let best = -1, bd = 1e9; for (const m of meta) { const d = Math.hypot(m.x - pl.point.x, m.z - pl.point.z) - m.r; if (d < bd) { bd = d; best = m.i; } }
        if (best >= 0 && bd < 6 && !isBuilt(best)) return showLot(best);
      }
    }
    hideSheet();
  }
  const roomOf = i => { const m = meta[i]; const R = city.raeume || {}; const keys = Object.keys(R); if (!keys.length) return null; return m.shop === 1 && R.boulangerie ? "boulangerie" : m.shop === 2 && R.cafe ? "cafe" : keys[i % keys.length]; };
  function select(i, quiet) {
    if (!quiet && checkTask(i, null)) return;
    const m = meta[i], w = W.built[owner[i]], card = api.cards().find(c => c.id === w.id), fach = card ? card.level : SIT, t = tierOf(fach), rk = roomOf(i), rd = rk && city.raeume[rk];
    const how = t === 0 ? `Die Farbe ist grau, weil „${esc(w.en)}“ zurückgerutscht ist. Üb es wieder bis Fach ${SIT}, dann strahlt das Haus wieder.`
      : t === 1 ? `Noch ${5 - fach} ${5 - fach === 1 ? "Fach" : "Fächer"}, dann blühen Geranien und du kannst hinein.` : t === 2 ? `Geranien blühen! Noch ${7 - fach} ${7 - fach === 1 ? "Fach" : "Fächer"} bis zum goldenen Dach.` : "Goldenes Dach! Dieses Wort sitzt richtig fest.";
    sheet(`${m.name ? `<div class="s-pill" style="display:inline-block;margin-bottom:6px">${esc(m.name)}</div>` : ""}<div class="s-en">${esc(w.en)}</div><div class="s-de">${esc(w.de)}</div>
      <div class="s-pills"><span class="s-pill">Haus Nr. ${owner[i] + 1}</span><span class="s-pill${t === 3 ? " gold" : ""}">Fach ${fach}</span><span class="s-pill">${esc(DIST[m.d][0])}</span></div>
      <div class="s-how">${how}</div>
      <div class="s-pills">${W.built.length >= 4 ? `<button class="s-btn s-act" id="s-quiz">🧠 ${t === 0 ? "Wort retten" : "Abfrage"}</button>` : ""}${api.say ? `<button class="s-btn s-act" id="s-say">🔊 Anhören</button>` : ""}${rd ? (t >= 2 ? `<button class="s-btn s-act red" id="s-enter">🚪 ${esc(rd.titel)} betreten</button>` : `<button class="s-btn" disabled>🔒 Hinein ab Fach 5</button>`) : ""}</div>`);
    if ($("#s-say")) $("#s-say").onclick = () => api.say(w.en);
    if ($("#s-enter")) $("#s-enter").onclick = () => enterRoom(rk);
    if ($("#s-quiz")) $("#s-quiz").onclick = () => quizHouse(i);
    if (!quiet) { api.sound?.("good"); flyTo(m.x, m.g + m.h * .4, m.z, clamp(m.h * 4 + m.r * 6, 90, 260), 1.0, undefined, 1.2); }
  }
  // Suchaufträge auf Französisch (🔎): „Trouve une boulangerie !“ – gesucht wird unter den gebauten Häusern und fertigen Wahrzeichen des Spielers
  const SHOPW = { 1: ["une boulangerie", "eine Bäckerei"], 2: ["un café", "ein Café"], 3: ["une galerie d'art", "eine Kunstgalerie"], 4: ["un magasin", "ein Geschäft"] };
  let task = null;
  function newTask() {
    const cand = [], have = new Set();
    for (let k = 0; k < built; k++) { const m = meta[W.built[k].b]; if (m.shop && SHOPW[m.shop] && !have.has(m.shop)) { have.add(m.shop); cand.push({ shop: m.shop, fr: SHOPW[m.shop][0], de: SHOPW[m.shop][1] }); } }
    MARKS.forEach(mk => { if (mk.d <= shownD && markOn(mk) && W.mk.includes(mk.name) && mk.type !== "label") cand.push({ mk, fr: mk.name, de: "" }); });
    fernAll.forEach(q => cand.push({ fern: q.f, fr: q.f.fr || q.f.name, de: "" }));   // berühmte Bauten ringsum (Schild antippen)
    // eigene Wörter (David 17.12.2026): „Trouve le pont !“ – das Haus mit diesem Wortschild suchen; Hauptwörter, die gerade nicht grau sind
    const wd = []; for (let k = 0; k < built; k++) { const w = W.built[k]; if (NOUN.test(w.en) && (shownTier[w.b] ?? 1) > 0) wd.push(w); }
    for (let k = 0; k < Math.min(6, wd.length); k++) { const w = wd.splice(Math.floor(Math.random() * wd.length), 1)[0]; cand.push({ word: w, fr: w.en, de: "" }); }
    if (task && cand.length > 1) { const k = cand.findIndex(c => c.fr === task.fr); if (k >= 0) cand.splice(k, 1); }
    const box = $("#s-task");
    if (!cand.length) { box.hidden = false; box.innerHTML = `<div style="flex:1">Bau erst ein paar Häuser, dann gibt es Suchaufträge.</div><button class="s-btn" id="s-tx">✕</button>`; $("#s-tx").onclick = () => { box.hidden = true; }; task = null; return; }
    task = cand[Math.floor(Math.random() * cand.length)];
    const fr = SZ_("trouve", task.fr);
    box.hidden = false; box.innerHTML = `<div style="flex:1">🔎 ${esc(fr)}${task.de ? `<small>Finde ${esc(task.de)} und tipp darauf.</small>` : `<small>${task.word ? "Such das Haus mit diesem Wort-Schild und tipp darauf." : task.fern ? "Finde das Schild am berühmten Gebäude und tipp darauf." : "Finde das Wahrzeichen und tipp darauf."}</small>`}</div>${api.say ? `<button class="s-btn" id="s-tsay" aria-label="Anhören">🔊</button>` : ""}<button class="s-btn" id="s-tx" aria-label="Beenden">✕</button>`;
    if ($("#s-tsay")) $("#s-tsay").onclick = () => api.say(fr); api.say?.(fr);
    $("#s-tx").onclick = () => { box.hidden = true; task = null; };
  }
  function checkTask(i, mk) {
    if (!task) return false; const fq = fernAll.find(q => q.f === task.fern), hit = task.word ? i != null && owner[i] >= 0 && W.built[owner[i]].en === task.word.en : task.fern ? mk && mk.fern === task.fern : task.mk ? mk === task.mk : i != null && meta[i].shop === task.shop; if (!hit) return false;
    const x = fq ? fq.x : mk ? mk.x : meta[i].x, z = fq ? fq.z : mk ? mk.z : meta[i].z, y = fq ? fq.y : mk ? hAt(mk.x, mk.z) + 20 : meta[i].top + 3;
    burst(x, y, z, 120, "conf"); api.sound?.("up"); W.funde = (W.funde || 0) + 1; api.save();
    const msg = task.mk || task.fern || task.word ? SZ_("bravoVoila", task.fr) : SZ_("bravoCest", task.fr); api.say?.(msg);
    banner(msg, `${W.funde}. Fund · gleich kommt der nächste Auftrag`, 1800).then(() => { if (task) newTask(); }); return true; }
  // ---------- Wort am Haus (David 17.12.2026): nah trägt jedes eigene Haus sein französisches Wort als Ladenschild; antippen = vorlesen + Haus ----------
  const signs = new Map(), SIGN_N = lite ? 4 : small ? 7 : 10; let signT = 0;
  function stepSigns(dt) { if ((signT -= dt) > 0) return; signT = .4; const want = new Set();
    if (!inRoom && !tour && cam.dist < 330) { const list = []; for (let k = 0; k < built; k++) { const i = W.built[k].b, m = meta[i], d = Math.hypot(m.x - cam.tx, m.z - cam.tz); if (d < 170 && !(runde && runde.stops.some(s => s.id === W.built[k].id))) list.push([d, i]); }
      list.sort((a, b) => a[0] - b[0]).slice(0, SIGN_N).forEach(q => want.add(q[1])); }
    for (const [i, Lb] of signs) { const grau = (shownTier[i] ?? 1) === 0; if (!want.has(i)) { Lb.d.remove(); const j = labels.indexOf(Lb); if (j >= 0) labels.splice(j, 1); signs.delete(i); } else Lb.d.classList.toggle("grau", grau); }
    for (const i of want) if (!signs.has(i)) { const w = W.built[owner[i]], m = meta[i]; if (!w) continue;
      signs.set(i, label(w.en, m.x, m.top + 2.5, m.z, "wort" + ((shownTier[i] ?? 1) === 0 ? " grau" : ""), 0, () => { api.say?.(w.en); select(i); })); signs.get(i).wort = true; } }

  // ---------- Antworten statt antippen (David 17.12.2026): Leute fragen; Antwort laut (Mikrofon) oder antippen. Zählt im Karteikasten wie die Haus-Abfrage. ----------
  // Laut gesprochen zählt nur ein Treffer; was das Mikrofon falsch versteht, zählt nie als Fehler (man kann es noch einmal sagen oder tippen).
  const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
  const normFr = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/^\s*(le|la|les|l|un|une|des|du|de la)\s+/, "").replace(/\s+/g, " ").trim();
  function reviewWord(w, ok) { const i = w.b, t0 = tierOf(levelOf.get(w.id) ?? SIT), lv = api.review?.(w.id, ok), t1 = lv == null ? t0 : tierOf(lv); if (lv != null) levelOf.set(w.id, lv);
    if (t1 !== t0) { shownTier[i] = t1; W.tier[w.id] = t1; rebuild(); api.save(); } return { lv, t0, t1 }; }
  function askSheet(w, fr2de) {
    const q = fr2de ? `« ${w.en} », c'est quoi ?` : `Comment dit-on « ${w.de} » ?`, key = fr2de ? "de" : "en", sol = w[key];
    const pool = [...new Set(W.built.slice(0, built).filter(b => b.id !== w.id && b[key] !== sol).map(b => b[key]))]; for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const opts = [sol, ...pool.slice(0, 3)].sort(() => Math.random() - .5), mic = SRC && !fr2de;
    sheet(`<div class="s-h">${fr2de ? "Jemand fragt dich, was das heißt:" : "Jemand fragt dich. Sag es laut oder tipp:"}</div><div class="s-en" style="font-size:22px">${esc(q)}</div>
      ${mic ? `<div class="s-pills"><button class="s-btn s-act red" id="s-mic">🎤 Laut antworten</button>${api.say ? `<button class="s-btn s-act" id="s-asay">🔊</button>` : ""}</div>` : api.say ? `<div class="s-pills"><button class="s-btn s-act" id="s-asay">🔊 Noch mal</button></div>` : ""}
      <div class="s-quiz">${opts.map((o, k) => `<button class="s-btn" data-k="${k}">${esc(o)}</button>`).join("")}</div><div class="s-how" id="s-qres" hidden></div>`);
    api.say?.(q); if ($("#s-asay")) $("#s-asay").onclick = () => api.say(q);
    let fertig = false;
    const done = (ok, gesagt) => { if (fertig) return; fertig = true; el.querySelectorAll("#s-sheet .s-quiz .s-btn").forEach(x => { x.disabled = true; if (opts[+x.dataset.k] === sol) x.classList.add("ok"); }); if ($("#s-mic")) $("#s-mic").disabled = true;
      const { lv } = reviewWord(w, ok); W.antw = (W.antw || 0) + (ok ? 1 : 0); api.save();
      api.sound?.(ok ? "good" : "bad"); api.say?.(ok ? SZ_("oui", w.en) : w.en); if (ok) { const m = meta[w.b]; burst(m.x, m.top + 3, m.z, 60, "conf"); }
      const r = $("#s-qres"); r.hidden = false; r.innerHTML = ok ? `${gesagt ? "Super ausgesprochen! " : "Richtig! "}${esc(w.en)} = ${esc(w.de)}${lv != null ? ` · Fach ${lv}` : ""}` : `„${esc(w.de)}“ heißt <b>${esc(w.en)}</b>.`; };
    el.querySelectorAll("#s-sheet .s-quiz .s-btn").forEach(b => b.onclick = () => { const ok = opts[+b.dataset.k] === sol; if (!ok) b.classList.add("no"); done(ok, false); });
    if ($("#s-mic")) $("#s-mic").onclick = () => { const btn = $("#s-mic"), r = $("#s-qres"); let rec; try { rec = new SRC(); } catch (e) { btn.hidden = true; return; }
      rec.lang = city.sprache || "fr-FR"; rec.maxAlternatives = 5; rec.interimResults = false; btn.textContent = "🎤 Ich höre zu …";
      rec.onresult = e => { const alts = [...e.results[0]].map(a => a.transcript), want = normFr(sol), hit = alts.some(a => { const n = normFr(a); return n === want || (" " + n + " ").includes(" " + want + " "); });
        if (hit) done(true, true); else { r.hidden = false; r.innerHTML = `Ich habe „${esc(alts[0] || "")}“ verstanden. Sag es noch einmal oder tipp die Antwort.`; } };
      rec.onerror = () => { r.hidden = false; r.textContent = "Das Mikrofon hat nichts gehört. Tipp einfach die Antwort an."; };
      rec.onend = () => { if (!fertig) btn.textContent = "🎤 Noch mal sagen"; };
      try { rec.start(); } catch (e) { btn.textContent = "🎤 Laut antworten"; } };
  }

  // ---------- Reparatur-Spaziergang (David 17.12.2026): graue Häuser der Reihe nach auf einem kurzen Weg retten ----------
  let walk = null, fixT = 0;
  function stepFix(dt) { if ((fixT -= dt) > 0) return; fixT = 1; const b = $("#s-fix"); if (!b) return;
    let n = 0; for (let k = 0; k < built; k++) if ((shownTier[W.built[k].b] ?? 1) === 0) n++;
    b.hidden = !n || !!walk || tour || W.built.length < 4; if (!b.hidden) b.textContent = `🛠️ ${n} ${n === 1 ? "graues Haus" : "graue Häuser"} retten`; }
  function startWalk() { const grey = []; for (let k = 0; k < built; k++) { const i = W.built[k].b; if ((shownTier[i] ?? 1) === 0) grey.push(i); } if (!grey.length) return;
    // kurzer Weg: immer zum nächsten grauen Haus (höchstens 10 auf einmal)
    const list = []; let x = cam.tx, z = cam.tz; while (grey.length && list.length < 10) { let bi = 0, bd = 1e9; grey.forEach((i, k) => { const d = Math.hypot(meta[i].x - x, meta[i].z - z); if (d < bd) { bd = d; bi = k; } }); const i = grey.splice(bi, 1)[0]; list.push(i); x = meta[i].x; z = meta[i].z; }
    walk = { list, k: 0, ok: 0 }; $("#s-fix").hidden = true; walkNext(); }
  function walkNext() { if (!walk) return; if (walk.k >= walk.list.length) { const w0 = walk; walk = null; hideSheet();
      w0.list.forEach(i => { if ((shownTier[i] ?? 1) > 0) burst(meta[i].x, meta[i].top + 3, meta[i].z, 50, "conf"); });
      api.say?.(w0.ok === w0.list.length ? SAETZE.toutBrille : SAETZE.bienJoue); banner(w0.ok === w0.list.length ? "Tout brille ! Alles leuchtet wieder" : `${w0.ok} von ${w0.list.length} gerettet`, w0.ok === w0.list.length ? "Deine Straße strahlt" : "Die grauen kommen beim nächsten Spaziergang dran", 2600); return; }
    const i = walk.list[walk.k++]; select(i, false); quizHouse(i); }

  // Haus antippen → „Abfrage“: Wie heißt das deutsche Wort auf Französisch? 4 Antworten aus den eigenen Häusern.
  // Ist das Wort fällig, zählt die Antwort im Karteikasten (api.review); ein graues Haus strahlt nach der richtigen Antwort wieder.
  function quizHouse(i) {
    const w = W.built[owner[i]], m = meta[i], pool = [...new Set(W.built.filter(b => b.id !== w.id && b.en !== w.en).map(b => b.en))];
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const opts = [w.en, ...pool.slice(0, 3)].sort(() => Math.random() - .5);
    sheet(`<div class="s-h">Wie heißt das auf Französisch?</div><div class="s-en" style="font-size:24px">${esc(w.de)}</div><div class="s-quiz">${opts.map((o, k) => `<button class="s-btn" data-k="${k}">${esc(o)}</button>`).join("")}</div><div class="s-how" id="s-qres" hidden></div>`);
    el.querySelectorAll("#s-sheet .s-quiz .s-btn").forEach(b => b.onclick = () => {
      const ok = opts[+b.dataset.k] === w.en; el.querySelectorAll("#s-sheet .s-quiz .s-btn").forEach(x => { x.disabled = true; if (opts[+x.dataset.k] === w.en) x.classList.add("ok"); }); if (!ok) b.classList.add("no");
      const t0 = tierOf(levelOf.get(w.id) ?? SIT), lv = api.review?.(w.id, ok), t1 = lv == null ? t0 : tierOf(lv); if (lv != null) levelOf.set(w.id, lv);
      api.say?.(w.en); api.sound?.(ok ? "good" : "bad");
      if (ok) burst(m.x, m.top + 3, m.z, 70, "conf");
      if (t1 !== t0) { shownTier[i] = t1; W.tier[w.id] = t1; rebuild(); api.save(); }
      const r = $("#s-qres"); r.hidden = false;
      r.innerHTML = ok ? (t1 > t0 ? (t0 === 0 ? "Richtig! Das Haus strahlt wieder." : `Richtig! „${esc(w.en)}“ ist jetzt in Fach ${lv}.`) : lv != null && lv !== undefined && t1 === t0 && t0 < 3 ? `Richtig! Jetzt in Fach ${lv}.` : "Richtig!")
        : `„${esc(w.de)}“ heißt <b>${esc(w.en)}</b>.${t1 < t0 ? " Das Haus wird grau, bis das Wort wieder sitzt." : ""}`;
      if (walk) walk.ok += ok ? 1 : 0;
      r.insertAdjacentHTML("beforeend", ` <button class="s-btn" id="s-qnext" style="margin-left:6px">${walk ? (walk.k < walk.list.length ? `Weiter (${walk.k + 1} von ${walk.list.length}) →` : "Fertig ✓") : "Nächstes Haus →"}</button>`);
      $("#s-qnext").onclick = () => { if (walk) return walkNext(); const ids = []; for (let k = 0; k < built; k++) if (W.built[k].b !== i) ids.push(W.built[k].b); const grey = ids.filter(b => (shownTier[b] ?? 1) === 0), list = grey.length ? grey : ids; if (!list.length) return hideSheet(); const n = list[Math.floor(Math.random() * list.length)]; select(n, false); quizHouse(n); };
    });
  }
  function markSheet(mk, quiet) {
    if (!quiet && checkTask(null, mk)) return;
    if (!quiet && KIRCHE.has(mk.type) && markDone(mk)) { audioStart(); peal(3); }
    if (!quiet && mk.d <= shownD) { api.sound?.("tap"); flyTo(mk.x, hAt(mk.x, mk.z) + 12, mk.z, (VIEWD[mk.type] || 90), 1.05, undefined, 1.6); }
    const bs = sites.find(q => q.mk === mk && !q.finished && q.g.visible && q.o.visible && markOn(mk)), on = !bs && markOn(mk) && W.mk.includes(mk.name), left = mk.at + 1 - builtIn(mk.d), txt = (city.wahrzeichen || {})[mk.name] || "";
    sheet(`<div class="s-en" style="font-size:26px">${on ? "★" : "🔒"} ${esc(mk.name)}</div><div class="s-de">${on ? esc(txt) : bs ? `🏗️ Wird gerade gebaut: ${Math.round(bs.p * 100)} %, Bauphase ${phaseOf(bs, bs.p) + 1} von ${bs.hasT ? 4 : 3}: ${PHASEN_OF(bs)[phaseOf(bs, bs.p)]}. Noch ${steineTxt(steineOffen(mk))} 🧩, dann ist es fertig. Bausteine bekommst du im Grammatik-Kasten: Was du richtig kannst und behältst, baut hier weiter.</div><div class="s-h">Wörter der Baustelle</div><div class="s-pills">${BAU_WORTE.map(([f, d], i) => `<button class="s-btn s-bw" data-i="${i}">${api.say ? "🔊 " : ""}<b>${esc(f)}</b>&nbsp;· ${esc(d)}</button>`).join("")}</div><div>` : mk.d > shownD ? `Liegt noch im Nebel über ${esc(DIST[mk.d][0])}. Schaff eine Unit, dann lichtet er sich.` : `Erscheint, wenn in ${esc(DIST[mk.d][0])} noch ${left} ${left === 1 ? "Wort sitzt" : "Wörter sitzen"} (ab Fach ${SIT}).`}</div>${on && (city.steckbriefe || {})[mk.name] ? `<div class="s-pills"><button class="s-btn s-act" id="s-more">ℹ️ Mehr Informationen</button></div>` : ""}`);
    if ($("#s-more")) $("#s-more").onclick = () => infoSheet(mk);
    if (on && (city.feier || {})[mk.name] && !tour) { const b = document.createElement("div"); b.className = "s-pills"; b.innerHTML = `<button class="s-btn s-act" id="s-fest">🎉 Eröffnung feiern</button>`; $("#s-sheet").append(b); $("#s-fest").onclick = async () => { hideSheet(); skip = false; const o = marks.find(q => q.userData.mk === mk); await flyTo(mk.x, hAt(mk.x, mk.z) + 15, mk.z, (VIEWD[mk.type] || 90) + 20, 1.05, undefined, .8); feier(o); }; }
    el.querySelectorAll("#s-sheet .s-bw").forEach(x => x.onclick = () => api.say?.(BAU_WORTE[+x.dataset.i][0]));
  }
  function infoSheet(mk) {
    const b = city.steckbriefe[mk.name]; api.sound?.("tap");
    sheet(`<div class="s-en" style="font-size:24px">★ ${esc(mk.name)}</div>
      <table class="s-fact">${(b.fakten || []).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
      ${(b.wusstest || []).length ? `<div class="s-h">Wusstest du?</div><ul class="s-list">${b.wusstest.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      ${(b.woerter || []).length ? `<div class="s-h">Wörter dazu</div><div class="s-pills">${b.woerter.map(([f, d], i) => `<button class="s-btn s-w" data-i="${i}">${api.say ? "🔊 " : ""}<b>${esc(f)}</b>&nbsp;· ${esc(d)}</button>`).join("")}</div>` : ""}
      <div class="s-pills"><button class="s-btn" id="s-back">← Zurück</button></div>`);
    el.querySelectorAll("#s-sheet .s-w").forEach(x => x.onclick = () => api.say?.(b.woerter[+x.dataset.i][0]));
    $("#s-back").onclick = () => markSheet(mk, true);
  }
  function showLot(i) {
    const m = meta[i], left = upcoming().indexOf(i) + 1;
    sheet(`<div class="s-en" style="font-size:24px">${m.d > shownD ? "Im Nebel" : weissSteht(i) ? "Noch ohne Farbe" : "Bauplatz"}</div><div class="s-de">${m.d > shownD ? `Das Viertel ${esc(DIST[m.d][0])} liegt noch im Nebel. Jede Unit, die du schaffst (8 von 10 Wörtern ab Fach ${SIT}), öffnet ein neues Viertel.`
      : left > 0 ? `${weissSteht(i) ? "Dieses Haus bekommt Farbe" : "Hier wird gebaut"}, wenn noch ${left} ${left === 1 ? "Wort sitzt" : "Wörter sitzen"} (ab Fach ${SIT}).` : weissSteht(i) ? "Dieses Haus bekommt später Farbe." : "Hier wird später gebaut."}</div>`);
  }
  function sheet(html) { $("#s-sheet").innerHTML = `<button class="s-btn s-x" aria-label="Schließen">✕</button>` + html; $("#s-sheet").classList.add("on"); $("#s-bottom").style.visibility = "hidden"; $("#s-sheet .s-x").onclick = hideSheet; }
  // Postkarte (David 23.12.): Bild vom eigenen Blick mit einem Gruß in der Fremdsprache. Entsteht auf dem Gerät und bleibt dort: nur Speichern, nichts wird verschickt.
  let postNr = 0;
  function postkarte() {
    const K = city.karte, n = W.built.length, gr = [...K.gruss, ...(K.ort[tKey] ? [K.ort[tKey]] : [])], [gF, gD] = gr[postNr % gr.length], hs = n > 1 ? K.haeuser[0] : n ? K.haeuser[1] : null, hF = hs ? hs[0].replace("{n}", n) : "", hD = hs ? hs[1].replace("{n}", n) : "";
    const c = document.createElement("canvas"), B = 1080, H = 1350, RH = 990, R = 36; c.width = B; c.height = H; const g = c.getContext("2d"), q = renderer.domElement, font = getComputedStyle(el).fontFamily;
    renderer.render(scene, camera); g.fillStyle = "#FFFDF6"; g.fillRect(0, 0, B, H);
    const bw = B - 2 * R, bh = RH - R, k = Math.max(bw / q.width, bh / q.height), sw = bw / k, sh = bh / k; g.fillStyle = himmel(g, el, bh); g.save(); g.translate(R, R); g.fillRect(0, 0, bw, bh); g.drawImage(q, (q.width - sw) / 2, (q.height - sh) * .42, sw, sh, 0, 0, bw, bh); g.restore();
    const text = (t, x, y, px, max, farbe, fett = "800") => { g.font = `${fett} ${px}px ${font}`; while (px > 20 && g.measureText(t).width > max) g.font = `${fett} ${--px}px ${font}`; g.fillStyle = farbe; g.fillText(t, x, y); };
    g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 16; g.textAlign = "center"; text(gF, B / 2, 140, 84, bw - 60, "#FFFFFF"); g.shadowBlur = 0; g.shadowColor = "transparent"; g.textAlign = "left";
    text(gD, 60, 1070, 38, 740, "#5B6472", "600"); if (hF) { text(hF, 60, 1150, 46, 740, "#1A1D26"); text(hD, 60, 1204, 32, 740, "#5B6472", "600"); }
    g.strokeStyle = city.farbe || "#1C3F94"; g.lineWidth = 5; g.setLineDash([12, 8]); g.strokeRect(850, 1025, 180, 215); g.setLineDash([]); g.textAlign = "center"; g.font = `90px ${font}`; g.fillStyle = "#1A1D26"; g.fillText("⭐", 940, 1140); text(city.stadt, 940, 1205, 36, 160, city.farbe || "#1C3F94");
    g.textAlign = "left"; text("Karte: © OpenStreetMap-Mitwirkende · Vokabelkasten", 60, 1310, 24, 960, "#7A828E", "600");
    c.toBlob(b => { if (!b || !alive) return; const u = URL.createObjectURL(b); setTimeout(() => URL.revokeObjectURL(u), 300e3);
      sheet(`<div class="s-en" style="font-size:22px">📮 Deine Postkarte</div><img class="s-karte" alt="${esc(gF)} ${esc(hF)}" src="${u}"><div class="s-pills">${api.say ? `<button class="s-btn s-act" id="s-psay">🔊 Anhören</button>` : ""}<button class="s-btn" id="s-pneu">Anderer Gruß</button><a class="s-btn" id="s-pab" style="text-decoration:none" download="postkarte-${tKey}.jpg" href="${u}">⬇️ Speichern</a></div>`);
      if ($("#s-psay")) $("#s-psay").onclick = () => sprichAlle([[gF], ...(hF ? [[hF]] : [])]); $("#s-pneu").onclick = () => { postNr++; postkarte(); }; }, "image/jpeg", .88);
  }
  if ($("#s-post")) $("#s-post").onclick = () => { api.sound?.("tap"); postkarte(); };
  function hideSheet() { $("#s-sheet").classList.remove("on"); $("#s-bottom").style.visibility = ""; }
  if ($("#s-src")) $("#s-src").onclick = e => { e.preventDefault(); sheet(`<div class="s-en" style="font-size:22px">Quellen</div><div class="s-how">Karte: © OpenStreetMap-Mitwirkende, ODbL 1.0.<br>${Object.entries(city.modelle || {}).map(([n, md]) => `${esc(n)}: ${esc(md.quelle)}<br>`).join("")}${(city.quellen || []).map(q => esc(q) + "<br>").join("")}Wetter: MET Norway (api.met.no), CC BY 4.0.<br>3D-Grafik: three.js (MIT).</div>`); };
  const pplBtn = () => { $("#s-ppl").style.opacity = showPeople ? "" : ".45"; $("#s-ppl").setAttribute("aria-pressed", showPeople ? "true" : "false"); }; pplBtn();
  $("#s-find").onclick = () => { hideSheet(); newTask(); };
  $("#s-fix").onclick = () => { hideSheet(); startWalk(); };
  $("#s-ppl").onclick = () => { showPeople = !showPeople; for (const k in ppl) ppl[k].visible = showPeople; for (const k in tx) tx[k].visible = showPeople; pplBtn();
    try { localStorage.setItem("vokabelkasten.welt.menschen", showPeople ? "1" : "0"); } catch (e) {} };
  // Aussehen „Modell + Licht“ (nur auf diesem Gerät, Spielstand unverändert): Paris weiß wie ein Architektenmodell, jedes gebaute Wort färbt seine Umgebung,
  // fertige Wahrzeichen sind bunt und nachts von Scheinwerfern angestrahlt. Bauen bei richtigen Wörtern bleibt genau wie bisher.
  const lookBtn = () => { $("#s-look").style.opacity = modellLook ? "" : ".45"; $("#s-look").setAttribute("aria-pressed", modellLook ? "true" : "false"); };
  $("#s-look").onclick = () => { modellAn(!modellLook); try { localStorage.setItem("vokabelkasten.welt.look", modellLook ? "modell" : "normal"); } catch (e) {}
    banner(modellLook ? "Modell + Licht" : "Normale Farben", modellLook ? "Deine Wörter bringen die Farbe" : "", 1600); };
  $("#s-home").onclick = () => { hideSheet(); cam.frei = false; flyTo(overviewTarget().x, 15, overviewTarget().z, overviewDist(), .95, undefined, 1.4); };
  // api.teile + api.switchTeil (optional): Sprung in einen anderen Stadtteil, z. B. [{ key: "cite", name: "Île de la Cité" }]
  const others = api.switchTeil && api.teile ? api.teile().filter(t => t.name !== data.name) : [];
  $("#s-dist").onclick = () => {
    if (tour) return;
    const best = units.filter(u => !u.done).sort((a, b) => b.pct - a.pct)[0];
    sheet(`<div class="s-en" style="font-size:24px">Viertel von ${esc(data.name)}</div><div class="s-pills">${DIST.map(([n], d) => `<button class="s-btn" data-d="${d}" style="min-height:38px;${d > shownD ? "opacity:.6" : ""}">${d > shownD ? "☁️" : "📍"} ${esc(n)}${d <= shownD ? ` · ${builtIn(d)}/${order[d].length}` : ""}</button>`).join("")}</div>
      <div class="s-how">${shownD < DIST.length - 1 ? `Schaff eine Unit (8 von 10 Wörtern ab Fach ${SIT}), dann lichtet sich der Nebel über ${esc(DIST[shownD + 1][0])}.${best ? ` Am weitesten ist „${esc(best.name)}“ mit ${Math.round(best.pct * 100)} %.` : ""}` : esc(T_.alleOffen || "Alle Viertel sind offen.")}</div>${others.length ? `<div class="s-en" style="font-size:20px;margin-top:10px">Andere Stadtteile</div><div class="s-pills">${others.map(t => `<button class="s-btn" data-t="${esc(t.key)}" style="min-height:38px">🧭 ${esc(t.name)}</button>`).join("")}</div>` : ""}`);
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { hideSheet(); close(true); api.switchTeil(b.dataset.t); });
    el.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { const [, x, z] = DIST[+b.dataset.d]; hideSheet(); flyTo(x, 15, z, 420, .9, undefined, 1.6); });
  };

  // ---------- Tageszeit ----------
  let hourOverride = null, NIGHT = 0;
  // Abends gehen die Lichter nacheinander an, morgens umgekehrt aus: erst Läden und einzelne Fenster, dann Laternen, dann Wahrzeichen, zuletzt der Eiffelturm. Bei voller Nacht ist alles wie vorher
  const ab = (a, b) => { const t = clamp((NIGHT - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Sonne am Himmel: Scheibe, Schein und Glühen über dem Horizont, dort, wo die Sonne für Ort, Tag und Uhrzeit wirklich steht (sunPos).
  // Eine einzige Fläche hinter allem (Tiefe ganz hinten), Häuser und Hügel verdecken sie. Die Scheibe ist etwas größer als in echt, sonst wäre sie auf dem Handy nur ein Punkt.
  const sonne = new THREE.Mesh(new THREE.PlaneGeometry(9000, 5600), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uDir: { value: new THREE.Vector3(0, 1, 0) }, uScheibe: { value: C("#fff") }, uSchein: { value: C("#fff") }, uKlar: { value: 1 }, uGlut: { value: 0 }, uHor: { value: C("#fff") } },
    vertexShader: `uniform vec3 uDir; varying vec3 vR; void main() { vec3 r = normalize(cross(uDir, vec3(0., 1., 0.))), u = cross(r, uDir); vR = uDir * 3000. + r * position.x + u * position.y;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vR, 1.); gl_Position.z = gl_Position.w * .99999; }`,
    fragmentShader: `uniform vec3 uDir, uScheibe, uSchein, uHor; uniform float uKlar, uGlut; varying vec3 vR;
      void main() { vec3 v = normalize(vR); float w = acos(clamp(dot(v, uDir), -1., 1.)) * 57.2958, h = asin(v.y) * 57.2958;
        float quer = length(normalize(v.xz) - normalize(uDir.xz)) * 57.2958;
        /* von oben gesehen liegt die Ferne tiefer als 0°: weich im Dunst versinken statt gerade abgeschnitten */ float scheibe = (1. - smoothstep(.95, 1.1, w)) * smoothstep(-1.7, .5, h) * min(1., uKlar * 1.25);
        float schein = (.75 * exp(-w * w / 5.) + .34 * exp(-w / 7.)) * uKlar;
        float glut = uGlut * exp(-max(h, 0.) / 6.5) * exp(-quer * quer / 1300.) * .85;
        float rand = 1. - smoothstep(30., 42., w), a = clamp(1. - (1. - schein) * (1. - glut), 0., 1.) * rand;
        vec3 f = mix(uSchein, uScheibe, clamp(schein * .8, 0., 1.)); a = max(a, scheibe); f = mix(f, uScheibe, scheibe);
        float saum = exp(-max(h, 0.) / 1.6) * rand * (1. - scheibe) * .9; f = mix(f, uHor, saum); a = max(a, saum);   // am Horizont in die Farbe der Ferne auslaufen, sonst eine harte Kante
        gl_FragColor = vec4(f, a); }` }));
  sonne.frustumCulled = false; sonne.renderOrder = -5; scene.add(sonne);
  // Mond: gleiche Bauart. Welche Seite hell ist, ergibt sich aus der Richtung zur Sonne, so stimmen Form und Neigung der Sichel von selbst
  const mond = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uDir: { value: new THREE.Vector3(0, 1, 0) }, uSonne: { value: new THREE.Vector3(1, 0, 0) }, uFarbe: { value: C("#fff") }, uKlar: { value: 1 }, uHof: { value: 0 } },
    vertexShader: `uniform vec3 uDir; varying vec3 vR, vQ, vO; varying vec2 vP; void main() { vec3 r = normalize(cross(uDir, vec3(0., 1., 0.))), u = cross(r, uDir); vQ = r; vO = u; vP = position.xy / 3000. * 57.2958; vR = uDir * 3000. + r * position.x + u * position.y;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vR, 1.); gl_Position.z = gl_Position.w * .99999; }`,
    fragmentShader: `uniform vec3 uDir, uSonne, uFarbe; uniform float uKlar, uHof; varying vec3 vR, vQ, vO; varying vec2 vP;
      float fleck(vec2 p, vec2 m, float g) { return 1. - smoothstep(g * .5, g, length(p - m)); }
      void main() { vec2 p = vP / 1.05; float w = length(p), h = asin(normalize(vR).y) * 57.2958, tief = sqrt(max(0., 1. - w * w));
        vec3 n = vQ * p.x + vO * p.y - uDir * tief; float licht = smoothstep(-.06, .12, dot(n, uSonne));
        float meer = max(max(max(fleck(p, vec2(-.3, .42), .36), .8 * fleck(p, vec2(-.6, .05), .42)), max(fleck(p, vec2(.2, .4), .26), fleck(p, vec2(.36, .14), .3))), max(max(fleck(p, vec2(.66, .26), .17), .8 * fleck(p, vec2(.62, -.06), .24)), .7 * fleck(p, vec2(-.22, -.34), .3)));   // die dunklen Meere, ungefähr wie am echten Vollmond
        float scheibe = (1. - smoothstep(.93, 1.03, w)) * licht, hof = uHof * (.34 * exp(-w * w / 6.) + .16 * exp(-w / 2.6)) * (1. - smoothstep(5., 8., w)), ueber = smoothstep(-1.7, .5, h);
        float a = max(scheibe, hof) * uKlar * ueber; gl_FragColor = vec4(uFarbe * (1. - .13 * meer * scheibe), a); }` }));
  mond.frustumCulled = false; mond.renderOrder = -4; scene.add(mond);
  const himmelsRichtung = (v, q) => { const r = Math.PI / 180; return v.set(Math.sin(q.az * r) * Math.cos(q.alt * r), Math.sin(q.alt * r), -Math.cos(q.az * r) * Math.cos(q.alt * r)); };
  function mondSetzen(m, s) { const u = mond.material.uniforms, k = (SONNKLAR[WETTER.art] || 0) * lerp(.4, 1, clamp((4 - s.alt) / 10, 0, 1)); mond.visible = k > 0 && m.alt > -1.5 && m.hell > .015; if (!mond.visible) return;
    himmelsRichtung(u.uDir.value, m); himmelsRichtung(u.uSonne.value, s); roh(u.uFarbe.value, "#F7F3E4").lerp(roh(_c2, "#FFC98A"), clamp((9 - m.alt) / 10, 0, 1) * .8); u.uKlar.value = k; u.uHof.value = NIGHT * m.hell; }
  const SONNKLAR = { klar: 1, wolkig: .7, dunstig: .45 }, roh = (c, hex) => c.setStyle(hex, THREE.LinearSRGBColorSpace);   // Farben gehen ungewandelt aufs Bild
  const _c2 = new THREE.Color();
  function sonneSetzen(s) { const u = sonne.material.uniforms, r = Math.PI / 180, klar = SONNKLAR[WETTER.art] || 0, tief = clamp((14 - s.alt) / 13, 0, 1);
    // Licht: bei tiefer Sonne golden, die Schattenseite kühler. Um den Wechsel zum Mondlicht (-4 Grad) herum wird es sanft schwach, sonst springen die Schatten
    const gold = klar * clamp((13 - s.alt) / 9, 0, 1) * clamp((s.alt + 3) / 4, 0, 1); sun.color.lerp(C("#FF9A48"), gold * .55); sun.intensity *= (1 + .75 * gold) * clamp(Math.abs(s.alt + 4) / 3, 0, 1);
    hemi.color.lerp(C("#9FB0E0"), gold * .35); hemi.intensity *= 1 - .18 * gold;
    const rosa = klar * clamp((9 - s.alt) / 7, 0, 1) * clamp((s.alt + 8) / 6, 0, 1); HI.uHell.value.lerp(C("#FF9C86"), rosa * .7); HI.uDunkel.value.lerp(C("#9A5F86"), rosa * .55);
    SOW.uSoF.value.copy(C("#FFB45E")).lerp(C("#FF6A3A"), clamp((3 - s.alt) / 5, 0, 1)).multiplyScalar(klar * clamp((22 - s.alt) / 14, 0, 1) * clamp((s.alt + 3) / 4, 0, 1) * 1.1); SOW.uSoD.value.set(Math.sin(s.az * r), 0, -Math.cos(s.az * r));
    sonne.visible = klar > 0 && s.alt > -9; if (!sonne.visible) return;
    u.uDir.value.set(Math.sin(s.az * r) * Math.cos(s.alt * r), Math.sin(s.alt * r), -Math.cos(s.az * r) * Math.cos(s.alt * r));
    roh(u.uScheibe.value, "#FFFBEA").lerp(roh(_c2, "#FFF0BE"), Math.min(1, tief * 1.4)).lerp(roh(_c2, "#FFC27A"), clamp((2 - s.alt) / 3, 0, 1));
    roh(u.uSchein.value, "#FFF6DC").lerp(roh(_c2, "#FFB562"), tief).lerp(roh(_c2, "#F2603E"), clamp((2 - s.alt) / 5, 0, 1));
    { const q = scene.fog.color.getRGB({}, THREE.SRGBColorSpace); u.uHor.value.setRGB(q.r, q.g, q.b, THREE.LinearSRGBColorSpace); }
    u.uKlar.value = klar * clamp((s.alt + 2.5) / 3, 0, 1); u.uGlut.value = klar * tief * clamp((s.alt + 9) / 8, 0, 1); }
  // Aufgang und Untergang heute (Stunden der Geräte-Uhr): Sonnenrand am Horizont
  function sonnenZeiten() { const d = new Date(); d.setHours(0, 0, 0, 0); const t0 = d.getTime(), a = m => sunPos(t0 + m * 6e4, LAT, LON).alt > -.833; let auf = null, unter = null, v = a(0);
    for (let m = 1; m <= 1440; m++) { const n = a(m); if (n && !v) auf = m / 60; if (!n && v) unter = m / 60; v = n; } return { auf, unter }; }
  const uhrzeit = h => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  // Sonnenaufgang oder -untergang ansehen: Das höchste fertige Wahrzeichen steht vor der Sonne, die Kamera wandert mit ihr mit, die Uhr läuft etwa eine Stunde in 16 Sekunden.
  // Knöpfe und Schilder sind so lange weg (Klasse schau), Tippen beendet es
  let sonnenlauf = null, schauUhr = 0, pano = false;
  const schauAus = () => { clearTimeout(schauUhr); if (sonnenlauf) { try { speechSynthesis.cancel(); } catch (e) {} } sonnenlauf = null; pano = false; el.classList.remove("schau"); };
  const sonnenAz = h => { const d = new Date(); d.setHours(0, 0, 0, 0); return sunPos(d.getTime() + h * 36e5, LAT, LON).az; };
  function aussicht() { const o = marks.filter(m => !m.userData.leer && markDone(m.userData.mk) && m.userData.mk.type !== "label" && (m.userData.top || 0) >= 9).sort((a, b) => b.userData.top - a.userData.top)[0];
    if (!o) { const u = overviewTarget(); return { x: u.x, y: hAt(u.x, u.z) + 45, z: u.z, dist: 420, pol: 1.42 }; }
    const { x, z } = o.position, top = o.userData.top, boden = hAt(x, z), y = boden + Math.max(14, top * .5), dist = clamp(top * 3 + 110, 190, 520), hoch = Math.max(y + dist * .05, boden + 36);   // über den Dächern, sonst steht ein Haus im Bild
    return { x, y, z, dist, pol: Math.acos((hoch - y) / dist) }; }
  // Wann heute der Mond tief über der Stadt steht, während es dunkel ist: erst abends beim Aufgehen, sonst beim Untergehen
  const MONDN = m => m.hell > .96 ? ["🌕", "Vollmond"] : m.hell > .6 ? [m.zu ? "🌔" : "🌖", m.zu ? "zunehmender Mond" : "abnehmender Mond"] : m.hell > .4 ? [m.zu ? "🌓" : "🌗", "Halbmond"] : [m.zu ? "🌒" : "🌘", "Mondsichel"];
  function mondZeit() { const d = new Date(); d.setHours(0, 0, 0, 0); const t0 = d.getTime(), at = h => mondPos(t0 + h * 36e5, LAT, LON), dunkel = h => sunPos(t0 + h * 36e5, LAT, LON).alt < -5; let gut = null;
    for (let k = 0; k < 24 * 12 - 10; k++) { const h = k / 12, m = at(h); if (m.hell < .04 || !dunkel(h) || !dunkel(h + .7)) continue; const auf = at(h + .1).alt > m.alt;
      if (auf ? m.alt > 1 && m.alt < 6 : m.alt > 6 && m.alt < 11) { if (h > 12) return { von: h, auf, m }; gut = gut || { von: h, auf, m }; } }
    return gut; }
  // was: "auf" oder "unter" (Sonne), "mond"
  function himmelAnsehen(was) { if (tour) return; const z = sonnenZeiten(), mz = was === "mond" ? mondZeit() : null, h = mz ? mz.von : z[was]; if (h == null) return;
    const von = mz ? h : h - .6, a = aussicht(), dreh = .075, t0 = new Date().setHours(0, 0, 0, 0), wo = x => mz ? mondPos(t0 + x * 36e5, LAT, LON).az : sonnenAz(x);   // etwas neben dem Wahrzeichen
    hourOverride = von; applyTime(); cam.frei = true; el.classList.add("schau"); clearTimeout(schauUhr); flyTo(a.x, a.y, a.z, a.dist, a.pol, -wo(von) * Math.PI / 180 + dreh, 1.8);
    const S = city.sonne?.[mz ? (mz.auf ? "mondAuf" : "mondUnter") : was] || [], sag = k => { if (S[k]) { banner(S[k][0], S[k][1], 3600); sprich(S[k][0], 0); } };
    const bis = von + (mz ? .7 : was === "auf" ? 1.05 : 1.35); sonnenlauf = { von, h: von, bis, warte: 1.9, takt: 0, dreh, wo, sag, zwei: false, tempo: (bis - von) / (mz ? 14 : 20) };
    if (reduce) { sonnenlauf = null; hourOverride = mz ? von : h + (was === "auf" ? .25 : -.25); applyTime(); schauUhr = setTimeout(schauAus, 7000); } sag(0); }
  function sonnenlaufStep(dt) { const l = sonnenlauf; if (!l || fly || (l.warte -= dt) > 0) return; l.h = Math.min(l.h + dt * l.tempo, l.bis); l.takt += dt;
    cam.az = -l.wo(l.h) * Math.PI / 180 + l.dreh; placeCam(); if (!l.zwei && l.h > lerp(l.von, l.bis, .8)) { l.zwei = true; l.sag(1); }
    if (l.takt < .06 && l.h < l.bis) return; l.takt = 0; hourOverride = l.h; applyTime(); if (l.h >= l.bis) { sonnenlauf = null; schauUhr = setTimeout(schauAus, 6000); } }
  // Panorama (David 24.12.): Horizont im unteren Drittel, darüber viel Himmel. Blick zur Sonne, nachts zum Mond, sonst wie bisher; bleibt bis zum Tippen und lässt sich drehen und zoomen
  function panorama() { if (tour) return; const d = new Date(), h = hourOverride ?? d.getHours() + d.getMinutes() / 60; d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    const a = aussicht(), s = sunPos(d.getTime(), LAT, LON), m = mondPos(d.getTime(), LAT, LON), ziel = s.alt > -5 && s.alt < 34 ? s : s.alt <= -5 && m.alt > 0 && m.alt < 34 && m.hell > .04 ? m : null, hell = (SONNKLAR[WETTER.art] || 0) > 0;
    const dist = clamp(a.dist * 1.7, 520, 900), pol = 1.45, neig = Math.PI / 2 - pol; schauAus(); pano = true; cam.frei = true; el.classList.add("schau");
    flyTo(a.x, a.y, a.z, dist, pol, ziel && hell ? -ziel.az * Math.PI / 180 + .12 : undefined, 1.8, undefined, neig + .15); banner("Panorama", "Wische zum Umsehen, tippe zum Beenden", 3200); }
  function applyTime() {
    const d = new Date(), h = hourOverride ?? d.getHours() + d.getMinutes() / 60;
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    const s = sunPos(d.getTime(), LAT, LON), mo = mondPos(d.getTime(), LAT, LON), sky = skyAt(s.alt), r = Math.PI / 180, vomMond = mo.alt > 0 && mo.hell > .25;   // nachts kommt das Licht vom echten Mond, sonst wie bisher von gegenüber der Sonne
    const alt = s.alt > -4 ? Math.max(4.5, s.alt) : vomMond ? Math.max(14, mo.alt) : 35, az = s.alt > -4 ? s.az : vomMond ? mo.az : s.az + 180;
    sun.userData.dir = new THREE.Vector3(Math.sin(az * r) * Math.cos(alt * r), Math.sin(alt * r), -Math.cos(az * r) * Math.cos(alt * r));
    sun.color.copy(sky.sun); sun.intensity = sky.sunI; hemi.color.copy(sky.hemi); hemi.groundColor.copy(sky.ground); hemi.intensity = sky.hemiI;
    NIGHT = sky.night; GLANZ.value = 1 - NIGHT; ABEND.value = NIGHT; wallMat.emissiveIntensity = wallMatF.emissiveIntensity = ab(0, .25) * 1.1; groundMat.emissiveIntensity = ab(0, .3) * 1.3; lamps.material.opacity = ab(.32, .42); stars.material.opacity = NIGHT * .9; headGlow.material.opacity = NIGHT * .9;
    car.lf.material.emissiveIntensity = NIGHT * 1.5; car.lr.material.emissiveIntensity = .3 + NIGHT; glowing.forEach(([m, k, spaet]) => m.emissiveIntensity = (m === lampHead ? ab(.32, .42) : spaet ? ab(.62, .72) : ab(.45, .62)) * k); photoMats.forEach(m => { m.emissiveIntensity = .7 - NIGHT * .35; m.emissive.set(NIGHT > .5 ? "#FFE2B0" : "#FFFFFF"); });
    if (eiffel) eiffel.iron.emissiveIntensity = ab(.62, .72) * .9; kach?.night(ab(0, .25)); if (xmas) xmas.material.opacity = ab(.28, .4);
    clouds.forEach(c => c && c.children.forEach(s => s.material.color.copy(sky.hemi).lerp(C("#fff"), 1 - NIGHT * .7)));
    wetterSetzen(d, h, sky); sonneSetzen(s); mondSetzen(mo, s);
    $("#s-hour").value = h; $("#s-clock").textContent = `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`; $("#s-now").hidden = hourOverride === null;
  }
  $("#s-sonne").onclick = () => { if (tour) return; const z = sonnenZeiten(), mz = mondZeit(), mn = mz && MONDN(mz.m), klar = (SONNKLAR[WETTER.art] || 0) > .6;
    sheet(`<div class="s-en" style="font-size:22px">Himmel über der Stadt</div><div class="s-pills"><button class="s-btn" id="s-pano" style="min-height:38px">🏙️ Panorama</button>${z.auf === null ? "" : `<button class="s-btn" data-so="auf" style="min-height:38px">🌅 Aufgang ${uhrzeit(z.auf)}</button>`}${z.unter === null ? "" : `<button class="s-btn" data-so="unter" style="min-height:38px">🌇 Untergang ${uhrzeit(z.unter)}</button>`}${mz ? `<button class="s-btn" data-so="mond" style="min-height:38px">${mn[0]} ${mn[1]} ${uhrzeit(mz.von)}</button>` : ""}${klar ? "" : `<button class="s-btn" id="s-klar" style="min-height:38px">☀️ Wetter auf Sonne</button>`}</div>
      <div class="s-how">${klar ? "Tippe an, dann läuft die Zeit schneller. Sonne und Mond stehen dort, wo sie heute wirklich stehen." : "Bei diesem Wetter sieht man Sonne und Mond nicht gut. Stell das Wetter auf Sonne, dann siehst du sie."}</div>`);
    el.querySelectorAll("[data-so]").forEach(b => b.onclick = () => { hideSheet(); himmelAnsehen(b.dataset.so); });
    $("#s-pano").onclick = () => { hideSheet(); panorama(); };
    const k = $("#s-klar"); if (k) k.onclick = () => { wWahl = "klar"; try { localStorage.setItem("vokabelkasten.welt.wetter", wWahl); } catch (e) {} applyTime(); $("#s-sonne").onclick(); }; };
  $("#s-hour").oninput = e => { schauAus(); hourOverride = +e.target.value; applyTime(); };
  $("#s-now").onclick = () => { schauAus(); hourOverride = null; applyTime(); };
  const timeTimer = setInterval(() => { if (!geparkt && hourOverride === null) applyTime(); }, 60000);

  // ---------- Wetter ----------
  // „Echt“: wetter.json neben der App (stündlich von einer GitHub Action bei MET Norway geholt, CC BY 4.0). Das Handy fragt nur die eigene Seite.
  // Ohne Datei (offline, zu alt) wird wie früher aus Datum und Stunde gewürfelt (je 3 Stunden ein Wetter), London öfter grau und nieselig.
  // Das Kind kann das Wetter selbst wählen (Knopf 🌦️, David 23.12.). Die Wahl liegt nur auf dem Gerät, nicht im Spielstand.
  // klar: Wolkenschatten; wolkig: weniger Sonne; dunstig: Dunst, morgens Bodennebel; nebel: dichter Nebel; niesel: grau, feiner Regen; regen: dunkel, starker Regen; schnee: Flocken
  // b: wie trüb (Sonne schwächer), sch: Wolkenschatten; Himmel: dicht = Wolkendecke (0 keine, ab 1.3 geschlossen), grau = wie weit der blaue Himmel in tag/nacht übergeht
  const WARTEN = { klar: { b: .1, sch: .22, dicht: .42, grau: 0, tag: "#E4EAF0", nacht: "#2A3352" }, wolkig: { b: .5, sch: .38, dicht: .6, grau: .45, tag: "#B4BEC8", nacht: "#2B303C" }, dunstig: { b: .6, sch: 0, dicht: .5, grau: .8, tag: "#CBD0D2", nacht: "#33373F" },
    nebel: { b: .7, sch: 0, dicht: 0, grau: 1, tag: "#CDD2D4", nacht: "#3D4148" }, niesel: { b: .9, sch: 0, dicht: 1.35, grau: 1, tag: "#A9B1B7", nacht: "#2A2E35" }, regen: { b: 1, sch: 0, dicht: 1.35, grau: 1, tag: "#848E96", nacht: "#1E2227" }, schnee: { b: .8, sch: 0, dicht: 1.35, grau: 1, tag: "#CFD4D9", nacht: "#474A52" } };
  const WMIX = city.wetter === "mittelmeer" ? [["klar", .7], ["wolkig", .22], ["dunstig", .05], ["niesel", .03]] : city.wetter === "london" ? [["klar", .25], ["wolkig", .35], ["dunstig", .15], ["niesel", .25]] : [["klar", .45], ["wolkig", .35], ["dunstig", .1], ["niesel", .1]];
  const WFEST = (location.search.match(/[?&]wetter=(\w+)/) || [])[1];
  const WORT = city.wetterort || (city.wetter === "london" ? "london" : "paris"), WSYM = { klar: "☀️", wolkig: "☁️", dunstig: "🌫️", nebel: "🌫️", niesel: "🌦️", regen: "🌧️", schnee: "❄️" };
  const WWAHL = [["echt", "🛰️ Echt"], ["klar", "☀️ Sonne"], ["wolkig", "☁️ Wolken"], ["regen", "🌧️ Regen"], ["schnee", "❄️ Schnee"], ["nebel", "🌫️ Nebel"]];
  let wWahl = "echt", wEcht = null; try { wWahl = localStorage.getItem("vokabelkasten.welt.wetter") || "echt"; wEcht = JSON.parse(localStorage.getItem("vokabelkasten.welt.wetterdaten") || "null"); } catch (e) {}
  if (!WWAHL.some(([k]) => k === wWahl)) wWahl = "echt";
  fetch(new URL("../wetter.json", import.meta.url), { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(j => { if (!j || !j[WORT]) return; wEcht = j; try { localStorage.setItem("vokabelkasten.welt.wetterdaten", JSON.stringify(j)); } catch (e) {} applyTime(); }).catch(() => {});
  // Wetterart aus der Datei für diese Zeit (3-Stunden-Stufen), sonst null
  const echtArt = t => { const L = wEcht?.[WORT]; if (!L?.length) return null; t /= 1000; if (t < L[0][0] - 3 * 3600 || t >= L[L.length - 1][0] + 3 * 3600) return null;
    let a = L[0][1]; for (const [k, w] of L) if (k <= t) a = w; return WARTEN[a] ? a : null; };
  // Niederschlag um die Kamera: Regen als Striche, Schnee als langsame, schwankende Flocken
  const regen = (() => { const n = lite ? 700 : 2000, R = 70, Hh = 50, pos = new Float32Array(n * 6), drop = []; for (let k = 0; k < n; k++) drop.push([(hash(k) - .5) * 2 * R, hash(k + .3) * Hh, (hash(k + .7) - .5) * 2 * R]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: "#C8D2DC", transparent: true, opacity: .45, depthWrite: false }), ls = new THREE.LineSegments(geo, mat); ls.frustumCulled = false; ls.visible = false; scene.add(ls);
    let stark = false;
    return { ls, setze(art) { ls.visible = art === "niesel" || art === "regen"; stark = art === "regen"; mat.opacity = stark ? .6 : .45; geo.setDrawRange(0, (stark ? n : Math.round(n * .6)) * 2); },
      step(dt) { if (!ls.visible) return; const c = camera.position, p = geo.attributes.position.array, sx = stark ? -.3 : -.12, v = stark ? 17 : 11, lg = stark ? 1.6 : 1.1;
      for (let k = 0; k < n; k++) { const d = drop[k]; d[1] -= v * dt; if (d[1] < 0) d[1] += Hh;
        const x = c.x + ((d[0] - c.x) % (2 * R) + 3 * R) % (2 * R) - R, z = c.z + ((d[2] - c.z) % (2 * R) + 3 * R) % (2 * R) - R, y = c.y - Hh / 2 + d[1], i = k * 6;
        p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = x + sx; p[i + 4] = y - lg; p[i + 5] = z; } geo.attributes.position.needsUpdate = true; } }; })();
  const schnee = (() => { const n = lite ? 900 : 2500, R = 60, Hh = 40, pos = new Float32Array(n * 3), fl = []; for (let k = 0; k < n; k++) fl.push([(hash(k + 11) - .5) * 2 * R, hash(k + 11.3) * Hh, (hash(k + 11.7) - .5) * 2 * R, hash(k + 12.1) * 6.28]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const fc = document.createElement("canvas"); fc.width = fc.height = 32; const g = fc.getContext("2d"), rg = g.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(.5, "rgba(255,255,255,.8)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, 32, 32);
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(fc), size: .35, transparent: true, opacity: .9, depthWrite: false })); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    let t = 0;
    return { pts, step(dt) { if (!pts.visible) return; t += dt; const c = camera.position, p = geo.attributes.position.array;
      for (let k = 0; k < n; k++) { const d = fl[k]; d[1] -= 1.3 * dt; if (d[1] < 0) d[1] += Hh; const sw = Math.sin(t * .9 + d[3]) * .8;
        p[k * 3] = c.x + ((d[0] + sw - c.x) % (2 * R) + 3 * R) % (2 * R) - R; p[k * 3 + 1] = c.y - Hh / 2 + d[1]; p[k * 3 + 2] = c.z + ((d[2] + sw * .6 - c.z) % (2 * R) + 3 * R) % (2 * R) - R; }
      geo.attributes.position.needsUpdate = true; } }; })();
  // Beim Herauszoomen rückt der Dunst mit, sonst verschwindet die Stadt darin
  const DUNST = [900, 3200]; function dunstWeite() { const k = geh.an ? 1 : Math.max(1, cam.dist / 1300); scene.fog.near = DUNST[0] * k; scene.fog.far = DUNST[1] * k; }
  function wetterSetzen(d, h, sky) {
    let art = WFEST && WARTEN[WFEST] ? WFEST : wWahl !== "echt" ? wWahl : echtArt(d.getTime());
    if (!art) { const doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), blk = Math.floor((doy * 24 + Math.floor(h)) / 3); let r = hash(blk * 7.31 + d.getFullYear()), acc = 0; art = WMIX[WMIX.length - 1][0]; for (const [a, p] of WMIX) { acc += p; if (r < acc) { art = a; break; } } }
    const W = WARTEN[art], b = W.b; WETTER.art = art; WETTER.b = b; WETTER.schatten.value = W.sch * (1 - NIGHT); WETTER.lampN.value = ab(.32, .42) * (art === "niesel" || art === "regen" ? 1.25 : 1);
    sun.intensity *= 1 - .6 * b; hemi.intensity *= 1 + .15 * b; const grau = C(W.tag).lerp(C(W.nacht), NIGHT), g = W.grau && lerp(W.grau, 1, NIGHT * .7);   // nachts wird es auch bei Wolken grau statt blau
    const top = sky.top.clone().lerp(grau, g), hor = sky.hor.clone().lerp(grau, g); scene.fog.color.copy(hor); HIMMEL.top = top.getHexString(); HIMMEL.hor = hor.getHexString(); himmelsVerlauf(true);
    const morgen = art === "dunstig" && h >= 5 && h < 10.5, F = { nebel: [10, 260], dunstig: [100, 950], niesel: [300, 1800], regen: [220, 1500], schnee: [150, 1300] }[art] || [900, 3200];
    DUNST[0] = morgen ? 15 : F[0]; DUNST[1] = morgen ? 330 : F[1]; dunstWeite();
    // Wolken: bei lockerer Bewölkung weiß, morgens und abends von der Sonne gefärbt; geschlossene Decke in den Farben des Wetters. Sterne nur, wo der Himmel offen ist
    const zu = W.dicht > 1; HI.uDicht.value = W.dicht; HI.uHor.value.copy(hor); HI.uHell.value.copy(zu ? grau : C("#FFFFFF").lerp(sky.sun, .5).lerp(C(W.nacht), NIGHT)).multiplyScalar(zu ? 1.12 : 1); HI.uDunkel.value.copy(grau).multiplyScalar(zu ? .72 : .78);
    wolken.visible = W.dicht > 0; stars.material.opacity = NIGHT * .9 * (1 - g); const licht = C(W.tag).lerp(C("#80858F"), NIGHT); hemi.color.lerp(licht, g * (.4 + .35 * NIGHT)); sun.color.lerp(licht, g * .7 * NIGHT);   // graues Licht statt blauem
    regen.setze(art); schnee.pts.visible = art === "schnee"; WETTER.schnee.value = art === "schnee" ? .85 : 0; WETTER.schneeH.value = 1 - NIGHT * .75;
    const wb = $("#s-wetter"); if (wb) { wb.textContent = WSYM[art] || "🌦️"; wb.title = `Wetter: ${wWahl === "echt" ? (echtArt(d.getTime()) ? "echt" : "erfunden") : "selbst gewählt"}`; } }
  $("#s-wetter").onclick = () => {
    const echt = !!echtArt(Date.now());
    sheet(`<div class="s-en" style="font-size:22px">Wetter</div><div class="s-pills">${WWAHL.map(([k, n]) => `<button class="s-btn" data-w="${k}" style="min-height:38px;${k === wWahl ? "outline:3px solid #F2B705" : ""}">${n}</button>`).join("")}</div>
      <div class="s-how">${echt ? `„Echt“ zeigt das Wetter, das gerade in ${esc(city.stadt)} ist (Vorhersage von MET Norway, stündlich neu).` : "Gerade gibt es kein echtes Wetter (ohne Internet). „Echt“ würfelt dann ein Wetter, das zur Stadt passt."}</div>`);
    el.querySelectorAll("[data-w]").forEach(b => b.onclick = () => { wWahl = b.dataset.w; try { localStorage.setItem("vokabelkasten.welt.wetter", wWahl); } catch (e) {} hideSheet(); applyTime(); });
  };

  // ---------- Tagesschatz ----------
  let treasure = null;
  let TR = api.treasure;
  const schatzHin = () => { if (!(TR && TR.ready && startBuilt >= 3)) return;
    let hs = 0; for (const ch of TR.day) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    const m = meta[W.built[hs % startBuilt].b], y = m.top + 8, box3 = new THREE.Group();
    [[3, 3, 3, 0, "#F2B705"], [3.3, .9, 3.3, 1.5, "#D7263D"], [.7, 3.2, 3.2, 0, "#D7263D"], [3.2, 3.2, .7, 0, "#D7263D"]].forEach(([w, h, d, yy, c]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c, emissive: C(c), emissiveIntensity: .35 })); b.position.y = yy; box3.add(b); });
    box3.position.set(m.x, y, m.z); box3.scale.setScalar(1.6);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 4, 300, 16, 1, true).translate(0, 150, 0), new THREE.MeshBasicMaterial({ color: "#FFE08A", transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.set(m.x, y - 6, m.z); scene.add(box3, beam); treasure = { box: box3, beam, m, y, found: false, t: 0 };
  }; schatzHin();
  function findTreasure() {
    treasure.found = true; TR.claim(); $("#s-hint").hidden = true; burst(treasure.m.x, treasure.y, treasure.m.z, 200, "conf"); api.sound?.("up"); api.confetti?.();
    banner("🎁 Schatz gefunden!", "Ein Sticker-Päckchen wartet auf der Startseite", 2400);
  }
  function finishIntro() {
    KUL?.los();
    if (neuTeil) { const nm = (city.teilnamen || {})[neuTeil] || neuTeil; banner(`Neuer Stadtteil: ${nm}!`, `Deine nächsten Wörter bauen dort weiter`, 3200);
      const h = $("#s-hint"); h.hidden = false; h.textContent = `🧭 ${nm} ist frei. Tipp hier, um hinzufahren!`; h.onclick = () => { h.hidden = true; close(true); api.switchTeil(neuTeil); }; return; }
    if (!treasure || treasure.found) return;
    const h = $("#s-hint"); h.hidden = false; h.textContent = "🎁 Heute ist ein Schatz versteckt. Folge dem Lichtstrahl!";
    h.onclick = () => { hideSheet(); flyTo(treasure.m.x, treasure.y, treasure.m.z, 220, 1.0, undefined, 1.6); };
  }
  const banner = (big, small2, ms = 2200) => new Promise(res => { const b = $("#s-banner"); b.innerHTML = `<span class="s-sign">${esc(big)}${small2 ? `<small>${esc(small2)}</small>` : ""}</span>`; b.classList.add("on"); setTimeout(() => { b.classList.remove("on"); setTimeout(res, 300); }, reduce ? 1000 : ms); });

  // ---------- Bauen ----------
  const growing = [];
  function grow(i, delay, fx = true, dur = .9, et = 0) {
    const m = meta[i], walls = Bag(), other = Bag(), gb = Bag(), rb = Bag(); house(i, walls, other, shownTier[i] ?? 1, [-m.x, -m.lo, -m.z], gb, rb);
    const g = new THREE.Group(); g.add(meshOf(walls, (shownTier[i] ?? 1) >= 2 ? wallMatF : wallMat), meshOf(gb, groundMat), meshOf(other, flatMat), meshOf(rb, roofMat)); g.position.set(m.x, m.lo, m.z); g.scale.y = .001; g.visible = false; scene.add(g);
    growing.push({ i, g, t: -delay, fx, dur, et, k: -1 });
  }
  function stepGrow(dt) {
    let done = false;
    for (let k = growing.length - 1; k >= 0; k--) {
      const gr = growing[k], before = gr.t; gr.t += dt; if (gr.t < 0) continue;
      const m = meta[gr.i];
      if (before < 0) { gr.g.visible = true; if (gr.fx) burst(m.x, m.g + 1, m.z, 40, "dust"); }
      const p = Math.min(1, gr.t / gr.dur);
      if (gr.et) { const f = p * gr.et, k = Math.min(gr.et - 1, Math.floor(f)); gr.g.scale.y = Math.max(.001, p >= 1 ? 1 : (k + backOut(Math.min(1, (f - k) * 1.5))) / gr.et);   // Stockwerk für Stockwerk, jedes mit Staub
        if (k !== gr.k && p < 1) { gr.k = k; burst(m.x, m.lo + (k + 1) / gr.et * (m.top - m.lo), m.z, 22, "dust"); api.sound?.("tap"); } }
      else gr.g.scale.y = Math.max(.001, backOut(p));
      if (p >= 1) { scene.remove(gr.g); gr.g.traverse(o => o.geometry && o.geometry.dispose()); growing.splice(k, 1); done = true; if (gr.fx) burst(m.x, m.top + 3, m.z, 60, "conf"); if (gr.et) { burst(m.x, m.top + 12, m.z, 90, "fire"); setTimeout(() => alive && burst(m.x, m.top + 18, m.z, 70, "fire"), 450); } }
    }
    if (done) rebuild();
  }
  const builtIds = () => { const out = []; for (let k = 0; k < built; k++) out.push(W.built[k].b); return out; };
  function overviewTarget() { const ids = builtIds(); if (!ids.length) return { x: home.x, z: home.z + 30 }; let x = 0, z = 0; ids.forEach(i => { x += meta[i].x; z += meta[i].z; }); return { x: lerp(x / ids.length, home.x, .4), z: lerp(z / ids.length, home.z, .4) + 30 }; }
  function overviewDist() { const c = overviewTarget(); let r = 0; builtIds().forEach(i => r = Math.max(r, Math.hypot(meta[i].x - c.x, meta[i].z - c.z))); return clamp(r * 2 + 220, 300, 1100); }
  async function revealMark(o) {
    const mk = o.userData.mk;
    if (!skip) await flyTo(mk.x, hAt(mk.x, mk.z) + 15, mk.z, (VIEWD[mk.type] || 90) + 20, .95, undefined, 1.6);
    if (!W.mk.includes(mk.name)) W.mk.push(mk.name); o.userData.grow = mk.bau ? 1 : 0; hud();
    burst(mk.x, hAt(mk.x, mk.z) + 10, mk.z, 160, "conf"); api.sound?.("up"); api.confetti?.();
    if (!skip) await banner(`★ ${mk.name}`, "Neues Wahrzeichen!", 2400);
    if (!skip) await feier(o);
  }
  // Eröffnungsfeier (David 23.12.): Leute kommen vor dem fertigen Wahrzeichen zusammen, Feuerwerk, und zwei Sätze in der Fremdsprache zum Zuhören.
  // Nutzt nur, was schon da ist (Menschen der Straße, Funken, Gerätestimme). „Überspringen“ oder das Schließen beendet sie.
  let festNr = 0;
  async function feier(o) {
    const mk = o.userData.mk, S2 = (city.feier || {})[mk.name]; if (!S2 || geh.an || inRoom) return; const nr = ++festNr, an = () => alive && !geparkt && nr === festNr && !skip;
    const dx = camera.position.x - mk.x, dz = camera.position.z - mk.z, w0 = Math.atan2(dx, dz), da = [], bx = new THREE.Box3().setFromObject(o), R = clamp(Math.hypot(bx.max.x - bx.min.x, bx.max.z - bx.min.z) * .32, 8, 70), rc = new THREE.Raycaster(), ab = new THREE.Vector3(0, -1, 0);
    const frei = (x, z) => { const y = hAt(x, z); rc.set(new THREE.Vector3(x, y + 60, z), ab); rc.far = 59.5; return !hausBei(x, z) && !rc.intersectObject(o, true).some(h => h.object.visible); };   // nicht im Bauwerk und nicht in Häusern
    const leute = people.filter(p => !p.fest && !p.mit); for (let k = 0; k < 90 && da.length < Math.min(leute.length, 16); k++) { const a = w0 + (hash(k * 3.1) - .5) * 1.5, r = R * (.75 + k / 60) + hash(k * 7.7) * 8, x = mk.x + Math.sin(a) * r, z = mk.z + Math.cos(a) * r; if (!frei(x, z) || da.some(p => Math.hypot(p.fest.x - x, p.fest.z - z) < 1.3)) continue;
      const p = leute[da.length]; p.fest = { x, z, yaw: Math.atan2(mk.x - x, mk.z - z), ph: k }; da.push(p); }
    // Blick über die Leute hinweg aufs Bauwerk, das Feuerwerk darüber
    const mx = da.reduce((q, p) => q + p.fest.x, 0) / (da.length || 1), mz = da.reduce((q, p) => q + p.fest.z, 0) / (da.length || 1), top = o.userData.top || 20; el.classList.add("fest");
    if (da.length) await flyTo(lerp(mx, mk.x, .25), hAt(mx, mz) + clamp(top * .22, 3, 14), lerp(mz, mk.z, .25), clamp(R * 1.2 + top * .5, 40, 150), 1.3, w0, 1.4);
    const y0 = hAt(mk.x, mk.z) + (o.userData.top || 20), raketen = setInterval(() => { if (!an()) return clearInterval(raketen); const a = Math.random() * 6.28, r = 10 + Math.random() * 30; burst(mk.x + Math.cos(a) * r, y0 + 2 + Math.random() * 12, mk.z + Math.sin(a) * r, 70, "fire"); }, 650);
    try { api.sound?.("up"); for (let k = 0; k < S2.length && an(); k++) { if (!k) sprichAlle(S2); await banner(S2[k][0], S2[k][1], 3600); } }
    finally { clearInterval(raketen); if (nr === festNr) el.classList.remove("fest"); setTimeout(() => da.forEach(p => delete p.fest), an() ? 6000 : 0); }
  }
  const unitName = d => { const k2 = W.dist[d - 1] || ""; if (k2.startsWith("voll:")) return null; const u = units.find(u => u.key === k2); return u ? u.name : null; };
  let tour = false, skip = false, weiter = false;
  const startAnsicht = () => { const ov = overviewTarget(); Object.assign(cam, { tx: ov.x, ty: 15, tz: ov.z, dist: overviewDist(), pol: .95, az: .45, hoch: 0 }); };
  async function intro() {
    const ov = overviewTarget();
    if (weiter) weiter = false;                                  // offen gehaltene Stadt: vom letzten Blick aus losfliegen
    else if (startbild) { startAnsicht(); placeCam(); }          // gleicher Blick wie auf dem Startbild: Es geht ohne Anflug weiter
    else { cam.tx = home.x; cam.tz = home.z; cam.dist = 1400; cam.pol = .35; cam.hoch = 0; placeCam(); }
    verteile(); const anyNews = fresh || newDist.length || ups.length || BONUS > (W.bonus || 0) || marks.some(o => markDone(o.userData.mk) && !W.mk.includes(o.userData.mk.name));
    if (!anyNews) { if (!startbild) await flyTo(ov.x, 15, ov.z, overviewDist(), .95, .45, 2.6); finishIntro(); return; }
    tour = true;
    const sk = document.createElement("button"); sk.className = "s-btn s-skip"; sk.textContent = "Überspringen ⏭"; el.append(sk); sk.onclick = () => { skip = true; sk.remove(); };
    await flyTo(ov.x, 15, ov.z, overviewDist(), .95, .45, 2.2);
    // 1. neue Viertel: der Nebel zieht ab
    for (const d of newDist) {
      const [name, x, z] = DIST[d];
      if (!skip) await flyTo(x, 15, z, 520, .85, undefined, 2);
      if (clouds[d]) clouds[d].userData.lift = reduce ? 1 : .001; shownD = d; rebuild(); hud(); api.sound?.("up"); api.confetti?.();
      const un = unitName(d); if (!skip) await banner(`Neues Viertel: ${name}!`, un ? `freigeschaltet mit „${un}“` : "die anderen Viertel waren voll", 2800);
    }
    shownD = openD(); W.dSeen = shownD;
    // 2. neue Häuser
    const list = []; for (let k = startBuilt; k < W.built.length; k++) list.push(k);
    if (list.length && list.length <= 6 && !skip) {
      for (const k of list) {
        if (skip) break;
        const i = W.built[k].b, m = meta[i];
        await flyTo(m.x, m.g + m.h * .4, m.z, clamp(m.h * 4 + m.r * 6, 110, 280), .95, undefined, 1.4);
        built = k + 1; grow(i, 0); hud(); api.sound?.("good");
        label(W.built[k].en, m.x, m.top + 8, m.z, "word", 2.6);
        await banner(W.built[k].en, `hat ${m.name ? m.name : "ein Haus"} gebaut`, 1500);
      }
    }
    const rest = []; for (let k = built; k < W.built.length; k++) rest.push(k);
    if (rest.length) {
      built = W.built.length;
      if (!skip) await flyTo(ov.x, 15, ov.z, overviewDist(), .9, .45, 1.6);
      rest.slice(0, 60).forEach((k, n) => grow(W.built[k].b, Math.min(2.5, rest.length * .05) * n / rest.length, n % 3 === 0));
      rebuild(); hud(); api.sound?.("up"); api.confetti?.();
      await banner(`+${rest.length} ${rest.length === 1 ? "Haus" : "Häuser"}!`, `Deine Wörter bauen ${data.name}`, 2400);
    }
    built = W.built.length; W.seen = built;
    for (let k = startBuilt; k < W.built.length; k++) W.tier[W.built[k].id] = tierNow(W.built[k]);
    // 3. Häuser, deren Wort weiter nach hinten gewandert ist
    for (const k of ups.slice(0, 4)) {
      if (skip) break;
      const w = W.built[k], i = w.b, m = meta[i], t = tierNow(w);
      await flyTo(m.x, m.g + m.h * .4, m.z, clamp(m.h * 4 + m.r * 6, 110, 260), .95, undefined, 1.4);
      shownTier[i] = t; rebuild(); burst(m.x, m.top + 3, m.z, 90, "conf"); api.sound?.("up");
      await banner(t === 3 ? "Goldenes Dach!" : "Geranien blühen!", `„${w.en}“ ist jetzt in Fach ${levelOf.get(w.id)}`, 1900);
    }
    ups.forEach(k => { const w = W.built[k]; shownTier[w.b] = tierNow(w); W.tier[w.id] = tierNow(w); }); rebuild();
    // 4. neue Wahrzeichen
    for (const o of marks) if (markDone(o.userData.mk) && !W.mk.includes(o.userData.mk.name)) await revealMark(o);
    if (BONUS > (W.bonus || 0)) { if (balloons[0]) await flyTo(balloons[0].position.x, balloons[0].position.y - 20, balloons[0].position.z, 160, 1.2, undefined, 1.6);
      api.sound?.("up"); api.confetti?.(); await banner(`🔥 ${STREAK} Tage am Stück!`, BONUS >= 3 ? `Jetzt gibt es abends Feuerwerk über ${city.stadt || "Paris"}` : BONUS >= 2 ? "Drei Heißluftballons fliegen über Paris" : "Ein Heißluftballon fliegt über Paris", 2600); }
    W.bonus = BONUS;
    el.querySelector(".s-skip")?.remove();
    api.save(); hud(); tour = false;
    if (skip) await flyTo(ov.x, 15, ov.z, overviewDist(), .95, .45, 1.4);
    finishIntro();
  }

  // ---------- Hineingehen: ein Laden von innen, jeder Gegenstand trägt sein Wort ----------
  const rooms = {};
  let room = null, inRoom = false, rYaw = 0, rPitch = -.08;
  const rCam = new THREE.PerspectiveCamera(60, 1, .05, 60);
  function buildRoom(kind) {
    const def = city.raeume[kind], sc = new THREE.Scene(), objs = [], anim = {}, statics = [];
    const add = (geo, mat, x, y, z, w, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; sc.add(m); statics.push(m); if (w != null) { m.userData.w = w; objs.push(m); } return m; };
    const tiles = canvasTex(256, 256, g => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? (kind === "cafe" ? "#7A3B2E" : "#1E2430") : "#F1ECE2"; g.fillRect(i * 32, j * 32, 32, 32); } });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(3, 3);
    const wallT = canvasTex(256, 256, g => { g.fillStyle = kind === "cafe" ? "#E8C9A0" : "#F3DDB0"; g.fillRect(0, 0, 256, 256); g.fillStyle = kind === "cafe" ? "#5B3A22" : "#E9F1F0"; g.fillRect(0, 150, 256, 106);
      if (kind !== "cafe") { g.strokeStyle = "#C9D6D4"; for (let i = 0; i < 256; i += 21) { g.beginPath(); g.moveTo(i, 150); g.lineTo(i, 256); g.stroke(); } for (let j = 150; j < 256; j += 13) { g.beginPath(); g.moveTo(0, j); g.lineTo(256, j); g.stroke(); } }
      g.fillStyle = kind === "cafe" ? "#C9A227" : "#2E7D4F"; g.fillRect(0, 146, 256, 6); });
    anim.tex = [tiles, wallT];
    add(new THREE.PlaneGeometry(8, 7).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tiles }), 0, 0, 0);
    add(new THREE.PlaneGeometry(8, 3.4), new THREE.MeshLambertMaterial({ map: wallT }), 0, 1.7, -3.2);
    add(new THREE.PlaneGeometry(7, 3.4).rotateY(Math.PI / 2), new THREE.MeshLambertMaterial({ map: wallT }), -4, 1.7, .3);
    add(new THREE.PlaneGeometry(7, 3.4).rotateY(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: wallT }), 4, 1.7, .3);
    add(new THREE.PlaneGeometry(8, 7).rotateX(Math.PI / 2), L("#FBF6EC"), 0, 3.4, 0);
    const W_ = name => def.woerter.findIndex(w => w[2] === name);     // Wort zu einem Gegenstand
    const wood = L("#8A5A34"), dark = L("#5B3A22"), gold = L("#D99A3D"), crust = L("#C8833A");
    // gemeinsam: Fenster mit Blick auf die Straße, Lampe, Katze oder Hund, Tafel
    const win = canvasTex(128, 160, g => { const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, "#7FB2E5"); gr.addColorStop(1, "#D8ECF8"); g.fillStyle = gr; g.fillRect(0, 0, 128, 160); g.fillStyle = "#E9DFCF"; g.fillRect(10, 90, 40, 70); g.fillRect(70, 70, 50, 90); g.fillStyle = "#7E8E9C"; g.fillRect(8, 82, 44, 10); g.fillRect(68, 62, 54, 10); g.fillStyle = "#fff"; g.fillRect(60, 0, 8, 160); g.fillRect(0, 76, 128, 6); });
    anim.tex.push(win);
    add(new THREE.PlaneGeometry(1.4, 1.8).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: win }), 3.98, 1.9, -.8, W_("fenster"));
    add(new THREE.BoxGeometry(.3, .08, 1.6), L("#F4EFE6"), 3.85, 1, -.8, W_("fenster"));
    add(new THREE.ConeGeometry(.35, .3, 16, 1, true), new THREE.MeshLambertMaterial({ color: "#2E7D4F", side: THREE.DoubleSide }), .3, 2.75, -.6, W_("lampe"));
    add(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshBasicMaterial({ color: "#FFE6B0" }), .3, 2.62, -.6, W_("lampe")); add(new THREE.CylinderGeometry(.01, .01, .6, 4), L("#222"), .3, 3.1, -.6);
    const pl = new THREE.PointLight("#FFD9A0", 9, 10, 1.6); pl.position.set(.3, 2.5, -.6); pl.castShadow = true; sc.add(pl);
    sc.add(new THREE.HemisphereLight("#FFF4E0", "#8A6A50", 1.1)); const dl = new THREE.DirectionalLight("#DDEBFF", 1); dl.position.set(6, 4, 1); sc.add(dl);
    const pet = new THREE.Group(), fur = L(kind === "cafe" ? "#8A6A4F" : "#E07A2F"), wp = W_("tier");
    [[new THREE.SphereGeometry(.2, 10, 8).scale(1.5, .8, 1), 0, 0, 0], [new THREE.SphereGeometry(.13, 10, 8), .26, .06, .05], [new THREE.ConeGeometry(.05, .09, 4), .3, .19, .1], [new THREE.ConeGeometry(.05, .09, 4), .3, .19, -.02], [new THREE.CylinderGeometry(.035, .03, .45, 6).rotateZ(1.2), -.38, -.02, .1]]
      .forEach(([g, x, y, z]) => { const m = new THREE.Mesh(g, fur); m.position.set(x, y, z); m.castShadow = true; m.userData.w = wp; objs.push(m); pet.add(m); });
    if (kind === "cafe") { if (def.modell) { pet.position.set(.1, .2, -.95); pet.rotation.y = .3; } else { pet.position.set(-2.6, .2, .8); pet.rotation.y = .4; } } else { pet.position.set(3.75, 1.17, -.5); pet.rotation.y = Math.PI / 2 + .3; }
    sc.add(pet); anim.pet = pet; anim.petY = pet.position.y;
    const board = canvasTex(256, 160, g => { g.fillStyle = "#1F2A26"; g.fillRect(0, 0, 256, 160); g.strokeStyle = "#8A5A34"; g.lineWidth = 10; g.strokeRect(0, 0, 256, 160); g.fillStyle = "#F4EFE6"; g.font = "bold 22px Georgia"; g.fillText(def.tafel?.[0] || "", 26, 38); g.font = "17px Georgia"; (def.tafel || []).slice(1).forEach((t, k) => g.fillText(t, 22, 76 + k * 28)); });
    anim.tex.push(board);
    add(new THREE.PlaneGeometry(1.5, .95).rotateY(Math.PI / 2), new THREE.MeshLambertMaterial({ map: board }), -3.97, 2, -1.4, W_("tafel"));
    // die Person hinter der Theke winkt
    const who = new THREE.Group(), skin = L("#E0AC84"), white = L("#F7F4EE"), cloth = L(kind === "cafe" ? "#1A1A1E" : "#1C3F94"), wh = W_("person");
    const bp = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.userData.w = wh; objs.push(o); who.add(o); return o; };
    bp(new THREE.CylinderGeometry(.24, .28, .8, 12), cloth, 0, 1.1, 0); bp(new THREE.BoxGeometry(.42, .62, .05), white, 0, 1.05, .25); bp(new THREE.SphereGeometry(.17, 12, 10).scale(1, 1.12, 1), skin, 0, 1.72, 0);
    if (kind !== "cafe") { bp(new THREE.CylinderGeometry(.16, .17, .2, 12), white, 0, 1.92, 0); bp(new THREE.SphereGeometry(.2, 12, 8).scale(1, .6, 1), white, 0, 2.03, 0); } else bp(new THREE.SphereGeometry(.18, 12, 8, 0, 6.3, 0, 1.6), L("#2B1D14"), 0, 1.76, -.02);
    const arm = new THREE.Group(); arm.position.set(.3, 1.45, 0); who.add(arm); const ar = new THREE.Mesh(new THREE.BoxGeometry(.11, .55, .13).translate(0, -.27, 0), cloth); ar.userData.w = wh; objs.push(ar); arm.add(ar);
    bp(new THREE.BoxGeometry(.11, .55, .13), cloth, -.3, 1.2, 0);
    if (kind === "cafe") who.position.set(-.9, 0, def.modell ? -2.5 : -2.75); else who.position.set(-.6, 0, -1.6); sc.add(who); anim.who = who; anim.arm = arm;   // Café: hinter der Theke, nicht in ihr
    if (kind === "cafe") {
      add(new THREE.BoxGeometry(4.6, 1.1, .8), dark, .3, .55, -1.9, W_("theke")); add(new THREE.BoxGeometry(4.7, .06, .9), L("#C9B79C"), .3, 1.13, -1.9, W_("theke"));
      add(new THREE.BoxGeometry(3.2, 1.3, .05), L("#BFD4DC"), .3, 2.2, -3.17, W_("spiegel")); add(new THREE.BoxGeometry(3.4, 1.5, .03), L("#C9A227"), .3, 2.2, -3.18);
      add(new THREE.BoxGeometry(.6, .5, .45), L("#B8BCC4"), 1.9, 1.4, -1.95, W_("maschine"));
      for (const [x, z] of [[-1.8, .4], [1.2, .9]]) { add(new THREE.CylinderGeometry(.5, .5, .05, 20), L("#EDEAE3"), x, .76, z, W_("tisch")); add(new THREE.CylinderGeometry(.04, .04, .74, 6), L("#222"), x, .37, z, W_("tisch"));
        for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.42, .05, .42), L("#8A5A34"), x + s * .8, .46, z, W_("stuhl")); add(new THREE.BoxGeometry(.42, .5, .05), L("#8A5A34"), x + s * .8, .72, z - .2 * s * -1, W_("stuhl")); for (const lx of [-.18, .18]) add(new THREE.CylinderGeometry(.02, .02, .46, 4), L("#222"), x + s * .8 + lx, .23, z, W_("stuhl")); }
        add(new THREE.CylinderGeometry(.06, .045, .09, 12), L("#FFFFFF"), x + .1, .83, z, W_("tasse")); add(new THREE.CylinderGeometry(.1, .1, .01, 12), L("#FFFFFF"), x + .1, .785, z, W_("tasse")); }
      // Croissant auf einem Teller: dicke Mitte, spitze Enden, gebräunte Rillen
      add(new THREE.CylinderGeometry(.19, .15, .02, 24), L("#FFFFFF"), -1.6, .795, .55);
      { const cr = new THREE.Group(), N = 7; for (let k = 0; k < N; k++) { const t = k / (N - 1), a = -1.15 + t * 2.3, r = .055 * (1 - Math.abs(t - .5) * 1.3) + .012;
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8).scale(1, .8, 1.35), L(k % 2 ? "#C77A2C" : "#E0A050")); m.position.set(Math.cos(a) * .1, r * .8, Math.sin(a) * .1); m.rotation.y = -a; m.castShadow = true; m.userData.w = W_("gebaeck"); objs.push(m); cr.add(m); }
        cr.position.set(-1.6, .805, .55); cr.rotation.y = .5; cr.scale.setScalar(1.3); sc.add(cr); }
      // Zeitung: gefaltet, mit Schlagzeile und Spalten
      const np = canvasTex(256, 192, g => { g.fillStyle = "#F2EEE3"; g.fillRect(0, 0, 256, 192); g.fillStyle = "#1A1A1A"; g.font = "bold 30px Georgia"; g.fillText("LE JOURNAL", 30, 36); g.fillRect(12, 46, 232, 3);
        g.fillStyle = "#9AA0A8"; g.fillRect(14, 58, 110, 70); g.fillStyle = "#555"; for (let c = 0; c < 2; c++) for (let r = 0; r < 12; r++) g.fillRect(c ? 134 : 14, c ? 58 + r * 10 : 136 + r * 10, 108, 4); });
      anim.tex.push(np);
      for (const [dx, rz] of [[-.11, .1], [.11, -.1]]) { const pg = add(new THREE.PlaneGeometry(.22, .32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: np, side: THREE.DoubleSide }), 1.0 + dx, .79 + .012, 1.05, W_("zeitung"), .35);
        pg.rotation.z = rz; pg.material.map = np.clone(); pg.material.map.needsUpdate = true; pg.material.map.offset.x = dx < 0 ? 0 : .5; pg.material.map.repeat.x = .5; anim.tex.push(pg.material.map); }
    } else {
      add(new THREE.BoxGeometry(4.6, 1, .9), wood, .3, .5, -.6, W_("theke")); add(new THREE.BoxGeometry(4.7, .06, 1), L("#E8DCC8"), .3, 1.03, -.6, W_("theke"));
      const glass = new THREE.MeshLambertMaterial({ color: "#CFE8F0", transparent: true, opacity: .28, depthWrite: false }); const vit = add(new THREE.BoxGeometry(3, .55, .85), glass, -.3, 1.33, -.6, W_("vitrine")); vit.castShadow = false;
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.13, .07, 6, 10, Math.PI * 1.3).rotateX(-Math.PI / 2), gold, -1.5 + i * .32, 1.13, -.5, W_("gebaeck"), i);
      add(new THREE.CylinderGeometry(.24, .24, .2, 20), L("#F6C5D0"), .45, 1.16, -.6, W_("kuchen")); add(new THREE.SphereGeometry(.05, 8, 6), L("#C8102E"), .45, 1.3, -.6, W_("kuchen"));
      add(new THREE.CylinderGeometry(.2, .2, .16, 20), L("#5A3420"), .9, 1.14, -.55, W_("kuchen"));
      add(new THREE.BoxGeometry(.5, .32, .4), L("#2B2D42"), 1.9, 1.22, -.6, W_("kasse")); add(new THREE.BoxGeometry(.4, .05, .2), L("#F2B705"), 1.9, 1.4, -.52, W_("kasse"));
      for (const y of [.9, 1.6, 2.3]) add(new THREE.BoxGeometry(5, .07, .5), dark, .3, y, -2.9, W_("regal"));
      add(new THREE.BoxGeometry(.08, 2.1, .5), dark, -2.2, 1.6, -2.9, W_("regal")); add(new THREE.BoxGeometry(.08, 2.1, .5), dark, 2.8, 1.6, -2.9, W_("regal"));
      for (let i = 0; i < 9; i++) { const b = add(new THREE.CylinderGeometry(.045, .05, .7, 8), crust, -1.9 + i * .1, 1.32, -2.85, W_("brot")); b.rotation.z = .12 - i * .03; }
      for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(.17, 10, 8).scale(1.3, .75, 1), crust, -.2 + i * .42, 1.73, -2.85, W_("brot2"));
      for (let i = 0; i < 7; i++) add(new THREE.TorusGeometry(.12, .06, 6, 10, Math.PI * 1.3).rotateX(-Math.PI / 2), gold, -.6 + i * .5, 2.4, -2.85, W_("gebaeck"), i);
    }
    // Wortschilder
    const lbls = def.woerter.map(([fr, de], i) => { const d = document.createElement("div"); d.className = "s-rl"; d.innerHTML = `${esc(fr)}<small hidden>${esc(de)}</small>`; d.onclick = e => { e.stopPropagation(); hitWord(i); }; d.hidden = true; $("#s-rlabels").append(d); return d; });
    objs.forEach(o => { if (o.userData.w < 0) o.userData.w = null; });
    const R = { sc, objs: objs.filter(o => o.userData.w != null), lbls, def, anim, found: new Set(W.raum?.[kind] || []) };
    if (def.modell) roomModel(R, def.modell, statics, W_).catch(e => console.warn("Laden-Modell", e));
    if (def.figur) roomFigur(R, def.figur, who, arm, wh).catch(e => console.warn("Figur", e));
    if (def.tier) roomTier(R, def.tier, pet, wp).catch(e => console.warn("Tier", e));   // echte Figur ersetzt die Klötzchen-Person   // bis es da ist (oder falls es fehlt), bleibt der einfache Raum
    return R;
  }
  // Laden als fertiges Modell aus Blender (welt/paris/raeume/<name>.glb): Licht ist in die Bilder eingebrannt, daher unbeleuchtete Materialien.
  // Jedes Teil trägt in userData.w den Gegenstand ("tisch", "theke" …), userData.own sein eigenes Bild (sonst der gemeinsame Atlas).
  async function roomModel(R, name, statics, W_) {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import("../vendor/GLTFLoader.js"), import("../vendor/meshopt_decoder.module.js")]);
    const base = new URL("raeume/" + name, cityUrl).href, tl = new THREE.TextureLoader(), tex = {};
    const TX_ = k => tex[k] || (tex[k] = tl.loadAsync(`${base}-${k}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; }));
    const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + ".glb"); if (!alive) return;
    const meshes = []; gl.scene.traverse(c => { if (c.isMesh) meshes.push(c); });
    for (const c of meshes) { const om = c.material.map, map = (await TX_((c.material.name || "").replace(/^m_/, "") || "atlas")).clone();   // gepackte UV: Verschiebung/Skalierung aus dem Platzhalter übernehmen
      if (om) { map.offset.copy(om.offset); map.repeat.copy(om.repeat); map.rotation = om.rotation; map.center.copy(om.center); om.dispose(); } map.needsUpdate = true;
      c.material.dispose(); c.material = new THREE.MeshBasicMaterial({ map }); c.matrixAutoUpdate = false; c.updateMatrix(); }
    if (!alive) return;
    statics.forEach(m => { m.removeFromParent(); m.geometry.dispose(); });
    R.sc.add(gl.scene); gl.scene.updateMatrixWorld(true);
    R.objs = R.objs.filter(o => !statics.includes(o));
    for (const c of meshes) { let u = c; while (u && !u.userData.w && u !== gl.scene) u = u.parent; const w = u && u.userData.w ? W_(u.userData.w) : -1; if (w >= 0) { c.userData.w = w; R.objs.push(c); } }   // gltfpack hängt die Angaben an den Elternknoten
  }
  // Figur aus Blender (Licht eingebrannt): Körper + Winkarm (Drehpunkt Schulter), Bild raeume/<name>.webp
  // Figuren aus Blender (Licht eingebrannt), Bild raeume/<name>.webp; ersetzen die Klötzchen-Figuren
  async function loadFigur(name) {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import("../vendor/GLTFLoader.js"), import("../vendor/meshopt_decoder.module.js")]);
    const base = new URL("raeume/" + name, cityUrl).href;
    const [gl, map] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + ".glb"), new THREE.TextureLoader().loadAsync(base + ".webp")]);
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
    gl.scene.traverse(c => { if (!c.isMesh) return; const om = c.material.map, t = map.clone();
      if (om) { t.offset.copy(om.offset); t.repeat.copy(om.repeat); t.rotation = om.rotation; t.center.copy(om.center); om.dispose(); } t.needsUpdate = true;
      c.material.dispose(); c.material = new THREE.MeshBasicMaterial({ map: t }); });
    return gl.scene;
  }
  function swapParts(R, old, nodes, w, oben) {
    old.forEach(o => { o.removeFromParent(); o.geometry?.dispose(); }); R.objs = R.objs.filter(o => !old.includes(o));
    nodes.forEach(n => n.traverse(c => { if (c.isMesh) { c.userData.w = w; if (oben) c.userData.oben = oben; R.objs.push(c); } }));
  }
  // Kellner: Körper + Winkarm (Drehpunkt Schulter)
  async function roomFigur(R, name, who, arm, wh) {
    const sc = await loadFigur(name); if (!alive) return;
    const k = sc.getObjectByName("k_koerper"), a = sc.getObjectByName("k_arm"); if (!k || !a) return;
    swapParts(R, who.children.filter(c => c !== arm).concat(arm.children), [k, a], wh, .5);
    who.add(k); arm.position.copy(a.position); a.position.set(0, 0, 0); arm.add(a);
  }
  // Tier: steht auf dem Boden (springt beim Antippen wie vorher)
  async function roomTier(R, name, pet, wp) {
    const sc = await loadFigur(name); if (!alive) return;
    const k = sc.getObjectByName("h_koerper"); if (!k) return;
    swapParts(R, [...pet.children], [k], wp, 0);
    pet.add(k); pet.position.set(.75, 0, -1.2); pet.rotation.y = -1.25; R.anim.petY = 0;   // im Profil, frei vor der Theke
  }
  function hitWord(i) {
    if (i == null || i < 0 || !room) return;
    const def = room.def, w = def.woerter[i]; api.say?.(w[0]); api.sound?.("good");
    const fresh2 = !room.found.has(i); room.found.add(i); room.lbls[i].classList.add("found"); room.lbls[i].querySelector("small").hidden = false;
    W.raum = W.raum || {}; W.raum[room.kind] = [...room.found]; api.save();
    $("#s-rcount").textContent = `${room.found.size} von ${def.woerter.length} Wörtern entdeckt`;
    if (w[2] === "tier") room.anim.jump = 1; if (w[2] === "person") room.anim.wave = 1.6;
    if (fresh2 && room.found.size === def.woerter.length) { api.sound?.("up"); api.confetti?.(); banner("Alles entdeckt!", def.fertig || "", 2200); }
  }
  // Schilder im Laden: Ankerpunkt = Mitte des Gegenstands (alle Teile des Wortes zusammen), Schild darüber,
  // Schilder schieben sich auseinander statt sich zu überdecken, eine dünne Linie zeigt auf den Gegenstand.
  const _rb = new THREE.Box3(), _rc3 = new THREE.Vector3();
  function placeRoomLabels(w, h) {
    const L0 = [];
    room.def.woerter.forEach((wd, i) => { const d = room.lbls[i], ps = room.objs.filter(o => o.userData.w === i); if (!ps.length) { d.style.display = "none"; d._ln && (d._ln.style.display = "none"); return; }
      ps[0].getWorldPosition(_rc3); const p0 = _rc3.clone();   // bei mehreren Tischen/Stühlen: nur der erste mit seinen Teilen
      _rb.makeEmpty(); ps.forEach(o => { if (o.getWorldPosition(_v).distanceTo(p0) < 1) _rb.expandByObject(o); }); _rb.getCenter(_rc3); if (ps[0].userData.oben) _rc3.y = _rb.max.y - ps[0].userData.oben; _v.copy(_rc3).project(rCam);   // Person: Punkt auf die Brust, nicht hinter die Theke
      const vis = _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05; d.style.display = vis ? "" : "none"; if (!d._ln) { d._ln = document.createElement("div"); d._ln.className = "s-rline"; d.before(d._ln); }
      d._ln.style.display = vis ? "" : "none"; if (!vis) return;
      const ax = (_v.x * .5 + .5) * w, ay = (-_v.y * .5 + .5) * h, bw = d.offsetWidth + 6, bh = d.offsetHeight + 6;
      L0.push({ d, ax, ay, bw, bh, x: clamp(ax, 8 + bw / 2, w - 8 - bw / 2), y: clamp(ay - 34 - bh / 2, 64 + bh / 2, h - 8 - bh / 2) }); });
    // Platz suchen: je Schild der erste freie Platz um den Gegenstand (oben, unten, seitlich, dann weiter weg),
    // der kein anderes Schild und keinen Ankerpunkt verdeckt; sonst der mit der kleinsten Überdeckung
    const put = [], top = 64, over = (x, y, bw, bh) => { let o = 0;
      for (const r of put) o += Math.max(0, (bw + r.bw) / 2 - Math.abs(x - r.x)) * Math.max(0, (bh + r.bh) / 2 - Math.abs(y - r.y));
      for (const r of L0) o += Math.max(0, bw / 2 + 10 - Math.abs(x - r.ax)) * Math.max(0, bh / 2 + 10 - Math.abs(y - r.ay)) * 4;
      return o; };
    L0.sort((a, b) => a.ay - b.ay);
    for (const q of L0) { let best = null, bo = Infinity;
      // ruhig halten: der alte Platz (relativ zum Gegenstand) bleibt, solange er frei ist
      const pv = q.d._off; if (pv) { const x = clamp(q.ax + pv[0], 8 + q.bw / 2, w - 8 - q.bw / 2), y = clamp(q.ay + pv[1], top + q.bh / 2, h - 8 - q.bh / 2); if (over(x, y, q.bw, q.bh) < 1) { q.x = x; q.y = y; put.push(q); continue; } }
      for (const dist of [30, 60, 95, 135, 180]) { for (const [ux, uy] of [[0, -1], [0, 1], [1, -.5], [-1, -.5], [1, .5], [-1, .5], [1, 0], [-1, 0]]) {
          const x = clamp(q.ax + ux * (dist + q.bw / 2), 8 + q.bw / 2, w - 8 - q.bw / 2), y = clamp(q.ay + uy * (dist + q.bh / 2), top + q.bh / 2, h - 8 - q.bh / 2), o = over(x, y, q.bw, q.bh) + dist * .01;
          if (o < bo) { bo = o; best = [x, y]; } }
        if (bo < 1) break; }
      q.x = best[0]; q.y = best[1]; q.d._off = [q.x - q.ax, q.y - q.ay]; put.push(q); }
    for (const q of L0) { const { d } = q; d.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-50%)`;
      const ex = q.x, ey = q.y + (q.ay > q.y ? q.bh / 2 - 3 : -q.bh / 2 + 3), dx = q.ax - ex, dy = q.ay - ey, len = Math.hypot(dx, dy);
      d._ln.style.width = Math.max(0, len - 4) + "px"; d._ln.style.transform = `translate(${ex}px,${ey}px) rotate(${Math.atan2(dy, dx)}rad)`; d._ln.classList.toggle("found", d.classList.contains("found")); }
  }
  async function enterRoom(kind) {
    hideSheet(); $("#s-fade").classList.add("on"); await new Promise(r => setTimeout(r, 380));
    if (!rooms[kind]) { rooms[kind] = buildRoom(kind); rooms[kind].kind = kind; }
    room = rooms[kind]; inRoom = true; rYaw = 0; rPitch = -.08;
    Object.values(rooms).forEach(r => r.lbls.forEach(d => { d.hidden = r !== room; if (d._ln) d._ln.hidden = r !== room; }));
    room.lbls.forEach((d, i) => { if (room.found.has(i)) { d.classList.add("found"); d.querySelector("small").hidden = false; } });
    $("#s-room").hidden = false; $("#s-labels").style.visibility = "hidden"; el.querySelector(".s-top").style.visibility = "hidden"; $("#s-bottom").style.visibility = "hidden";
    $("#s-rtitle").textContent = room.def.titel; $("#s-rcount").textContent = `${room.found.size} von ${room.def.woerter.length} Wörtern entdeckt · Tipp die Schilder an`;
    room.anim.wave = 2; $("#s-fade").classList.remove("on");
  }
  $("#s-out").onclick = async () => { $("#s-fade").classList.add("on"); await new Promise(r => setTimeout(r, 380)); inRoom = false; $("#s-room").hidden = true; $("#s-labels").style.visibility = ""; el.querySelector(".s-top").style.visibility = ""; $("#s-bottom").style.visibility = ""; $("#s-fade").classList.remove("on"); };

  // ---------- Schleife ----------
  const clock = new THREE.Clock(); let raf = 0, alive = true, T = 0;
  function resize() { if (geparkt) return; const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = rCam.aspect = w / h; rCam.fov = w < h ? 78 : 60; if (runde) camera.setViewOffset(w, h, 0, Math.round(h * runde.unten), w, h); camera.updateProjectionMatrix(); rCam.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();
  const _sf = new THREE.Vector3(), _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _st = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  function frame() {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta()); T += dt;
    const w = el.clientWidth, h = el.clientHeight;
    if (inRoom) {
      const A = room.anim; rCam.position.set(.3 + Math.sin(T * .3) * .05, 1.55, 3.6); rCam.rotation.set(rPitch, -rYaw, 0, "YXZ");
      if (A.wave > 0) { A.wave -= dt; A.arm.rotation.z = 2.4 + Math.sin(T * 9) * .4; } else A.arm.rotation.z = Math.sin(T * 1.5) * .1; A.who.rotation.y = Math.sin(T * .5) * .25;
      if (A.jump > 0) { A.jump -= dt * 1.5; A.pet.position.y = A.petY + Math.sin((1 - A.jump) * Math.PI) * .25; } else A.pet.scale.y = 1 + Math.sin(T * 2) * .04;
      renderer.render(room.sc, rCam);
      placeRoomLabels(w, h);
      return;
    }
    if (fly) { fly.k = Math.min(1, fly.k + dt / fly.dur); const e = ease(fly.k); for (const k of ["tx", "ty", "tz", "pol", "az", "hoch"]) cam[k] = lerp(fly.f[k], fly.t[k], e); cam.dist = lerp(fly.f.dist, fly.t.dist, e) + Math.sin(Math.PI * fly.k) * fly.hop; if (fly.k >= 1) { const r = fly.res; fly = null; r(); } }
    else if (!tour && !ptrs.size && !reduce && !STIL.nb && cam.dist > 60) cam.az += dt * (runde?.orbit || (runde?.blick ? .05 : .01));
    const tl = Math.hypot(cam.tx, cam.tz), RR = cam.frei ? FLYMAX : data.radius + 80; if (tl > RR) { cam.tx *= RR / tl; cam.tz *= RR / tl; }
    if (geh.an) gehStep(dt); else placeCam();
    himmelsVerlauf(); dunstWeite();
    bodenNah(); cafeNah();
    // Nahebene mit dem Abstand mitführen: mehr Tiefengenauigkeit in der Ferne, sonst flackern weit entfernte Flächen
    if (!geh.an) { const nr = TIEF.w > 0 || cam.dist < 60 ? clamp(cam.dist * .05 - .4, .3, 2) : clamp(cam.dist * .08, 2, 40); if (Math.abs(nr - camera.near) > (nr < 2 ? .1 : .5)) { camera.near = nr; camera.far = nr < 2 ? 3000 : 6000; camera.updateProjectionMatrix(); } }   // tief unten wie beim Spazieren: kurze Sichtweite, sonst flackert die Ferne
    WT.value += dt; BOOTE.schritt?.(dt); KANAL?.schritt?.(dt, WT.value); BAHN?.schritt?.(dt); LAEDEN?.schritt(camera.position); regen.step(dt); schnee.step(dt); TIERE.step(dt); if (STIL.nb) NB.uT.value += dt; stepGrow(dt); sites.forEach(s => stepSite(s, dt * bauTempo)); mitbauStep(); kach?.step(dt); kulStep(dt); stepNb(dt); stepSigns(dt); if (runde && rPin.visible) { rPin.position.y = rPin.userData.y + Math.sin(T * 3) * 1.2; rPin.rotation.y += dt; } stepFix(dt); stepBonus(dt); stepTalk(dt); stepGespraech(dt); modellStep(); stepSound(dt); stepSnow(dt); if (boats.length) stepBoats(dt);
    // Wahrzeichen wachsen aus dem Boden und bewegen sich
    // Detailstufen: 0 immer (Umriss), 1 bis mittlere Entfernung, 2 nur nah; Grenzen wachsen mit der Größe des Bauwerks
    marks.forEach(o => { if (!o.visible) return; const d = camera.position.distanceTo(o.position), t = o.userData.top || 20, n1 = Math.max(200, t * 3.6) * (small ? .8 : 1), n2 = Math.max(600, t * 8) * (small ? .8 : 1), L2 = d < n1 ? 2 : d < n2 ? 1 : 0;
      if (o.userData.lvNow !== L2) { o.userData.lvNow = L2; o.children.forEach(c => { if (c.userData.lv) c.visible = c.userData.lv <= L2; }); } });
    marks.forEach(o => { const u = o.userData; if (!o.visible) return; if (u.grow < 1) u.grow = Math.min(1, u.grow + dt / 1.4); o.scale.y = Math.max(.001, backOut(u.grow));
      if (u.spin) u.spin.rotation[u.horses ? "y" : "z"] += dt * u.speed; if (u.horses) u.horses.forEach((hh, k) => hh.position.y = 2 + Math.sin(T * 3 + k) * .5);
      if (u.cabins) { const ph = clamp((Math.sin(T * .18) * 1.25 + 1) / 2, 0, 1); u.cabins.forEach((c, k) => { const path = u.paths[k], d = path.len * (6 + (path.len - 12) * ease(k ? ph : 1 - ph)) / path.len, p = at(path, d);
        c.position.set(p.x - u.base[0], hAt(p.x, p.z) + u.bed + .3 - u.base[1], p.z - u.base[2]); c.rotation.y = p.a; }); } });
    stepViewSwap(); const uhr = new Date(), STD = hourOverride ?? uhr.getHours() + uhr.getMinutes() / 60 + uhr.getSeconds() / 3600;
    feinStep(dt);
    for (const o of marks) if (o.visible && o.userData.tick) o.userData.tick(T, NIGHT, STD);   // bewegte Teile an Wahrzeichen (Zeitball, Laser)
    baumLod(); ARTEN.zeit.value += dt;
    // Menschen
    figurenStart();
    people.forEach(p => {
      if (p.fest) { placePerson(p, p.fest.x, p.fest.z, p.fest.yaw, 0, Math.abs(Math.sin(T * 5 + p.fest.ph)) * .22); return; }   // jubelt bei der Eröffnungsfeier
      if (p.stand) { placePerson(p, p.x, p.z, Math.sin(T * .3 + p.k) * .5, 0, 0); return; }
      if (p.halt > 0) { p.halt -= dt; const o = p.mit; placePerson(p, p.px, p.pz, o ? Math.atan2(o.px - p.px, o.pz - p.pz) : 0, 0, 0); return; }   // bleibt fürs Gespräch stehen
      p.d += p.sp * dt * p.dir; if (p.d > p.r.len || p.d < 0) { if (Math.random() < .5) { p.dir *= -1; p.d = clamp(p.d, 0, p.r.len); } else { p.r = pickWay(); p.d = Math.random() * p.r.len; } }
      const q = at(p.r, p.d), yaw = q.a + (p.dir > 0 ? 0 : Math.PI), ph = T * p.sp * 5 / p.s + p.ph;
      placePerson(p, q.x + Math.cos(q.a) * p.side, q.z - Math.sin(q.a) * p.side, yaw, Math.sin(ph) * .55, Math.abs(Math.cos(ph)) * .05);
    });
    if (showPeople) { placeGroups(); tours.forEach(p => stepTourist(p, dt)); for (const k in tx) tx[k].instanceMatrix.needsUpdate = true; }
    for (const k in ppl) ppl[k].instanceMatrix.needsUpdate = true;
    figurenEnde();
    // Verkehr
    autosStart(); cars.forEach(c => stepCar(c, dt)); autosEnde(); for (const k in car) car[k].instanceMatrix.needsUpdate = true; headGlow.geometry.attributes.position.needsUpdate = true;
    buses.forEach(b => { b.d += 6 * dt * b.dir; if (b.d > busPath.len) { b.d = busPath.len; b.dir = -1; } if (b.d < 0) { b.d = 0; b.dir = 1; } const p = at(busPath, b.d), yaw = p.a + (b.dir > 0 ? 0 : Math.PI), lane = 4;
      b.g.position.set(p.x - Math.cos(yaw) * lane * SEITE, hAt(p.x, p.z), p.z + Math.sin(yaw) * lane * SEITE); b.g.rotation.y = yaw; });
    // Tauben
    birds.forEach((b, k) => {
      let x, y, z, yaw, pitch = 0, flap, sc = .8, sit = false;
      if (b.fly) { b.a += b.v * dt * (1 + b.scatter * 2); b.scatter = Math.max(0, b.scatter - dt * .35); const r = b.r + b.scatter * 50;
        x = home.x + Math.cos(b.a) * r; z = home.z + Math.sin(b.a) * r; y = b.y + Math.sin(T * 1.3 + k) * 3 + b.scatter * 25; yaw = -b.a + Math.PI; pitch = Math.cos(T * 1.3 + k) * .15;
        flap = Math.sin(T * .7 + b.ph) > .3 && !b.scatter ? .15 : Math.sin(T * 14 + b.ph) * .9; sc = .9; }
      else if (b.up > 0) { b.up += dt; const u = b.up; x = b.x + Math.sin(b.yaw) * u * 9; z = b.z + Math.cos(b.yaw) * u * 9; y = hAt(b.x, b.z) + .3 + u * u * 4 + u * 3; yaw = b.yaw; pitch = -.5; flap = Math.sin(T * 18 + b.ph) * 1.1;
        if (u > 5) { b.up = 0; Object.assign(b, plaza()); } }
      else { x = b.x; z = b.z; y = hAt(x, z) + .32; const hop = (T * .4 + b.ph) % 4; if (hop < .25) { b.x += Math.sin(b.yaw) * dt * 3; b.z += Math.cos(b.yaw) * dt * 3; y += Math.sin(hop / .25 * Math.PI) * .2; } if (hop > 3.9) b.yaw += (Math.random() - .5) * .3;
        yaw = b.yaw; flap = 0; pitch = Math.max(0, Math.sin(T * 5 + b.ph * 3)) ** 6 * .4; sc = .55; sit = true; }
      pM.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, 0, "YXZ")), _s.setScalar(sc));
      for (const k2 of ["body", "head", "neck", "tail", "beak"]) bird[k2].setMatrixAt(k, pM);
      for (const side of [0, 1]) { if (sit) pL.makeTranslation(side ? .2 : -.2, .2, .25).multiply(pR.makeRotationY(side ? Math.PI / 2 + .15 : Math.PI / 2 - .15)).multiply(pR.makeRotationX(side ? .35 : -.35)).multiply(pR.makeScale(.9, 1, .7));
        else pL.makeTranslation(side ? .22 : -.22, .12, .05).multiply(pR.makeRotationY(side ? 0 : Math.PI)).multiply(pR.makeRotationZ(flap));
        pL.premultiply(pM); bird.wing.setMatrixAt(k * 2 + side, pL); }
    });
    for (const k in bird) bird[k].instanceMatrix.needsUpdate = true;
    // Wolken, Nebel, Schatz, Feuerwerk, Teilchen
    HI.uZeit.value = (HI.uZeit.value + dt * .0016) % 10;   // 10 = ganze Bildbreiten in jeder Lage, darum kein Sprung
    clouds.forEach((g, d) => { if (!g) return; const u = g.userData; g.position.x = Math.sin(T * .08 + d) * 6; if (!u.lift) return; u.lift += dt / 2.6; const e = ease(Math.min(1, u.lift)); g.position.y = e * 140; g.children.forEach(s => s.material.opacity = .95 * (1 - e)); if (u.lift >= 1) { scene.remove(g); g.children.forEach(s => s.material.dispose()); clouds[d] = null; } });
    if (eiffel) eiffel.spark.material.opacity = NIGHT > .74 && (T % 20) < 6 ? (Math.random() > .5 ? 1 : .2) : 0;
    if (treasure) { const b = treasure.box; if (!treasure.found) { b.rotation.y += dt * 1.6; b.position.y = treasure.y + Math.sin(T * 2.4) * 1.2; treasure.beam.material.opacity = .28 + .1 * Math.sin(T * 3); }
      else if (treasure.t < 1) { treasure.t += dt / .9; b.scale.setScalar(1.6 + treasure.t * 2.5); b.position.y += dt * 18; b.rotation.y += dt * 9; treasure.beam.material.opacity = .35 * (1 - treasure.t); if (treasure.t >= 1) { b.visible = treasure.beam.visible = false; } } }
    for (let i = 0; i < PN; i++) if (pLife[i] > 0) { pLife[i] -= dt; const j = i * 3; pVel[j + 1] -= 16 * dt; pVel[j] *= .985; pVel[j + 2] *= .985; pPos[j] += pVel[j] * dt; pPos[j + 1] += pVel[j + 1] * dt; pPos[j + 2] += pVel[j + 2] * dt; if (pLife[i] <= 0) pPos[j + 1] = -999; }
    ptG.attributes.position.needsUpdate = true; ptG.attributes.color.needsUpdate = true;
    sonnenlaufStep(dt);
    // Schatten folgen dem Blick
    // Schattenausschnitt in festen Stufen und auf das Schatten-Raster eingerastet: sonst „schwimmen“ die Schattenkanten bei jeder Kamerabewegung und flackern
    const sz = Math.round(120 * Math.pow(1.3, Math.round(Math.log(clamp(cam.dist * .9, 120, 700) / 120) / Math.log(1.3)))), shc = sun.shadow.camera;
    if (shc.right !== sz) { shc.left = shc.bottom = -sz; shc.right = shc.top = sz; shc.near = 1; shc.far = 3000; shc.updateProjectionMatrix(); }
    { const f = _sf.copy(sun.userData.dir).normalize(), r = _sr.crossVectors(_up, f).normalize(), u = _su.crossVectors(f, r), tx = 2 * sz / sun.shadow.mapSize.x;
      _st.set(cam.tx, 0, cam.tz); const a = _st.dot(r), b = _st.dot(u); _st.addScaledVector(r, Math.round(a / tx) * tx - a).addScaledVector(u, Math.round(b / tx) * tx - b);
      sun.target.position.copy(_st); sun.position.copy(_st).addScaledVector(f, 1200); }
    renderer.render(scene, camera);
    // Schilder; überdecken sich zwei, bleibt das ältere stehen
    const taken = [];
    for (let i = labels.length - 1; i >= 0; i--) { const Lb = labels[i];
      if (Lb.life) { Lb.t += dt; Lb.y += dt * 3; if (Lb.t > Lb.life) { Lb.d.remove(); labels.splice(i, 1); continue; } Lb.d.style.opacity = Lb.t > Lb.life - .6 ? (Lb.life - Lb.t) / .6 : 1; }
      let y = Lb.y;
      if (Lb.mark) { const m = Lb.mark, on = markOn(m) && W.mk.includes(m.name); if (m.d > shownD) { Lb.d.style.display = "none"; continue; } const bau = !on && m.bau && markOn(m), txt = (on ? "★ " : bau ? "🏗️ " : "🔒 ") + m.name; if (Lb.d.textContent !== txt) { Lb.d.textContent = txt; Lb.d.classList.toggle("lock", !on && !bau); } y = hAt(m.x, m.z) + Lb.top + 4; }
      _v.set(Lb.x, y, Lb.z).project(camera); const x = (_v.x * .5 + .5) * w, yy = (-_v.y * .5 + .5) * h;
      let vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1; const bx = [x - 70, yy - 28, x + 70, yy];
      if (vis && (Lb.mark || Lb.wort) && taken.some(b => bx[0] < b[2] && bx[2] > b[0] && bx[1] < b[3] && bx[3] > b[1])) vis = false; if (vis) taken.push(bx);
      Lb.d.style.display = vis ? "" : "none"; if (vis) Lb.d.style.transform = `translate(${clamp(x, 8 + Lb.d.offsetWidth / 2, w - 8 - Lb.d.offsetWidth / 2)}px,${yy}px) translate(-50%,-100%)`; }
  }
  const onVis = () => { if (geparkt) { clearTimeout(parkUhr); parkUhr = setTimeout(wegwerfen, document.hidden ? 60e3 : 600e3); return; } if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf && alive) { clock.getDelta(); frame(); } };
  document.addEventListener("visibilitychange", onVis);

  rebuild(); hud(); applyTime(); placeCam();
  // Bis alle Shader übersetzt sind, bleibt der Hinweis stehen; das erste Bild kommt erst danach (siehe Ende von openCity)

  function restart() {
    if (!alive) return;
    try { close(true); } catch (e) {}
    if (relaunch === "lite") return openCity(cityUrl, root, api, opt);
    const m = document.createElement("div"); m.className = "stw"; m.innerHTML = `<div class="s-load">Dein Gerät schafft die 3D-Welt leider nicht.</div>`;
    const b = document.createElement("button"); b.className = "s-btn"; b.style.cssText = "position:absolute;left:14px;top:14px"; b.textContent = "✕"; b.onclick = () => { m.remove(); api.onClose(); }; m.append(b); root.append(m);
  }
  // ---------- Offen halten: schließen ohne wegzuwerfen, beim nächsten Öffnen nur das Neue einlesen ----------
  function wegwerfen() { if (GEPARKT?.el === el) GEPARKT = null; clearTimeout(parkUhr); if (alive) close(true); }
  function bildVonHier() { if (api.teil || !built || inRoom) return; const c = { ...cam }; try { startAnsicht(); placeCam(); renderer.render(scene, camera); bildMerken(cityUrl, tKey, W.built.length, renderer.domElement); } finally { Object.assign(cam, c); placeCam(); } }
  function parken() { schauAus();
    if (api.teil || !parkenOk() || !bereit || lite || relaunch || tour || runde || neuTeil || STIL.nb) return false;
    cancelAnimationFrame(raf); raf = 0; hideSheet(); snd.ac?.suspend?.(); try { speechSynthesis.cancel(); } catch (e) {}
    api.save(); geparkt = true; parkTag = new Date().toDateString(); el.style.display = "none"; GEPARKT = { el, cityUrl, root, state: api.state, zurueck, weg: wegwerfen }; parkUhr = setTimeout(wegwerfen, 600e3);
    return true;
  }
  // Gibt es Neues, das die offene Stadt nicht nachtragen kann (neues Viertel, neuer Stadtteil, neue Belohnung, neuer Tag), wird normal neu gebaut
  function zurueck(neu) {
    const karten = neu.cards(), u2 = neu.units ? neu.units() : [], st = Math.max(0, neu.streak?.() || 0), bon = st >= 14 ? 3 : st >= 7 ? 2 : st >= 3 ? 1 : 0;
    if (!alive || parkTag !== new Date().toDateString() || bon !== BONUS || ROOT.auf !== tKey) return null;
    if (bauHier && W.dist.length < DIST.length - 1 && u2.some(u => u.done && !W.dist.includes(u.key) && !elseDist.has(u.key) && !(W.alt || []).includes(u.key))) return null;
    const da = new Set(W.built.map(b => b.id)), dazu = bauHier ? karten.filter(c => c.level >= SIT && !da.has(c.id) && !elseIds.has(c.id)) : [];
    let platz = 0; for (let d = 0; d <= openD(); d++) for (const i of order[d]) if (owner[i] < 0) platz++; if (dazu.length > platz) return null;
    // ab hier wird übernommen
    Object.assign(api0, neu); Object.assign(api, neu); units = u2; levelOf.clear(); karten.forEach(c => levelOf.set(c.id, c.level));
    startBuilt = built = W.built.length; dazu.forEach(c => { const b = nextSlot(); place(b, W.built.length); W.built.push({ id: c.id, en: c.en, de: c.de, t: Date.now(), b }); });
    if (bauHier) W.wait = []; fresh = W.built.length - startBuilt; newDist.length = ups.length = 0; let blass = false;
    W.built.forEach((w, k) => { const t = tierNow(w), alt = W.tier[w.id] ?? 1; if (k >= startBuilt) shownTier[w.b] = t; else if (t > alt && t >= 2) ups.push(k); else { if ((shownTier[w.b] ?? 1) !== t) { shownTier[w.b] = t; blass = true; } W.tier[w.id] = t; } });
    if (api.gramPunkte) GP = ROOT.gp = Math.max(ROOT.gp || 0, api.gramPunkte() || 0);
    TR = neu.treasure; if (treasure && (treasure.found || !TR?.ready)) { scene.remove(treasure.box, treasure.beam); treasure = null; } const neuSchatz = !treasure; if (neuSchatz) schatzHin();
    KUL?.neu(); clearTimeout(parkUhr); geparkt = false; skip = false; el.style.display = ""; resize(); if (hourOverride === null) applyTime(); if (blass) rebuild(); hud(); snd.ac?.resume?.(); api.save();
    const vorher = Object.values(GB).reduce((a, b) => a + b, 0); verteile(); const steine = Object.values(GB).reduce((a, b) => a + b, 0) > vorher;
    clock.getDelta(); frame();
    if (fresh || ups.length || marks.some(o => markDone(o.userData.mk) && !W.mk.includes(o.userData.mk.name))) { weiter = true; intro(); } else { KUL?.los(); if (steine) hud(); if (neuSchatz && treasure) finishIntro(); }
    return ERGEBNIS;
  }
  function schliessen() {
    if (inRoom) { inRoom = false; $("#s-room").hidden = true; $("#s-labels").style.visibility = ""; el.querySelector(".s-top").style.visibility = ""; $("#s-bottom").style.visibility = ""; $("#s-fade").classList.remove("on"); }
    if (geh.an) gehenSofortAus(); if (fly) { const q = fly.res; fly = null; q?.(); }
    const bild = !tour && !runde && !STIL.nb;
    if (parken()) { api.onClose(); if (bild) setTimeout(() => { if (geparkt && alive) bildVonHier(); }, 400); }   // erst zurück zur App, dann das Bild
    else { if (bild) bildVonHier(); close(); }
  }
  function close(keep) {
    alive = false; geschlossen = true; cancelAnimationFrame(raf); clearInterval(timeTimer); try { snd.ac?.close(); } catch (e) {}
    removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis);
    if (tour) { W.seen = W.built.length; W.dSeen = openD(); W.built.forEach(w => W.tier[w.id] = tierNow(w)); marks.forEach(o => { if (markDone(o.userData.mk) && !W.mk.includes(o.userData.mk.name)) W.mk.push(o.userData.mk.name); }); api.save(); }
    const free = s => s.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose?.(); m.normalMap?.dispose(); m.dispose(); }); });
    free(scene); Object.values(rooms).forEach(r => { free(r.sc); r.anim.tex.forEach(t => t.dispose()); });
    dispose.forEach(t => t.dispose()); renderer.dispose(); renderer.forceContextLoss?.();
    el.remove(); if (keep !== true) api.onClose();
  }
  $("#s-close").onclick = schliessen;
  // nur für Tests und den Entwurf: Lernen nachspielen, ohne Daten anzufassen
  // ---------- Lernrunde in Paris (Probe 17.12.): die App fragt wie immer, die Stadt ist nur die Bühne ----------
  // Gezählt und bewertet wird nur in der App (gleiche Auswahl, Reihenfolge, Karten). Die Stadt fliegt zum Haus des Wortes, lädt den nächsten Halt vor und zeigt das Ergebnis.
  const FC = ["#FFFFFF", "#D9534F", "#E8913A", "#E3C53B", "#A9C94A", "#7CB85A", "#3F9C8A", "#4F8FC9"], FCT = ["#1B2A6B", "#fff", "#fff", "#1B2A3B", "#1B2A3B", "#fff", "#fff", "#fff"];
  const kxR = Math.cos(LAT * Math.PI / 180) * 111320;
  function rPos(s) { const k = W.built.findIndex(b => b.id === s.id);
    if (k >= 0 && W.built[k].b != null && W.built[k].b >= 0) { const i = W.built[k].b, m = meta[i]; return { x: m.x, z: m.z, y: m.top, i }; }
    if (s.bauen) { if (s.plot == null || (owner[s.plot] >= 0 && owner[s.plot] !== 1e9)) { s.plot = s.art ? echtesHaus(s.art) : nextSlot(); if (s.plot >= 0) owner[s.plot] = 1e9; } if (s.plot >= 0) { const m = meta[s.plot]; return { x: m.x, z: m.z, y: m.g + 2, i: null, plot: s.plot }; } }   // Wort ohne Haus: sein künftiger Bauplatz
    const x = s.lon != null ? (s.lon - LON) * kxR : 0, z = s.lat != null ? -(s.lat - LAT) * 110540 : 0; return { x, z, y: hAt(x, z) + (s.h || 22), i: null }; }
  // Wort passt zu einem echten Gebäude (z. B. Bäckerei = echte Bäckerei aus OpenStreetMap): das nächste freie davon wird sein Bauplatz
  function echtesHaus(art) { let best = -1, bd = 1e9; for (let i = 0; i < N; i++) { const m = meta[i]; if (m.shop !== art || owner[i] >= 0 || m.d > openD()) continue; const d = Math.hypot(m.x - home.x, m.z - home.z); if (d < bd) { bd = d; best = i; } } return best >= 0 ? best : nextSlot(); }
  function rSchild(Lb, s, lv, auf) { Lb.d.textContent = auf ? `${s.en} · ${lv || "neu"}` : `? · ${lv ? "Fach " + lv : "neues Wort"}`; Object.assign(Lb.d.style, { background: FC[lv] || FC[0], borderColor: lv ? FC[lv] : "#1B2A6B", color: FCT[lv] || "#1B2A6B" }); }
  // Zeiger über dem Haus des Wortes (Fachfarbe), schwebt leicht
  const rPin = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6, 18).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: "#fff", fog: false })); rPin.visible = false; rPin.renderOrder = 5; scene.add(rPin);
  function rPinAn(p, lv) { rPin.material.color.set(lv ? FC[lv] : "#FFFFFF"); rPin.userData.y = p.y + 9; rPin.position.set(p.x, p.y + 9, p.z); rPin.visible = true; }
  function rVor(k) { const s = runde?.stops[k]; if (!s) { preP = null; kach?.pre(null); return; } const p = rPos(s); preP = p; kach?.pre(p.x, p.z); }
  // ---------- Fotoreihen-Probe (17.12.): Nebel wie echter Bodennebel (Höhennebel mit Schwaden), der um gebaute Häuser aufreißt ----------
  const NB = { uNebel: { value: 0 }, uFall: { value: 1 / 9 }, uBase: { value: 0 }, uMask: { value: null }, uMaskR: { value: 1200 }, uT: { value: 0 }, uFarbe: { value: C("#E4E7EA") }, uWeiss: { value: 0 }, uHell: { value: 1 }, uDunst: { value: 1 / 650 }, uSchnee: WETTER.schnee, uSchneeH: WETTER.schneeH };
  { const cv = document.createElement("canvas"); cv.width = cv.height = 512; NB.cv = cv; NB.uMask.value = new THREE.CanvasTexture(cv); }
  function nebelPatch(mat) { if (mat.userData.nebel || mat.isShaderMaterial || mat.fog === false || mat.isLineBasicMaterial || mat.isPointsMaterial || mat.isSpriteMaterial) return; mat.userData.nebel = 1;
    // ganz: kleine Dinge (Bäume, Autos, Menschen) nehmen die Farbe an ihrem Fußpunkt, damit nie ein Baum halb weiß, halb grün ist
    const ganz = !!mat.userData.ganz, prev = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); Object.assign(sh.uniforms, NB);
      sh.vertexShader = "varying vec3 vNW; varying vec2 vMQ; varying float vNY;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 nw = vec4(transformed, 1.0), n0 = vec4(0.0, 0.0, 0.0, 1.0);\n#ifdef USE_INSTANCING\nnw = instanceMatrix * nw; n0 = instanceMatrix * n0;\n#endif\nvNW = (modelMatrix * nw).xyz; vec3 wn = mat3(modelMatrix) * normal; vNY = dot(wn, wn) > 1e-8 ? wn.y / length(wn) : 0.0; vMQ = " + (ganz ? "(modelMatrix * n0).xz" : "vNW.xz") + "; }");
      sh.fragmentShader = "varying vec3 vNW; varying vec2 vMQ; varying float vNY; uniform float uNebel, uFall, uBase, uMaskR, uT, uWeiss, uHell, uDunst, uSchnee, uSchneeH; uniform vec3 uFarbe; uniform sampler2D uMask;\nfloat nbH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat nbN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(nbH(i), nbH(i + vec2(1, 0)), f.x), mix(nbH(i + vec2(0, 1)), nbH(i + vec2(1, 1)), f.x), f.y); }\n" +
        sh.fragmentShader.replace("#include <fog_fragment>", `${mat.userData.kul ? "" : `if (uWeiss > 0.0) { vec2 mq = vMQ / (2.0 * uMaskR) + 0.5; float cm = texture2D(uMask, mq).g; float wn = 0.6 * nbN(vMQ * 0.045) + 0.4 * nbN(vMQ * 0.13 + 7.3);
          cm = smoothstep(0.22, 0.62, cm + (wn - 0.5) * 0.45); float gr = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
          vec3 gips = vec3(0.97, 0.955, 0.93) * clamp(gr * 1.25 + 0.3 * uHell + ${ganz ? "0.22 * uHell" : "0.0"}, 0.0, 1.06); gl_FragColor.rgb = mix(gl_FragColor.rgb, gips, uWeiss * (1.0 - cm)); }`}
        if (uSchnee > 0.0) { float sn = smoothstep(0.5, 0.88, vNY) * (0.75 + 0.25 * nbN(vNW.xz * 0.35)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.9, 0.93, 0.97) * uSchneeH, sn * uSchnee); }   // Schnee liegt auf allem, was nach oben zeigt
        #include <fog_fragment>
        #ifdef USE_FOG
        { float ad = max(length(vNW - cameraPosition) - 80.0, 0.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, (1.0 - exp(-ad * uDunst)) * 0.55); }   // Luftperspektive: Ferne wird blasser (David 23.12.)
        #endif
        if (uNebel > 0.0) { vec3 rd = vNW - cameraPosition; float dist = length(rd); float ch = cameraPosition.y - uBase, fh = vNW.y - uBase, dy = fh - ch;
          float I = abs(dy) < 0.05 ? exp(-uFall * ch) * dist : dist * (exp(-uFall * ch) - exp(-uFall * fh)) / (uFall * dy);
          vec2 q = vNW.xz * 0.011 + vec2(uT * 0.015, uT * 0.006); float sw = 0.45 + 0.9 * (0.6 * nbN(q) + 0.4 * nbN(q * 2.7 + 3.1));
          float clr = texture2D(uMask, vNW.xz / (2.0 * uMaskR) + 0.5).r;
          float fo = 1.0 - exp(-uNebel * I * sw * (1.0 - 0.9 * clr)); gl_FragColor.rgb = mix(gl_FragColor.rgb, uFarbe, clamp(fo, 0.0, 0.97)); }`); };
    const pk = mat.customProgramCacheKey.call(mat); mat.customProgramCacheKey = () => (ganz ? "nebelg|" : "nebel|") + (mat.userData.kul ? "kul|" : "") + pk; mat.needsUpdate = true; }
  // Bäume, Autos und Menschen: Farbe je Stück (siehe nebelPatch „ganz“)
  function kleinSet() { const k = new Set([treeI, trunkI, AUTO.taxi, HELM]); ARTEN.liste.forEach(A => [A.ast, A.bl, A.astM, A.blM].forEach(x => k.add(x)));
    AUTO.typen.forEach(t => Object.values(t.teile).forEach(x => k.add(x))); FIG.slots.forEach(f => Object.values(f.teile).forEach(x => k.add(x))); FIG.nah.forEach(f => k.add(f.im)); return k; }
  function nebelAlle() { scene.traverse(o => { if (!(o.isMesh || o.isInstancedMesh) || !o.material || o.userData.noNebel) return;
    if (o.isInstancedMesh && o.userData.klein == null) o.userData.klein = kleinSet().has(o);
    [].concat(o.material).forEach(m => { if (o.userData.klein && !m.userData.nebel) m.userData.ganz = 1; nebelPatch(m); }); }); }
  function nebelMaske() { const g = NB.cv.getContext("2d"), R = NB.uMaskR.value, px = v => (v / (2 * R) + .5) * 512; g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512);
    const KR = [0, .5, .78, 1], fleck = (x, z, r, k) => { const gr = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), r / (2 * R) * 512); gr.addColorStop(0, `rgba(0,${Math.round(255 * k)},0,1)`); gr.addColorStop(.5, `rgba(0,${Math.round(200 * k)},0,1)`); gr.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = gr; g.beginPath(); g.arc(px(x), px(z), r / (2 * R) * 512, 0, 7); g.fill(); };
    const hole = (x, z, r) => { const gr = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), r / (2 * R) * 512); gr.addColorStop(0, "rgba(255,0,0,1)"); gr.addColorStop(.55, "rgba(217,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = gr; g.beginPath(); g.arc(px(x), px(z), r / (2 * R) * 512, 0, 7); g.fill(); };
    g.globalCompositeOperation = "lighter"; for (let k = 0; k < built; k++) { const m = meta[W.built[k].b]; hole(m.x, m.z, 26 + m.r); fleck(m.x, m.z, 34 + m.r * 1.3, KR[shownTier[W.built[k].b] || 1]); }
    if (STIL.wz) marks.forEach(o => { const mk = o.userData.mk; if (o.parent && o.visible) { hole(mk.x, mk.z, (VIEWD[mk.type] || 90) * .9); fleck(mk.x, mk.z, (VIEWD[mk.type] || 90) * .8, 1); } });
    g.globalCompositeOperation = "source-over"; NB.uMask.value.needsUpdate = true; }
  const marksAus = [];
  function modellAn(an) { modellLook = an; weissStep(); NB.uWeiss.value = an ? 1 : 0; STIL.wz = an; NB.uHell.value = 1 - NIGHT; ML.t = 0;
    if (!an && ML.sp.length) { ML.sp.forEach(l => scene.remove(l, l.target)); ML.sp = []; ML.m = null; scene.traverse(x => { if (x.material) [].concat(x.material).forEach(mm => mm.needsUpdate = true); }); }
    lookBtn?.(); }
  // Scheinwerfer: feste 4 Lichter (kein Neuübersetzen der Shader), sie wandern zum nächsten fertigen Wahrzeichen; Sparmodus ohne
  function strahlerStep() { if (lite) return;
    if (!ML.sp.length) { for (let k = 0; k < 4; k++) { const l = new THREE.SpotLight("#FFD9A0", 0, 1, .62, .55, 0); scene.add(l, l.target); ML.sp.push(l); } scene.traverse(x => { if (x.material) [].concat(x.material).forEach(mm => mm.needsUpdate = true); }); }
    let best = null, bd = 1e9; marks.forEach(o => { if (!o.parent || !o.visible) return; const mk = o.userData.mk, d = Math.hypot(mk.x - cam.tx, mk.z - cam.tz); if (d < bd) { bd = d; best = o; } });
    if (best !== ML.m) { ML.m = best; ML.ok = false; if (best) { const bb = new THREE.Box3().setFromObject(best), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), rr = Math.max(sz.x, sz.z) * .5 + 8, hh = sz.y;
      if (isFinite(hh) && hh >= 6 && rr <= 400) { ML.ok = true; ML.sp.forEach((l, k) => { const a = k * Math.PI / 2 + .6; l.distance = rr * 3.2; l.position.set(c.x + Math.cos(a) * rr * 1.05, bb.min.y + 1.5, c.z + Math.sin(a) * rr * 1.05); l.target.position.set(c.x, bb.min.y + hh * .62, c.z); l.target.updateMatrixWorld(); }); } } }
    ML.sp.forEach(l => l.intensity = ML.ok ? ab(.45, .62) * 3.2 : 0); }
  function modellStep() { const now = performance.now(); if (!ML.bereit || now < ML.t) return; ML.t = now + 1500; nebelAlle(); if (!modellLook) return; NB.uHell.value = 1 - NIGHT; nebelMaske(); strahlerStep(); }
  // ---------- Bau-Vorschau (David 22.12.2026): ein Haus oder ein Wahrzeichen per Regler in Bauabschnitten zeigen, mit Gerüst ----------
  // Nur für Vorschau-Seiten (london-vorschau.html); im Spiel nicht benutzt. Ändert keinen Spielstand.
  const BV = { haus: null };
  function bvHausWeg() { const h = BV.haus; if (!h) return; scene.remove(h.g, h.ger); h.g.traverse(o => { o.geometry?.dispose(); }); h.ger.traverse(o => o.geometry?.dispose()); BV.haus = null; }
  function bvHausNeu() {
    bvHausWeg(); const tx = cam.tx, tz = cam.tz; let best = -1, bd = 1e9;
    for (let i = 0; i < N; i++) { const m = meta[i]; if (owner[i] >= 0 || m.kind === 6 || m.a < 60 || m.a > 400) continue; const q = Math.hypot(m.x - tx, m.z - tz); if (q < bd) { bd = q; best = i; } }
    if (best < 0) for (let i = 0; i < N; i++) { const q = Math.hypot(meta[i].x - tx, meta[i].z - tz); if (meta[i].a > 60 && q < bd) { bd = q; best = i; } }
    if (best < 0) return null;
    const i = best, m = meta[i], tier = 3, walls = Bag(), other = Bag(), gb = Bag(), rb = Bag(); house(i, walls, other, tier, [-m.x, -m.lo, -m.z], gb, rb);
    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), m.lo), mit = mat => { const c = mat.clone(); c.clippingPlanes = [clip]; return c; };
    const g = new THREE.Group(); g.add(meshOf(walls, mit(wallMatF)), meshOf(gb, mit(groundMat)), meshOf(other, mit(flatMat)), meshOf(rb, mit(roofMat))); g.position.set(m.x, m.lo, m.z); scene.add(g);
    // Gerüst: Stiele alle ~2,5 m rund um den Grundriss (1 m Abstand), Bohlen und Geländer je 2 m Höhe
    const H = m.top - m.lo + 2, aus = [], n = m.pts.length;
    for (let k = 0; k < n; k++) { const [x0, z0] = m.pts[k], [x1, z1] = m.pts[(k + 1) % n], L = Math.hypot(x1 - x0, z1 - z0); if (L < .5) continue;
      const nx = (z1 - z0) / L, nz = -(x1 - x0) / L, st = Math.max(1, Math.round(L / 2.5)); aus.push({ x0: x0 + nx * 1.1, z0: z0 + nz * 1.1, x1: x1 + nx * 1.1, z1: z1 + nz * 1.1, L, st, nx, nz }); }
    // Richtung nach außen prüfen (Grundriss gegen den Uhrzeigersinn oder mit): Stiel muss weiter von der Mitte weg sein als die Kante
    aus.forEach(e => { const mx = (e.x0 + e.x1) / 2, mz = (e.z0 + e.z1) / 2; if (Math.hypot(mx - m.x, mz - m.z) < Math.hypot(mx - e.nx * 2.2 - m.x, mz - e.nz * 2.2 - m.z)) { e.x0 -= e.nx * 2.2; e.z0 -= e.nz * 2.2; e.x1 -= e.nx * 2.2; e.z1 -= e.nz * 2.2; } });
    const lagen = Math.ceil(H / 2), stiele = [], bohlen = [], netz = [];
    aus.forEach(e => { for (let s2 = 0; s2 <= e.st; s2++) { const f = s2 / e.st; stiele.push([e.x0 + (e.x1 - e.x0) * f, e.z0 + (e.z1 - e.z0) * f]); }
      for (let l = 1; l <= lagen; l++) bohlen.push({ e, y: l * 2 }); });
    const ger = new THREE.Group(), stahl = new THREE.MeshLambertMaterial({ color: "#9AA3A8" }), holz = new THREE.MeshLambertMaterial({ color: "#B8874E" }), grn = new THREE.MeshLambertMaterial({ color: "#2F7D4A", transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false });
    const sG = new THREE.CylinderGeometry(.05, .05, 1, 5).translate(0, .5, 0), sI = new THREE.InstancedMesh(sG, stahl, stiele.length); ger.add(sI);
    const bG = new THREE.BoxGeometry(1, .06, .7), bI = new THREE.InstancedMesh(bG, holz, bohlen.length); ger.add(bI);
    const rG = new THREE.BoxGeometry(1, .05, .05), rI = new THREE.InstancedMesh(rG, stahl, bohlen.length); ger.add(rI);
    const nG = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), nI = new THREE.InstancedMesh(nG, grn, aus.length); ger.add(nI);
    // Kran neben dem Haus
    const kr = new THREE.Group(), gelb = new THREE.MeshLambertMaterial({ color: "#F2B705" }), kh = H + 8;
    kr.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, kh, 1.1).translate(0, kh / 2, 0), gelb)); const ausl = new THREE.Mesh(new THREE.BoxGeometry(m.r * 2 + 10, .9, .9).translate(m.r + 3, kh, 0), gelb); kr.add(ausl);
    kr.add(new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 1.6).translate(-3, kh, 0), new THREE.MeshLambertMaterial({ color: "#666" })));
    const seil = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 4).translate(0, -.5, 0), stahl), last = new THREE.Mesh(new THREE.BoxGeometry(1.6, .5, 1), holz); kr.add(seil, last);
    const ka = Math.atan2(m.z - cam.tz, m.x - cam.tx) + Math.PI * .75, kx = m.x + Math.cos(ka) * (m.r + 5), kz = m.z + Math.sin(ka) * (m.r + 5); kr.position.set(kx, hAt(kx, kz), kz); ger.add(kr);
    ger.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); scene.add(ger);
    BV.haus = { i, m, g, ger, clip, stiele, bohlen, aus, sI, bI, rI, nI, kr, seil, last, ausl, H, kh, lagen };
    flyTo(m.x, m.g + m.h * .4, m.z, clamp(m.h * 3 + m.r * 5, 40, 120), 1.1, undefined, 1.2); bvHaus(0); return m.name || "Haus";
  }
  const _hvM = new THREE.Matrix4(), _hvQ = new THREE.Quaternion(), _hvS = new THREE.Vector3(), _hvP = new THREE.Vector3(), _hvY = new THREE.Vector3(0, 1, 0);
  function bvHaus(p) { const h = BV.haus; if (!h) return; const m = h.m, top = m.top - m.lo;
    // Abschnitte: 0–.08 Baugrube/Gerüst kommt · .08–.85 Mauern Stockwerk für Stockwerk · .85–.93 Dach · .93–1 Gerüst und Kran weg
    const wand = p < .08 ? .02 : p < .85 ? .02 + (p - .08) / .77 * (m.h * .82) : p < .93 ? m.h * .82 + (p - .85) / .08 * (top - m.h * .82 + .5) : top + 5;
    h.clip.constant = m.lo + wand; const gh = p < .08 ? p / .08 * 2 : p < .93 ? Math.min(h.H, wand + 2.2) : Math.max(0, h.H * (1 - (p - .93) / .07)), weg = p >= .995;
    h.ger.visible = !weg && gh > .05;
    h.stiele.forEach(([x, z], k) => { const y = hAt(x, z); _hvM.compose(_hvP.set(x, y, z), _hvQ.identity(), _hvS.set(1, Math.max(.01, gh + m.lo - y + 1), 1)); h.sI.setMatrixAt(k, _hvM); }); h.sI.instanceMatrix.needsUpdate = true;
    h.bohlen.forEach(({ e, y }, k) => { const vis = y <= gh, mx = (e.x0 + e.x1) / 2, mz = (e.z0 + e.z1) / 2, a = Math.atan2(e.z1 - e.z0, e.x1 - e.x0);
      _hvQ.setFromAxisAngle(_hvY, -a); _hvM.compose(_hvP.set(mx, m.lo + y, mz), _hvQ, _hvS.set(vis ? e.L + 2.2 : 0, 1, vis ? 1 : 0)); h.bI.setMatrixAt(k, _hvM);
      _hvM.compose(_hvP.set(mx + e.nx * .4, m.lo + y + 1, mz + e.nz * .4), _hvQ, _hvS.set(vis ? e.L + 2.2 : 0, 1, vis ? 1 : 0)); h.rI.setMatrixAt(k, _hvM); });
    h.bI.instanceMatrix.needsUpdate = h.rI.instanceMatrix.needsUpdate = true;
    h.aus.forEach((e, k) => { const a = Math.atan2(e.z1 - e.z0, e.x1 - e.x0); _hvQ.setFromAxisAngle(_hvY, -a); _hvM.compose(_hvP.set((e.x0 + e.x1) / 2 + e.nx * .45, m.lo + 1, (e.z0 + e.z1) / 2 + e.nz * .45), _hvQ, _hvS.set(e.L + 2.2, Math.max(.01, gh - 1), 1)); h.nI.setMatrixAt(k, _hvM); }); h.nI.instanceMatrix.needsUpdate = true;
    const dx = m.x - h.kr.position.x, dz = m.z - h.kr.position.z, ab = Math.hypot(dx, dz) * (.75 + .25 * Math.sin(p * 40));   // Ausleger zeigt aufs Haus und schwenkt ein wenig
    h.kr.visible = p < .97; h.kr.rotation.y = Math.atan2(-dz, dx) + Math.sin(p * 23) * .25; const lh = h.kh - (m.lo + wand + 1.5 - h.kr.position.y); h.seil.position.set(ab, h.kh, 0); h.seil.scale.y = Math.max(.5, lh); h.last.position.set(ab, h.kh - lh, 0); }
  function bvMark(name, p) { const s2 = alleSites().find(x => x.mk.name === name); if (!s2) return false; sites.forEach(x => { if (x !== s2 && x.force != null) { x.force = null; } });
    s2.force = p; if (p < 1) { s2.finished = false; s2.fall = 0; s2.g.visible = true; s2.g.position.y = 0; s2.g.scale.setScalar(1); s2.p = s2.pGoal = s2.pRes = p; siteLevel(s2, p); } return true; }
  const bauVorschau = { haus: () => bvHausNeu(), hausStufe: p => bvHaus(p), hausWeg: bvHausWeg,
    wahrzeichen: () => alleSites().map(x => x.mk.name),
    zeige(name) { const o = marks.find(x => x.userData.mk.name === name); if (!o) return; const mk = o.userData.mk, b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
      flyTo(mk.x, b.min.y + sz.y * .35, mk.z, clamp(Math.max(sz.x, sz.z) * 1.6, 60, 380), 1.05, undefined, 1.4); },
    stufe: (name, p) => bvMark(name, p) };
  const stilApi = {
    // o: { look: "leer"|"normal"|"modell"|"skizze", anteil: 0..1, stufen: true, wz: bool, bau: 0..1, nebel: Dichte, fall, farbe, stunde, licht: bool }
    set(o = {}) { STIL.nb = true;
      if (o.look) STIL.look = o.look;
      if (o.alle && W.dist.length < DIST.length - 1) { while (W.dist.length < DIST.length - 1) W.dist.push("foto:" + W.dist.length); shownD = W.dSeen = openD(); clouds.forEach((g, d) => { if (g) { scene.remove(g); clouds[d] = null; } }); marks.forEach((q, i) => { if (q.userData.leer) { scene.remove(q); marks[i] = markBau(q.userData.mk); if (bauNoetig(marks[i]) && !W.mk.includes(q.userData.mk.name)) makeSite(marks[i]); } }); }
      if (o.anteil != null) { const all = []; for (let d = 0; d <= shownD; d++) all.push(...order[d]); const k = Math.round(all.length * o.anteil), rnd = i => (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const dm = Math.max(1, ...all.map(i => Math.hypot(meta[i].x - home.x, meta[i].z - home.z))), key = i => .7 * Math.abs(rnd(i)) + .3 * Math.hypot(meta[i].x - home.x, meta[i].z - home.z) / dm; const pick = all.slice().sort((a, b) => key(a) - key(b)).slice(0, k);
        owner.fill(-1); cnt.fill(0); W.built = []; pick.forEach((b, n) => { place(b, n); W.built.push({ id: "s" + b, en: "", b }); const r = Math.abs(rnd(b + 7)); shownTier[b] = r < .05 * o.anteil + .02 ? 3 : r < .4 ? 2 : 1; }); built = W.seen = W.built.length; }
      if (o.wz != null) { STIL.wz = o.wz; marks.forEach(m => { if (!o.wz && m.parent) { scene.remove(m); marksAus.push(m); } }); if (o.wz) marksAus.splice(0).forEach(m => scene.add(m)); }
      if (o.bau != null) alleSites().forEach(x => { x.force = o.bau; if (o.bau < 1) { x.finished = false; x.fall = 0; x.g.visible = true; x.g.position.y = 0; x.g.scale.setScalar(1); x.p = x.pGoal = x.pRes = o.bau; siteLevel(x, o.bau); } });
      if (o.stunde != null) { hourOverride = o.stunde; applyTime(); }
      if (o.licht != null) STIL.licht = o.licht;
      STIL.matDunkel.emissiveIntensity = 0;
      NB.uHell.value = 1 - NIGHT; if (o.weiss != null) NB.uWeiss.value = o.weiss;
      if (o.strahler != null) { (STIL.sp || []).forEach(l => { scene.remove(l); scene.remove(l.target); }); STIL.sp = [];
        if (o.strahler > 0) marks.forEach(m => { if (!m.parent) return; const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.z) * .5 + 8, h = sz.y;
          if (!isFinite(h) || h < 6 || r > 400) return;
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .6, l = new THREE.SpotLight("#FFD9A0", o.strahler * 3.2, r * 3.2, .62, .55, 0);
            l.position.set(c.x + Math.cos(a) * r * 1.05, bb.min.y + 1.5, c.z + Math.sin(a) * r * 1.05); l.target.position.set(c.x, bb.min.y + h * .62, c.z); scene.add(l, l.target); STIL.sp.push(l); } });
        scene.traverse(x => { if (x.material) [].concat(x.material).forEach(mm => mm.needsUpdate = true); }); }
      if (o.nebel != null) NB.uNebel.value = o.nebel; if (o.fall != null) NB.uFall.value = o.fall; if (o.farbe) NB.uFarbe.value.set(o.farbe);
      NB.uBase.value = hAt(home.x, home.z);
      rebuild(); hud(); nebelAlle(); nebelMaske(); },
    nebelAlle, cam: (x, y, z, dist, pol, az) => { if (fly) { const r = fly.res; fly = null; r?.(); } cam.tx = x; cam.ty = y; cam.tz = z; cam.dist = dist; cam.pol = pol; cam.az = az; cam.hoch = 0; cam.frei = true; placeCam(); },
    marks: () => marks.map(o => ({ name: o.userData.mk.name, x: o.userData.mk.x, z: o.userData.mk.z })), home: () => ({ ...home }), NB, _S: STIL
  };
  const rundeApi = {
    start(stops, unten = .28) { runde = { stops, lb: null, blick: false, unten }; resize(); el.classList.add("runde"); hideSheet?.(); cam.frei = true; rVor(0); },
    zu(id, lv) { if (!runde) return; const k = runde.stops.findIndex(s => s.id === id); if (k < 0) return; const s = runde.stops[k], p = rPos(s); runde.blick = false;
      if (runde.lb) { runde.lb.d.remove(); labels.splice(labels.indexOf(runde.lb), 1); runde.lb = null; }
      const d = Math.hypot(p.x - cam.tx, p.z - cam.tz), dur = clamp(1 + d / 900, 1.2, 2.8), t0 = performance.now();
      flyTo(p.x, p.y - 4, p.z, s.dist || 240, s.pol || .9, cam.az + .5, dur, Math.min(650, 120 + d * .35)).then(() => { if (!runde) return; const near = kach ? kach.tiles.filter(t => Math.hypot(t.cx - p.x, t.cz - p.z) < 400) : [];
        rundeApi.mess.push({ wort: s.en, flugS: +((performance.now() - t0) / 1000).toFixed(1), kachelnFertig: `${near.filter(t => t.lv.near || t.lv.mid).length}/${near.length}` }); });
      const Lb = label("", p.x, p.y + 14, p.z, "s-rw"); rSchild(Lb, s, lv, false); rPinAn(p, lv); runde.lb = Lb; runde.k = k;
      setTimeout(() => rVor(k + 1), dur * 1000 * .6); return dur; },
    antwort(id, ok, lv) { if (!runde?.lb) return; const s = runde.stops[runde.k], p = rPos(s); rSchild(runde.lb, s, lv, true); runde.lb.d.classList.add(ok ? "ok" : "nein"); rPin.material.color.set(lv ? FC[lv] : "#FFFFFF");
      runde.warte = 0; runde.bau = null; if (!ok) { api.sound?.("bad"); return; }
      api.sound?.("good"); burst(p.x, p.y + 3, p.z, 50, "conf");
      // Haus entsteht erst nach „Weiter“ (David 17.12.): hier nur merken, gebaut wird in bauJetzt()
      if ((p.i != null && (shownTier[p.i] ?? 1) !== tierOf(lv)) || (p.i == null && p.plot != null && lv >= SIT)) runde.bau = { s, p, lv }; },
    // baut das gemerkte Haus: neues Haus auf dem Bauplatz (ab Fach 3) oder das Haus wächst in die neue Stufe; gibt die Dauer in ms zurück
    neuesHaus() { if (!runde?.bau || runde.bau.p.i != null) return null; const m = meta[runde.bau.p.plot]; return { name: m?.name || "", echt: !!runde.bau.s.art && m?.shop === runde.bau.s.art }; },
    bauJetzt() { const B = runde?.bau; if (!B) return 0; runde.bau = null; const { s, p, lv } = B, t = tierOf(lv);
      let i = p.i; if (i == null) { i = p.plot; place(i, W.built.length); W.built.push({ id: s.id, en: s.en, de: s.de || "", t: Date.now(), b: i }); built = W.seen = W.built.length; s.bauen = false; }
      const m = meta[i]; shownTier[i] = t; W.tier[s.id] = t; if (runde.lb) runde.lb.y = m.top + 14; rPin.userData.y = m.top + 9;
      // eindrucksvoller (David 17.12. 21:12): Haus in der Bildmitte, tiefe Kamera, die langsam ums Haus kreist; Bau Stockwerk für Stockwerk
      const u0 = runde.unten; runde.unten = 0; resize();
      flyTo(m.x, m.lo + (m.top - m.lo) * .5, m.z, clamp((m.top - m.lo) * 3 + m.r * 4, 75, 170), 1.12, cam.az + .4, 1.2);
      const et = clamp(Math.round((m.top - m.lo) / 3.2), 3, 9), D = 4.8;
      setTimeout(() => { if (!runde) return; runde.orbit = .16; grow(i, 0, true, D, et); rebuild(); hud(); api.sound?.("up"); }, 1200);
      setTimeout(() => { if (!runde) return; runde.orbit = 0; runde.unten = u0; resize(); }, 1200 + D * 1000 + 3000);
      return 1200 + D * 1000 + 3000; },   // Flug, Bau, dann 3 s ansehen
    warte() { return runde?.warte || 0; },
    unten(v) { if (runde) { runde.unten = v; resize(); } },
    grammatik() { if (!runde) return; if (runde.lb) { runde.lb.d.remove(); labels.splice(labels.indexOf(runde.lb), 1); runde.lb = null; } runde.blick = true; rPin.visible = false; flyTo(cam.tx, 30, cam.tz, 620, .78, cam.az, 2, 200); },
    ende() { if (!runde) return; if (runde.lb) { runde.lb.d.remove(); labels.splice(labels.indexOf(runde.lb), 1); } runde = null; preP = null; rPin.visible = false; kach?.pre(null); el.classList.remove("runde"); camera.clearViewOffset(); resize(); flyTo(0, 20, 0, overviewDist(), .9, cam.az, 2.2); },
    mess: [], fertig: () => !!kach?.preFertig?.(),
    bereit: () => !tour
  };
  ML.bereit = true; lookBtn(); if (modellLook) modellAn(true);
  // Shader vorab übersetzen (David 22.12.: Paris braucht beim Öffnen lange). Mit KHR_parallel_shader_compile übersetzt das Handy
  // im Hintergrund, statt beim ersten Bild alle Programme nacheinander zu bauen. Höchstens 10 s warten, dann einfach anfangen.
  nebelAlle();   // Luftperspektive und Schnee stecken im Nebel-Shader: alle Stoffe vor dem Übersetzen umbauen, sonst gibt es sie nur im Modell-Look
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 10000))]); } catch (e) {}
  try { localStorage.setItem("vokabelkasten.welt.ladezeit", ((performance.now() - T0) / 1000).toFixed(1)); } catch (e) {}
  balken.style.transform = getComputedStyle(balken).transform; balken.style.animation = "none"; balken.offsetWidth; balken.style.transition = "transform .25s"; balken.style.transform = "scaleX(1)"; setTimeout(() => { ladeEl.classList.add("weg"); setTimeout(() => ladeEl.remove(), 600); }, 250);
  if (alive) { if (!raf) frame(); intro(); }
  bereit = true;
  ERGEBNIS = { close, runde: rundeApi, stil: stilApi, bauVorschau, _probe: { tief: { cam, TIEF, belegt: (x, y, z) => belegt(x, y, z), zoom: k => zoom(k), schieb: (x, z) => schieb(x, z), ort: () => { placeCam(); return camera.position.toArray(); } }, kulisse: a => { if (a != null) KUL?.setz(a); return KUL && [KUL.soll, KUL.uR.value]; }, gram: () => ({ gp: ROOT.gp, gb: GB, ga: W.ga, mk: W.mk, offen: MARKS.filter(m => m.bau).map(m => [m.name, bauK(m), steineOffen(m), bauP(m)]) }), geh: () => ({ an: geh.an, abseits: !!geh.f, fuss: geh.fuss, ...(geh.an ? gehPos() : {}), yaw: geh.yaw, frei: !tour && !fly }), gehTest: { setz: (x, z, yaw) => { Object.assign(geh, { fuss: null, yaw, zieh: 0, v: 0, ziel: 0, f: { x, z, weg: 0 } }); }, netz: gehNetz, bei: (a, b, s) => gehenBei(a, b, s), los: gehLos, halt: () => { geh.ziel = 0; }, schau: y => { geh.yaw = y; }, schritt: dt => { geh.t0 = performance.now() - dt * 1000; gehStep(dt); }, frei: wegFrei, haus: hausBei, fuss: fussBei, wand: wandBei, belag: belagBei, durch: (a, b, c, d) => HIND.bei(c, d).some(o => o.r == null && kreuzt(a, b, c, d, o) >= 0), inKlein: (x, z) => HIND.bei(x, z).some(o => o.r != null && Math.hypot(x - o.x, z - o.z) < o.r) }, gespraech: art => { gsZwang = art; gsT = 0; gsAktiv = null; return people.filter(p => p.px != null && Math.hypot(p.px - camera.position.x, p.pz - camera.position.z) < 220).length; }, gsPaar: () => gsAktiv && gsAktiv.k >= 0 ? [gsAktiv.p.px, gsAktiv.p.pz, gsAktiv.q.px, gsAktiv.q.pz] : null, autos: halt => cars.map(c => { if (halt) c.v = 0; return [c.px, c.pz, c.yaw, c.k]; }), leute: () => people.filter(p => p.px != null).map(p => [p.px, p.pz]), tiere: () => TIERE.info(), hoehe: (x, z) => hAt(x, z), nah: () => NAH.ms, marks: () => marks, kamera: o => { if (fly) { fly.res?.(); fly = null; } cam.frei = true; Object.assign(cam, o); }, gebaut: () => W.built.map(w => [meta[w.b].x, meta[w.b].z, meta[w.b].top, w.en]), raum: k => enterRoom(k), artenRM: v => { ARTEN.RM = DZ.uRM.value = v; ARTEN.liste.forEach(A => A.astM.count = A.blM.count = 0); BAUM.near.fill(2); baumLod(true); }, arten: an => { ARTEN.an = an; ARTEN.liste.forEach(A => A.ast.count = A.bl.count = A.astM.count = A.blM.count = 0); BAUM.near.fill(2); baumLod(true); return ARTEN.liste.length; }, fig: FIG, auto: AUTO, cars, baeume: alt => { BAUM.R = alt ? -1 : (lite ? 160 : 260); baumLod(true); return; if (!treeI.userData.neu) treeI.userData.neu = [treeI.geometry, trunkI.geometry, treeI.material.vertexColors]; const [g1, g2] = treeI.userData.neu;
      treeI.geometry = alt ? new THREE.IcosahedronGeometry(1, 1) : g1; trunkI.geometry = alt ? new THREE.CylinderGeometry(.25, .35, 1, 5).translate(0, .5, 0) : g2; treeI.material.vertexColors = trunkI.material.vertexColors = !alt; trunkI.material.color.set(alt ? "#6B5544" : "#B4A88F"); treeI.material.needsUpdate = trunkI.material.needsUpdate = true; }, nb: nbMarks, signs, askSheet, startWalk, newTask, satzSheet, arrive, talk: () => { talkT = 0; const n = labels.length; stepTalk(0); return [showPeople, inRoom, cam.dist, people.length, labels.length - n]; }, kach, cam, placeCam, boats, people, bau: p => sites.forEach(s => s.force = p), tempo: v => { bauTempo = v; }, sites, renderer, hAt, flyTo, enterRoom, select, meta, W, scene, setT: v => { T = v; }, markSheet, infoSheet, MARKS } };
  return ERGEBNIS;
}
