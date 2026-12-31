// Spielstand: Schema-Nummer und strenge Prüfung von Sicherungen, bevor sie eingespielt werden.
// Reine Funktionen ohne Oberfläche und ohne localStorage. Tests: node tests/einheit.mjs
// Läuft im Browser als window.SPEICHER und in Node über require().
(function (root) {
  "use strict";
  // Schema-Nummer des Spielstands. Erhöhen, wenn sich das Format ändert, und in migrate() (app.js) einen Schritt ergänzen.
  // 1 = Stand bis Dezember 2026 (ohne Nummer gespeichert), 2 = mit Nummer (2026-12-19),
  // 3 = Hilfe nach Fehlern (2026-12-31): je Wort top (höchstes erreichtes Fach), fx (Fehler nach Tagen), mo (eigene Merkhilfe), mnp (gewählte Merkhilfe).
  const SCHEMA = 3;
  const MAX_DROP = 0.1;   // mehr als 10 % kaputte Wörter: Datei gilt als beschädigt

  const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
  const num = x => typeof x === "number" && isFinite(x);

  // Prüft eine Sicherung und bereinigt kleine Fehler. Ändert data nicht, sondern gibt eine bereinigte Kopie zurück.
  // Ergebnis: { ok: true, data, summary, fixed } oder { ok: false, reason, text }
  function checkBackup(data) {
    if (!isObj(data) || !Array.isArray(data.cards)) return fail("format", "Diese Datei ist keine Sicherung des Vokabelkastens.");
    if (num(data.schema) && data.schema > SCHEMA) return fail("neuer", "Diese Sicherung stammt aus einer neueren Fassung der App. Bitte erst die App aktualisieren (Einstellungen → Auf Update prüfen).");
    const d = JSON.parse(JSON.stringify(data));
    let fixed = 0, dropped = 0, n = 0;
    const ids = new Set();
    d.cards = d.cards.filter(c => {
      if (!isObj(c) || typeof c.en !== "string" || typeof c.de !== "string" || !c.en.trim() || !c.de.trim()) { dropped++; return false; }
      return true;
    });
    if (!d.cards.length) return fail("leer", "In dieser Sicherung sind keine Wörter.");
    if (dropped / (d.cards.length + dropped) > MAX_DROP) return fail("kaputt", `Diese Sicherung ist beschädigt (${dropped} von ${d.cards.length + dropped} Wörtern unlesbar). Sie wurde nicht eingespielt.`);
    d.cards.forEach(c => {
      let bad = false;
      if (typeof c.id !== "string" || !c.id || ids.has(c.id)) { c.id = "b" + (n++).toString(36) + Math.random().toString(36).slice(2, 8); bad = true; }
      ids.add(c.id);
      if (!Number.isInteger(c.level) || c.level < 0 || c.level > 7) { c.level = num(c.level) ? Math.min(7, Math.max(0, Math.round(c.level))) : 0; bad = true; }
      if (!num(c.due)) { c.due = 0; bad = true; }
      ["st", "df", "seen", "ivl"].forEach(k => { if (k in c && !(num(c[k]) && c[k] > 0)) { delete c[k]; bad = true; } });
      ["ex", "unit", "lang"].forEach(k => { if (k in c && c[k] != null && typeof c[k] !== "string") { c[k] = String(c[k]); bad = true; } });
      if ("tags" in c && !Array.isArray(c.tags)) { delete c.tags; bad = true; }
      if ("top" in c && !(Number.isInteger(c.top) && c.top >= 0 && c.top <= 7)) { delete c.top; bad = true; }
      if ("fx" in c && !(isObj(c.fx) && Number.isInteger(c.fx.n) && c.fx.n >= 0 && typeof c.fx.d === "string")) { delete c.fx; bad = true; }
      if ("mo" in c && typeof c.mo !== "string") { delete c.mo; bad = true; }
      if ("mnp" in c && !(Number.isInteger(c.mnp) && c.mnp >= 0)) { delete c.mnp; bad = true; }
      if (bad) fixed++;
    });
    if (!isObj(d.log)) { if ("log" in d) fixed++; d.log = {}; }
    Object.keys(d.log).forEach(k => { if (!/^\d{4}-\d\d-\d\d$/.test(k) || !isObj(d.log[k])) { delete d.log[k]; fixed++; } });
    if ("langs" in d && !Array.isArray(d.langs)) { d.langs = []; fixed++; }
    if (Array.isArray(d.langs)) d.langs = d.langs.filter(l => isObj(l) && typeof l.id === "string" && l.id);
    return { ok: true, data: d, summary: summary(d), fixed: fixed + dropped };
  }
  function fail(reason, text) { return { ok: false, reason, text }; }

  // Kurzbeschreibung eines Stands für die Rückfrage vor dem Einspielen
  function summary(s) {
    const cards = Array.isArray(s && s.cards) ? s.cards : [];
    const days = Object.keys((s && s.log) || {}).filter(k => { const e = s.log[k]; return e && (e.ans > 0 || e.gram > 0 || e.sec >= 30); }).sort();
    return { words: cards.length, inBox: cards.filter(c => c.level > 0).length, lastDay: days[days.length - 1] || "", xp: (s && s.xp) || 0 };
  }

  // Darf der jetzige Stand ohne Kopie ersetzt werden? Nur wenn nichts gelernt wurde und jedes Wort samt Beispielsatz und Merkhilfe
  // auch in der Sicherung steckt. beispielUnit: mitgelieferte Beispielwörter zählen nicht. Im Zweifel false, dann wird vorher gesichert.
  function verlustfrei(alt, neu, beispielUnit) {
    const a = summary(alt), key = c => JSON.stringify([c.en, c.de, c.ex || "", c.mn || ""]);
    if (a.inBox || a.lastDay || a.xp || Object.values((alt && alt.gram) || {}).some(g => g && Object.keys(g).length)) return false;
    const da = new Set(((neu && neu.cards) || []).map(key));
    return ((alt && alt.cards) || []).every(c => (beispielUnit && c.unit === beispielUnit) || da.has(key(c)));
  }

  const api = { SCHEMA, checkBackup, summary, verlustfrei };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SPEICHER = api;
})(typeof self !== "undefined" ? self : this);
