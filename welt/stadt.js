// Stadt-Welt: ein Baukasten für die Welten aller Sprachen. Jede Stadt liefert nur Daten (welt/<stadt>/stadt.json
// und je Stadtteil eine Datei aus tools/stadt-osm.mjs). Jedes Wort, das sitzt (ab Fach 3), baut ein echtes Haus;
// jede geschaffte Unit lichtet den Nebel über dem nächsten Viertel. Häuser mit Wörtern ab Fach 5 kann man betreten.
// Kartendaten © OpenStreetMap-Mitwirkende, ODbL. three.js liegt in vendor/ (MIT).
import * as THREE from "../vendor/three.module.min.js";

const SIT = 3;                                            // ab diesem Fach sitzt ein Wort
const tierOf = lv => lv >= 7 ? 3 : lv >= 5 ? 2 : lv >= SIT ? 1 : 0;   // 0 grau, 1 steht, 2 Geranien und Laden offen, 3 goldenes Dach

// ---------- kleine Helfer ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const backOut = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function hash(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }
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
const puffTex = () => canvasTex(128, 128, g => { for (let k = 0; k < 7; k++) { const x = 30 + hash(k) * 68, y = 44 + hash(k + 9) * 44, r = 24 + hash(k + 3) * 24, gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(.6, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
const glowTexMake = () => canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,240,200,1)"); gr.addColorStop(.3, "rgba(255,190,110,.55)"); gr.addColorStop(1, "rgba(255,170,80,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

// ---------- Geometrie-Sammler: viele Kästen und Flächen in eine Zeichnung ----------
const BOX36 = (() => { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(); return { p: g.attributes.position.array, n: g.attributes.normal.array }; })();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3();
// Ein Wahrzeichen aus vielen Teilen zu wenigen Zeichnungen verschweißen (je Material eine), bewegte Teile (userData.spin) bleiben einzeln
function mergeStatic(g) {
  g.updateMatrixWorld(true); const keep = new Set(), groups = new Map(), drop = [];
  if (g.userData.spin) g.userData.spin.traverse(o => keep.add(o));
  g.traverse(o => { if (!o.isMesh || keep.has(o) || Array.isArray(o.material)) return; const lv = o.userData.lv || 0, k = o.material.uuid + "|" + lv; if (!groups.has(k)) groups.set(k, { mat: o.material, lv, list: [] }); groups.get(k).list.push(o); drop.push(o); });
  for (const { mat, lv, list } of groups.values()) {
    const pos = [], nor = [], uv = [], useUV = !!mat.map, M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3();
    const add = (geo, m) => { const q = geo.index ? geo.toNonIndexed() : geo, P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv; N3.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(_v.x, _v.y, _v.z); _s.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); nor.push(_s.x, _s.y, _s.z); if (useUV) uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
      if (q !== geo) q.dispose(); };
    for (const o of list) { if (o.isInstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, M4); add(o.geometry, M4.premultiply(o.matrixWorld)); } else add(o.geometry, o.matrixWorld); }
    const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    if (useUV) geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, mat); m.castShadow = lv < 2; m.receiveShadow = true; m.userData.lv = lv; g.add(m); }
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
.stw .s-goal{background:rgba(255,253,248,.95);border-radius:18px;padding:12px 14px;box-shadow:0 6px 20px rgba(0,0,0,.18)}
.stw .s-goal .r{display:flex;justify-content:space-between;gap:10px;font-size:14px;color:#4A5060}
.stw .s-goal b.n{display:block;font-size:19px;line-height:1.15;margin:2px 0 8px}
.stw .s-bar{height:10px;border-radius:6px;background:#E6E2D8;overflow:hidden}
.stw .s-bar i{display:block;height:100%;background:linear-gradient(90deg,#F2B705,#FF8A3D);border-radius:6px;transition:width .6s}
.stw .s-time{display:flex;align-items:center;gap:10px;background:rgba(20,22,28,.55);color:#fff;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border-radius:14px;padding:4px 12px;font-size:14px}
.stw .s-time input{flex:1;accent-color:#F2B705;height:32px;min-width:0}
.stw .s-time span{font-variant-numeric:tabular-nums;min-width:3em}
.stw .s-time button{min-height:30px;padding:0 10px}
.stw .s-osm{position:absolute;right:max(10px,env(safe-area-inset-right,0px));top:calc(62px + env(safe-area-inset-top,0px));font-size:11px;color:#fff;text-shadow:0 1px 2px #000;pointer-events:auto}
.stw .s-osm a{color:#fff}
.stw .s-sheet{position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translate(-50%,130%);width:min(440px,calc(100% - 24px));max-height:70%;overflow:auto;background:rgba(255,253,248,.97);border-radius:22px;padding:16px 18px 18px;box-shadow:0 12px 40px rgba(0,0,0,.3);transition:transform .35s cubic-bezier(.2,.9,.3,1.2);z-index:3}
.stw .s-sheet.on{transform:translate(-50%,0)}
.stw .s-en{font-weight:800;font-size:32px;line-height:1.05;color:var(--s-ink,#1C3F94);margin:4px 44px 2px 0;overflow-wrap:anywhere}
.stw .s-de{font-size:18px;color:#3A4050}
.stw .s-how{margin-top:10px;font-size:15px;background:#F3EFE5;border-radius:12px;padding:10px 12px;color:#2E3340}
.stw .s-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.stw .s-pill{font-size:13px;background:#EDE8DC;border-radius:999px;padding:4px 10px;color:#3A4050;white-space:nowrap}
.stw .s-pill.gold{background:#FFE7A0;color:#6B4D00}
.stw .s-x{position:absolute;right:10px;top:10px;min-height:40px;min-width:40px;background:#EDE8DC}
.stw .s-act{background:var(--s-ink,#1C3F94);color:#fff}
.stw .s-act.red{background:#D7263D}
.stw .s-banner{position:absolute;left:50%;top:28%;transform:translate(-50%,-50%) scale(.8);opacity:0;pointer-events:none;text-align:center;transition:all .35s cubic-bezier(.2,.9,.3,1.4);z-index:4;width:min(92vw,520px)}
.stw .s-banner.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.stw .s-banner .s-sign{display:inline-block;flex:none;font-size:clamp(22px,6vw,34px);padding:10px 20px;white-space:normal;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.stw .s-banner .s-sign small{font-size:15px;margin-top:6px}
.stw .s-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.stw .s-lbl{position:absolute;left:0;top:0;font-weight:800;font-size:13px;line-height:1;background:var(--s-ink,#1C3F94);color:#fff;border:1.5px solid #fff;border-radius:7px;padding:5px 8px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);will-change:transform}
.stw .s-lbl.lock{background:rgba(255,255,255,.88);color:#5A6070}
.stw .s-lbl.word{background:#fff;color:var(--s-ink,#1C3F94);border-color:var(--s-ink,#1C3F94);font-size:16px}
.stw .s-lbl.tap{pointer-events:auto;cursor:pointer}
.stw .s-skip{position:absolute;right:max(12px,env(safe-area-inset-right,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:4}
.stw .s-room{position:absolute;inset:0;z-index:5;pointer-events:none}
.stw .s-room .s-top{pointer-events:none}
.stw .s-rl{position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;font-weight:800;font-size:15px;line-height:1;background:#fff;color:var(--s-ink,#1C3F94);border:2px solid var(--s-ink,#1C3F94);border-radius:9px;padding:6px 9px;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.stw .s-rl small{display:block;font-weight:400;font-size:12px;color:#3A4050;margin-top:3px}
.stw .s-rl.found{background:var(--s-ink,#1C3F94);color:#fff}
.stw .s-rl.found small{color:#DDE4F5}
.stw .s-fade{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s;z-index:8}
.stw .s-fade.on{opacity:1}
.stw .s-load{position:absolute;inset:0;display:grid;place-items:center;font-weight:800;font-size:20px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.4)}
@media (prefers-reduced-motion: reduce){.stw .s-sheet,.stw .s-banner{transition:none}}
`;

// Wie viele Häuser warten auf ihren Bau? (für die Kachel; ohne Daten nutzbar)
export function pending(cards, state) {
  const have = new Set((state.built || []).map(b => b.id));
  return cards.filter(c => c.level >= SIT && !have.has(c.id)).length + Math.max(0, (state.built || []).length - (state.seen || 0));
}

export function makeWorld(cityUrl) {
  return { open: (root, api) => openCity(cityUrl, root, api), pending };
}

async function openCity(cityUrl, root, api) {
  if (!document.getElementById("stadt-css")) { const st = document.createElement("style"); st.id = "stadt-css"; st.textContent = CSS; document.head.append(st); }
  const el = document.createElement("div"); el.className = "stw";
  el.innerHTML = `<div class="s-load">Die Stadt wird gebaut …</div>`;
  root.append(el);
  let city, data;
  try {
    city = await (await fetch(cityUrl)).json();
    data = await (await fetch(new URL(city.teile.find(t => api.teil && t.startsWith(api.teil)) || city.teile[0], cityUrl))).json();   // api.teil wählt einen anderen Stadtteil
  } catch (e) {
    el.querySelector(".s-load").textContent = "Die Welt konnte nicht geladen werden.";
    const b = document.createElement("button"); b.className = "s-btn"; b.style.cssText = "position:absolute;left:14px;top:14px"; b.textContent = "✕"; b.onclick = () => { el.remove(); api.onClose(); }; el.append(b);
    return;
  }
  el.style.setProperty("--s-ink", city.farbe || "#1C3F94");
  const [LAT, LON] = data.origin;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;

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
  const WL = data.waterLevel != null ? data.waterLevel / 10 : null, BR = [], BRB = new Map(), BRC = 16;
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
    const h = row[0] ? row[0] / 10 : est;
    let d = 0, dd = 1e9; DIST.forEach(([, x, z, bonus], k) => { const q = Math.hypot(cx - x, cz - z) - bonus; if (q < dd) { dd = q; d = k; } });
    meta[i] = { i, pts, x: cx, z: cz, a, h, g, lo: lo - .5, top: g + h, kind, name: row[2] >= 0 ? data.names[row[2]] : "", shop: row[3], r: Math.sqrt(a / Math.PI), d };
  }
  // Reihenfolge je Viertel: vom Mittelpunkt nach außen
  const order = DIST.map(([, x, z], d) => meta.filter(m => m.d === d).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)).map(m => m.i));
  const MARKS = data.landmarks;

  // ---------- Spielstand: wie bei Camden { built: [{id,en,de,t,b}], seen, dist, dSeen, tier, wait } + mk (gezeigte Wahrzeichen) ----------
  const W = api.state;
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
  W.built.forEach((w, k) => { if (w.b != null) place(w.b, k); });
  W.built.forEach((w, k) => { if (w.b == null) { w.b = nextSlot(); if (w.b >= 0) place(w.b, k); } });
  if (W.built.some(w => w.b < 0)) { W.built = W.built.filter(w => w.b >= 0); owner.fill(-1); cnt.fill(0); W.built.forEach((w, k) => place(w.b, k)); }
  const units = api.units ? api.units() : [];
  units.filter(u => u.done && !W.dist.includes(u.key)).forEach(u => { if (W.dist.length < DIST.length - 1) W.dist.push(u.key); });
  const have = new Set(W.built.map(b => b.id)), wait = [];
  api.cards().filter(c => c.level >= SIT && !have.has(c.id)).forEach(c => {
    let b = nextSlot();
    while (b < 0 && W.dist.length < DIST.length - 1) { W.dist.push("voll:" + W.dist.length); b = nextSlot(); }
    if (b < 0) { wait.push(c.id); return; }
    place(b, W.built.length); W.built.push({ id: c.id, en: c.en, de: c.de, t: Date.now(), b });
  });
  W.wait = wait;
  const fresh = Math.max(0, W.built.length - W.seen), startBuilt = W.built.length - fresh;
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
  const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  el.innerHTML = ""; el.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#CFE7F7", 900, 3200);
  const camera = new THREE.PerspectiveCamera(42, 1, 2, 6000);
  const dispose = [];                                          // Texturen zum Aufräumen

  // Fassaden: eine Fensterachse je 3,6 m, ein Stockwerk je 3,1 m; Balkongitter und Fensterläden; nachts manche Fenster hell
  const FAC = city.fassade || {};
  const facade = (night, flowers) => canvasTex(256, 256, g => {
    g.fillStyle = night ? "#000" : "#FFFFFF"; g.fillRect(0, 0, 256, 256);
    for (let cx = 0; cx < 4; cx++) for (let cy = 0; cy < 4; cy++) {
      const x = cx * 64, y = cy * 64, lit = ((cx * 7 + cy * 13) % 5) < 2;
      if (!night) { g.fillStyle = "rgba(120,100,80,.10)"; g.fillRect(x, y + 60, 64, 4); }
      g.fillStyle = night ? (lit ? "#FFC97A" : "#000") : "#3E4A5C"; g.fillRect(x + 20, y + 12, 24, 38);
      if (!night) {
        g.fillStyle = "#F8F3EA"; g.fillRect(x + 20, y + 12, 24, 3); g.fillRect(x + 31, y + 12, 2, 38);
        g.fillStyle = FAC.laden || "#7D95AC"; g.fillRect(x + 12, y + 12, 7, 38); g.fillRect(x + 45, y + 12, 7, 38);
        g.strokeStyle = "#1C1E24"; g.lineWidth = 2; g.strokeRect(x + 16, y + 40, 32, 10);
        for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x + 18 + k * 5.5, y + 40); g.lineTo(x + 18 + k * 5.5, y + 50); g.stroke(); }
        if (flowers) { g.fillStyle = "#6B4A2E"; g.fillRect(x + 17, y + 46, 30, 5); for (let k = 0; k < 9; k++) { g.fillStyle = k % 3 === 2 ? "#3F7A35" : (k + cx + cy) % 2 ? "#D7263D" : "#E85D75"; g.beginPath(); g.arc(x + 19 + k * 3.3, y + 44 - (k % 2) * 2, 2.6, 0, 7); g.fill(); } }
      }
    }
  }, !night);
  const facT = facade(false), facF = facade(false, true), facN = facade(true); [facT, facF, facN].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; dispose.push(t); });
  const wallMat = new THREE.MeshLambertMaterial({ map: facT, vertexColors: true, emissive: C("#FFB860"), emissiveMap: facN, emissiveIntensity: 0 });
  const wallMatF = new THREE.MeshLambertMaterial({ map: facF, vertexColors: true, emissive: C("#FFB860"), emissiveMap: facN, emissiveIntensity: 0 });   // mit Geranien (ab Fach 5)
  // Erdgeschoss: Ladenfronten, Haustüren, Steinsockel (eine Achse je 3,6 m)
  const shopTex = night => canvasTex(256, 64, g => {
    g.fillStyle = night ? "#000" : "#E6DCCB"; g.fillRect(0, 0, 256, 64);
    for (let k = 0; k < 4; k++) { const x = k * 64, kind = [0, 1, 0, 2][k], fr = ["#1F4D3A", "#7A1F2B", "#1F2A44"][k % 3];
      if (kind === 1) { if (!night) { g.fillStyle = "#4A3424"; g.fillRect(x + 22, 14, 20, 50); g.fillStyle = "#C9A227"; g.fillRect(x + 38, 40, 2, 3); } else { g.fillStyle = "#6A4A20"; g.fillRect(x + 24, 16, 16, 12); } }
      else { if (!night) { g.fillStyle = fr; g.fillRect(x + 6, 10, 52, 54); } g.fillStyle = night ? "#FFD08A" : "#5D7082"; g.fillRect(x + 10, 18, 44, 40); if (!night) { g.fillStyle = fr; g.fillRect(x + 31, 18, 2, 40); g.fillRect(x + 6, 10, 52, 6); } }
      if (!night) { g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x, 0, 64, 4); g.fillRect(x, 60, 64, 4); } } });
  const shopT = shopTex(false), shopN = shopTex(true); [shopT, shopN].forEach(t => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; dispose.push(t); });
  const groundMat = new THREE.MeshLambertMaterial({ map: shopT, vertexColors: true, emissive: C("#FFC070"), emissiveMap: shopN, emissiveIntensity: 0, side: THREE.DoubleSide });
  wallMat.side = wallMatF.side = THREE.DoubleSide;
  const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const WALLS = FAC.waende || ["#F1E4CC", "#EFDCC0", "#F6EEDF", "#E9D6BA", "#F3E2CF", "#E4D8C6"];
  const ROOFC = C(FAC.dach || "#9AA6B2"), GOLD = C("#C9A227"), GREY = C("#B8B2A8"), CHIM = C("#B5523B"), AWN = (FAC.markisen || ["#D7263D", "#1C3F94", "#2E7D4F", "#B5452A", "#1F2A44"]).map(C);

  // Ein Haus: Wände mit Fenstern, Mansarddach aus Zink, Schornsteine, Markise beim Laden, Geranien und goldener First je nach Fach
  // Dreieck so ordnen, dass seine Vorderseite nach oben zeigt
  const upTri = (t, P) => { const [a, b, c] = t.map(k => P[k]); return (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0 ? [t[0], t[2], t[1]] : t; };
  function house(i, walls, other, tier, off = [0, 0, 0], gnd = groundBag) {
    const m = meta[i], pts = m.pts, [ox, oy, oz] = off, top = m.top + oy, lo = m.lo + oy, n = pts.length;
    const wc = tier === 0 ? GREY : C(WALLS[i % WALLS.length]), gy0 = m.g + oy, split = m.h > 6 ? gy0 + 3.8 : lo;   // Erdgeschoss mit Läden und Türen
    let sa = 0; for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n]; sa += a[0] * b[1] - b[0] * a[1]; }
    const sg = sa > 0 ? 1 : -1;                                   // Außennormale einer Kante (dx, dz) ist sg·(dz, −dx)
    let u = 0, longest = 0, le = 0;
    const quad = (bag, x0, z0, x1, z1, y0, y1, nx, nz, u0, u1, v0, v1, c) => [[x0, y0, z0, u0, v0], [x1, y0, z1, u1, v0], [x1, y1, z1, u1, v1], [x0, y0, z0, u0, v0], [x1, y1, z1, u1, v1], [x0, y1, z0, u0, v1]]
      .forEach(([x, y, z, uu, vv]) => vert(bag, x + ox, y, z + oz, nx, 0, nz, c, i, uu, vv));
    for (let k = 0; k < n; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0); if (len < .05) continue;
      if (len > longest) { longest = len; le = k; }
      const nx = sg * (z1 - z0) / len, nz = -sg * (x1 - x0) / len, u0 = u / 14.4, u1 = (u + len) / 14.4;
      if (split > lo) quad(gnd, x0, z0, x1, z1, lo, split, nx, nz, u0, u1, (lo - split) / 3.8 + 1, 1, wc);
      quad(walls, x0, z0, x1, z1, split, top, nx, nz, u0, u1, 0, (top - split) / 12.4, wc);
      u += len;
    }
    // Dach: Mansarde aus Zink (Ring nach innen geschoben), bei verwinkelten Grundrissen ein flaches Dach mit Brüstung
    const rh = Math.min(2.6, m.h * .3), rc = tier === 3 ? GOLD : tier === 0 ? C("#8E9196") : ROOFC;
    const D = clamp(m.r * .35, .8, 2.2), inner = [];
    let ok = n <= 14;
    for (let k = 0; ok && k < n; k++) {
      const p0 = pts[(k + n - 1) % n], p1 = pts[k], p2 = pts[(k + 1) % n];
      const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
      const n1 = [-sg * (p1[1] - p0[1]) / l1, sg * (p1[0] - p0[0]) / l1], n2 = [-sg * (p2[1] - p1[1]) / l2, sg * (p2[0] - p1[0]) / l2];   // nach innen
      const dd = 1 + n1[0] * n2[0] + n1[1] * n2[1]; if (dd < .3) { ok = false; break; }
      inner.push([p1[0] + (n1[0] + n2[0]) / dd * D, p1[1] + (n1[1] + n2[1]) / dd * D]);
    }
    for (let k = 0; ok && k < n; k++) { const a = pts[k], b = pts[(k + 1) % n], c2 = inner[k], d2 = inner[(k + 1) % n]; if ((b[0] - a[0]) * (d2[0] - c2[0]) + (b[1] - a[1]) * (d2[1] - c2[1]) <= 0) ok = false; }
    let tris = ok ? THREE.ShapeUtils.triangulateShape(inner.map(p => new THREE.Vector2(p[0], p[1])), []) : [];
    if (!ok || !tris.length) {
      for (let k = 0; k < n; k++) { const [x0, z0] = pts[k], [x1, z1] = pts[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0) || 1; quad(other, x0, z0, x1, z1, top, top + .9, sg * (z1 - z0) / len, -sg * (x1 - x0) / len, 0, 0, 0, 0, wc); }
      tris = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []);
      tris.forEach(t => upTri(t, pts).forEach(k => vert(other, pts[k][0] + ox, top + .3, pts[k][1] + oz, 0, 1, 0, rc, i)));
      if (m.h > 5) box(other, m.x + ox, top, m.z + oz, 0, 1.1, 1.6, .8, CHIM, i);
    } else {
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, a = pts[k], b = pts[j], c2 = inner[j], d2 = inner[k];
        const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1, nx = sg * ez / l * .8, nz = -sg * ex / l * .8;
        [[a, top], [b, top], [c2, top + rh], [a, top], [c2, top + rh], [d2, top + rh]].forEach(([p, y]) => vert(other, p[0] + ox, y, p[1] + oz, nx, .6, nz, rc, i));
      }
      tris.forEach(t => upTri(t, inner).forEach(k => vert(other, inner[k][0] + ox, top + rh, inner[k][1] + oz, 0, 1, 0, rc, i)));
      if (m.h > 5) for (const f of [-.35, .3]) { const p = inner[Math.floor(hash(i + f) * n)]; box(other, lerp(p[0], m.x, .15) + ox, top + rh - .2, lerp(p[1], m.z, .15) + oz, 0, 1.1, 1.9, .8, CHIM, i); }
    }
    if (tier === 3) box(other, m.x + ox, top + (ok ? rh : .3), m.z + oz, 0, Math.min(4, m.r), .5, .5, C("#F2C230"), i);
    // Pariser Details: durchgehende schmiedeeiserne Balkone im 2. und 5. Stock, Dachgauben in der Mansarde
    const IRON = C("#24272C"), GAUBE = C("#EDE6D8");
    for (let k = 0; k < n; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[(k + 1) % n], len = Math.hypot(x1 - x0, z1 - z0); if (len < 4) continue;
      const nx = sg * (z1 - z0) / len, nz = -sg * (x1 - x0) / len, ry = Math.atan2(-(z1 - z0), x1 - x0), mx = (x0 + x1) / 2 + ox, mz = (z0 + z1) / 2 + oz;
      for (const f of [2, 5]) if (m.h > f * 3.1 + 4 && split > lo) { const y = gy0 + 3.8 + (f - 1) * 3.1; box(other, mx + nx * .45, y - .05, mz + nz * .45, ry, len - .4, .12, .9, C("#B9B0A0"), i); box(other, mx + nx * .88, y, mz + nz * .88, ry, len - .4, .9, .06, IRON, i); }
      if (ok && m.h > 9) { const cnt = Math.min(6, Math.floor(len / 3.6)); for (let d = 0; d < cnt; d++) { const t = (d + .5) / cnt, px = x0 + (x1 - x0) * t + ox, pz = z0 + (z1 - z0) * t + oz;
        box(other, px - nx * .9, top + .2, pz - nz * .9, ry, 1.3, 1.6, 1.4, GAUBE, i); box(other, px - nx * .9, top + 1.8, pz - nz * .9, ry, 1.5, .3, 1.6, rc, i); } }
    }
    // Vorderseite: die längste Wand; dort Markise und Blumenkästen
    const [x0, z0] = pts[le], [x1, z1] = pts[(le + 1) % pts.length], len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    const nx = sg * (z1 - z0) / len, nz = -sg * (x1 - x0) / len;
    const mx = (x0 + x1) / 2 + ox, mz = (z0 + z1) / 2 + oz, gy = gy0;
    if ((m.shop || m.kind === 2) && tier > 0) box(other, mx + nx * 1, gy + 3, mz + nz * 1, ry, Math.min(len * .8, 12), .22, 2, AWN[i % AWN.length], i, .35);
  }
  let city3 = null, city3F = null, cityG = null, cityOther = null, plates = null, groundBag = null;
  function rebuild() {
    const walls = Bag(), wallsF = Bag(), other = Bag(), pl = Bag(); groundBag = Bag();
    for (let k = 0; k < W.built.length; k++) { const b = W.built[k].b, t = shownTier[b] ?? 1; if (k < built && !growing.some(g => g.i === b)) house(b, t >= 2 ? wallsF : walls, other, t); }
    // freie Bauplätze in offenen Vierteln: helle Grundplatten, damit man sieht, wo die Stadt wachsen wird
    for (let d = 0; d <= shownD; d++) for (const i of order[d]) if (!isBuilt(i) && !markHide.has(i)) { const m = meta[i]; const tri = THREE.ShapeUtils.triangulateShape(m.pts.map(p => new THREE.Vector2(p[0], p[1])), []); const c = C("#E9E2D3"); tri.forEach(t => [t[0], t[2], t[1]].forEach(k => vert(pl, m.pts[k][0], hAt(m.pts[k][0], m.pts[k][1]) + .35, m.pts[k][1], 0, 1, 0, c, i))); }
    [city3, city3F, cityG, cityOther, plates].forEach(o => { if (o) { scene.remove(o); o.geometry.dispose(); } });
    city3 = meshOf(walls, wallMat); city3F = meshOf(wallsF, wallMatF); cityG = meshOf(groundBag, groundMat); cityOther = meshOf(other, flatMat); plates = meshOf(pl, flatMat, false); plates.receiveShadow = true;
    scene.add(city3, city3F, cityG, cityOther, plates);
  }
  const markHide = new Set();

  // ---------- Boden: Hang, Straßen, Grün als Bild von oben ----------
  const EXT = EXTW, GN = GNW;
  const TX = small ? 3072 : 4096, groundT = canvasTex(TX, TX, g => {
    const S = TX / (2 * EXT), X = v => (v + EXT) * S;
    g.fillStyle = city.boden || "#D9CCB4"; g.fillRect(0, 0, TX, TX);
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${90 + hash(k) * 60},${80 + hash(k + 1) * 50},${60 + hash(k + 2) * 40},.05)`; g.fillRect(hash(k * 3) * TX, hash(k * 7) * TX, 3, 3); }
    data.green.forEach(a => { const p = decode(a, 1); g.fillStyle = a[0] === 1 ? "#9BAA8A" : a[0] === 2 ? "#6E9A4E" : "#7FAE63"; g.beginPath(); p.forEach(([x, z], k) => k ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); g.fill(); });
    if (WL != null) { g.fillStyle = "#4F7FA3"; const st = 3; for (let z = -EXT; z < EXT; z += st) for (let x = -EXT; x < EXT; x += st) if (hGround(x + st / 2, z + st / 2) < WL + .2) g.fillRect(X(x), X(z), st * S + 1, st * S + 1); }   // Fluss
    // Wege klar gezeichnet: Fußwege hell mit Rand, Treppen mit Stufen, Fahrstraßen dunkler Asphalt mit Bordstein, Hauptstraßen mit Mittellinie
    g.lineCap = g.lineJoin = "round";
    const poly = (p, fill, edge) => { g.beginPath(); p.forEach(([x, z], k) => k ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); g.closePath(); g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1, .4 * S); g.stroke(); } };
    (data.plazas || []).forEach(a => poly(decode(a, 0), "#E7DDCB", "#BDB09A"));                                       // Plätze gepflastert
    (data.water || []).forEach(a => poly(decode(a, 0), "#8FC3DA", "#E9E2D4"));                                        // Brunnenbecken
    const RD = data.roads.map(r => ({ w: r[0] / 10, k: r[1], p: decode(r, 2) })), line = r => { g.beginPath(); r.p.forEach(([x, z], k) => k ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); };
    const foot = RD.filter(r => r.k === 0 || r.k === 4), car = RD.filter(r => r.k > 0 && r.k < 4).sort((a, b) => a.w - b.w);
    foot.forEach(r => { line(r); g.strokeStyle = "#A89C88"; g.lineWidth = Math.max(2.5, (r.w + 1) * S); g.stroke(); });
    foot.forEach(r => { line(r); g.strokeStyle = r.k === 4 ? "#E6DED0" : "#F4EEE2"; g.lineWidth = Math.max(1.5, r.w * S); g.stroke();
      if (r.k === 4) { g.lineCap = "butt"; g.strokeStyle = "#9C907C"; g.setLineDash([.18 * S, .42 * S]); g.stroke(); g.setLineDash([]); g.lineCap = "round"; } });
    car.forEach(r => { line(r); g.strokeStyle = "#CFC6B6"; g.lineWidth = (r.w + 3.2) * S; g.stroke(); });           // Gehsteig
    car.forEach(r => { line(r); g.strokeStyle = "#8F877B"; g.lineWidth = (r.w + .5) * S; g.stroke(); });            // Bordstein
    car.forEach(r => { line(r); g.strokeStyle = r.k === 1 ? "#77746F" : "#6B6966"; g.lineWidth = r.w * S; g.stroke(); });
    car.filter(r => r.k > 1 && r.w >= 9).forEach(r => { line(r); g.strokeStyle = "rgba(245,243,235,.85)"; g.lineWidth = Math.max(1, .18 * S); g.setLineDash([3 * S, 4 * S]); g.stroke(); g.setLineDash([]); });
    data.rail.forEach(a => { const p = decode(a, 0); g.strokeStyle = "#B3AEA6"; g.lineWidth = 6 * S; g.beginPath(); p.forEach(([x, z], k) => k ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); g.stroke(); });
  });
  groundT.anisotropy = 8; dispose.push(groundT);
  const gGeo = new THREE.PlaneGeometry(2 * EXT, 2 * EXT, GN, GN).rotateX(-Math.PI / 2);
  { const P = gGeo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hGround(P.getX(i), P.getZ(i))); gGeo.computeVertexNormals(); }
  const ground = new THREE.Mesh(gGeo, new THREE.MeshLambertMaterial({ map: groundT })); ground.receiveShadow = true; scene.add(ground);
  if (DF) {      // feines Geländenetz über dem Hügel; das grobe Netz darunter wird dort etwas abgesenkt
    const W2 = DF.nx - 1, D2 = DF.nz - 1, st = small ? 2.5 : 1.5, fGeo = new THREE.PlaneGeometry(W2, D2, Math.round(W2 / st), Math.round(D2 / st)).rotateX(-Math.PI / 2).translate(DF.x0 + W2 / 2, 0, DF.z0 + D2 / 2);
    const P = fGeo.attributes.position, UV = fGeo.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, hGround(x, z)); UV.setXY(i, (x + EXT) / (2 * EXT), (EXT - z) / (2 * EXT)); }
    fGeo.computeVertexNormals(); const fine = new THREE.Mesh(fGeo, ground.material); fine.receiveShadow = true; scene.add(fine);
    const G = gGeo.attributes.position, cell = 2 * EXT / GN; for (let i = 0; i < G.count; i++) { const x = G.getX(i), z = G.getZ(i); if (x > DF.x0 + cell && x < DF.x0 + W2 - cell && z > DF.z0 + cell && z < DF.z0 + D2 - cell) G.setY(i, G.getY(i) - 2); }
    G.needsUpdate = true; }
  // Fluss: eine Wasserfläche auf Höhe des Wasserspiegels; sie zeigt sich nur dort, wo das Gelände tiefer liegt
  if (WL != null) { const wm = new THREE.MeshLambertMaterial({ color: "#4F7FA3", transparent: true, opacity: .92, emissive: C("#0A1A2A"), emissiveIntensity: .2 });
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(2 * EXT, 2 * EXT, 1, 1).rotateX(-Math.PI / 2).translate(0, WL + .15, 0), wm); wp.receiveShadow = true; scene.add(wp); }
  // Brücken: Fahrbahnplatte, Brüstung und Pfeiler im Wasser
  if (BR.length) { const bb = Bag(), sc = C("#CDBFA6"), pc = C("#BBAE95"), rc = C("#6F6B66");
    BR.forEach(b => { const ry = Math.atan2(b.bx - b.ax, b.bz - b.az), n = Math.max(1, Math.ceil(b.l / 3)), nx = (b.bz - b.az) / b.l, nz = -(b.bx - b.ax) / b.l;
      for (let j = 0; j < n; j++) { const t = (j + .5) / n, x = b.ax + (b.bx - b.ax) * t, z = b.az + (b.bz - b.az) * t, h = b.deck(b.d0 + t * b.l), g = hGround(x, z); if (h - g < .8) continue;
        box(bb, x, h - 1.4, z, ry, b.w * 2, 1.38, b.l / n + .05, sc, 0); box(bb, x, h - .02, z, ry, b.w * 2 - 2.4, .04, b.l / n + .05, rc, 0);
        for (const sd of [-1, 1]) box(bb, x + nx * (b.w - .25) * sd, h, z + nz * (b.w - .25) * sd, ry, .5, 1.05, b.l / n + .05, pc, 0); }
      for (let d = 12; d < b.l; d += 26) { const t = d / b.l, x = b.ax + (b.bx - b.ax) * t, z = b.az + (b.bz - b.az) * t, h = b.deck(b.d0 + d), g = hGround(x, z); if (h - g < 4) continue;
        box(bb, x, g - 1, z, ry, b.w * 2 + .6, h - 1.4 - g + 1, 3.2, pc, 0); } });
    const bm = meshOf(bb, flatMat); bm.castShadow = bm.receiveShadow = true; scene.add(bm); }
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
  // Mauern, Stützmauern, Zäune und Geländer, Hecken (OSM) folgen dem Gelände
  if (data.walls) { const balu = [], wb = Bag(), sC = C("#DCD3C3"), hC = C("#3F7A35"), fC = C("#6E757C"), aC = C("#4B443C"); let arcRun = 0;
    const quad = (a, b, c, d, nx, ny, nz, col) => { for (const q of [a, b, c, a, c, d]) vert(wb, q[0], q[1], q[2], nx, ny, nz, col, 0); };
    data.walls.forEach(r => { const kind = r[0], hh = r[1] / 10, p = decode(r, 2);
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
      for (let k = 0; k + 1 < p.length; k++) { const [x0, z0] = p[k], [x1, z1] = p[k + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .2) continue;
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
    data.water.forEach(a => { const p = decode(a, 0); for (let k = 0; k < p.length; k++) { const [x0, z0] = p[k], [x1, z1] = p[(k + 1) % p.length], l = Math.hypot(x1 - x0, z1 - z0); if (l < .1) continue;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; box(rb, mx, hAt(mx, mz) - .2, mz, Math.atan2(x1 - x0, z1 - z0), .45, .75, l + .2, rc, 0); } });
    scene.add(meshOf(rb, flatMat)); }
  // Bänke (zur nächsten Straße gedreht) und Brunnen; Trinkbrunnen als grüne Wallace-Brunnen
  if (data.benches) { const bp = decode(data.benches, 0), seg = [];
    data.roads.forEach(r => { const p = decode(r, 2); for (let k = 1; k < p.length; k++) seg.push(p[k - 1], p[k]); });
    const face = (x, z) => { let bd = 1e9, ry = 0; for (let k = 0; k < seg.length; k += 2) { const a = seg[k], b = seg[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), qx = a[0] + t * dx, qz = a[1] + t * dz, d = Math.hypot(x - qx, z - qz);
      if (d < bd) { bd = d; ry = Math.atan2(qx - x, qz - z); } } return ry; };
    const bench = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, .08, .5).translate(0, .45, 0), new THREE.MeshLambertMaterial({ color: "#3D5A45" }), bp.length), back = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, .45, .06).translate(0, .75, -.24), new THREE.MeshLambertMaterial({ color: "#3D5A45" }), bp.length), legs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, .45, .4).translate(0, .22, 0), new THREE.MeshLambertMaterial({ color: "#2B2E31" }), bp.length);
    bp.forEach(([x, z], k) => { _m.compose(_v.set(x, hAt(x, z), z), _q.setFromEuler(_e.set(0, face(x, z), 0)), _s.set(1, 1, 1)); bench.setMatrixAt(k, _m); back.setMatrixAt(k, _m); _s.set(1, 1, .25); _m.compose(_v, _q, _s); legs.setMatrixAt(k, _m); });
    bench.castShadow = back.castShadow = true; scene.add(bench, back, legs); }
  // Straßenmöbel aus OSM: Métro-Eingänge im Guimard-Stil (grünes Gusseisen, zwei Leuchten, Schild), Litfaßsäulen (Colonnes Morris), Zeitungskioske
  let streetGlow = null;
  if (data.street?.length) { const sb = Bag(), gI = C("#2F5A45"), sign = C("#E9DFA8"), globes = [], cols = [], kios = [];
    const segs = []; data.roads.forEach(r => { if (r[1] < 1) return; const p = decode(r, 2); for (let k = 1; k < p.length; k++) segs.push(p[k - 1], p[k]); });
    const along = (x, z) => { let bd = 1e9, ry = 0; for (let k = 0; k < segs.length; k += 2) { const a = segs[k], b = segs[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
      if (d < bd) { bd = d; ry = Math.atan2(dx, dz); } } return ry; };
    for (let k = 0; k + 2 < data.street.length; k += 3) { const x = data.street[k] / 10, z = data.street[k + 1] / 10, kind = data.street[k + 2], y = hAt(x, z);
      if (kind === 1) { cols.push([x, y, z]); continue; } if (kind === 2) { kios.push([x, y, z, along(x, z)]); continue; }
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
      kios.forEach(([a, b2, c2, ry], k) => { _m.compose(_v.set(a, b2, c2), _q.setFromEuler(_e.set(0, ry + Math.PI / 2, 0)), _s.set(1, 1, 1)); km.setMatrixAt(k, _m); kr.setMatrixAt(k, _m); kb.setMatrixAt(k, _m); }); km.castShadow = true; scene.add(km, kr, kb); } }
  if (data.fountains) { const fb = Bag(), sC = C("#D9D0C0"), wC = C("#7FB2D0"), gC = C("#24513A");
    for (let k = 0; k + 2 < data.fountains.length; k += 3) { const x = data.fountains[k] / 10, z = data.fountains[k + 1] / 10, y = hAt(x, z);
      if (data.fountains[k + 2]) { for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; box(fb, x + Math.sin(t) * 2.6, y - .2, z + Math.cos(t) * 2.6, t, 1.4, .8, .35, sC, 0); }
        box(fb, x, y, z, 0, 4.8, .45, 4.8, wC, 0); box(fb, x, y, z, 0, .5, 1.8, .5, sC, 0); box(fb, x, y + 1.8, z, 0, 1.2, .2, 1.2, sC, 0); }
      else { box(fb, x, y, z, 0, .5, 2.2, .5, gC, 0); box(fb, x, y + 2.2, z, Math.PI / 4, .9, .5, .9, gC, 0); } }
    scene.add(meshOf(fb, flatMat)); }
  const outer = new THREE.Mesh(new THREE.RingGeometry(EXT * .98, 9000, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: city.boden || "#D2C4AA" })); outer.position.y = -.3; outer.receiveShadow = true; scene.add(outer);

  // Bäume (OSM) und Laternen
  const funiPts = data.funi.flatMap(a => decode(a, 0)), nearFuni = (x, z) => funiPts.some((q, k) => k && Math.hypot(x - q[0], z - q[1]) < 60 && (() => { const p0 = funiPts[k - 1], dx = q[0] - p0[0], dz = q[1] - p0[1], l = dx * dx + dz * dz || 1, t = clamp(((x - p0[0]) * dx + (z - p0[1]) * dz) / l, 0, 1); return Math.hypot(x - p0[0] - t * dx, z - p0[1] - t * dz) < 7; })());
  const treePts = decode(data.trees, 0).map((p, k) => [p[0], p[1], (data.treeH?.[k] || 0) / 10]).filter(([x, z]) => !nearFuni(x, z) && !(data.landmarks || []).some(m => ({ wall: 9, carousel: 10, windmill: 8, redmill: 14 })[m.type] > Math.hypot(x - m.x, z - m.z)));   // Wahrzeichen frei halten     // Höhe aus LiDAR, wenn vorhanden    // keine Bäume auf den Gleisen
  const treeI = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: "#FFFFFF" }), Math.max(1, treePts.length));
  const trunkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .35, 1, 5).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: "#6B5544" }), Math.max(1, treePts.length));
  treePts.forEach(([x, z, th], i) => { const s = th ? clamp(th / 2.75, 1.4, 7.5) : 2.6 + hash(i) * 2.2, y = hAt(x, z); _m.compose(_v.set(x, y + s * 1.6, z), _q.identity(), _s.set(s, s * 1.15, s)); treeI.setMatrixAt(i, _m); treeI.setColorAt(i, C(["#4F8A3C", "#5C9A44", "#3F7A35", "#6AA04E"][i % 4]));
    _m.compose(_v.set(x, y, z), _q.identity(), _s.set(1, s * 1.3, 1)); trunkI.setMatrixAt(i, _m); });
  treeI.count = trunkI.count = treePts.length; treeI.castShadow = true; scene.add(treeI, trunkI);
  const glowT = glowTexMake(); dispose.push(glowT);
  const lampPts = decode(data.lamps, 0); let lampHead = null;
  // Pariser Laternen: dunkelgrüner Mast mit Laternenkopf (Licht kommt nachts dazu)
  if (lampPts.length) { const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .13, 4.4, 6).translate(0, 2.2, 0), new THREE.MeshLambertMaterial({ color: "#2E3B33" }), lampPts.length),
      head = new THREE.InstancedMesh(new THREE.CylinderGeometry(.32, .18, .6, 6).translate(0, 4.75, 0), new THREE.MeshLambertMaterial({ color: "#F5E7B8", emissive: C("#FFD98A"), emissiveIntensity: .15 }), lampPts.length),
      cap = new THREE.InstancedMesh(new THREE.ConeGeometry(.38, .35, 6).translate(0, 5.2, 0), new THREE.MeshLambertMaterial({ color: "#2E3B33" }), lampPts.length);
    lampPts.forEach(([x, z], k) => { _m.makeTranslation(x, hAt(x, z), z); post.setMatrixAt(k, _m); head.setMatrixAt(k, _m); cap.setMatrixAt(k, _m); });
    post.castShadow = true; scene.add(post, head, cap); lampHead = head.material; }
  // Café-Terrassen: vor jedem Café runde Tischchen mit zwei Stühlen auf der Seite zur nächsten Straße
  { const segs = []; data.roads.forEach(r => { if (r[1] === 4) return; const p = decode(r, 2); for (let k = 1; k < p.length; k++) segs.push(p[k - 1], p[k]); });
    const tables = [], chairs = [];
    for (let i = 0; i < N; i++) { const m = meta[i]; if (m.shop !== 2 || m.d > 5) continue; let best = null, bd = 25;
      for (let k = 0; k < m.pts.length; k++) { const a = m.pts[k], b = m.pts[(k + 1) % m.pts.length], ex = b[0] - a[0], ez = b[1] - a[1], el = Math.hypot(ex, ez); if (el < 3) continue;
        const nx = ez / el, nz = -ex / el, mx = (a[0] + b[0]) / 2 + nx * 2.2, mz = (a[1] + b[1]) / 2 + nz * 2.2;
        if (Math.hypot(mx - m.x, mz - m.z) < Math.hypot((a[0] + b[0]) / 2 - m.x, (a[1] + b[1]) / 2 - m.z)) continue;                   // nur Außenseite
        for (let s2 = 0; s2 < segs.length; s2 += 2) { const A = segs[s2], B = segs[s2 + 1], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1, t = clamp(((mx - A[0]) * dx + (mz - A[1]) * dz) / l2, 0, 1), d = Math.hypot(mx - A[0] - t * dx, mz - A[1] - t * dz);
          if (d < bd) { bd = d; best = { a, ex, ez, el, nx, nz }; } } }
      if (!best) continue; const n = Math.min(4, Math.floor(best.el / 2.6));
      for (let j = 0; j < n; j++) { const f = (j + .5) / n, x = best.a[0] + best.ex * f + best.nx * 1.9, z = best.a[1] + best.ez * f + best.nz * 1.9, y = hAt(x, z);
        tables.push([x, y, z]); chairs.push([x + best.ex / best.el * .55, y, z + best.ez / best.el * .55], [x - best.ex / best.el * .55, y, z - best.ez / best.el * .55]); } }
    if (tables.length) { const T1 = new THREE.InstancedMesh(new THREE.CylinderGeometry(.32, .06, .74, 10).translate(0, .37, 0), new THREE.MeshLambertMaterial({ color: "#D9D4CB" }), tables.length),
        C1 = new THREE.InstancedMesh(new THREE.BoxGeometry(.38, .82, .38).translate(0, .41, 0), new THREE.MeshLambertMaterial({ color: "#8A3B2E" }), chairs.length);
      tables.forEach(([x, y, z], k) => { _m.makeTranslation(x, y, z); T1.setMatrixAt(k, _m); }); chairs.forEach(([x, y, z], k) => { _m.makeTranslation(x, y, z); C1.setMatrixAt(k, _m); });
      T1.castShadow = C1.castShadow = true; scene.add(T1, C1); } }
  const lamps = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lampPts.flatMap(([x, z]) => [x, hAt(x, z) + 5, z]), 3)),
    new THREE.PointsMaterial({ map: glowT, size: 14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  scene.add(lamps);

  // Die Stadt ringsum bis zum Horizont, dazu ein fernes Wahrzeichen (z. B. der Eiffelturm)
  {
    const n = small ? 500 : 900, farB = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: "#FFFFFF" }), n),
      farR = new THREE.InstancedMesh(new THREE.CylinderGeometry(Math.SQRT1_2 * .62, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: FAC.dach || "#7E8E9C" }), n);
    for (let k = 0; k < n; k++) { const a = hash(k * 1.3) * 6.28, r = data.radius + 120 + hash(k * 2.7) * 1300, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 12 + hash(k) * 12, w = 12 + hash(k * 5) * 14;
      _q.setFromEuler(_e.set(0, a, 0)); _m.compose(_v.set(x, hAt(x, z) - 1, z), _q, _s.set(w, h, w * .8)); farB.setMatrixAt(k, _m); farB.setColorAt(k, C(WALLS[k % WALLS.length]));
      _m.compose(_v.set(x, hAt(x, z) - 1 + h, z), _q, _s.set(w, 3, w * .8)); farR.setMatrixAt(k, _m); }
    farB.receiveShadow = true; scene.add(farB, farR);
  }
  let eiffel = null;
  const hzNear = city.horizont && Math.hypot((city.horizont.lon - LON) * Math.cos(LAT * Math.PI / 180) * 111320, (city.horizont.lat - LAT) * 110540) < data.radius;   // im eigenen Viertel steht das Wahrzeichen selbst
  if (city.horizont && !hzNear) {
    const hz = city.horizont, dx = (hz.lon - LON) * Math.cos(LAT * Math.PI / 180) * 111320, dz = -(hz.lat - LAT) * 110540, l = Math.hypot(dx, dz), D = Math.min(l, data.radius + 1500);
    const iron = new THREE.MeshLambertMaterial({ color: "#6B5A48", emissive: C("#FFB547"), emissiveIntensity: 0 }), g = new THREE.Group();
    [[new THREE.CylinderGeometry(9, 34, 60, 4, 1, true), 30], [new THREE.BoxGeometry(30, 3, 30), 60], [new THREE.CylinderGeometry(4, 9, 80, 4), 100], [new THREE.BoxGeometry(12, 3, 12), 140], [new THREE.CylinderGeometry(.6, 4, 60, 4), 170]]
      .forEach(([geo, y]) => { if (geo.type === "CylinderGeometry") geo.rotateY(Math.PI / 4); const o = new THREE.Mesh(geo.translate(0, y, 0), iron); g.add(o); });
    g.position.set(dx / l * D, 0, dz / l * D); g.scale.setScalar(1.3); scene.add(g);
    const sp = []; for (let k = 0; k < 220; k++) { const y = hash(k) * 195, w = y < 60 ? lerp(34, 9, y / 60) : y < 140 ? lerp(9, 4, (y - 60) / 80) : lerp(4, .6, (y - 140) / 55); sp.push(g.position.x + (hash(k * 3) * 2 - 1) * w * .9, y * 1.3, g.position.z + (hash(k * 5) * 2 - 1) * w * .9); }
    const spark = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: "#FFFFFF", size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(spark); eiffel = { iron, spark };
  }

  // ---------- Wahrzeichen (selbst gebaut, Ort aus den Daten) ----------
  const L = c => new THREE.MeshLambertMaterial({ color: c });
  const stone = new THREE.MeshLambertMaterial({ color: "#F6F1E6", emissive: C("#FFE9C2"), emissiveIntensity: 0 });
  const glowing = [];                                          // Materialien, die nachts leuchten: [Material, Stärke]
  if (lampHead) glowing.push([lampHead, 1]);
  if (streetGlow) glowing.push([streetGlow, 1]);
  // Bauteile einer Detailstufe zuordnen: alles, was f() neu an g hängt, bekommt die Stufe n (1 mittel, 2 nah)
  const lvTag = (g, n, f) => { const had = new Set(g.children); f(); g.children.forEach(c => { if (!had.has(c)) c.traverse(o => o.userData.lv = n); }); };
  const VIEWD = { sacrecoeur: 170, notredame: 190, eiffel: 480, chapelle: 110, conciergerie: 120 };
  const BUILD = {
    label() { const g = new THREE.Group(); g.userData.top = 25; return g; },     // nur Name und Ort (das Gebäude kommt aus den Daten)
    notredame() {
      // Notre-Dame (gotisch): Westfassade mit drei Spitzbogen-Portalen samt Bogenläufen, Königsgalerie, Fensterrose mit Maßwerk, Großer Galerie und zwei Türmen (69 m)
      // mit hohen Schallöffnungen; Schiff mit Obergaden, Seitenschiffe mit Strebebögen und Fialen, Querhaus mit Rosen und Giebeln, Chor mit Strebebögen, Vierungsturm 96 m
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#E3D6BC", emissive: C("#FFE2B0"), emissiveIntensity: 0 }), lead = L("#74828E"), dk = L("#2E2B27"), glass = L("#2B3350"), shade = L("#CFC1A5");
      glowing.push([st, .5]); const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const bars = [[], [], []], up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
      const bar = (a, b2, t, lv = 2) => { A.set(...a); B.set(...b2); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); bars[lv].push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      // Spitzbogen als Form (Breite 1, Höhe 1 bis zum Kämpfer, Spitze darüber), für Fenster, Portale, Bogenläufe
      const pShape = (hw, h) => { const sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(-hw, h); sh.absarc(hw, h, 2 * hw, Math.PI, Math.PI * 2 / 3, true); sh.absarc(-hw, h, 2 * hw, Math.PI / 3, 0, true); sh.lineTo(hw, 0); sh.lineTo(-hw, 0); return sh; };
      const wins = [[], []];        // [x, y, z, ry, w, h] je Stufe (1 mittel, 2 nah)
      const win = (x, y, z, ry, w, h, lv = 1) => wins[lv].push([x, y, z, ry, w, h]);
      const gable = (len, w, h, x, y, z, rotY = 0, m = lead) => { const sh = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return M(new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(rotY + Math.PI / 2).translate(x, y, z), m); };
      const pinnacle = (x, y, z, h, r = .6) => lvTag(g, 2, () => { M(new THREE.BoxGeometry(r * 1.6, h * .45, r * 1.6).translate(x, y + h * .22, z)); M(new THREE.ConeGeometry(r, h * .6, 4).rotateY(Math.PI / 4).translate(x, y + h * .75, z)); });
      // Hauptschiff mit Obergaden-Fenstern, Bleidach, Brüstung auf der Traufe
      M(new THREE.BoxGeometry(98, 33, 14).translate(5, 16.5, 0)); gable(98, 14.4, 10, 5, 33, 0); M(new THREE.BoxGeometry(99, 1, 15).translate(5, 33, 0), shade).userData.lv = 1;
      for (let x = -40; x <= 50; x += 6) if (Math.abs(x - 8) > 8) for (const sd of [-1, 1]) win(x, 23, sd * 7.05, sd > 0 ? 0 : Math.PI, 2.6, 7);
      for (let x = -43; x <= 53; x += .7) for (const sd of [-1, 1]) bar([x, 33.5, sd * 7.2], [x, 34.4, sd * 7.2], .14);
      // Seitenschiffe mit Pultdach, Fenstern, Strebepfeilern, Strebebögen und Fialen
      for (const sd of [-1, 1]) { M(new THREE.BoxGeometry(92, 20, 11).translate(2, 10, sd * 12.5)); M(new THREE.BoxGeometry(92, 1.2, 12.4).rotateX(sd * -.3).translate(2, 21.5, sd * 11.8), lead);
        for (let x = -40; x <= 44; x += 7.5) { M(new THREE.BoxGeometry(2, 22, 2.6).translate(x, 11, sd * 19.2)); pinnacle(x, 22, sd * 19.2, 6, .7);
          if (Math.abs(x - 8) > 9) { bar([x, 25, sd * 19], [x, 29.5, sd * 13.5], .9, 1); bar([x, 29.5, sd * 13.5], [x, 31, sd * 7.4], .9, 1); }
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
        bar([54 + ca * 23, 25, sa * 23], [54 + ca * 18, 30, sa * 18], .9, 1); bar([54 + ca * 18, 30, sa * 18], [54 + ca * 13.4, 31.5, sa * 13.4], .9, 1);
        win(54 + ca * 13.05, 23, sa * 13.05, a, 2.4, 6); win(54 + ca * 22.05, 6, sa * 22.05, a, 2.6, 7); }
      // Vierungsturm: achteckiger Unterbau, hohe Spitze, Figuren am Fuß
      M(new THREE.CylinderGeometry(3.4, 3.8, 9, 8).translate(8, 47.5, 0), lead); M(new THREE.ConeGeometry(3.3, 45, 8).translate(8, 74.5, 0), lead); M(new THREE.BoxGeometry(.25, 3, .25).translate(8, 98, 0), dk);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; bar([8 + Math.cos(a) * 3.6, 43, Math.sin(a) * 3.6], [8 + Math.cos(a) * 1.2, 70, Math.sin(a) * 1.2], .35, 1);
        lvTag(g, 2, () => M(new THREE.CylinderGeometry(.35, .45, 2.4, 6).translate(8 + Math.cos(a) * 6, 39.2, Math.sin(a) * 6), lead)); }
      // Westfassade: Block, Strebepfeiler, drei Portale mit Bogenläufen, Königsgalerie, Rose, Große Galerie, Türme
      const FX = -57.1;
      M(new THREE.BoxGeometry(14, 45, 42).translate(-50, 22.5, 0));
      for (const z of [-21, -7.5, 7.5, 21]) M(new THREE.BoxGeometry(1.6, 45, 2.4).translate(FX - .7, 22.5, z)).userData.lv = 1;
      for (const [z, w] of [[-14, 6.4], [0, 7.6], [14, 6.4]]) { win(FX - .05, 0, z, -Math.PI / 2, w, 8.5); M(new THREE.BoxGeometry(.6, 8, .9).translate(FX - .2, 4, z), shade).userData.lv = 2;
        for (let k = 1; k <= 3; k++) wins[1].push([FX - .25 * k, -.1, z, -Math.PI / 2, w + k * 1.2, 8.5 + k * .25, "frame"]);
        lvTag(g, 1, () => { const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 2, 0), new THREE.Vector2(w / 2 + 2, 0), new THREE.Vector2(0, 5)]); M(new THREE.ExtrudeGeometry(sh, { depth: .8, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(FX - .6, 13.5, z)); }); }
      M(new THREE.BoxGeometry(1, 3.4, 42).translate(FX - .2, 19, 0), shade).userData.lv = 1;                                              // Königsgalerie
      for (let k = 0; k < 28; k++) { const z = -19.3 + k * 1.43; lvTag(g, 2, () => { M(new THREE.BoxGeometry(.3, 2.6, 1).translate(FX - .75, 19, z), dk); M(new THREE.CylinderGeometry(.28, .35, 1.9, 6).translate(FX - .95, 18.8, z)); M(new THREE.SphereGeometry(.24, 6, 5).translate(FX - .95, 20, z)); }); }
      M(new THREE.CylinderGeometry(4.8, 4.8, .4, 32).rotateZ(Math.PI / 2).translate(FX - .1, 29, 0), glass);                            // Rose
      lvTag(g, 1, () => { M(new THREE.TorusGeometry(5, .55, 6, 32).rotateY(Math.PI / 2).translate(FX - .3, 29, 0)); M(new THREE.TorusGeometry(2.2, .3, 6, 24).rotateY(Math.PI / 2).translate(FX - .3, 29, 0)); });
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; bar([FX - .35, 29 + Math.sin(a) * 2.2, Math.cos(a) * 2.2], [FX - .35, 29 + Math.sin(a) * 4.8, Math.cos(a) * 4.8], .22); }
      for (const z of [-14, 14]) win(FX - .05, 24.5, z, -Math.PI / 2, 4, 6.5);
      M(new THREE.BoxGeometry(1.2, .8, 42).translate(FX - .3, 36.2, 0), shade).userData.lv = 1; M(new THREE.BoxGeometry(.4, 6, 42).translate(FX + .2, 40, 0), dk).userData.lv = 1;   // Große Galerie
      for (let z = -20.5; z <= 20.5; z += 1.05) bar([FX - .3, 37, z], [FX - .3, 43, z], .28);
      M(new THREE.BoxGeometry(1.2, .8, 42).translate(FX - .3, 43.4, 0), shade).userData.lv = 1;
      for (const sd of [-1, 1]) { const tz = sd * 14.5; M(new THREE.BoxGeometry(14, 24, 13).translate(-50, 57, tz));                  // Türme
        lvTag(g, 1, () => M(new THREE.BoxGeometry(14.6, 1.2, 13.6).translate(-50, 69.4, tz)));
        for (const [dx, dz, ry] of [[-7.05, 0, -Math.PI / 2], [0, 6.55, 0], [0, -6.55, Math.PI], [7.05, 0, Math.PI / 2]]) for (const o of [-2.4, 2.4]) {
          const ox = ry === 0 || ry === Math.PI ? o : 0, oz = ry === 0 || ry === Math.PI ? 0 : o; win(-50 + dx + ox, 47, tz + dz + oz, ry, 2.2, 15); }
        for (let x = -56.6; x <= -43.4; x += .6) { bar([x, 70, tz - 6.6], [x, 71.1, tz - 6.6], .16); bar([x, 70, tz + 6.6], [x, 71.1, tz + 6.6], .16); }
        for (let z = tz - 6.6; z <= tz + 6.6; z += .6) { bar([-56.8, 70, z], [-56.8, 71.1, z], .16); bar([-43.2, 70, z], [-43.2, 71.1, z], .16); }
        for (const [cx, cz] of [[-56.5, -6], [-56.5, 6], [-43.5, -6], [-43.5, 6]]) pinnacle(cx, 70, tz + cz, 3.4, .5); }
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
      // Sainte-Chapelle: schmaler hoher Kasten fast nur aus Glas, steiles Dach, schlanker Dachreiter, runde Apsis
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#E6DBC4", emissive: C("#FFE2B0"), emissiveIntensity: 0 }), lead = L("#5E6E7B"), glass = new THREE.MeshLambertMaterial({ color: "#3B3F8C", emissive: C("#7A5CFF"), emissiveIntensity: 0 });
      glowing.push([st, .5], [glass, .9]); const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      M(new THREE.BoxGeometry(30, 22, 11).translate(-2, 11, 0)); M(new THREE.CylinderGeometry(5.5, 5.5, 22, 10, 1, false, 0, Math.PI).translate(13, 11, 0));
      const sh = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(0, 11)]); M(new THREE.ExtrudeGeometry(sh, { depth: 30, bevelEnabled: false }).translate(0, 0, -15).rotateY(Math.PI / 2).translate(-2, 22, 0), lead);
      M(new THREE.ConeGeometry(5.8, 9, 10, 1, false, 0, Math.PI).translate(13, 26.5, 0), lead);
      for (let x = -14; x <= 9; x += 4.6) for (const sd of [-1, 1]) { M(new THREE.BoxGeometry(3.2, 13, .3).translate(x + 2.3, 13.5, sd * 5.55), glass); M(new THREE.BoxGeometry(1.2, 21, 1.4).translate(x, 10.5, sd * 5.9)); }
      M(new THREE.CylinderGeometry(1.4, 1.6, 6, 6).translate(2, 34, 0), lead); M(new THREE.ConeGeometry(1.4, 20, 6).translate(2, 47, 0), L("#C9A227"));
      M(new THREE.CylinderGeometry(3, 3, .4, 20).rotateZ(Math.PI / 2).translate(-17.2, 14, 0), glass);
      g.userData.top = 58; return g;
    },
    conciergerie() {
      // Conciergerie am Quai: drei runde Türme mit spitzen Schieferdächern und der eckige Uhrturm
      const g = new THREE.Group(), st = new THREE.MeshLambertMaterial({ color: "#DCCFB5", emissive: C("#FFE2B0"), emissiveIntensity: 0 }), slate = L("#4F5A66");
      glowing.push([st, .5]); const M = (geo, m = st) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
      for (const x of [-34, -22, -10]) { M(new THREE.CylinderGeometry(5, 5.4, 26, 16).translate(x, 13, 0)); M(new THREE.ConeGeometry(5.6, 14, 16).translate(x, 33, 0), slate); }
      M(new THREE.BoxGeometry(9, 36, 9).translate(10, 18, 0)); M(new THREE.ConeGeometry(6.8, 9, 4).rotateY(Math.PI / 4).translate(10, 40.5, 0), slate);
      M(new THREE.CylinderGeometry(2, 2, .4, 20).rotateX(Math.PI / 2).translate(10, 28, 4.7), L("#1C3F94")); M(new THREE.TorusGeometry(2.1, .3, 6, 20).translate(10, 28, 4.8), L("#C9A227"));
      g.userData.top = 45; return g;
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
      const g = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: "#6B5A48", emissive: C("#FFB547"), emissiveIntensity: 0 }); glowing.push([iron, 1.1]);
      const mats = [], A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      const bar = (a, b, t) => { A.set(...a); B.set(...b); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); mats.push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      const lerp3 = (y, pts) => { for (let k = 1; k < pts.length; k++) if (y <= pts[k][0]) { const [y0, v0] = pts[k - 1], [y1, v1] = pts[k], t = (y - y0) / (y1 - y0); return v0 + (v1 - v0) * (t * t * .35 + t * .65); } return pts.at(-1)[1]; };
      const cAt = y => lerp3(y, [[0, 50], [57, 28], [115, 13]]), wAt = y => lerp3(y, [[0, 12.5], [57, 8], [115, 6]]);
      const legLv = []; for (let y = 0; y <= 115.01; y += 115 / 16) legLv.push(y);
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const corners = y => { const c = cAt(y), w = wAt(y); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [sx * c + a * w, y, sz * c + b * w]); };
        for (let k = 0; k + 1 < legLv.length; k++) { const P = corners(legLv[k]), Q = corners(legLv[k + 1]);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; bar(P[i], Q[i], 1.1); bar(P[i], Q[j], .45); bar(P[j], Q[i], .45); bar(Q[i], Q[j], .4); } } }
      const sAt = y => 5 + 14 * Math.pow((276 - y) / 161, 1.6), shaft = []; for (let y = 115; y <= 276.01; y += 161 / 20) shaft.push(y);
      for (let k = 0; k + 1 < shaft.length; k++) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * sAt(shaft[k]), shaft[k], b * sAt(shaft[k])]), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * sAt(shaft[k + 1]), shaft[k + 1], b * sAt(shaft[k + 1])]);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; bar(P[i], Q[i], 1); bar(P[i], Q[j], .4); bar(P[j], Q[i], .4); bar(Q[i], Q[j], .35); } }
      for (let f = 0; f < 4; f++) { const rot = f * Math.PI / 2, pts = []; for (let k = 0; k <= 16; k++) { const th = k / 16 * Math.PI, x = 38 * Math.cos(th), y = 22 + 29 * Math.sin(th), z = -(cAt(y) + wAt(y)) * .98; pts.push([x * Math.cos(rot) - z * Math.sin(rot), y, x * Math.sin(rot) + z * Math.cos(rot)]); }
        for (let k = 0; k < 16; k++) bar(pts[k], pts[k + 1], .9); }
      const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), iron, mats.length); mats.forEach((m, k) => I.setMatrixAt(k, m)); I.castShadow = true; g.add(I);
      const M = (geo) => { const o = new THREE.Mesh(geo, iron); o.castShadow = true; g.add(o); return o; };
      for (const [a, b2] of [[0, 1], [1, 0]]) for (const sd of [-1, 1]) M(new THREE.BoxGeometry(a ? 74 : 12, 4.5, b2 ? 74 : 12).translate(a ? 0 : sd * 31, 57, b2 ? 0 : sd * 31));   // 1. Etage als Galerie
      M(new THREE.BoxGeometry(42, 3.5, 42).translate(0, 115, 0)); M(new THREE.BoxGeometry(18, 6, 18).translate(0, 277, 0)); M(new THREE.BoxGeometry(10, 8, 10).translate(0, 284, 0));
      M(new THREE.CylinderGeometry(.5, 1.4, 42, 6).translate(0, 309, 0));
      g.userData.top = 330; return g;
    },
    sacrecoeur() {
      // Nachbau in echten Maßen: Sockel mit Terrasse, Vorhalle mit drei Bögen nach Süden, Giebel mit Christus-Nische, Rosen, Reiterstandbilder,
      // Hauptkuppel 83 m (spitzbogig, Rippen, Säulengalerie, Laterne), vier kleine Kuppeln mit Laternen, Lisenen und Gesimse, Apsis, Glockenturm im Norden
      const g = new THREE.Group(), M = (geo, mat = stone) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      const roof = new THREE.MeshLambertMaterial({ color: "#E9E4D9", emissive: C("#FFE9C2"), emissiveIntensity: 0 }), deep = L("#2F2C29"), shade = L("#D8D0C0"), bronze = L("#4E6B57");
      glowing.push([stone, .55], [roof, .5]);
      const bars = [], up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
      const bar = (a, b2, t) => { A.set(...a); B.set(...b2); const d = B.clone().sub(A), l = d.length(); _q.setFromUnitVectors(up, d.normalize()); bars.push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), _q.clone(), new THREE.Vector3(t, l, t))); };
      // Kuppelform: bauchig mit leichter Spitze (wie das Original), als Drehkörper
      const prof = (r, h, t) => [Math.max(.01, r * Math.pow(Math.max(0, 1 - Math.pow(t, 2.1)), .55) * (1 - .06 * t)), h * t];
      const domeGeo = (r, h, n = 28) => { const pts = []; for (let k = 0; k <= 16; k++) pts.push(new THREE.Vector2(...prof(r, h, k / 16))); return new THREE.LatheGeometry(pts, n); };
      const arches = [];          // Bogenfenster: [x, y, z, Drehung, Breite, Höhe]
      const dome = (x, y, z, r, h, drumH, cols, lanternH) => {
        M(new THREE.CylinderGeometry(r * 1.1, r * 1.14, drumH * .3, 28).translate(x, y + drumH * .15, z));                           // Sockel des Tambours
        M(new THREE.CylinderGeometry(r * .97, r * .97, drumH * .7, 28).translate(x, y + drumH * .65, z));                            // Tambour
        const ci = new THREE.InstancedMesh(new THREE.CylinderGeometry(r * .03, r * .036, drumH * .62, 6), stone, cols);
        for (let k = 0; k < cols; k++) { const a = k / cols * Math.PI * 2, a2 = (k + .5) / cols * Math.PI * 2;
          _m.compose(_v.set(x + Math.cos(a) * r * 1.03, y + drumH * .62, z + Math.sin(a) * r * 1.03), _q.identity(), _s.set(1, 1, 1)); ci.setMatrixAt(k, _m);
          arches.push([x + Math.cos(a2) * r * .985, y + drumH * .78, z + Math.sin(a2) * r * .985, -a2 + Math.PI / 2, r * .1, drumH * .34]); }
        ci.castShadow = true; ci.userData.lv = 2; g.add(ci);
        M(new THREE.CylinderGeometry(r * 1.08, r * 1.04, r * .07, 28).translate(x, y + drumH, z));                                     // Gesims
        M(new THREE.CylinderGeometry(r * 1.0, r * 1.0, r * .12, 28).translate(x, y + drumH + r * .08, z), shade).userData.lv = 1;                      // Fries
        const y0 = y + drumH + r * .14; M(domeGeo(r, h).translate(x, y0, z), roof);
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; let pv = null;                                                // Rippen
          for (let j = 0; j <= 8; j++) { const [pr, py] = prof(r * 1.02, h * 1.01, j / 8 * .97), pt = [x + Math.cos(a) * pr, y0 + py, z + Math.sin(a) * pr]; if (pv) bar(pv, pt, r * .045); pv = pt; } }
        const ly = y0 + h * .97;                                                                                                       // Laterne mit Säulchen, kleiner Kuppel und Spitze
        M(new THREE.CylinderGeometry(r * .17, r * .19, lanternH * .45, 12).translate(x, ly + lanternH * .22, z));
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; bar([x + Math.cos(a) * r * .2, ly, z + Math.sin(a) * r * .2], [x + Math.cos(a) * r * .2, ly + lanternH * .45, z + Math.sin(a) * r * .2], r * .025); }
        M(domeGeo(r * .2, lanternH * .3, 12).translate(x, ly + lanternH * .45, z), roof);
        M(new THREE.CylinderGeometry(r * .015, r * .045, lanternH * .4, 6).translate(x, ly + lanternH * .9, z), roof);
      };
      const turret = (x, z, h, r = 1.3) => lvTag(g, 1, () => { M(new THREE.CylinderGeometry(r, r * 1.1, h, 10).translate(x, h / 2, z)); M(new THREE.CylinderGeometry(r * 1.2, r * 1.2, .5, 10).translate(x, h, z));
        M(domeGeo(r, r * 1.6, 10).translate(x, h + .25, z), roof); M(new THREE.ConeGeometry(r * .25, r * 1.6, 6).translate(x, h + r * 2.3, z), roof); });
      // Sockel mit Terrasse (verdeckt das Gelände unter dem Bau, steht auf Vorplatzhöhe)
      M(new THREE.BoxGeometry(64, 14, 108).translate(0, -7, -8), L("#E2D9C8")); M(new THREE.BoxGeometry(65, .7, 109).translate(0, -.35, -8), L("#EDE6D8"));
      for (let x = -31; x <= 31; x += .55) bar([x, 0, 46], [x, .85, 46], .16); for (let z = -61; z <= 45; z += .55) for (const sx of [-1, 1]) bar([sx * 32, 0, z], [sx * 32, .85, z], .16);
      M(new THREE.BoxGeometry(64, .22, .5).translate(0, .95, 46)); for (const sx of [-1, 1]) M(new THREE.BoxGeometry(.5, .22, 107).translate(sx * 32, .95, -8));
      // Schiff und Querhaus mit Sockelband, Lisenen, Gurtgesims und Dachgesims
      const body = (w, h, d, x, z) => { M(new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z)); M(new THREE.BoxGeometry(w + 1, 2, d + 1).translate(x, 1, z));
        lvTag(g, 1, () => M(new THREE.BoxGeometry(w + .8, .6, d + .8).translate(x, h * .58, z))); M(new THREE.BoxGeometry(w + 1.6, 1.2, d + 1.6).translate(x, h + .4, z)); M(new THREE.BoxGeometry(w + .6, 1.6, d + .6).translate(x, h + 1.6, z), shade);
        lvTag(g, 2, () => { for (let k = -d / 2 + 3; k <= d / 2 - 2; k += 6) for (const sx of [-1, 1]) M(new THREE.BoxGeometry(.6, h - 2, 1.4).translate(x + sx * (w / 2 + .3), h / 2 + 1, z + k));
        for (let k = -w / 2 + 3; k <= w / 2 - 2; k += 6) for (const sz of [-1, 1]) M(new THREE.BoxGeometry(1.4, h - 2, .6).translate(x + k, h / 2 + 1, z + sz * (d / 2 + .3))); }); };
      body(30, 26, 62, 0, -2); body(52, 24, 24, 0, -4);
      M(new THREE.BoxGeometry(28, 3, 60).translate(0, 29, -2), roof); M(new THREE.BoxGeometry(50, 3, 22).translate(0, 27, -4), roof);
      M(new THREE.CylinderGeometry(15, 15, 22, 28, 1, false, Math.PI / 2, Math.PI).translate(0, 11, -33)); M(new THREE.CylinderGeometry(15.8, 15.8, 1.2, 28, 1, false, Math.PI / 2, Math.PI).translate(0, 22.4, -33));   // Apsis
      M(domeGeo(15, 6, 28).translate(0, 23, -33), roof);
      for (let k = 0; k < 5; k++) { const a = Math.PI + (k + .5) / 5 * Math.PI, x = Math.cos(a) * 15.5, z = -33 + Math.sin(a) * 15.5;
        M(new THREE.CylinderGeometry(4.2, 4.4, 14, 16).translate(x, 7, z)); M(new THREE.CylinderGeometry(4.7, 4.7, .8, 16).translate(x, 14.2, z)); M(domeGeo(4.4, 3.6, 16).translate(x, 14.6, z), roof); arches.push([x + Math.cos(a) * 4.3, 9.5, z + Math.sin(a) * 4.3, -a + Math.PI / 2, 1.6, 4.5]); }
      for (const sx of [-1, 1]) { for (let z = -26; z <= 22; z += 6) if (Math.abs(z + 4) > 13) arches.push([sx * 15.05, 18.5, z, Math.PI / 2, 2.2, 7]); for (const z of [-12, -4, 4]) arches.push([sx * 26.05, 15, z, Math.PI / 2, 2.6, 8]); }
      for (const x of [-20, -12, 12, 20]) arches.push([x, 15, 8.05, 0, 2.6, 8], [x, 15, -16.05, Math.PI, 2.6, 8]);
      for (const [x, z] of [[-26, 8], [26, 8], [-26, -16], [26, -16], [-15, 29], [15, 29], [-15, -33], [15, -33]]) turret(x, z, 29, 1.2);
      // Kuppeln: Haupt-Kuppel über der Vierung, zwei kleine vorne, zwei hinten
      dome(0, 24, -4, 11, 28, 22, 24, 9); for (const x of [-11, 11]) dome(x, 27, 24, 4.2, 8.5, 9, 10, 4.5); for (const x of [-17, 17]) dome(x, 25, -18, 4.6, 9, 9, 10, 4.5);
      // Vorderfront: Vorhalle mit drei Bögen und Doppelsäulen, darüber Terrasse mit Brüstung
      M(new THREE.BoxGeometry(34, 16, 9).translate(0, 8, 34.5)); M(new THREE.BoxGeometry(35, 1.4, 10).translate(0, 16.4, 34.5)); M(new THREE.BoxGeometry(35, 1.6, 10).translate(0, .8, 34.5));
      for (const x of [-10.5, 0, 10.5]) { M(new THREE.BoxGeometry(7, 9, 2).translate(x, 6.1, 38.6), deep); M(new THREE.CylinderGeometry(3.5, 3.5, 2, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 10.6, 38.6), deep);
        M(new THREE.TorusGeometry(3.9, .45, 6, 20, Math.PI).translate(x, 10.6, 39.1)).userData.lv = 2; }
      lvTag(g, 2, () => { for (const x of [-15.8, -5.25, 5.25, 15.8]) for (const dx of [-.8, .8]) M(new THREE.CylinderGeometry(.5, .55, 10, 10).translate(x + dx, 6.6, 39.5)); });
      for (let x = -16.5; x <= 16.5; x += .5) bar([x, 17.1, 39.2], [x, 17.95, 39.2], .15); M(new THREE.BoxGeometry(34, .25, .5).translate(0, 18.1, 39.2));
      // Giebel mit Christus-Nische zwischen zwei Seitenteilen mit Rosen
      M(new THREE.BoxGeometry(17, 16, 5).translate(0, 25, 33)); const ped = new THREE.Shape([new THREE.Vector2(-9, 0), new THREE.Vector2(9, 0), new THREE.Vector2(0, 6)]);
      M(new THREE.ExtrudeGeometry(ped, { depth: 5.4, bevelEnabled: false }).translate(0, 33, 30.6)); M(new THREE.BoxGeometry(18.5, .8, 5.6).translate(0, 33, 33));
      M(new THREE.BoxGeometry(3.4, 6, 1).translate(0, 25.5, 35.2), deep); M(new THREE.CylinderGeometry(1.7, 1.7, 1, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 28.5, 35.2), deep);
      lvTag(g, 2, () => { M(new THREE.CylinderGeometry(.55, .75, 3.6, 8).translate(0, 24.6, 35.6)); M(new THREE.SphereGeometry(.45, 8, 6).translate(0, 26.9, 35.6)); });                       // Christus
      for (const sx of [-1, 1]) { M(new THREE.BoxGeometry(8, 13, 5).translate(sx * 12.8, 23, 33.5)); M(new THREE.BoxGeometry(8.6, .8, 5.6).translate(sx * 12.8, 29.6, 33.5));
        M(new THREE.CylinderGeometry(2.6, 2.6, .5, 24).rotateX(Math.PI / 2).translate(sx * 12.8, 23.5, 36.1), deep); M(new THREE.TorusGeometry(2.8, .4, 6, 24).translate(sx * 12.8, 23.5, 36.2));
        for (let k = 0; k < 4; k++) lvTag(g, 2, () => M(new THREE.BoxGeometry(5.2, .22, .3).rotateZ(k * Math.PI / 4).translate(sx * 12.8, 23.5, 36.35))); }
      // Reiterstandbilder (Jeanne d'Arc, Ludwig IX.) aus Bronze auf Sockeln vor den Seitenteilen
      for (const sx of [-1, 1]) { const h = new THREE.Group(); h.userData.lv = 2; h.position.set(sx * 12.8, 18.2, 37.6); h.rotation.y = sx * .15; g.add(h); M(new THREE.BoxGeometry(3, 1.6, 3.4).translate(sx * 12.8, 18.2 - .8, 37.6), shade);
        [[new THREE.BoxGeometry(.9, 1, 2.4), 0, 1.4, 0], [new THREE.BoxGeometry(.55, 1.1, .55), 0, 2.1, 1.1], [new THREE.BoxGeometry(.45, .45, .9), 0, 2.5, 1.55], [new THREE.CylinderGeometry(.28, .35, 1.1, 6), 0, 2.4, -.1], [new THREE.SphereGeometry(.24, 6, 5), 0, 3.15, -.1],
          ...[[-.3, .9], [.3, .9], [-.3, -.9], [.3, -.9]].map(([lx, lz]) => [new THREE.BoxGeometry(.18, 1, .18), lx, .5, lz])].forEach(([geo, a, b2, c2]) => { const o = new THREE.Mesh(geo.translate(a, b2, c2), bronze); o.castShadow = true; o.userData.lv = 2; h.add(o); }); }
      // Glockenturm im Norden (84 m): Sockel, Schaft mit Lisenen, Glockengeschoss mit Bögen, Kuppel mit Laterne
      M(new THREE.BoxGeometry(12, 3, 12).translate(0, 1.5, -52)); M(new THREE.BoxGeometry(11, 46, 11).translate(0, 26, -52)); M(new THREE.BoxGeometry(12, 1.2, 12).translate(0, 49.6, -52));
      for (const y of [17, 33]) M(new THREE.BoxGeometry(11.8, .6, 11.8).translate(0, y, -52));
      for (const r of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const rot = new THREE.Matrix4().makeRotationY(r);
        for (const dx of [-3.2, 0, 3.2]) arches.push([new THREE.Vector3(dx, 0, 5.55).applyMatrix4(rot).x, 45, new THREE.Vector3(dx, 0, 5.55).applyMatrix4(rot).z - 52, r, 2.2, 7]);
        for (const sx of [-1, 1]) M(new THREE.BoxGeometry(1, 44, .6).translate(sx * 5.2, 26, 5.8).applyMatrix4(rot).translate(0, 0, -52)); }
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) M(new THREE.ConeGeometry(.9, 4, 6).translate(sx * 5.3, 52.2, -52 + sz * 5.3), roof);
      dome(0, 50.2, -52, 5, 10, 8, 8, 6);
      // Bogenfenster: dunkles Rechteck mit Halbkreis, darum eine helle Laibung
      const archW = new THREE.BoxGeometry(1, 1, .4).translate(0, -.5, 0), archT = new THREE.CylinderGeometry(.5, .5, .4, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), archR = new THREE.TorusGeometry(.6, .09, 4, 12, Math.PI);
      const wI = new THREE.InstancedMesh(archW, deep, arches.length), tI = new THREE.InstancedMesh(archT, deep, arches.length), rI = new THREE.InstancedMesh(archR, stone, arches.length);
      arches.forEach(([x, y, z, ry, w, h], k) => { _q.setFromEuler(_e.set(0, ry, 0, "YXZ"));
        _m.compose(_v.set(x, y, z), _q, _s.set(w, h - w / 2, 1)); wI.setMatrixAt(k, _m); _m.compose(_v.set(x, y, z), _q, _s.set(w, w, 1)); tI.setMatrixAt(k, _m); _m.compose(_v.set(x, y, z).add(new THREE.Vector3(0, 0, .2).applyQuaternion(_q)), _q, _s.set(w, w, w)); rI.setMatrixAt(k, _m); });
      wI.userData.lv = tI.userData.lv = 1; rI.userData.lv = 2; g.add(wI, tI, rI);
      const BI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roof, bars.length); bars.forEach((m, k) => BI.setMatrixAt(k, m)); BI.castShadow = true; BI.userData.lv = 2; g.add(BI);
      g.userData.top = 90; g.userData.baseAt = [0, 48]; return g;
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
      const bladeM = new THREE.MeshLambertMaterial({ color: red ? "#FFE3E8" : "#E8DCC2", emissive: C(red ? "#FFB0C0" : "#000"), emissiveIntensity: 0 });
      let hubY, top, hubZ;
      if (red) {
        const front = canvasTex(512, 128, c2 => { c2.fillStyle = "#B30F28"; c2.fillRect(0, 0, 512, 128); c2.fillStyle = "#FFE7A8"; c2.font = "bold 46px serif"; c2.textAlign = "center"; c2.fillText("MOULIN ROUGE", 256, 62);
          c2.fillStyle = "#3A0610"; for (const x of [70, 200, 312, 442]) { c2.fillRect(x - 26, 82, 52, 46); c2.beginPath(); c2.arc(x, 82, 26, Math.PI, 0); c2.fill(); }
          c2.fillStyle = "#FFF2B0"; for (let x = 6; x < 512; x += 14) { c2.fillRect(x, 4, 5, 5); c2.fillRect(x, 70, 5, 5); } }); dispose.push(front);
        const fm = new THREE.MeshLambertMaterial({ map: front, emissive: C("#FFFFFF"), emissiveMap: front, emissiveIntensity: 0 }), rm = L("#B30F28");
        const house = M(new THREE.BoxGeometry(26, 9, 14).translate(0, 4.5, 0), [rm, rm, L("#7A0A1C"), rm, fm, rm]); glowing.push([fm, .9]);
        M(new THREE.BoxGeometry(26.6, .6, 14.6).translate(0, 9.3, 0), L("#8A0A1E"));
        M(new THREE.CylinderGeometry(3.2, 3.8, 11, 8).translate(-6, 15, 2)); M(new THREE.ConeGeometry(4.1, 3.6, 8).translate(-6, 22.3, 2), L("#8A0A1E"));
        M(new THREE.CylinderGeometry(4, 4, .5, 8).translate(-6, 20.4, 2), L("#FFE7A8"));
        for (const y of [12, 16]) M(new THREE.BoxGeometry(1.3, 1.8, .2).translate(-6, y, 5.7), L("#3A0610"));
        hubY = 18; hubZ = 5.9; top = 30; g.userData.hubX = -6;
      } else {
        M(new THREE.CylinderGeometry(3.6, 5.2, 3.2, 10).translate(0, 1.6, 0), L("#B9AE9A"));                         // Steinsockel
        M(new THREE.CylinderGeometry(.7, 1.1, 4.5, 8).translate(0, 5.4, 0), L("#4A3424"));                           // Bock (Mittelpfosten)
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; M(new THREE.BoxGeometry(.35, 4.6, .35).translate(0, 2.3, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(.42)).applyMatrix4(new THREE.Matrix4().makeRotationY(a)).translate(Math.cos(a) * -1.2, 3.1, Math.sin(a) * 1.2), L("#4A3424")); }
        M(new THREE.BoxGeometry(4.6, 6, 5.4).translate(0, 10.6, 0));                                                    // Mühlenhaus aus Brettern
        for (let y = 8; y < 13.6; y += .75) M(new THREE.BoxGeometry(4.7, .08, 5.5).translate(0, y, 0), L("#55392A"));  // Bretterfugen
        const rf = new THREE.CylinderGeometry(.01, 3.6, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.18); M(rf.translate(0, 14.9, 0), L("#3E2A1E"));   // Satteldach-artig
        M(new THREE.BoxGeometry(.3, .3, 7).rotateX(-.75).translate(0, 6.5, -4.6), L("#4A3424"));                         // Sterz (Drehbalken hinten)
        M(new THREE.BoxGeometry(1.4, 2.6, .5).translate(0, 4.2, 2.9), L("#3A2A20"));                                     // Treppe/Tür
        hubY = 12.2; hubZ = 3; top = 22;
      }
      const hub = new THREE.Group(); hub.position.set(g.userData.hubX || 0, hubY, hubZ); g.add(hub);
      M(new THREE.CylinderGeometry(.5, .5, 1.4, 8).rotateX(Math.PI / 2).translate(hub.position.x, hubY, hubZ - .4), L("#3A2A20"));
      const sg = sail(red ? 9.5 : 10.5);
      for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(sg, bladeM); bl.rotation.z = k * Math.PI / 2 + .3; bl.castShadow = true; hub.add(bl); }
      if (red) glowing.push([mat, .8], [bladeM, 1]);
      g.userData = { spin: hub, speed: red ? .6 : .25, top }; return g;
    },
    redmill(mk) { return BUILD.windmill(mk, true); },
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
        const fr = new THREE.Mesh(new THREE.BoxGeometry(1, .8, .03), L("#F4EFE6")); fr.position.set(1.2, 1.35, .51); fr.rotation.x = -.15; st.add(fr); pic.position.z = .53;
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
        box2(W2 + 1, .25, 11, 0, 5.2, 0, glassRoof); box2(W2 + 1.2, .3, .3, 0, 5.2, 5.5, frame); box2(W2 + 1.2, .3, .3, 0, 5.2, -5.5, frame);
        for (const sx of [-W2 / 2, W2 / 2]) for (const sz of [-5, 0, 5]) box2(.25, 5.2, .25, sx, 2.6, sz, frame);
        box2(W2 + 2, 1.2, 12, 0, -.6, 0, conc);                                                     // Bahnsteig
        box2(W2, 3.2, .2, 0, 1.6, end ? 5.6 : -5.6, new THREE.MeshLambertMaterial({ color: "#E9F1F8", transparent: true, opacity: .35 }));   // Glaswand am Ende
        box2(W2 + 1.4, .9, .5, 0, 5.8, end ? 5.6 : -5.6, L("#1C3F94"));                                 // Schild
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
        for (const sx of [-1, 1]) { part(.05, 1.55, 9.3, 1.62, glass, sx * 1.39); for (const mz of [-3.5, -1.2, 1.2, 3.5]) part(.07, 1.6, .16, 1.6, L("#3B4248"), sx * 1.41, mz); for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(.04, .04, 9.8).translate(sx * (.85 + k * .15), .55 + k * .24, 0), ridge); }
        for (const sz of [-1, 1]) { part(2.3, 1.55, .05, 1.62, glass, 0, sz * 5.02); part(1.5, .22, .05, 1.3, lampM, 0, sz * 5.03);           // Frontfenster und Leuchtband
          for (let k = 0; k < 3; k++) part(2.1 - k * .3, .05, .05, .55 + k * .25, ridge, 0, sz * 5.03);
          part(1.9, .85, 1.3, -.45, black, 0, sz * 4.4); part(.3, .3, .1, -.35, L("#D0D0C8"), -.6, sz * 5.06); part(.3, .3, .1, -.35, L("#D0D0C8"), .6, sz * 5.06); }   // schwarzer Keil mit Puffern
        part(1.6, .5, 7, -.2, black);                                                                                // Fahrgestell
        for (const z of [-3.2, 3.2]) for (const x of [-.72, .72]) part(.18, .45, .6, -.25, black, x, z);              // Räder
        g.add(c); return c; });
      g.userData = { cabins, paths: lines, base: [mk.x, by, mk.z], bed: BED, top: 14 }; return g;
    }
  };
  const marks = MARKS.map(mk => {
    const o = (BUILD[mk.type] || BUILD.label)(mk); if (mk.type !== "funicular") mergeStatic(o); o.rotation.y = mk.rot || 0;
    const ba = o.userData.baseAt, bp = ba ? new THREE.Vector3(ba[0], 0, ba[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.rotation.y) : null;   // Bauten auf Sockel: Höhe vom Vorplatz
    o.position.set(mk.x, bp ? hAt(mk.x + bp.x, mk.z + bp.z) : hAt(mk.x, mk.z), mk.z);
    o.traverse(c => { if (c.isMesh) c.userData.mark = mk; }); o.userData.mk = mk; o.userData.grow = W.mk.includes(mk.name) ? 1 : 0; o.visible = false; scene.add(o);
    meta.forEach(m => { if (Math.hypot(m.x - mk.x, m.z - mk.z) < 8) markHide.add(m.i); });
    return o;
  });
  // Echte 3D-Modelle (frei lizenziert, Quelle in stadt.json) ersetzen die gebauten Wahrzeichen, sobald sie geladen sind
  const photoMats = [];
  (async () => {
    const want = marks.filter(o => (city.modelle || {})[o.userData.mk.name]); if (!want.length) return;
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
  const PEOPLE = small ? 120 : 190;
  const pGeo = { leg: new THREE.BoxGeometry(.17, .86, .2).translate(0, -.43, 0), arm: new THREE.BoxGeometry(.12, .68, .14).translate(0, -.34, 0), body: new THREE.CylinderGeometry(.2, .17, .66, 8).translate(0, 1.22, 0),
    hip: new THREE.BoxGeometry(.36, .2, .22).translate(0, .92, 0), head: new THREE.SphereGeometry(.12, 10, 8).scale(1, 1.15, 1).translate(0, 1.71, 0), hair: new THREE.SphereGeometry(.13, 10, 6, 0, 6.3, 0, 1.7).translate(0, 1.73, -.01),
    shoe: new THREE.BoxGeometry(.17, .09, .28).translate(0, -.86, .04) };
  const ppl = {}; for (const k in pGeo) { ppl[k] = new THREE.InstancedMesh(pGeo[k], new THREE.MeshLambertMaterial(), /leg|arm|shoe/.test(k) ? PEOPLE * 2 : PEOPLE); ppl[k].castShadow = !/hair|shoe/.test(k); ppl[k].frustumCulled = false; scene.add(ppl[k]); }
  const SKIN = ["#F1C9A5", "#E0AC84", "#C68863", "#8D5A3B", "#5C3A26", "#F5D6BE"], JACKET = ["#1F2A44", "#D7263D", "#F2B705", "#2E7D4F", "#F4EFE6", "#6C4AB6", "#E07A5F", "#3D405B", "#1C3F94", "#8E9AAF", "#B5452A", "#2A9D8F"];
  const PANTS = ["#2B3A55", "#1E1E24", "#4A5568", "#6B4F3A", "#3B5B92"], HAIR = ["#1B1410", "#3B2417", "#6B4423", "#B5894E", "#D8C08A", "#8A8A8A"];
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
  function placePerson(p, x, z, yaw, swing, bob) {
    pM.compose(_v.set(x, hAt(x, z) + .86 * p.s + bob, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(p.s * 1.25)); pM.multiply(pL.makeTranslation(0, -.86, 0));
    for (const k of ["body", "hip", "head", "hair"]) ppl[k].setMatrixAt(p.k, pM);
    for (const side of [0, 1]) { const sg = side ? 1 : -1;
      pL.makeTranslation(sg * .1, .86, 0).multiply(pR.makeRotationX(swing * sg)); pL.premultiply(pM); ppl.leg.setMatrixAt(p.k * 2 + side, pL); ppl.shoe.setMatrixAt(p.k * 2 + side, pL);
      pL.makeTranslation(sg * .27, 1.5, 0).multiply(pR.makeRotationX(-swing * sg * .9)).multiply(pR.makeRotationZ(sg * .08)); pL.premultiply(pM); ppl.arm.setMatrixAt(p.k * 2 + side, pL); }
  }

  // ---------- Verkehr: Autos, Taxis, Motorroller (Rechtsverkehr), Busse auf den Busstraßen ----------
  const carWays = roadsAll.filter(r => (r.k === 1 || r.k === 2 || r.k === 3) && r.len > 30);
  const ends = new Map(); const key = ([x, z]) => Math.round(x / 4) + "," + Math.round(z / 4);
  carWays.forEach(r => { for (const [pt, e] of [[r.p[0], 0], [r.p.at(-1), 1]]) { const kk = key(pt); if (!ends.has(kk)) ends.set(kk, []); ends.get(kk).push([r, e]); } });
  const CARS = carWays.length ? (small ? 30 : 50) : 0;
  const cGeo = { body: new THREE.BoxGeometry(1.75, .62, 4.1).translate(0, .62, 0), cab: new THREE.BoxGeometry(1.55, .55, 2.1).translate(0, 1.2, -.2), glass: new THREE.BoxGeometry(1.58, .4, 2.0).translate(0, 1.22, -.2),
    wheel: new THREE.CylinderGeometry(.33, .33, .24, 10).rotateZ(Math.PI / 2), lf: new THREE.BoxGeometry(.32, .14, .06), lr: new THREE.BoxGeometry(.32, .12, .06) };
  const car = {}; for (const k in cGeo) { car[k] = new THREE.InstancedMesh(cGeo[k], new THREE.MeshLambertMaterial({ color: { body: "#fff", cab: "#fff", glass: "#26323F", wheel: "#1A1A1E", lf: "#FFF6D8", lr: "#C8102E" }[k], emissive: C(k === "lf" ? "#FFF2C0" : k === "lr" ? "#FF2030" : "#000"), emissiveIntensity: 0 }), Math.max(1, k === "wheel" ? CARS * 4 : /lf|lr/.test(k) ? CARS * 2 : CARS));
    car[k].castShadow = /body|cab/.test(k); car[k].frustumCulled = false; car[k].count = k === "wheel" ? CARS * 4 : /lf|lr/.test(k) ? CARS * 2 : CARS; scene.add(car[k]); }
  const CARC = ["#D7263D", "#F4EFE6", "#1C3F94", "#2B2D42", "#F2B705", "#8E9AAF", "#2E7D4F", "#1A1A1E", "#E07A5F", "#C9D6DE"];
  const cars = [];
  for (let k = 0; k < CARS; k++) { const near = carWays.filter(r => nearOpen(r.p[0][0], r.p[0][1])), pool = near.length > 3 ? near : carWays, r = pool[Math.floor(hash(k * 1.7) * pool.length)];
    cars.push({ k, r, d: hash(k) * r.len, dir: hash(k * 3) < .5 ? 1 : -1, v: 7 + hash(k * 9) * 4, scooter: k % 7 === 6 }); const c = C(CARC[k % CARC.length]); car.body.setColorAt(k, c); car.cab.setColorAt(k, c); }
  const headPos = new Float32Array(Math.max(1, CARS * 2) * 3), headGlow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(headPos, 3)),
    new THREE.PointsMaterial({ map: glowT, size: 9, color: "#FFF1C8", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  headGlow.frustumCulled = false; scene.add(headGlow);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function placeCar(c, x, z, yaw) {
    const sc = c.scooter ? .45 : 1, fx = Math.sin(yaw) * 2, fz = Math.cos(yaw) * 2, slope = Math.atan2(hAt(x + fx, z + fz) - hAt(x - fx, z - fz), 4);
    pM.compose(_v.set(x, hAt(x, z), z), _q.setFromEuler(_e.set(-slope, yaw, 0, "YXZ")), _s.set(sc * (c.scooter ? .7 : 1), c.scooter ? .9 : 1, sc));
    car.body.setMatrixAt(c.k, pM); car.cab.setMatrixAt(c.k, c.scooter ? ZERO : pM); car.glass.setMatrixAt(c.k, c.scooter ? ZERO : pM);
    [[-.82, 1.35], [.82, 1.35], [-.82, -1.35], [.82, -1.35]].forEach(([wx, wz], i) => { pL.makeTranslation(wx, .33, wz).premultiply(pM); car.wheel.setMatrixAt(c.k * 4 + i, pL); });
    [-.6, .6].forEach((lx, i) => { pL.makeTranslation(lx, .72, 2.06).premultiply(pM); car.lf.setMatrixAt(c.k * 2 + i, pL); pL.makeTranslation(lx, .78, -2.06).premultiply(pM); car.lr.setMatrixAt(c.k * 2 + i, pL);
      _v.set(lx, .72, 2.4).applyMatrix4(pM); headPos.set([_v.x, _v.y, _v.z], (c.k * 2 + i) * 3); });
  }
  function stepCar(c, dt) {
    c.d += c.v * dt;
    if (c.d > c.r.len) {         // am Ende: in eine anschließende Straße einbiegen, sonst wenden
      const endPt = c.dir > 0 ? c.r.p.at(-1) : c.r.p[0], next = (ends.get(key(endPt)) || []).filter(([r]) => r !== c.r);
      if (next.length) { const [r, e] = next[Math.floor(Math.random() * next.length)]; c.r = r; c.dir = e === 0 ? 1 : -1; } else c.dir *= -1;
      c.d = 0;
    }
    const dd = c.dir > 0 ? c.d : c.r.len - c.d, p = at(c.r, dd), yaw = p.a + (c.dir > 0 ? 0 : Math.PI), lane = Math.min(2.6, c.r.w / 4);
    placeCar(c, p.x + Math.cos(yaw) * lane * -1 * -1, p.z - Math.sin(yaw) * lane, yaw);
  }
  // Busse auf der längsten Busstraße
  const busRoads = roadsAll.filter(r => r.k === 3);
  const busPath = busRoads.length ? (() => { let best = busRoads[0]; busRoads.forEach(r => { if (r.len > best.len) best = r; }); return best; })() : null;
  const buses = busPath ? [0, 1, 2].map(k => { const g = new THREE.Group();
    [[new THREE.BoxGeometry(2.5, 1.4, 12).translate(0, 1.1, 0), "#F4EFE6"], [new THREE.BoxGeometry(2.52, 1.0, 11.6).translate(0, 2.3, 0), city.busfarbe || "#2E8B57"], [new THREE.BoxGeometry(2.54, .7, 11.4).translate(0, 2.25, 0), "#22303C"], [new THREE.BoxGeometry(2.4, .15, 11.8).translate(0, 2.88, 0), "#E9EEF0"]]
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

  // ---------- Wolken am Himmel, Nebel über geschlossenen Vierteln, Sterne ----------
  const puff = puffTex(); dispose.push(puff);
  const skyC = []; for (let k = 0; k < 7; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: .7 })); s.scale.set(260, 110, 1); s.position.set((hash(k) - .5) * 2400, 380 + hash(k + 1) * 120, -600 - hash(k + 2) * 900); scene.add(s); skyC.push(s); }
  const clouds = DIST.map((_, d) => { if (d <= W.dSeen) return null; const g = new THREE.Group(), o = order[d], n = Math.min(28, o.length);
    for (let k = 0; k < n; k++) { const m = meta[o[Math.floor(k * o.length / n)]], s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: .95 }));
      s.scale.set(110, 65, 1); s.position.set(m.x + (hash(k + d) - .5) * 30, m.g + 24 + hash(k * 1.7 + d) * 16, m.z + (hash(k * 2.3) - .5) * 30); g.add(s); }
    g.userData = { lift: 0 }; scene.add(g); return g; });
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 1800 }, (_, i) => { const k = Math.floor(i / 3), a = hash(k) * 6.28, e = .15 + hash(k + .5) * 1.3; return [Math.cos(a) * Math.cos(e) * 3000, Math.sin(e) * 3000, Math.sin(a) * Math.cos(e) * 3000][i % 3]; }), 3)),
    new THREE.PointsMaterial({ color: "#fff", size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  scene.add(stars);

  // Teilchen: Staub beim Bauen, Konfetti, Feuerwerk
  const PN = 1400, pPos = new Float32Array(PN * 3).fill(-999), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN), ptG = new THREE.BufferGeometry();
  ptG.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); ptG.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const sparks = new THREE.Points(ptG, new THREE.PointsMaterial({ size: 1.8, vertexColors: true, transparent: true, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
  let pN = 0; const CONF = ["#D7263D", "#F2B705", "#1C3F94", "#FFFFFF", "#2E7D4F", "#FF8FAB"].map(C);
  function burst(x, y, z, n, kind) {
    for (let k = 0; k < n; k++) { const i = pN = (pN + 1) % PN, a = Math.random() * 6.28, e = Math.random() * 1.5, sp = kind === "fire" ? 26 : kind === "dust" ? 6 : 12 + Math.random() * 10;
      pPos.set([x, y, z], i * 3);
      pVel.set(kind === "fire" ? [Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp] : kind === "dust" ? [Math.cos(a) * sp, 2 + Math.random() * 3, Math.sin(a) * sp] : [Math.cos(a) * 6 * Math.random(), sp, Math.sin(a) * 6 * Math.random()], i * 3);
      (kind === "dust" ? C("#D9CFBD") : CONF[(kind === "fire" ? n : k) % CONF.length]).toArray(pCol, i * 3);
      pLife[i] = kind === "fire" ? 1.8 : kind === "dust" ? 1.1 : 2.4; }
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
      <button class="s-btn" id="s-home" aria-label="Zur Übersicht">⌂</button>
    </div>
    <div class="s-osm">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende${DEM ? " · Höhen © IGN" : ""}${city.modelle ? ` · <a href="#" id="s-src">Quellen</a>` : ""}</div>
    <div class="s-bottom" id="s-bottom">
      <button class="s-btn s-hint" id="s-hint" hidden></button>
      <div class="s-goal" id="s-goal"></div>
      <div class="s-time"><span aria-hidden="true">☀️</span><input type="range" id="s-hour" min="0" max="24" step=".05" aria-label="Tageszeit"><span id="s-clock"></span><button class="s-btn" id="s-now" hidden>Jetzt</button></div>
    </div>
    <div class="s-sheet" id="s-sheet" role="dialog" aria-live="polite"></div>
    <div class="s-banner" id="s-banner"></div>
    <div class="s-room" id="s-room" hidden><div class="s-labels" id="s-rlabels"></div><div class="s-top"><button class="s-btn" id="s-out" style="pointer-events:auto">← Raus</button><div class="s-sign"><span id="s-rtitle"></span><small id="s-rcount"></small></div></div></div>
    <div class="s-fade" id="s-fade"></div>`);
  const $ = s => el.querySelector(s);

  function upcoming(max = 4000) { const atA = [...slotAt], n = [...cnt], out = [], saved = owner.slice(); while (out.length < max) { const b = nextSlot(atA, n); if (b < 0) break; out.push(b); owner[b] = 1e9; n[meta[b].d]++; } owner.set(saved); return out; }
  function hud() {
    let gold = 0; for (let k = 0; k < built; k++) if (shownTier[W.built[k].b] === 3) gold++;
    $("#s-count").textContent = `${built} ${built === 1 ? "Haus" : "Häuser"}${gold ? ` · ${gold} ${gold === 1 ? "goldenes Dach" : "goldene Dächer"}` : ""}`;
    $("#s-dn").textContent = `${shownD + 1}/${DIST.length}`;
    const next = MARKS.filter(m => m.d <= shownD && !markOn(m)).map(m => ({ m, left: m.at + 1 - builtIn(m.d) })).sort((a, b) => a.left - b.left)[0];
    if (next) { const pct = (1 - next.left / Math.max(next.m.at + 1, next.left)) * 100;
      $("#s-goal").innerHTML = `<div class="r"><span>Nächstes Wahrzeichen</span><span>noch <b>${next.left}</b> ${next.left === 1 ? "Wort" : "Wörter"}</span></div><b class="n">★ ${esc(next.m.name)}</b><div class="s-bar"><i style="width:${pct}%"></i></div>`; }
    else $("#s-goal").innerHTML = shownD < DIST.length - 1 ? `<div class="r"><span>Alle Wahrzeichen hier stehen</span></div><b class="n">Schaff eine Unit, dann lichtet sich der Nebel über ${esc(DIST[shownD + 1][0])}</b>`
      : `<b class="n">Ganz ${esc(data.name)} ist offen!</b><div class="r"><span>${esc(T_.weiter || "Jedes neue Wort baut weiter.")}</span></div>`;
    marks.forEach(o => { const on = markOn(o.userData.mk) && W.mk.includes(o.userData.mk.name); o.visible = on; });
  }

  // Schilder über Wahrzeichen und aufsteigende Wörter
  const labels = [];
  function label(text, x, y, z, cls, life, onClick) { const d = document.createElement("div"); d.className = "s-lbl " + (cls || ""); d.textContent = text; if (onClick) { d.classList.add("tap"); d.onclick = e => { e.stopPropagation(); onClick(); }; } $("#s-labels").append(d); const Lb = { d, x, y, z, life, t: 0 }; labels.push(Lb); return Lb; }
  MARKS.forEach((m, i) => { const Lb = label(m.name, m.x, 0, m.z, "", 0, () => markSheet(m)); Lb.mark = m; Lb.top = marks[i].userData.top || 20; });

  // ---------- Kamera: ein Finger dreht, zwei Finger zoomen und verschieben, Rad zoomt ----------
  const cam = { tx: 0, ty: 20, tz: 30, dist: 520, az: .35, pol: .95 };
  let fly = null;
  function placeCam() { const s = Math.sin(cam.pol); camera.position.set(cam.tx + cam.dist * s * Math.sin(cam.az), cam.ty + cam.dist * Math.cos(cam.pol), cam.tz + cam.dist * s * Math.cos(cam.az)); camera.lookAt(cam.tx, cam.ty, cam.tz); }
  function flyTo(x, y, z, dist, pol, az, dur = 1.6) { const f = { ...cam }; let a1 = az ?? cam.az; while (a1 - f.az > Math.PI) a1 -= 2 * Math.PI; while (a1 - f.az < -Math.PI) a1 += 2 * Math.PI;
    return new Promise(res => { fly = { f, t: { tx: x, ty: y, tz: z, dist, pol: pol ?? cam.pol, az: a1 }, k: 0, dur: reduce ? .01 : dur, hop: Math.min(260, Math.hypot(x - cam.tx, z - cam.tz) * .3), res }; }); }
  const ptrs = new Map(); let pinch0 = 0, mid0 = null, downAt = null;
  const cv = renderer.domElement;
  cv.addEventListener("pointerdown", e => { try { cv.setPointerCapture(e.pointerId); } catch (x) { } ptrs.set(e.pointerId, [e.clientX, e.clientY]); downAt = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); mid0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } });
  cv.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (inRoom) { if (ptrs.size === 1) { rYaw = clamp(rYaw + dx * .004, -.9, .9); rPitch = clamp(rPitch + dy * .003, -.45, .3); } return; }
    if (fly || tour) return;
    if (ptrs.size === 1) { cam.az -= dx * .006; cam.pol = clamp(cam.pol - dy * .004, .3, 1.32); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (pinch0) cam.dist = clamp(cam.dist * pinch0 / d, 40, 1300); pinch0 = d;
      if (mid0) { const k = cam.dist / 700, mx = mid[0] - mid0[0], my = mid[1] - mid0[1], c = Math.cos(cam.az), s = Math.sin(cam.az); cam.tx -= (mx * c + my * s) * k; cam.tz -= (-mx * s + my * c) * k; } mid0 = mid; }
  });
  const up = e => { const was = ptrs.size; ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; mid0 = null; }
    if (was === 1 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 8 && performance.now() - downAt.t < 450) tap(e); downAt = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); pinch0 = 0; mid0 = null; });
  cv.addEventListener("wheel", e => { e.preventDefault(); if (!inRoom) cam.dist = clamp(cam.dist * (1 + Math.sign(e.deltaY) * .1), 40, 1300); }, { passive: false });
  // Ziehen mit der Maus und gedrückter Umschalttaste verschiebt
  cv.addEventListener("pointermove", e => { if (e.shiftKey && ptrs.size === 1 && !inRoom) { const k = cam.dist / 700, c = Math.cos(cam.az), s = Math.sin(cam.az); cam.tx -= (e.movementX * c + e.movementY * s) * k; cam.tz -= (-e.movementX * s + e.movementY * c) * k; cam.az += e.movementX * .006; cam.pol += e.movementY * .004; } });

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
    const hits = ray.intersectObjects([city3, city3F, cityG, cityOther, ...marks.filter(o => o.visible)], true);
    for (const h of hits) {
      if (h.object === city3 || h.object === city3F || h.object === cityG || h.object === cityOther) { const i = h.object.userData.ids[h.face.a]; if (i != null && isBuilt(i)) return select(i); continue; }
      if (h.object.userData.mark) return markSheet(h.object.userData.mark);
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
    const m = meta[i], w = W.built[owner[i]], card = api.cards().find(c => c.id === w.id), fach = card ? card.level : SIT, t = tierOf(fach), rk = roomOf(i), rd = rk && city.raeume[rk];
    const how = t === 0 ? `Die Farbe ist grau, weil „${esc(w.en)}“ zurückgerutscht ist. Üb es wieder bis Fach ${SIT}, dann strahlt das Haus wieder.`
      : t === 1 ? `Noch ${5 - fach} ${5 - fach === 1 ? "Fach" : "Fächer"}, dann blühen Geranien und du kannst hinein.` : t === 2 ? `Geranien blühen! Noch ${7 - fach} ${7 - fach === 1 ? "Fach" : "Fächer"} bis zum goldenen Dach.` : "Goldenes Dach! Dieses Wort sitzt richtig fest.";
    sheet(`${m.name ? `<div class="s-pill" style="display:inline-block;margin-bottom:6px">${esc(m.name)}</div>` : ""}<div class="s-en">${esc(w.en)}</div><div class="s-de">${esc(w.de)}</div>
      <div class="s-pills"><span class="s-pill">Haus Nr. ${owner[i] + 1}</span><span class="s-pill${t === 3 ? " gold" : ""}">Fach ${fach}</span><span class="s-pill">${esc(DIST[m.d][0])}</span></div>
      <div class="s-how">${how}</div>
      <div class="s-pills">${api.say ? `<button class="s-btn s-act" id="s-say">🔊 Anhören</button>` : ""}${rd ? (t >= 2 ? `<button class="s-btn s-act red" id="s-enter">🚪 ${esc(rd.titel)} betreten</button>` : `<button class="s-btn" disabled>🔒 Hinein ab Fach 5</button>`) : ""}</div>`);
    if ($("#s-say")) $("#s-say").onclick = () => api.say(w.en);
    if ($("#s-enter")) $("#s-enter").onclick = () => enterRoom(rk);
    if (!quiet) { api.sound?.("good"); flyTo(m.x, m.g + m.h * .4, m.z, clamp(m.h * 4 + m.r * 6, 90, 260), 1.0, undefined, 1.2); }
  }
  function markSheet(mk, quiet) {
    if (!quiet && mk.d <= shownD) { api.sound?.("tap"); flyTo(mk.x, hAt(mk.x, mk.z) + 12, mk.z, (VIEWD[mk.type] || 90), 1.05, undefined, 1.6); }
    const on = markOn(mk) && W.mk.includes(mk.name), left = mk.at + 1 - builtIn(mk.d), txt = (city.wahrzeichen || {})[mk.name] || "";
    sheet(`<div class="s-en" style="font-size:26px">${on ? "★" : "🔒"} ${esc(mk.name)}</div><div class="s-de">${on ? esc(txt) : mk.d > shownD ? `Liegt noch im Nebel über ${esc(DIST[mk.d][0])}. Schaff eine Unit, dann lichtet er sich.` : `Erscheint, wenn in ${esc(DIST[mk.d][0])} noch ${left} ${left === 1 ? "Wort sitzt" : "Wörter sitzen"} (ab Fach ${SIT}).`}</div>`);
  }
  function showLot(i) {
    const m = meta[i], left = upcoming().indexOf(i) + 1;
    sheet(`<div class="s-en" style="font-size:24px">${m.d > shownD ? "Im Nebel" : "Bauplatz"}</div><div class="s-de">${m.d > shownD ? `Das Viertel ${esc(DIST[m.d][0])} liegt noch im Nebel. Jede Unit, die du schaffst (8 von 10 Wörtern ab Fach ${SIT}), öffnet ein neues Viertel.`
      : left > 0 ? `Hier wird gebaut, wenn noch ${left} ${left === 1 ? "Wort sitzt" : "Wörter sitzen"} (ab Fach ${SIT}).` : "Hier wird später gebaut."}</div>`);
  }
  function sheet(html) { $("#s-sheet").innerHTML = `<button class="s-btn s-x" aria-label="Schließen">✕</button>` + html; $("#s-sheet").classList.add("on"); $("#s-bottom").style.visibility = "hidden"; $("#s-sheet .s-x").onclick = hideSheet; }
  function hideSheet() { $("#s-sheet").classList.remove("on"); $("#s-bottom").style.visibility = ""; }
  if ($("#s-src")) $("#s-src").onclick = e => { e.preventDefault(); sheet(`<div class="s-en" style="font-size:22px">Quellen</div><div class="s-how">Karte: © OpenStreetMap-Mitwirkende, ODbL 1.0.<br>${Object.entries(city.modelle).map(([n, md]) => `${esc(n)}: ${esc(md.quelle)}`).join("<br>")}<br>3D-Grafik: three.js (MIT).</div>`); };
  $("#s-home").onclick = () => { hideSheet(); flyTo(overviewTarget().x, 15, overviewTarget().z, overviewDist(), .95, undefined, 1.4); };
  $("#s-dist").onclick = () => {
    if (tour) return;
    const best = units.filter(u => !u.done).sort((a, b) => b.pct - a.pct)[0];
    sheet(`<div class="s-en" style="font-size:24px">Viertel von ${esc(data.name)}</div><div class="s-pills">${DIST.map(([n], d) => `<button class="s-btn" data-d="${d}" style="min-height:38px;${d > shownD ? "opacity:.6" : ""}">${d > shownD ? "☁️" : "📍"} ${esc(n)}${d <= shownD ? ` · ${builtIn(d)}/${order[d].length}` : ""}</button>`).join("")}</div>
      <div class="s-how">${shownD < DIST.length - 1 ? `Schaff eine Unit (8 von 10 Wörtern ab Fach ${SIT}), dann lichtet sich der Nebel über ${esc(DIST[shownD + 1][0])}.${best ? ` Am weitesten ist „${esc(best.name)}“ mit ${Math.round(best.pct * 100)} %.` : ""}` : esc(T_.alleOffen || "Alle Viertel sind offen.")}</div>`);
    el.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { const [, x, z] = DIST[+b.dataset.d]; hideSheet(); flyTo(x, 15, z, 420, .9, undefined, 1.6); });
  };

  // ---------- Tageszeit ----------
  let hourOverride = null, NIGHT = 0;
  function applyTime() {
    const d = new Date(), h = hourOverride ?? d.getHours() + d.getMinutes() / 60;
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    const s = sunPos(d.getTime(), LAT, LON), sky = skyAt(s.alt), r = Math.PI / 180;
    const alt = s.alt > -4 ? Math.max(8, s.alt) : 35, az = s.alt > -4 ? s.az : s.az + 180;
    sun.userData.dir = new THREE.Vector3(Math.sin(az * r) * Math.cos(alt * r), Math.sin(alt * r), -Math.cos(az * r) * Math.cos(alt * r));
    sun.color.copy(sky.sun); sun.intensity = sky.sunI; hemi.color.copy(sky.hemi); hemi.groundColor.copy(sky.ground); hemi.intensity = sky.hemiI;
    scene.fog.color.copy(sky.hor); el.style.background = `linear-gradient(#${sky.top.getHexString()},#${sky.hor.getHexString()} 75%)`;
    NIGHT = sky.night; wallMat.emissiveIntensity = wallMatF.emissiveIntensity = NIGHT * 1.1; groundMat.emissiveIntensity = NIGHT * 1.3; lamps.material.opacity = NIGHT; stars.material.opacity = NIGHT * .9; headGlow.material.opacity = NIGHT * .9;
    car.lf.material.emissiveIntensity = NIGHT * 1.5; car.lr.material.emissiveIntensity = .3 + NIGHT; glowing.forEach(([m, k]) => m.emissiveIntensity = NIGHT * k); photoMats.forEach(m => { m.emissiveIntensity = .7 - NIGHT * .35; m.emissive.set(NIGHT > .5 ? "#FFE2B0" : "#FFFFFF"); });
    if (eiffel) eiffel.iron.emissiveIntensity = NIGHT * .9;
    skyC.forEach(c => c.material.color.copy(sky.hemi).lerp(C("#fff"), 1 - NIGHT * .7));
    clouds.forEach(c => c && c.children.forEach(s => s.material.color.copy(sky.hemi).lerp(C("#fff"), 1 - NIGHT * .7)));
    $("#s-hour").value = h; $("#s-clock").textContent = `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`; $("#s-now").hidden = hourOverride === null;
  }
  $("#s-hour").oninput = e => { hourOverride = +e.target.value; applyTime(); };
  $("#s-now").onclick = () => { hourOverride = null; applyTime(); };
  const timeTimer = setInterval(() => { if (hourOverride === null) applyTime(); }, 60000);

  // ---------- Tagesschatz ----------
  let treasure = null;
  const TR = api.treasure;
  if (TR && TR.ready && startBuilt >= 3) {
    let hs = 0; for (const ch of TR.day) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    const m = meta[W.built[hs % startBuilt].b], y = m.top + 8, box3 = new THREE.Group();
    [[3, 3, 3, 0, "#F2B705"], [3.3, .9, 3.3, 1.5, "#D7263D"], [.7, 3.2, 3.2, 0, "#D7263D"], [3.2, 3.2, .7, 0, "#D7263D"]].forEach(([w, h, d, yy, c]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c, emissive: C(c), emissiveIntensity: .35 })); b.position.y = yy; box3.add(b); });
    box3.position.set(m.x, y, m.z); box3.scale.setScalar(1.6);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 4, 300, 16, 1, true).translate(0, 150, 0), new THREE.MeshBasicMaterial({ color: "#FFE08A", transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.set(m.x, y - 6, m.z); scene.add(box3, beam); treasure = { box: box3, beam, m, y, found: false, t: 0 };
  }
  function findTreasure() {
    treasure.found = true; TR.claim(); $("#s-hint").hidden = true; burst(treasure.m.x, treasure.y, treasure.m.z, 200, "conf"); api.sound?.("up"); api.confetti?.();
    banner("🎁 Schatz gefunden!", "Ein Sticker-Päckchen wartet auf der Startseite", 2400);
  }
  function finishIntro() {
    if (!treasure || treasure.found) return;
    const h = $("#s-hint"); h.hidden = false; h.textContent = "🎁 Heute ist ein Schatz versteckt. Folge dem Lichtstrahl!";
    h.onclick = () => { hideSheet(); flyTo(treasure.m.x, treasure.y, treasure.m.z, 220, 1.0, undefined, 1.6); };
  }
  const banner = (big, small2, ms = 2200) => new Promise(res => { const b = $("#s-banner"); b.innerHTML = `<span class="s-sign">${esc(big)}${small2 ? `<small>${esc(small2)}</small>` : ""}</span>`; b.classList.add("on"); setTimeout(() => { b.classList.remove("on"); setTimeout(res, 300); }, reduce ? 1000 : ms); });

  // ---------- Bauen ----------
  const growing = [];
  function grow(i, delay, fx = true) {
    const m = meta[i], walls = Bag(), other = Bag(), gb = Bag(); house(i, walls, other, shownTier[i] ?? 1, [-m.x, -m.lo, -m.z], gb);
    const g = new THREE.Group(); g.add(meshOf(walls, (shownTier[i] ?? 1) >= 2 ? wallMatF : wallMat), meshOf(gb, groundMat), meshOf(other, flatMat)); g.position.set(m.x, m.lo, m.z); g.scale.y = .001; g.visible = false; scene.add(g);
    growing.push({ i, g, t: -delay, fx });
  }
  function stepGrow(dt) {
    let done = false;
    for (let k = growing.length - 1; k >= 0; k--) {
      const gr = growing[k], before = gr.t; gr.t += dt; if (gr.t < 0) continue;
      const m = meta[gr.i];
      if (before < 0) { gr.g.visible = true; if (gr.fx) burst(m.x, m.g + 1, m.z, 40, "dust"); }
      const p = Math.min(1, gr.t / .9); gr.g.scale.y = Math.max(.001, backOut(p));
      if (p >= 1) { scene.remove(gr.g); gr.g.traverse(o => o.geometry && o.geometry.dispose()); growing.splice(k, 1); done = true; if (gr.fx) burst(m.x, m.top + 3, m.z, 60, "conf"); }
    }
    if (done) rebuild();
  }
  const builtIds = () => { const out = []; for (let k = 0; k < built; k++) out.push(W.built[k].b); return out; };
  function overviewTarget() { const ids = builtIds(); if (!ids.length) return { x: home.x, z: home.z + 30 }; let x = 0, z = 0; ids.forEach(i => { x += meta[i].x; z += meta[i].z; }); return { x: lerp(x / ids.length, home.x, .4), z: lerp(z / ids.length, home.z, .4) + 30 }; }
  function overviewDist() { const c = overviewTarget(); let r = 0; builtIds().forEach(i => r = Math.max(r, Math.hypot(meta[i].x - c.x, meta[i].z - c.z))); return clamp(r * 2 + 220, 300, 1100); }
  async function revealMark(o) {
    const mk = o.userData.mk;
    if (!skip) await flyTo(mk.x, hAt(mk.x, mk.z) + 15, mk.z, (VIEWD[mk.type] || 90) + 20, .95, undefined, 1.6);
    if (!W.mk.includes(mk.name)) W.mk.push(mk.name); o.userData.grow = 0; hud();
    burst(mk.x, hAt(mk.x, mk.z) + 10, mk.z, 160, "conf"); api.sound?.("up"); api.confetti?.();
    if (!skip) await banner(`★ ${mk.name}`, "Neues Wahrzeichen!", 2400);
  }
  const unitName = d => { const k2 = W.dist[d - 1] || ""; if (k2.startsWith("voll:")) return null; const u = units.find(u => u.key === k2); return u ? u.name : null; };
  let tour = false, skip = false;
  async function intro() {
    cam.tx = home.x; cam.tz = home.z; cam.dist = 1400; cam.pol = .35; placeCam();
    const ov = overviewTarget();
    const anyNews = fresh || newDist.length || ups.length || marks.some(o => markOn(o.userData.mk) && !W.mk.includes(o.userData.mk.name));
    if (!anyNews) { await flyTo(ov.x, 15, ov.z, overviewDist(), .95, .45, 2.6); finishIntro(); return; }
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
    for (const o of marks) if (markOn(o.userData.mk) && !W.mk.includes(o.userData.mk.name)) await revealMark(o);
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
    const def = city.raeume[kind], sc = new THREE.Scene(), objs = [], anim = {};
    const add = (geo, mat, x, y, z, w, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; sc.add(m); if (w != null) { m.userData.w = w; objs.push(m); } return m; };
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
    if (kind === "cafe") { pet.position.set(-2.6, .2, .8); pet.rotation.y = .4; } else { pet.position.set(3.75, 1.17, -.5); pet.rotation.y = Math.PI / 2 + .3; }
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
    who.position.set(-.6, 0, -1.6); sc.add(who); anim.who = who; anim.arm = arm;
    if (kind === "cafe") {
      add(new THREE.BoxGeometry(4.6, 1.1, .8), dark, .3, .55, -1.9, W_("theke")); add(new THREE.BoxGeometry(4.7, .06, .9), L("#C9B79C"), .3, 1.13, -1.9, W_("theke"));
      add(new THREE.BoxGeometry(3.2, 1.3, .05), L("#BFD4DC"), .3, 2.2, -3.17, W_("spiegel")); add(new THREE.BoxGeometry(3.4, 1.5, .03), L("#C9A227"), .3, 2.2, -3.18);
      add(new THREE.BoxGeometry(.6, .5, .45), L("#B8BCC4"), 1.9, 1.4, -1.95, W_("maschine"));
      for (const [x, z] of [[-1.8, .4], [1.2, .9]]) { add(new THREE.CylinderGeometry(.5, .5, .05, 20), L("#EDEAE3"), x, .76, z, W_("tisch")); add(new THREE.CylinderGeometry(.04, .04, .74, 6), L("#222"), x, .37, z, W_("tisch"));
        for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.42, .05, .42), L("#8A5A34"), x + s * .8, .46, z, W_("stuhl")); add(new THREE.BoxGeometry(.42, .5, .05), L("#8A5A34"), x + s * .8, .72, z - .2 * s * -1, W_("stuhl")); for (const lx of [-.18, .18]) add(new THREE.CylinderGeometry(.02, .02, .46, 4), L("#222"), x + s * .8 + lx, .23, z, W_("stuhl")); }
        add(new THREE.CylinderGeometry(.06, .045, .09, 12), L("#FFFFFF"), x + .1, .83, z, W_("tasse")); add(new THREE.CylinderGeometry(.1, .1, .01, 12), L("#FFFFFF"), x + .1, .785, z, W_("tasse")); }
      add(new THREE.TorusGeometry(.12, .06, 6, 10, Math.PI * 1.3).rotateX(-Math.PI / 2), gold, -1.6, .84, .55, W_("gebaeck"));
      add(new THREE.BoxGeometry(.4, .02, .3), L("#EEE8D8"), 1.0, .79, 1.05, W_("zeitung"));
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
    return { sc, objs: objs.filter(o => o.userData.w != null), lbls, def, anim, found: new Set(W.raum?.[kind] || []) };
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
  async function enterRoom(kind) {
    hideSheet(); $("#s-fade").classList.add("on"); await new Promise(r => setTimeout(r, 380));
    if (!rooms[kind]) { rooms[kind] = buildRoom(kind); rooms[kind].kind = kind; }
    room = rooms[kind]; inRoom = true; rYaw = 0; rPitch = -.08;
    Object.values(rooms).forEach(r => r.lbls.forEach(d => d.hidden = r !== room));
    room.lbls.forEach((d, i) => { if (room.found.has(i)) { d.classList.add("found"); d.querySelector("small").hidden = false; } });
    $("#s-room").hidden = false; $("#s-labels").style.visibility = "hidden"; el.querySelector(".s-top").style.visibility = "hidden"; $("#s-bottom").style.visibility = "hidden";
    $("#s-rtitle").textContent = room.def.titel; $("#s-rcount").textContent = `${room.found.size} von ${room.def.woerter.length} Wörtern entdeckt · Tipp die Schilder an`;
    room.anim.wave = 2; $("#s-fade").classList.remove("on");
  }
  $("#s-out").onclick = async () => { $("#s-fade").classList.add("on"); await new Promise(r => setTimeout(r, 380)); inRoom = false; $("#s-room").hidden = true; $("#s-labels").style.visibility = ""; el.querySelector(".s-top").style.visibility = ""; $("#s-bottom").style.visibility = ""; $("#s-fade").classList.remove("on"); };

  // ---------- Schleife ----------
  const clock = new THREE.Clock(); let raf = 0, alive = true, T = 0;
  function resize() { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = rCam.aspect = w / h; rCam.fov = w < h ? 78 : 60; camera.updateProjectionMatrix(); rCam.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();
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
      room.def.woerter.forEach((wd, i) => { const d = room.lbls[i], o = room.objs.find(o => o.userData.w === i); if (!o) { d.style.display = "none"; return; }
        o.getWorldPosition(_v); _v.y += .35; _v.project(rCam); const x = (_v.x * .5 + .5) * w, y = (-_v.y * .5 + .5) * h, vis = _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05;
        d.style.display = vis ? "" : "none"; if (vis) d.style.transform = `translate(${clamp(x, 8 + d.offsetWidth / 2, w - 8 - d.offsetWidth / 2)}px,${clamp(y, 70, h - 10)}px) translate(-50%,-100%)`; });
      return;
    }
    if (fly) { fly.k = Math.min(1, fly.k + dt / fly.dur); const e = ease(fly.k); for (const k of ["tx", "ty", "tz", "pol", "az"]) cam[k] = lerp(fly.f[k], fly.t[k], e); cam.dist = lerp(fly.f.dist, fly.t.dist, e) + Math.sin(Math.PI * fly.k) * fly.hop; if (fly.k >= 1) { const r = fly.res; fly = null; r(); } }
    else if (!tour && !ptrs.size && !reduce) cam.az += dt * .01;
    const tl = Math.hypot(cam.tx, cam.tz), RR = data.radius + 80; if (tl > RR) { cam.tx *= RR / tl; cam.tz *= RR / tl; }
    placeCam();
    stepGrow(dt);
    // Wahrzeichen wachsen aus dem Boden und bewegen sich
    // Detailstufen: 0 immer (Umriss), 1 bis mittlere Entfernung, 2 nur nah; Grenzen wachsen mit der Größe des Bauwerks
    marks.forEach(o => { if (!o.visible) return; const d = camera.position.distanceTo(o.position), t = o.userData.top || 20, n1 = Math.max(110, t * 1.6) * (small ? .75 : 1), n2 = Math.max(380, t * 5) * (small ? .75 : 1), L2 = d < n1 ? 2 : d < n2 ? 1 : 0;
      if (o.userData.lvNow !== L2) { o.userData.lvNow = L2; o.children.forEach(c => { if (c.userData.lv) c.visible = c.userData.lv <= L2; }); } });
    marks.forEach(o => { const u = o.userData; if (!o.visible) return; if (u.grow < 1) u.grow = Math.min(1, u.grow + dt / 1.4); o.scale.y = Math.max(.001, backOut(u.grow));
      if (u.spin) u.spin.rotation[u.horses ? "y" : "z"] += dt * u.speed; if (u.horses) u.horses.forEach((hh, k) => hh.position.y = 2 + Math.sin(T * 3 + k) * .5);
      if (u.cabins) { const ph = clamp((Math.sin(T * .18) * 1.25 + 1) / 2, 0, 1); u.cabins.forEach((c, k) => { const path = u.paths[k], d = path.len * (6 + (path.len - 12) * ease(k ? ph : 1 - ph)) / path.len, p = at(path, d);
        c.position.set(p.x - u.base[0], hAt(p.x, p.z) + u.bed + .3 - u.base[1], p.z - u.base[2]); c.rotation.y = p.a; }); } });
    // Menschen
    people.forEach(p => {
      if (p.stand) { placePerson(p, p.x, p.z, Math.sin(T * .3 + p.k) * .5, 0, 0); return; }
      p.d += p.sp * dt * p.dir; if (p.d > p.r.len || p.d < 0) { if (Math.random() < .5) { p.dir *= -1; p.d = clamp(p.d, 0, p.r.len); } else { p.r = pickWay(); p.d = Math.random() * p.r.len; } }
      const q = at(p.r, p.d), yaw = q.a + (p.dir > 0 ? 0 : Math.PI), ph = T * p.sp * 5 / p.s + p.ph;
      placePerson(p, q.x + Math.cos(q.a) * p.side, q.z - Math.sin(q.a) * p.side, yaw, Math.sin(ph) * .55, Math.abs(Math.cos(ph)) * .05);
    });
    for (const k in ppl) ppl[k].instanceMatrix.needsUpdate = true;
    // Verkehr
    cars.forEach(c => stepCar(c, dt)); for (const k in car) car[k].instanceMatrix.needsUpdate = true; headGlow.geometry.attributes.position.needsUpdate = true;
    buses.forEach(b => { b.d += 6 * dt * b.dir; if (b.d > busPath.len) { b.d = busPath.len; b.dir = -1; } if (b.d < 0) { b.d = 0; b.dir = 1; } const p = at(busPath, b.d), yaw = p.a + (b.dir > 0 ? 0 : Math.PI), lane = 4;
      b.g.position.set(p.x - Math.cos(yaw) * lane, hAt(p.x, p.z), p.z + Math.sin(yaw) * lane); b.g.rotation.y = yaw; });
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
    skyC.forEach((s, k) => { s.position.x += dt * (4 + k % 3); if (s.position.x > 1300) s.position.x = -1300; });
    clouds.forEach((g, d) => { if (!g) return; const u = g.userData; g.position.x = Math.sin(T * .08 + d) * 6; if (!u.lift) return; u.lift += dt / 2.6; const e = ease(Math.min(1, u.lift)); g.position.y = e * 140; g.children.forEach(s => s.material.opacity = .95 * (1 - e)); if (u.lift >= 1) { scene.remove(g); g.children.forEach(s => s.material.dispose()); clouds[d] = null; } });
    if (eiffel) eiffel.spark.material.opacity = NIGHT > .5 && (T % 20) < 6 ? (Math.random() > .5 ? 1 : .2) : 0;
    if (treasure) { const b = treasure.box; if (!treasure.found) { b.rotation.y += dt * 1.6; b.position.y = treasure.y + Math.sin(T * 2.4) * 1.2; treasure.beam.material.opacity = .28 + .1 * Math.sin(T * 3); }
      else if (treasure.t < 1) { treasure.t += dt / .9; b.scale.setScalar(1.6 + treasure.t * 2.5); b.position.y += dt * 18; b.rotation.y += dt * 9; treasure.beam.material.opacity = .35 * (1 - treasure.t); if (treasure.t >= 1) { b.visible = treasure.beam.visible = false; } } }
    for (let i = 0; i < PN; i++) if (pLife[i] > 0) { pLife[i] -= dt; const j = i * 3; pVel[j + 1] -= 16 * dt; pVel[j] *= .985; pVel[j + 2] *= .985; pPos[j] += pVel[j] * dt; pPos[j + 1] += pVel[j + 1] * dt; pPos[j + 2] += pVel[j + 2] * dt; if (pLife[i] <= 0) pPos[j + 1] = -999; }
    ptG.attributes.position.needsUpdate = true; ptG.attributes.color.needsUpdate = true;
    // Schatten folgen dem Blick
    const sz = clamp(cam.dist * .9, 120, 700), shc = sun.shadow.camera; if (shc.right !== sz) { shc.left = shc.bottom = -sz; shc.right = shc.top = sz; shc.near = 1; shc.far = 3000; shc.updateProjectionMatrix(); }
    sun.target.position.set(cam.tx, 0, cam.tz); sun.position.copy(sun.target.position).addScaledVector(sun.userData.dir, 1200);
    renderer.render(scene, camera);
    // Schilder; überdecken sich zwei, bleibt das ältere stehen
    const taken = [];
    for (let i = labels.length - 1; i >= 0; i--) { const Lb = labels[i];
      if (Lb.life) { Lb.t += dt; Lb.y += dt * 3; if (Lb.t > Lb.life) { Lb.d.remove(); labels.splice(i, 1); continue; } Lb.d.style.opacity = Lb.t > Lb.life - .6 ? (Lb.life - Lb.t) / .6 : 1; }
      let y = Lb.y;
      if (Lb.mark) { const m = Lb.mark, on = markOn(m) && W.mk.includes(m.name); if (m.d > shownD) { Lb.d.style.display = "none"; continue; } const txt = (on ? "★ " : "🔒 ") + m.name; if (Lb.d.textContent !== txt) { Lb.d.textContent = txt; Lb.d.classList.toggle("lock", !on); } y = hAt(m.x, m.z) + Lb.top + 4; }
      _v.set(Lb.x, y, Lb.z).project(camera); const x = (_v.x * .5 + .5) * w, yy = (-_v.y * .5 + .5) * h;
      let vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1; const bx = [x - 70, yy - 28, x + 70, yy];
      if (vis && Lb.mark && taken.some(b => bx[0] < b[2] && bx[2] > b[0] && bx[1] < b[3] && bx[3] > b[1])) vis = false; if (vis) taken.push(bx);
      Lb.d.style.display = vis ? "" : "none"; if (vis) Lb.d.style.transform = `translate(${clamp(x, 8 + Lb.d.offsetWidth / 2, w - 8 - Lb.d.offsetWidth / 2)}px,${yy}px) translate(-50%,-100%)`; }
  }
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf && alive) { clock.getDelta(); frame(); } };
  document.addEventListener("visibilitychange", onVis);

  rebuild(); hud(); applyTime(); placeCam(); frame(); intro();

  function close() {
    alive = false; cancelAnimationFrame(raf); clearInterval(timeTimer);
    removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis);
    if (tour) { W.seen = W.built.length; W.dSeen = openD(); W.built.forEach(w => W.tier[w.id] = tierNow(w)); marks.forEach(o => { if (markOn(o.userData.mk) && !W.mk.includes(o.userData.mk.name)) W.mk.push(o.userData.mk.name); }); api.save(); }
    const free = s => s.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose?.(); m.dispose(); }); });
    free(scene); Object.values(rooms).forEach(r => { free(r.sc); r.anim.tex.forEach(t => t.dispose()); });
    dispose.forEach(t => t.dispose()); renderer.dispose(); renderer.forceContextLoss?.();
    el.remove(); api.onClose();
  }
  $("#s-close").onclick = close;
  // nur für Tests und den Entwurf: Lernen nachspielen, ohne Daten anzufassen
  return { close, _probe: { hAt, flyTo, enterRoom, select, meta, W, scene, setT: v => { T = v; } } };
}
