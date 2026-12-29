// Probe-Klassenarbeit: ein Arbeitsbogen wie auf Papier, gebaut aus den Units und Grammatikthemen der eingetragenen Klassenarbeit.
// Nutzt Funktionen aus app.js (L, exam, examCards, check, clozeOf, tileTarget, say, gData …); wird erst zur Laufzeit aufgerufen.
//
// VORLAGE ZUM UMBAUEN: Wenn echte Klassenarbeiten vorliegen, nur hier die Aufgaben, Reihenfolge, Anzahl, Punkte und Minuten anpassen.
//   typ: woerter (Deutsch → Fremdsprache tippen), lueckentext (Beispielsätze mit Wortkasten, ein Wort bleibt übrig),
//        zuordnen (Wort ↔ deutsche Bedeutung), grammatik (Lückensätze aus den gewählten Grammatikthemen),
//        saetze (ganze Sätze übersetzen oder ordnen, aus den Grammatikthemen), hoeren (Satz anhören und aufschreiben),
//        schreiben (freie Sätze, nicht bewertet: Selbstcheck)
//   anzahl: wie viele Teilaufgaben; punkte: Punkte je Teilaufgabe (bei hoeren: Punkte für den ganzen Satz, je falsches Wort −1)
// Aufgaben ohne passenden Inhalt (z. B. keine Grammatik gewählt) fallen weg.
window.KA_VORLAGEN = {
  Englisch: { minuten: 45, aufgaben: [
    { typ: "woerter", titel: "Vocabulary: Translate into English.", anzahl: 8, punkte: 1 },
    { typ: "lueckentext", titel: "Fill in the words from the box. One word is left over.", anzahl: 5, punkte: 1 },
    { typ: "zuordnen", titel: "Match the words and the German meanings.", anzahl: 4, punkte: 1 },
    { typ: "grammatik", titel: "Grammar: Fill in the right form.", anzahl: 6, punkte: 1 },
    { typ: "saetze", titel: "Grammar: Write the sentences in English.", anzahl: 3, punkte: 2 },
    { typ: "hoeren", titel: "Listening: Write down the sentence.", anzahl: 1, punkte: 4 },
    { typ: "schreiben", titel: "Writing: Write three sentences. Use words from this test.", punkte: 0 } ] },
  Französisch: { minuten: 45, aufgaben: [
    { typ: "woerter", titel: "Vocabulaire : Traduis en français.", anzahl: 8, punkte: 1 },
    { typ: "lueckentext", titel: "Complète avec les mots de la boîte. Un mot reste.", anzahl: 5, punkte: 1 },
    { typ: "zuordnen", titel: "Relie les mots et les mots allemands.", anzahl: 4, punkte: 1 },
    { typ: "grammatik", titel: "Grammaire : Complète.", anzahl: 6, punkte: 1 },
    { typ: "saetze", titel: "Grammaire : Écris les phrases en français.", anzahl: 3, punkte: 2 },
    { typ: "hoeren", titel: "Compréhension orale : Écris la phrase.", anzahl: 1, punkte: 4 },
    { typ: "schreiben", titel: "Écris trois phrases avec des mots de l'interrogation.", punkte: 0 } ] },
  _: { minuten: 45, aufgaben: [
    { typ: "woerter", titel: "Wörter: Übersetze.", anzahl: 8, punkte: 1 },
    { typ: "lueckentext", titel: "Setze die Wörter aus dem Kasten ein. Ein Wort bleibt übrig.", anzahl: 5, punkte: 1 },
    { typ: "zuordnen", titel: "Ordne die deutschen Bedeutungen zu.", anzahl: 4, punkte: 1 },
    { typ: "hoeren", titel: "Hören: Schreib den Satz auf.", anzahl: 1, punkte: 4 },
    { typ: "schreiben", titel: "Schreib drei Sätze mit Wörtern aus dieser Arbeit.", punkte: 0 } ] }
};

// app.js ruft window.KA_MAKE einmal mit seinen Hilfsfunktionen auf (app.js läuft gekapselt, daher keine globalen Namen).
window.KA_MAKE = A => {
const { L, exam, examCards, cardsAll, gData, gStore, gBandName, shuffle, clozeOf, tileTarget, canHear, say, check, gnorm, esc, $, h, toast, renderHome, startRound, MOCK, save, getApp } = A;
// ---------- Grammatik passend zur Unit ----------
// Unit „Theme N …“ aus Camden Town 5 bis 9 gehört zum Grammatik-Band ct-N bzw. ct6-N … ct9-N (Band 5, 6 und 9 haben sechs Themes, 7 und 8 fünf). „Letzte Unit“ = das Theme davor.
function kaBandOf(unit) {
  const c = cardsAll().find(x => x.unit === unit), m = /^Theme (\d+)/.exec(unit || ""), b = c && /Camden Town (\d)/.exec(c.book || "");
  if (!m || !b) return null;
  return { book: +b[1], n: +m[1] };
}
function kaBandId(x) { return x.book === 5 ? `ct-${x.n}` : `ct${x.book}-${x.n}`; }
function kaPrevBand(x) { return x.n > 1 ? { book: x.book, n: x.n - 1 } : x.book > 5 ? { book: x.book - 1, n: x.book > 7 ? 5 : 6 } : null; }
function kaTopics() { const d = gData(); return d ? d.topics.filter(t => t.explain && t.tasks && t.tasks.length) : []; }
function kaAutoGram(units, withPrev) {
  const bs = units.map(kaBandOf).filter(Boolean), ids = new Set(bs.map(kaBandId));
  if (withPrev && bs.length) { const low = bs.sort((a, b) => a.book - b.book || a.n - b.n)[0], p = kaPrevBand(low); if (p) ids.add(kaBandId(p)); }
  return kaTopics().filter(t => ids.has(t.band)).map(t => t.id);
}
// Teil des Eintragen-Bildschirms: Frage „letzte Unit auch?“ und anklickbare Themen
function kaGramHtml(e) {
  const ts = kaTopics(); if (!ts.length) return `<h3>Grammatik</h3><p class="muted small">Für diese Sprache gibt es noch keine Grammatik-Übungen.</p>`;
  return `<h3>Welche Grammatik?</h3>
    <p class="muted small">Die Themen der gewählten Units sind schon angeklickt. Tipp an, was die Lehrerin dazu oder weg haben will.</p>
    <label class="kaprev"><input type="checkbox" id="exPrev"${e.prev ? " checked" : ""}> Grammatik der letzten Unit auch</label>
    <div id="exGram"></div>`;
}
function kaGramBind(e, getUnits) {
  const box = $("#exGram"); if (!box) return () => [];
  const d = gData(), bands = d.bands || [], ts = kaTopics();
  let sel = new Set(e.gram || kaAutoGram(getUnits(), !!e.prev)), touched = !!e.gram;
  const draw = () => {
    const auto = new Set(kaAutoGram(getUnits(), $("#exPrev").checked));
    if (!touched) sel = new Set(auto);
    const show = bands.filter(b => ts.some(t => t.band === b.id && (auto.has(t.id) || sel.has(t.id))));
    const rest = bands.filter(b => !show.includes(b) && ts.some(t => t.band === b.id));
    const chips = b => `<div class="chips">${ts.filter(t => t.band === b.id).map(t => `<button class="chip" data-gt="${esc(t.id)}" aria-pressed="${sel.has(t.id)}">${esc(t.t)}</button>`).join("")}</div>`;
    box.innerHTML = (show.length ? show.map(b => `${gBandName(b) ? `<p class="small"><b>${esc(gBandName(b))}</b></p>` : ""}${chips(b)}`).join("") : `<p class="muted small">Zu diesen Units ist keine Grammatik hinterlegt. Unten kannst du Themen selbst wählen.</p>`)
      + (rest.length ? `<details class="kamore"><summary class="small">Andere Themen</summary>${rest.map(b => `${gBandName(b) ? `<p class="small"><b>${esc(gBandName(b))}</b></p>` : ""}${chips(b)}`).join("")}</details>` : "");
    box.querySelectorAll("[data-gt]").forEach(b => b.onclick = () => { touched = true; const id = b.dataset.gt; sel.has(id) ? sel.delete(id) : sel.add(id); b.setAttribute("aria-pressed", sel.has(id)); });
  };
  $("#exPrev").onchange = () => { touched = false; draw(); };
  draw();
  return { redraw: () => { if (!touched) draw(); }, get: () => ({ gram: [...sel], prev: $("#exPrev").checked }) };
}

// ---------- Arbeit zusammenstellen ----------
function kaVorlage() { const v = window.KA_VORLAGEN; return v[L().name] || v._; }
function kaBuild() {
  const e = exam(), v = kaVorlage(), used = new Set(), pool = shuffle(examCards().filter(c => c.en && c.de));
  const take = (n, ok = () => true) => { const out = []; for (const c of pool) { if (out.length >= n) break; if (!used.has(c.id) && ok(c)) { used.add(c.id); out.push(c); } } return out; };
  const d = gData(), gts = d ? d.topics.filter(t => (e.gram || []).includes(t.id) && t.tasks) : [];
  const gtasks = shuffle(gts.flatMap(t => t.tasks.map(k => ({ t, k }))));
  const gapT = gtasks.filter(({ k }) => /___/.test(k[1]) && (k[0] === "gap" || k[0] === "pick"));
  const sentT = gtasks.filter(({ k }) => k[0] === "order" || (k[0] === "pick" && !/___/.test(k[1]) && Array.isArray(k[2]) && /\s/.test(k[2][0])));
  const parts = [];
  v.aufgaben.forEach(a => {
    let items = [], extra = {};
    if (a.typ === "woerter") items = take(a.anzahl).map(c => ({ q: c.de, sol: c.en, card: c }));
    if (a.typ === "lueckentext") {
      items = take(a.anzahl, c => !!clozeOf(c)).map(c => { const z = clozeOf(c); return { before: z.before, after: z.after, sol: z.word, card: c }; });
      const odd = take(1, c => tileTarget(c.en).split(" ").length <= 2)[0];
      extra.box = shuffle([...items.map(i => i.sol), ...(odd ? [tileTarget(odd.en)] : [])]);
      if (items.length < 3) items = [];
    }
    if (a.typ === "zuordnen") {
      items = take(a.anzahl).map(c => ({ q: tileTarget(c.en), sol: c.de, card: c }));
      extra.opts = shuffle(items.map(i => i.sol)); if (items.length < 3) items = [];
    }
    if (a.typ === "grammatik") items = gapT.splice(0, a.anzahl).map(({ t, k }) => ({ q: k[1], sol: k[0] === "gap" ? k[2] : k[2][0], why: k[3], topic: t }));
    if (a.typ === "saetze") items = sentT.splice(0, a.anzahl).map(({ t, k }) => k[0] === "order"
      ? { q: "Ordne: " + shuffle(k[1].replace(/[.?!]$/, "").split(" ")).join(" / "), sol: k[1], why: k[2], topic: t }
      : { q: k[1], sol: k[2][0], why: k[3], topic: t });
    if (a.typ === "hoeren" && canHear()) {
      const c = take(1, c => { const x = String(c.ex || ""); return x.length >= 15 && x.length <= 90 && !/^formen:|[\/=(]/i.test(x); })[0];
      if (c) items = [{ sol: c.ex.trim(), card: c }];
    }
    if (a.typ === "schreiben") { const ws = pool.filter(c => used.has(c.id)).slice(0, 4); if (ws.length) items = [{ words: ws }]; }
    if (items.length) parts.push({ ...a, ...extra, items });
  });
  return parts;
}
function kaMax(p) { return p.typ === "schreiben" ? 0 : p.typ === "hoeren" ? p.punkte : p.items.length * p.punkte; }

// ---------- Arbeitsbogen ----------
let KA = null;   // Zustand des offenen Arbeitsbogens
function renderMockPaper() {
  const parts = kaBuild(), max = parts.reduce((s, p) => s + kaMax(p), 0), v = kaVorlage(), e = exam();
  if (!max) return toast("Für eine Probearbeit fehlen noch Wörter in diesen Units.");
  KA = { parts, max, left: v.minuten * 60, timer: null, done: false, plays: 0 };
  const inp = id => `<input type="text" class="kain" id="${id}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`;
  const gap = s => esc(s).split("___");
  const body = p => {
    if (p.typ === "woerter") return `<div class="karows">${p.items.map((it, j) => `<div class="kar"><span>${esc(it.q)}</span>${inp(`k${p.i}_${j}`)}</div>`).join("")}</div>`;
    if (p.typ === "lueckentext") return `<div class="kabox">${p.box.map(w => `<span>${esc(w)}</span>`).join("")}</div>
      <ol class="kalist">${p.items.map((it, j) => `<li>${esc(it.before)}${inp(`k${p.i}_${j}`)}${esc(it.after)}</li>`).join("")}</ol>`;
    if (p.typ === "zuordnen") return `<div class="karows">${p.items.map((it, j) => `<div class="kar"><b>${esc(it.q)}</b><select class="kain" id="k${p.i}_${j}"><option value="">…</option>${p.opts.map(o => `<option>${esc(o)}</option>`).join("")}</select></div>`).join("")}</div>`;
    if (p.typ === "grammatik") return `<ol class="kalist">${p.items.map((it, j) => { const g = gap(it.q); return `<li>${g[0]}${inp(`k${p.i}_${j}`)}${g.slice(1).join(" ___ ")}</li>`; }).join("")}</ol>`;
    if (p.typ === "saetze") return `<ol class="kalist">${p.items.map((it, j) => `<li><span>${esc(it.q)}</span>${inp(`k${p.i}_${j}`)}</li>`).join("")}</ol>`;
    if (p.typ === "hoeren") return `<div class="row"><button class="btn ghost small" id="kaPlay">▶ Anhören</button><span class="muted small" id="kaPlays">Du darfst den Satz dreimal hören.</span></div>${inp(`k${p.i}_0`)}`;
    if (p.typ === "schreiben") return `<p class="muted small">Wird nicht bewertet. Wörter: ${p.items[0].words.map(c => `<b>${esc(tileTarget(c.en))}</b>`).join(", ")}</p><textarea class="kain kawrite" id="k${p.i}_0" rows="4"></textarea><div id="kaSelf"></div>`;
  };
  parts.forEach((p, i) => p.i = i);
  const last = (L().mocks || []).slice(-1)[0];
  getApp().replaceChildren(h(`<div class="kasheet">
    <div class="kahead"><div><p class="eyebrow">Probe-Klassenarbeit</p><h1>${esc(e.units.join(", "))}</h1>
      <p class="muted small">${max} Punkte · ${v.minuten} Minuten${last ? ` · letztes Mal ${last.sum} von ${last.max}` : ""}</p></div>
      <div class="kaclock"><b id="kaTime">${kaFmt(KA.left)}</b><button class="link" id="kaT">Uhr starten</button></div></div>
    <div class="kaguess"><label for="kaEst">Schätze vorher: Wie viele Punkte schaffst du?</label><input type="range" id="kaEst" min="0" max="${max}" value="${Math.round(max * .7)}"><b id="kaEstV"></b></div>
    ${parts.map(p => `<section class="katask"><div><h2>${p.i + 1}. ${esc(p.titel)}</h2>${body(p)}</div><div class="kapts"><span class="kagot" id="kp${p.i}"></span>${kaMax(p) ? `/ ${kaMax(p)}` : "Selbst-<br>check"}</div></section>`).join("")}
    <div class="row kaend"><button class="link" id="kaQuit">Abbrechen</button><button class="btn" id="kaGo">Abgeben</button></div>
    <div id="kaRes"></div></div>`));
  scrollTo(0, 0);
  const est = $("#kaEst"); est.oninput = () => $("#kaEstV").textContent = `${est.value} von ${max}`; est.oninput();
  $("#kaT").onclick = kaClock;
  $("#kaQuit").onclick = () => { kaStop(); renderHome(); };
  $("#kaGo").onclick = kaGrade;
  if ($("#kaPlay")) $("#kaPlay").onclick = () => {
    if (KA.plays >= 3) return; KA.plays++; say(parts.find(p => p.typ === "hoeren").items[0].sol);
    $("#kaPlays").textContent = KA.plays < 3 ? `Noch ${3 - KA.plays}× hören.` : "Nicht mehr hörbar.";
  };
}
function kaFmt(s) { return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }
function kaStop() { if (KA && KA.timer) { clearInterval(KA.timer); KA.timer = null; } }
function kaClock() {
  if (KA.timer) { kaStop(); $("#kaT").textContent = "Weiter"; return; }
  $("#kaT").textContent = "Pause";
  KA.timer = setInterval(() => { if (!$("#kaTime")) return kaStop(); KA.left = Math.max(0, KA.left - 1); $("#kaTime").textContent = kaFmt(KA.left); if (!KA.left) { kaStop(); kaGrade(); } }, 1000);
}
// Klassenarbeit: nur ganz richtig zählt. Ein Tippfehler kostet den Punkt, wird aber als Rechtschreibfehler benannt.
function kaOk(input, sol) { const r = String(sol).split("|").map(s => check(input, s)); return r.includes("good") ? "good" : r.includes("near") ? "near" : "bad"; }
function kaMark(el, res, sol, why) {
  el.disabled = true;
  if (res === "good") { el.classList.add("kaok"); return; }
  el.classList.add("kabad");
  el.insertAdjacentHTML("afterend", `<span class="kafix">${esc(String(sol).split("|")[0])}${res === "near" ? " <small>(Rechtschreibung)</small>" : ""}</span>${why && res !== "near" ? `<span class="kawhy">${esc(why)}</span>` : ""}`);
}
function kaGrade() {
  if (!KA || KA.done) return; KA.done = true; kaStop();
  let sum = 0; const wrongCards = [], wrongTopics = new Set(), list = [];
  KA.parts.forEach(p => {
    let got = 0;
    p.items.forEach((it, j) => {
      const el = $(`#k${p.i}_${j}`); if (!el) return;
      if (p.typ === "schreiben") {
        el.disabled = true;
        $("#kaSelf").innerHTML = `<div class="kamodel"><b>So könnte es aussehen:</b>${it.words.filter(c => c.ex && !/^formen:/i.test(c.ex)).map(c => `<br>${esc(c.ex)}`).join("") || " (keine Beispielsätze)"}</div>
          <div class="kaself"><label><input type="checkbox"> Ich habe drei Sätze geschrieben.</label><label><input type="checkbox"> Ich habe die Wörter richtig geschrieben.</label><label><input type="checkbox"> Ich habe die Grammatik aus der Arbeit benutzt.</label></div>`;
        return;
      }
      if (p.typ === "hoeren") {
        const want = gnorm(it.sol).split(" "), have = gnorm(el.value).split(" "), wrong = want.filter((w, k) => have[k] !== w).length + Math.max(0, have.length - want.length);
        got = Math.max(0, p.punkte - wrong); kaMark(el, wrong ? "bad" : "good", it.sol); if (wrong) { list.push(it.sol); }
        return;
      }
      const res = p.typ === "zuordnen" ? (el.value === it.sol ? "good" : "bad") : kaOk(el.value, it.sol);
      if (res === "good") got += p.punkte;
      else {
        if (it.card) wrongCards.push(it.card);
        if (it.topic) wrongTopics.add(it.topic);
        list.push(it.card ? `${tileTarget(it.card.en)} = ${it.card.de}` : /___/.test(it.q) ? it.q.replace("___", String(it.sol).split("|")[0]) : String(it.sol).split("|")[0]);
      }
      kaMark(el, res, p.typ === "zuordnen" ? it.sol : it.sol, it.why);
    });
    sum += got; if (kaMax(p)) $(`#kp${p.i}`).textContent = got;
  });
  // Fehler gehen in den Kasten: Wörter gelten nicht mehr als sicher, Grammatikthemen werden fällig.
  wrongCards.forEach(c => { c.xok = 0; });
  const st = gStore(); wrongTopics.forEach(t => { if (st[t.id] && st[t.id].box) st[t.id].due = Date.now(); });
  const l = L(), est = +$("#kaEst").value, last = (l.mocks || []).slice(-1)[0];
  l.mocks = [...(l.mocks || []), { at: Date.now(), sum, max: KA.max, est }].slice(-10);
  l.mockFix = wrongCards.map(c => c.id);
  save();
  const bar = (label, v, m) => `<div><span>${label}</span><i style="width:${Math.max(2, v / m * 100)}%"></i><span>${v} / ${m}</span></div>`;
  $("#kaRes").innerHTML = `<section class="panel karesult"><h2 class="kabig">Diesmal ${sum} von ${KA.max} Punkten</h2>
    <p>${sum > est ? "Besser als geschätzt. Du kannst mehr, als du dachtest." : sum === est ? "Genau so, wie du geschätzt hast." : "Weniger als geschätzt. Gut, dass du es jetzt weißt und nicht erst in der Arbeit."}</p>
    <div class="kacmp">${bar("Diesmal", sum, KA.max)}${bar("Geschätzt", est, KA.max)}${last ? bar("Letztes Mal", last.sum, last.max) : ""}</div>
    ${list.length ? `<p><b>Das übst du jetzt (${list.length}):</b></p><ul>${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "<p><b>Keine Fehler.</b></p>"}
    ${wrongTopics.size ? `<p class="muted small">Grammatik zum Wiederholen: ${[...wrongTopics].map(t => esc(t.t)).join(", ")}. ${[...wrongTopics].some(t => st[t.id] && st[t.id].box) ? "Kommt in deiner nächsten Runde dran." : "Übe sie im Grammatik-Bereich."}</p>` : ""}
    <div class="row">${wrongCards.length ? `<button class="btn" id="kaFix">Diese Wörter üben</button>` : ""}<button class="btn ghost" id="kaHome">Fertig</button></div></section>`;
  if ($("#kaFix")) $("#kaFix").onclick = () => startRound(MOCK);
  $("#kaHome").onclick = () => renderHome();
  $("#kaRes").scrollIntoView({ behavior: "smooth", block: "start" });
}

return { renderMockPaper, kaGramHtml, kaGramBind };
};
