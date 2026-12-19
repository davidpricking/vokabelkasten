// Gemeinsamer Abspieler für Eselsbrücken- und Grammatikfilme: Drehbuch laden, Zeitplan je Stimme, Ton über Web Audio,
// Zeitleiste zum Spulen, Stimme Mann/Frau umschalten (springt an dieselbe Stelle im Film), Schnittstelle window.FILM
// für die MP4-Aufnahme. Die Szene selbst liefert nur zeichne(t) – alles Sichtbare ist eine reine Funktion der Zeit.
//
// Erwartete Elemente im HTML: #play, #leiste (range 0…1000), #zeit, #stimme.
// Ton: <film.ton>/manifest.json aus stimme/tts.py. Fehlt er, läuft der Film stumm mit geschätzten Dauern.
// Warum Web Audio statt <audio>: bildgenaues Starten an jeder Stelle, mehrere Ansagen geplant, und in der Claude-App-
// Vorschau ist ein <audio> mit geänderter Geschwindigkeit stumm (Lehre aus diagnostic-questions).

export const klemme = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const weich = (x) => { x = klemme(x); return x * x * (3 - 2 * x); };
export const mix = (a, b, p) => a + (b - a) * p;
export const ohneMarken = (t) => t.replace(/\{\w\w:([^}]*)\}/g, '$1').replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
const $ = (s) => document.querySelector(s);

// Ausrichtung per Editierabstand: Leder → Leiter = L e [d→i] [+t] e r. Gleiche Buchstaben bleiben stehen.
export function ausrichten(a, b) {
  const D = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i + j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
  const ops = []; let i = a.length, j = b.length;
  while (i || j) {
    const gleich = i && j && a[i - 1].toLowerCase() === b[j - 1].toLowerCase();
    // Reihenfolge: gleiche Buchstaben bleiben stehen; sonst neue Buchstaben lieber hinten anfügen als vorn
    // (go → went = g→w, o→e, +n, +t; sonst entstünde zwischendurch „wgo“)
    if (gleich && D[i][j] === D[i - 1][j - 1]) { ops.unshift([a[i - 1], b[j - 1]]); i--; j--; }
    else if (j && D[i][j] === D[i][j - 1] + 1) { ops.unshift([null, b[j - 1]]); j--; }
    else if (i && j && D[i][j] === D[i - 1][j - 1] + 1) { ops.unshift([a[i - 1], b[j - 1]]); i--; j--; }
    else { ops.unshift([a[i - 1], null]); i--; }
  }
  return ops;
}

export async function ladeFilm(standard) {
  const q = new URLSearchParams(location.search);
  const film = await (await fetch(q.get('film') || standard)).json();
  const ansagen = await (await fetch(film.ansagen)).json();
  let manifest = null;
  try { manifest = await (await fetch(film.ton + 'manifest.json')).json(); } catch (e) { /* stumm */ }
  const S = { film, ansagen, manifest, stimmen: Object.keys(ansagen.stimmen) };
  S.stimme = q.get('stimme') || S.stimmen[0];
  // Zeitplan: jede Zeile des Ablaufs bekommt ab (Start) und dauer; Ansagen zusätzlich text, datei und stueckAb
  // (Startzeit eines Stücks der Ansage, z. B. wann „went“ gesagt wird → genau dann verwandelt sich das Wort).
  S.plan = (sid) => {
    let t = 0; const P = [];
    for (const s of film.ablauf) {
      if (s.pause) { P.push({ ...s, ab: t, dauer: s.pause }); t += s.pause; continue; }
      const m = manifest?.[sid]?.[s.ansage], text = ansagen.ansagen[s.ansage];
      const dauer = m ? m.dauer : ohneMarken(text).split(' ').length * 0.42 + 0.4;   // stumm: ~140 Wörter/min
      const stueckAb = m && s.ab_stueck != null ? m.stuecke[s.ab_stueck].ab : dauer * 0.35;
      P.push({ ...s, ab: t, dauer, text: ohneMarken(text), datei: m ? film.ton + m.datei : null, stueckAb });
      t += dauer;
    }
    return { P, dauer: t };
  };
  S.ZP = S.plan(S.stimme);
  S.aktuell = (t) => { let s = S.ZP.P[0]; for (const x of S.ZP.P) if (t >= x.ab) s = x; return s; };
  return S;
}

export async function starteSpieler(S, { zeichne, groesse }) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const puffer = {};
  async function laden(sid) {
    await Promise.all(S.plan(sid).P.filter(x => x.datei).map(async x => {
      if (x.datei in puffer) return;
      try { puffer[x.datei] = await ctx.decodeAudioData(await (await fetch(x.datei)).arrayBuffer()); } catch (e) { puffer[x.datei] = null; }
    }));
  }
  let laeuft = false, t0 = 0, start = 0, quellen = [];
  const tonStop = () => { quellen.forEach(q => { try { q.stop(); } catch (e) { } }); quellen = []; };
  function tonStart(t) {
    tonStop();
    for (const x of S.ZP.P) {
      const b = x.datei && puffer[x.datei]; if (!b || t >= x.ab + b.duration) continue;
      const q = ctx.createBufferSource(); q.buffer = b; q.connect(ctx.destination);
      q.start(ctx.currentTime + Math.max(0, x.ab - t), Math.max(0, t - x.ab)); quellen.push(q);
    }
  }
  const jetzt = () => laeuft ? Math.min(S.ZP.dauer, start + (ctx.currentTime - t0)) : start;
  function male(t) {
    zeichne(t);
    $('#zeit').textContent = `${t.toFixed(1).replace('.', ',')} / ${S.ZP.dauer.toFixed(1).replace('.', ',')} s`;
    $('#leiste').value = t / S.ZP.dauer * 1000;
  }
  function abspielen() { if (ctx.state === 'suspended') ctx.resume(); if (start >= S.ZP.dauer - 0.05) start = 0; t0 = ctx.currentTime; laeuft = true; tonStart(start); $('#play').textContent = '❚❚'; }
  function anhalten() { start = jetzt(); laeuft = false; tonStop(); $('#play').textContent = '▶'; }
  (function schleife() { if (laeuft) { const t = jetzt(); male(t); if (t >= S.ZP.dauer) anhalten(); } requestAnimationFrame(schleife); })();

  $('#play').onclick = () => laeuft ? anhalten() : abspielen();
  $('#leiste').oninput = (e) => { const war = laeuft; if (war) anhalten(); start = e.target.value / 1000 * S.ZP.dauer; male(start); if (war) abspielen(); };
  const knopf = $('#stimme'), name = (sid) => ({ w: 'Stimme: Frau', m: 'Stimme: Mann' }[sid] || 'Stimme: ' + sid);
  async function stimmeSetzen(sid) {
    const war = laeuft, anteil = jetzt() / S.ZP.dauer; if (war) anhalten();
    S.stimme = sid; knopf.textContent = name(sid); await laden(sid);
    S.ZP = S.plan(sid); start = anteil * S.ZP.dauer; male(start); if (war) abspielen();   // gleiche Stelle im Film
  }
  knopf.textContent = name(S.stimme);
  knopf.onclick = () => stimmeSetzen(S.stimmen[(S.stimmen.indexOf(S.stimme) + 1) % S.stimmen.length]);
  // Leertaste = Abspielen/Anhalten, Pfeile = 2 s spulen
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); laeuft ? anhalten() : abspielen(); }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { const war = laeuft; if (war) anhalten(); start = klemme(start + (e.code === 'ArrowRight' ? 2 : -2), 0, S.ZP.dauer); male(start); if (war) abspielen(); }
  });
  const film = document.querySelector('#film');
  new ResizeObserver(() => requestAnimationFrame(() => { groesse?.(); male(jetzt()); })).observe(film);   // nie im Observer selbst umbauen
  await laden(S.stimme); groesse?.(); male(0);
  window.FILM = {
    get dauer() { return S.ZP.dauer; }, zeichne: male, stimmen: S.stimmen,
    stimme: async (sid) => { await stimmeSetzen(sid); },
    plan: () => S.ZP.P.map(x => ({ ab: x.ab, dauer: x.dauer, datei: x.datei ? new URL(x.datei, location.href).href : null })),
    bereit: true
  };
}
