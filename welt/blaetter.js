// Blätterbüschel-Texturen je Baumart, im Browser gemalt (keine Bilddatei). Weiß-grünlich, die Farbe kommt je Baum aus der Jahreszeit.
const FORM = {
  platane: (g, s) => lappen(g, s, 5, .55, .9),
  ahorn: (g, s) => lappen(g, s, 5, .42, .75),
  linde: (g, s) => { g.beginPath(); g.moveTo(0, s * .5); g.bezierCurveTo(-s * .9, -s * .1, -s * .45, -s * .85, 0, -s * .45); g.bezierCurveTo(s * .45, -s * .85, s * .9, -s * .1, 0, s * .5); g.fill(); },
  kirsche: (g, s) => { g.beginPath(); g.ellipse(0, 0, s * .28, s * .55, 0, 0, 7); g.fill(); },
  kastanie: (g, s) => { for (let k = -3; k <= 3; k++) { g.save(); g.rotate(k * .42); g.beginPath(); g.ellipse(0, -s * .45 * (1 - Math.abs(k) * .12), s * .14, s * .42 * (1 - Math.abs(k) * .12), 0, 0, 7); g.fill(); g.restore(); } },
  schnurbaum: (g, s) => { g.fillRect(-s * .02, -s * .6, s * .04, s * 1.1); for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * s * .16, -s * .5 + k * s * .18, s * .13, s * .07, sd * .4, 0, 7); g.fill(); } },
};
function lappen(g, s, n, tief, spitz) { g.beginPath(); for (let k = 0; k <= n * 2; k++) { const a = -Math.PI / 2 + (k / (n * 2)) * Math.PI * 2 * .8 - Math.PI * .8 + Math.PI / 2, r = k % 2 ? s * tief * .6 : s * spitz * .6; const x = Math.cos(a - Math.PI / 2) * r, y = Math.sin(a - Math.PI / 2) * r; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineTo(0, s * .35); g.closePath(); g.fill(); }
export function blattTextur(THREE, art, seed = 1) {
  const N = 256, cv = document.createElement("canvas"); cv.width = cv.height = N; const g = cv.getContext("2d"); let z = seed * 9301 + 49297; const r = () => (z = (z * 9301 + 49297) % 233280) / 233280;
  const form = FORM[art] || FORM.ahorn, gr = art === "schnurbaum" ? 34 : art === "kastanie" ? 28 : 26, n = art === "schnurbaum" ? 34 : art === "kirsche" ? 46 : 30;
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * N * .36, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d * .92;
    const l = 190 + r() * 65 - (d / N) * 30; g.fillStyle = `rgb(${l * .86 | 0},${l | 0},${l * .78 | 0})`; g.save(); g.translate(x, y); g.rotate(r() * 6.283); form(g, gr * (.75 + r() * .5)); g.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t; }
