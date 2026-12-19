// Eselsbrücken-Film als live gerechnete three.js-Szene (Vorlage).
// Grundidee (Davids Regeln): Das Ersatzwort verwandelt sich in die Bedeutung, das ist der ganze Film.
// Zwei Sätze, ein Kernbild, ein Gefühl im Moment der Verwandlung, Schluss am Höhepunkt.
// Das geschriebene Ersatzwort steht neben dem Objekt und verwandelt sich Buchstabe für Buchstabe gleichzeitig mit dem Bild.
// Merksatz zweimal, beim zweiten Mal „Sprich mit“. Stimme Mann/Frau wählbar, Zeitleiste zum Spulen.
//
// Technik-Regel: Alles, was man sieht, ist eine reine Funktion der Filmzeit t (zeichne(t)). Nur so gehen Spulen,
// Stimme wechseln und bildgenaue MP4-Aufnahme (aufnahme/mp4_aufnehmen.js ruft window.FILM.zeichne(t) Bild für Bild).
import * as THREE from '../../vendor/three.module.min.js';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';

import { ladeFilm, starteSpieler, ausrichten, klemme, weich, mix } from './spieler.js';

const $ = (s) => document.querySelector(s);
const weich2 = (x) => { x = klemme(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const S = await ladeFilm('leder-leiter.film.json');
const film = S.film;

// ---------------------------------------------------------------- three.js-Bühne
const leinwand = $('#szene');
const renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));                           // Handy: nie mehr als 1,5
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const szene = new THREE.Scene();
const kamera = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 50);

// Licht: warmes Hauptlicht mit weichem Schatten, kühles Gegenlicht für die Kante, Himmel/Boden-Fülllicht.
szene.add(new THREE.HemisphereLight(0xffe2c0, 0x30241c, 0.9));
const haupt = new THREE.DirectionalLight(0xffd29a, 2.6); haupt.position.set(-1.8, 3.2, 2.4); haupt.castShadow = true;
haupt.shadow.mapSize.set(1024, 1024); haupt.shadow.radius = 6; Object.assign(haupt.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5, near: .5, far: 8 });
szene.add(haupt);
const kante = new THREE.DirectionalLight(0x9fc4ff, 1.6); kante.position.set(2, 2, -2.5); szene.add(kante);
const funkelLicht = new THREE.PointLight(0xffc870, 0, 3, 1.5); funkelLicht.position.set(0, 1, .6); szene.add(funkelLicht);
// Schattenfänger: unsichtbarer Boden, nur der Schatten fällt auf die Werkbank der Kulisse
const boden = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: .45 }));
boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; szene.add(boden);

// Modelle (aus blender/leder_leiter_glb.py), unten Mitte auf y = 0 gestellt
const gltf = await new GLTFLoader().loadAsync(film.modell);
function holen(name) {
  const o = gltf.scene.getObjectByName(name); o.removeFromParent(); szene.add(o);
  const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3());
  o.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.material.transparent = true; } });
  o.userData.hoehe = b.max.y - b.min.y; return o;
}
const A = holen(film.von), B = holen(film.zu);

// ---------------------------------------------------------------- Verwandlung als Teilchen
// Punkte auf beiden Oberflächen ziehen (flächengewichtet), Farbe aus der Textur, Paare nach Höhe sortiert:
// unten bleibt unten → das Leder „wächst Sprosse für Sprosse“ nach oben zur Leiter.
const N = 7000;
function punkte(obj, n) {
  const tris = [];
  obj.updateMatrixWorld(true);
  obj.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry, pos = g.attributes.position, uv = g.attributes.uv, idx = g.index;
    const bild = m.material.map?.image; let px = null, bw = 0, bh = 0;
    if (bild) { const c = document.createElement('canvas'); bw = c.width = bild.width; bh = c.height = bild.height; const k = c.getContext('2d'); k.drawImage(bild, 0, 0); px = k.getImageData(0, 0, bw, bh).data; }
    const farbe = m.material.color.clone();
    const v = (i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
    for (let f = 0; f < (idx ? idx.count : pos.count) / 3; f++) {
      const i = [0, 1, 2].map(k => idx ? idx.getX(3 * f + k) : 3 * f + k);
      const p = i.map(v); const fl = new THREE.Vector3().crossVectors(p[1].clone().sub(p[0]), p[2].clone().sub(p[0])).length() / 2;
      tris.push({ p, fl, uv: uv ? i.map(j => [uv.getX(j), uv.getY(j)]) : null, px, bw, bh, farbe });
    }
  });
  const summe = tris.reduce((s, t) => s + t.fl, 0); const out = [];
  let rnd = 1; const zufall = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);  // fester Startwert → jedes Mal gleich
  for (const t of tris) {
    let k = t.fl / summe * n; k = Math.floor(k) + (zufall() < k % 1 ? 1 : 0);
    for (let j = 0; j < k; j++) {
      let a = zufall(), b = zufall(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const p = t.p[0].clone().multiplyScalar(1 - a - b).add(t.p[1].clone().multiplyScalar(a)).add(t.p[2].clone().multiplyScalar(b));
      let c = t.farbe.clone();
      if (t.px && t.uv) {
        const u = t.uv[0][0] * (1 - a - b) + t.uv[1][0] * a + t.uv[2][0] * b, w = t.uv[0][1] * (1 - a - b) + t.uv[1][1] * a + t.uv[2][1] * b;
        const x = ((Math.floor(u * t.bw) % t.bw) + t.bw) % t.bw, y = ((Math.floor(w * t.bh) % t.bh) + t.bh) % t.bh, o = 4 * (y * t.bw + x);
        c = new THREE.Color().setRGB(t.px[o] / 255, t.px[o + 1] / 255, t.px[o + 2] / 255, THREE.SRGBColorSpace);
      }
      out.push({ p, c });
    }
  }
  while (out.length < n) out.push(out[out.length % Math.max(1, out.length)]);
  return out.slice(0, n).sort((x, y) => x.p.y - y.p.y);
}
const QA = punkte(A, N), QB = punkte(B, N);
const hB = B.userData.hoehe;
const geo = new THREE.BufferGeometry();
const lage = new Float32Array(N * 3), farben = new Float32Array(N * 3);
geo.setAttribute('position', new THREE.BufferAttribute(lage, 3)); geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
const verzug = new Float32Array(N), schwung = [];
for (let i = 0; i < N; i++) { verzug[i] = 0.5 * QB[i].p.y / hB; const w = i * 2.399963; schwung.push(new THREE.Vector3(Math.cos(w) * .35, .25 + (i % 7) * .03, Math.sin(w) * .35)); }
const tMat = new THREE.ShaderMaterial({
  uniforms: { groesse: { value: 15 }, deck: { value: 1 } }, transparent: true, depthWrite: false, vertexColors: true,
  vertexShader: 'uniform float groesse; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = groesse / -mv.z; gl_Position = projectionMatrix*mv; }',
  fragmentShader: 'uniform float deck; varying vec3 vC; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor = vec4(vC*(1.15-.6*d), deck*smoothstep(.5,.2,d)); }'
});
const wolke = new THREE.Points(geo, tMat); wolke.frustumCulled = false; szene.add(wolke);

// Funken am Höhepunkt
const FN = 160, fGeo = new THREE.BufferGeometry(), fLage = new Float32Array(FN * 3), fRicht = [];
for (let i = 0; i < FN; i++) { const a = i * 2.399963, z = (i / FN) * 2 - 1, r = Math.sqrt(1 - z * z); fRicht.push(new THREE.Vector3(r * Math.cos(a), Math.abs(z) * .8 + .2, r * Math.sin(a))); }
fGeo.setAttribute('position', new THREE.BufferAttribute(fLage, 3));
const fMat = new THREE.PointsMaterial({ color: 0xffd27a, size: .035, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const funken = new THREE.Points(fGeo, fMat); funken.frustumCulled = false; szene.add(funken);

function verwandlung(p) {                                // p 0…1: 0 = Leder ganz, 1 = Leiter ganz
  const teil = klemme(p / 0.12), fertig = klemme((p - 0.86) / 0.14);
  setzeDeck(A, 1 - teil); setzeDeck(B, fertig);
  tMat.uniforms.deck.value = (p <= 0 || p >= 1) ? 0 : Math.min(teil, 1 - fertig) ;
  wolke.visible = tMat.uniforms.deck.value > 0.001;
  if (!wolke.visible) return;
  const q = klemme((p - 0.08) / 0.8);
  for (let i = 0; i < N; i++) {
    const s = weich2(klemme((q - verzug[i]) / 0.5));
    const a = QA[i].p, b = QB[i].p, w = schwung[i], bog = Math.sin(Math.PI * s);
    lage[3 * i] = mix(a.x, b.x, s) + w.x * bog; lage[3 * i + 1] = mix(a.y, b.y, s) + w.y * bog; lage[3 * i + 2] = mix(a.z, b.z, s) + w.z * bog;
    farben[3 * i] = mix(QA[i].c.r, QB[i].c.r, s) + .5 * bog; farben[3 * i + 1] = mix(QA[i].c.g, QB[i].c.g, s) + .35 * bog; farben[3 * i + 2] = mix(QA[i].c.b, QB[i].c.b, s) + .1 * bog;
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
}
function setzeDeck(o, d) { o.visible = d > 0.001; o.traverse(m => { if (m.isMesh) { m.material.opacity = d; m.material.depthWrite = d > .99; } }); }

// ---------------------------------------------------------------- Wort-Verwandlung Buchstabe für Buchstabe
// Ausrichtung per Editierabstand (ausrichten in spieler.js): Leder → Leiter = L e [d→i] [+t] e r.
const OPS = ausrichten(film.ersatzwort, film.bedeutung);
const wortEl = $('#wort');
wortEl.innerHTML = OPS.map(() => '<span class="bs"><i></i></span>').join('');
const BS = [...wortEl.children];
const wechsel = OPS.map((o, k) => o[0] !== o[1]);
function wort(p) {                                       // gleiche Zeit wie das Bild: p der Verwandlung
  let n = 0;
  OPS.forEach(([von, zu], k) => {
    const el = BS[k], i = el.firstChild;
    const q = wechsel[k] ? weich(klemme((p - 0.15 - 0.55 * (n++ / Math.max(1, wechsel.filter(Boolean).length))) / 0.25)) : 0;
    if (von === zu) { i.textContent = zu; el.style.maxWidth = '1em'; i.style.transform = ''; el.className = 'bs'; return; }
    const zeichen = q < .5 ? von : zu;
    i.textContent = zeichen || '';
    i.style.transform = `scaleY(${Math.abs(1 - 2 * q).toFixed(3)})`;                 // Buchstabe klappt um
    el.style.maxWidth = (von === null ? q : zu === null ? 1 - q : 1).toFixed(3) + 'em'; // neuer Buchstabe schiebt Platz frei
    el.className = 'bs ' + (q > 0 && q < 1 ? 'aktiv' : q >= 1 ? 'neu' : 'alt');
  });
  wortEl.classList.toggle('fertig', p >= 1);
}

// ---------------------------------------------------------------- Zeichnen zur Zeit t (reine Funktion von t)
const untertitel = $('#untertitel'), sprichMit = $('#sprichmit'), oben = $('#fremdwort');
oben.textContent = film.fremdwort;
function zeichne(t) {
  const P = S.ZP.P, s = S.aktuell(t);
  // Verwandlungs-Fortschritt p: im Satz „verwandeln“ über die ganze Ansage, in den Merksätzen kurz ab dem genannten Stück
  let p = 0; const iV = P.findIndex(x => x.bild === 'verwandeln');
  const v = P[iV];
  if (t >= v.ab) p = weich(klemme((t - v.ab - 0.4) / (v.dauer - 0.4)));
  // Merksatz: Leiter blendet ruhig zurück zum Leder (keine Rückwärts-Bewegung der Teilchen), dann neue kurze Verwandlung
  let rueck = -1;
  for (const x of P) if (x.bild === 'verwandeln_kurz' && t >= x.ab) {
    if (t < x.ab + x.stueckAb - 0.15) { p = 0; rueck = weich((t - x.ab) / 0.35); }
    else { p = weich(klemme((t - x.ab - x.stueckAb + 0.15) / 1.6)); rueck = -1; }
  }
  verwandlung(p);
  if (rueck >= 0 && rueck < 1) { setzeDeck(A, rueck); setzeDeck(B, 1 - rueck); }
  const pk = rueck >= 0 ? 1 - rueck : p;                // Wort und Kamera folgen der Überblendung, nicht springen
  wort(rueck >= 0 ? (rueck < 0.5 ? 1 : 0) : p);
  // Kamera: nah am Leder, beim Wachsen zurück und hoch, am Höhepunkt ein kleiner „Atemzug“ nach vorn
  const h = mix(A.userData.hoehe, hB, weich(pk));
  const ende = S.ZP.dauer, hp = klemme((t - (ende - 1.6)) / 1.6);
  const ziel = new THREE.Vector3(0, h * .62, 0), abst = mix(1.0, 0.94, weich(hp)) * (h * 2.7 + 1.0);   // Objekt sitzt unten, oben bleibt Platz fürs Fremdwort
  const dreh = -0.32 + 0.12 * Math.sin(t * 0.25);
  kamera.position.set(Math.sin(dreh) * abst + 0.25 * h, h * .62 + .15, Math.cos(dreh) * abst); kamera.lookAt(ziel.x + .18 * h, ziel.y, ziel.z);
  // Gefühl im Moment der Verwandlung: warmes Aufleuchten + Funken genau, wenn die Leiter fertig ist
  const blitz = Math.max(0, 1 - Math.abs(p - 0.93) / 0.1) * (p > 0 && p < 1.01 ? 1 : 0);
  funkelLicht.intensity = 6 * blitz; funkelLicht.position.y = h * .7;
  const fz = klemme((p - 0.86) / 0.5) * (p >= 0.86 ? 1 : 0);
  funken.visible = fz > 0 && fz < 1; fMat.opacity = 1 - fz;
  for (let i = 0; i < FN; i++) { const d = fRicht[i], r = 0.15 + 1.1 * Math.sqrt(fz); fLage[3 * i] = d.x * r; fLage[3 * i + 1] = h * .55 + d.y * r - .6 * fz * fz; fLage[3 * i + 2] = d.z * r; }
  fGeo.attributes.position.needsUpdate = true;
  renderer.render(szene, kamera);
  // Wort neben dem Objekt: 3D-Punkt rechts neben dem Objekt auf den Bildschirm projizieren
  const anker = new THREE.Vector3(0.42 + 0.05 * h, h * 0.55, 0).project(kamera);
  const r = leinwand.getBoundingClientRect();
  wortEl.style.left = ((anker.x + 1) / 2 * r.width) + 'px'; wortEl.style.top = ((1 - anker.y) / 2 * r.height) + 'px';
  // Untertitel und „Sprich mit“
  untertitel.textContent = s.text || (P.find(x => x.ab > t && x.text)?.ab - t < 0.25 ? P.find(x => x.ab > t && x.text).text : '');
  sprichMit.classList.toggle('an', !!s.sprichMit);
  oben.classList.toggle('gross', t < (P.find(x => x.bild === 'verwandeln')?.ab ?? 0));
}

// ---------------------------------------------------------------- Abspieler (Ton, Zeitleiste, Stimme, window.FILM)
function groesse() {
  const r = leinwand.parentElement.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false); kamera.aspect = r.width / r.height; kamera.updateProjectionMatrix();
}
document.body.style.setProperty('--kulisse', `url("${film.kulisse}")`);
$('#quelle').textContent = 'Kulisse: ' + film.kulisse_quelle;
await starteSpieler(S, { zeichne, groesse });
