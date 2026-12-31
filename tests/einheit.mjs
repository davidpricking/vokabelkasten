// Unit-Tests für die reine Lernlogik (lernlogik.js) und die Prüfung von Sicherungen (speicher.js).
// Ohne Browser, in unter einer Sekunde: node tests/einheit.mjs
process.env.TZ = "Europe/Berlin";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire(import.meta.url);
const L = require("../lernlogik.js");
const SP = require("../speicher.js");

let failed = 0, n = 0;
function ok(cond, msg) { n++; if (!cond) { failed++; console.log("  ✗ " + msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: erwartet ${JSON.stringify(b)}, bekommen ${JSON.stringify(a)}`); }
const DAY = L.DAY;
const T0 = new Date(2026, 8, 14, 17, 30).getTime();   // Montag, 14.9.2026, 17:30 Ortszeit
const day0 = L.dayStart(T0);

console.log("Fächer und Fälligkeit");
{
  const c = { level: 0, due: 0 };
  const r = L.gradeCard(c, "good", T0, day0);
  ok(r.wasNew && c.level === 1 && c.due === day0 + DAY, "neues Wort richtig: Fach 1, kommt morgen wieder");
  const c2 = { level: 0, due: 0 }; L.gradeCard(c2, "bad", T0, day0);
  ok(c2.level === 1 && c2.due === day0 + DAY, "neues Wort falsch: Fach 1, morgen");
  const c3 = { level: 5, due: day0 }; L.gradeCard(c3, "bad", T0, day0);
  ok(c3.level === 3 && c3.due === day0 + DAY, "falsch: zwei Fächer zurück, morgen wieder");
  const c4 = { level: 1, due: day0 }; L.gradeCard(c4, "bad", T0, day0);
  ok(c4.level === 1, "falsch in Fach 1: bleibt in Fach 1 (nie 0)");
  const c5 = { level: 3, due: day0 }; L.gradeCard(c5, "near", T0, day0);
  ok(c5.level === 3, "fast (Tippfehler): bleibt im Fach");
  const c6 = { level: 3, due: day0 }; L.gradeCard(c6, "good", T0, day0);
  ok(c6.level >= 4 && c6.due > day0 + DAY, "richtig: mindestens ein Fach weiter, später wieder");
  const c7 = { level: 7, due: day0 }; L.gradeCard(c7, "good", T0, day0);
  ok(c7.level === 7, "Fach 7 ist das Ende");
  ok(c7.ivl <= 365, "nie länger als ein Jahr");
}

console.log("FSRS");
{
  const c = { level: 0, due: 0 }; L.gradeCard(c, "good", T0, day0);
  ok(c.st > 0 && c.df >= 1 && c.df <= 10 && c.seen === T0, "neue Karte bekommt Stabilität und Schwierigkeit");
  const a = { level: 3, due: day0 }, b = { level: 3, due: day0 };
  L.gradeCard(a, "good", T0, day0); L.gradeCard(b, "near", T0, day0);
  ok(a.ivl >= b.ivl, "richtig ergibt mindestens so langen Abstand wie fast");
  const old = { level: 4, due: day0 }; L.fInit(old, T0);
  ok(old.st === 8 && old.df === 5 && old.seen === day0 - 8 * DAY, "alte Karte ohne FSRS-Werte: Stabilität aus dem Fach geschätzt");
  eq(L.fachFor(1), 1, "1 Tag = Fach 1"); eq(L.fachFor(30), 5, "30 Tage = Fach 5"); eq(L.fachFor(400), 7, "400 Tage = Fach 7");
}

console.log("Freies Üben");
{
  const c = { level: 4, due: day0 - 3 * DAY, ivl: 9, st: 9, df: 5, seen: T0 - 10 * DAY };
  L.restCard(c, T0, day0);
  ok(c.level === 4 && c.due === day0 + 9 * DAY && c.seen === T0, "richtig beim freien Üben: Fach bleibt, Wartezeit beginnt neu");
}

console.log("Fällig");
{
  const cs = [{ level: 3, due: T0 - 1 }, { level: 1, due: T0 - 5 }, { level: 1, due: T0 - 9 }, { level: 0, due: 0 }, { level: 2, due: T0 + DAY }];
  const due = cs.filter(c => L.isDue(c, T0)).sort(L.dueOrder);
  eq(due.map(c => c.level + ":" + (T0 - c.due)), ["1:9", "1:5", "3:1"], "nur fällige Karten im Kasten, niedrige Fächer und älteste zuerst");
}

console.log("Gleiches Verhalten wie bisher (Fingerabdruck)");
{
  // Feste Folge von 3000 Antworten. Ändert sich die Lernlogik, ändert sich der Fingerabdruck.
  // Wenn die Änderung gewollt ist: neuen Wert eintragen und im PR begründen.
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const out = [];
  for (let k = 0; k < 200; k++) {
    let now = Date.UTC(2026, 0, 1) + Math.floor(rnd() * 1e10);
    const c = rnd() < 0.3 ? { level: 1 + Math.floor(rnd() * 7), due: now - Math.floor(rnd() * 5 * DAY) } : { level: 0, due: 0 };
    for (let i = 0; i < 15; i++) {
      now += Math.floor(rnd() * 40 * DAY);
      const r = ["good", "near", "bad", "rest"][Math.floor(rnd() * 4)];
      if (r === "rest") { if (c.level > 0) L.restCard(c, now, L.dayStart(now)); } else L.gradeCard(c, r, now, L.dayStart(now));
    }
    out.push(c);
  }
  const fp = createHash("sha256").update(JSON.stringify(out)).digest("hex").slice(0, 16);
  eq(fp, "eb0d51e93e244c8e", "Fingerabdruck der Lernlogik");
}

console.log("Sicherung prüfen");
{
  const good = { schema: 2, name: "X", cards: [{ id: "a", en: "dog", de: "Hund", level: 3, due: 5 }, { id: "b", en: "cat", de: "Katze", level: 0, due: 0 }], log: { "2026-09-14": { sec: 120, ans: 10 } } };
  const r = SP.checkBackup(good);
  ok(r.ok && r.fixed === 0 && r.summary.words === 2 && r.summary.inBox === 1 && r.summary.lastDay === "2026-09-14", "gute Sicherung wird angenommen");
  ok(r.ok && r.data !== good, "Original bleibt unverändert");
  ok(!SP.checkBackup(null).ok && !SP.checkBackup({}).ok && !SP.checkBackup("x").ok && !SP.checkBackup([]).ok, "keine Sicherung wird abgelehnt");
  const neu = { cards: [{ en: "a", de: "A" }, { en: "b", de: "B" }] }, alt = x => ({ cards: [{ en: "a", de: "A", level: 0 }], log: {}, gram: { en: {} }, xp: 0, ...x });
  ok(SP.verlustfrei(alt(), neu) && SP.verlustfrei(alt({ cards: [{ en: "x", de: "X", unit: "Beispiel" }] }), neu, "Beispiel"), "ohne Kopie ersetzbar: nichts gelernt, alle Wörter in der Sicherung");
  ok(![{ cards: [{ en: "a", de: "A", level: 1 }] }, { cards: [{ en: "x", de: "X" }] }, { cards: [{ en: "a", de: "A", mn: "Merkhilfe" }] }, { xp: 5 }, { gram: { en: { t1: 1 } } }, { log: { "2026-01-01": { ans: 1 } } }].some(x => SP.verlustfrei(alt(x), neu)), "vorher sichern, sobald etwas gelernt oder selbst eingetragen wurde");
  ok(SP.checkBackup({ cards: [] }).reason === "leer", "leere Sicherung wird abgelehnt");
  ok(SP.checkBackup({ schema: 99, cards: good.cards }).reason === "neuer", "Sicherung aus neuerer Fassung wird abgelehnt");
  const old = SP.checkBackup({ cards: good.cards });
  ok(old.ok, "alte Sicherung ohne Schema-Nummer wird angenommen");
  const broken = { cards: [...Array(8)].map((_, i) => ({ id: "c" + i, en: "w" + i, de: "W" + i, level: 1, due: 0 })).concat([{ en: "" }, 5]) };
  ok(SP.checkBackup(broken).reason === "kaputt", "mehr als 10 % kaputte Wörter: abgelehnt");
  const fix = SP.checkBackup({ cards: [...Array(20)].map((_, i) => ({ id: i < 2 ? "dup" : "c" + i, en: "w" + i, de: "W" + i, level: i === 3 ? 12 : i === 4 ? "x" : 2, due: i === 5 ? "morgen" : 0, st: i === 6 ? -1 : 3 })).concat([null]), log: { "2026-01-01": { ans: 1 }, kaputt: 5 } });
  const ids = new Set(fix.data.cards.map(c => c.id));
  ok(fix.ok && fix.data.cards.length === 20, "ein kaputtes Wort von 21: Rest wird angenommen");
  ok(ids.size === 20, "doppelte ids werden ersetzt");
  ok(fix.data.cards[3].level === 7 && fix.data.cards[4].level === 0 && fix.data.cards[5].due === 0 && !("st" in fix.data.cards[6]), "Fach, Fälligkeit und FSRS-Werte repariert");
  ok(!("kaputt" in fix.data.log) && "2026-01-01" in fix.data.log, "kaputte Tagebuch-Einträge entfernt");
  ok(fix.fixed >= 6, "Reparaturen werden gezählt");
}

console.log("Fehler nach Tagen");
{
  const F = L.fehlerTag;
  let r = F(undefined, "bad", "2026-09-14");
  ok(r.neu && r.stufe === 1 && r.fx.n === 1, "erster Fehler: Tag 1");
  r = F(r.fx, "bad", "2026-09-14");
  ok(!r.neu && r.fx.n === 1, "zweiter Fehler am selben Tag zählt nicht neu");
  r = F(r.fx, "near", "2026-09-16");
  ok(r.neu && r.stufe === 2, "Fehler an einem anderen Tag: Stufe 2 (auch ein Schreibfehler)");
  r = F(r.fx, "good", "2026-09-17"); r = F(r.fx, "good", "2026-09-17");
  ok(r.fx.k === 1, "richtig: ein Tag zählt nur einmal");
  r = F(r.fx, "good", "2026-09-18");
  ok(r.fx && r.fx.k === 2 && r.fx.n === 2, "zwei richtige Tage: Fehler bleiben gezählt");
  ok(F(r.fx, "good", "2026-09-19").fx === null, "drei richtige Tage: Zählen beginnt von vorn");
  ok(F(r.fx, "bad", "2026-09-19").fx.k === 0 && F(r.fx, "bad", "2026-09-19").stufe === 3, "Fehler setzt die richtigen Tage zurück, Stufe 3");
  ok(F(undefined, "good", "2026-09-19").fx === null, "richtig ohne Fehler: nichts gespeichert");
  const b = SP.checkBackup({ cards: [{ id: "a", en: "x", de: "y", level: 2, due: 0, top: 4, fx: { n: 2, d: "2026-09-14", k: 0, kd: "" }, mo: "Merk", mnp: 1 }, { id: "b", en: "x", de: "y", level: 2, due: 0, top: 9, fx: "kaputt", mo: 5, mnp: -1 }] });
  const [c1, c2] = b.data.cards;
  ok(c1.top === 4 && c1.fx.n === 2 && c1.mo === "Merk" && c1.mnp === 1, "Sicherung: gültige Fehler-Angaben bleiben");
  ok(!("top" in c2) && !("fx" in c2) && !("mo" in c2) && !("mnp" in c2), "Sicherung: kaputte Fehler-Angaben werden entfernt");
}

console.log("Grammatik-Bausteine");
{
  const g = L.grammatikBausteine;
  ok(g(undefined, undefined) === 0 && g({}, {}) === 0, "ohne Grammatik keine Bausteine");
  eq([0, 1, 2, 3, 4, 5, 7].map(box => g({}, { fr: { t: { box } } })), [0, 0, 1, 3, 5, 8, 8], "Thema ohne Fehlerquellen: je Fach");
  ok(g({ fr: { t: { a: { lv: 2 }, b: { lv: 5 } } } }, { fr: { t: { box: 4 } } }) === 9, "Fehlerquellen zählen, das Thema selbst nicht doppelt");
  ok(g({ fr: { t: { a: 3, b: null } }, en: {} }, { fr: { x: null } }) === 0, "alte Fehlerwerte (Zahlen) und Lücken stören nicht");
}

console.log("Dachformen mit First");
{
  const D = await import("../welt/dach.js"), P = [[0, 0], [10, 0], [10, 6], [0, 6]], T = [[0, 1, 2], [0, 2, 3]];
  const grund = b => b.flaechen.reduce((s, f) => { const [a, c, d] = f.p; return s + Math.abs((c[0] - a[0]) * (d[2] - a[2]) - (c[2] - a[2]) * (d[0] - a[0])) / 2; }, 0);
  const oben = b => b.flaechen.every(f => { const [a, c, d] = f.p; return (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]) > 0 && f.n[1] > 0; });
  const sattel = D.dachBau(P, [2, 0, 0, 0, 0, 80, 50, 100], T);
  ok(Math.abs(grund(sattel) - 60) < .01 && oben(sattel), "Satteldach deckt den Grundriss, Flächen zeigen nach oben");
  ok(Math.abs(Math.hypot(sattel.first[2] - sattel.first[0], sattel.first[3] - sattel.first[1]) - 10) < .01, "First geht über die ganze Länge");
  const g = sattel.wand(P[1], P[2]); ok(g.length === 3 && Math.abs(g[1][2] - 8) < .01 && Math.abs(g[0][2] - 5) < .01, "Giebelwand hat ihre Spitze am First");
  ok(sattel.wand(P[0], P[1]).length === 2, "Traufwand ist gerade");
  const walm = D.dachBau(P, [3, 0, 0, 0, 20, 80, 50, 100], T);
  ok(Math.abs(grund(walm) - 60) < .01 && oben(walm) && walm.wand(P[1], P[2]).every(q => Math.abs(q[2] - 5) < .01), "Walmdach hat ringsum gleich hohe Wände");
  const graben = D.dachBau(P, [4, 0, 0, 0, 0, 50, 80, 100], T);
  ok(Math.abs(grund(graben) - 60) < .01 && graben.wand(P[1], P[2])[1][2] < 5.01 && !graben.first, "Grabendach ist in der Mitte am tiefsten");
  const schraeg = D.dachBau(P, [2, 90, 0, 0, 0, 80, 50, 60], T); ok(Math.abs(grund(schraeg) - 60) < .01, "First quer: Anbau hinter der Traufe bleibt gedeckt");
  const u = D.ueblich(P, 8), q = D.ueblich(P, 8, 0); ok(u && u[1] % 180 === 0 && q && q[1] === 90 && D.ueblich(P, 30) === null, "übliches Dach: First längs, bei Brandmauern quer dazu");
}

console.log("Grammatik Klasse 7 bis 9");
{
  globalThis.window = {}; require("../grammar.js"); const vorher = window.GRAMMAR.Englisch.topics.map(t => t.id);
  require("../grammatik-78.js"); require("../grammatik-9.js"); const E = window.GRAMMAR.Englisch, ids = E.topics.map(t => t.id);
  ok(new Set(ids).size === ids.length && vorher.every(id => ids.includes(id)), "jede Themen-id genau einmal, keine alte verloren (Lernstand hängt daran)");
  ok(E.bands.every(b => (b.review || []).every(id => ids.includes(id))), "Wiederholungen zeigen auf vorhandene Themen");
  const neu = E.topics.filter(t => /^ct[789]-/.test(t.band));
  ok(["ct7", "ct8"].every(k => [1, 2, 3, 4, 5].every(n => neu.some(t => t.band === `${k}-${n}`))), "jedes Theme hat eigene Themen");
  ok([1, 2, 3, 4, 5, 6].every(n => neu.some(t => t.band === `ct9-${n}`)) && E.bands.findIndex(b => b.id === "ct9-1") === E.bands.findIndex(b => b.id === "ct8-5") + 1, "Klasse 9: alle sechs Themes, direkt hinter Klasse 8");
  const kaputt = neu.flatMap(t => (t.tasks || []).filter(a => a[0] === "pick" && (new Set(a[2]).size !== a[2].length || a[1].split("___").length > 2)).map(a => `${t.id}: ${a[1]}`));
  ok(!kaputt.length, "Auswahl ohne doppelte Antworten, höchstens eine Lücke: " + kaputt.join(" | "));
  ok(neu.every(t => t.explain && t.tasks && t.tasks.length >= 8), "jedes Thema hat Erklärung und mindestens acht Aufgaben");
}

console.log("Grammatik Spanisch");
{
  require("../grammatik-es.js"); require("../grammatik-es2.js"); const S = window.GRAMMAR.Spanisch, ids = S.topics.map(t => t.id), grp = S.groups.map(g => g[0]);
  ok(new Set(ids).size === ids.length && S.topics.every(t => grp.includes(t.grp)), "jede Themen-id genau einmal, jedes Thema hat eine Gruppe");
  S.books.forEach(b => {
    const u = b.units.flatMap(x => (typeof x[2] === "string" ? [x[2]] : Object.values(x[2])).flatMap(y => y.split(" ")));
    ok(new Set(u).size === u.length && u.every(id => ids.includes(id)), `${b.name}: nur vorhandene Themen, keins doppelt`);
  });
  const fertig = S.topics.filter(t => t.explain), kaputt = fertig.flatMap(t => t.tasks.filter(a => a[0] === "pick" && (new Set(a[2]).size !== a[2].length || a[1].split("___").length > 2)).map(a => `${t.id}: ${a[1]}`));
  ok(!kaputt.length && fertig.every(t => t.tasks.length >= 8), "mindestens acht Aufgaben, keine doppelten Antworten, höchstens eine Lücke: " + kaputt.join(" | "));
  ok(S.topics.every(t => t.explain && t.tasks), "alle Themen haben Übungen");
}

console.log("Spanische Verben");
{
  require("../verbes-es.js"); const V = window.VERBES_ES, themen = window.GRAMMAR.Spanisch.topics.map(t => t.id);
  ok(new Set(V.map(v => v.inf)).size === V.length, "jedes Verb genau einmal");
  const kaputt = V.filter(v => v.f.length !== 6 || v.sent.length !== 6 || v.sent.some((s, i) => s[2] !== i || s[0].split("___").length !== 2 || !s[1]) || (v.thema && !themen.includes(v.thema)));
  ok(!kaputt.length, "sechs Formen, je Person ein Satz mit einer Lücke: " + kaputt.map(v => v.inf).join(", "));
  const echt = V.flatMap(v => Object.keys(v.fake).filter(k => v.f.includes(k)).map(k => `${v.inf}: ${k}`));
  const PS = ["yo", "tú", "él", "nosotros", "vosotros", "ellos"], ohne = V.flatMap(v => Object.entries(v.fake).filter(([, t]) => !PS.some((p, i) => t.includes(`${p} ${v.f[i]}`))).map(([k]) => `${v.inf}: ${k}`));
  ok(!echt.length && !ohne.length, "falsche Formen sind wirklich falsch, die Erklärung nennt die richtige: " + [...echt, ...ohne].join(", "));
}

console.log(failed ? `\n${failed} von ${n} Prüfungen fehlgeschlagen` : `\nAlle ${n} Prüfungen in Ordnung`);
process.exit(failed ? 1 : 0);
