// Grammatik-Szene (2D, nur HTML/CSS, kein Canvas nötig): Wortkacheln, Signalwort leuchtet, Verb verwandelt sich
// Buchstabe für Buchstabe genau dann, wenn die Stimme das neue Wort sagt (Stückgrenze aus dem Ton-Manifest).
// Wie in eselsbruecke.js ist alles eine reine Funktion der Zeit t → Spulen, Stimmwechsel und MP4-Aufnahme gehen.
import { ladeFilm, starteSpieler, ausrichten, klemme, weich } from './spieler.js';
const $ = (s) => document.querySelector(s);
const S = await ladeFilm('simple-past.film.json');
const F = S.film;
document.body.style.setProperty('--kulisse', `url("${F.kulisse}")`);
$('#quelle').textContent = 'Kulisse: ' + F.kulisse_quelle;
$('#regel').textContent = F.regel;
const satz = $('#satz');
const OPS = ausrichten(F.satz[F.verb], F.verb_neu);
satz.innerHTML = F.satz.map((w, i) => i === F.verb ? `<span class="kachel">${OPS.map(() => '<span class="bs"><i></i></span>').join('')}</span>` : `<span class="kachel">${w}</span>`).join('');
const K = [...satz.children], BS = [...K[F.verb].children];
const zeile = (name) => S.ZP.P.find(x => x.bild === name);

function zeichne(t) {
  const s = S.aktuell(t), z1 = zeile('satz'), z2 = zeile('signal'), z3 = zeile('verwandeln'), z4 = zeile('richtig');
  // 1 Kacheln fliegen nacheinander herein (mit der Stimme), 2 falsches Verb wackelt bei der Frage
  K.forEach((k, i) => {
    const q = weich((t - z1.ab - i * 0.18) / 0.45);
    k.style.opacity = q; k.style.transform = `translateY(${(1 - q) * 2}em)`;
  });
  const wackel = klemme((t - (z1.ab + z1.dauer * 0.6)) / 0.8) * (t < z3.ab + z3.stueckAb ? 1 : 0);
  const kv = K[F.verb];
  kv.style.transform += wackel > 0 && wackel < 1 ? ` rotate(${Math.sin(wackel * 30) * 6 * (1 - wackel)}deg)` : '';
  // 3 Verwandlung go → went, Buchstabe für Buchstabe, beginnt mit dem gesprochenen „went“
  const p = weich(klemme((t - z3.ab - z3.stueckAb + 0.1) / 0.9));
  let n = 0; const nW = OPS.filter(o => o[0] !== o[1]).length;
  OPS.forEach(([von, zu], k) => {
    const el = BS[k], i = el.firstChild;
    const q = von === zu ? 0 : weich(klemme((p - 0.7 * (n++ / Math.max(1, nW))) / 0.3));
    i.textContent = (q < .5 ? von : zu) || '';
    i.style.transform = von === zu ? '' : `scaleY(${Math.abs(1 - 2 * q).toFixed(3)})`;
    el.style.maxWidth = (von === null ? q : zu === null ? 1 - q : 1).toFixed(3) + 'em';
  });
  const falsch = t >= z1.ab + z1.dauer * 0.6 && p < 1, gut = p >= 1;
  kv.style.background = gut ? '#19c37dcc' : falsch ? '#e5484d99' : '';
  kv.style.borderColor = gut ? '#7dffc0' : falsch ? '#ff9a9e' : '';
  // 2 Signalwort leuchtet weich (nie hartes Blinken), Chip „schon vorbei“ darunter
  const sig = K[F.signal], g = t >= z2.ab ? 0.55 + 0.45 * Math.cos((t - z2.ab) * 3.2) : 0;
  const an = t >= z2.ab;
  sig.style.background = an ? `rgba(255,207,107,${0.35 + 0.35 * g})` : ''; sig.style.borderColor = an ? '#ffcf6b' : '';
  sig.style.boxShadow = an ? `0 0 ${1 + g}em #ffcf6b88` : '';
  const chip = $('#chip'), rs = sig.getBoundingClientRect(), rf = $('#film').getBoundingClientRect();
  chip.style.opacity = weich((t - z2.ab - 1.0) / 0.4);
  chip.style.left = (rs.left - rf.left) + 'px'; chip.style.top = (rs.bottom - rf.top + rf.width * 0.012) + 'px';
  // 4 ganzer Satz richtig: alle Kacheln grün umrandet, Regel unten
  const r4 = weich((t - z4.ab) / 0.5);
  if (r4 > 0) K.forEach((k, i) => { if (i !== F.verb && i !== F.signal) k.style.borderColor = `rgba(125,255,192,${r4})`; });
  else K.forEach((k, i) => { if (i !== F.verb && i !== F.signal) k.style.borderColor = ''; });
  $('#regel').style.opacity = weich((t - z4.ab - 0.6) / 0.5);
  $('#regel').style.transform = `translateX(-50%) scale(${0.85 + 0.15 * weich((t - z4.ab - 0.6) / 0.5)})`;
  $('#untertitel').textContent = s.text || '';
}
await starteSpieler(S, { zeichne });
