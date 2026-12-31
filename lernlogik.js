// Lernlogik: FSRS (Free Spaced Repetition Scheduler, Version 5, Standardgewichte), Fächer und Fälligkeit.
// Reine Funktionen: keine Oberfläche, kein Speicher, keine Uhr. „Jetzt“ (now) und „heute 0 Uhr“ (todayMs) werden übergeben.
// So lässt sich alles ohne Browser testen: node tests/einheit.mjs
// Läuft im Browser als window.LERN und in Node über require().
(function (root) {
  "use strict";
  const DAY = 864e5;
  const INTERVAL = [0, 1, 2, 4, 8, 16, 30, 180];          // Grammatik-Kasten: Tage bis zur nächsten Abfrage, je Fach
  const FACH_MAX = [0, 2, 5, 10, 21, 45, 120, Infinity];  // Abstand in Tagen bis einschließlich dieses Fachs
  const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const F_DECAY = -0.5, F_FACTOR = 19 / 81, F_RETAIN = 0.9, F_MAXIVL = 365;
  const fClampD = d => Math.min(10, Math.max(1, d));
  const fInitD = g => fClampD(FW[4] - Math.exp(FW[5] * (g - 1)) + 1);
  function fRecall(t, st) { return Math.pow(1 + F_FACTOR * t / st, F_DECAY); }
  function fIvl(st) { return Math.min(F_MAXIVL, Math.max(1, Math.round(st / F_FACTOR * (Math.pow(F_RETAIN, 1 / F_DECAY) - 1)))); }
  // Ältere Karten ohne FSRS-Werte: Stabilität aus dem bisherigen Fach schätzen
  function fInit(card, now) {
    if (card.st) return;
    if (!card.level) return;
    const iv = INTERVAL[card.level] || 1;
    card.st = iv; card.df = 5; card.seen = card.due ? card.due - iv * DAY : now;
  }
  // g: 1 = falsch, 2 = fast (Tippfehler), 3 = richtig. Gibt den Abstand in Tagen zurück.
  function fsrs(card, g, now) {
    fInit(card, now);
    if (!card.st) { card.st = FW[g - 1]; card.df = fInitD(g); }
    else {
      const t = Math.max(0, (now - (card.seen || now)) / DAY), r = fRecall(t, card.st), d = card.df;
      if (t < 1) card.st = Math.max(0.1, card.st * Math.exp(FW[17] * (g - 3 + FW[18])));
      else if (g === 1) card.st = Math.min(card.st, FW[11] * Math.pow(d, -FW[12]) * (Math.pow(card.st + 1, FW[13]) - 1) * Math.exp(FW[14] * (1 - r)));
      else card.st = card.st * (Math.exp(FW[8]) * (11 - d) * Math.pow(card.st, -FW[9]) * (Math.exp(FW[10] * (1 - r)) - 1) * (g === 2 ? FW[15] : 1) + 1);
      const d1 = d - FW[6] * (g - 3) * (10 - d) / 9;
      card.df = fClampD(FW[7] * fInitD(4) + (1 - FW[7]) * d1);
    }
    card.seen = now;
    card.ivl = g === 1 ? 1 : fIvl(card.st);
    return card.ivl;
  }
  function fachFor(days) { let f = 1; while (days > FACH_MAX[f]) f++; return f; }
  // Richtig: mindestens ein Fach weiter (leichte Wörter springen weiter). Fast: bleibt. Falsch: zwei Fächer zurück, kommt morgen.
  // Neues Wort: Am ersten Tag zählt nur das Kurzzeitgedächtnis. Es kommt immer morgen wieder, erst dann entscheidet sich das Fach.
  // Ändert nur Fach, Fälligkeit und FSRS-Werte der Karte. Zähler und Tagebuch führt app.js.
  function gradeCard(card, result, now, todayMs) {
    const wasNew = card.level === 0;
    let iv = fsrs(card, result === "good" ? 3 : result === "near" ? 2 : 1, now);
    if (wasNew) { iv = 1; card.ivl = 1; }
    if (result === "good") card.level = wasNew ? 1 : Math.min(7, Math.max(card.level + 1, fachFor(iv)));
    else if (result === "bad") card.level = Math.max(1, card.level - 2);
    else card.level = Math.max(1, card.level);
    card.due = todayMs + iv * DAY;
    return { wasNew, iv };
  }
  // Freies Üben, richtig: Wort bleibt im Fach, seine Wartezeit beginnt von vorn
  function restCard(card, now, todayMs) { fInit(card, now); card.due = todayMs + (card.ivl || INTERVAL[card.level] || 1) * DAY; card.seen = now; }
  // Fällige Karten: im Kasten (Fach ≥ 1) und Fälligkeit erreicht; niedrige Fächer zuerst, dann die ältesten
  function isDue(c, now) { return c.level > 0 && c.due <= now; }
  function dueOrder(a, b) { return a.level - b.level || a.due - b.due; }
  // Grammatik-Bausteine für die Wahrzeichen der Welt: jede Fehlerquelle (gcat, Stufe 1–5) und jedes Thema ohne Fehlerquellen (gram, Fach 1–7).
  // Behalten zählt mehr als einmal richtig: Stufe 2 → 1, 3 → 3, 4 → 5, ab 5 → 8 Bausteine.
  const BAUSTEINE = [0, 0, 1, 3, 5, 8];
  function grammatikBausteine(gcat, gram) {
    let n = 0; const wert = lv => BAUSTEINE[Math.max(0, Math.min(5, Math.floor(+lv || 0)))];
    for (const lang of Object.values(gcat || {})) for (const t of Object.values(lang || {})) for (const c of Object.values(t || {})) n += wert(c && c.lv);
    for (const [l, lang] of Object.entries(gram || {})) for (const [id, t] of Object.entries(lang || {})) if (!Object.keys(((gcat || {})[l] || {})[id] || {}).length) n += wert(t && t.box);
    return n;
  }
  // Fehler nach Tagen zählen (Hilfe nach Fehlern). fx = { n: Tage mit Fehler, d: letzter Fehlertag, k: richtige Tage seit dem letzten Fehler, kd: letzter richtiger Tag }
  // Gezählt wird nur die erste Antwort eines Wortes in einer Runde. Ein zweiter Fehler am selben Tag zählt nicht neu.
  // Nach drei richtigen Tagen beginnt das Zählen von vorn (fx: null). neu = heute ist ein neuer Fehlertag, stufe = wie vielter.
  function fehlerTag(fx, result, dk) {
    const f = Object.assign({ n: 0, d: "", k: 0, kd: "" }, fx || {});
    if (result === "bad" || result === "near") {
      const neu = f.d !== dk;
      if (neu) { f.n++; f.d = dk; }
      f.k = 0; f.kd = "";
      return { fx: f, stufe: f.n, neu };
    }
    if (result === "good" && f.n && f.kd !== dk && f.d !== dk) { f.k++; f.kd = dk; if (f.k >= 3) return { fx: null, stufe: 0, neu: false }; }
    return { fx: f.n ? f : null, stufe: f.n, neu: false };
  }
  // Heute 0 Uhr (Ortszeit) zu einem Zeitpunkt
  function dayStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }

  const api = { DAY, INTERVAL, FACH_MAX, FW, fRecall, fIvl, fInit, fsrs, fachFor, gradeCard, restCard, isDue, dueOrder, dayStart, grammatikBausteine, fehlerTag };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.LERN = api;
})(typeof self !== "undefined" ? self : this);
