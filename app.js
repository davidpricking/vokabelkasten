(() => {
"use strict";

// ---------- Fehlerprotokoll: bleibt nur auf diesem Gerät, ohne Namen und ohne Wörter ----------
// Die letzten 20 Fehler mit Zeit, Meldung und Stelle im Code. Eltern können es in den Einstellungen kopieren und weitergeben.
const ERR_KEY = "vokabelkasten.fehler";
function logError(msg, src) {
  try {
    const list = JSON.parse(localStorage.getItem(ERR_KEY) || "[]");
    const m = String(msg || "Unbekannter Fehler").slice(0, 160), w = String(src || "").replace(/^.*\//, "").slice(0, 60);
    const last = list[list.length - 1];
    if (last && last.m === m && last.w === w) last.n = (last.n || 1) + 1;   // gleicher Fehler hintereinander: nur zählen
    else list.push({ t: new Date().toISOString().slice(0, 16), m, w });
    localStorage.setItem(ERR_KEY, JSON.stringify(list.slice(-20)));
  } catch (e) {}
}
window.addEventListener("error", e => { if (e && e.message) logError(e.message, `${e.filename || ""}:${e.lineno || 0}`); });
window.addEventListener("unhandledrejection", e => { const r = e && e.reason; logError(r && r.message ? r.message : r, r && r.stack ? String(r.stack).split("\n")[1] : ""); });
function errList() { try { return JSON.parse(localStorage.getItem(ERR_KEY) || "[]"); } catch (e) { return []; } }

// ---------- Einstellungen des Kastens ----------
// Lernlogik (FSRS, Fächer, Fälligkeit) liegt in lernlogik.js, mit Unit-Tests in tests/einheit.mjs.
const LERN = window.LERN;
const DAY = LERN.DAY;
const INTERVAL = LERN.INTERVAL;                          // Grammatik-Kasten: Tage bis zur nächsten Abfrage, je Fach
// Vokabeln: FSRS rechnet für jedes Wort einzeln, wann es wiederkommt. Das Fach zeigt grob, wie weit der Abstand schon ist.
const FACH_MAX = LERN.FACH_MAX;                          // Abstand in Tagen bis einschließlich dieses Fachs
const FACH_LABEL = ["neu", "1–2 Tage", "3–5 Tage", "1 Woche", "2–3 Wochen", "1 Monat", "2–4 Monate", "½ Jahr"];
const FACH_IN = ["", "morgen", "in 2 Tagen", "in 4 Tagen", "in 8 Tagen", "in 16 Tagen", "in 1 Monat", "in ½ Jahr"];
const VERB_DUE = 15, VERB_NEW = 5, VERB_NEW_MAX = 10;  // Verben: Zusatz-Kasten mit eigenem Limit, das mit dem Kind mitwächst
const DUE_SHOW = 30;                                   // höchstens so viele Wiederholungen pro Tag, der Rest wartet unsichtbar
const NEW_GATE = 20;                                   // neue Wörter nur, solange weniger Wiederholungen offen sind
const DAY_BUDGET = 15 * 60;                            // nach 15 Minuten Übungszeit kommen heute keine neuen Wörter mehr
const ROUND_SIZE = 10, ROUND_NEW = 5;
// Jede Sprache ist ein eigener Kasten mit eigenem Speicher (Wörter, Fortschritt, Album, Welt). Gemeinsam ist nur der Lern-Code.
const KEY = "vokabelkasten.v1";            // alter gemeinsamer Stand aller Sprachen: wird nur noch gelesen und bleibt als Sicherung liegen
const HUB_KEY = "vokabelkasten.sprachen";  // Liste der Sprachen auf diesem Gerät, für die Startkacheln
const langKey = id => "vokabelkasten.sprache." + id;
// Fortschritt und Motivation: Beim Aufteilen eines alten gemeinsamen Stands bleibt das bei Englisch, die anderen Sprachen fangen hier neu an.
const PROGRESS_KEYS = ["xp", "badges", "stickers", "packQ", "marks", "packDay", "albumOpen", "albumNew", "albumLast", "pageDone", "dry", "welt", "log", "streak", "lastDay", "duels", "pauseNote"];
// Einstellungen, die eine neu angelegte Sprache von einer vorhandenen übernimmt
const SHARED_KEYS = ["name", "onboarded", "newPerDay", "aiHelp", "bot", "speechMode", "goal", "sound", "input", "duelOther"];

const SAMPLE_UNIT = "Beispiel: Unit 1 – At school";
const SAMPLE = [
  ["school", "Schule", "I go to school by bus."], ["teacher", "Lehrer, Lehrerin", "Our teacher is nice."],
  ["classroom", "Klassenzimmer"], ["pencil case", "Federmäppchen", "My pencil case is blue."], ["ruler", "Lineal"],
  ["rubber", "Radiergummi"], ["exercise book", "Heft"], ["board", "Tafel"], ["friend", "Freund, Freundin", "Tom is my best friend."],
  ["to be late", "zu spät sein", "Sorry, I'm late!"], ["break", "Pause"], ["timetable", "Stundenplan"], ["homework", "Hausaufgaben"],
  ["Monday", "Montag"], ["favourite", "Lieblings-", "My favourite subject is English."], ["subject", "Schulfach"],
  ["to read", "lesen"], ["to write", "schreiben"], ["bag", "Tasche"], ["Welcome!", "Willkommen!"]
];

const LANG_PRESETS = [
  { name: "Englisch", code: "en-GB", flag: "🇬🇧" }, { name: "Französisch", code: "fr-FR", flag: "🇫🇷" },
  { name: "Spanisch", code: "es-ES", flag: "🇪🇸" }, { name: "Latein", code: "", flag: "🏛️" },
  { name: "Italienisch", code: "it-IT", flag: "🇮🇹" }, { name: "Russisch", code: "ru-RU", flag: "🇷🇺" },
  { name: "Niederländisch", code: "nl-NL", flag: "🇳🇱" }, { name: "Türkisch", code: "tr-TR", flag: "🇹🇷" }
];
// Fahne der Sprache; eigene Sprachen bekommen ihre ersten zwei Buchstaben.
function flagOf(l) {
  if (l.kind === "verbs") return "🔁";
  const p = LANG_PRESETS.find(x => x.name === l.name);
  return p ? p.flag : `<span class="abbr">${esc(l.name.slice(0, 2))}</span>`;
}

// Tags: kleine Stichwörter wie #tiere oder #verb, nach denen man gezielt üben kann.
// Jedes Wort bekommt genau ein Thema und höchstens eine Wortart.
const WB = "wordbank-";                                 // Tags der Wordbanks aus dem Buch (Camden Town 6)
const THEME_TAGS = ["familie", "schule", "zuhause", "essen", "kleidung", "körper", "gesundheit", "gefühle", "freizeit", "sport", "tiere", "natur", "wetter", "stadt", "fortbewegung", "reisen", "einkaufen", "beruf", "zeit", "zahlen", "farben", "feste", "redemittel", "allgemein"];
const GRAM_TAGS = ["nomen", "verb", "unregelmäßiges-verb", "adjektiv", "adverb", "präposition", "pronomen", "fragewort", "redewendung"];
const BASE_TAGS = [...THEME_TAGS, ...GRAM_TAGS];
function normTag(t) { return String(t).toLowerCase().replace(/^#+/, "").replace(/[^\p{L}\d-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 24); }
function tagCounts() { const n = {}; cardsL().forEach(c => (c.tags || []).forEach(t => n[t] = (n[t] || 0) + 1)); return n; }
// Die Tag-Liste für den Auftrag: alle schon benutzten (häufigste zuerst, höchstens 80), dann die Grundliste.
function tagListForPrompt() {
  const n = tagCounts(), used = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 80);
  return [...new Set([...used, ...BASE_TAGS])];
}
// Wortangaben für den Auftrag (bisher nur Französisch); Bedeutung der Kürzel steht in wortangaben.js
function waPrompt() {
  if (/^en/.test(L().code || "")) return `
Wortangaben: Hänge an jede Zeile ein letztes Feld mit @ an, darin kurze Kürzel mit Leerzeichen getrennt. Nur diese Kürzel:
- Wortart, genau eine: n (Nomen) v (Verb) adj adv prep pron konj art (Begleiter wie some, any, much) zahl expr (Wendung, Satz) name (Eigenname)
- Nomen: uncount (nicht zählbar, z. B. homework, information); plonly (nur Plural, z. B. scissors); pl=… nur bei unregelmäßigem Plural (pl=children); an oder a nur, wenn der Artikel nicht zum Anfangsbuchstaben passt (an hour, a uniform); genau eine Sachgruppe: person tier essen ort ding fach zeit hobby körper kleidung abstrakt
- Verb: irr (unregelmäßig) mit past=… pp=… (past=went pp=gone); dbl (Endbuchstabe verdoppelt: stop → stopped); state (Zustandsverb wie like, know, want); modal (can, must …); sth oder sb, wenn das Buch sie nennt
- Adjektiv: comp=er (taller) oder comp=more (more interesting) oder comp=none (nicht steigerbar, z. B. first) oder comp=better,best (unregelmäßig); adv=… nur wenn das Adverb nicht auf -ly endet (adv=well)
- Leerzeichen in einem Wert schreibst du als _.
Beispiele: house ; Haus ; ; #zuhause ; @n ort   |   to go ; gehen ; ; #allgemein ; @v irr past=went pp=gone   |   big ; groß ; ; #allgemein ; @adj comp=er
Wenn du dir bei einer Angabe nicht sicher bist, lass sie weg.`;
  if (!/^fr/.test(L().code || "")) return "";
  return `
Wortangaben: Hänge an jede Zeile ein letztes Feld mit @ an, darin kurze Kürzel mit Leerzeichen getrennt. Nur diese Kürzel:
- Wortart, genau eine: n (Nomen) v (Verb) adj adv prep pron konj art (Begleiter) zahl expr (Wendung, Satz) name (Eigenname ohne Artikel)
- Nomen: m oder f oder mf (beides möglich); pl=… nur wenn der Plural nicht auf -s endet (pl=animaux); plonly (nur Plural, z. B. les vacances); menge (nicht zählbar, mit du/de la, z. B. le pain); h-asp (h aspiré, z. B. le hip-hop); eigen (Eigenname mit Artikel, z. B. la France); genau eine Sachgruppe: person tier essen ort ding fach zeit hobby körper kleidung abstrakt
- Verb: Gruppe er oder ir oder re oder irr (unregelmäßig); être (passé composé mit être); refl (reflexiv); pp=… nur bei unregelmäßigem Partizip (pp=fait); Schreibbesonderheit ge (manger) ç (commencer) è (acheter) ll (appeler) é-è (préférer); Ergänzungen, wenn das Buch sie nennt: qc qn à-qn à-qc de-qn de-qc inf à-inf de-inf
- Adjektiv: fem=… wenn die weibliche Form nicht einfach +e ist oder anders geschrieben wird (fem=bonne); pl=… wenn nicht +s; avant (steht vor dem Nomen, z. B. petit); inv (unveränderlich, z. B. super)
- Leerzeichen in einem Wert schreibst du als _ (pl=pommes_de_terre).
Beispiele: la ville ; die Stadt ; ; #stadt ; @n f ort   |   venir ; kommen ; ; #allgemein ; @v irr être pp=venu   |   bon/bonne ; gut ; ; #allgemein ; @adj fem=bonne avant
Wenn du dir bei einer Angabe nicht sicher bist, lass sie weg.`;
}
function photoPrompt() {
  const n = L().name;
  return `Im Anhang ist eine Vokabelliste aus einem ${n}-Schulbuch (ein oder mehrere Fotos, PDF oder Datei). Schreib alle Vokabeln als Liste, eine Vokabel pro Zeile, in diesem Format:
${n.toLowerCase()} ; deutsch ; Beispielsatz ; #tag #tag${waPrompt() ? " ; @angaben" : ""}

Regeln:
- Lies alle Bilder bzw. Seiten vollständig, in der Reihenfolge der Vorlage. Lass kein Wort aus und erfinde keins dazu.
- Übernimm den Beispielsatz auf ${n}, wenn einer dasteht. Sonst lass das Feld leer, aber behalte das Semikolon: ${n.toLowerCase()} ; deutsch ; ; #tag
- Lass Lautschrift und Seitenzahlen weg. Mehrere deutsche Bedeutungen trennst du mit Komma.
- Units: Vor die Wörter jeder Unit (Lektion, Unité, Kapitel) kommt eine eigene Zeile mit # und Leerzeichen davor, z. B. # Unit 2. Beginnt in der Vorlage eine neue Unit, schreib wieder so eine Zeile. Steht keine Unit da, lass die Zeile weg.
- Abschnitte: Ist eine Unit in Abschnitte geteilt (z. B. Part A, Station 1, Teil B), schreib vor deren Wörter eine Zeile mit ## und dem kurzen Namen, z. B. ## A
- Tags: Ein Tag ist ein kleingeschriebenes deutsches Wort mit # davor, ohne Leerzeichen. Jede Vokabel bekommt genau einen Themen-Tag und, wenn es passt, einen Wortart-Tag, z. B. #tiere #nomen.
- Themen-Tags: ${[...new Set([...tagListForPrompt().filter(t => !GRAM_TAGS.includes(t)), ...THEME_TAGS])].map(t => "#" + t).join(" ")}
- Wortart-Tags: ${GRAM_TAGS.map(t => "#" + t).join(" ")}
- Wenn in der Vorlage schon Themen oder Kategorien stehen, nimm den passenden Themen-Tag dafür.
- Passt kein Thema, nimm #allgemein. Erfinde keine neuen Tags.${waPrompt()}
- Schluss: Schreib als letzte Zeile !!! FERTIG und die Anzahl aller Vokabelzeilen, z. B. !!! FERTIG 54
- Wird die Antwort zu lang, hör nach einer ganzen Zeile auf und schreib als letzte Zeile !!! WEITER. Wenn ich dann „weiter“ schreibe, machst du genau dort weiter, wieder als Codeblock, mit der Zeile # für die laufende Unit am Anfang.
Gib nur die Liste als Codeblock aus, ohne weiteren Text. Wenn du Dateien erstellen kannst, biete dieselbe Liste zusätzlich als .txt-Datei zum Herunterladen an.`;
}

const BOTS = {
  chatgpt: { name: "ChatGPT", url: q => "https://chatgpt.com/?q=" + encodeURIComponent(q) },
  claude:  { name: "Claude",  url: q => "https://claude.ai/new?q=" + encodeURIComponent(q) },
  gemini:  { name: "Gemini",  url: () => "https://gemini.google.com/app", copyFirst: true }
};

// ---------- Speicher (nur auf diesem Gerät) ----------
function today() { return LERN.dayStart(Date.now()); }
function defaults() {
  return {
    name: "", onboarded: false, langs: [], cur: null, cards: [], log: {}, gram: {},
    streak: 0, lastDay: 0, newPerDay: 10, aiHelp: false, bot: "chatgpt", speechMode: "say",
    goal: 20, sound: true, input: "tiles", xp: 0, badges: {},
    stickers: {}, packQ: [], marks: 0, packDay: "", welt: {}
  };
}
// Ältere Stände ohne Sprachen werden zu einem Kasten "Englisch".
function migrate(s) {
  s = Object.assign(defaults(), s);
  if (!s.langs.length && s.cards.length) {
    s.langs = [{ id: "en", name: "Englisch", code: "en-GB", dir: s.dir || "de-en", newDay: s.newDay || 0, newCount: s.newCount || 0 }];
    s.cards.forEach(c => c.lang = "en"); s.cur = "en";
  }
  if (s.langs.length && !s.langs.some(l => l.id === s.cur)) s.cur = s.langs[0].id;
  // Ältere Sprachen ohne Sprachcode bekommen ihn nach dem Namen (sonst fehlen Aussprache, Fehlerfallen und die Verben-Karte)
  s.langs.forEach(l => { if (s.cards.some(c => c.lang === l.id && c.book)) dropSample(s, l); });
  if (!s.backupAt) s.backupAt = Date.now();
  s.langs.forEach(l => { if (!l.code && !l.kind) { const p = LANG_PRESETS.find(x => x.name.toLowerCase() === String(l.name).trim().toLowerCase()); if (p && p.code) l.code = p.code; } });
  // Schema 3 (Hilfe nach Fehlern): höchstes erreichtes Fach merken. Bei alten Ständen ist das jetzige Fach die beste Schätzung.
  if (!(s.schema >= 3)) s.cards.forEach(c => { if (c.level > 0 && !(c.top >= c.level)) c.top = c.level; });
  return s;
}
// Die Beispiel-Unit ist nur zum Ausprobieren da. Sobald echte Buch-Wörter da sind, fliegt sie raus.
function dropSample(s, l) {
  if (!s.cards.some(c => c.lang === l.id && c.unit === SAMPLE_UNIT)) return;
  s.cards = s.cards.filter(c => !(c.lang === l.id && c.unit === SAMPLE_UNIT));
  ["paused", "off", "fat", "skip"].forEach(k => { if (l[k]) l[k] = l[k].filter(u => u !== SAMPLE_UNIT); });
  if (l.upto) delete l.upto[SAMPLE_UNIT];
  if (l.pos && l.pos.u === SAMPLE_UNIT) delete l.pos;
}
let S = null, LANG_ID = null, HUB = null;   // S = Stand der geöffneten Sprache, LANG_ID = ihr Speicherplatz
function storeLoad(id) {
  try { const s = JSON.parse(localStorage.getItem(langKey(id))); if (s && Array.isArray(s.cards)) return migrate(s); } catch (e) {}
  return null;
}
function save() {
  if (!S || !LANG_ID) return;
  S.schema = SPEICHER.SCHEMA;
  try { localStorage.setItem(langKey(LANG_ID), JSON.stringify(S)); saveWarn(false); } catch (e) { saveWarn(true); }
  if (HUB && HUB.name !== S.name) { HUB.name = S.name; hubSave(); }
}
// Speichern fehlgeschlagen (meist: Speicher des Browsers voll). Nicht still weiterlernen lassen,
// sondern ein Band oben zeigen, das bleibt, bis das Speichern wieder klappt, mit Knopf zum Sichern als Datei.
function saveWarn(on) {
  let b = document.getElementById("saveWarn");
  if (!on) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement("div"); b.id = "saveWarn"; b.className = "savewarn"; b.setAttribute("role", "alert");
  b.innerHTML = `<b>Speichern klappt gerade nicht.</b> Der Speicher auf diesem Gerät ist vielleicht voll. Sichere deinen Lernstand jetzt als Datei, damit nichts verloren geht. <button class="btn small" type="button">Jetzt sichern</button>`;
  b.querySelector("button").onclick = () => exportBackup();
  document.body.prepend(b);
}
function hubSave() { try { localStorage.setItem(HUB_KEY, JSON.stringify(HUB)); } catch (e) {} }
function hubApp(l) { return { id: l.id, name: l.name, code: l.code || "" }; }
// Teilt einen gemeinsamen Stand (alter Speicher oder alte Sicherungsdatei) in einen Stand je Sprache.
// Wörter, Fächer und Grammatik gehen genau zu ihrer Sprache, der Verben-Kasten zu Englisch.
// Punkte, Level, Abzeichen, Serie, Tagesprotokoll, Album und Welt bleiben bei Englisch. Französisch bekommt die Paris-Sticker mit.
function splitState(old) {
  const s = migrate(JSON.parse(JSON.stringify(old)));
  const real = s.langs.filter(l => l.kind !== "verbs"), verbs = s.langs.filter(l => l.kind === "verbs");
  if (!real.length) return [];
  const home = (real.find(l => /^en/.test(l.code || "")) || real.find(l => /^englisch/i.test(l.name)) || real[0]).id;
  const fresh = defaults(), paris = new Set(window.SPRACHEN.fr.album.flatMap(p => p.st.map(x => x[0])));
  return real.map(l => {
    const mine = [l, ...(l.id === home ? verbs : [])], ids = new Set(mine.map(x => x.id));
    const t = JSON.parse(JSON.stringify(s));
    const byId = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ids.has(k)));
    const byPre = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ids.has(k.split("|")[0])));
    t.langs = mine; t.cur = l.id; t.cards = s.cards.filter(c => ids.has(c.lang));
    t.gram = byId(s.gram); t.miles = byId(s.miles); t.gcat = byId(s.gcat); t.records = byPre(s.records); t.sprintSel = byPre(s.sprintSel);
    const cid = new Set(t.cards.map(c => c.id)); t.monsters = Object.fromEntries(Object.entries(s.monsters || {}).filter(([k]) => cid.has(k)));
    if (l.id !== home) {
      PROGRESS_KEYS.forEach(k => { if (k in fresh) t[k] = JSON.parse(JSON.stringify(fresh[k])); else delete t[k]; });
      if (/^fr/i.test(l.code || "") || /^franz/i.test(l.name)) {
        t.stickers = Object.fromEntries(Object.entries(s.stickers || {}).filter(([k]) => paris.has(k)));
        if (s.pageDone && s.pageDone.paris) t.pageDone = { paris: 1 };
      }
    }
    return { app: hubApp(l), s: t };
  });
}
// Schreibt die aufgeteilten Stände und trägt die Sprachen in die Liste ein. Klappt das Schreiben nicht, bleibt alles wie vorher.
function writeParts(parts) {
  try { parts.forEach(p => localStorage.setItem(langKey(p.app.id), JSON.stringify(p.s))); }
  catch (e) { return false; }
  parts.forEach(p => { HUB.apps = HUB.apps.filter(a => a.id !== p.app.id); HUB.apps.push(p.app); if (!HUB.name && p.s.name) HUB.name = p.s.name; });
  hubSave(); return true;
}
function initHub() {
  try { const h = JSON.parse(localStorage.getItem(HUB_KEY)); if (h && Array.isArray(h.apps)) { HUB = h; return true; } } catch (e) {}
  HUB = { apps: [], name: "" };
  let old = null; try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (old && Array.isArray(old.cards) && !writeParts(splitState(old))) return false;
  hubSave(); return true;
}
function L() { return S.langs.find(l => l.id === S.cur) || S.langs[0]; }
// Alle Karten der Sprache, auch aus ausgeschalteten Units (L().off). Die Fächer bleiben dabei gespeichert.
function cardsAll() { return S.cards.filter(c => c.lang === S.cur); }
// Karten im Kasten: ausgeschaltete Units fehlen überall (Fächer, Wiederholungen, neue Wörter),
// in Units auf „nur fett“ (L().fat) fehlen die nicht fett gedruckten Wörter. Ihre Fächer bleiben gespeichert.
function hidden(c, off, fat) { return off.includes(c.unit) || (c.nf && !c.inc && fat.includes(c.unit)); }   // c.inc: nicht fettes Wort einzeln dazugenommen
function cardsL() { const l = L(), off = l.off || [], fat = l.fat || []; return off.length || fat.length ? cardsAll().filter(c => !hidden(c, off, fat)) : cardsAll(); }
function lname0() { if (L().kind !== "verbs") return L().name; const hm = S.langs.find(l => l.id === verbHome()); return hm ? hm.name : "Englisch"; }   // Anzeigename der Sprache beim Abfragen
function isEn() { return /^en/.test(L().code); }
function canHear() { return canSpeak && !!L().code; }
function addLang(name, code, withSample, id = uid()) {
  S.langs.push({ id, name, code: code || "", dir: "de-en", newDay: 0, newCount: 0 });
  S.cur = id;
  if (withSample && name === "Englisch" && !S.cards.some(c => c.unit === SAMPLE_UNIT))
    SAMPLE.forEach(([en, de, ex]) => S.cards.push({ id: uid(), en, de, ex: ex || "", unit: SAMPLE_UNIT, lang: id, level: 0, due: 0 }));
  save(); return id;
}

// ---------- Hilfsfunktionen ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const app = $("#app");
function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content; }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function uid() { return Math.random().toString(36).slice(2, 10); }
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
}

function norm(s) {
  return String(s).toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+[-–—]\s+|\s*[–—]\s*/g, " ").replace(/[.!?]+$/, "").replace(/\s+/g, " ").trim();
}
// Komma, Schrägstrich, Semikolon trennen gleichwertige Antworten (can't, cannot). Nicht bei Sätzen: „Hello, I'm ...“ heißt nicht „hello“.
function alts(s) { return String(s).split(/\s*[,/;]\s*/).map(norm).filter(Boolean); }
function altsCheck(s) { return /[?!.…]/.test(String(s).replace(/\([^)]*\)/g, "")) ? [] : alts(s); }
function variants(a) { if (!isEn()) return [a]; return a.startsWith("to ") ? [a, a.slice(3)] : [a, "to " + a]; }
function plainAcc(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿¡]/g, "").trim(); }
function lev(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
// Für Sätze: Satzzeichen, Gedankenstriche und Groß-/Kleinschreibung zählen nicht, Kurz- und Langform sind gleich (I'm = I am, don't = do not).
// 'd kann would oder had sein, 's nach Pronomen is oder has: beide Lesarten gelten.
const CONTR = [[/\bcan't\b/g, "can not"], [/\bcannot\b/g, "can not"], [/\bwon't\b/g, "will not"], [/\bshan't\b/g, "shall not"], [/\bain't\b/g, "am not"],
  [/n't\b/g, " not"], [/'m\b/g, " am"], [/'re\b/g, " are"], [/'ll\b/g, " will"], [/'ve\b/g, " have"], [/\blet's\b/g, "let us"]];
const S_PRON = /\b(he|she|it|that|what|where|who|there|here|how|when|why|this|everything|nothing|something)'s\b/g;
function canonKeys(s) {
  let t = String(s).toLowerCase().replace(/[’‘`´]/g, "'");
  CONTR.forEach(([r, w]) => t = t.replace(r, w));
  const out = [];
  [["is", "would"], ["has", "had"]].forEach(([sv, dv]) => {
    const u = t.replace(S_PRON, `$1 ${sv}`).replace(/\b(i|you|he|she|it|we|they|that|there|who)'d\b/g, `$1 ${dv}`)
      .replace(/[^\p{L}\d' ]+/gu, " ").replace(/'/g, "").replace(/\s+/g, " ").trim();
    out.push(u);
  });
  return [...new Set(out)];
}
// "good" | "near" (ein Tippfehler) | "bad"
function check(input, solution) {
  const x = norm(input); if (!x) return "bad";
  const options = [norm(solution), ...altsCheck(solution)];
  for (const o of options) if (variants(o).includes(x)) return "good";
  // Ganze Sätze und Wendungen: tolerant vergleichen (Kurzformen, Satzzeichen, Gedankenstrich)
  // Klammern im Buch: „Where's ...? (= Where is ...?)“ – mit und ohne Klammer und der Inhalt nach „=“ gelten
  const bare = String(solution).replace(/\([^)]*\)/g, " ").trim(), inner = [...String(solution).matchAll(/\(\s*=?\s*([^)]*)\)/g)].map(m => m[1]);
  const xk = canonKeys(input), ok = [solution, bare, ...inner, ...altsCheck(solution), ...altsCheck(bare)].filter(Boolean).flatMap(o => variants(norm(o)).flatMap(canonKeys));
  if (xk.some(k => k && ok.includes(k))) return "good";
  for (const o of options) for (const v of variants(o)) if (v.length >= 4 && lev(x, v) === 1 || plainAcc(v) === plainAcc(x) && v !== x) return "near";
  for (const k of xk) for (const o of ok) if (o.length >= 4 && lev(k, o) <= (o.length >= 20 ? 2 : 1)) return "near";
  return "bad";
}

// ---------- Kasten ----------
// Fällig, niedrigste Fächer zuerst, dann die am längsten wartenden
function dueCards() { const now = Date.now(); return cardsL().filter(c => LERN.isDue(c, now)).sort(LERN.dueOrder); }
// Tagesbudget: höchstens DUE_SHOW Wiederholungen am Tag; was darüber liegt, wartet unsichtbar auf morgen
// Jeder Kasten (Sprache, Verben) hat sein eigenes Limit, damit viele fällige Verben keine Englisch-Wörter verdrängen
function perLang(k) { const d = dayLog(); return (d[k] || (d[k] = {})); }
// Verben: normal 15 Wiederholungen; ist Englisch für heute erledigt, dürfen es bis zu 30 sein
function dueLeft() { return Math.max(0, (L().kind === "verbs" ? (englishDone() ? DUE_SHOW : VERB_DUE) : DUE_SHOW) - (perLang("revBy")[S.cur] || 0)); }
function englishDone() { const id = verbHome(); return !!id && withLang(id, () => todoCount() === 0); }
// Neue Verben pro Tag: startet bei 5. Wer gestern die neuen Verben gut konnte (ab 80 % beim ersten Versuch), bekommt 2 mehr, bis 10;
// unter 60 % geht es wieder 2 runter, nie unter 5. Mit „Noch 5 Verben“ (l.extra) kann man freiwillig mehr holen.
function verbNewLimit(l) { return l.vnew || VERB_NEW; }
function verbDayRoll(l) {
  const st = l.vstat; l.extra = 0;
  if (st && st.n >= 5) { const r = st.ok / st.n; l.vnew = r >= .8 ? Math.min(VERB_NEW_MAX, (l.vnew || VERB_NEW) + 2) : r < .6 ? Math.max(VERB_NEW, (l.vnew || VERB_NEW) - 2) : (l.vnew || VERB_NEW); }
  l.vstat = { ok: 0, n: 0 };
}
function dueToday() { return dueCards().slice(0, dueLeft()); }
// Neue Wörter nur, wenn kein Stau da ist und die 15 Minuten noch nicht um sind
function newAllowed() { const l = L(), extra = l.kind === "verbs" && l.extraDay === today(); return (dueCards().length < NEW_GATE || curNewCount() > 0) && (extra || dayLog().sec < DAY_BUDGET) ? newLeft() + oldQuota() : 0; }
function newLeft() { const l = L(); if (l.newDay !== today()) { l.newDay = today(); l.newCount = 0; if (l.kind === "verbs") verbDayRoll(l); }
  return Math.max(0, (l.kind === "verbs" ? verbNewLimit(l) + (l.extra || 0) : S.newPerDay) - l.newCount); }
function levelCounts() { const n = Array(8).fill(0); cardsL().forEach(c => { if (c.level || !isPaused(c)) n[c.level]++; }); return n; }
// ---------- FSRS: siehe lernlogik.js ----------
// Wann kommt die Karte wieder, in Worten
function whenText(card) {
  const n = Math.round((card.due - today()) / DAY);
  return n <= 1 ? "morgen" : n < 14 ? `in ${n} Tagen` : n < 60 ? `in ${Math.round(n / 7)} Wochen` : n < 330 ? `in ${Math.round(n / 30)} Monaten` : "in einem Jahr";
}
// Richtig: mindestens ein Fach weiter (leichte Wörter springen weiter). Fast: bleibt. Falsch: zwei Fächer zurück, kommt morgen.
function grade(card, result) {
  // Fach, Fälligkeit und FSRS-Werte: lernlogik.js (gradeCard). Hier nur Zähler und Tagebuch.
  const { wasNew } = LERN.gradeCard(card, result, Date.now(), today());
  // Alte Wörter (frühere Units) zählen bis zur Menge von „Altes nachholen“ zusätzlich, nicht gegen das Tageslimit der aktuellen Unit
  const pu0 = L().pos && L().pos.u, isOld = wasNew && L().kind !== "verbs" && pu0 && card.unit !== pu0, freeOld = isOld && oldQuota() > 0;
  if (wasNew) { newLeft(); if (!freeOld) L().newCount++; dayLog().learned++;
    if (L().kind === "verbs") { const v = L().vstat || (L().vstat = { ok: 0, n: 0 }); v.n++; if (result === "good") v.ok++; } const pu = L().pos && L().pos.u; if (pu && card.unit !== pu) { const ob = perLang("oldBy"); ob[S.cur] = (ob[S.cur] || 0) + 1; } } else { const dl = dayLog(), rb = perLang("revBy"); dl.rev = (dl.rev || 0) + 1; rb[S.cur] = (rb[S.cur] || 0) + 1; }
}
// Freies Üben, richtig: Wort bleibt im Fach, seine Wartezeit beginnt von vorn
function rest(card) { LERN.restCard(card, Date.now(), today()); }

// ---------- Übungstagebuch: pro Tag Übungszeit, Antworten und neue Wörter ----------
function dayKey(t = Date.now()) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function dayLog(k = dayKey()) { return S.log[k] || (S.log[k] = { sec: 0, ans: 0, right: 0, learned: 0, added: 0, gram: 0 }); }
function practiced(k) { const d = S.log[k]; return !!d && (d.ans > 0 || d.gram > 0 || d.sec >= 30); }
// Zählt aktive Zeit in einer Runde (Vokabeln oder Grammatik); Pausen über 60 Sekunden zählen nicht mit.
function tick() {
  const run = R || G || P, now = Date.now();
  if (run && run.last) dayLog().sec += Math.min(now - run.last, 60000) / 1000;
  if (run) run.last = now;
}
function shiftDay(k, n) { const [y, m, d] = k.split("-").map(Number); return dayKey(new Date(y, m - 1, d + n).getTime()); }
// Serie: Tage am Stück. Pro Woche (Mo–So) darf ein Tag ausfallen, ohne dass die Serie reißt (Pausentag).
// Ein Pausentag zählt nicht mit, zwei Pausentage hintereinander gibt es nicht.
function streakInfo() {
  let k = dayKey(), n = 0, prevPause = false;
  const pauses = new Set(), used = new Set();
  if (!practiced(k)) k = shiftDay(k, -1);
  for (let guard = 0; guard < 4000; guard++) {
    if (practiced(k)) { n++; prevPause = false; }
    else {
      const wk = weekStart(k);
      if (prevPause || used.has(wk) || !practiced(shiftDay(k, -1))) break;
      used.add(wk); pauses.add(k); prevPause = true;
    }
    k = shiftDay(k, -1);
  }
  return { n, pauses };
}
function liveStreak() { return streakInfo().n; }
function fmtMin(sec) {
  const m = Math.round(sec / 60);
  if (sec > 0 && m < 1) return "< 1 Min";
  return m >= 60 ? `${Math.floor(m / 60)} Std ${m % 60} Min` : `${m} Min`;
}

// ---------- Vorlesen und Spracheingabe ----------
const canSpeak = "speechSynthesis" in window;
// Grammatik-Kürzel in Klammern nicht vorlesen: „l'hôtel (m.)“, „acheter (qc)“, „rose (m./f. adj.)“, „poder (-ue-)“, „ver (irr.) (algo/a alguien)“
const GRAM_ABBR = /\s*\((?:\s*(?:m\.\/f\.|m\.|f\.|pl\.|adj\.|adv\.|inv\.|fam\.|qn\/qc|qc\/qn|qn|qc|sth|sb|\+ inf\.|\+ Name|irr\.|-[a-zñáéíóú]+-?|[a-zú]{1,2}-[a-zú]{1,2}|\+ (?:subj|ind)\.|\+ gerundio[^)]*|\+ Zahl|conj\.|lat\. am\.|argent\.|imperfecto de subjuntivo|contra [^)]*|hacer algo[^)]*|col\.|pron\.|\+ sust\.|\+ Zeitraum|\+ Nomen|vor [^)]*|Uhrzeit|(?:(?:a|de|en|con) )?(?:algo|alguien)\b[^)]*)\s*)+\)/g;
function spoken(text) { return String(text).replace(GRAM_ABBR, "").trim(); }
function say(text, lang = L().code) {
  if (!canSpeak || !lang) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(spoken(text)); u.lang = lang; u.rate = .9; speechSynthesis.speak(u); } catch (e) {}
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const LETTERS_EN = {
  ay: "a", eh: "a", be: "b", bee: "b", see: "c", sea: "c", si: "c", dee: "d", ee: "e", ef: "f", eff: "f", gee: "g", jee: "g",
  aitch: "h", age: "h", eye: "i", aye: "i", jay: "j", kay: "k", el: "l", ell: "l", em: "m", en: "n", oh: "o", owe: "o",
  pee: "p", pea: "p", queue: "q", cue: "q", are: "r", ar: "r", es: "s", ess: "s", tea: "t", tee: "t", you: "u", vee: "v",
  ex: "x", why: "y", zed: "z", zee: "z", hyphen: "-", dash: "-", space: " ", apostrophe: "'"
};
const LETTERS_DE = {
  be: "b", ce: "c", tse: "c", de: "d", ef: "f", ge: "g", ha: "h", jot: "j", ka: "k", el: "l", em: "m", en: "n", pe: "p",
  ku: "q", er: "r", es: "s", te: "t", vau: "v", we: "w", ix: "x", ypsilon: "y", zett: "z", eszett: "ß", "ä": "ä", "ö": "ö", "ü": "ü",
  leerzeichen: " ", bindestrich: "-"
};
// Macht aus "b e a u t i f u l" oder "bee e a you tea …" ein Wort. Klingt es nicht nach Buchstaben, bleibt der Text, wie er ist.
function spellToWord(text, lang) {
  const map = lang.startsWith("de") ? LETTERS_DE : lang.startsWith("en") ? LETTERS_EN : {};
  const toks = norm(text).replace(/[.,]/g, " ").split(/\s+/).filter(Boolean);
  let out = "", hits = 0;
  for (let i = 0; i < toks.length; i++) {
    let t = toks[i];
    if ((t === "double" || t === "doppel") && toks[i + 1]) {
      const nx = toks[i + 1];
      if (nx === "you" || nx === "u") { out += "w"; hits++; i++; continue; }
      const l = nx.length === 1 ? nx : map[nx];
      if (l) { out += l + l; hits++; i++; continue; }
    }
    if (t === "scharfes" && toks[i + 1] === "s") { out += "ß"; hits++; i++; continue; }
    if (t.length === 1 || /^[äöü]$/.test(t)) { out += t; hits++; continue; }
    if (map[t]) { out += map[t]; hits++; continue; }
    out += t;
  }
  return toks.length && hits / toks.length >= .6 ? out : norm(text);
}

// ---------- Unit-Pakete als Link ----------
function b64u(bytes) {
  let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64u(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/")); const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b;
}
// Ein Paket ist entweder eine Unit {n, l, c, w:[[wort, deutsch, beispiel]]}
// oder ein ganzes Buch {t, l, c, u:[{n, w}], p:[pausierte Units]}.
async function packCode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if ("CompressionStream" in window) {
    try {
      const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
      return "z" + b64u(new Uint8Array(buf));
    } catch (e) {}
  }
  return "j" + b64u(bytes);
}
function packRows(cards) {
  return cards.map(c => { const r = [c.en, c.de, c.ex || "", c.mn || 0, c.dx || 0, c.tags && c.tags.length ? c.tags : 0, c.part || 0, c.nf ? 1 : 0, c.imp || 0, c.wa || 0]; while (r.length > 2 && !r[r.length - 1]) r.pop(); return r; });
}
// Fallen: falsche, aber leicht verwechselbare Antworten für die Auswahl, {en: [...], de: [...]}.
function dxList(d) {
  if (!d || typeof d !== "object") return undefined;
  const l = a => (Array.isArray(a) ? a.map(String).filter(Boolean).slice(0, 6) : []);
  const out = { en: l(d.en), de: l(d.de) };
  return out.en.length || out.de.length ? out : undefined;
}
// Wie leicht lässt sich eine Antwort mit der richtigen verwechseln? Ähnliche Schreibweise, gemeinsame Wörter, gleiche Form.
function lookAlike(a, b) {
  const x = a.toLowerCase(), y = b.toLowerCase(), words = t => t.split(/[^a-zäöüß]+/).filter(w => w.length > 2 && !["the", "and", "...", "sth", "etw"].includes(w));
  const wb = new Set(words(y)); let sc = words(x).filter(w => wb.has(w)).length * 3;
  sc += 4 * (1 - lev(x, y) / Math.max(x.length, y.length, 1));
  if (x.slice(0, 2) === y.slice(0, 2)) sc += 1;
  for (const f of [t => t.startsWith("to "), t => t.includes("..."), t => /[?!]$/.test(t), t => t.includes(" ")]) if (f(x) === f(y)) sc += .7;
  return sc - Math.abs(x.length - y.length) / Math.max(x.length, y.length, 1);
}
// Davids Wunsch: Fallen sollen schwer zu durchschauen sein. Die Form darf nichts verraten:
// gleiche Wortart (Artikel, to, sich), gleich viele Bedeutungen, Klammern wie bei der Lösung, dazu dieselbe Unit.
const ART = /^(der|die|das|den|dem|des|ein|eine|einen|sich|to|the|a|an|le|la|les|l'|un|une|des|se|s'|el|los|las|unos|unas)\b\s*/i;
function headOf(t) { const m = ART.exec(String(t).trim()); return m ? m[1].toLowerCase().replace(/^(den|dem|des)$/, "der").replace(/^(eine|einen)$/, "ein") : ""; }
function kin(c, card, side) {
  const a = String(c[side]), b = String(card[side]); let sc = 0;
  const ha = headOf(a), hb = headOf(b), qs = side === "en" ? "de" : "en", qa = headOf(c[qs] || ""), qb = headOf(card[qs] || "");
  sc += ha === hb ? (hb ? 2.5 : 1) : -2;
  sc += qa === qb ? (qb ? 1.5 : .5) : -1.5;   // Wortart auch von der Frageseite (to … = Verb), damit kein Verb neben einem Nomen steht
  sc -= 2 * Math.abs(a.length - b.length) / Math.max(a.length, b.length, 1);
  // Deutsch: Großschreibung verrät Nomen. Groß neben groß, klein neben klein.
  if (side === "de") { const big = t => /^\p{Lu}/u.test(t.replace(ART, "").replace(/^\(.*?\)\s*/, "")); sc += big(a) === big(b) ? 1 : -1.5; }
  const n = t => t.split(/[,;/]/).length;
  if (n(a) === n(b)) sc += .8;
  if (/\(/.test(a) === /\(/.test(b)) sc += .5;
  if (/\.\.\.|…/.test(a) === /\.\.\.|…/.test(b)) sc += .5;
  if (c.unit && c.unit === card.unit) sc += 1;
  if (c.part && c.part === card.part) sc += .5;
  return sc;
}
function choiceOpts(card, sol, dir, pool) {
  const side = dir === "de-en" ? "en" : "de", taken = new Set([norm(sol)]), out = [];
  const add = t => { const k = norm(t); if (t && !taken.has(k)) { taken.add(k); out.push(t); } };
  // Jedes Mal anders gemischt: ein bis drei eigene Fallen, der Rest zufällig aus den ähnlichsten Wörtern im Kasten.
  const cf = card.cf && S.cards.find(x => x.id === card.cf); if (cf) add(cf[side]);
  const own = shuffle([...(card.dx && card.dx[side] || [])]), mine = own.length ? 1 + Math.floor(Math.random() * Math.min(3, own.length)) : 0;
  own.slice(0, mine).forEach(add);
  // Wörter aus dem Kasten, die dasselbe bedeuten oder gleich geschrieben sind, wären auch richtig: die fallen weg.
  const bare = t => t.toLowerCase().replace(/[^a-zäöüß]/g, ""), qs = side === "en" ? "de" : "en";
  const parts = t => new Set(t.split(/[,/;]/).map(bare).filter(Boolean)), mean = parts(card[qs]), sb = bare(sol);
  const same = c => { const b = bare(c[side]); return [...parts(c[qs])].some(x => mean.has(x)) || (b.length > 2 && (b.includes(sb) || sb.includes(b))); };
  const near = shuffle(pool.filter(c => !same(c) && c[side] && !taken.has(norm(c[side]))).map(c => [c[side], lookAlike(c[side], sol) + kin(c, card, side)]).sort((a, b) => b[1] - a[1]).slice(0, 6));
  near.forEach(([t]) => out.length < 3 && add(t));
  own.slice(mine).forEach(t => out.length < 3 && add(t));
  return shuffle([sol, ...out.slice(0, 3)]);
}
// Eselsbrücken: [art, bild, text, verwechselt mit]; art ist "s" (Schreibweise), "b" (Bedeutung) oder "v" (Verwechslung).
function mnList(m) {
  if (!Array.isArray(m)) return undefined;
  const out = m.filter(x => Array.isArray(x) && "sbv".includes(x[0]) && x[2]).map(x => [x[0], String(x[1] || ""), String(x[2]), String(x[3] || "")]);
  return out.length ? out : undefined;
}
async function encodePack(name, cards) { return packCode({ n: name, l: L().name, c: L().code, w: packRows(cards) }); }
async function decodePack(code) {
  let bytes = unb64u(code.slice(1));
  if (code[0] === "z") bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  const rows = w => (w || []).filter(r => r && r[0] && r[1]).map(r => ({ en: String(r[0]), de: String(r[1]), ex: String(r[2] || ""), mn: mnList(r[3]), dx: dxList(r[4]), tags: Array.isArray(r[5]) ? r[5].map(normTag).filter(Boolean).slice(0, 5) : undefined, part: r[6] ? String(r[6]).slice(0, 8) : undefined, nf: r[7] ? 1 : undefined, imp: r[8] > 0 ? Math.min(100, +r[8] || 0) : undefined, wa: waClean(r[9]) || undefined }));
  const units = (Array.isArray(obj.u) ? obj.u.map(u => ({ name: String(u.n || "Unit"), rows: rows(u.w) })) : [{ name: String(obj.n || "Neue Unit"), rows: rows(obj.w) }])
    .filter(u => u.rows.length);
  return { title: String(obj.t || obj.n || ""), lang: String(obj.l || "Englisch"), code: String(obj.c ?? "en-GB"), units, isBook: Array.isArray(obj.u), paused: (obj.p || []).map(String) };
}
function appUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }

// ---------- Symbole ----------
const ICON = {
  speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5.5.3 1.6 1 2.7 2 3.2C11 8 11 5 12 2z" fill="#F08A24"/><path d="M12 13c.6 1.6 2 2.3 2 4a2 2 0 0 1-4 0c0-1.3.9-2.2 2-4z" fill="#FFD43B"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6"/></svg>'
};

// ---------- Erster Start: Name und Sprache ----------
function renderHome() {
  if (!S.onboarded) return renderWelcome();
  if (!S.langs.length) return goStart();
  if (L().kind === "verbs") { const id = verbHome(); if (id) { S.cur = id; save(); return renderVerbMenu(); } }   // nach einer Verben-Runde zurück ins Verben-Menü
  renderHomeView(); weltVorladen();
}
function renderWelcome() {
  app.replaceChildren(h(`
    <div class="welcome">
      <img src="icons/icon-192.png" alt="" width="72" height="72">
      <p class="eyebrow">Willkommen</p>
      <h1>Schön, dass du da bist!</h1>
      <form id="nameForm" class="panel">
        <label class="f">Wie heißt du?
          <input class="input" id="nameIn" autocomplete="given-name" maxlength="30" placeholder="Vorname oder Spitzname" value="${esc(S.name)}"></label>
        <button class="btn wide" type="submit">Weiter</button>
        <p class="muted small">Dein Name bleibt nur auf diesem Handy. Die App schickt ihn nirgendwohin.</p>
      </form>
      <button class="link" id="skip">Ohne Namen weiter</button>
    </div>`));
  const go = name => { S.name = name; S.onboarded = true; save(); renderHome(); };
  $("#nameForm").onsubmit = e => { e.preventDefault(); go($("#nameIn").value.trim().slice(0, 30)); };
  $("#skip").onclick = () => go("");
  setTimeout(() => $("#nameIn")?.focus(), 50);
}
// ---------- Startkacheln: erst die Sprache wählen, dann ist jede Sprache ein eigener Kasten ----------
function appInfo(a) {
  try { const s = JSON.parse(localStorage.getItem(langKey(a.id))); return s && Array.isArray(s.cards) ? s.cards.filter(c => c.lang === a.id).length : 0; } catch (e) { return 0; }
}
function renderStart() {
  S = null; LANG_ID = null;
  delete document.documentElement.dataset.lang;
  const have = HUB.apps, names = new Set(have.map(a => a.name.toLowerCase()));
  const tiles = [...have.map(a => ({ ...a, n: appInfo(a) })), ...LANG_PRESETS.slice(0, 3).filter(x => !names.has(x.name.toLowerCase())).map(x => ({ name: x.name, code: x.code, fresh: true }))];
  app.replaceChildren(h(`
    <div class="start">
      <div class="welcome" style="padding-top:8px"><p class="eyebrow">${HUB.name ? `Hallo, ${esc(HUB.name)}!` : "Vokabelkasten"}</p><h1>Was lernst du jetzt?</h1></div>
      <div class="starttiles">${tiles.map((t, i) => `<button class="starttile" data-t="${i}"><span class="flag">${flagOf(t)}</span><b>${esc(t.name)}</b>
        <span class="muted small">${t.fresh ? "Neu anfangen" : `${t.n} ${t.n === 1 ? "Wort" : "Wörter"}`}</span></button>`).join("")}</div>
      <button class="link" id="addLang" style="align-self:center">Andere Sprache …</button>
    </div>`));
  $$("[data-t]").forEach(b => b.onclick = () => { const t = tiles[+b.dataset.t]; t.fresh ? createApp(t.name, t.code) : openApp(t.id); });
  $("#addLang").onclick = renderAddLang;
  window.scrollTo(0, 0);
}
function openApp(id) {
  const s = storeLoad(id);
  if (!s) { toast("Diese Sprache ließ sich nicht öffnen."); return renderStart(); }
  S = s; LANG_ID = id;
  if (!S.langs.some(l => l.id === S.cur)) S.cur = id;
  useProfile(S.langs.find(l => l.id === id) || L());
  history.replaceState(null, "", location.pathname + location.search + "#l=" + encodeURIComponent(id));
  renderHome();
}
// Neue Sprache: eigener leerer Kasten, Name und Einstellungen kommen von einer vorhandenen Sprache
function createApp(name, code) {
  const ex = HUB.apps.find(a => a.name.toLowerCase() === name.toLowerCase());
  if (ex) return openApp(ex.id);
  const base = HUB.apps.map(a => storeLoad(a.id)).find(Boolean), id = uid();
  S = defaults(); LANG_ID = id;
  if (base) SHARED_KEYS.forEach(k => { if (k in base) S[k] = base[k]; });
  addLang(name, code, true, id);
  HUB.apps.push(hubApp(L())); hubSave();
  openApp(id);
}
// Zurück zu den Startkacheln: Seite neu laden, damit von der anderen Sprache nichts übrig bleibt
function goStart() { save(); location.replace(location.pathname + location.search); }
function renderAddLang() {
  const taken = new Set(HUB.apps.map(l => l.name.toLowerCase()));
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Sprache hinzufügen</h2></div>
    <section class="panel">
      <div class="langgrid">${LANG_PRESETS.filter(x => !taken.has(x.name.toLowerCase())).map(x =>
        `<button class="langbtn" data-name="${esc(x.name)}" data-code="${x.code}"><span class="flag">${x.flag}</span>${esc(x.name)}</button>`).join("")}</div>
      <form id="customLang" class="row" style="flex-wrap:nowrap">
        <input class="input" id="customName" maxlength="24" placeholder="Andere Sprache …" aria-label="Andere Sprache">
        <button class="btn small" type="submit">Anlegen</button>
      </form>
      <p class="muted small">Jede Sprache ist ein eigener Kasten mit eigenen Wörtern, Punkten und Stickern.</p>
    </section>`));
  $("#back").onclick = renderStart;
  $$("[data-name]").forEach(b => b.onclick = () => createApp(b.dataset.name, b.dataset.code));
  $("#customLang").onsubmit = e => {
    e.preventDefault(); const n = $("#customName").value.trim();
    if (!n) { toast("Gib den Namen der Sprache ein"); return; }
    createApp(n.charAt(0).toUpperCase() + n.slice(1), "");
  };
}

// ---------- Der Karteikasten als Bild ----------
// Jedes Fach ist ein Abteil mit Trennkarte und Kartenstapel; der Stapel wächst mit der Wurzel der Anzahl.
function pileH(n, mini) { return n ? Math.min(mini ? 24 : 46, 3 + Math.round(Math.sqrt(n) * (mini ? 3.4 : 5))) : 0; }
function kastenHtml(counts, mini, label = "Karten pro Fach") {
  return `<div class="kasten${mini ? " mini" : ""}" role="img" aria-label="${label}: ${counts.map((n, i) => `${i ? "Fach " + i : "neu"} ${n}`).join(", ")}">${counts.map((n, i) =>
    `<div class="fach" data-f="${i}"><span class="tab">${i === 0 ? "neu" : i}</span><i class="pile" style="height:${pileH(n, mini)}px"></i><b class="cnt">${n}</b>
      ${mini ? "" : `<span class="when">${i === 0 ? "" : FACH_LABEL[i]}</span>`}</div>`).join("")}</div>`;
}
function setFach(f, delta, bump) {
  const el = $(`.kasten.mini [data-f="${f}"]`); if (!el) return;
  const b = $(".cnt", el), n = Math.max(0, +b.textContent + delta);
  b.textContent = n; $(".pile", el).style.height = pileH(n, true) + "px";
  b.classList.remove("tick"); void b.offsetWidth; b.classList.add("tick");
  if (bump) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
}
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Jeder Weg (heraus und zurück) dauert 1,5 Sekunden, so wie David es gewählt hat.
const FLY = 1500;
let flight = null;   // laufende Animation; eine neue Karte bricht sie ab, der neu gezeichnete Kasten stimmt dann schon
function stopFlight() { if (!flight) return; flight.forEach(x => x.remove()); flight = null; }
function slipIn(fach, cls) { const s = document.createElement("i"); s.className = "slip " + cls; s.setAttribute("aria-hidden", "true"); fach.append(s); return s; }
function flyer(word, cls) {
  const el = document.createElement("div");
  el.className = "flyer " + cls; el.textContent = word; el.setAttribute("aria-hidden", "true");
  el.style.left = el.style.top = "0px"; document.body.append(el); return el;
}
const animTo = (el, kf, dur, easing) => el.animate(kf, { duration: dur, easing, fill: "forwards" }).finished;
// Die Karte steigt aus ihrem Fach (das Fach leuchtet, die Zahl zählt runter) und fliegt groß in die Mitte ...
async function liftCard(f, word) {
  stopFlight();
  const card = $("#icard"), src = $(`.kasten.mini [data-f="${f}"]`);
  if (!card || !src) return;
  src.classList.add("from"); setFach(f, -1, false);
  if (reduced() || !card.animate) { card.classList.add("pop"); return; }
  card.style.visibility = "hidden";
  const slip = slipIn(src, ""); let mine = flight = [slip];
  try {
    await animTo(slip, [{ transform: "none" }, { transform: `translateY(-${src.offsetHeight * .8}px) rotate(-4deg)` }], FLY * .4, "cubic-bezier(.3,0,.3,1)");
    if (flight !== mine) return;
    const a = slip.getBoundingClientRect(), q = $(".q", card) || card, b = q.getBoundingClientRect(); slip.remove();
    const fl = flyer(word, ""); flight = mine = [fl];
    const w = fl.offsetWidth, hh = fl.offsetHeight;
    const T = (x, y, s, r) => ({ transform: `translate(${x - w / 2}px,${y - hh / 2}px) scale(${s}) rotate(${r}deg)` });
    await animTo(fl, [T(a.left + a.width / 2, a.top + a.height / 2, .25, -4), { ...T((a.left + b.left + b.width / 2) / 2, Math.min(a.top, b.top) - 30, .8, 4), offset: .5 },
      T(b.left + b.width / 2, b.top + b.height / 2, 1.15, 0)], FLY * .6, "cubic-bezier(.3,.6,.3,1)");
    fl.remove();
  } catch (e) { /* abgebrochen */ }
  if (flight === mine) flight = null;
  card.style.visibility = ""; card.classList.add("pop");
}
// ... und nach der Antwort im Bogen über ihr neues Fach und hinein. Falsche Antworten wackeln erst.
async function flyCard(from, to, ok, word) {
  const box = $(".kasten.mini"); if (!box) return;
  const target = $(`[data-f="${to}"]`, box), card = $("#icard");
  $$(".fach.from", box).forEach(x => x.classList.remove("from"));
  const land = () => { setFach(to, 1, true); target.classList.remove("from"); sound("land"); };
  stopFlight();
  if (reduced() || !card || !card.animate) return land();
  target.classList.add("from");
  const q = $(".q", card) || card, a = q.getBoundingClientRect();
  const fl = flyer(word, ok ? "good" : "bad"); let mine = flight = [fl];
  const w = fl.offsetWidth, hh = fl.offsetHeight;
  const b = target.getBoundingClientRect(), x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top;
  const T = (x, y, s, r) => ({ transform: `translate(${x - w / 2}px,${y - hh / 2}px) scale(${s}) rotate(${r}deg)` });
  const shake = ok ? [] : [{ ...T(x0 - 12, y0, 1, -5), offset: .06 }, { ...T(x0 + 12, y0, 1, 5), offset: .12 }, { ...T(x0, y0, 1, 0), offset: .18 }];
  try {
    await animTo(fl, [T(x0, y0, 1, 0), ...shake, { ...T((x0 + x1) / 2 + (ok ? 30 : -30), Math.min(y0, y1) - 60, .7, ok ? 10 : -10), offset: .55 }, T(x1, y1, .25, 0)],
      FLY * .65, "cubic-bezier(.45,0,.3,1)");
    if (flight !== mine) return;
    fl.remove();
    const slip = slipIn(target, ok ? "good" : "bad"); flight = mine = [slip];
    await animTo(slip, [{ transform: `translateY(-${target.offsetHeight * .8}px)` }, { transform: "none" }], FLY * .35, "cubic-bezier(.5,0,.8,.6)");
    if (flight !== mine) return;
    slip.remove(); flight = null; land();
  } catch (e) { /* abgebrochen */ }
}

// ---------- Startseite ----------
let confirmDelete = null;
// Was auf der Startseite aufgeklappt ist: ein Buch und einzelne Units. Bleibt beim Neuzeichnen erhalten.
const homeOpen = { book: null, units: new Set() };
function goalCount() { const d = dayLog(); return d.ans + d.gram; }
// Tagesziel = „Heute dran“ der Sprache (ohne Verben-Zusatz): erledigt / (erledigt + noch offen).
// Ist heute gar nichts dran, zählen wie früher die Antworten bis S.goal.
function todoCount() { return dueToday().length + Math.min(newAllowed(), newCards().length) + gDue().length; }
function goalState() {
  const id = L().kind === "verbs" ? verbHome() || S.cur : S.cur;
  return withLang(id, () => { const done = perLang("taskBy")[id] || 0, left = todoCount();
    return left ? [done, done + left] : done ? [done, done] : [goalCount(), S.goal]; });
}
function taskDone() { if (!R || R.practice) return; const tb = perLang("taskBy"); tb[S.cur] = (tb[S.cur] || 0) + 1; }
function ringHtml(n, goal) {
  const r = 34, c = +(2 * Math.PI * r).toFixed(1), f = Math.min(1, n / goal);
  return `<div class="ring${n >= goal ? " full" : ""}" role="img" aria-label="Tagesziel: ${Math.min(n, goal)} von ${goal} geschafft">
    <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${r}" class="ring-bg"/><circle cx="40" cy="40" r="${r}" class="ring-fg" style="stroke-dasharray:${c};--off:${(c * (1 - f)).toFixed(1)}"/></svg>
    <span>${n >= goal ? "✓" : `${n}<small>/${goal}</small>`}</span></div>`;
}
function renderHomeView() {
  const qd = checkQuests(); if (qd.length) setTimeout(() => celebrate(`Tagesaufgabe geschafft: ${qd[0]}`), 400);
  const lang = L(), all = cardsL(), every = cardsAll(), paused = lang.paused || [], off = lang.off || [];
  const due = dueToday().length, nl = Math.min(newAllowed(), newCards().length), gd = gDue().length;
  const units = [...new Set(every.map(c => c.unit))];
  const lv = levelOf(S.xp), todo = due + nl + gd;
  // Sortieren gibt es nur unter „Meine Wörter“ (Davids Wunsch), nicht mehr als Hinweis auf der Startseite
  const nlUnits = [...new Set(newCards().slice(0, nl).map(c => c.unit + (c.part ? " " + c.part : "")))];
  const parts = [due && `${due} ${due === 1 ? "Wiederholung" : "Wiederholungen"}`, nl && `${nl} neue ${nl === 1 ? "Wort" : "Wörter"}${nlUnits.length && nlUnits.length <= 2 ? ` aus ${esc(nlUnits.join(" und "))}` : ""}`, gd && `${gd} Grammatik`].filter(Boolean);
  app.replaceChildren(h(`
    <div class="spread">
      <nav class="langs" aria-label="Sprachen">
        <button class="langflag" id="toStart" aria-pressed="true" title="Sprache wechseln" aria-label="${esc(lang.name)}, Sprache wechseln">${flagOf(lang)}</button>
        <button class="link small" id="toStart2">Sprache wechseln</button>
      </nav>
      <div class="row" style="gap:6px;flex-wrap:nowrap">
        <button class="streak" id="cal" title="Übungskalender" aria-label="Übungskalender, ${liveStreak()} Tage am Stück">${ICON.flame}<span>${liveStreak()}</span></button>
        <button class="iconbtn" id="settings" aria-label="Einstellungen">${ICON.gear}</button>
      </div>
    </div>
    <header class="top">
      <div><p class="eyebrow">${S.name ? `Hallo, ${esc(S.name)}!` : "Vokabelkasten"}</p><h1>${esc(lang.name)}</h1></div>
      <button class="lvchip" id="lv" aria-label="Level ${lv}, Abzeichen ansehen"><span>Level ${lv}</span><i><b style="width:${levelPct(S.xp)}%"></b></i></button>
    </header>
    <section class="hero">
      <div class="herotop">${ringHtml(...goalState())}
        <div><b class="herotitle">${todo ? "Heute dran" : all.length ? "Heute alles geschafft!" : "Los geht's!"}</b>
          <span class="muted small">${todo ? parts.join(" · ") : all.length ? "Freies Üben geht immer. Was du dabei kannst, wartet wieder von vorn." : "Hol dir zuerst Vokabeln in deinen Kasten."}</span></div></div>
      <button class="btn big wide" id="go">${todo ? "Los geht's" : all.length ? "Freies Üben" : "Vokabeln hinzufügen"}</button>
      ${todo && all.length ? `<button class="link" id="free">Lieber frei üben</button>` : ""}
    </section>
    ${exam() ? examCard() : ""}
    ${backupCard()}
    ${installCard()}
    ${posCard()}
    ${catchupCard()}
    ${all.length ? `<section>
      <div class="spread"><h2>Dein Kasten</h2><span class="muted small">${(() => { const k = levelCounts().reduce((x, y) => x + y, 0), wait = all.length - k; return `${k} Wörter${wait > 0 ? ` · ${wait} noch nicht dran` : ""}`; })()}</span></div>
      ${kastenHtml(levelCounts())}
      <p class="muted small">Richtig: mindestens ein Fach weiter. Falsch: zwei Fächer zurück.</p>
    </section>` : ""}
    ${counterCard()}
    ${monsterCard()}
    ${playSection()}
    ${grammarCard()}
    ${verbCard()}
    ${(() => { const n = tagCounts(), ts = Object.keys(n).filter(t => n[t] >= 3 && t !== "allgemein").sort((a, b) => n[b] - n[a]);
      const chips = l => `<div class="chips">${l.map(t => `<button class="chip" data-tag="${esc(t)}">${t.startsWith(WB) ? esc(t.slice(WB.length).replace(/-/g, " ")) : "#" + esc(t)} <span class="muted small">${n[t]}</span></button>`).join("")}</div>`;
      const wb = ts.filter(t => t.startsWith(WB)), th = ts.filter(t => !GRAM_TAGS.includes(t) && !t.startsWith(WB)), gr = ts.filter(t => GRAM_TAGS.includes(t));
      return ts.length ? `<details class="panel"><summary><b>Nach Thema üben</b></summary>
      ${th.length ? chips(th) : ""}${wb.length ? `<h3>Wortsammlungen</h3>${chips(wb)}` : ""}${gr.length ? `<h3>Wortarten</h3>${chips(gr)}` : ""}
      <p class="muted small">Eine Runde nur mit Wörtern zu diesem Tag. Richtig: Das Wort bleibt im Fach, seine Wartezeit beginnt neu. Falsch: zwei Fächer zurück.</p></details>` : ""; })()}
    ${exam() ? "" : examCard()}
    ${wordsCard(units.length, every.length)}
  `));
  bindExam();
  $("#go").onclick = () => todo ? startRound(null) : all.length ? startRound(FREE) : lang.kind === "verbs" ? renderVerbs() : renderImport();
  if ($("#free")) $("#free").onclick = () => startRound(FREE);
  if ($("#add")) $("#add").onclick = () => renderImport();
  $("#settings").onclick = () => renderSettings();
  $("#cal").onclick = () => { renderCalendar(); scrollTo(0, 0); };
  $("#toStart").onclick = $("#toStart2").onclick = goStart;
  $("#lv").onclick = () => renderBadges();
  bindPlay();
  if ($("#units")) $("#units").onclick = () => { confirmDelete = null; renderUnits(); };
  bindPos();
  save(); pauseNotice(); animateCounter(); if (!qd.length) setTimeout(checkMilestone, 600);
  if ($("#gram")) $("#gram").onclick = () => renderGrammar();
  bindVerbs();
  $$("[data-tag]").forEach(b => b.onclick = () => startRound(TAG + b.dataset.tag));
  $$("[data-place]").forEach(b => b.onclick = () => startPlace(b.dataset.place));
  bindBackup();
  $$("[data-catch]").forEach(b => b.onclick = () => { L().catchup = +b.dataset.catch; save(); keepScroll(renderHome); });
  if (!keepScroll.on) window.scrollTo(0, 0);
}
// ---------- Lernstand sichern: einmal pro Woche freundlich erinnern ----------
const BACKUP_EVERY = 7 * 864e5;
function backupName() { return `vokabelkasten-${String(L().name).toLowerCase().replace(/[^a-zäöüß0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.json`; }
function exportBackup() {
  S.backupAt = Date.now(); save();
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = backupName(); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Sicherung über das Teilen-Menü verschicken (z. B. per WhatsApp oder Mail an die Eltern). Ein Download landet bei Kindern oft im Nirgendwo.
// Ohne Teilen-Menü (oder wenn es keine Dateien kann): normaler Download.
function canShareFile() { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(["{}"], "x.json", { type: "application/json" })] })); } catch (e) { return false; } }
async function shareBackup() {
  S.backupAt = Date.now(); save();
  const file = new File([JSON.stringify(S, null, 1)], backupName(), { type: "application/json" });
  try { await navigator.share({ files: [file], title: "Vokabelkasten-Sicherung", text: "Sicherung vom Vokabelkasten. Gut aufheben!" }); return true; }
  catch (e) { if (e && e.name === "AbortError") return false; exportBackup(); return true; }
}
function backupCard() {
  if (S.cards.filter(c => c.level > 0).length < 20 || Date.now() - (S.backupAt || 0) < BACKUP_EVERY) return "";
  return `<section class="panel backup"><b>💾 Zeit für eine Sicherung</b>
    <p class="muted small">Dein Lernstand ist nur auf diesem Handy. Speicher ihn als Datei, dann geht nichts verloren, wenn das Handy kaputtgeht oder du ein neues bekommst.</p>
    <div class="row">${canShareFile() ? `<button class="btn small" id="bkShare">An die Eltern schicken</button>` : ""}<button class="btn small${canShareFile() ? " ghost" : ""}" id="bkNow">Als Datei sichern</button><button class="link" id="bkLater">Später</button></div></section>`;
}
// Hinweis auf der Startseite, solange die App nicht auf dem Startbildschirm liegt: Dort ist der Lernstand sicherer
// (iPhone-Safari löscht Daten von Webseiten, die 7 Tage nicht benutzt wurden). „Später“ blendet ihn 14 Tage aus.
function isIos() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }   // neue iPads melden sich als Mac
function isStandalone() { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function installCard() {
  if (isStandalone() || Date.now() < (HUB.installLater || 0) || !S.cards.some(c => c.level > 0)) return "";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<section class="panel backup"><b>📲 Auf den Startbildschirm legen</b>
    <p class="muted small">Dann startet der Vokabelkasten wie eine App und dein Lernstand ist sicherer aufgehoben.${ios ? " Tipp in Safari unten auf <b>Teilen</b> und dann auf <b>Zum Home-Bildschirm</b>. Wichtig: Sichere vorher deinen Lernstand und lade ihn dort wieder, denn die App auf dem Startbildschirm fängt beim iPhone leer an." : deferredInstall ? "" : " Öffne das Browser-Menü (⋮) und wähle <b>App installieren</b>."}</p>
    <div class="row">${deferredInstall ? `<button class="btn small" id="instNow">Jetzt hinlegen</button>` : ""}<button class="link" id="instLater">Später</button></div></section>`;
}
function bindBackup() {
  if ($("#bkNow")) $("#bkNow").onclick = () => { exportBackup(); toast("Gesichert. Die Datei liegt bei deinen Downloads."); keepScroll(renderHome); };
  if ($("#bkShare")) $("#bkShare").onclick = async () => { if (await shareBackup()) { toast("Gesichert und verschickt."); keepScroll(renderHome); } };
  if ($("#instNow")) $("#instNow").onclick = async () => { const d = deferredInstall; deferredInstall = null; if (d) { d.prompt(); try { await d.userChoice; } catch (e) {} } keepScroll(renderHome); };
  if ($("#instLater")) $("#instLater").onclick = () => { HUB.installLater = Date.now() + 14 * 864e5; hubSave(); keepScroll(renderHome); };
  if ($("#bkLater")) $("#bkLater").onclick = () => { S.backupAt = Date.now() - BACKUP_EVERY + 3 * 864e5; save(); keepScroll(renderHome); };   // in 3 Tagen wieder
}
// ---------- Meine Wörter: Units verwalten und Abfrage einstellen (eigene Seite, damit die Startseite kurz bleibt) ----------
// ---------- Klassenarbeit: Datum + Units, die App plant bis dahin ----------
// Ein Wort ist „sicher“, wenn es an zwei verschiedenen Tagen ohne Hilfe gewusst wurde (card.xok, card.xday).
const EXAM = "\u0000exam", MOCK = "\u0000mock", PICK = "\u0000pick";
// Probe-Klassenarbeit als Arbeitsbogen: klassenarbeit.js (Vorlage zum Umbauen steht dort)
let kaInst = null;
function KA() { return kaInst || (kaInst = window.KA_MAKE({ L, exam, examCards, cardsAll, gData, gStore, gBandName, shuffle, clozeOf, tileTarget, canHear, say, check, gnorm, esc, $, h, toast, renderHome, startRound, MOCK, save, getApp: () => app })); }
function exam() { const l = L(), e = l.exam; if (e && e.date < today()) { delete l.exam; save(); return null; } return e || null; }
function examDays() { const e = exam(); return e ? Math.round((e.date - today()) / DAY) : 0; }
function examCards() { const e = exam(); if (!e) return []; const off = L().off || []; return cardsAll().filter(c => e.units.includes(c.unit) && !off.includes(c.unit)); }
function examSafe(c) { return (c.xok || 0) >= 2 && c.level >= 2; }
function examCard() {
  if (L().kind === "verbs" || !cardsAll().length) return "";
  const e = exam();
  if (!e) return `<details class="panel"><summary><b>📝 Klassenarbeit eintragen</b></summary>
    <p class="muted small">Datum, Units und Grammatik eintragen. Die App plant bis dahin, fragt ohne Hilfe ab wie in der Arbeit und macht Probearbeiten wie auf Papier.</p>
    <button class="btn ghost" id="examNew">Eintragen</button></details>`;
  const cs = examCards(), ok = cs.filter(examSafe).length, d = examDays(), pct = cs.length ? Math.round(ok / cs.length * 100) : 0;
  const mk = (L().mocks || []).slice(-1)[0], left = cs.length - ok, perDay = d > 1 ? Math.ceil(left / (d - 1)) : left;
  return `<section class="panel exam"><div class="spread"><div><span class="eyebrow">📝 Klassenarbeit ${d === 0 ? "heute" : d === 1 ? "morgen" : `in ${d} Tagen`}</span><br><b>${esc(e.units.join(", "))}</b></div>
      <button class="link" id="examEdit">Ändern</button></div>
    <div class="bar exambar"><i style="width:${pct}%"></i></div>
    <p class="small">${ok} von ${cs.length} Wörtern sicher.${left && d > 1 ? ` Schaff heute etwa ${perDay}.` : ""}</p>
    <div class="row"><button class="btn" id="examGo">Für die Arbeit üben</button><button class="btn ghost" id="examMock">Probearbeit</button></div>
    <p class="muted small">Sicher heißt: an zwei verschiedenen Tagen ohne Hilfe gewusst.${mk ? ` Letzte Probearbeit: ${mk.sum} von ${mk.max} Punkten.` : " Die Probearbeit ist ein Arbeitsbogen wie in der Schule."}</p></section>`;
}
function bindExam() {
  [$("#examNew"), $("#examEdit")].forEach(b => b && (b.onclick = () => renderExamEdit()));
  if ($("#examGo")) $("#examGo").onclick = () => startRound(EXAM);
  if ($("#examMock")) $("#examMock").onclick = () => KA().renderMockPaper();
}
function renderExamEdit() {
  const old = exam(), e = old || { date: today() + 14 * DAY, units: L().pos && L().pos.u ? [L().pos.u] : [] }, us = unitList(), sel = new Set(e.units);
  app.replaceChildren(h(`<header class="top"><div><p class="eyebrow">Klassenarbeit</p><h1>Was kommt dran?</h1></div></header>
    <section class="panel"><label><b>Wann ist die Arbeit?</b><br><input type="date" id="exDate" class="answer" value="${dayKey(e.date)}" min="${dayKey()}"></label>
      <h3>Welche Units?</h3><div class="chips">${us.map((u, i) => `<button class="chip" data-exu="${i}" aria-pressed="${sel.has(u)}">${esc(u)}</button>`).join("")}</div>
      <p class="muted small">Wähl nur, was die Lehrerin angesagt hat. Die Wörter dieser Units kommen bis zur Arbeit dran, auch wenn ihr im Buch noch nicht ganz so weit seid.</p>
      ${KA().kaGramHtml(e)}
      <div class="row"><button class="btn" id="exSave">Speichern</button>${old ? '<button class="btn ghost" id="exDel">Löschen</button>' : ""}<button class="link" id="exBack">Zurück</button></div></section>`));
  const gram = KA().kaGramBind(e, () => us.filter(u => sel.has(u)));
  $$("[data-exu]").forEach(b => b.onclick = () => { const u = us[+b.dataset.exu]; sel.has(u) ? sel.delete(u) : sel.add(u); b.setAttribute("aria-pressed", sel.has(u)); gram.redraw && gram.redraw(); });
  $("#exBack").onclick = () => renderHome();
  if ($("#exDel")) $("#exDel").onclick = () => { delete L().exam; save(); renderHome(); };
  $("#exSave").onclick = () => {
    const v = $("#exDate").value.split("-").map(Number); if (v.length !== 3 || !v[0]) return toast("Bitte ein Datum wählen.");
    const date = new Date(v[0], v[1] - 1, v[2]).getTime(); if (date < today()) return toast("Das Datum liegt in der Vergangenheit.");
    if (!sel.size) return toast("Wähl mindestens eine Unit.");
    const fresh = !old || old.date !== date;
    L().exam = { date, units: us.filter(u => sel.has(u)), set: Date.now(), ...(gram.get ? gram.get() : {}) };
    if (fresh) delete L().mocks;
    if (fresh) examCards().forEach(c => { delete c.xok; delete c.xday; });
    save(); renderHome();
  };
}
function wordsCard(nu, nw) {
  if (L().kind === "verbs") return "";
  return `<section class="panel mywords">
    <div class="spread"><div><h2>Meine Wörter</h2><p class="muted small">${nu ? `${nu} ${nu === 1 ? "Unit" : "Units"} · ${nw} Wörter` : "Noch keine Vokabeln"}</p></div>
      <button class="btn small" id="add">+ Vokabeln</button></div>
    ${nu ? `<button class="btn ghost wide" id="units">Units und Abfrage einstellen</button>
    <p class="muted small">Units ein- und ausschalten, nur fett gedruckte Wörter, für einen Test üben, Richtung der Abfrage.</p>` : `<p class="muted small">Tipp auf „+ Vokabeln“. Du kannst eine Buchseite fotografieren oder die Wörter eintippen.</p>`}
  </section>`;
}
function renderUnits() {
  const lang = L(), every = cardsAll(), paused = lang.paused || [], off = lang.off || [], fat = lang.fat || [];
  const units = [...new Set(every.map(c => c.unit))];
  const dirs = [["de-en", `Deutsch → ${lname0()}`], ["en-de", `${lname0()} → Deutsch`], ["mix", "gemischt"]];
  const inputs = [["tiles", "Buchstaben und Sprechen"], ["keyboard", "Tastatur"]];
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Meine Wörter</h2></div>
    <section>
      <div class="spread"><h2>Units</h2><button class="btn small" id="add">+ Vokabeln</button></div>
      <div class="units">${units.length ? (() => {
        const unitHtml = u => { const ce = every.filter(c => c.unit === u), nfN = ce.filter(c => c.nf).length, isF = nfN > 0 && fat.includes(u);
        const cs = isF ? ce.filter(c => !c.nf || c.inc) : ce; const sit = cs.filter(c => c.level >= 3).length;
        const pct = Math.round(sit / cs.length * 100), isO = off.includes(u), isP = !isO && paused.includes(u), learned = cs.filter(c => c.level > 0).length;
        return `<details class="unit${isP || isO ? " paused" : ""}" data-unit="${esc(u)}"${homeOpen.units.has(u) ? " open" : ""}>
          <summary class="spread"><div><h3 style="overflow-wrap:anywhere">${esc(u)}</h3>
            <p class="muted small">${cs.length} Wörter · ${isO ? `ausgeschaltet${learned ? `, ${learned} schon gelernt` : ""}` : isP ? "pausiert" : `${pct} % sitzen (ab Fach 3)`}</p></div>
            ${u === SAMPLE_UNIT ? '<span class="tag">Beispiel</span>' : isO ? '<span class="tag soft">Aus</span>' : isP ? '<span class="tag soft">Pause</span>' : ""}</summary>
          ${isP || isO ? "" : `<div class="bar"><i style="width:${pct}%"></i></div>`}
          ${nfN && !isO ? `<div class="chips" role="group" aria-label="Welche Wörter aus ${esc(u)}?">
            <button class="chip" data-fat="${esc(u)}" aria-pressed="${isF}">Nur fett gedruckte (${ce.length - nfN})</button>
            <button class="chip" data-allw="${esc(u)}" aria-pressed="${!isF}">Alle (${ce.length})</button></div>
          ${isF ? `<details class="incw"${homeOpen.inc === u ? " open" : ""} data-incu="${esc(u)}"><summary class="small">Einzelne nicht fett gedruckte Wörter dazunehmen${ce.some(c => c.nf && c.inc) ? ` (${ce.filter(c => c.nf && c.inc).length} dabei)` : ""}</summary>
            <div class="poswords">${ce.filter(c => c.nf).map(c => `<button class="pw${c.inc ? " on" : ""}" data-inc="${esc(c.id)}" aria-pressed="${!!c.inc}">${esc(c.en)}</button>`).join("")}</div></details>` : ""}` : ""}
          <div class="row">
            ${isO ? `<button class="btn small" data-on="${esc(u)}">Einschalten</button>`
              : isP ? `<button class="btn small" data-unpause="${esc(u)}">Freischalten</button>`
              : `<button class="btn ghost small" data-test="${esc(u)}">Für den Test üben</button>${canPlace(u) ? `<button class="link" data-place="${esc(u)}">Sortieren</button>` : ""}`}
            ${isO ? "" : `<button class="link" data-share="${esc(u)}">Teilen</button><button class="link" data-off="${esc(u)}">Ausschalten</button>`}
            ${confirmDelete === u
              ? `<span class="small">Wirklich löschen?</span><button class="link" data-del-yes="${esc(u)}">Ja</button><button class="link" data-del-no>Nein</button>`
              : `<button class="link" data-del="${esc(u)}">Löschen</button>`}
          </div></details>`;
      };
        const groups = []; units.forEach(u => { const c = every.find(x => x.unit === u), b = (c && c.book) || "Eigene Wörter", g = groups.find(x => x[0] === b); g ? g[1].push(u) : groups.push([b, [u]]); });
        if (groups.length < 2) return units.map(unitHtml).join("");
        if (!groups.some(g => g[0] === homeOpen.book)) { const pu = lang.pos && lang.pos.u, g = groups.find(x => x[1].includes(pu)); homeOpen.book = (g || groups.find(x => x[0] !== "Eigene Wörter") || groups[0])[0]; }
        return groups.map(([b, us]) => `<details class="bookgrp" name="buch" data-book="${esc(b)}"${b === homeOpen.book ? " open" : ""}>
          <summary><b>${esc(b)}</b><span class="muted small">${us.length} ${us.length === 1 ? "Unit" : "Units"}</span></summary>
          <div class="units">${us.map(unitHtml).join("")}</div></details>`).join("");
      })() : `<div class="unit"><p><b>Noch keine Vokabeln für ${esc(lang.name)}.</b></p><p class="muted small">Tipp auf „Vokabeln“. Du kannst eine Buchseite fotografieren oder die Wörter eintippen.</p></div>`}</div>
      <p class="muted small">Ausgeschaltete Units sind ganz aus dem Kasten, auch aus „neu“. Die App merkt sich, in welchem Fach jedes Wort war. Beim Einschalten ist alles wieder da.</p>
    </section>
    <details class="panel">
      <summary><b>So wirst du abgefragt</b></summary>
      <h3>Richtung</h3>
      <div class="chips">${dirs.map(([k, l]) => `<button class="chip" data-dir="${k}" aria-pressed="${lang.dir === k}">${l}</button>`).join("")}</div>
      <h3>Antworten mit</h3>
      <div class="chips">${inputs.map(([k, l]) => `<button class="chip" data-input="${k}" aria-pressed="${S.input === k}">${l}</button>`).join("")}</div>
      <p class="muted small">Buchstaben und Sprechen: Ins ${esc(lang.name)}e legst du das Wort aus Buchstaben, so übst du die Schreibweise. Ins Deutsche sagst du es ins Mikrofon oder drehst die Karte um.</p>
    </details>
  `));
  $("#back").onclick = () => { confirmDelete = null; renderHome(); };
  $("#add").onclick = () => renderImport();
  $$("[data-dir]").forEach(b => b.onclick = () => { lang.dir = b.dataset.dir; save(); keepScroll(renderUnits); });
  $$("[data-input]").forEach(b => b.onclick = () => { S.input = b.dataset.input; save(); keepScroll(renderUnits); });
  $$("[data-test]").forEach(b => b.onclick = () => startRound(b.dataset.test));
  $$("[data-place]").forEach(b => b.onclick = () => startPlace(b.dataset.place));
  $$("[data-share]").forEach(b => b.onclick = () => renderShare(b.dataset.share));
  $$("[data-off]").forEach(b => b.onclick = () => { lang.off = [...off, b.dataset.off]; save(); toast("Ausgeschaltet. Die Fächer der Wörter bleiben gespeichert."); keepScroll(renderUnits); });
  $$("[data-fat]").forEach(b => b.onclick = () => { if (!fat.includes(b.dataset.fat)) lang.fat = [...fat, b.dataset.fat]; save(); toast("Nur noch die fett gedruckten Wörter. Die anderen behalten ihr Fach."); keepScroll(renderUnits); });
  $$("[data-inc]").forEach(b => b.onclick = () => { const c = S.cards.find(x => x.id === b.dataset.inc); if (!c) return; c.inc ? delete c.inc : c.inc = 1; homeOpen.inc = c.unit; ordCache = null; save(); keepScroll(renderUnits); });
  $$("[data-allw]").forEach(b => b.onclick = () => { lang.fat = fat.filter(u => u !== b.dataset.allw); save(); toast("Alle Wörter sind dabei."); keepScroll(renderUnits); });
  $$("[data-on]").forEach(b => b.onclick = () => { lang.off = off.filter(u => u !== b.dataset.on); save(); toast("Eingeschaltet. Alle Wörter sind wieder in ihren Fächern."); keepScroll(renderUnits); });
  $$("[data-unpause]").forEach(b => b.onclick = () => { lang.paused = paused.filter(u => u !== b.dataset.unpause); if (lang.upto) delete lang.upto[b.dataset.unpause]; save(); toast("Freigeschaltet. Die neuen Wörter kommen ab jetzt dran."); keepScroll(renderUnits); });
  $$("details.bookgrp").forEach(d => d.addEventListener("toggle", () => { if (!d.open) { if (homeOpen.book === d.dataset.book) homeOpen.book = ""; return; }
    homeOpen.book = d.dataset.book; $$("details.bookgrp").forEach(o => { if (o !== d) o.open = false; }); }));
  $$("details.unit").forEach(d => d.addEventListener("toggle", () => { d.open ? homeOpen.units.add(d.dataset.unit) : homeOpen.units.delete(d.dataset.unit); }));
  $$("[data-del]").forEach(b => b.onclick = () => { confirmDelete = b.dataset.del; keepScroll(renderUnits); });
  $$("[data-del-no]").forEach(b => b.onclick = () => { confirmDelete = null; keepScroll(renderUnits); });
  $$("[data-del-yes]").forEach(b => b.onclick = () => {
    const u = b.dataset.delYes; S.cards = S.cards.filter(c => !(c.lang === S.cur && c.unit === u));
    lang.paused = paused.filter(x => x !== u); lang.off = off.filter(x => x !== u); lang.fat = fat.filter(x => x !== u); confirmDelete = null; save(); keepScroll(renderUnits); toast("Unit gelöscht");
  });
  if (!keepScroll.on) window.scrollTo(0, 0);
}
// Neu zeichnen, ohne nach oben zu springen
function keepScroll(f) { const y = scrollY; keepScroll.on = true; try { f(); } finally { keepScroll.on = false; } scrollTo(0, y); }

// ---------- Runde ----------
let R = null;
const FREE = "\u0000free", TAG = "\u0000tag:";
function startRound(unit) {
  let pick;
  if (unit === EXAM) {   // zuerst, was noch nicht sicher ist; heute schon geübte Wörter warten bis morgen
    const dk = dayKey(), all = examCards();
    let p = all.filter(c => c.xday !== dk && !examSafe(c)).sort((a, b) => (a.xok || 0) - (b.xok || 0) || b.level - a.level || a.due - b.due);
    if (!p.length) p = shuffle(all.filter(c => c.xday !== dk));
    if (!p.length) p = shuffle(all.slice());
    pick = shuffle(p.slice(0, ROUND_SIZE));
  } else if (unit === MOCK) {
    const ids = L().mockFix || []; pick = shuffle(cardsAll().filter(c => ids.includes(c.id)));   // Fehler aus der Probearbeit
  } else if (unit === PICK) {   // Spezielle Vokabeln: genau die ausgewählten Wörter (höchstens 30 zufällige)
    const ids = new Set((S.pickRun || {}).ids || []); pick = shuffle(cardsL().filter(c => ids.has(c.id))).slice(0, PICK_MAX);
  } else if (unit === FREE) {
    const all = cardsL().filter(c => c.level || !isPaused(c));
    pick = shuffle([...all]).sort((a, b) => a.level - b.level).slice(0, Math.max(ROUND_SIZE, Math.ceil(all.length / 3)));
    pick = shuffle(pick).slice(0, ROUND_SIZE);
  } else if (unit && unit.startsWith(TAG)) {
    const t = unit.slice(TAG.length);
    pick = shuffle(cardsL().filter(c => (c.tags || []).includes(t) && (c.level || !isPaused(c)))).sort((a, b) => a.level - b.level).slice(0, 20);
    pick = shuffle(pick).slice(0, ROUND_SIZE);
  } else if (unit) {
    pick = shuffle(cardsL().filter(c => c.unit === unit && (c.level || !isPaused(c)))).slice(0, 20);   // nur, was in der Schule schon dran war
  } else {
    // Davids Wunsch: die neuesten Wörter (aktuelle Unit, jüngster Teil zuerst) kommen als Allererstes, höchstens ROUND_NEW pro Runde,
    // dazu die alten nach „Altes nachholen“; den Rest der Runde füllen fällige Wiederholungen.
    const fresh = newCards().slice(0, Math.min(newAllowed(), ROUND_NEW));
    pick = fresh.concat(shuffle(dueToday().slice(0, ROUND_SIZE - fresh.length)));
    if (pick.length < ROUND_SIZE) pick = pick.concat(newCards().filter(c => !fresh.includes(c)).slice(0, Math.min(newAllowed() - fresh.length, ROUND_SIZE - pick.length)));
    // Verwechslungspaare kommen direkt hintereinander (höchstens 3 Partner extra)
    const have = new Set(pick); let extra = 0;
    pick = pick.flatMap(c => { const m = c.cf && S.cards.find(x => x.id === c.cf);
      return m && m.level > 0 && extra < 3 && !have.has(m) ? (extra++, have.add(m), [c, m]) : [c]; });
  }
  const items = pick.map(c => c.id);
  if (!unit) items.push(...grammarItems());
  if (!items.length) { toast("Noch keine Vokabeln vorhanden"); return; }
  R = { practice: !!unit && unit !== EXAM, exam: unit === EXAM || unit === MOCK, mock: false, fix: unit === MOCK, unit, queue: items, total: items.length, done: new Set(), first: {}, good: 0, last: Date.now(),
        combo: 0, best: 0, xp: 0, up: 0, down: 0, sat: 0, gram: {}, rc: {}, gused: {}, timer: 0, newBadges: [] };
  renderCard();
}
// Richtung nach Fach (nur bei der Standard-Einstellung Deutsch → Englisch):
// ab Fach 3 manchmal Englisch → Deutsch, ab Fach 4 manchmal ein Lückensatz, ab Fach 5 manchmal eine Hörkarte (nur Ton, dann schreiben).
function dirFor(card) {
  const d = L().dir;
  if (d === "mix") return Math.random() < .5 ? "de-en" : "en-de";
  if (d !== "de-en" || !card) return d;
  const r = Math.random(), lv = card.level;
  if (lv >= 5 && canHear() && r < .2) return "hear";
  if (lv >= 4 && r < .45 && clozeOf(card)) return "cloze";
  if (lv >= 3 && r >= .75) return "en-de";
  return "de-en";
}
// Lückensatz nur, wenn das englische Wort genau so im Beispielsatz steht (keine Formen-Zeile, keine Mehrdeutigkeit)
function clozeOf(card) {
  const ex = String(card.ex || "").trim(); if (!ex || /^formen:/i.test(ex)) return null;
  let w = tileTarget(card.en || ""); if (isEn()) w = w.replace(/^to\s+/, "");
  if (w.length < 2 || /[.?!…]/.test(w)) return null;
  const re = new RegExp(`(^|[^\\p{L}'])(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=[^\\p{L}]|$)`, "iu");
  const m = re.exec(ex); if (!m) return null;
  const at = m.index + m[1].length;
  return { before: ex.slice(0, at), word: m[2], after: ex.slice(at + m[2].length) };
}
function roundHead() {
  const pct = Math.round(R.done.size / R.total * 100);
  return `<div class="progress"><button class="iconbtn" id="quit" aria-label="Runde beenden">${ICON.x}</button>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${R.combo >= 3 ? `<span class="combo" aria-label="${R.combo} richtig hintereinander">×${R.combo}</span>` : ""}
      <span class="small muted" style="font-variant-numeric:tabular-nums">${R.done.size}/${R.total}</span></div>
    ${kastenHtml(levelCounts(), true)}`;
}
function bindQuit() { $("#quit").onclick = () => { clearTimeout(R.timer); stopListening(); tick(); save(); R = null; renderHome(); }; }

function renderCard() {
  tick(); clearTimeout(R.timer);
  if (!R.queue.length) return renderSummary();
  if (R.queue[0].startsWith("g|")) return renderRoundTask();
  if (R.queue[0].startsWith("s|")) return renderSpot(R.queue[0].slice(2));
  if (R.queue[0].startsWith("p|")) return renderAgain(R.queue[0].slice(2));
  if (R.queue[0].startsWith("t|")) return renderParts(R.queue[0]);
  const card = S.cards.find(c => c.id === R.queue[0]);
  if (!card) { R.queue.shift(); return renderCard(); }
  const fv = frVerbOf(card); if (fv) return renderFrVerb(card, fv);
  const vf = verbOf(card);
  R.seen = R.seen || {}; R.known = R.known || {}; R.helped = false; R.mode = null;
  // Ganz neues Wort: erst anschauen, dann kommt es gleich in der Runde zum selbst Legen (das zählt)
  if (!vf && card.level === 0 && !R.practice && !R.seen[card.id] && !(card.id in R.first)) return renderPreview(card);
  // Gekonnt einsortiert, „Kenn ich schon“ oder Schreibwort: in der schweren Richtung prüfen
  const pm = R.unit === PICK && !vf ? (S.pickRun || {}).mode || "mix" : "mix";
  const dir = vf ? "verb" : pm === "hear" && canHear() ? "hear" : pm === "ende" ? "en-de" : pm !== "mix" ? "de-en" : R.exam ? (clozeOf(card) && Math.random() < .4 ? "cloze" : "de-en")
    : (card.chk || R.known[card.id] || card.spell) && !R.practice ? "de-en" : dirFor(card);
  const cz = dir === "cloze" && clozeOf(card), kdir = dir === "en-de" ? "en-de" : "de-en";
  const q = vf ? vf[0] : dir === "en-de" ? card.en : card.de;
  const sol = vf ? verbSol(vf) : dir === "en-de" ? card.de : card.en;
  const lname = lname0();
  const qHot = dir === "en-de" && hotSpot(card, q);   // schwierige Schreibstelle im englischen Wort leuchtet mit
  const qHtml = dir === "hear" ? `<button class="speak bighear" id="hear2">${ICON.speaker}Nochmal hören</button>`
    : cz ? `<span class="cloze">${esc(cz.before)}<span class="clozegap">${"_".repeat(Math.max(4, cz.word.length))}</span>${esc(cz.after)}</span>`
    : qHot ? spellHtml(q, qHot, "spellq") : esc(q);
  const pool = cardsL().filter(c => c.id !== card.id);
  const fresh = !R.done.has(card.id) && !(card.id in R.first);
  const useChoice = card.level <= 1 && fresh && pool.length >= 3 && !R.practice && !R.seen[card.id];
  // Hilfe nimmt mit dem Fach ab: Fach 1–3 Kacheln (ab Fach 3 mit mehr Fallen), ab Fach 4 selbst schreiben, Kacheln nur als Hilfe
  const spellDay = ((card.spell || R.known[card.id]) && !R.practice && dir === "de-en") || (R.exam && (R.mock || card.level >= 2));   // Schreibwort / „Kenn ich schon“: ganzes Wort ohne Hilfe
  const mode = pm === "choice" || (pm === "ende" && pool.length >= 3) ? "choice" : pm === "tiles" ? "tiles" : pm === "keyboard" || pm === "hear" ? "keyboard" : useChoice ? "choice" : spellDay || S.input === "keyboard" || dir === "hear" || cz || (dir === "de-en" && card.level >= 4) ? "keyboard" : dir === "en-de" ? "speak" : "tiles";
  R.mode = mode;
  const label = R.unit === PICK ? " · Spezielle Vokabeln" : R.unit === FREE ? " · Freies Üben" : R.unit && R.unit.startsWith(TAG) ? (R.unit.startsWith(TAG + WB) ? " · Wordbank " + esc(R.unit.slice((TAG + WB).length).replace(/-/g, " ")) : " · #" + esc(R.unit.slice(TAG.length))) : R.fix ? " · Fehler aus der Probearbeit" : R.exam ? " · Klassenarbeit" : R.practice ? " · Testtraining" : "";
  app.replaceChildren(h(`${roundHead()}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">${vf ? (S.verbPP ? "Simple past und past participle" : "Simple past") : dir === "hear" ? "Hörkarte · schreib, was du hörst" : cz ? "Lückensatz · welches Wort fehlt?" : dir === "de-en" ? `Deutsch → ${esc(lname)}` : `${esc(lname)} → Deutsch`}${label}</span>
        ${dir === "en-de" && canHear() ? `<button class="speak" id="hear">${ICON.speaker}Anhören</button>` : ""}</div>
      ${card.level === 0 && fresh && !R.practice ? '<span class="newtag">Neues Wort</span>' : isMonster(card) ? `<span class="newtag montag">👾 Monster-Wort · noch ${Math.max(1, 3 - monK(card))} ♥</span>` : ""}
      ${mode === "speak" ? `<div class="flip" id="flip"><div class="face front"><div class="q">${qHtml}</div></div><div class="face back"><div class="q">${esc(sol)}</div></div></div>`
        : `<div class="q${cz ? " clozeq" : ""}">${qHtml}</div>${cz ? `<p class="pde">${esc(card.de)}</p>` : ""}`}
      ${vf ? `<p class="muted small vhint">${esc(vf[3])} · ${S.verbPP ? "Wie heißen die beiden anderen Formen?" : "Wie heißt die Vergangenheit?"}</p>` : ""}
      <div id="answerArea"></div>
      <div id="fb"></div>
    </div>`));
  bindQuit();
  if ($("#hear")) $("#hear").onclick = () => say(card.en);
  if ((dir === "en-de" || dir === "hear") && canHear() && !useChoice) say(card.en);
  if ($("#hear2")) $("#hear2").onclick = () => say(card.en);
  liftCard(card.level, q);
  // Verben: Modus wählt das Kind im Verben-Menü (S.verbMode): Formen ziehen oder selbst schreiben
  if (vf) return (S.verbMode === "type" ? verbTypeUi : verbSlotsUi)($("#answerArea"), vf, (res, typed) => answered(card, res === true ? "good" : res === false ? "bad" : res, sol, dir, typed));
  const area = $("#answerArea");
  const done = (result, typed) => answered(card, result, sol, dir, typed);
  if (mode === "choice") {
    const opts = choiceOpts(card, sol, dir, pool);
    area.replaceChildren(h(`<div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}">${esc(o)}</button>`).join("")}</div>
      <div class="row lrow"><button class="link" id="cgive">Weiß ich nicht</button></div>`));
    // Nicht raten: Wer es nicht weiß, sieht die Lösung, und das Wort kommt in der Runde gleich noch einmal.
    $("#cgive").onclick = () => { $$(".choice", area).forEach(x => { if (opts[+x.dataset.i] === sol) x.classList.add("right"); }); done("bad", ""); };
    $$(".choice", area).forEach(b => b.onclick = () => {
      const ok = opts[+b.dataset.i] === sol;
      $$(".choice", area).forEach(x => { if (opts[+x.dataset.i] === sol) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      done(ok ? "good" : "bad", ok ? "" : opts[+b.dataset.i]);
    });
  } else if (mode === "tiles") tilesUi(area, sol, card.level, done);
  else if (mode === "speak") speakUi(area, sol, done, pool.length >= 3 ? choiceOpts(card, sol, dir, pool) : null);
  else keyboardUi(area, sol, kdir, done, kdir === "de-en" && S.input !== "keyboard" && !spellDay ? () => {
    R.helped = true; tilesUi(area, sol, card.level, (res, typed) => done(res === "bad" ? "bad" : "near", typed)); } : null);
}
function renderPreview(card) {
  R.seen[card.id] = 1;
  R.queue.shift(); R.queue.splice(Math.min(R.queue.length, 2), 0, card.id);
  const m = card.mn && (card.mn.find(x => x[0] === "b") || card.mn[0]);
  const hot = hotSpot(card, card.en);
  app.replaceChildren(h(`${roundHead()}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">Erst anschauen</span>
        ${canHear() ? `<button class="speak" id="hear">${ICON.speaker}Anhören</button>` : ""}</div>
      <span class="newtag">Neues Wort</span>
      <div class="q">${hot ? spellHtml(card.en, hot, "spellq") : esc(card.en)}</div>
      <p class="pde">${esc(card.de)}</p>
      ${card.ex ? `<div class="extra"><i>${esc(card.ex)}</i></div>` : ""}
      ${m ? mnemonicHtml(m, tileTarget(card.en)) : ""}
      <p class="muted small" style="text-align:center">Gleich legst du es selbst.</p>
      <button class="btn wide" id="next">Hab ich mir angeschaut</button>
    </div>`));
  bindQuit();
  if ($("#hear")) $("#hear").onclick = () => say(card.en);
  if (canHear()) say(card.en);
  playMnemo($("#icard"));
  const nx = $("#next"); nx.focus({ preventScroll: true }); nx.onclick = renderCard;
  // „Kenn ich schon“ ist raus (Davids Wunsch 2026-12-14): Bekanntes kommt über die Kachel „Sortieren“ in den Kasten.
  if ($("#known")) $("#known").onclick = () => { R.known[card.id] = 1; R.queue.splice(R.queue.indexOf(card.id), 1); R.queue.unshift(card.id); renderCard(); };
}
// ---------- Schreibwort: zweimal „Fast“ beim selben Wort ----------
// Die Stelle kommt aus dem echten Fehler (frend → „ie“). Dann: 1. Stelle aus 3 wählen, 2. Stelle selbst tippen, 3. morgen ganzes Wort ohne Hilfe.
function spotOf(typed, word) {
  const a = String(typed || "").toLowerCase().replace(/\s+/g, " ").trim(), b = word.toLowerCase();
  if (!a || a === b) return null;
  let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let q = 0; while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
  let at = p, end = b.length - q, wAt = p, wEnd = a.length - q;
  if (end - at < 2) {   // mindestens 2 Buchstaben, damit die Stelle sichtbar ist; Vokal zu Vokal, Konsonant zu Konsonant (fr|ie|nd, w|ea|ther, chi|ck|en)
    const V = ch => /[aeiouy]/.test(ch), c = b[at] || b[at - 1] || "", fits = ch => ch && ch !== " " && V(ch) === V(c);
    const right = end < b.length && (fits(b[end]) || at === 0 || !fits(b[at - 1]));
    if (right) { end++; wEnd++; } else if (at > 0) { at--; wAt--; }
  }
  if (end - at > 4 || end - at < 1) return null;   // großer Fehler: kein Schreibfehler an einer Stelle
  return { at, len: end - at, wrong: a.slice(wAt, Math.max(wAt, wEnd)) };
}
function spellTrack(card, result, typed) {
  if (card.spell && result === "good") { delete card.spell; card.nearN = 0; return; }
  if (result !== "near") return;
  const sp = spotOf(typed, tileTarget(card.en)); if (!sp) return;
  card.sp = sp; card.nearN = (card.nearN || 0) + 1;
  if (card.nearN >= 2) { card.spell = 1; card.due = today() + DAY; R.spot = R.spot || {}; R.spot[card.id] = 1; R.queue.splice(Math.min(R.queue.length, 1), 0, "s|" + card.id); }
}
function spotOptions(right, wrong) {
  const out = [right];
  if (wrong && wrong !== right) out.push(wrong);
  const alt = [];
  TRAPS.forEach(([re, ch]) => { if (re.test(right)) alt.push(right.replace(re, ch)); });
  if (right.length >= 2) alt.push(right[1] + right[0] + right.slice(2));
  for (let i = 0; i < right.length - 1; i++) if (right[i] === right[i + 1]) alt.push(right.slice(0, i) + right.slice(i + 1));
  if (right.length === 2 && right[0] !== right[1]) alt.push(right[0] + right[0], right[1] + right[1]);
  shuffle(alt).forEach(x => { if (out.length < 3 && x && !out.includes(x)) out.push(x); });
  return shuffle(out);
}
function renderSpot(id) {
  const card = S.cards.find(c => c.id === id), sp = card && card.sp;
  if (!sp) { R.queue.shift(); return renderCard(); }
  const word = tileTarget(card.en), right = word.slice(sp.at, sp.at + sp.len), step = R.spot[id] || 1;
  const sm = card.mn && card.mn.find(x => x[0] === "s");
  const gap = `<span class="spotgap" id="gap">${"_".repeat(sp.len).split("").join(" ")}</span>`;
  app.replaceChildren(h(`${roundHead()}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">Schreibwort · ${step === 1 ? "die schwierige Stelle" : "Stelle selbst schreiben"}</span></div>
      <span class="newtag">✏️ Nur diese Stelle</span>
      <p class="pde">${esc(card.de)}</p>
      <div class="q spotword">${esc(word.slice(0, sp.at))}${gap}${esc(word.slice(sp.at + sp.len))}</div>
      ${sm ? mnemonicHtml(sm, word) : ""}
      <div id="answerArea"></div><div id="fb"></div>
    </div>`));
  bindQuit(); playMnemo($("#icard"));
  const area = $("#answerArea");
  const fin = ok => {
    tick(); $$("#answerArea button, #answerArea input").forEach(x => x.disabled = true);
    $("#gap").textContent = right; $("#gap").classList.add(ok ? "ok" : "no");
    R.queue.shift();
    if (ok && step === 1) { R.spot[id] = 2; R.queue.splice(Math.min(R.queue.length, 2), 0, "s|" + id); }
    else if (!ok) R.queue.splice(Math.min(R.queue.length, 2), 0, "s|" + id);
    sound(ok ? "good" : "bad");
    $("#fb").replaceChildren(h(`<div class="feedback ${ok ? "good" : "bad"}"><strong>${ok ? "Genau!" : "Noch nicht."}</strong>
      <span class="fbtext">${ok ? (step === 1 ? "Gleich schreibst du die Stelle selbst." : "Morgen kommt das ganze Wort ohne Hilfe.") : `Richtig ist: <span class="sol">${spellHtml(word, sp, "sol mword")}</span>`}</span></div>
      <button class="btn wide${ok ? " auto" : ""}" id="next" style="margin-top:12px">Weiter</button>`));
    if (canHear()) say(card.en);
    if (ok) addXp(4);
    save(); nextButton(ok);
  };
  if (step === 1) {
    const opts = spotOptions(right, sp.wrong);
    area.replaceChildren(h(`<div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}">${esc(o)}</button>`).join("")}</div>`));
    $$(".choice", area).forEach(b => b.onclick = () => {
      const ok = opts[+b.dataset.i] === right;
      $$(".choice", area).forEach(x => { if (opts[+x.dataset.i] === right) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      fin(ok);
    });
  } else {
    area.replaceChildren(h(`<form id="f" autocomplete="off"><input class="answer" id="ans" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${sp.len + 2}" placeholder="nur die Lücke …" aria-label="Fehlende Buchstaben">
      <button class="btn wide" type="submit" style="margin-top:12px">Prüfen</button></form>`));
    const inp = $("#ans"); setTimeout(() => inp.focus({ preventScroll: true }), 50);
    $("#f").onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return; fin(inp.value.trim().toLowerCase() === right.toLowerCase()); };
  }
}
// Multiple Choice richtig = nur erkannt. Das Wort kommt gleich noch einmal zum selbst Legen, erst das zählt fürs Fach.
function choiceOk(card) {
  tick();
  $$("#answerArea button").forEach(x => x.disabled = true);
  const dl = dayLog(); dl.ans++; dl.right++;
  R.seen[card.id] = 1;
  R.queue.shift(); R.queue.splice(Math.min(R.queue.length, 2), 0, card.id);
  sound("good");
  $("#fb").replaceChildren(h(`<div class="feedback good"><strong>Richtig erkannt!</strong><span class="fbtext">Gleich legst du es selbst.</span></div>
    <button class="btn wide auto" id="next" style="margin-top:12px">Weiter</button>`));
  if (canHear()) say(card.en);
  addXp(4); checkGoal(); save();
  nextButton(true);
}

// Deutsch → Englisch: Das Wort wird aus Buchstaben-Kacheln gelegt. Leerzeichen, Satzzeichen und ein "to" am Anfang stehen schon da.
function tileTarget(sol) { return sol.split(/\s*[,;]\s*|\s+\/\s+/)[0].replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim() || sol.trim(); }
const DECOYS = "eaiotnsrhldcumwfgypbvk";
// Fehlerfallen: Buchstaben, die deutsche Kinder an dieser Stelle gern verwechseln (friend → i/e, yes → j, very → w).
// Höchstens 3 der 5 Extra-Kacheln sind Fallen, damit ein ähnlicher Buchstabe nicht immer falsch ist.
const TRAPS = [[/e/, "i"], [/i/, "e"], [/y/, "i"], [/y/, "j"], [/a/, "e"], [/u/, "a"], [/o/, "u"], [/w/, "v"], [/v/, "w"], [/c/, "k"], [/k/, "c"],
  [/th/, "d"], [/th/, "s"], [/sh/, "c"], [/ch/, "s"], [/ph/, "f"], [/qu/, "k"], [/s/, "z"], [/z/, "s"], [/er\b/, "a"], [/ou/, "a"]];
function trapLetters(word) {
  const w = word.toLowerCase(), out = [];
  TRAPS.forEach(([re, ch]) => { if (re.test(w) && !out.includes(ch)) out.push(ch); });
  return out;
}
// Davids Wunsch: Akzente sollen nicht durch die einzige passende Kachel verraten werden. Zu jedem Buchstaben mit Akzent
// kommt die Form ohne Akzent oder mit dem anderen Akzent dazu (c neben ç, è neben é).
const ACC_TRAPS = { "é": ["e", "è"], "è": ["é", "e"], "ê": ["e", "è"], "ë": ["e"], "à": ["a", "â"], "â": ["a", "à"], "ç": ["c"], "î": ["i"], "ï": ["i"],
  "ô": ["o"], "û": ["u", "ù"], "ù": ["u", "û"], "á": ["a"], "í": ["i"], "ó": ["o"], "ú": ["u"], "ñ": ["n"], "ü": ["u"] };
function accTraps(word) {
  const out = [];
  [...word.toLowerCase()].forEach(ch => (ACC_TRAPS[ch] || []).forEach(x => { if (!out.includes(x)) out.push(x); }));
  return out;
}
function tilesUi(area, sol, level, done) {
  const target = tileTarget(sol);
  let pre = "", body = target;
  if (isEn() && /^to [^ ]/.test(body)) { pre = "to"; body = body.slice(3); }
  const chars = [...body], isLetter = ch => /\p{L}/u.test(ch);
  const letters = chars.filter(isLetter);
  if (letters.length > 22) return keyboardUi(area, sol, "de-en", done);
  const n = level >= 3 ? 8 : 5, decoys = isEn() ? shuffle(trapLetters(body)).slice(0, level >= 3 ? 5 : 3) : accTraps(body).slice(0, n);   // am Ende bleiben 5 (ab Fach 3: 8) Buchstaben übrig
  while (decoys.length < n) { const d = pick([...DECOYS]); if (!decoys.includes(d)) decoys.push(d); }
  const pool = shuffle([...letters, ...decoys]).map(ch => ({ ch, used: false }));
  const holes = letters.length, filled = [];
  let fresh = -1;
  const draw = () => {
    let fi = 0;
    const words = [[]];
    if (pre) words[0].push(`<span class="lfix">${pre}</span>`), words.push([]);
    chars.forEach(ch => {
      if (ch === " ") { words.push([]); return; }
      const w = words[words.length - 1];
      if (!isLetter(ch)) { w.push(`<span class="lfix">${esc(ch)}</span>`); return; }
      const k = fi++, pi = filled[k];
      w.push(pi === undefined ? `<span class="lslot${k === filled.length ? " cur" : ""}"></span>`
        : `<button class="lslot full${k === fresh ? " just" : ""}" data-back="${k}" aria-label="${esc(pool[pi].ch)} entfernen">${esc(pool[pi].ch)}</button>`);
    });
    // Lange Wörter (l'après-midi): Kästchen schrumpfen, damit das Wort in die Karte passt (sonst ragt es auf schmalen Handys links und rechts hinaus)
    const most = Math.max(1, ...words.map(w => w.length)), room = (area.clientWidth || 300) - 4;
    const sw = Math.max(18, Math.min(34, Math.floor((room - (most - 1) * 4) / most)));
    area.replaceChildren(h(`<div class="letters" aria-label="Dein Wort" style="--sw:${sw}px">${words.filter(w => w.length).map(w => `<span class="lword">${w.join("")}</span>`).join("")}</div>
      <div class="lpool">${pool.map((p, i) => `<button class="ltile" data-take="${i}" ${p.used ? "disabled" : ""}>${esc(p.ch)}</button>`).join("")}</div>
      <div class="row lrow"><button class="link" id="lback" ${filled.length ? "" : "disabled"}>⌫ Zurück</button><button class="link" id="lgive">Weiß ich nicht</button></div>`));
    $$("[data-take]", area).forEach(b => b.onclick = () => {
      const i = +b.dataset.take; if (pool[i].used || filled.length >= holes) return;
      pool[i].used = true; filled.push(i); fresh = filled.length - 1; sound("tap"); draw();
      if (filled.length === holes) finish();
    });
    $$("[data-back]", area).forEach(b => b.onclick = () => { const k = +b.dataset.back; pool[filled[k]].used = false; filled.splice(k, 1); fresh = -1; draw(); });
    $("#lback").onclick = () => { if (!filled.length) return; pool[filled.pop()].used = false; fresh = -1; draw(); };
    $("#lgive").onclick = () => done("bad", "");
  };
  const finish = () => {
    let fi = 0;
    const typed = (pre ? pre + " " : "") + chars.map(ch => isLetter(ch) ? pool[filled[fi++]].ch : ch).join("");
    done(norm(typed) === norm(target) ? "good" : check(typed, sol), typed);
  };
  draw();
}

// Englisch → Deutsch: sagen statt tippen. Klappt das Mikrofon nicht, wird die Karte umgedreht und selbst bewertet.
function deForms(sol) {
  const out = new Set();
  [sol, sol.replace(/\([^)]*\)/g, ""), sol.replace(/[()]/g, "")].forEach(b => alts(b).forEach(a => {
    a = a.replace(/[.!?]/g, "").trim(); out.add(a); out.add(a.replace(/^(der|die|das|ein|eine|sich)\s+/, ""));
  }));
  return [...out].filter(Boolean);
}
function checkSpoken(heard, sol) {
  const x = norm(heard).replace(/[.,!?]/g, ""), xs = x.replace(/^(der|die|das|ein|eine|einen|sich)\s+/, "");
  return deForms(sol).some(o => o === x || o === xs || (o.length >= 5 && lev(xs, o) <= 1) || (o.length >= 3 && ` ${x} `.includes(` ${o} `)));
}
// Ohne Mikrofon (oder auf Wunsch): Auswahl aus 4 statt „Gewusst / Nicht gewusst“, denn Kinder schätzen sich oft zu gut ein.
function speakUi(area, sol, done, opts) {
  let over = false;
  const flip = () => { $("#flip").classList.add("turned"); sound("flip"); };
  const choose = () => {
    if (over) return; stopListening();
    if (!opts) {   // zu wenige Wörter im Kasten für eine Auswahl: wie früher umdrehen
      over = true; flip();
      area.replaceChildren(h(`<p class="muted small" style="text-align:center">Wusstest du es?</p>
        <div class="choices"><button class="choice yes" id="yes">✓ Gewusst</button><button class="choice no" id="no">✗ Nicht gewusst</button></div>`));
      $("#yes").onclick = () => done("good", ""); $("#no").onclick = () => done("bad", "");
      return;
    }
    area.replaceChildren(h(`<div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}">${esc(o)}</button>`).join("")}</div>
      <div class="row lrow"><button class="link" id="sgive">Weiß ich nicht</button></div>`));
    $$(".choice", area).forEach(b => b.onclick = () => {
      if (over) return; over = true;
      const ok = opts[+b.dataset.i] === sol;
      $$(".choice", area).forEach(x => { if (opts[+x.dataset.i] === sol) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      flip(); done(ok ? "good" : "bad", ok ? "" : opts[+b.dataset.i]);
    });
    $("#sgive").onclick = () => { if (over) return; over = true; flip(); done("bad", ""); };
  };
  if (!SR) return choose();
  area.replaceChildren(h(`<div class="speakbox">
    <button class="bigmic" id="bigmic">${ICON.mic}<span>Sag es auf Deutsch</span></button><p class="muted small" id="heard" aria-live="polite"></p>
    <button class="btn ghost wide" id="turn">Lieber auswählen</button></div>`));
  $("#turn").onclick = choose;
  $("#bigmic").onclick = () => listenDe(sol, (ok, heard) => {
    if (over) return;
    if (ok) { over = true; flip(); done("good", heard); }
    else $("#heard").textContent = heard ? `Ich habe „${heard}“ verstanden. Sag es noch einmal oder wähl aus.` : "Nichts gehört. Tipp noch einmal aufs Mikrofon.";
  }, choose);
}
function listenDe(sol, cb, fallback) {
  if (rec) { stopListening(); return; }
  const mic = $("#bigmic");
  rec = new SR(); rec.lang = "de-DE"; rec.interimResults = false; rec.maxAlternatives = 5;
  mic.classList.add("listening");
  rec.onresult = e => {
    const heard = [...e.results[0]].map(a => a.transcript.trim());
    const hit = heard.find(a => checkSpoken(a, sol));
    cb(!!hit, hit || heard[0] || "");
  };
  rec.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") { toast("Das Mikrofon ist nicht freigegeben. Dreh die Karte um."); fallback(); }
    else if (e.error === "no-speech") cb(false, "");
    else if (e.error !== "aborted") { toast("Die Spracheingabe hat nicht geklappt."); fallback(); }
  };
  rec.onend = () => { rec = null; mic.classList.remove("listening"); };
  try { rec.start(); } catch (e) { stopListening(); fallback(); }
}

// Sonderzeichen-Tasten unter dem Eingabefeld, je Sprache (sprachen.js: tasten)
function accKeys() { return (PROFIL && PROFIL.tasten) || []; }
// Tastatur, wie früher: tippen oder mit dem Mikrofon sprechen bzw. buchstabieren
function keyboardUi(area, sol, dir, done, help) {
  const lname = lname0(), lang = dir === "de-en" ? L().code : "de-DE";
  const mic = SR && !!lang, spellOk = /^(en|de)/.test(lang);
  area.replaceChildren(h(`<form id="f" autocomplete="off">
    <div class="answerRow">
      <input class="answer" id="ans" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"
        placeholder="${dir === "de-en" ? `auf ${esc(lname)} …` : "auf Deutsch …"}" aria-label="Deine Antwort">
      ${mic ? `<button type="button" class="mic" id="mic" aria-label="${S.speechMode === "spell" && spellOk ? "Buchstabieren" : "Sprechen"}">${ICON.mic}</button>` : ""}
    </div>
    ${mic && spellOk ? `<div class="speechModes" style="margin-top:8px">Mikrofon:
      <button type="button" class="chip" data-sm="say" aria-pressed="${S.speechMode === "say"}">Wort sagen</button>
      <button type="button" class="chip" data-sm="spell" aria-pressed="${S.speechMode === "spell"}">Buchstabieren</button></div>`
      : mic ? ""
      : `<p class="hint" style="margin-top:8px">Tipp: Mit dem Mikrofon der Handy-Tastatur kannst du auch sprechen.</p>`}
    ${dir === "de-en" && accKeys().length ? `<div class="frkeys acckeys">${accKeys().map(c => `<button type="button" data-c="${c}">${c}</button>`).join("")}</div>` : ""}
    <button class="btn wide" type="submit" style="margin-top:12px">Prüfen</button>
    <div class="row lrow">${help ? '<button type="button" class="link" id="khelp">Buchstaben zeigen</button>' : ""}<button type="button" class="link" id="kgive">Weiß ich nicht</button></div></form>`));
  const inp = $("#ans");
  if (help) $("#khelp").onclick = () => { stopListening(); help(); };
  $("#kgive").onclick = () => { stopListening(); inp.disabled = true; $$("button", area).forEach(b => b.hidden = true); done("bad", ""); };
  if (!mic) setTimeout(() => inp.focus({ preventScroll: true }), 50);
  $$("[data-sm]", area).forEach(b => b.onclick = () => {
    S.speechMode = b.dataset.sm; save();
    $$("[data-sm]", area).forEach(x => x.setAttribute("aria-pressed", x === b));
  });
  if (mic) $("#mic").onclick = () => listen(inp, sol, lang, spellOk);
  $$(".acckeys button", area).forEach(b => b.onclick = () => {
    const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.c + inp.value.slice(inp.selectionEnd ?? p);
    inp.focus(); inp.setSelectionRange(p + 1, p + 1);
  });
  $("#f").onsubmit = e => {
    e.preventDefault(); if (!inp.value.trim()) return;
    stopListening();
    inp.disabled = true; $$("button", e.target).forEach(b => b.hidden = true); $(".speechModes") && ($(".speechModes").hidden = true);
    done(check(inp.value, sol), inp.value);
  };
}

let rec = null;
function stopListening() { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } $$("#mic, #bigmic").forEach(m => m.classList.remove("listening")); }
function listen(inp, sol, lang, spellOk) {
  if (rec) { stopListening(); return; }
  const mic = $("#mic");
  rec = new SR(); rec.lang = lang; rec.interimResults = false; rec.maxAlternatives = 5;
  mic.classList.add("listening");
  rec.onresult = e => {
    const alts = [...e.results[0]].map(a => a.transcript);
    let text;
    if (S.speechMode === "spell" && spellOk) text = spellToWord(alts[0], lang);
    else text = alts.find(a => check(a, sol) === "good") || alts[0];
    inp.value = text.trim();
  };
  rec.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Das Mikrofon ist nicht freigegeben. Erlaube es in den Browser-Einstellungen.");
    else if (e.error === "no-speech") toast("Nichts gehört. Tipp noch einmal aufs Mikrofon.");
    else if (e.error !== "aborted") toast("Die Spracheingabe hat nicht geklappt.");
  };
  rec.onend = () => { rec = null; mic.classList.remove("listening"); if (inp.value) inp.focus({ preventScroll: true }); };
  try { rec.start(); } catch (e) { stopListening(); }
}

function markDiff(input, sol) {
  const a = norm(input); let out = "", j = 0;
  for (let i = 0; i < sol.length; i++) {
    const ch = sol[i];
    if (a[j] !== undefined && a[j] === ch.toLowerCase()) { out += esc(ch); j++; }
    else { out += `<mark>${esc(ch)}</mark>`; if (a.length > sol.length) j++; }
  }
  return out;
}
function aiQuestion(card) {
  const n = L().name;
  return `Erkläre einem Kind aus der 5. Klasse kurz das Wort „${card.en}“ (${n}, auf Deutsch: ${card.de}). Gib eine einfache Erklärung, zwei kurze Beispielsätze auf ${n} mit Übersetzung und eine Eselsbrücke zum Merken. Antworte auf Deutsch.`;
}
// Eselsbrücke passend zum Fehler: Schreibfehler → Schreibweise, falsches Wort gewählt → Verwechslung, gar nicht gewusst → Bedeutung.
function pickMnemonic(card, result, typed, dir) {
  if (result === "good") return null;
  const own = myMnemonic(card); if (own) return own;
  const m = card.mn; if (!m) return null;
  const by = k => m.filter(x => x[0] === k);
  const t = norm(typed || "");
  const vs = t && by("v").find(x => x[3] && alts(x[3]).includes(t));
  if (vs) return vs;
  const spelling = dir === "de-en" && t && (result === "near" || lev(t, norm(tileTarget(card.en))) <= 3);
  return (spelling ? by("s")[0] : null) || by("b")[0] || by("s")[0] || by("v")[0] || null;
}
// Vom Kind gewählte Merkhilfe (Wortmonster): eigene (mo) oder eine der vorhandenen (mnp)
function myMnemonic(card) {
  if (card.mo) return ["b", "💡", card.mo];
  return card.mn && Number.isInteger(card.mnp) && card.mn[card.mnp] || null;
}
// Das gesuchte Wort in einem Hinweis verdecken: neighbour → n________
function maskWord(text, word) {
  const w = String(word || "").trim(); if (!w) return text;
  const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  return String(text || "").replace(re, m => m[0] + m.slice(1).replace(/[^\s]/g, "_"));
}
// Schwierige Stelle der Schreibweise: der fett markierte Teil der Schreib-Eselsbrücke, der im Wort vorkommt (gr**e**y → "e").
function hotSpot(card, word) {
  const s = card.mn && card.mn.find(x => x[0] === "s"); if (!s || !word) return null;
  const w = word.toLowerCase();
  for (const [, b] of s[2].matchAll(/\*\*(.+?)\*\*/g)) {
    const k = b.toLowerCase(), at = w.indexOf(k);
    if (at >= 0 && k.length < w.length) return { at, len: k.length };
  }
  return null;
}
function spellHtml(word, hot, cls = "mword") {
  return `<span class="${cls}">${[...word].map((ch, i) => `<span class="${hot && i >= hot.at && i < hot.at + hot.len ? "hot" : ""}" style="--d:${i}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}</span>`;
}
function mnemonicHtml(x, word) {
  const fr = x[1].split("|");
  const spell = x[0] === "s" && word ? spellHtml(word, hotSpot({ mn: [x] }, word)).replace("<span", '<span aria-hidden="true"') : "";
  return `<div class="mnemo"><span class="mnemo-pic" aria-hidden="true" data-frames="${esc(x[1])}">${esc(fr[0])}</span>
    <span><b class="mnemo-k">Eselsbrücke</b>${spell}${gmark(x[2])}</span></div>`;
}
// Lob zur Aufgabe, nicht zur Person: Was genau war richtig? (Leitfaden R4)
function praiseFor(card, dir, firstTime, from) {
  if (!firstTime) return "Jetzt sitzt es. Genau dafür kam es noch einmal.";
  if (card.spell || (card.sp && card.nearN)) { const w = tileTarget(card.en), sp = card.sp; return sp ? `Diesmal mit ${esc(w.substr(sp.at, sp.len))} an der richtigen Stelle.` : "Richtig geschrieben."; }
  if (dir === "hear") return "Richtig gehört und geschrieben.";
  if (dir === "cloze") return "Richtig eingesetzt.";
  if (dir === "en-de") return "Richtig verstanden.";
  if (R.mode === "keyboard") return from >= 4 ? "Ohne Hilfe richtig geschrieben." : "Richtig geschrieben.";
  if (R.mode === "tiles") return "Richtig gelegt.";
  return "";
}
function answered(card, result, sol, dir, typed) {
  if (R.mode === "choice" && result === "good" && !R.practice && !R.seen[card.id]) return choiceOk(card);
  tick();
  $$("#answerArea button, #answerArea input").forEach(x => x.disabled = true);
  const firstTime = !(card.id in R.first), from = card.level;
  const dl = dayLog(); dl.ans++; if (result !== "bad") dl.right++;
  if (firstTime && !R.practice) { delete card.chk; taskDone(); }
  if (firstTime) { R.first[card.id] = result; if (result !== "bad") R.good++; if (!R.practice) grade(card, result); else if (R.unit === PICK && card.level === 0) { if (result !== "bad") grade(card, "good"); }   // Spezielles Üben: neue Wörter kommen in Fach 1, weiter geht es nur in der Tagesrunde
      else if (card.level > 0) { if (result === "bad") grade(card, "bad"); else if (result === "good") rest(card); } }
  if (firstTime && !R.practice && R.known && R.known[card.id] && from === 0 && result === "good") { card.level = 2; card.st = 4; card.df = 5; card.ivl = 3; card.due = spreadDue(2, 4); }
  // Hilfe nach Fehlern: Fehler werden nach Tagen gezählt. Erster Fehlertag wie bisher, am zweiten gibt es Hilfe passend zum Fehler,
  // am dritten wird das Wort zum Wortmonster. „Saß schon“ = war schon einmal in Fach 3 oder höher.
  const sass = Math.max(card.top || 0, from) >= 3;
  let stufe = 0;
  if (firstTime && !R.practice && !R.mock && dir !== "verb" && !(result === "near" && R.helped)) {
    const r = LERN.fehlerTag(card.fx, result, dayKey());
    if (r.fx) card.fx = r.fx; else delete card.fx;
    if (r.neu) stufe = r.stufe;
  }
  if (!R.practice) card.top = Math.max(card.top || 0, card.level);
  // Verwechslung: Die Antwort ist ein anderes Wort aus dem Kasten. Beide werden als Paar gemerkt und gleich zusammen abgefragt.
  const side = dir === "en-de" ? "de" : "en";
  const mix = result === "bad" && typed && dir !== "verb" ? cardsL().find(c => c.id !== card.id && c[side] && check(typed, c[side]) === "good") : null;
  if (mix) { card.cf = mix.id; mix.cf = card.id; if (!R.practice && mix.level > 0 && !R.queue.includes(mix.id) && !R.done.has(mix.id)) { R.queue.splice(Math.min(R.queue.length, 1), 0, mix.id); R.total++; } }
  // Beim freien Üben: falsch rutscht zwei Fächer zurück, richtig bleibt im Fach und die Wartezeit beginnt von vorn.
  const to = card.level, moved = firstTime && !R.practice, slipped = firstTime && R.practice && to < from, rested = firstTime && R.practice && result === "good" && to > 0;
  R.queue.shift();
  const ex = exam();
  if (firstTime && ex && ex.units.includes(card.unit) && (!R.practice || R.mock) && R.mode !== "choice") {
    const dk = dayKey();
    if (result === "good" && !R.helped && R.mode === "keyboard") { if (card.xday !== dk) card.xok = (card.xok || 0) + 1; }   // nur selbst getippt zählt
    else if (result === "bad") card.xok = Math.max(0, (card.xok || 0) - 1);
    card.xday = dk;
  }
  if (result === "bad" && !R.mock) R.queue.splice(Math.min(R.queue.length, 3), 0, card.id);   // kommt in dieser Runde gleich noch einmal
  else R.done.add(card.id);
  if (result === "bad") { R.combo = 0; card.miss = (card.miss || 0) + 1; }
  else if (firstTime) { R.combo++; R.best = Math.max(R.best, R.combo); }
  if (moved && from < 3 && to >= 3) { R.sat++; dl.sat = (dl.sat || 0) + 1; }
  if (firstTime && !R.practice && dir !== "en-de" && dir !== "verb") spellTrack(card, result, typed);
  // Zweiter Fehlertag: Hilfe je nach Fehlerart (verwechselt: das Paar oben; falsch geschrieben: nur die Stelle;
  // nicht gewusst: erst ein Hinweis, dann selbst; saß noch nie: noch einmal ganz ansehen und in Teilen schreiben)
  let art = "";
  if (stufe === 2 && !mix) {
    const word = tileTarget(card.en), sp = dir === "de-en" && typed ? spotOf(typed, word) : null;
    if (sp) {
      art = "spell"; card.sp = sp; card.spell = 1; R.spot = R.spot || {}; R.spot[card.id] = 1;
      if (!R.queue.includes("s|" + card.id)) R.queue.splice(Math.min(R.queue.length, 1), 0, "s|" + card.id);
    } else if (result === "bad" && !sass) { art = "again"; R.queue.unshift("p|" + card.id); }
    else if (result === "bad" && dir === "de-en") art = "hint";
  }
  if (moved && to > from && result === "good") dl.up = (dl.up || 0) + 1;
  monsterHit(card, from, to, result, moved);
  if (result !== "bad" && firstTime) dl.combo = Math.max(dl.combo || 0, R.combo);
  if (moved) { if (to > from && result === "good") R.up++; else if (to < from) R.down++; }
  flyCard(from, to, result !== "bad", card.en);   // jede gezogene Karte geht sichtbar zurück, auch beim freien Üben
  sound(result === "bad" ? "bad" : "good");
  const where = slipped ? `Zurück in Fach ${to}, kommt morgen wieder.` : rested ? `Bleibt in Fach ${to}, kommt ${whenText(card)} wieder.` : !moved ? "" : from === 0 ? `Ab in Fach ${to}, kommt ${whenText(card)} wieder.`
    : to > from ? `Weiter in Fach ${to}, kommt ${whenText(card)} wieder.` : to < from ? `Zurück in Fach ${to}, kommt morgen wieder.` : `Bleibt in Fach ${to}, kommt ${whenText(card)} wieder.`;
  const msg = result === "good" ? ["good", "Richtig!", praiseFor(card, dir, firstTime, from)]
    : result === "near" && R.helped ? ["near", "Richtig, mit Hilfe.", "Bleibt im Fach. Nächstes Mal schaffst du es allein."]
    : art === "spell" ? [result, result === "near" ? "Fast!" : "Noch nicht.", `Das war schon der zweite Fehler. Wir üben gleich nur die Stelle, die nicht klappt: <span class="sol">${typed ? markDiff(typed, sol) : esc(sol)}</span>`]
    : result === "near" && card.spell && R.spot && R.spot[card.id] ? ["near", "Fast! Das ist jetzt ein Schreibwort.", `Wir üben gleich nur die schwierige Stelle: <span class="sol">${typed ? markDiff(typed, sol) : esc(sol)}</span>`]
    : result === "near" && card.fv && !typed ? ["near", "Fast! Ein Fehler war dabei.", `So heißt die Reihe: <span class="sol">${esc(sol)}</span>`]
    : result === "near" ? ["near", "Fast!", `Achte auf die Schreibweise: <span class="sol">${typed ? markDiff(typed, sol) : esc(sol)}</span>`]
    : ["bad", "Noch nicht.", `${typed && norm(typed) !== norm(sol) ? `Deine Antwort: <s class="gwrong">${esc(typed)}</s><br>` : ""}Richtig ist: <span class="sol">${esc(sol)}</span><span class="small">Das Wort kommt in dieser Runde gleich noch einmal.</span>`];
  // Welt: das Haus des Wortes leuchtet kurz auf (ca. 1 s), wenn es neu gebaut wird oder eine Stufe wächst (Fach 3, 5, 7 wie in der Welt)
  const hs = moved && result === "good" && PROFIL.welt ? [7, 5, 3].find(f => from < f && to >= f) : 0;
  const haus = hs ? `<span class="hauschip f${hs}">${HAUS_SVG}<span>${hs === 3 ? `Neues Haus ${esc(weltOrt())}` : hs === 5 ? "Dein Haus bekommt Blumen" : "Goldenes Dach für dein Haus"}</span></span>` : "";
  const mn = pickMnemonic(card, result, typed, dir);
  const hot = dir === "de-en" && hotSpot(card, sol);
  if (hot && result === "bad") msg[2] = msg[2].replace(`<span class="sol">${esc(sol)}</span>`, spellHtml(sol, hot, "sol mword"));
  if (hot && result === "good" && !mn) msg[2] = `Merk dir die Stelle: ${spellHtml(sol, hot, "sol mword")}`;
  if (art === "again") msg[2] += `<span class="small">Das war schon der zweite Fehler. Gleich schaust du dir das Wort noch einmal in Ruhe an.</span>`;
  const born = firstTime && (R.mon || []).some(x => x.id === card.id && x.born);
  const bot = BOTS[S.bot] || BOTS.chatgpt;
  const show = () => {
  $("#fb").replaceChildren(h(`<div class="feedback ${msg[0]}"><strong>${msg[1]}</strong>${msg[2] ? `<span class="fbtext">${msg[2]}</span>` : ""}
      ${where ? `<span class="fachinfo">${where}</span>` : ""}${haus}
      ${dir === "hear" || dir === "cloze" ? `<span class="fbtext">= ${esc(card.de)}</span>` : ""}
      ${mix ? `<div class="pair"><b>Verwechselt mit:</b><span><b>${esc(mix.en)}</b> = ${esc(mix.de)}</span><span><b>${esc(card.en)}</b> = ${esc(card.de)}</span><span class="small">Gleich kommen beide noch einmal.</span></div>` : ""}
      ${mn ? mnemonicHtml(mn, tileTarget(card.en)) : ""}
      ${card.ex ? `<div class="extra"><i>${esc(card.ex)}</i></div>` : ""}
      ${born ? newMnemonicHtml(card) : ""}
      <div class="row">${canHear() ? `<button class="speak" id="say2">${ICON.speaker}${esc(card.en)}</button>` : ""}
      ${S.aiHelp ? `<a class="speak" id="ask" href="${esc(bot.url(aiQuestion(card)))}" target="_blank" rel="noopener">Frag ${esc(bot.name)}</a>` : ""}</div></div>
    <button class="btn wide${result === "good" ? " auto" : ""}" id="next" style="margin-top:12px">Weiter</button>`));
  if (canHear()) { $("#say2").onclick = () => say(card.en); if (result !== "bad") say(card.en); }
  playMnemo($("#fb"));
  if ($("#ask") && bot.copyFirst) $("#ask").onclick = () => { copyText(aiQuestion(card)); toast("Frage kopiert. Füge sie im Chat ein."); };
  if (born) bindNewMnemonic(card);
  nextButton(result === "good" && !born);
  };
  if (art === "hint") hintFirst(card, sol, ok => {
    if (ok) { msg[0] = "near"; msg[1] = "Mit dem Hinweis geschafft!"; msg[2] = `<span class="sol">${esc(sol)}</span><span class="small">Gleich kommt es noch einmal, dann ohne Hinweis.</span>`; }
    show();
  });
  else show();
  addXp(result === "bad" ? 0 : !firstTime ? 4 : (result === "good" ? 10 : 6) + (result === "good" ? Math.min(R.combo - 1, 5) * 2 : 0));
  checkGoal(); checkBadges();
  save();
}
// Nicht gewusst, obwohl das Wort schon saß: Lösung noch nicht zeigen, erst ein Hinweis und ein eigener Versuch
function hintFirst(card, sol, done) {
  const word = tileTarget(card.en), m = myMnemonic(card) || (card.mn && card.mn.find(x => x[0] === "b"));
  const ex = card.ex && card.ex.toLowerCase().includes(word.toLowerCase()) ? maskWord(card.ex, word) : "";
  const keys = accKeys();
  $("#fb").replaceChildren(h(`<div class="feedback near"><strong>Noch nicht. Erst ein Hinweis.</strong>
      <span class="fbtext">Du wusstest es schon einmal. Versuch es mit dem Hinweis noch einmal selbst.</span>
      ${ex ? `<div class="extra"><i>${esc(ex)}</i></div>` : ""}
      ${m ? mnemonicHtml(["b", m[1], maskWord(m[2], word)]) : ""}
      <span class="fbtext">Es fängt mit <b>${esc(word[0])}</b> an und hat ${[...word.replace(/\s/g, "")].length} Buchstaben.</span>
      <form id="hf" autocomplete="off" style="margin-top:8px"><input class="answer" id="hans" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Dein zweiter Versuch …" aria-label="Zweiter Versuch">
      ${keys.length ? `<div class="frkeys acckeys">${keys.map(c => `<button type="button" data-c="${c}">${c}</button>`).join("")}</div>` : ""}
      <button class="btn wide" type="submit" style="margin-top:12px">Prüfen</button></form></div>`));
  playMnemo($("#fb"));
  const inp = $("#hans"); setTimeout(() => inp.focus({ preventScroll: true }), 50);
  $$("#hf .acckeys button").forEach(b => b.onclick = () => { const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.c + inp.value.slice(inp.selectionEnd ?? p); inp.focus(); inp.setSelectionRange(p + 1, p + 1); });
  $("#hf").onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return; const ok = check(inp.value, sol) !== "bad"; sound(ok ? "good" : "bad"); done(ok); };
}
// Wortmonster: neue Merkhilfe aussuchen (eine andere vorhandene) oder selbst schreiben
function newMnemonicHtml(card) {
  const cur = myMnemonic(card), list = (card.mn || []).map((x, i) => [x, i]);
  return `<div class="monhelp"><b>Such dir eine neue Merkhilfe aus</b>
    <span class="small">„${esc(card.en)}“ war an drei Tagen falsch. Die alte Merkhilfe hat nicht gereicht.</span>
    ${list.length > 1 || (list.length && card.mo) ? `<div class="choices">${list.map(([x, i]) => `<button type="button" class="choice${cur === x ? " right" : ""}" data-mi="${i}">${gmark(x[2])}</button>`).join("")}</div>` : ""}
    <label class="small" for="ownmn">Oder schreib deine eigene:</label>
    <textarea id="ownmn" rows="2" maxlength="200" placeholder="Meine Merkhilfe …">${esc(card.mo || "")}</textarea>
    <button type="button" class="btn small" id="mnsave">Merkhilfe speichern</button></div>`;
}
function bindNewMnemonic(card) {
  $$(".monhelp .choice").forEach(b => b.onclick = () => {
    card.mnp = +b.dataset.mi; delete card.mo; save();
    $$(".monhelp .choice").forEach(x => x.classList.toggle("right", x === b)); toast("Diese Merkhilfe kommt ab jetzt.");
  });
  $("#mnsave").onclick = () => {
    const t = $("#ownmn").value.trim(); if (!t) return;
    card.mo = t.slice(0, 200); delete card.mnp; save();
    $$(".monhelp .choice").forEach(x => x.classList.remove("right")); toast("Deine Merkhilfe ist gespeichert.");
  };
}
// Zweiter Fehlertag bei einem Wort, das noch nie saß: noch einmal ganz ansehen, dann in Teilen schreiben
function renderAgain(id) {
  const card = S.cards.find(c => c.id === id);
  if (!card) { R.queue.shift(); return renderCard(); }
  const word = tileTarget(card.en), hot = hardPart(card, word), m = myMnemonic(card) || (card.mn && (card.mn.find(x => x[0] === "b") || card.mn[0]));
  app.replaceChildren(h(`${roundHead()}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">Noch einmal ganz ansehen</span>
        ${canHear() ? `<button class="speak" id="hear">${ICON.speaker}Anhören</button>` : ""}</div>
      <p class="muted small">Dieses Wort war an zwei Tagen falsch. Schau es dir in Ruhe noch einmal an.</p>
      <div class="q">${hot ? spellHtml(word, hot, "spellq") : esc(card.en)}</div>
      <p class="pde">${esc(card.de)}</p>
      ${card.ex ? `<div class="extra"><i>${esc(card.ex)}</i></div>` : ""}
      ${m ? mnemonicHtml(m, word) : ""}
      <p class="muted small" style="text-align:center">${hot ? "Gleich schreibst du es in Teilen." : "Gleich kommt es noch einmal."}</p>
      <button class="btn wide" id="next">Hab ich mir angeschaut</button>
    </div>`));
  bindQuit(); playMnemo($("#icard"));
  if (canHear()) { $("#hear").onclick = () => say(card.en); say(card.en); }
  $("#next").onclick = () => { R.queue.shift(); if (hot && L().code && !/^\s*$/.test(word)) R.queue.unshift(`t|${id}|1`); renderCard(); };
  $("#next").focus({ preventScroll: true });
}
// Schwere Stelle für das Schreiben in Teilen: aus der Schreib-Eselsbrücke, sonst eine typische Stelle (Doppelbuchstaben, Vokalpaare, gh, th …)
function hardPart(card, word) {
  if (word.length < 4 || word.length > 24) return null;
  const hs = hotSpot(card, word); if (hs) return hs;
  const re = /(.)\1|[aeiouyàâäéèêëîïôöùûüœáíóúñ]{2,}|gh|ph|th|ch|ck|qu|gn|wh|kn|wr|mb|sch/gi;
  let m, best = null;
  while ((m = re.exec(word))) { if (m.index > 0 || !best) { best = { at: m.index, len: m[0].length }; if (m.index > 0) break; } }
  return best || { at: Math.floor(word.length / 3), len: 2 };
}
// Schreiben in Teilen: 1 = nur die schwere Stelle fehlt, 2 = die zweite Hälfte fehlt. Danach kommt das ganze Wort wie gewohnt.
function renderParts(item) {
  const [, id, st] = item.split("|"), step = +st, card = S.cards.find(c => c.id === id);
  const word = card && tileTarget(card.en), hot = card && hardPart(card, word);
  if (!hot) { R.queue.shift(); return renderCard(); }
  const at = step === 1 ? hot.at : Math.ceil(word.length / 2), len = step === 1 ? hot.len : word.length - at, right = word.slice(at, at + len);
  const gap = `<span class="spotgap" id="gap">${"_".repeat(len).split("").join(" ")}</span>`;
  app.replaceChildren(h(`${roundHead()}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">In Teilen schreiben · ${step === 1 ? "die schwere Stelle" : "das halbe Wort"}</span></div>
      <p class="pde">${esc(card.de)}</p>
      <div class="q spotword">${esc(word.slice(0, at))}${gap}${esc(word.slice(at + len))}</div>
      <form id="f" autocomplete="off"><input class="answer" id="ans" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${len + 3}" placeholder="nur die Lücke …" aria-label="Fehlende Buchstaben">
      ${accKeys().length ? `<div class="frkeys acckeys">${accKeys().map(c => `<button type="button" data-c="${c}">${c}</button>`).join("")}</div>` : ""}
      <button class="btn wide" type="submit" style="margin-top:12px">Prüfen</button></form><div id="fb"></div>
    </div>`));
  bindQuit();
  const inp = $("#ans"); setTimeout(() => inp.focus({ preventScroll: true }), 50);
  $$("#f .acckeys button").forEach(b => b.onclick = () => { const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.c + inp.value.slice(inp.selectionEnd ?? p); inp.focus(); inp.setSelectionRange(p + 1, p + 1); });
  $("#f").onsubmit = e => {
    e.preventDefault(); if (!inp.value.trim()) return;
    tick(); const ok = inp.value.trim().toLowerCase() === right.toLowerCase();
    inp.disabled = true; $$("#f button").forEach(b => b.hidden = true);
    $("#gap").textContent = right; $("#gap").classList.add(ok ? "ok" : "no");
    R.queue.shift();
    if (ok && step === 1) R.queue.unshift(`t|${id}|2`);
    else if (!ok) R.queue.unshift(item);
    sound(ok ? "good" : "bad"); if (ok) addXp(4);
    $("#fb").replaceChildren(h(`<div class="feedback ${ok ? "good" : "bad"}"><strong>${ok ? "Genau!" : "Noch nicht."}</strong>
      <span class="fbtext">${ok ? (step === 1 ? "Jetzt fehlt mehr." : "Ein paar Karten später schreibst du das ganze Wort.") : `Richtig ist: ${spellHtml(word, { at, len }, "sol mword")}`}</span></div>
      <button class="btn wide${ok ? " auto" : ""}" id="next" style="margin-top:12px">Weiter</button>`));
    if (canHear()) say(card.en);
    save(); nextButton(ok);
  };
}
// Nach einer richtigen Antwort geht es von selbst weiter; wer in die Rückmeldung tippt, hält an.
function nextButton(auto) {
  const nx = $("#next"); nx.focus({ preventScroll: true }); nx.onclick = renderCard;
  if (!auto) return;
  R.timer = setTimeout(renderCard, reduced() ? 1700 : FLY + 400);
  $(".feedback").addEventListener("click", () => { clearTimeout(R.timer); nx.classList.remove("auto"); });
}
function renderRoundTask() {
  const item = R.queue[0], [, id, ti] = item.split("|"), d = gData(), t = d && d.topics.find(x => x.id === id), task = t && gTyped(t.tasks[+ti], t, +ti);
  if (!task) { R.queue.shift(); R.total--; return renderCard(); }
  app.replaceChildren(h(`${roundHead()}
    <div class="icard pop" id="icard"><span class="eyebrow">Grammatik-Kasten · ${esc(t.t)}</span>
      <div class="gq">${taskQuestion(task)}</div><div id="answerArea"></div><div id="fb"></div></div>`));
  bindQuit();
  drawTask(task, $("#answerArea"), (ok, full, why) => {
    tick();
    const first = !(item in R.first);
    dayLog().gram++;
    if (first) { taskDone(); R.first[item] = ok; if (ok) R.good++; R.gram[id] = (R.gram[id] || 0) + (ok ? 0 : 1); }
    R.queue.shift();
    if (first && t.catOf) {   // nach einem Fehler: gleiche Frage später nochmal und eine neue Frage derselben Fehlerquelle
      const rc = R.rc || (R.rc = {}), gu = R.gused || (R.gused = {});
      if (!gu[id]) gu[id] = new Set([...R.queue, item].filter(x => x.startsWith(`g|${id}|`)).map(x => +x.split("|")[2]));
      const j = gCatAnswer(rc[id] || (rc[id] = {}), t, +ti, ok, gu[id]);
      if (j >= 0) { R.queue.splice(Math.min(R.queue.length, 5), 0, `g|${id}|${j}`); R.total++; }
    }
    if (ok) { R.done.add(item); if (first) { R.combo++; R.best = Math.max(R.best, R.combo); } }
    else { R.combo = 0; R.queue.splice(Math.min(R.queue.length, 3), 0, item); }
    sound(ok ? "good" : "bad");
    const wq = ok && first ? whyHtml(t, +ti) : "";
    $("#fb").replaceChildren(h(taskFeedback(ok, full, why, t, !!wq) + (ok ? "" : gTip(t, +ti)) + wq + `<button class="btn wide${ok && !wq ? " auto" : ""}" id="next" style="margin-top:12px">Weiter</button>`));
    bindSay($("#fb"));
    if ($("#say2")) $("#say2").onclick = () => say(full);
    addXp(ok ? (first ? 10 : 4) : 0);
    checkGoal(); checkBadges(); save();
    nextButton(ok && !wq);
    bindWhy($("#fb"), t, save);
  });
}
function renderSummary() {
  tick();
  R.finished = true;
  const gl = Object.entries(R.gram).map(([id, err]) => { const d = gData(), t = d && d.topics.find(x => x.id === id);
    if (t && t.cats) { gCatFinish(t, (R.rc || {})[id]); return `Grammatik „${esc(t.t)}“: Fehlerquellen aktualisiert, Lernstand im Grammatik-Kasten.`; }
    return gMove(id, err <= G_MAX_ERR); }).filter(Boolean);
  const n = R.total, g = R.good, lv = levelOf(S.xp);
  let earned = R.total >= 5 && !R.packed; if (earned) { R.packed = true; earned = earnPack(R); }
  if (R.total >= 5 && g === n) dayLog().perfect = 1;
  if (R.unit && R.unit.startsWith(TAG)) dayLog().tag = 1;
  const doneQ = checkQuests();
  checkBadges(); save();
  const what = R.unit === PICK ? "Spezielle Vokabeln geübt" : R.fix ? "Fehler aus der Probearbeit geübt" : R.unit === FREE || (R.unit && R.unit.startsWith(TAG)) ? "Übungsrunde geschafft" : R.practice ? "Testtraining geschafft" : "Runde geschafft";
  app.replaceChildren(h(`<div class="done">
    <p class="eyebrow">${what}</p>
    <div class="score">${g}/${n}</div>
    ${`<p>${g === n ? "Alles beim ersten Versuch gewusst." : "beim ersten Versuch gewusst. Die anderen hast du am Ende auch geschafft."}</p>`}
    ${(() => { const fixed = Object.entries(R.first).filter(([id, r]) => r === "bad" && !id.startsWith("g|") && R.done.has(id)).map(([id]) => S.cards.find(c => c.id === id)).filter(Boolean);
      return fixed.length ? `<p class="small">Am Ende geschafft: ${fixed.slice(0, 6).map(c => `<b>${esc(c.en)}</b>`).join(", ")}${fixed.length > 6 ? " …" : ""}. Morgen kommen sie wieder, dann zählt es.</p>` : ""; })()}
    ${R.mock ? "" : R.practice ? (R.unit === PICK ? '<p class="muted small">Neue Wörter, die du richtig hattest, liegen jetzt in Fach 1. Weiter nach hinten kommen Wörter nur in der Tagesrunde.</p>' : "") + '<p class="muted small">Beim freien Üben und beim Testtraining bleiben richtige Wörter in ihrem Fach, ihre Wartezeit beginnt neu. Falsche rutschen zwei Fächer zurück und kommen morgen wieder.</p>'
      : `<div class="moves">${R.up ? `<span class="up">${R.up} ${R.up === 1 ? "Karte" : "Karten"} nach hinten</span>` : ""}${R.down ? `<span class="down">${R.down} zurück</span>` : ""}</div>
         ${kastenHtml(levelCounts())}`}
    ${monsterSummary()}
    ${gl.map(x => `<p class="small">${x}</p>`).join("")}
    ${doneQ.map(q => `<p class="questdone">✓ Tagesaufgabe geschafft: ${esc(q)}</p>`).join("")}
    ${weltNew() || weltDistrictNew() || treasureReady() ? `<button class="packbtn welt" id="toWelt" type="button"><span class="weltmini" aria-hidden="true">${SKYLINE}</span><span><b>${weltDistrictNew() ? `Ein neues Viertel ${weltOrt()}!` : weltNew() ? (weltNew() === 1 ? `Ein neues Haus ${weltOrt()}!` : weltNew() + ` neue Häuser ${weltOrt()}!`) : `🎁 ${weltOrt().replace(/^in/, "In").replace(/^auf/, "Auf")} ist ein Schatz versteckt!`}</b><span class="small">${weltNew() || weltDistrictNew() ? "Antippen und zuschauen, wie es wächst" : "Folge dem Lichtstrahl und tipp ihn an"}</span></span></button>` : ""}
    ${earned ? `<button class="packbtn" id="openPack" type="button"><span class="pack mini" aria-hidden="true"><i></i></span><span><b>${S.packQ.length > 1 ? S.packQ.length + " Sticker-Päckchen!" : "Neues Sticker-Päckchen!"}</b><span class="small">Antippen und aufreißen</span></span></button>` : ""}
    <div class="xpline"><b>+${R.xp} Punkte</b><span class="lvchip static"><span>Level ${lv}</span><i><b style="width:${levelPct(S.xp)}%"></b></i></span></div>
    ${R.newBadges.length ? `<div class="newbadges">${R.newBadges.map(b => `<div class="badge got"><span>${b.icon}</span><b>${esc(b.name)}</b></div>`).join("")}</div>` : ""}
    <button class="streak" id="toCal">${ICON.flame}<span>${liveStreak()} ${liveStreak() === 1 ? "Tag" : "Tage"} am Stück · heute ${fmtMin(dayLog().sec)}</span></button>
    <div class="row" style="justify-content:center"><button class="btn" id="again">Noch eine Runde</button><button class="btn ghost" id="home">Fertig</button></div>
  </div>`));
  if ((g === n && n >= 5) || R.newBadges.length || (R.mon || []).some(x => x.slain)) confetti();
  setTimeout(checkMilestone, 1200);
  const unit = R.practice || R.exam ? R.unit : null;
  $("#again").onclick = () => startRound(unit === null && !dueToday().length && !Math.min(newAllowed(), newCards().length) && !gDue().length ? FREE : unit);
  $("#home").onclick = () => { R = null; renderHome(); };
  if ($("#openPack")) $("#openPack").onclick = () => { R = null; openPack(); };
  if ($("#toWelt")) $("#toWelt").onclick = () => { R = null; renderWelt(); };
  $("#toCal").onclick = () => { R = null; renderCalendar(); scrollTo(0, 0); };
  window.scrollTo(0, 0);
}

// ---------- Wie weit seid ihr im Buch? Nur was schon dran war, wird abgefragt ----------
// L().pos = { u, n }: In Unit u sind die ersten n Wörter frei, alle Units davor auch (außer übersprungene), alle danach warten.
// L().paused: gesperrte Units, L().upto[u]: Anzahl freier Wörter in einer halb freien Unit, L().skip: Units, die die Lehrerin auslässt.
let ordCache = null;
function unitList() { return [...new Set(cardsAll().map(c => c.unit))]; }
function unitCards(u) { return cardsAll().filter(c => c.unit === u); }
function ordOf(c) {
  const key = S.cur + ":" + S.cards.length;
  if (!ordCache || ordCache.key !== key) { const m = new Map(), n = {}; cardsAll().forEach(x => { n[x.unit] = n[x.unit] || 0; m.set(x.id, n[x.unit]++); }); ordCache = { key, m }; }
  return ordCache.m.get(c.id) ?? 0;
}
function isPaused(c) {
  const l = L(); if ((l.paused || []).includes(c.unit)) return true;
  const n = l.upto && l.upto[c.unit];
  return n != null && ordOf(c) >= n;
}
// Neue Wörter: zuerst aus der Unit, die in der Schule gerade dran ist.
// „Altes nachholen“: Aus früheren Units kommen pro Tag nur ein paar (L().catchup, Standard 3), die wichtigsten zuerst (card.imp).
// Ist die aktuelle Unit schon ganz gelernt, füllen alte Wörter den Rest des Tages auf. all = alle freien neuen Wörter.
const CATCHUP = 3;
function catchup() { return L().catchup ?? CATCHUP; }
function oldQuota() { return L().kind !== "verbs" && L().pos && catchup() ? Math.max(0, catchup() - (perLang("oldBy")[S.cur] || 0)) : 0; }
function oldNew() { const u = L().pos && L().pos.u; return u ? cardsL().filter(c => c.level === 0 && c.unit !== u && !isPaused(c)) : []; }
// Neue Wörter der Unit, in der die Klasse gerade ist (für „neueste zuerst“)
function curNewCount() { const u = L().pos && L().pos.u; return u ? cardsL().filter(c => c.unit === u && c.level === 0 && !isPaused(c)).length : 0; }
// Neueste zuerst: der jüngste Teil der Unit vorn, innerhalb eines Teils Buchreihenfolge
function newestFirst(cs) {
  const rank = new Map(); cs.forEach(c => { const p = c.part || ""; if (!rank.has(p)) rank.set(p, rank.size); });
  return cs.map((c, i) => [c, i]).sort((x, y) => rank.get(y[0].part || "") - rank.get(x[0].part || "") || x[1] - y[1]).map(x => x[0]);
}
function newCards(all) {
  const cs = cardsL().filter(c => c.level === 0 && !isPaused(c)), u = L().pos && L().pos.u;
  if (!u) return cs;
  const cur = newestFirst(cs.filter(c => c.unit === u)), old = cs.filter(c => c.unit !== u).sort((a, b) => (b.imp ?? 50) - (a.imp ?? 50));
  if (all) return cur.concat(old);
  // Aktuelle Unit zuerst (Tageslimit), die alten von „Altes nachholen“ kommen zusätzlich; ist die aktuelle Unit fertig, füllen alte den Rest auf
  const n = newLeft(), take = Math.min(cur.length, n), q = Math.min(old.length, oldQuota() + (catchup() ? n - take : 0));
  return cur.slice(0, take).concat(old.slice(0, q));
}
function catchupCard() {
  if (L().kind === "verbs" || !L().pos) return "";
  const old = oldNew().length; if (!old) return "";
  const k = catchup();
  return `<section class="panel catchup"><div class="spread"><div><span class="eyebrow">Altes nachholen</span><br><b>Noch ${old} ${old === 1 ? "Wort" : "Wörter"} aus früheren Units</b></div></div>
    <div class="chips" role="group" aria-label="Alte Wörter pro Tag">${[[0, "Aus"], [3, "3 pro Tag"], [5, "5 pro Tag"], [10, "10 pro Tag"]].map(([n, t]) => `<button class="chip" data-catch="${n}" aria-pressed="${k === n}">${t}</button>`).join("")}</div>
    <p class="muted small">Die aktuellen Wörter kommen zuerst. Die alten kommen jeden Tag zusätzlich dazu, die wichtigsten zuerst: häufig im echten Englisch, fett im Buch, kommen im Buch öfter vor.</p></section>`;
}
function setPos(u, n) {
  const l = L(), us = unitList(), i = us.indexOf(u), len = unitCards(u).length, before = newCards(true).length;
  n = Math.max(0, Math.min(n, len));
  l.skip = (l.skip || []).filter(x => x !== u);
  l.pos = { u, n }; l.upto = {}; l.paused = [];
  us.forEach((x, j) => { if (j > i || (j < i && l.skip.includes(x))) l.paused.push(x); });
  if (n < len) l.upto[u] = n;
  save();
  return newCards(true).length - before;
}
function posLabel() {
  const p = L().pos; if (!p) return "";
  const cs = unitCards(p.u); if (!cs.length) return "";
  if (p.n >= cs.length) return `${p.u}, ganz`;
  if (!p.n) return `${p.u}, noch nichts`;
  const c = cs[p.n - 1];
  return c.part ? `${p.u}, Teil ${c.part}` : `${p.u}, bis „${c.en}“`;
}
// Ein Teil weiter: bis zum Ende des nächsten Buch-Teils, ohne Teile zehn Wörter weiter, am Ende in die nächste Unit
function stepPos() {
  const l = L(), p = l.pos; if (!p) return 0;
  let u = p.u, n = p.n, cs = unitCards(u);
  if (n >= cs.length) {
    const us = unitList(), nx = us.slice(us.indexOf(u) + 1).find(x => !(l.skip || []).includes(x));
    if (!nx) { toast("Das war die letzte Unit."); return 0; }
    u = nx; n = 0; cs = unitCards(u);
  }
  if (cs[n] && cs[n].part) { const pt = cs[n].part; while (n < cs.length && cs[n].part === pt) n++; }
  else n = Math.min(cs.length, n + 10);
  return setPos(u, n);
}
function posCard() {
  if (!cardsL().length) return "";
  const lbl = posLabel();
  return `<section class="panel pos"><div class="spread"><div><span class="eyebrow">Wir sind bei</span><br><b>${lbl ? esc(lbl) : "Noch nicht eingestellt"}</b></div>
      <button class="link" id="posEdit">${lbl ? "ändern" : "einstellen"}</button></div>
    ${lbl ? `<button class="btn ghost small" id="posStep">Ein Teil weiter</button>` : ""}
    <p class="muted small">Abgefragt wird nur, was in der Schule schon dran war.</p></section>`;
}
function bindPos() {
  if ($("#posEdit")) $("#posEdit").onclick = () => renderPos(L().pos && L().pos.u);
  if ($("#posStep")) $("#posStep").onclick = () => { const k = stepPos(); toast(`${posLabel()} ist frei${k > 0 ? `, ${k} neue Wörter` : ""}.`); keepScroll(renderHome); };
}
function renderPos(openU) {
  const l = L(), us = unitList(), p = l.pos;
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Wie weit seid ihr?</h2></div>
    <p class="muted">Tipp an, was in der Schule zuletzt dran war: eine ganze Unit, einen Teil oder ein einzelnes Wort. Alles davor wird frei, alles danach wartet.</p>
    ${us.map(u => {
      const cs = unitCards(u), sk = (l.skip || []).includes(u), lock = (l.paused || []).includes(u);
      const n = lock ? 0 : l.upto && l.upto[u] != null ? l.upto[u] : cs.length;
      const parts = [...new Set(cs.map(c => c.part).filter(Boolean))];
      return `<details class="panel posunit"${u === openU ? " open" : ""}><summary><b>${esc(u)}</b>
          <span class="tag${n && !sk ? "" : " soft"}">${sk ? "fällt aus" : n >= cs.length ? "frei" : n ? `${n} von ${cs.length}` : "noch nicht"}</span>${p && p.u === u ? ' <span class="tag">hier seid ihr</span>' : ""}</summary>
        <div class="row"><button class="btn small" data-pall="${esc(u)}">Ganze Unit war dran</button>
          <button class="link" data-pskip="${esc(u)}">${sk ? "Kommt doch dran" : "Lässt die Lehrerin aus"}</button></div>
        ${parts.length > 1 ? `<h3>Bis zu diesem Teil</h3><div class="chips">${parts.map(pt => `<button class="chip" data-ppart="${esc(pt)}" data-u="${esc(u)}">${esc(pt)}</button>`).join("")}</div>` : ""}
        <h3>Bis zu diesem Wort</h3>
        <div class="poswords">${cs.map((c, i) => `${c.part && (!i || cs[i - 1].part !== c.part) ? `<span class="pwpart">${esc(c.part)}</span>` : ""}<button class="pw${i < n && !sk ? " on" : ""}" data-pw="${i}" data-u="${esc(u)}">${esc(c.en)}${fachMark(c)}</button>`).join("")}</div>
        <p class="muted small pickkey"><span class="pdot"></span> noch nicht im Kasten · <span class="pfach" style="background:var(--t3)">3</span> im Kasten, Fach 3</p>
      </details>`; }).join("")}
    <button class="btn wide" id="done">Fertig</button>`));
  const after = (u, k) => { toast(`${posLabel()} ist frei${k > 0 ? `, ${k} neue Wörter` : ""}.`); keepScroll(() => renderPos(u)); };
  $("#back").onclick = $("#done").onclick = () => renderHome();
  $$("[data-pall]").forEach(b => b.onclick = () => { const u = b.dataset.pall; after(u, setPos(u, unitCards(u).length)); });
  $$("[data-ppart]").forEach(b => b.onclick = () => { const u = b.dataset.u, cs = unitCards(u); let i = cs.length; while (i > 0 && cs[i - 1].part !== b.dataset.ppart) i--; after(u, setPos(u, i)); });
  $$("[data-pw]").forEach(b => b.onclick = () => { const u = b.dataset.u; after(u, setPos(u, +b.dataset.pw + 1)); });
  $$("[data-pskip]").forEach(b => b.onclick = () => {
    const u = b.dataset.pskip, sk = new Set(l.skip || []);
    sk.has(u) ? sk.delete(u) : sk.add(u); l.skip = [...sk];
    if (l.pos && l.pos.u !== u) { const s2 = l.skip; setPos(l.pos.u, l.pos.n); l.skip = s2; save(); }
    keepScroll(() => renderPos(u));
  });
  if (!keepScroll.on) window.scrollTo(0, 0);
}

// ---------- Schnell-Sortieren: Was schon sitzt, wird nicht neu gelernt ----------
// Englisches Wort, vier deutsche Antworten. Richtig: das Kind schätzt danach selbst ein, wie sicher es war (Davids Wahl statt Zeitmessung):
// „Sofort gewusst“ = Fach 5, „Kurz überlegt“ = Fach 4, „Unsicher oder geraten“ = Fach 3. Falsch = neu lernen.
// Erst eine Stichprobe von 20 Wörtern: Sitzt fast alles, gilt die ganze Unit als gekonnt.
let P = null;
const PLACE_SAMPLE = 20;
const PLACE_SELF = [["f5", "Sofort gewusst"], ["f4", "Kurz überlegt"], ["f3", "Unsicher oder geraten"]];
function placeable(u) { return cardsL().filter(c => c.unit === u && c.level === 0 && !c.pl && !isPaused(c)); }
function canPlace(u) { return placeable(u).length >= 5; }
// Kachel „Sortieren“ (Davids Wunsch): die wichtigsten alten Wörter, die noch nicht im Kasten sind,
// nur aus Units, die mindestens OLD_GAP Units vor der aktuellen liegen („Wie weit seid ihr?“). Pro Durchgang OLD_N Wörter.
const OLD_GAP = 3, OLD_N = 20;
function oldPlaceable() {
  const p = L().pos; if (!p || L().kind === "verbs") return [];
  const us = unitList(), i = us.indexOf(p.u); if (i < OLD_GAP) return [];
  const ok = new Set(us.slice(0, i - OLD_GAP + 1));
  return cardsL().filter(c => ok.has(c.unit) && c.level === 0 && !c.pl && !isPaused(c) && c.en && c.de).sort((a, b) => (b.imp ?? 50) - (a.imp ?? 50));
}
// Kachel „Sortieren“ ist immer da; wenn es nichts zu sortieren gibt, sagt sie warum.
function placeInfo() {
  const n = oldPlaceable().length; if (n) return [`${n} alte ${n === 1 ? "Wort" : "Wörter"} prüfen`, ""];
  const p = L().pos, i = p ? unitList().indexOf(p.u) : -1;
  if (!p) return ["Erst „Wie weit seid ihr?“ einstellen", "Stell zuerst bei „Wie weit seid ihr?“ ein, wo ihr im Buch seid. Sortiert werden Wörter aus Units, die mindestens 3 Units zurückliegen."];
  if (i < OLD_GAP) return ["Noch keine alten Units", `Sortiert werden nur Units, die mindestens 3 Units vor „${p.u}“ liegen. Die gibt es noch nicht.`];
  return ["Alles sortiert", "Alle alten Wörter sind schon sortiert oder im Kasten."];
}
function startPlace(u) {
  const old = u === null, ids = old ? shuffle(oldPlaceable().slice(0, OLD_N).map(c => c.id)) : shuffle(placeable(u).map(c => c.id));
  if (!ids.length) return toast("Gerade gibt es keine alten Wörter zum Sortieren.");
  P = { old, unit: old ? "Alte Wörter" : u, queue: ids, total: ids.length, known: 0, mid: 0, unsure: 0, f1: 0, unknown: 0, done: 0, again: [], sample: !old && ids.length > PLACE_SAMPLE + 10 ? PLACE_SAMPLE : 0,
        sk: 0, bulk: "", last: Date.now(), newBadges: [] };
  renderPlace();
}
// Fälligkeit verteilen: der Tag im Fenster, an dem bisher am wenigsten fällig ist. So kommt nie eine Welle.
function spreadDue(minD, maxD) {
  const t0 = today(), load = new Map();
  cardsL().forEach(c => { if (c.level) { const d = Math.round((c.due - t0) / DAY); if (d >= minD && d <= maxD) load.set(d, (load.get(d) || 0) + 1); } });
  let best = minD; for (let d = minD; d <= maxD; d++) if ((load.get(d) || 0) < (load.get(best) || 0)) best = d;
  return t0 + best * DAY;
}
function placeCard(card, how) {
  if (how === "known") how = "f5";
  if (how === "f5") { card.level = 5; card.st = 30; card.df = 5; card.seen = Date.now(); card.ivl = 30; card.due = spreadDue(7, 56); card.chk = 1; P.known++; }
  else if (how === "f4") { card.level = 4; card.st = 14; card.df = 5.5; card.seen = Date.now(); card.ivl = 14; card.due = spreadDue(4, 21); card.chk = 1; P.mid++; }
  else if (how === "f3") { card.level = 3; card.st = 7; card.df = 6; card.seen = Date.now(); card.ivl = 7; card.due = spreadDue(2, 10); P.unsure++; }
  else if (how === "f1") { card.level = 1; card.st = 1; card.df = 7; card.seen = Date.now(); card.ivl = 1; card.due = today() + DAY; P.f1++; }
  else { card.pl = 1; P.unknown++; }
}
function renderPlace() {
  tick();
  if (P.sample && P.done === P.sample) {
    const rate = P.sk / P.sample; P.sample = 0;
    const bulk = rate >= 0.9 ? "known" : rate < 0.6 ? "unknown" : "";
    const pend = []; // Wörter, die gerade nach „Weiß ich nicht“ wiederkommen, bleiben in der Schlange.
    if (bulk) { P.bulk = bulk; P.queue = P.queue.filter(id => P.again.includes(id) || (pend.push(id), false)); pend.forEach(id => { const c = S.cards.find(x => x.id === id); if (c) placeCard(c, bulk); }); save(); }
  }
  if (!P.queue.length) return renderPlaceDone();
  const card = S.cards.find(c => c.id === P.queue[0]);
  if (!card) { P.queue.shift(); return renderPlace(); }
  const k = P.done, n = P.sample || P.total, retry = P.again.includes(card.id);
  const vf = verbOf(card), right = vf ? verbSol(vf) : card.de;
  const opts = vf ? verbOpts(vf) : choiceOpts(card, card.de, "en-de", cardsL().filter(c => c.id !== card.id));
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="quit" aria-label="Sortieren beenden">${ICON.x}</button>
      <div class="bar"><i style="width:${Math.round(k / n * 100)}%"></i></div><span class="small muted" style="font-variant-numeric:tabular-nums">${k}/${n}</span></div>
    ${kastenHtml(levelCounts(), true)}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">${retry ? "Noch einmal" : P.sample ? "Stichprobe" : "Sortieren"}</span>${canHear() && !vf ? `<button class="speak" id="hear">${ICON.speaker}Anhören</button>` : ""}</div>
      <div class="q">${esc(vf ? vf[0] : card.en)}</div>
      <p class="muted small">${vf ? `${esc(vf[3])} · ${S.verbPP ? "Wie heißen die beiden anderen Formen?" : "Wie heißt die Vergangenheit?"}` : `Was heißt das? Tipp an${SR ? " oder sag es auf Deutsch" : ""}.`}</p>
      <div class="choices">${opts.map(o => `<button class="choice" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>
      <div class="row" style="justify-content:center">${SR && !vf ? `<button class="speak" id="bigmic">${ICON.mic || "🎤"}Sagen</button>` : ""}<button class="choice no" id="no">Weiß ich nicht</button></div>
    </div>
    <button class="link" id="stop" style="align-self:center">Rest später sortieren</button>`));
  $("#quit").onclick = $("#stop").onclick = () => { stopListening(); tick(); save(); P = null; renderHome(); };
  if ($("#hear")) $("#hear").onclick = () => say(card.en);
  liftCard(0, vf ? vf[0] : card.en);
  const go = (how, btn) => {
    stopListening(); $$("#icard button").forEach(b => b.disabled = true); tick();
    $$("[data-o]").forEach(b => { if (b.dataset.o === right) b.classList.add("right"); });
    if (btn && how === "unknown") btn.classList.add("wrong");
    if (how === "ok" && retry) return done("f1");
    if (how === "unknown") {
      // Davids Wunsch: Auch bei „Weiß ich nicht“ die Lösung zeigen. Beim ersten Mal kommt das Wort ein paar Karten später wieder.
      $("#icard > .row")?.remove();
      $("#icard").append(h(`<div class="selfrate"><p style="text-align:center;margin:10px 0 6px">Richtig ist: <b>${esc(right)}</b></p>
        <p class="small muted" style="text-align:center;margin:0 0 8px">${retry ? "Das lernst du nach und nach neu." : "Merk es dir, es kommt gleich noch einmal."}</p>
        <div class="row" style="justify-content:center"><button class="btn" id="goon">Weiter</button></div></div>`));
      if (canHear() && !vf) say(card.en);
      $("#goon").onclick = () => retry ? done("unknown") : later();
      $(".selfrate").scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
      return;
    }
    if (how === "ok") {
      // Richtig: Das Kind sagt selbst, wie sicher es war. Erst das entscheidet das Fach.
      $("#icard > .row")?.remove();
      $("#icard").append(h(`<div class="selfrate"><p class="small muted" style="text-align:center;margin:10px 0 6px">Richtig! Wie sicher warst du?</p>
        <div class="choices">${PLACE_SELF.map(([k, t]) => `<button class="choice" data-self="${k}">${t}</button>`).join("")}</div></div>`));
      $$("[data-self]").forEach(b => b.onclick = () => done(b.dataset.self));
      $(".selfrate").scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
      return;
    }
    done(how);
  };
  // Erstes „Weiß ich nicht“: noch nicht einsortieren, sondern 3 Karten später noch einmal fragen.
  const later = () => {
    $$("#icard button").forEach(b => b.disabled = true);
    P.done++; P.again.push(card.id); P.queue.shift(); P.queue.splice(Math.min(3, P.queue.length), 0, card.id);
    sound("tap"); renderPlace();
  };
  const done = how => {
    $$("#icard button").forEach(b => b.disabled = true);
    if (!retry) P.done++;
    if (how !== "unknown" && !retry) P.sk++;
    placeCard(card, how);
    P.queue.shift(); S.xp++; save();
    flyCard(0, card.level, how !== "unknown", card.en);
    sound(how === "unknown" ? "tap" : "good");
    setTimeout(renderPlace, reduced() ? 150 : FLY + 200);
  };
  $$("[data-o]").forEach(b => b.onclick = () => go(b.dataset.o === right ? "ok" : "unknown", b));
  $("#no").onclick = () => go("unknown");
  // Sprechen: Deutsch versteht die Erkennung gut. Nicht verstanden heißt nicht falsch, dann einfach antippen.
  if ($("#bigmic")) $("#bigmic").onclick = () => listenDe(card.de, (hit, heard) => {
    if (hit) go("ok");
    else toast(heard ? `Verstanden: „${heard}“. Tipp die Antwort lieber an.` : "Nichts gehört. Tipp die Antwort an.");
  }, () => {});
}
function renderPlaceDone() {
  P.finished = true; checkBadges(); save();
  const nextU = P.old ? (oldPlaceable().length ? null : "") : [...new Set(cardsL().map(c => c.unit))].find(u => u !== P.unit && canPlace(u));
  app.replaceChildren(h(`<div class="done">
    <p class="eyebrow">${P.old ? "Alte Wörter sortiert" : `„${esc(P.unit)}“ sortiert`}</p>
    <div class="score">${P.known + P.mid + P.unsure}</div>
    <p>${P.known + P.mid + P.unsure === 1 ? "Wort kennst" : "Wörter kennst"} du schon.${P.bulk === "known" ? " Die Stichprobe saß fast komplett, darum gilt die ganze Unit als gekonnt." : P.bulk ? " Die Stichprobe war noch wackelig, darum lernst du den Rest der Unit nach und nach neu." : ""}</p>
    <p class="muted small">Sofort gewusst (Fach 5): ${P.known}, kurz überlegt (Fach 4): ${P.mid}, unsicher (Fach 3): ${P.unsure}${P.f1 ? `, beim zweiten Mal gewusst (Fach 1): ${P.f1}` : ""}. Sie kommen verteilt über die nächsten Tage und Wochen zur Kontrolle.</p>
    ${P.unknown ? `<p class="muted">${P.unknown} ${P.unknown === 1 ? "Wort lernst" : "Wörter lernst"} du neu, nach und nach, wenn Platz ist.</p>` : ""}
    ${kastenHtml(levelCounts())}
    ${P.newBadges.length ? `<div class="newbadges">${P.newBadges.map(b => `<div class="badge got"><span>${b.icon}</span><b>${esc(b.name)}</b></div>`).join("")}</div>` : ""}
    <div class="row" style="justify-content:center">${nextU || nextU === null ? `<button class="btn" id="nextU">${nextU === null ? "Weitere alte Wörter" : "Nächste Unit sortieren"}</button>` : ""}<button class="btn ${nextU || nextU === null ? "ghost" : ""}" id="home">Fertig</button></div>
  </div>`));
  if (P.known + P.mid + P.unsure) confetti();
  if ($("#nextU")) $("#nextU").onclick = () => startPlace(nextU);
  $("#home").onclick = () => { P = null; renderHome(); };
  window.scrollTo(0, 0);
}

// ---------- Punkte, Level, Abzeichen, Konfetti und Töne ----------
function xpNeed(l) { return 50 * l * (l + 1); }                 // Punkte, ab denen Level l + 1 beginnt
function levelOf(xp) { let l = 1; while (xp >= xpNeed(l)) l++; return l; }
function levelPct(xp) { const l = levelOf(xp), a = l > 1 ? xpNeed(l - 1) : 0; return Math.round((xp - a) / (xpNeed(l) - a) * 100); }
function addXp(n) {
  if (!n) return;
  const before = levelOf(S.xp); S.xp += n;
  const d = dayLog(); d.xp = (d.xp || 0) + n; if (R) R.xp += n;
  const fb = $("#fb .feedback");
  if (fb && !reduced()) { const el = document.createElement("span"); el.className = "xpfloat"; el.textContent = "+" + n; fb.append(el); setTimeout(() => el.remove(), 1300); }
  if (levelOf(S.xp) > before) setTimeout(() => celebrate(`Level ${levelOf(S.xp)} erreicht!`), 600);
}
function checkGoal() {
  const d = dayLog();
  const [n, g] = goalState();
  if (!d.goalHit && g > 0 && n >= g) { d.goalHit = true; setTimeout(() => celebrate("Tagesziel geschafft!"), 300); }
}
function celebrate(msg) { confetti(); sound("up"); toast(msg); }
const BADGES = [
  ["first", "🎒", "Erste Runde", "Die erste Runde geschafft"],
  ["perfect", "💯", "Fehlerfrei", "Eine Runde mit mindestens 5 Fragen ohne Fehler"],
  ["combo10", "⚡", "Zehn am Stück", "10 Antworten hintereinander richtig"],
  ["goal", "🎯", "Tagesziel", "Zum ersten Mal das Tagesziel geschafft"],
  ["goal7", "🏅", "Sieben Tagesziele", "An 7 Tagen das Tagesziel geschafft"],
  ["streak3", "🔥", "Drei Tage", "3 Tage am Stück geübt"],
  ["streak7", "☄️", "Eine Woche", "7 Tage am Stück geübt"],
  ["streak30", "🌋", "Ein Monat", "30 Tage am Stück geübt"],
  ["place", "🔎", "Schnelltest", "Einen Schnelltest bis zum Ende gemacht"],
  ["words50", "🌱", "50 Wörter", "50 Wörter liegen ab Fach 3"],
  ["words100", "🌿", "100 Wörter", "100 Wörter liegen ab Fach 3"],
  ["words250", "🌳", "250 Wörter", "250 Wörter liegen ab Fach 3"],
  ["words500", "🏰", "500 Wörter", "500 Wörter liegen ab Fach 3"],
  ["fach7", "🏆", "Ganz hinten", "Ein Wort hat Fach 7 erreicht"],
  ["gram5", "🧩", "Grammatik-Profi", "5 Grammatikthemen geübt"],
  ["level5", "⭐", "Level 5", "Level 5 erreicht"],
  ["level10", "🌟", "Level 10", "Level 10 erreicht"]
];
function badgeTest() {
  const sit = S.cards.filter(c => c.level >= 3).length, streak = liveStreak(), lv = levelOf(S.xp);
  const goals = Object.values(S.log).filter(d => d.goalHit).length;
  const gram = Object.values(S.gram).reduce((n, g) => n + Object.keys(g).length, 0);
  return {
    first: !!(R && R.finished), perfect: !!(R && R.finished && R.good === R.total && R.total >= 5), combo10: !!(R && R.best >= 10),
    goal: goals >= 1, goal7: goals >= 7, streak3: streak >= 3, streak7: streak >= 7, streak30: streak >= 30, place: !!(P && P.finished),
    words50: sit >= 50, words100: sit >= 100, words250: sit >= 250, words500: sit >= 500, fach7: S.cards.some(c => c.level === 7),
    gram5: gram >= 5, level5: lv >= 5, level10: lv >= 10
  };
}
function checkBadges() {
  const t = badgeTest(), fresh = [];
  BADGES.forEach(([id, icon, name]) => { if (t[id] && !S.badges[id]) { S.badges[id] = dayKey(); fresh.push({ icon, name }); } });
  if (!fresh.length) return;
  const run = R || P || G;
  if (run && run.newBadges) run.newBadges.push(...fresh);
  setTimeout(() => toast(`Neues Abzeichen: ${fresh[0].icon} ${fresh[0].name}`), 900);
}
function renderBadges() {
  const lv = levelOf(S.xp);
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Level und Abzeichen</h2></div>
    <section class="hero">
      <div class="spread"><b class="herotitle">Level ${lv}</b><span class="muted small">${S.xp} Punkte</span></div>
      <div class="bar"><i style="width:${levelPct(S.xp)}%"></i></div>
      <p class="muted small">Noch ${xpNeed(lv) - S.xp} Punkte bis Level ${lv + 1}. Richtig beim ersten Versuch gibt 10 Punkte, mehrere richtig hintereinander geben Extrapunkte.</p>
    </section>
    <div class="badgegrid">${BADGES.map(([id, icon, name, how]) => `<div class="badge${S.badges[id] ? " got" : ""}">
      <span aria-hidden="true">${icon}</span><b>${esc(name)}</b><span class="muted small">${esc(how)}</span></div>`).join("")}</div>`));
  $("#back").onclick = renderHome;
  window.scrollTo(0, 0);
}

// ---------- Tagesaufgaben: drei wechselnde kleine Aufgaben, jede bringt ein Extra-Päckchen ----------
const QUESTS = [
  ["goal", "Schaff dein Tagesziel", () => goalState()],
  ["combo", "5 richtig am Stück", d => [d.combo || 0, 5]],
  ["combo8", "8 richtig am Stück", d => [d.combo || 0, 8]],
  ["up", "Bring 8 Wörter ein Fach weiter", d => [d.up || 0, 8]],
  ["sat", "Bring ein Wort bis Fach 3", d => [d.sat || 0, 1], () => cardsL().some(c => c.level === 2)],
  ["learn", "Lerne 3 neue Wörter", d => [d.learned || 0, 3], () => newCards().length >= 3],
  ["perfect", "Eine Runde ganz ohne Fehler", d => [d.perfect || 0, 1]],
  ["tag", "Üben nach Thema: eine Runde", d => [d.tag || 0, 1], () => Object.keys(tagCounts()).length > 0],
  ["gram", "Eine Grammatik-Aufgabe", d => [d.gram || 0, 1]],
  ["time", "5 Minuten üben", d => [Math.floor((d.sec || 0) / 60), 5]]
];
function todaysQuests() {
  const d = dayLog();
  if (!d.quests) {
    let h = 0; for (const ch of dayKey()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const ok = QUESTS.filter(q => !q[3] || q[3]()), out = [];
    // "goal" ist jeden zweiten Tag dabei, der Rest wechselt
    if (h % 2) out.push("goal");
    // Math.imul: ohne das wird die Zahl zu groß, verliert Stellen und die Schleife lief manchmal endlos
    for (let n = 0; out.length < 3 && ok.length && n < 200; n++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const q = ok[h % ok.length][0]; if (!out.includes(q) && !(q === "combo8" && out.includes("combo")) && !(q === "combo" && out.includes("combo8"))) out.push(q); if (out.length >= ok.length) break; }
    d.quests = out; d.qdone = [];
  }
  return d.quests.map(id => QUESTS.find(q => q[0] === id)).filter(Boolean);
}
// Prüft die Aufgaben; neu geschaffte bringen ein Päckchen, alle drei zusammen ein goldenes.
function checkQuests() {
  if (!cardsL().length) return [];
  const d = dayLog(), qs = todaysQuests(), fresh = [];
  qs.forEach(([id, name, prog]) => { const [a, b] = prog(d); if (a >= b && !d.qdone.includes(id)) { d.qdone.push(id); fresh.push(name); earnPack({ up: 4, sat: 0 }); } });
  if (fresh.length && d.qdone.length === qs.length && !d.gold) { d.gold = 1; earnPack({ up: 10, sat: 3 }, true); fresh.push("Alle drei! Goldenes Päckchen"); }
  if (fresh.length) save();
  return fresh;
}
function questCard() {
  if (!cardsL().length) return "";
  const d = dayLog(), qs = todaysQuests(), all = d.qdone.length === qs.length;
  return `<section class="panel quests">
    <div class="spread"><h2>Heutige Aufgaben</h2><span class="muted small">${d.qdone.length} von ${qs.length}</span></div>
    ${qs.map(([id, name, prog]) => { const [a, b] = prog(d), ok = d.qdone.includes(id);
      return `<div class="quest${ok ? " ok" : ""}"><span class="qchk" aria-hidden="true">${ok ? "✓" : ""}</span><div><b>${esc(name)}</b>
        <div class="bar"><i style="width:${Math.min(100, Math.round(a / b * 100))}%"></i></div></div><span class="small muted">${Math.min(a, b)}/${b}</span></div>`; }).join("")}
    <p class="muted small">${all ? "Alles geschafft! Morgen gibt es neue Aufgaben." : "Jede Aufgabe bringt ein Päckchen, alle drei ein goldenes."}</p>
  </section>`;
}

// ---------- Sticker-Album: Nach jeder Runde ein Überraschungs-Päckchen ----------
// [id, englisch, deutsch, Bild, Seltenheit: 0 normal, 1 selten, 2 legendär]
// Die Seiten kommen aus sprachen.js, jede Sprache hat ihr eigenes Album (siehe useProfile)
let ALBUM = [], STICKERS = [], STK = {};
// Sprachprofil: Album, Welt und Texte der geöffneten Sprache (sprachen.js). Der Lern-Code ist für alle Sprachen gleich.
let PROFIL = null;
function profileFor(l) { const SP = window.SPRACHEN; return /^en/i.test(l.code || "") ? SP.en : /^fr/i.test(l.code || "") ? SP.fr : /^es/i.test(l.code || "") ? SP.es : SP.andere; }
function useProfile(l) {
  PROFIL = profileFor(l);
  document.documentElement.dataset.lang = PROFIL.id;   // eigene Farben je Sprache (style.css)
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = PROFIL.farbe;
  ALBUM = PROFIL.album.map((pg, i) => ({ ...pg, kind: pg.kind || "base", key: pg.key || "base" + i }));
  STICKERS = ALBUM.flatMap((pg, pi) => pg.st.map(([id, en, de, e, r], k) => ({ id, en, de, e, r, pg: pi, no: pi * 10 + k + 1 })));
  STK = Object.fromEntries(STICKERS.map(x => [x.id, x]));
}
const RAR = ["Normal", "Selten", "Legendär"];
const MARKS_FOR_PICK = 5, GLITTER_AT = 3, GOLD_AT = 6, PACKS_PER_DAY = 6, PAGE_GAP_DAYS = 2;
const TIER = ["", "Glitzer", "Gold"];
function stTier(id) { const n = S.stickers[id] || 0; return n >= GOLD_AT ? 2 : n >= GLITTER_AT ? 1 : 0; }
// Welche Seiten gerade offen sind: Grundseiten immer, Winter nur in seinen Monaten, Unit-Seiten nach dem Freischalten
function pageOpen(pi) {
  const pg = ALBUM[pi];
  if (pg.kind === "base") return true;
  if (pg.kind === "season") return pg.months.includes(new Date().getMonth());
  return (S.albumOpen || []).includes(pg.key);
}
function pageSeen(pi) { const pg = ALBUM[pi]; return pageOpen(pi) || pg.st.some(x => S.stickers[x[0]]); }
function pageFull(pi) { return ALBUM[pi].st.every(x => S.stickers[x[0]]); }
function stickersOpen() { return STICKERS.filter(x => pageOpen(x.pg)); }
// Eine neue Unit-Seite pro Unit mit 10 sitzenden Wörtern, höchstens alle 2 Tage
function albumUnlock() {
  S.albumOpen = S.albumOpen || [];
  const ready = weltUnits().filter(u => u.sit >= 10), fresh = [];
  const unitPages = ALBUM.filter(pg => pg.kind === "unit"), opened = unitPages.filter(pg => S.albumOpen.includes(pg.key)).length;
  const next = unitPages.find(pg => !S.albumOpen.includes(pg.key)), gapOk = !S.albumLast || (today() - S.albumLast) / 864e5 >= PAGE_GAP_DAYS;
  if (next && gapOk && ready.length > opened) { S.albumOpen.push(next.key); S.albumLast = today(); fresh.push(next.name); }
  // Ganz volle Seiten von früher zählen als schon gefeiert
  if (!S.pageDone) { S.pageDone = {}; ALBUM.forEach((pg, i) => { if (pageFull(i)) S.pageDone[pg.key] = 1; }); }
  if (fresh.length) { S.albumNew = fresh[fresh.length - 1]; save(); }
  return fresh;
}
function earnPack(run, gold) {
  const d = dayLog();
  if (!gold && (d.pk || 0) >= PACKS_PER_DAY) return false;
  d.pk = (d.pk || 0) + 1; S.packQ.push(makePack(run, gold)); return true;
}
// Wer mehr Wörter in dieser Runde nach hinten gebracht hat, bekommt eher seltene Sticker.
// Legendäre gibt es nur, wenn ein Wort jetzt sitzt (ab Fach 3) oder das Tagesziel geschafft ist.
// Spätestens jedes dritte Päckchen hat einen neuen Sticker, solange auf offenen Seiten etwas fehlt.
function makePack(run, gold) {
  const up = run ? run.up : 0, sat = run ? run.sat : 0, firstToday = S.packDay !== dayKey();
  const pLeg = sat || (run && dayLog().goalHit) ? Math.min(.3, .06 + .05 * sat) : 0, pRare = Math.min(.55, .2 + .04 * up);
  const open = stickersOpen(), out = [];
  for (let i = 0; i < 3; i++) {
    let r = Math.random() < pLeg ? 2 : Math.random() < pRare ? 1 : 0;
    if (i === 2 && (firstToday || gold) && r === 0) r = 1;   // erstes Päckchen des Tages und goldene: mindestens ein seltener
    const pool = open.filter(x => x.r === r), missing = pool.filter(x => !S.stickers[x.id] && !out.includes(x.id));
    const pickFrom = missing.length && Math.random() < .45 ? missing : pool;
    out.push(pick(pickFrom).id);
  }
  const gone = new Set([...Object.keys(S.stickers).filter(k => S.stickers[k]), ...S.packQ.flat()]);
  if (out.some(id => !gone.has(id))) S.dry = 0;
  else if ((S.dry = (S.dry || 0) + 1) >= 3) {
    const miss = open.filter(x => !gone.has(x.id)).sort((a, b) => a.r - b.r);
    if (miss.length) { out[2] = miss[0].id; S.dry = 0; }
  }
  return out;
}
function albumCount() { return STICKERS.filter(x => S.stickers[x.id]).length; }
function albumOpenCount() { const o = stickersOpen(); return [o.filter(x => S.stickers[x.id]).length, o.length]; }
function stickerHtml(x, opts = {}) {
  const have = opts.show || S.stickers[x.id], pg = ALBUM[x.pg], t = opts.tier != null ? opts.tier : have ? stTier(x.id) : 0;
  const pic = pg.img ? `<img class="em" src="stickers/${x.id}.webp" alt="" loading="lazy" draggable="false">` : `<span class="em" aria-hidden="true">${x.e}</span>`;
  return `<span class="stk r${x.r}${t ? " t" + t : ""}${pg.img ? " pic" : ""}${have ? "" : " missing"}${opts.cls ? " " + opts.cls : ""}" style="--pg:linear-gradient(135deg,${pg.bg})${pg.img ? `;--mk:url(stickers/${x.id}.webp)` : ""}" aria-label="${have ? esc(x.en) + (t ? " (" + TIER[t] + ")" : "") : "Sticker " + x.no + " fehlt noch"}">
    ${pic}${t ? `<i class="glit" aria-hidden="true"></i>` : ""}${have ? "" : `<b class="no">${x.no}</b>`}${x.r && have ? `<i class="rar" aria-hidden="true">${x.r === 2 ? "★★" : "★"}</i>` : ""}</span>`;
}
// Neu volle Seiten feiern: einmal Konfetti und ein goldenes Päckchen
function pagesCompleted() {
  S.pageDone = S.pageDone || {}; const out = [];
  ALBUM.forEach((pg, i) => { if (!S.pageDone[pg.key] && pageFull(i)) { S.pageDone[pg.key] = 1; out.push(pg.name); earnPack({ up: 10, sat: 3 }, true); } });
  return out;
}
// ---------- Camden-Welt: jedes Wort ab Fach 3 baut ein echtes Haus in Camden Town (3D, lädt erst beim Öffnen) ----------
const HAUS_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor"/></svg>`;
const SKYLINE = `<svg viewBox="0 0 120 56"><rect x="4" y="22" width="20" height="34" rx="2" fill="#E8B796"/><rect x="26" y="10" width="18" height="46" rx="2" fill="#FF6B6B"/><rect x="46" y="26" width="16" height="30" rx="2" fill="#FFD166"/><rect x="64" y="4" width="22" height="52" rx="2" fill="#4CC9F0"/><rect x="88" y="18" width="14" height="38" rx="2" fill="#06D6A0"/><rect x="104" y="28" width="14" height="28" rx="2" fill="#C77DFF"/><g fill="#fff" opacity=".75"><rect x="8" y="28" width="4" height="5"/><rect x="16" y="28" width="4" height="5"/><rect x="30" y="16" width="4" height="5"/><rect x="37" y="16" width="4" height="5"/><rect x="30" y="26" width="4" height="5"/><rect x="68" y="10" width="5" height="6"/><rect x="77" y="10" width="5" height="6"/><rect x="68" y="22" width="5" height="6"/><rect x="77" y="22" width="5" height="6"/><rect x="50" y="32" width="4" height="5"/><rect x="92" y="24" width="4" height="5"/></g></svg>`;
function weltNew() {
  if (!PROFIL.welt) return 0;   // Sprachen ohne eigene Welt
  // mehrere Stadtteile (Paris): Häuser aller Teile zählen, gewartet wird nur im Teil, der gerade baut
  const W = S.welt || {}, all = [W, ...Object.values(W.tv || {})], cur = weltCur(), have = new Set([...all.flatMap(s => (s.built || []).map(b => b.id)), ...(cur.wait || [])]);
  return S.cards.filter(c => c.level >= 3 && !have.has(c.id)).length + all.reduce((n, s) => n + Math.max(0, (s.built || []).length - (s.seen || 0)), 0);
}
// ---------- Spielen und sammeln: ein kompakter Bereich auf der Startseite ----------
function playSection() {
  albumUnlock();
  const has = cardsL().length;
  const n = [S.welt, ...Object.values(S.welt.tv || {})].reduce((m, s) => m + (s.built || []).length, 0), fresh = weltNew(), dn = weltDistrictNew(), tr = treasureReady(), nd = 1 + (weltCur().dist || []).length;
  const ws = weekStart(dayKey()), tally = duelTally(duelsWeek(ws)), recs = Object.keys(S.records || {}).filter(k => k.startsWith(S.cur + "|")).length;
  const earned = BADGES.filter(b => S.badges[b[0]]).length, duel = has >= DUEL_N;
  const tile = (id, ic, t, sub, news) => `<button class="tile${news ? " hot" : ""}" id="${id}"><span class="ti" aria-hidden="true">${ic}</span><b>${t}</b><span class="small muted">${sub}</span>${news ? `<span class="tnews">${news}</span>` : ""}</button>`;
  return `<section class="play"><h2>Spielen und sammeln</h2>
    ${S.packQ.length ? `<button class="btn wide gold" id="homePack">🎁 ${S.packQ.length === 1 ? "Päckchen öffnen" : S.packQ.length + " Päckchen öffnen"}</button>` : ""}
    ${questCard()}
    <div class="tiles">
      ${PROFIL.welt ? tile("tWelt", SKYLINE, PROFIL.weltName || "Camden-Welt", `${n} ${n === 1 ? "Haus" : "Häuser"} · Viertel ${nd}/${weltCur().nd || PROFIL.weltViertel || 7}`, dn ? "Neues Viertel!" : fresh ? `+${fresh} ${fresh === 1 ? "Haus" : "Häuser"}` : tr ? "🎁 Schatz" : "") : ""}
      ${tile("tAlbum", "📒", "Sticker-Album", albumOpenCount().join(" von "), S.albumNew ? "Neue Seite!" : "")}
      ${duel ? tile("tSprint", "⏱️", "Auf Zeit üben", recs ? `${recs} ${recs === 1 ? "Rekord" : "Rekorde"}` : "Jag deinen Rekord", "") : ""}
      ${duel ? tile("tDuel", "⚔️", "Duell", tally.length ? tally.slice(0, 2).map(([nm, w]) => `${esc(nm)} ${w}`).join(" : ") : "Zu zweit an einem Handy", "") : ""}
      ${L().kind === "verbs" ? "" : tile("tPlace", "🗂️", "Sortieren", placeInfo()[0], "")}
      ${has ? tile("tPick", "🎯", "Spezielle Vokabeln üben", "Du wählst Wörter und Übung", "") : ""}
      ${tile("tBadges", "🏅", "Abzeichen", `${earned} von ${BADGES.length}`, "")}
    </div>
  </section>`;
}
function bindPlay() {
  if ($("#homePack")) $("#homePack").onclick = () => openPack();
  if ($("#tWelt")) $("#tWelt").onclick = () => renderWelt();
  $("#tAlbum").onclick = () => renderAlbum();
  $("#tBadges").onclick = () => renderBadges();
  if ($("#tSprint")) $("#tSprint").onclick = renderSprint;
  if ($("#tPick")) $("#tPick").onclick = renderPick;
  if ($("#tPlace")) $("#tPlace").onclick = () => { const [, why] = placeInfo(); why ? toast(why) : startPlace(null); };
  if ($("#tDuel")) $("#tDuel").onclick = renderDuelSetup;
}
// Paris-, London- und Barcelona-Welt im Hintergrund vorladen (einmal je Start, nur WLAN, siehe welt/stadt.js vorladen), damit sie beim Öffnen schneller da ist
let weltVor = false;
function weltVorladen() { if (weltVor || !PROFIL || !["paris", "london", "barcelona"].includes(PROFIL.welt)) return; weltVor = true;
  setTimeout(() => import(`./welt/${PROFIL.welt}.js`).then(m => m.vorladen?.(S.welt || {})).catch(() => {}), 4000); }
function renderWelt() {
  document.body.classList.add("weltopen");
  import(PROFIL.welt === "camden" ? "./welt/welt.js" : `./welt/${PROFIL.welt}.js`).then(m => m.open(document.body, {
    cards: () => S.cards, state: S.welt, save, units: weltUnits,
    // Abfrage in der Welt: zählt nur, wenn das Wort fällig ist (sonst würde Antippen das Wiederholen ersetzen); gibt das Fach zurück
    review: (id, ok) => { const c = S.cards.find(x => x.id === id); if (!c) return null; const d = dayLog(); d.ans++; if (ok) d.right++; if (c.level > 0 && c.due <= Date.now()) { grade(c, ok ? "good" : "bad"); c.seen = Date.now(); } save(); return c.level; },
    soundOn: () => !!S.sound,
    streak: liveStreak, gram: () => Object.values(S.gcat || {}).reduce((n, lang) => n + Object.values(lang).reduce((m, t) => m + Object.values(t).filter(c => c && c.lv >= 3).length, 0), 0),
    gramPunkte: () => LERN.grammatikBausteine(S.gcat, S.gram),   // Grammatik baut die Wahrzeichen (welt/stadt.js)
    treasure: { ready: treasureReady(), day: dayKey(), claim: () => { dayLog().treasure = 1; earnPack({ up: 6, sat: 1 }, true); save(); } },
    say: canSpeak ? t => say(t, PROFIL.weltSay || "en-GB") : null,
    sound: k => sound(k), confetti,
    onClose: () => { document.body.classList.remove("weltopen"); renderHome(); }
  })).catch(() => { document.body.classList.remove("weltopen"); toast("Die Welt braucht einmal Internet zum Laden."); });
}

function openPack() {
  const ids = S.packQ[0]; if (!ids) return renderHome();
  const pg0 = ALBUM[STK[ids[0]].pg];
  app.replaceChildren(h(`<div class="packstage">
    <p class="eyebrow">Sticker-Päckchen</p>
    <button class="pack big" id="pk" type="button" aria-label="Päckchen aufreißen"><span class="top"></span><span class="body"><b>${esc(pg0.name.toUpperCase())}</b><small>3 Sticker</small></span></button>
    <p class="muted small" id="pkHint">Tipp aufs Päckchen, um es aufzureißen.</p>
    <div class="pcards" id="pcards" hidden></div>
    <div class="row" id="pkDone" hidden style="justify-content:center"><button class="btn" id="toAlbum">Ins Album kleben</button><button class="btn ghost" id="pkHome">Fertig</button></div>
  </div>`));
  sound("tap");
  const pk = $("#pk"); let open = false, full = [];
  pk.onclick = () => {
    if (open) return; open = true; pk.classList.add("tear"); sound("flip");
    // Beim Aufreißen gehören die Sticker schon ihr, auch wenn sie nicht alle umdreht
    const seen = new Set(Object.keys(S.stickers).filter(k => S.stickers[k]));
    const isNew = ids.map(id => { const n = !seen.has(id); seen.add(id); return n; });
    const before = [], up = [];
    ids.forEach((id, i) => { before.push(stTier(id)); S.stickers[id] = (S.stickers[id] || 0) + 1; if (!isNew[i]) S.marks++; up.push(stTier(id) > before[i] ? stTier(id) : 0); });
    S.packQ.shift(); S.packDay = dayKey(); full = pagesCompleted(); save();
    setTimeout(() => {
      pk.hidden = true; $("#pkHint").textContent = "Dreh die Sticker um!";
      const box = $("#pcards"); box.hidden = false;
      box.replaceChildren(h(ids.map((id, i) => { const x = STK[id];
        return `<button class="pcard" type="button" data-i="${i}" style="animation-delay:${i * .12}s"><span class="back" aria-hidden="true">?</span>
          <span class="front">${stickerHtml(x, { show: true, tier: up[i] ? before[i] : null })}<b>${esc(x.en)}</b><span class="small">${esc(x.de)}</span><span class="rtag r${x.r}">${RAR[x.r]}</span><span class="newtag2" hidden>Neu!</span><span class="duptag" hidden>${up[i] ? "Wird zu " + TIER[up[i]] + "!" : "Doppelt"}</span></span></button>`; }).join("")));
      let turned = 0;
      $$(".pcard", box).forEach(b => b.onclick = () => {
        if (b.classList.contains("on")) return; b.classList.add("on");
        const i = +b.dataset.i, x = STK[ids[i]];
        $(isNew[i] ? ".newtag2" : ".duptag", b).hidden = false;
        if (up[i]) setTimeout(() => { const s = $(".stk", b); s.classList.remove("t1"); s.classList.add("t" + up[i], "upgrade"); if (!$(".glit", s)) s.insertAdjacentHTML("beforeend", `<i class="glit" aria-hidden="true"></i>`); confetti(); sound("up"); }, 550);
        else if (x.r === 2) { confetti(); sound("up"); } else sound(x.r ? "up" : "good");
        if (++turned === ids.length) {
          const missOpen = stickersOpen().some(s => !S.stickers[s.id]);
          $("#pkHint").textContent = full.length ? `Die Seite „${full[0]}“ ist voll! Dafür gibt es ein goldenes Päckchen.`
            : S.marks >= MARKS_FOR_PICK ? `Du hast ${S.marks} Tauschmarken: Im Album darfst du dir ${missOpen ? "einen fehlenden Sticker aussuchen" : "einen Sticker verdoppeln"}!`
            : `Doppelte werden zu Tauschmarken (${S.marks} von ${MARKS_FOR_PICK}). Aus ${GLITTER_AT} gleichen wird ein Glitzer-Sticker, aus ${GOLD_AT} ein goldener.`;
          if (full.length) setTimeout(confetti, 300);
          $("#pkDone").hidden = false;
          if (S.packQ.length) $("#pkHome").textContent = "Nächstes Päckchen";
        }
      });
    }, 650);
  };
  $("#toAlbum").onclick = () => renderAlbum(ids, STK[ids[0]].pg);
  $("#pkHome").onclick = () => S.packQ.length ? openPack() : renderHome();
  window.scrollTo(0, 0);
}
function renderAlbum(fresh = [], page) {
  albumUnlock();
  const vis = ALBUM.map((_, i) => i).filter(pageSeen);
  if (page == null) { const ni = ALBUM.findIndex(p => p.name === S.albumNew); page = ni >= 0 ? ni : 0; }
  if (S.albumNew) { S.albumNew = ""; save(); }
  const [have, total] = albumOpenCount(), missOpen = have < total, canPick = S.marks >= MARKS_FOR_PICK, pg = ALBUM[page], open = pageOpen(page), full = pageFull(page);
  const gl = STICKERS.filter(x => stTier(x.id) === 1).length, gd = STICKERS.filter(x => stTier(x.id) === 2).length;
  const locked = ALBUM.filter(p => p.kind === "unit" && !(S.albumOpen || []).includes(p.key)).length;
  const hint = canPick ? (missOpen ? `<b>Du darfst dir einen fehlenden Sticker aussuchen!</b> Tipp auf ein leeres Feld.` : `<b>Du darfst einen Sticker verdoppeln!</b> Tipp auf einen Sticker.`)
    : `Nach jeder Runde gibt es ein Päckchen. Aus ${GLITTER_AT} gleichen Stickern wird ein Glitzer-Sticker, aus ${GOLD_AT} ein goldener.${locked ? ` Noch ${locked} Seiten warten: Jede Unit, in der 10 Wörter sitzen, öffnet eine neue.` : ""}`;
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Sticker-Album</h2></div>
    <section class="hero">
      <div class="spread"><b class="herotitle">${have} von ${total} Stickern</b><span class="muted small">${S.marks} Tauschmarken</span></div>
      <div class="bar"><i style="width:${Math.round(have / Math.max(1, total) * 100)}%"></i></div>
      ${gl || gd ? `<p class="small"><b>✨ ${gl} Glitzer</b> · <b>🥇 ${gd} Gold</b></p>` : ""}
      <p class="muted small">${hint}</p>
    </section>
    <div class="chips">${vis.map(i => `<button class="chip" data-page="${i}" aria-pressed="${i === page}">${pageFull(i) ? "⭐ " : ""}${esc(ALBUM[i].name)} <span class="muted small">${ALBUM[i].st.filter(x => S.stickers[x[0]]).length}/10</span></button>`).join("")}${locked ? `<span class="chip muted">🔒 ${locked}</span>` : ""}</div>
    <section class="albumpage${full ? " alive" : ""}" style="--pg:linear-gradient(135deg,${pg.bg})">
      <h3>${esc(pg.name)}${full ? " ⭐" : ""}</h3>
      ${!open ? `<p class="small" style="color:#fff">Diese Seite gibt es nur im Winter (Dezember bis Februar). Sie kommt jedes Jahr wieder.</p>` : ""}
      <div class="albumgrid">${STICKERS.filter(x => x.pg === page).map((x, k) => `<button class="slot" type="button" data-st="${x.id}" style="--d:${(k % 5) * .15}s">${stickerHtml(x, { cls: fresh.includes(x.id) ? "pop" : "" })}
        <span class="small">${S.stickers[x.id] ? esc(x.en) : "?"}</span></button>`).join("")}</div>
    </section>
    <div id="stInfo"></div>`));
  $("#back").onclick = renderHome;
  $$("[data-page]").forEach(b => b.onclick = () => renderAlbum(fresh, +b.dataset.page));
  $$("[data-st]").forEach(b => b.onclick = () => {
    const x = STK[b.dataset.st];
    if (!S.stickers[x.id]) {
      if (!open) { toast("Diesen Sticker gibt es im Winter wieder."); return; }
      if (!canPick) { toast(`Sticker ${x.no} fehlt noch. Vielleicht im nächsten Päckchen!`); return; }
      S.marks -= MARKS_FOR_PICK; S.stickers[x.id] = 1; pagesCompleted(); save(); sound("up"); confetti(); renderAlbum([x.id], page); return;
    }
    say(x.en, pg.say || "en-GB");
    const n = S.stickers[x.id], t = stTier(x.id), nextAt = t === 0 ? GLITTER_AT : t === 1 ? GOLD_AT : 0;
    const dbl = canPick && !missOpen && t < 2;
    $("#stInfo").replaceChildren(h(`<div class="panel stinfo">${stickerHtml(x, { cls: "lg" })}<div><b>${esc(x.en)}</b><p class="muted small">${esc(x.de)} · ${RAR[x.r]}${t ? " · " + TIER[t] : ""} · ${n}× gesammelt${nextAt ? ` · noch ${nextAt - n} bis ${TIER[t + 1]}` : ""}</p>
      ${dbl ? `<button class="btn" id="dbl" type="button">Verdoppeln für ${MARKS_FOR_PICK} Tauschmarken</button>` : ""}</div></div>`));
    if (dbl) $("#dbl").onclick = () => { const was = stTier(x.id); S.marks -= MARKS_FOR_PICK; S.stickers[x.id]++; save(); if (stTier(x.id) > was) { confetti(); sound("up"); toast(`${x.en} ist jetzt ${TIER[stTier(x.id)]}!`); } else sound("good"); renderAlbum([x.id], page); };
    $("#stInfo").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  window.scrollTo(0, 0);
}
function confetti() {
  if (reduced()) return;
  const c = document.createElement("canvas"), dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  c.className = "confetti"; c.width = W * dpr; c.height = H * dpr; c.setAttribute("aria-hidden", "true"); document.body.append(c);
  const x = c.getContext("2d"); x.scale(dpr, dpr);
  const cols = ["#1F4E5F", "#FFD43B", "#F08A24", "#E8574A", "#3C8DDE", "#9B5DE5"];
  const ps = [...Array(150)].map(() => ({ x: W / 2 + (Math.random() - .5) * 80, y: H * .35, vx: (Math.random() - .5) * 15, vy: -Math.random() * 13 - 4,
    r: Math.random() * 6, vr: (Math.random() - .5) * .4, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: pick(cols) }));
  let f = 0;
  (function step() {
    x.clearRect(0, 0, W, H);
    ps.forEach(p => { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); });
    if (++f < 120) requestAnimationFrame(step); else c.remove();
  })();
}
let AC = null;
const SND = {
  good: [[784, 0, .1], [1175, .07, .16]], bad: [[196, 0, .22, "triangle"]], land: [[1046, 0, .05, "triangle", .06]],
  tap: [[660, 0, .03, "triangle", .04]], flip: [[440, 0, .06, "triangle", .05], [660, .05, .06, "triangle", .05]],
  up: [[523, 0, .12], [659, .1, .12], [784, .2, .12], [1047, .3, .35]]
};
function sound(k) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = AC.currentTime + .01;
    SND[k].forEach(([f, t, d, type = "sine", v = .1]) => {
      const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t0 + t); g.gain.exponentialRampToValueAtTime(v, t0 + t + .012); g.gain.exponentialRampToValueAtTime(.0001, t0 + t + d);
      o.connect(g); g.connect(AC.destination); o.start(t0 + t); o.stop(t0 + t + d + .05);
    });
  } catch (e) {}
}

// ---------- Vokabeln hinzufügen ----------
let rows = [], photos = [], importName = "", expect = 0, more = false;
function parseList(text) {
  const out = []; let name = "", part = "", unit = "", more = false, total = 0;
  for (let line of String(text).split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith("```")) continue;
    // Schlusszeilen aus dem KI-Auftrag: „!!! FERTIG 54“ (Anzahl zum Nachzählen) oder „!!! WEITER“ (Antwort war zu lang)
    const fin = /^!{2,}\s*(FERTIG|WEITER)\D*(\d*)/i.exec(line);
    if (fin) { if (/^w/i.test(fin[1])) more = true; else { more = false; total = +fin[2] || 0; } continue; }
    // „## Teil 2“ (zwei oder mehr #) = Abschnitt im Buch, alle folgenden Wörter gehören dazu; „# Unit 2“ = Name der Unit
    const sub = /^#{2,}\s*(?:(?:Teil|Part|Partie|Abschnitt)\s+)?(.+)$/i.exec(line);
    if (sub) { part = sub[1].trim().slice(0, 12); continue; }
    // Jede Zeile „# Unit 2“ beginnt eine neue Unit; so kann eine Antwort mehrere Units enthalten
    if (/^#\s/.test(line) || /^#[^\p{L}\d]/u.test(line) || line === "#") { const u = line.replace(/^#+\s*/, "").trim(); if (u) { unit = u.slice(0, 60); part = ""; if (!name) name = unit; } continue; }
    line = line.replace(/^(?:[-*•]|\d+[.)])\s+/, "");
    let parts = line.split(/\s*;\s*/);
    if (parts.length < 2) parts = line.split(/\s*(?:\t|\s=\s|\s[–—-]\s|\|)\s*/);
    if (parts.length < 2 || !parts[0] || !parts[1]) continue;
    // #tags dürfen in jedem Feld ab dem zweiten stehen, meist im letzten
    const tags = [], wa = [];
    // Wortangaben: ein Feld (oder Feldende) mit @ davor, z. B. "@n f ort"
    parts = parts.map((f, i) => i ? f.replace(/(^|\s)@(.*)$/, (m, a, w) => { wa.push(w); return a; }) : f);
    const rest = parts.slice(1).map(f => f.replace(/(^|\s)#([\p{L}\d_-]+)/gu, (m, a, t) => { const k = normTag(t); if (k && !tags.includes(k)) tags.push(k); return a; }).trim());
    const r = { en: parts[0].trim(), de: rest[0], ex: rest.slice(1).filter(Boolean).join("; ") };
    if (tags.length) r.tags = tags.slice(0, 5);
    if (wa.length) r.wa = waClean(wa.join(" ")) || undefined;
    if (part) r.part = part;
    if (unit) r.unit = unit;
    if (r.de) out.push(r);
  }
  return { name, rows: out, more, total };
}
// Zurück aus dem KI-Chat: Liegt eine Vokabelliste in der Zwischenablage, wird sie gleich geprüft (ein Tipp weniger).
let clipWatch = false, lastClip = "";
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !clipWatch || !$("#paste") || !navigator.clipboard || !navigator.clipboard.readText) return;
  try {
    const t = await navigator.clipboard.readText();
    if (!t || t === photoPrompt() || t === lastClip || !parseList(t).rows.length) return;
    clipWatch = false; lastClip = t; $("#paste").value = t; addParsed(t);
  } catch (e) {}
});
function renderImport(prefill) {
  if (prefill) { rows = prefill.rows; importName = prefill.name; }
  const shareFiles = !!(navigator.canShare && window.File);
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Vokabeln hinzufügen</h2></div>
    ${prefill ? `<p class="status">Jemand hat dir diese Unit geschickt. Prüf die Liste und tipp auf „Übernehmen“.</p>` : ""}
    <p class="muted small">Für deinen Kasten <b>${esc(L().name)}</b></p>
    <label class="f" id="unitNameRow">Name der Unit<input class="input" id="unitName" placeholder="z. B. Unit 2" value="${esc(importName)}"></label>
    ${prefill ? "" : `
    <details class="panel" id="parents">
      <summary><b>Für Eltern: Buchseite mit einem KI-Chat umwandeln</b></summary>
      <p class="muted small">Über dein eigenes Konto, nicht das deines Kindes. Die App schickt nichts selbst weg. Du entscheidest, an welchen Chat das Foto oder die Datei geht. Der Auftrag bittet den Chat auch um Tags wie #tiere oder #verb.</p>
      <label class="btn wide" for="photo">${ICON.camera}<span id="photoLabel">Foto aufnehmen</span></label>
      <input type="file" id="photo" accept="image/*" capture="environment" hidden>
      <label class="btn ghost wide" for="srcFile"><span id="fileLabel">Fotos oder Dateien wählen (auch mehrere)</span></label>
      <input type="file" id="srcFile" accept="image/*,application/pdf,.pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.csv,.txt" multiple hidden>
      <p class="small" id="photoCount" hidden></p>
      <button class="btn ghost wide" id="sharePhoto" hidden>${ICON.share}Datei und Auftrag an KI-Chat senden</button>
      <p class="muted small" id="shareHint" hidden>Im Teilen-Menü wählst du ChatGPT, Claude oder Gemini. Der Auftrag liegt außerdem in der Zwischenablage, falls die Chat-App nur das Bild übernimmt.</p>
      <details id="selfOpen">
        <summary class="small" style="cursor:pointer">Ohne Teilen-Menü: Chat selbst öffnen</summary>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
          <p class="muted small">Öffne den Chat mit dem Auftrag und häng dort das Foto oder die Datei an.</p>
          <div class="row">${Object.entries(BOTS).map(([k, b]) => `<a class="btn ghost small" data-bot="${k}" href="${esc(b.url(photoPrompt()))}" target="_blank" rel="noopener">${b.name}</a>`).join("")}</div>
          <div class="prompt" id="promptText">${esc(photoPrompt())}</div>
          <button class="btn ghost small" id="copy">Auftrag kopieren</button>
        </div>
      </details>
      <p class="muted small">Kopier danach die Antwort im Chat und komm zurück. Die App holt sie sich selbst aus der Zwischenablage. Ist die Liste lang, schreibt der Chat am Ende „WEITER“: Dann schreib ihm „weiter“ und hol den Rest genauso.</p>
    </details>
    <section class="panel">
      <h3>Eigene Liste</h3>
      <p class="muted small">Kopiere die Liste aus dem Chat oder lade die Datei, die der Chat dir gibt. Du kannst auch selbst tippen: eine Vokabel pro Zeile, <b>${esc(L().name.toLowerCase())} ; deutsch ; Beispielsatz ; #tag</b>.</p>
      <textarea id="paste" placeholder="${isEn() ? "mother ; Mutter&#10;brother ; Bruder ; I have got a brother." : "Wort ; deutsche Bedeutung"}"></textarea>
      <div class="row">
        ${navigator.clipboard && navigator.clipboard.readText ? '<button class="btn ghost small" id="fromClip">Aus Zwischenablage einfügen</button>' : ""}
        <label class="btn ghost small" for="answerFile">Antwort-Datei laden</label>
        <input type="file" id="answerFile" hidden>
        <button class="btn small" id="parse">Liste prüfen</button>
      </div>
    </section>`}
    <section class="panel" id="reviewPanel" hidden>
      <div class="spread"><h3>${prefill ? "Vokabeln der Unit" : "Erkannte Vokabeln"}</h3><span class="small muted" id="rcount"></span></div>
      <p class="small" id="rnote" hidden></p>
      <div class="review" id="review"></div>
      <button class="btn wide" id="save">Übernehmen</button>
    </section>
  `));
  const reset = () => { rows = []; photos = []; importName = ""; expect = 0; more = false; lastClip = ""; };
  $("#back").onclick = () => { reset(); renderHome(); };
  $("#unitName").oninput = e => importName = e.target.value;
  if (!prefill) {
    // Fotos sammeln: Jedes neue Foto oder jede gewählte Datei kommt dazu, damit eine ganze Unit (mehrere Seiten) in einem Rutsch geht
    $("#photo").onchange = $("#srcFile").onchange = e => {
      const add = [...e.target.files]; e.target.value = "";
      if (!add.length) return;
      photos = photos.concat(add).slice(-10);
      $("#photoLabel").textContent = "Noch ein Foto aufnehmen";
      $("#photoCount").hidden = false;
      $("#photoCount").textContent = (photos.length === 1 ? "1 Datei gewählt: " : photos.length + " Dateien gewählt: ") + photos.map(f => f.name).join(", ");
      const can = shareFiles && navigator.canShare({ files: photos });
      $("#sharePhoto").hidden = !can; $("#shareHint").hidden = !can;
      if (!can) { $("#selfOpen").open = true; toast("Teilen geht hier nicht. Öffne den Chat und häng die Datei an."); }
    };
    $("#sharePhoto").onclick = async () => {
      if (!photos.length) return;
      clipWatch = true;
      await copyText(photoPrompt());
      try { await navigator.share({ files: photos, text: photoPrompt() }); }
      catch (err) { if (err && err.name !== "AbortError") { $("#selfOpen").open = true; toast("Teilen hat nicht geklappt. Öffne den Chat selbst."); } }
    };
    $$("[data-bot]").forEach(a => a.onclick = () => { clipWatch = true; copyText(photoPrompt()); if (BOTS[a.dataset.bot].copyFirst) toast("Auftrag kopiert. Füge ihn im Chat ein."); });
    $("#copy").onclick = async () => {
      clipWatch = true;
      if (await copyText(photoPrompt())) toast("Auftrag kopiert");
      else { const r = document.createRange(); r.selectNodeContents($("#promptText")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Text markiert. Bitte kopieren."); }
    };
    if ($("#fromClip")) $("#fromClip").onclick = async () => {
      try { const t = await navigator.clipboard.readText(); $("#paste").value = t; addParsed(t); }
      catch (e) { toast("Kein Zugriff auf die Zwischenablage. Füge den Text mit langem Tippen ein."); }
    };
    $("#parse").onclick = () => addParsed($("#paste").value);
    // Kein accept am Feld (siehe #importFile). Eine Sicherung landet hier leicht aus Versehen: dann gleich zur Rückfrage statt „keine Vokabeln erkannt“.
    $("#answerFile").onchange = async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      let t = ""; try { t = await f.text(); } catch (err) { toast("Das Handy konnte die Datei nicht öffnen."); return; }
      if (/^\uFEFF?\s*\{/.test(t)) { reset(); restoreText(t); return; }
      $("#paste").value = t; addParsed(t);
    };
  }
  $("#save").onclick = () => {
    const good = rows.filter(r => r.en.trim() && r.de.trim());
    if (!good.length) { toast("Die Liste ist leer"); return; }
    // Mehrere Units aus der KI-Antwort („# Unit 1“, „# Unit 2“) kommen getrennt in den Kasten; sonst gilt der Name im Feld
    const fallback = $("#unitName").value.trim() || "Neue Unit", groups = new Map();
    const multi = unitsOf(good).length > 1;
    good.forEach(r => { const u = multi && r.unit || fallback; if (!groups.has(u)) groups.set(u, []); groups.get(u).push(r); });
    const done = []; let parted = false;
    const had = new Set(cardsAll().map(c => c.unit)), l = L();
    groups.forEach((list, unit) => {
      // Mehrere neue Units (z. B. ein ganzes Buch) warten erst einmal; gleich danach tippt man an, wie weit die Klasse ist
      if (groups.size > 1 && !had.has(unit)) { l.paused = l.paused || []; if (!l.paused.includes(unit)) l.paused.push(unit); }
      const k = addCards(unit, list); done.push({ unit, added: k, known: list.length - k });
      if (list.some(r => r.part)) { parted = true; bookOrder(unit, list); }   // mit Abschnitten: Reihenfolge wie in der Liste, damit „Wie weit seid ihr?“ stimmt
    });
    save(); reset();
    const added = done.reduce((n, u) => n + u.added, 0), many = groups.size > 1;
    renderImported({ units: done, stored: !$("#saveWarn"), title: `<b>${added} ${added === 1 ? "neues Wort ist" : "neue Wörter sind"}</b> in deinem Kasten.`,
      note: !added && parted ? "Die Abschnitte aus dem Buch sind jetzt ergänzt." : "",
      next: many ? "Weiter: Wie weit seid ihr?" : "Weiter", go: () => many ? renderPos(done[0].unit) : renderHome() });
  };
  if (rows.length) renderReview();
}
// Übernimmt Zeilen in eine Unit; doppelte Wörter in derselben Unit behalten ihren Lernstand,
// bekommen aber neue Eselsbrücken und Beispielsätze aus dem Link.
function addCards(unit, list, book) {
  const existing = new Map(cardsAll().filter(c => c.unit === unit).map(c => [norm(c.en) + "|" + norm(c.de), c]));
  let added = 0;
  list.forEach(r => {
    const k = norm(r.en) + "|" + norm(r.de), old = existing.get(k);
    if (existing.has(k)) { if (old) { if (r.mn) old.mn = r.mn; if (r.dx) old.dx = r.dx; if (r.ex && !old.ex) old.ex = r.ex.trim(); if (r.tags) old.tags = [...new Set([...(old.tags || []), ...r.tags])]; if (r.part) old.part = r.part; if (r.imp) old.imp = r.imp; if (r.wa) old.wa = r.wa; if (book) old.book = book; if (r.nf) old.nf = 1; else if (book) delete old.nf; } return; }
    existing.set(k, null);
    const c = { id: uid(), en: r.en.trim(), de: r.de.trim(), ex: (r.ex || "").trim(), unit, lang: S.cur, level: 0, due: 0 };
    if (r.mn) c.mn = r.mn;
    if (r.dx) c.dx = r.dx;
    if (r.tags && r.tags.length) c.tags = r.tags;
    if (r.part) c.part = r.part;
    if (r.nf) c.nf = 1;
    if (r.imp) c.imp = r.imp;
    if (r.wa) c.wa = r.wa;
    if (book) c.book = book;
    S.cards.push(c); added++;
  });
  if (book) { dropSample(S, L()); ordCache = null; }
  dayLog().added += added;
  return added;
}
// Rückmeldung nach jedem Import: Balken und eine Zeile je Kapitel, dann die Summe. units: [{ book, unit, added, known }], known fehlt beim Einspielen.
// Gespeichert ist vorher schon alles. Der Balken zählt nur durch, was angekommen ist: Wer die App mittendrin schließt, verliert nichts.
function renderImported({ units, title, note, next, go, stored = true }) {
  const sum = k => units.reduce((n, u) => n + (u[k] || 0), 0), added = sum("added"), known = sum("known"), all = Math.max(1, added + known);
  const books = [...new Set(units.map(u => u.book || ""))], w = n => `${n} ${n === 1 ? "Wort" : "Wörter"}`;
  const line = u => u.known == null ? w(u.added) : !u.added ? "nichts Neues" : `${u.added} neu${u.known ? `, ${u.known} schon da` : ""}`;
  app.replaceChildren(h(`<div class="welcome imported"><h1 id="impTitle">Wörter kommen an …</h1>
    <div class="bar" role="progressbar" aria-label="Import" aria-valuemin="0" aria-valuemax="100"><i style="width:0%"></i></div>
    <p id="impCount" class="impcount" aria-live="off">0 von ${w(added + known)}</p>
    <div id="impEnd" role="status"></div>
    <section class="panel">${books.map(b => `${b || books.length > 1 ? `<h3>${esc(b || "Eigene Wörter")}</h3>` : ""}
      <ul class="implist">${units.map((u, i) => (u.book || "") === b ? `<li data-imp="${i}"><span>${esc(u.unit || "Ohne Kapitel")}</span><b>${line(u)}</b></li>` : "").join("")}</ul>`).join("")}</section></div>`));
  window.scrollTo(0, 0);
  const li = books.flatMap(b => units.map((u, i) => (u.book || "") === b ? i : -1).filter(i => i >= 0)), bar = $(".imported .bar"), step = Math.min(140, 1600 / units.length);
  let k = 0, seen = 0;
  const end = () => {
    $("#impTitle").textContent = !stored ? "Nicht gespeichert" : added ? "Geschafft! 🎉" : "Alles schon da";
    $("#impCount").hidden = true;
    $("#impEnd").replaceChildren(h(`<p>${!stored ? "Der Speicher auf diesem Gerät ist voll. Die neuen Wörter sind weg, sobald du die App schließt." : added ? title : "Diese Wörter waren schon in deinem Kasten. Es kam nichts Neues dazu."}${stored && added && known ? ` ${w(known)} ${known === 1 ? "war" : "waren"} schon da.` : ""}</p>${note && stored ? `<p>${note}</p>` : ""}
      <button class="btn wide" id="impGo">${esc(next)}</button>`));
    $("#impGo").onclick = go;
  };
  const tick = () => {
    if (!bar.isConnected) return;
    const u = units[li[k++]]; seen += u.added + (u.known || 0);
    const pct = Math.round(k === li.length ? 100 : seen / all * 100);
    bar.firstElementChild.style.width = pct + "%"; bar.setAttribute("aria-valuenow", pct);
    $("#impCount").textContent = `${seen} von ${w(added + known)}`;
    $(`[data-imp="${li[k - 1]}"]`).classList.add("on");
    setTimeout(k < li.length ? tick : () => { if (bar.isConnected) end(); }, k < li.length ? step : 350);
  };
  if (units.length) setTimeout(tick, step); else end();
}
// Karten einer Unit in die Reihenfolge des Buchs bringen (wichtig für „Wir sind bei … bis Wort“), andere Karten bleiben, wo sie sind
function bookOrder(unit, rows) {
  const rank = new Map(rows.map((r, i) => [norm(r.en) + "|" + norm(r.de), i])), mine = c => c.lang === S.cur && c.unit === unit;
  const slots = [], cs = [];
  S.cards.forEach((c, i) => { if (mine(c)) { slots.push(i); cs.push(c); } });
  const key = c => rank.get(norm(c.en) + "|" + norm(c.de)) ?? 1e9;
  cs.map((c, i) => [c, i]).sort((x, y) => key(x[0]) - key(y[0]) || x[1] - y[1]).forEach(([c], j) => { S.cards[slots[j]] = c; });
  ordCache = null;
}
// Ein Link mit einem ganzen Buch: Jede Unit lässt sich gleich lernen oder erst einmal pausieren.
function renderBook(p) {
  const have = new Set(cardsAll().map(c => c.unit)), total = p.units.reduce((n, u) => n + u.rows.length, 0);
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Vokabeln übernehmen</h2></div>
    <section class="hero">
      <b class="herotitle">${esc(p.title || "Vokabelpaket")}</b>
      <span class="muted small">${esc(p.lang)} · ${p.units.length === 1 ? esc(p.units[0].name) : p.units.length + " Units"} · ${total} Wörter</span>
    </section>
    <section class="panel">
      ${p.units.map((u, i) => {
        const bold = u.rows.filter(r => !r.nf).length;
        return `<p><b>${esc(u.name)}</b><br><span class="muted small">${u.rows.length} Wörter${bold < u.rows.length ? `, davon ${bold} fett gedruckt` : ""}${have.has(u.name) ? " · schon im Kasten, nur Neues kommt dazu" : ""}</span></p>`;
      }).join("")}
      ${p.units.some(u => u.rows.some(r => r.nf)) ? '<p class="muted small">Abgefragt werden erst einmal nur die fett gedruckten Wörter. Auf der Startseite kannst du bei jeder Unit auf „Alle“ umschalten.</p>' : ""}
      <p class="muted small">Gleich danach tippst du an, wie weit ihr in der Schule seid. Nur das wird abgefragt.</p>
    </section>
    <button class="btn wide" id="save">Übernehmen</button>`));
  // Es kommt immer die ganze Unit. Neue Units stehen auf „nur fett“ (Lernwortschatz im Buch), umschalten geht auf der Startseite.
  $("#back").onclick = () => renderHome();
  $("#save").onclick = () => {
    const lang = L(), done = [];
    lang.paused = lang.paused || []; const fat = new Set(lang.fat || []);
    // Es kommen immer alle Wörter in den Kasten; „nur fett“ blendet die übrigen aus und lässt sich auf der Startseite umschalten.
    p.units.forEach(u => { const hadNf = cardsAll().some(c => c.unit === u.name && c.nf), k = addCards(u.name, u.rows, p.title); done.push({ book: p.title, unit: u.name, added: k, known: u.rows.length - k });
      if (k && have.has(u.name)) bookOrder(u.name, u.rows);
      if (!hadNf && u.rows.some(r => r.nf)) fat.add(u.name);   // neu dazugekommene nicht fette Wörter starten ausgeblendet
      if (!have.has(u.name)) lang.paused.push(u.name); });
    lang.fat = [...fat];
    save();
    const added = done.reduce((n, u) => n + u.added, 0);
    renderImported({ units: done, stored: !$("#saveWarn"), title: `<b>${added} ${added === 1 ? "neues Wort ist" : "neue Wörter sind"}</b> in deinem Kasten.`,
      next: "Weiter: Wie weit seid ihr?", go: () => renderPos(p.units[0].name) });
  };
  window.scrollTo(0, 0);
}
// Namen der Units in einer Liste, in der Reihenfolge des ersten Auftretens
function unitsOf(list) { return [...new Set(list.map(r => r.unit).filter(Boolean))]; }
function addParsed(text) {
  const p = parseList(text);
  if (!p.rows.length) { toast(`Keine Zeile im Format ${L().name.toLowerCase()} ; deutsch gefunden`); return; }
  // Fortsetzung („weiter“) ohne eigene Unit-Zeile gehört zur zuletzt gelesenen Unit
  const lastUnit = rows.length ? rows[rows.length - 1].unit : "";
  if (lastUnit) p.rows.forEach(r => { if (!r.unit) r.unit = lastUnit; });
  rows = rows.concat(p.rows);
  more = p.more; if (p.total) expect = p.total;
  if (p.name && !$("#unitName").value.trim()) { $("#unitName").value = p.name; importName = p.name; }
  if (more) { clipWatch = true; toast("Die Liste ist noch nicht fertig. Schreib im Chat „weiter“ und hol den Rest genauso."); }
  else toast(`${rows.length} Wörter gefunden. Prüfen und übernehmen.`);
  renderReview();
  $("#reviewPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}
function renderReview() {
  $("#reviewPanel").hidden = !rows.length;
  const us = unitsOf(rows);
  $("#rcount").textContent = rows.length + " Wörter" + (us.length > 1 ? ` in ${us.length} Units` : "");
  // Hinweise: mehrere Units, fehlender Rest, Zahl stimmt nicht mit der Zählung des Chats überein
  const note = [];
  if (us.length > 1) note.push("Units: " + us.map(u => `${u} (${rows.filter(r => r.unit === u).length})`).join(", ") + ". Jede kommt einzeln in den Kasten.");
  if (more) note.push("⚠️ Es fehlt noch ein Teil. Schreib im Chat „weiter“ und hol den Rest.");
  else if (expect && expect !== rows.length) note.push(`⚠️ Der Chat hat ${expect} Wörter gezählt, hier sind ${rows.length}. Vergleich die Liste lieber mit dem Buch.`);
  const rn = $("#rnote"); if (rn) { rn.hidden = !note.length; rn.textContent = note.join(" "); }
  // Bei mehreren Units kommen die Namen aus der Liste; das Namensfeld würde nur verwirren
  if ($("#unitNameRow")) $("#unitNameRow").hidden = us.length > 1 && rows.every(r => r.unit);
  const box = $("#review");
  box.replaceChildren(h(`<div class="rrow small muted"><span>${esc(L().name)}</span><span>Deutsch</span><span></span></div>` +
    rows.map((r, i) => `<div class="rrow"><input class="input" data-k="en" data-i="${i}" value="${esc(r.en)}" aria-label="${esc(L().name)}">
      <input class="input" data-k="de" data-i="${i}" value="${esc(r.de)}" aria-label="Deutsch">
      <button data-rm="${i}" aria-label="Zeile entfernen">×</button>
      <input class="input rtags" data-k="tags" data-i="${i}" value="${esc((r.tags || []).map(t => "#" + t).join(" "))}" placeholder="#tags" aria-label="Tags"></div>`).join("")));
  $$("input", box).forEach(inp => inp.oninput = () => {
    const r = rows[+inp.dataset.i];
    if (inp.dataset.k === "tags") r.tags = inp.value.split(/[\s,]+/).map(normTag).filter(Boolean).slice(0, 5); else r[inp.dataset.k] = inp.value;
  });
  $$("[data-rm]", box).forEach(b => b.onclick = () => { rows.splice(+b.dataset.rm, 1); renderReview(); });
}

// ---------- Unit teilen ----------
async function renderShare(unit) {
  const cards = cardsL().filter(c => c.unit === unit);
  const link = appUrl() + "#pack=" + await encodePack(unit, cards);
  let qrSvg = "";
  try {
    if (window.qrcode && link.length <= 2000) { const q = qrcode(0, "L"); q.addData(link, "Byte"); q.make(); qrSvg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
  } catch (e) { qrSvg = ""; }
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Unit teilen</h2></div>
    <section class="panel">
      <h3 style="overflow-wrap:anywhere">${esc(unit)}</h3>
      <p class="muted small">${esc(L().name)}, ${cards.length} Wörter. Der Link enthält nur die Wortliste, keinen Lernstand und keine Namen. Wer ihn öffnet, kann die Unit in die eigene App übernehmen.</p>
      ${qrSvg ? `<div class="qr" role="img" aria-label="QR-Code für diese Unit">${qrSvg}</div><p class="muted small" style="text-align:center">Zum Scannen mit der Handy-Kamera, zum Beispiel vom Beamer.</p>`
        : `<p class="status">Für einen QR-Code sind es zu viele Wörter. Teile den Link oder teile die Unit in zwei Teile.</p>`}
      ${navigator.share ? `<button class="btn wide" id="shareLink">${ICON.share}Link teilen</button>` : ""}
      <button class="btn ghost wide" id="copyLink">Link kopieren</button>
    </section>
  `));
  $("#back").onclick = renderHome;
  if ($("#shareLink")) $("#shareLink").onclick = async () => { try { await navigator.share({ title: unit, text: `Vokabeln: ${unit}`, url: link }); } catch (e) {} };
  $("#copyLink").onclick = async () => toast(await copyText(link) ? "Link kopiert" : "Kopieren ging nicht");
}

// ---------- Grammatik: erst erklären, dann üben ----------
const GRAM = window.GRAMMAR || {};
let G = null;
function gData() { const d = GRAM[L().name]; if (d && d.books) gBuch(d); return d; }
// Grammatik für mehrere Schulbücher (grammatik-es.js): Die Themen bleiben gleich, das Buch bestimmt nur Reihenfolge und Freischaltung.
// Gewähltes Buch: gbuch an der Sprache ("ohne" = nach Themen). Ohne Wahl zählt das Buch, aus dem Wörter im Kasten liegen.
function gBuchKey(d) {
  const g = L().gbuch; if (g === "ohne" || d.books.some(b => b.key === g)) return g;
  const b = d.books.find(b => gBuchKarten(b).length); return b ? b.key : "ohne";
}
// Eigene Wörter aus diesem Buch; vor = gemeinsamer Anfang des Namens, wenn es mehrere Bände gibt
function gBuchKarten(b) { return cardsL().filter(c => String(c.book || "").startsWith(b.vor || b.name)); }
function gBuch(d) {
  const key = gBuchKey(d), buch = d.books.find(x => x.key === key);
  // Einheiten ab Nummer 11 gehören zum zweiten Lernjahr. Sie zählen erst, wenn Wörter daraus im Kasten liegen, sonst stehen die Themen unten unter „Mehr üben“.
  const zwei = buch && buch.units.some(u => u[0] > 10) ? new Set(gBuchKarten(buch).map(c => c.unit)) : new Set();
  const jahr2 = !!buch && buch.units.some(u => u[0] > 10 && zwei.has(u[1]));
  const stand = key + (jahr2 ? "+2" : ""); if (d.stand === stand) return; d.stand = stand; d.buch = key;
  const b = buch && { units: buch.units.filter(u => u[0] <= 10 || jahr2) }, rest = new Set(d.topics), order = [];
  if (!b) { d.bands = d.groups.map(([id, label]) => ({ id, label })); d.topics.forEach(t => { t.band = t.grp; delete t.part; }); return; }
  d.bands = b.units.map(([n, label]) => ({ id: `${key}-${n}`, group: n > 10 ? "2. Lernjahr" : "1. Lernjahr", label }));
  b.units.forEach(([n, , u]) => Object.entries(typeof u === "string" ? { "": u } : u).forEach(([part, ids]) => ids.split(" ").forEach(id => {
    const t = d.topics.find(x => x.id === id); if (!t) return;
    t.band = `${key}-${n}`; if (part) t.part = part; else delete t.part; rest.delete(t); order.push(t);
  })));
  // Themen, die dieses Buch nicht nennt
  d.bands.push({ id: "mehr", group: "Mehr üben", label: "Weitere Themen" }, { id: "mehr2", group: "Mehr üben", label: "Themen aus dem 2. Lernjahr" });
  rest.forEach(t => { t.band = t.jahr === 2 ? "mehr2" : "mehr"; delete t.part; order.push(t); });
  d.topics = order;
}
// Themen mit gen (grammatik-fr.js): Aufgaben entstehen aus den freigeschalteten Wörtern. Neu berechnet nur,
// wenn sich die freigeschalteten Wörter ändern, damit die Fragennummern einer laufenden Runde stabil bleiben.
let gGenKey = "";
function gGen() {
  const d = gData(); if (!d || !d.topics.some(t => t.gen)) return;
  const ws = cardsL().filter(c => !isPaused(c)), key = `${S.cur}|${ws.length}|${ws.map(c => c.id + (c.wa || "")).join(",").length}`;
  if (key === gGenKey) return; gGenKey = key;
  const words = ws.map(c => ({ c, i: window.wortInfo ? window.wortInfo(c, L().code) : {} }));
  d.topics.forEach(t => {
    if (!t.gen) return;
    if (!t.allCats) t.allCats = t.cats;
    const r = t.gen(words) || {};
    t.need = r.need || (r.bank && Object.keys(r.bank).length ? "" : "Noch zu wenige passende Wörter freigeschaltet");
    if (t.need) { delete t.tasks; delete t.catOf; t.cats = t.allCats; return; }
    t.tasks = []; t.catOf = []; t.cats = {};
    Object.entries(r.bank).forEach(([k, ts]) => { t.cats[k] = t.allCats[k]; ts.forEach(x => { t.tasks.push(x); t.catOf.push(k); }); });
  });
}
// Davids Wunsch: Grammatik ab Stufe 2 selbst schreiben statt auswählen, wie in der Klassenarbeit.
// Nur wo die Lücke eindeutig ist: Die Grundform steht in Klammern am Satzende, z. B. „I ___ yesterday. (think)“.
function gLevel(t, i) {
  if (t.cats && t.catOf) { const c = (((S.gcat || {})[S.cur] || {})[t.id] || {})[t.catOf[i]]; return c ? c.lv : 0; }
  const st = gStore()[t.id]; return st ? st.box || 0 : 0;
}
function gTyped(task, t, i) {
  if (!task || gLevel(t, i) < 2) return task;
  const [type, q] = task;
  // Englisch und Spanisch: ausgewählte Auswahlaufgaben mit ergänzter Grundform (grammatik-tippen.js, grammatik-tippen-es.js)
  const map = isEn() ? window.GRAM_TIPPEN : /^es/.test(L().code) ? window.GRAM_TIPPEN_ES : null;
  const tp = type === "pick" && map && map[q];
  if (tp !== undefined && tp !== false && tp !== null && map && q in map) {
    const [hint, ...alts] = Array.isArray(tp) ? tp : [tp];
    return ["gap", hint ? `${q} (${hint})` : q, [task[2][0], ...alts].join("|"), task[3]];
  }
  // Französisch: „der Hund“ heißt: → Artikel und Nomen selbst schreiben (le chien)
  if (type === "pick" && /^fr/.test(L().code) && /^„[^“]+“ heißt:$/.test(q) && /^(?:(?:le|la|les|un|une|des) \S+|l['’]\S+)$/.test(task[2][0]))
    return ["gap", q, task[2][0], task[3]];
  if (!q || !q.includes("___") || !/\([^)]*\)\s*$/.test(q)) return task;
  if (type === "gap" && task[4]) return ["gap", q, task[2], task[3]];
  if (type === "pick") return ["gap", q, task[2][0], task[3]];
  return task;
}
function gReady(t) { return !!(t.explain && t.tasks); }
function gStore() { return S.gram[S.cur] || (S.gram[S.cur] = {}); }
// **fett** in den Texten wird markiert; alles andere wird als Text ausgegeben.
function gmark(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<mark>$1</mark>").replace(/~~(.+?)~~/g, "<s class=\"gwrong\">$1</s>"); }
function gStars(r) { if (!r) return ""; const n = r.best >= 1 ? 3 : r.best >= .75 ? 2 : 1; return "★".repeat(n) + "☆".repeat(3 - n); }
// Grammatik-Kasten: Geübte Themen bekommen ein Fach und melden sich in wachsenden Abständen in der Tagesrunde.
// Haken für „Wir sind bei“ (Lernlogik): gesperrte Themen kommen nicht in die Tagesrunde.
// Grammatik aus Camden Town 5 (band ct-N) und 6 bis 9 (band ct6-N … ct9-N) kommt erst, wenn Theme N im Buch erreicht ist („Wir sind bei“).
// Mit part ("A"/"B") erst, wenn dieser Part erreicht ist.
// Buchkarten zu einem band: ct-N / ct6-N … ct9-N (Camden Town 5/6 … 9, Theme N), ap1-N (À plus! 1, Unité N); null = kein Buch-band
function gBandCards(id) {
  let m = /^ct(\d)?-(\d+)$/.exec(id || "");
  if (m) { const bk = new RegExp(`^Camden Town ${m[1] || 5}`), re = new RegExp(`^Theme ${m[2]}\\b`); return cardsL().filter(c => bk.test(c.book || "") && re.test(c.unit)); }
  m = /^ap(\d)-(\d+)$/.exec(id || "");
  if (m) return cardsL().filter(c => c.book === `À plus! ${m[1]}` && c.unit === `Unité ${m[2]}`);
  const d = GRAM[L().name], b = d && d.books && d.books.find(x => String(id || "").startsWith(x.key + "-"));
  if (b) { const u = b.units.find(x => `${b.key}-${x[0]}` === id); return u ? gBuchKarten(b).filter(c => c.unit === u[1]) : []; }
  return null;
}
// Name eines Abschnitts: Volet (À plus!), Part (Camden Town), Teil (Spanischbücher)
function gPart(p) { return /^V\d$/.test(p) ? `Volet ${p.slice(1)}` : (gData() || {}).books ? (p === "PP" ? "Einstieg" : `Teil ${p}`) : `Part ${p}`; }
// Überschrift eines Grammatik-Bands (Davids Wunsch: kein fest eingebautes „Kapitel 2“). Der Name kommt aus den eigenen Wörtern:
// der Kapitelname der Unit, zu der das Band gehört. Gibt es dazu noch keine Wörter, bleibt die Überschrift leer.
function gBandName(b) {
  if (!/^Kapitel \d+$/.test(b.label || "")) return b.label || "";
  const cs = gBandCards(b.id);
  return (cs && cs.length && cs[0].unit) || "";
}
function gUnlocked(t) {
  const cs = gBandCards(t.band); if (!cs) return true;
  if (!cs.length) return true;
  const ps = t.part ? cs.filter(c => String(c.part || "").startsWith(t.part)) : cs;
  return (ps.length ? ps : cs).some(c => !isPaused(c));
}
function gDue() {
  const d = gData(); if (!d) return [];
  gGen();
  const st = gStore(), now = Date.now();
  return d.topics.filter(t => gReady(t) && gUnlocked(t) && st[t.id] && st[t.id].box && st[t.id].due <= now).sort((a, b) => st[a.id].due - st[b.id].due);
}
// Ein fälliges Thema kommt ans Ende der Tagesrunde: ohne Fragenpool ganz, mit Fragenpool nur die fälligen Fehlerquellen.
function grammarItems() {
  const t = gDue()[0]; if (!t) return [];
  return (t.catOf ? gPickDue(t) : gPick(t)).map(i => `g|${t.id}|${i}`);
}
// ---------- Fehlerquellen-Kasten ----------
// Themen mit Fragenpool (cats/bank): Jede Fehlerquelle hat eine eigene Stufe 1–5 (0 = noch nicht geprüft) und einen eigenen Termin.
// Stufen sagen ehrlich, was die App weiß: wie lange nach dem letzten Üben die Fehlerquelle noch richtig war.
const G_MIN = 10, G_MAX = 15, G_EXTRA = 2;
const GL_IVL = [0, 1, 3, 7, 16, 35];   // Tage bis zur nächsten Prüfung je Stufe
const GL_NAME = ["Noch nicht geprüft", "Noch unsicher", "Wackelt noch", "Klappt", "Sicher", "Langfristig sicher"];
const GL_WHY = ["Kam noch nicht dran.", "Zuletzt falsch. Kommt morgen wieder.", "Richtig, aber noch nicht nach ein paar Tagen bestätigt.",
  "Auch nach ein paar Tagen richtig.", "Auch nach über einer Woche richtig.", "Auch nach über zwei Wochen richtig."];
function gCatStore(id) {
  const a = S.gcat || (S.gcat = {}), b = a[S.cur] || (a[S.cur] = {}), c = b[id] || (b[id] = {});
  Object.keys(c).forEach(k => { if (typeof c[k] === "number") c[k] = { lv: 0, due: 0, seen: [] }; });   // alte Fehlerwerte (Testpaket v52)
  return c;
}
function gCat(t, k) { const cs = gCatStore(t.id); return cs[k] || (cs[k] = { lv: 0, due: 0, seen: [] }); }
function gWeak(t) { return Object.keys(t.cats || {}).filter(k => { const c = gCat(t, k); return c.lv > 0 && c.lv <= 2; }); }
function gByCat(t) { const by = {}; t.catOf.forEach((k, i) => (by[k] = by[k] || []).push(i)); return by; }
// Frage einer Fehlerquelle wählen: zuerst eine, die zuletzt nicht dran war
function gFresh(t, k, used) {
  const all = gByCat(t)[k] || [], seen = gCat(t, k).seen || [];
  const free = all.filter(i => !used.has(i)), fresh = free.filter(i => !seen.includes(i));
  const pool = fresh.length ? fresh : free; return pool.length ? pool[Math.floor(Math.random() * pool.length)] : -1;
}
// Einzelübung: jede Fehlerquelle mindestens einmal, wacklige doppelt, 10–15 Fragen
function gPick(t) {
  if (!t.catOf) return shuffle(t.tasks.map((_, i) => i));
  const used = new Set(), weak = gWeak(t), cats = shuffle(Object.keys(gByCat(t))).sort((a, b) => weak.includes(b) - weak.includes(a));
  const n = Math.min(G_MAX, Math.max(G_MIN, cats.length + weak.length)), take = k => { const i = gFresh(t, k, used); if (i >= 0) used.add(i); return i >= 0; };
  cats.forEach(k => { if (used.size < n) take(k); });
  weak.forEach(k => { if (used.size < n) take(k); });
  for (let guard = 0; used.size < n && guard < 99; guard++) take(cats[guard % cats.length]);
  return shuffle([...used]);
}
// Tagesrunde: nur fällige Fehlerquellen, je eine Frage (höchstens 8)
function gPickDue(t) {
  const now = Date.now(), used = new Set();
  const due = Object.keys(t.cats).filter(k => gCat(t, k).due <= now).sort((a, b) => gCat(t, a).lv - gCat(t, b).lv).slice(0, 8);
  due.forEach(k => { const i = gFresh(t, k, used); if (i >= 0) used.add(i); });
  return used.size ? shuffle([...used]) : gPick(t).slice(0, 8);
}
// Antwort auswerten. rc = Rundenstand je Fehlerquelle. Rückgabe: Index einer neuen Frage derselben Fehlerquelle (Beweisfrage) oder -1.
function gCatAnswer(rc, t, i, ok, used) {
  if (!t.catOf) return -1;
  const k = t.catOf[i], c = gCat(t, k), r = rc[k];
  c.seen = [i, ...(c.seen || []).filter(x => x !== i)].slice(0, 6);
  let need = false;
  if (!r) { rc[k] = { res: ok ? "ok" : "bad", extra: 0 }; need = !ok; }
  else if (r.res === "bad") { if (ok) r.res = "fixed"; else need = true; }
  else if (!ok) { r.res = "bad"; need = true; }
  if (!need || rc[k].extra >= G_EXTRA) return -1;
  const j = gFresh(t, k, used); if (j < 0) return -1;
  rc[k].extra++; used.add(j); return j;
}
// Rundenende: Stufen setzen. Gleich richtig → eine Stufe hoch (wenn fällig oder noch unter Stufe 2),
// erst mit neuer Frage verbessert → eine Stufe runter (mindestens 1), auch die neue Frage falsch → Stufe 1.
function gCatFinish(t, rc) {
  if (!t.cats) return [];
  const now = Date.now(), moved = [];
  Object.entries(rc || {}).forEach(([k, r]) => {
    const c = gCat(t, k), lv0 = c.lv;
    if (r.res === "ok") { if (c.due <= now || c.lv < 2) c.lv = Math.min(5, Math.max(2, c.lv + 1)); }
    else if (r.res === "fixed") c.lv = Math.max(1, Math.min(c.lv, 3) - 1);
    else c.lv = 1;
    if (c.lv !== lv0 || c.due <= now) c.due = today() + GL_IVL[c.lv] * DAY;
    moved.push([k, lv0, c.lv]);
  });
  // Thema im Kasten: Fach = Durchschnitt der Stufen, fällig = früheste Fehlerquelle
  const st = gStore(), ks = Object.keys(t.cats), lvs = ks.map(k => gCat(t, k).lv).filter(Boolean);
  if (st[t.id] && lvs.length) { st[t.id].box = Math.max(1, Math.round(lvs.reduce((a, b) => a + b, 0) / lvs.length)); st[t.id].due = Math.min(...ks.map(k => gCat(t, k).due)); }
  return moved;
}
function gTip(t, i) { const c = t.catOf && t.cats && t.cats[t.catOf[i]]; return c ? `<p class="small gtip"><b>${esc(c.n)}:</b> ${gmark(c.tip)}</p>` : ""; }
function glDots(lv) { return `<span class="gldots" aria-label="Stufe ${lv} von 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= lv ? `on l${lv}` : ""}"></i>`).join("")}</span>`; }
// Ins nächste Fach geht es erst nach der ganzen Runde, mit höchstens einem Fehler beim ersten Versuch.
const G_MAX_ERR = 1;
function gMove(id, ok) {
  const d = gData(), t = d && d.topics.find(x => x.id === id), st = gStore()[id]; if (!t || !st) return "";
  const b0 = st.box || 1;
  st.box = ok ? Math.min(7, b0 + 1) : Math.max(1, b0 - 2); st.due = today() + INTERVAL[st.box] * DAY;
  return ok ? `Grammatik „${esc(t.t)}“ wandert weiter in Fach ${st.box}.` : `Grammatik „${esc(t.t)}“ rutscht zurück in Fach ${st.box} und kommt morgen wieder.`;
}
// ---------- Unregelmäßige Verben: eigener Kasten (eine eigene „Sprache“ mit kind: "verbs") ----------
// S.verbPP: mit past participle (3. Form). Standard aus. Beim Einschalten fangen alle Verben von vorn an.
const VERB_UNIT = "Unregelmäßige Verben";
function verbLang(create) {
  let l = S.langs.find(x => x.kind === "verbs");
  if (!l && create) { l = { id: uid(), name: VERB_UNIT, code: frHome() ? "fr-FR" : esHome() ? "es-ES" : "en-GB", kind: "verbs", dir: "de-en", newDay: 0, newCount: 0 }; S.langs.push(l); }
  return l;
}
function verbText(v) { return S.verbPP ? `${v[0]} – ${v[1]} – ${v[2]}` : `${v[0]} – ${v[1]}`; }
function verbCards() { const l = verbLang(); return l ? S.cards.filter(c => c.lang === l.id && c.vb) : []; }
function setVerbPP(on) {
  S.verbPP = !!on;
  verbCards().forEach(c => {
    const v = IRREG.find(x => x[0] === c.vb); if (!v) return;
    c.en = verbText(v);
    if (on) { c.level = 0; c.due = 0; ["st", "df", "seen", "ivl", "chk", "pl"].forEach(k => delete c[k]); }
  });
  save();
}
function toggleVerb(v) {
  const l = verbLang(true), c = S.cards.find(x => x.lang === l.id && x.vb === v[0]);
  if (c) {
    if (c.level > 0 && !confirm(`„${v[0]}“ hast du schon geübt. Wirklich wieder aus dem Kasten nehmen?`)) return false;
    S.cards = S.cards.filter(x => x !== c);
  } else S.cards.push({ id: uid(), en: verbText(v), de: v[3], ex: v[4] || "", unit: VERB_UNIT, lang: l.id, level: 0, due: 0, vb: v[0] });
  save(); return true;
}
// ---------- Verben abfragen: Gefragt wird nach den Formen, nicht nach der Bedeutung (die lernt man bei den Vokabeln) ----------
// Frage: Grundform (go), Antwort: simple past (went) oder mit past participle (went – gone).
// Falsche Antworten sind immer ähnlich: falsch regelmäßig (goed), nach dem Muster anderer Verben (think → thank wie drink → drank),
// die andere Form (gone statt went), die Grundform selbst.
const VERB_ALSO = { be: ["were"], bear: ["born"], get: ["gotten"], dive: ["dove"], prove: ["proved", "proven"], show: ["showed"], hang: ["hanged"], light: ["lighted"],
  burn: ["burned"], dream: ["dreamed"], learn: ["learned"], lean: ["leaned"], leap: ["leaped"], smell: ["smelled"], spell: ["spelled"], spill: ["spilled"],
  spoil: ["spoiled"], kneel: ["kneeled"], sew: ["sewed"], mow: ["mowed"], swell: ["swelled"], knit: ["knitted"], speed: ["speeded"], spit: ["spit"], wake: ["waked"] };
function verbOf(card) { return card.vb && IRREG.find(v => v[0] === card.vb); }
function verbSol(v) { return S.verbPP ? `${v[1]} – ${v[2]}` : v[1]; }
function regPast(b) {
  if (/e$/.test(b)) return b + "d";
  if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + "ied";
  if (/^[^aeiou]*[aeiou][bdgklmnprt]$/.test(b)) return b + b.slice(-1) + "ed";
  return b + "ed";
}
function verbWrong(v, k) {   // k = 1 simple past, 2 past participle; gibt ähnliche, aber falsche Formen zurück
  const b = v[0], ok = new Set([v[k], ...(VERB_ALSO[b] || [])].flatMap(x => x.split("/"))), out = new Map();
  const add = (t, w) => { if (t && t.length > 1 && /[aeiouy]/.test(t) && !ok.has(t) && !/eo|[aeiou]{3}/.test(t)) out.set(t, Math.max(out.get(t) || 0, w)); };
  IRREG.forEach(o => {
    if (o[0] === b) return;
    let i = 0; while (i < o[0].length && o[0][i] === o[k][i]) i++;
    const from = o[0].slice(i), to = o[k].slice(i);
    if (from.length >= 2 && to && b.endsWith(from) && b.length > from.length) add(b.slice(0, -from.length) + to, 3 + from.length);
  });
  if (b.length > 2) add(regPast(b), 4);
  add(v[3 - k], 3);
  if (v[k] !== b) add(b, 2);
  add(v[k].replace(/ought$/, "aught"), 3); add(v[k].replace(/aught$/, "ought"), 3);
  if (/[^aeiou]e?n$/.test(v[k]) && k === 2) add(v[k].replace(/e?n$/, ""), 2);
  if (k === 2 && !/n$/.test(v[k])) add(v[1] + (/e$/.test(v[1]) ? "n" : "en"), 3);
  const m = v[k].match(/^(.*?)([aeiou]+)([^aeiou]*e?)$/);   // Reserve: anderer Vokal (cut → cat, cot)
  if (m) ["a", "e", "i", "o", "u", "ou", "oo", "ea"].forEach(x => x !== m[2] && add(m[1] + x + m[3], 1));
  return shuffle([...out].sort((a, c) => c[1] - a[1]).slice(0, 8)).sort((a, c) => c[1] - a[1]).map(x => x[0]);
}
function verbOpts(v) {
  const sol = verbSol(v), out = new Set();
  if (!S.verbPP) shuffle(verbWrong(v, 1).slice(0, 5)).forEach(t => out.size < 3 && out.add(t));
  else {
    const wp = verbWrong(v, 1), wpp = verbWrong(v, 2), c = [];
    wp.slice(0, 3).forEach(t => c.push(`${t} – ${v[2]}`));
    wpp.slice(0, 3).forEach(t => c.push(`${v[1]} – ${t}`));
    if (v[1] !== v[2]) c.push(`${v[2]} – ${v[1]}`);
    if (wp[0] && wpp[0]) c.push(`${wp[0]} – ${wpp[0]}`);
    shuffle(c).forEach(t => t !== sol && out.size < 3 && out.add(t));
  }
  return shuffle([sol, ...out]);
}
// Formen selbst schreiben: ein Eingabefeld je Form. Ein Tippfehler (1 Buchstabe) zählt als „fast“.
function verbTypeUi(area, v, done) {
  const ks = S.verbPP ? [1, 2] : [1], names = { 1: "simple past", 2: "past participle" };
  area.replaceChildren(h(`<form class="vslots" id="vtype" autocomplete="off">${ks.map((k, j) => `<label class="vslot"><span class="vlab">${names[k]}</span>
      <input class="input vin" data-j="${j}" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="${j < ks.length - 1 ? "next" : "done"}"></label>`).join("")}
    <button class="btn wide" type="submit">Prüfen</button></form>`));
  const ins = $$(".vin", area); setTimeout(() => ins[0].focus(), 50);
  ins.forEach((x, j) => x.onkeydown = e => { if (e.key === "Enter" && j < ins.length - 1) { e.preventDefault(); ins[j + 1].focus(); } });
  $("#vtype").onsubmit = e => {
    e.preventDefault();
    if (ins.some(x => !x.value.trim())) { const x = ins.find(x => !x.value.trim()); x.focus(); return; }
    const res = ks.map((k, j) => { const t = ins[j].value.trim().toLowerCase().replace(/\s+/g, " "), ok = [v[k], ...(VERB_ALSO[v[0]] || [])].flatMap(x => x.split("/"));
      return ok.includes(t) ? "good" : v[k].length > 3 && lev(t, v[k]) <= 1 ? "near" : "bad"; });
    ins.forEach((x, j) => { x.disabled = true; x.classList.add(res[j] === "good" ? "ok" : res[j] === "near" ? "near" : "no"); });
    $("button", area).disabled = true;
    done(res.includes("bad") ? false : res.includes("near") ? "near" : true, ins.map(x => x.value.trim()).join(" – "));
  };
}
// Formen an die richtige Stelle ziehen (oder antippen): Felder für simple past (und past participle), darunter ein Pool mit ähnlichen Formen.
function verbSlotsUi(area, v, done) {
  const ks = S.verbPP ? [1, 2] : [1], names = { 1: "simple past", 2: "past participle" };
  const pool = [...new Set(ks.map(k => v[k]))];   // jede Form gibt es nur einmal; sie bleibt unten stehen und kann in beide Felder
  ks.forEach(k => verbWrong(v, k).filter(t => !pool.includes(t)).slice(0, S.verbPP ? 2 : 4).forEach(t => pool.length < (S.verbPP ? 6 : 5) && !pool.includes(t) && pool.push(t)));
  const chips = shuffle(pool.map((t, i) => ({ t, i }))), slot = ks.map(() => null);
  // Formen bleiben unten im Pool: Ziehen legt nur eine Kopie ins Feld
  area.replaceChildren(h(`<div class="vslots">${ks.map((k, j) => `<div class="vslot" data-s="${j}"><span class="vlab">${names[k]}</span><button class="vdrop" data-s="${j}" aria-label="${names[k]}"></button></div>`).join("")}</div>
    <div class="vpool">${chips.map(c => `<button class="vchip" data-c="${c.i}">${esc(c.t)}</button>`).join("")}</div>
    <button class="btn wide" id="vcheck" disabled>Prüfen</button>`));
  const chipEl = i => $(`.vchip[data-c="${i}"]`, area), drop = j => $(`.vdrop[data-s="${j}"]`, area);
  const draw = () => {
    slot.forEach((c, j) => { const d = drop(j); d.textContent = c == null ? "" : chips.find(x => x.i === c).t; d.classList.toggle("full", c != null); });
    $("#vcheck").disabled = slot.some(c => c == null);
  };
  const put = (i, j) => { if (j == null) j = slot.indexOf(null); if (j < 0) j = slot.length - 1; slot[j] = i; sound("tap"); draw(); };
  $$(".vdrop", area).forEach(d => d.onclick = () => { slot[+d.dataset.s] = null; draw(); });
  // Ziehen mit Finger oder Maus; ein kurzer Tipp legt die Form ins nächste freie Feld
  // Die Form klebt beim Ziehen sichtbar am Finger (gleich ab dem Antippen); ein kurzer Tipp ohne Ziehen legt sie ins nächste freie Feld
  $$(".vchip", area).forEach(el => el.onpointerdown = e => {
    if (el.disabled) return;
    e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
    const i = +el.dataset.c, x0 = e.clientX, y0 = e.clientY; let moved = false;
    const ghost = el.cloneNode(true); ghost.classList.add("vghost"); ghost.removeAttribute("data-c"); document.body.append(ghost);
    const at = (x, y) => { ghost.style.left = x + "px"; ghost.style.top = y + "px"; };
    at(x0, y0); el.classList.add("dragging");
    const overAt = (x, y) => $$(".vdrop", area).find(d => { const r = d.getBoundingClientRect(); return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6; });
    const move = ev => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) moved = true;
      at(ev.clientX, ev.clientY);
      const o = overAt(ev.clientX, ev.clientY); $$(".vdrop", area).forEach(d => d.classList.toggle("over", d === o));
    };
    const end = (ev, cancel) => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      ghost.remove(); el.classList.remove("dragging"); $$(".vdrop", area).forEach(d => d.classList.remove("over"));
      if (cancel) return;
      if (!moved) return put(i);
      const o = overAt(ev.clientX, ev.clientY); if (o) put(i, +o.dataset.s);
    };
    el.onpointermove = move; el.onpointerup = ev => end(ev); el.onpointercancel = ev => end(ev, true);
  });
  $("#vcheck").onclick = () => {
    const got = slot.map(c => chips.find(x => x.i === c).t), ok = ks.every((k, j) => got[j] === v[k]);
    $$("button", area).forEach(b => b.disabled = true);
    ks.forEach((k, j) => drop(j).classList.add(got[j] === v[k] ? "right" : "wrong"));
    done(ok, got.join(" – "));
  };
  draw();
}
// Alles zu den Verben passiert in der Karte auf der Englisch-Startseite: 1. Üben, 2. Verbenauswahl.
function withLang(id, f) { const old = S.cur; S.cur = id; try { return f(); } finally { S.cur = old; } }
function verbCard() {
  if (L().kind !== "verbs" && (frHome() || esHome())) return frVerbCard();
  if (L().kind === "verbs" || !(isEn() || /^englisch/i.test(L().name))) return "";
  const l = verbLang(), cs = verbCards();
  const counts = Array(8).fill(0); cs.forEach(c => counts[c.level]++);
  const due = l ? withLang(l.id, () => dueToday().length) : 0, nw = l ? withLang(l.id, () => Math.min(newAllowed(), newCards().length)) : 0;
  const what = [due && `${due} ${due === 1 ? "Wiederholung" : "Wiederholungen"}`, nw && `${nw} ${nw === 1 ? "neues Verb" : "neue Verben"}`].filter(Boolean).join(" · ");
  const lim = l ? withLang(l.id, () => (newLeft(), verbNewLimit(l))) : VERB_NEW;
  // Startseite: nur Überschrift und Kasten. Antippen öffnet das Verben-Menü (Üben, Verbenauswahl).
  return `<section class="panel vcard">
      <div class="spread"><h2>Unregelmäßige Verben</h2><span class="muted small">${cs.length ? (what ? "Heute dran" : "✓ heute geschafft") : "noch keine"}</span></div>
      ${kastenHtml(counts, false, "Verben pro Fach")}
      <button class="btn wide" id="verbMenu">Öffnen</button>
    </section>`;
}
function renderVerbMenu() {
  if (frHome() || esHome()) return renderFrVerbMenu();
  const l = verbLang(), cs = verbCards(), counts = Array(8).fill(0); cs.forEach(c => counts[c.level]++);
  const due = l ? withLang(l.id, () => dueToday().length) : 0, nw = l ? withLang(l.id, () => Math.min(newAllowed(), newCards().length)) : 0;
  const what = [due && `${due} ${due === 1 ? "Wiederholung" : "Wiederholungen"}`, nw && `${nw} ${nw === 1 ? "neues Verb" : "neue Verben"}`].filter(Boolean).join(" · ");
  const lim = l ? withLang(l.id, () => (newLeft(), verbNewLimit(l))) : VERB_NEW;
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Unregelmäßige Verben</h2></div>
    <section><div class="spread"><h2>Dein Verben-Kasten</h2><span class="muted small">${cs.length} Verben</span></div>${kastenHtml(counts)}</section>
    ${cs.length ? `<section class="hero"><b class="herotitle">${what ? "Heute dran" : "Heute alles geschafft!"}</b>
      <span class="muted small">${what || "Freies Üben geht immer."}${lim > VERB_NEW ? ` Du bist schnell: ${lim} neue Verben pro Tag!` : ""}</span>
      <div class="chips vmode" role="radiogroup" aria-label="So übst du">${[["drag", "Ziehen"], ["type", "Selbst schreiben"]].map(([k, t]) =>
        `<button class="chip" role="radio" data-vmode="${k}" aria-checked="${(S.verbMode || "drag") === k}" aria-pressed="${(S.verbMode || "drag") === k}">${t}</button>`).join("")}</div>
      <button class="btn big wide" id="verbGo">${what ? "Üben" : "Frei üben"}</button></section>` : `<p class="muted">Wähl zuerst aus, welche Verben du lernen willst.</p>`}
    <button class="btn ghost wide" id="verbPick">Verbenauswahl</button>
    <p class="muted small" style="text-align:center">${cs.length} von ${IRREG.length} Verben ausgewählt · ${S.verbPP ? "mit" : "ohne"} past participle</p>`));
  $("#back").onclick = () => renderHome();
  $$("[data-vmode]").forEach(b => b.onclick = () => { S.verbMode = b.dataset.vmode; save(); keepScroll(renderVerbMenu); });
  bindVerbs();
  if (!keepScroll.on) window.scrollTo(0, 0);
}
// ---------- Verben mit Stolperformen, Französisch (verbes-fr.js) und Spanisch (verbes-es.js): Hilfe nimmt von Fach zu Fach ab ----------
// Fach 0–1: Reihe sehen und hören (nur ganz neu), dann selbst bauen · Fach 2: Lücken nur bei den Stolperformen
// Fach 3–4: eine Form im eigenen Satz, Fallen aus anderen Verben · ab Fach 5: Form selbst tippen (mit Tasten für é è ê ç oder á é í ó ú).
// card.fv = Infinitiv, card.pe = Fehler je Person (diese Personen kommen öfter dran).
// Freigeschaltet wird ein Verb, sobald dasselbe Verb bei den eigenen Vokabeln dran ist (Units, „Wir sind bei“).
// VK() = Einstellungen der gerade offenen Sprache. P/PS: Personen lang/kurz, gross: Verben, deren Formen als Fallen dienen.
const VERB_KONF = {
  fr: { data: () => window.VERBES_FR || [], P: ["je", "tu", "il / elle / on", "nous", "vous", "ils / elles"], PS: ["je", "tu", "il", "nous", "vous", "ils"], keys: ["é", "è", "ê", "ç"],
    vorn: /^j'|^(je|tu|il|elle|on|nous|vous|ils|elles)\s+/, gross: () => ["être", "avoir", "aller", "faire"] },
  es: { data: () => window.VERBES_ES || [], P: ["yo", "tú", "él / ella / usted", "nosotros/-as", "vosotros/-as", "ellos / ellas / ustedes"], PS: ["yo", "tú", "él", "nosotros", "vosotros", "ellos"], keys: ["á", "é", "í", "ó", "ú"],
    vorn: /^(yo|tú|tu|él|el|ella|usted|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes)\s+/,
    gross: v => /indefinido/.test(v.inf) ? ["ser / ir (indefinido)", "hacer (indefinido)", "tener (indefinido)", "estar (indefinido)"] : ["ser", "estar", "tener", "ir"] }
};
function VK() { return esHome() ? VERB_KONF.es : VERB_KONF.fr; }
function esHome() { const r = S.langs.find(l => l.kind !== "verbs"); return !!r && (/^es/i.test(r.code || "") || /^spanisch/i.test(r.name)); }
function frHome() { const r = S.langs.find(l => l.kind !== "verbs"); return !!r && (/^fr/i.test(r.code || "") || /^franz/i.test(r.name)); }
function frData() { return VK().data(); }
function frVerbOf(card) { return card.fv ? frData().find(v => v.inf === card.fv) : null; }
function frFull(i, form) { return (i === 0 && !esHome() && /^[aeiouéêh]/.test(form) ? "j'" : VK().PS[i] + " ") + form; }
function frRow(v) { return v.f.map((x, i) => frFull(i, x)).join(", "); }
function frPlain(t) { return String(t).normalize("NFD").replace(/[̀-ͯ]/g, ""); }
function frBase(t) { return String(t).replace(/\([^)]*\)/g, "").split("/")[0].trim().toLowerCase(); }
// Welche Verben sind bei den eigenen Vokabeln schon dran?
function frOpen() {
  const id = verbHome(); if (!id) return new Set();
  return withLang(id, () => new Set(cardsL().filter(c => !isPaused(c)).map(c => frBase(c.en))));
}
function frSync() {
  const open = frOpen(), home = verbHome();
  // Vergangenheit (thema) erst, wenn auch das Grammatikthema dran ist
  const dran = v => (v.von || [v.inf]).some(x => open.has(x)) && (!v.thema || withLang(home, () => { const d = gData(), t = d && d.topics.find(x => x.id === v.thema); return !t || gUnlocked(t); }));
  frAdd(frData().filter(dran));
}
function frAdd(add) {
  if (!add.length) return;
  const l = verbLang(true), have = new Set(S.cards.filter(c => c.lang === l.id && c.fv).map(c => c.fv));
  let n = 0;
  add.forEach(v => { if (!have.has(v.inf)) { S.cards.push({ id: uid(), en: v.inf, de: v.de, ex: "", unit: VERB_UNIT, lang: l.id, level: 0, due: 0, fv: v.inf }); n++; } });
  if (n) save();
}
function frCards() { const l = verbLang(); return l ? S.cards.filter(c => c.lang === l.id && c.fv) : []; }
function frVerbCard() {
  frSync();
  const l = verbLang(), cs = frCards();
  // Spanisch: auch ohne passende Vokabeln sichtbar, dort wählt man Verben selbst aus
  if (!cs.length) return esHome() ? `<section class="panel vcard"><div class="spread"><h2>Unregelmäßige Verben</h2><span class="muted small">noch keine</span></div>
      <button class="btn wide" id="verbMenu">Öffnen</button></section>` : "";
  const counts = Array(8).fill(0); cs.forEach(c => counts[c.level]++);
  const due = withLang(l.id, () => dueToday().length + Math.min(newAllowed(), newCards().length));
  return `<section class="panel vcard">
      <div class="spread"><h2>${esHome() ? "Unregelmäßige Verben" : "Verben"}</h2><span class="muted small">${due ? "Heute dran" : "✓ heute geschafft"}</span></div>
      ${kastenHtml(counts, false, "Verben pro Fach")}
      <button class="btn wide" id="verbMenu">Öffnen</button>
    </section>`;
}
function renderFrVerbMenu() {
  frSync();
  const l = verbLang(), cs = frCards(), counts = Array(8).fill(0); cs.forEach(c => counts[c.level]++);
  const due = l ? withLang(l.id, () => dueToday().length) : 0, nw = l ? withLang(l.id, () => Math.min(newAllowed(), newCards().length)) : 0;
  const what = [due && `${due} ${due === 1 ? "Wiederholung" : "Wiederholungen"}`, nw && `${nw} ${nw === 1 ? "neues Verb" : "neue Verben"}`].filter(Boolean).join(" · ");
  const have = new Set(cs.map(c => c.fv));
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>${esHome() ? "Unregelmäßige Verben" : "Verben"}</h2></div>
    <section><div class="spread"><h2>Dein Verben-Kasten</h2><span class="muted small">${cs.length} Verben</span></div>${kastenHtml(counts)}</section>
    ${cs.length ? `<section class="hero"><b class="herotitle">${what ? "Heute dran" : "Heute alles geschafft!"}</b>
      <span class="muted small">${what || "Freies Üben geht immer."}</span>
      <button class="btn big wide" id="verbGo">${what ? "Üben" : "Frei üben"}</button></section>` : `<p class="muted">Noch kein Verb dran. ${esHome() ? "Wähl unten eins aus." : "Verben kommen von selbst dazu, sobald sie bei deinen Vokabeln freigeschaltet sind."}</p>`}
    <section class="panel"><h2>So übst du</h2><p class="muted small">Fach 1: Reihe sehen, hören und bauen · Fach 2: Lücken füllen · Fach 3–4: Form im Satz · ab Fach 5: selbst schreiben</p>
      ${esHome() ? "" : `<div class="frlist">${frData().map(v => `<span class="${have.has(v.inf) ? "" : "frlock"}">${have.has(v.inf) ? "" : "🔒 "}${esc(v.inf)}</span>`).join("")}</div>`}</section>
    ${esHome() ? `<section class="panel"><h2>Deine Verben</h2><p class="muted small">Verben kommen von selbst dazu, sobald sie bei deinen Vokabeln dran sind. Tippe ein Verb mit + an, wenn du es schon jetzt üben willst.</p>
      ${[["Gegenwart", v => !v.thema], ["Vergangenheit (indefinido)", v => !!v.thema]].map(([n, f]) => `<p class="gpart">${n}</p><div class="frlist">${frData().filter(f).map(v => have.has(v.inf) ? `<span>✓ ${esc(v.inf.replace(" (indefinido)", ""))}</span>` : `<button class="chip" data-vplus="${esc(v.inf)}">+ ${esc(v.inf.replace(" (indefinido)", ""))}</button>`).join("")}</div>`).join("")}</section>` : ""}`));
  $$("[data-vplus]").forEach(b => b.onclick = () => { frAdd(frData().filter(v => v.inf === b.dataset.vplus)); keepScroll(renderFrVerbMenu); });
  $("#back").onclick = () => renderHome();
  bindVerbs();
  if (!keepScroll.on) window.scrollTo(0, 0);
}
// Person wählen: Personen mit Fehlern kommen öfter dran
function frPick(card, list) {
  const pe = card.pe || [], w = list.map(i => 1 + 3 * (pe[i] || 0)), sum = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum; for (let k = 0; k < list.length; k++) { r -= w[k]; if (r < 0) return list[k]; } return list[0];
}
function frMiss(card, i, bad) { const pe = card.pe || (card.pe = [0, 0, 0, 0, 0, 0]); pe[i] = bad ? Math.min(5, pe[i] + 2) : Math.max(0, pe[i] - 1); }
// Warum ist diese Form falsch? Eigene Erklärung je Fehler.
function frWhy(v, i, got) {
  if (v.fake[got]) return esc(v.fake[got]);
  const pg = frPlain(got), own = v.f.findIndex(x => x === got || frPlain(x) === pg);
  if (own >= 0 && own !== i) return `<b>${esc(got)}</b> passt zu ${esc(VK().PS[own])}. Hier steht ${esc(VK().PS[i])}: ${esc(frFull(i, v.f[i]))}.`;
  if (own === i) return `Achte auf die Akzente: ${esc(frFull(i, v.f[i]))}.`;
  const o = frData().find(x => x !== v && x.f.some(y => y === got || frPlain(y) === pg));
  if (o) return `<b>${esc(got)}</b> gehört zu ${esc(o.inf)} (${esc(o.de)}). Gesucht ist ${esc(v.inf)}: ${esc(frFull(i, v.f[i]))}.`;
  return `Richtig ist ${esc(frFull(i, v.f[i]))}.`;
}
// Fallen: zuerst Formen der großen vier (être, avoir, aller, faire) bei derselben Person, dann typische Fehlformen, dann andere Personen
function frTraps(v, i, n) {
  const gross = VK().gross(v), big = frData().filter(x => x !== v && gross.includes(x.inf)).map(x => x.f[i]);
  const out = [];
  const add = t => { if (t && t !== v.f[i] && !out.includes(t)) out.push(t); };
  shuffle(big).slice(0, 2).forEach(add);
  shuffle(Object.keys(v.fake).filter(k => v.fake[k].includes(VK().PS[i] + " ") || (i === 0 && v.fake[k].includes("j'")))).forEach(add);
  shuffle(v.f.slice()).forEach(add);
  return out.slice(0, n);
}
function renderFrVerb(card, v) {
  R.seen = R.seen || {}; R.known = R.known || {}; R.helped = false; R.mode = null;
  const stage = card.level <= 1 ? 1 : card.level === 2 ? 2 : card.level <= 4 ? 3 : 4;
  const fresh = !R.done.has(card.id) && !(card.id in R.first);
  const names = ["", "Reihe bauen", "Lücken füllen", "Form im Satz", "Selbst schreiben"];
  app.replaceChildren(h(`${roundHead()}
    <div class="icard" id="icard">
      <div class="spread"><span class="eyebrow">Verben · ${names[stage]}${R.practice ? " · Freies Üben" : ""}</span>
        ${canHear() ? `<button class="speak" id="hear">${ICON.speaker}Reihe</button>` : ""}</div>
      ${card.level === 0 && fresh && !R.practice ? '<span class="newtag">Neues Verb</span>' : ""}
      <div class="q frq">${esc(v.inf)} <span class="muted small">${esc(v.de)}</span></div>
      <div id="answerArea"></div>
      <div id="fb"></div>
    </div>`));
  bindQuit();
  if ($("#hear")) $("#hear").onclick = () => say(frRow(v));
  liftCard(card.level, v.inf);
  const area = $("#answerArea");
  const done = (result, sol, typed) => answered(card, result, sol, "verb", typed);
  if (stage === 1) return card.level === 0 && fresh && !R.practice ? frShow(area, v, () => frBuild(area, card, v, done)) : frBuild(area, card, v, done);
  if (stage === 2) return frGaps(area, card, v, done);
  if (stage === 3) return frSentence(area, card, v, done);
  return frType(area, card, v, done);
}
function frTable(v, cell) { return `<table class="frtab">${v.f.map((x, i) => `<tr><td class="frp">${VK().P[i]}</td><td>${cell(x, i)}</td></tr>`).join("")}</table>`; }
// Ganz neu: Reihe anschauen und anhören, die Stolperformen sind markiert
function frShow(area, v, next) {
  area.replaceChildren(h(`<p class="muted small">Schau und hör genau hin. Gelb sind die Stolperformen.</p>
    ${frTable(v, (x, i) => `<button class="frsay" data-i="${i}"><b class="${v.hard.includes(i) ? "frhard" : ""}">${esc(x)}</b> ${canHear() ? ICON.speaker : ""}</button>`)}
    <button class="btn wide" id="frgo">Jetzt baust du die Reihe</button>`));
  $$(".frsay", area).forEach(b => b.onclick = () => say(frFull(+b.dataset.i, v.f[+b.dataset.i])));
  if (canHear()) say(frRow(v));
  $("#frgo").onclick = next;
}
// Fach 1: Formen der Reihe nach antippen. Fehler werden gleich erklärt.
function frBuild(area, card, v, done) {
  const pool = shuffle([...new Set(v.f), ...frTraps(v, 5, 2)].filter((x, k, a) => a.indexOf(x) === k));
  let pos = 0, err = 0;
  area.replaceChildren(h(`<p class="muted small">Tippe die Formen der Reihe nach an.</p>
    ${frTable(v, (x, i) => `<span class="frslot${i ? "" : " next"}" id="frs${i}"></span>`)}
    <div class="vpool">${pool.map(t => `<button class="vchip frchip">${esc(t)}</button>`).join("")}</div><div id="frwhy"></div>`));
  $$(".frchip", area).forEach(b => b.onclick = () => {
    if (pos > 5) return;
    const t = b.textContent;
    if (t === v.f[pos]) {
      const s = $("#frs" + pos, area); s.textContent = t; s.className = "frslot ok"; sound("tap"); say(frFull(pos, t));
      if (!v.f.slice(pos + 1).includes(t)) b.disabled = true;
      $("#frwhy", area).replaceChildren(); pos++;
      if (pos < 6) $("#frs" + pos, area).classList.add("next");
      else done(err ? "near" : "good", frRow(v));
    } else {
      err++; frMiss(card, pos, true); b.classList.add("frno"); setTimeout(() => b.classList.remove("frno"), 700);
      $("#frwhy", area).replaceChildren(h(`<p class="frwhy">${frWhy(v, pos, t)}</p>`));
    }
  });
}
// Fach 2: nur die Stolperformen fehlen
function frGaps(area, card, v, done) {
  const gaps = v.hard.slice(); let gi = 0, err = 0;
  const draw = () => {
    const i = gaps[gi];
    area.replaceChildren(h(`${frTable(v, (x, j) => gaps.includes(j) ? (gaps.indexOf(j) < gi ? `<span class="frslot ok">${esc(x)}</span>` : `<span class="frslot${j === i ? " next" : ""}">${j === i ? "?" : ""}</span>`) : `<b>${esc(x)}</b>`)}
      ${i == null ? "" : `<p class="muted small" style="margin-top:10px">Welche Form passt zu <b>${esc(VK().PS[i])}</b>?</p>
      <div class="vpool">${shuffle([v.f[i], ...frTraps(v, i, 3)]).map(t => `<button class="vchip frchip">${esc(t)}</button>`).join("")}</div><div id="frwhy"></div>`}`));
    if (i == null) return done(err === 0 ? "good" : err === 1 ? "near" : "bad", frRow(v));
    let first = true;
    $$(".frchip", area).forEach(b => b.onclick = () => {
      const t = b.textContent;
      if (t === v.f[i]) { if (first) frMiss(card, i, false); sound("tap"); say(frFull(i, t)); gi++; setTimeout(draw, 450); }
      else { if (first) { err++; frMiss(card, i, true); } first = false; b.disabled = true; b.classList.add("frno"); $("#frwhy", area).replaceChildren(h(`<p class="frwhy">${frWhy(v, i, t)}</p>`)); }
    });
  };
  draw();
}
function frSentHtml(s, fill) { return `<p class="frsent">${esc(s[0]).replace("___", `<span class="frgap">${fill ? esc(fill) : "&nbsp;"}</span>`)}</p><p class="muted small">${esc(s[1])}</p>`; }
// Fach 3–4: eine Form im eigenen Satz
function frSentence(area, card, v, done) {
  const i = frPick(card, [0, 1, 2, 3, 4, 5]), s = v.sent.find(x => x[2] === i), sol = v.f[i];
  area.replaceChildren(h(`${frSentHtml(s)}<div class="vpool">${shuffle([sol, ...frTraps(v, i, 3)]).map(t => `<button class="vchip frchip">${esc(t)}</button>`).join("")}</div><div id="frwhy"></div>`));
  $$(".frchip", area).forEach(b => b.onclick = () => {
    const t = b.textContent, ok = t === sol;
    frMiss(card, i, !ok);
    $(".frgap", area).textContent = sol;
    b.classList.add(ok ? "frok" : "frno");
    if (!ok) $("#frwhy", area).replaceChildren(h(`<p class="frwhy">${frWhy(v, i, t)}</p>`));
    done(ok ? "good" : "bad", s[0].replace("___", sol), t);
  });
}
// ab Fach 5: selbst tippen. Fehlt nur ein Akzent, ist es „fast“ (bleibt im Fach).
function frType(area, card, v, done) {
  const i = frPick(card, [0, 1, 2, 3, 4, 5]), s = v.sent.find(x => x[2] === i), sol = v.f[i];
  area.replaceChildren(h(`${frSentHtml(s)}<form id="frf" autocomplete="off">
    <input class="input" id="frin" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Verbform">
    <div class="frkeys">${VK().keys.map(c => `<button type="button" data-c="${c}">${c}</button>`).join("")}</div>
    <button class="btn wide" type="submit">Prüfen</button></form><div id="frwhy"></div>`));
  const inp = $("#frin", area); setTimeout(() => inp.focus(), 50);
  $$(".frkeys button", area).forEach(b => b.onclick = () => {
    const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.c + inp.value.slice(inp.selectionEnd ?? p);
    inp.focus(); inp.setSelectionRange(p + 1, p + 1);
  });
  $("#frf", area).onsubmit = e => {
    e.preventDefault();
    const t = inp.value.trim().toLowerCase().replace(VK().vorn, ""); if (!t) return inp.focus();
    const res = t === sol ? "good" : frPlain(t) === frPlain(sol) ? "near" : "bad";
    frMiss(card, i, res === "bad");
    $(".frgap", area).textContent = sol;
    if (res !== "good") $("#frwhy", area).replaceChildren(h(`<p class="frwhy">${res === "near" ? `Nur der Akzent stimmt nicht: <b>${esc(sol)}</b>. In der Klassenarbeit zählt das als Fehler.` : frWhy(v, i, t)}</p>`));
    done(res, s[0].replace("___", sol), t);
  };
}
// Die Englisch-Sprache, zu der der Verben-Kasten gehört
function verbHome() { const e = S.langs.find(l => l.kind !== "verbs" && /^en/.test(l.code || "")) || S.langs.find(l => /^englisch/i.test(l.name)) || S.langs.find(l => l.kind !== "verbs"); return e && e.id; }
function bindVerbs() {
  if ($("#verbPick")) $("#verbPick").onclick = () => renderVerbs();
  if ($("#verbMenu")) $("#verbMenu").onclick = () => renderVerbMenu();
  if ($("#verbGo")) $("#verbGo").onclick = () => {
    const l = verbLang(); S.cur = l.id; save();
    const todo = dueToday().length + Math.min(newAllowed(), newCards().length);
    startRound(todo ? null : FREE);
  };
  bindVerbPP(() => keepScroll(renderHome));
}
function allVerbs(redraw) {
  const have = new Set(verbCards().map(c => c.vb));
  {
    const l = verbLang(true), all = have.size < IRREG.length;
    if (all) { IRREG.forEach(v => { if (!have.has(v[0])) S.cards.push({ id: uid(), en: verbText(v), de: v[3], ex: v[4] || "", unit: VERB_UNIT, lang: l.id, level: 0, due: 0, vb: v[0] }); }); }
    else {
      const learned = verbCards().filter(c => c.level > 0).length;
      if (!confirm(learned ? `Alle Verben herausnehmen? ${learned} davon hast du schon geübt, ihr Fortschritt geht verloren.` : "Alle Verben wieder herausnehmen?")) return;
      S.cards = S.cards.filter(c => !(c.lang === l.id && c.vb));
    }
    save(); toast(all ? `Alle ${IRREG.length} Verben sind im Kasten. Pro Tag kommen nur ein paar neue dran.` : "Alle Verben herausgenommen."); redraw();
  }
}
function bindVerbPP(redraw) {
  if ($("#verbPP")) $("#verbPP").onchange = e => {
    const on = e.target.checked, n = verbCards().length;
    if (on && n && !confirm(`Mit past participle fangen alle ${n} Verben wieder von vorn an. Einschalten?`)) { e.target.checked = false; return; }
    setVerbPP(on); toast(on ? "Ab jetzt mit allen drei Formen." : "Ab jetzt nur Grundform und simple past."); redraw();
  };
}
function renderVerbs() {
  const l = verbLang(), have = new Set(verbCards().map(c => c.vb));
  const letters = [...new Set(IRREG.map(v => v[0][0]))];
  const row = v => `<button class="vrow" data-verb="${esc(v[0])}" aria-pressed="${have.has(v[0])}">
      <span><b>${esc(v[0])}</b> – ${esc(v[1])}<span class="${S.verbPP ? "" : "vpp"}"> – ${esc(v[2])}</span><span class="small muted vde">${esc(v[3])}</span></span><i aria-hidden="true">${have.has(v[0]) ? "✓" : "+"}</i></button>`;
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Unregelmäßige Verben</h2></div>
    <p class="muted">Tipp ein Verb an, dann kommt es in deinen Verben-Kasten. Nochmal antippen nimmt es wieder heraus.${S.verbPP ? "" : " Die grauen dritten Formen kommen dazu, wenn du „Mit past participle“ einschaltest."}</p>
    <label class="toggle panel"><span><b>Mit past participle</b><br><span class="muted small">Dann fragt die App alle drei Formen ab, zum Beispiel go – went – gone. Beim Einschalten fangen alle Verben wieder von vorn an.</span></span>
      <input type="checkbox" id="verbPP" ${S.verbPP ? "checked" : ""}></label>
    <div class="row"><button class="btn ghost small" id="vall">${have.size === IRREG.length ? "Alle abwählen" : "Alle auswählen"}</button></div>
    <nav class="abc" aria-label="Zum Buchstaben springen">${"abcdefghijklmnopqrstuvwxyz".split("").map(ch => letters.includes(ch) ? `<button data-abc="${ch}">${ch.toUpperCase()}</button>` : `<span>${ch.toUpperCase()}</span>`).join("")}</nav>
    ${letters.map(ch => `<h3 class="abch" id="vl-${ch}">${ch.toUpperCase()}</h3><div class="vlist">${IRREG.filter(v => v[0][0] === ch).map(row).join("")}</div>`).join("")}
    <div class="vbar"><span id="vcount">${have.size} ausgewählt</span><button class="btn" id="vdone">Fertig</button></div>`));
  const back = () => renderVerbMenu();
  $("#back").onclick = $("#vdone").onclick = back;
  bindVerbPP(() => keepScroll(renderVerbs));
  $("#vall").onclick = () => allVerbs(() => keepScroll(renderVerbs));
  $$("[data-abc]").forEach(b => b.onclick = () => $("#vl-" + b.dataset.abc).scrollIntoView({ behavior: "smooth", block: "start" }));
  $$("[data-verb]").forEach(b => b.onclick = () => {
    const v = IRREG.find(x => x[0] === b.dataset.verb);
    if (!toggleVerb(v)) return;
    have.has(v[0]) ? have.delete(v[0]) : have.add(v[0]);
    b.setAttribute("aria-pressed", String(have.has(v[0]))); b.querySelector("i").textContent = have.has(v[0]) ? "✓" : "+";
    $("#vcount").textContent = `${have.size} ausgewählt`;
  });
  if (!keepScroll.on) window.scrollTo(0, 0);
}
function grammarCard() {
  const d = gData(); if (!d) return "";
  const ready = d.topics.filter(gReady), st = gStore();
  const done = ready.filter(t => st[t.id]).length, due = gDue().length;
  const counts = Array(8).fill(0); ready.forEach(t => counts[st[t.id] && st[t.id].box || 0]++);
  return `<section class="panel gcard">
      <div class="spread"><div><h2>Grammatik-Kasten</h2><p class="muted small">${done} von ${ready.length} Themen geübt${due ? ` · ${due} fällig` : ""}</p></div>
        <button class="btn small" id="gram">Öffnen</button></div>
      ${done ? kastenHtml(counts, true, "Grammatikthemen pro Fach") : ""}
      <p class="muted small">${done ? "Fällige Themen hängt die App mit 3 kurzen Aufgaben an deine Tagesrunde." : "Jedes Thema wird erst erklärt, mit Beispielen. Danach kommen 8 kurze Aufgaben, und das Thema zieht in den Kasten ein."}</p>
    </section>`;
}
// Übersicht: Buch-Themes als aufklappbare Zeilen, das aktuelle Theme (laut „Wir sind bei“) ist offen.
// In jedem Theme Zwischenzeilen „Part A/B“; noch nicht erreichte Themen sind blass, aber antippbar.
const gOpen = new Set();
function gTheme(b) {
  const cs = gBandCards(b.id); if (!cs) return null;
  return !cs.length ? "none" : cs.some(c => !isPaused(c)) ? "reached" : "later";
}
function renderGrammar() {
  gGen();
  const d = gData(), st = gStore();
  const state = {}; d.bands.forEach(b => state[b.id] = gTheme(b));
  const current = {}; d.bands.forEach(b => { if (b.group && state[b.id] === "reached" && d.topics.some(t => t.band === b.id)) current[b.group] = b.id; });
  if (current["2. Lernjahr"]) delete current["1. Lernjahr"];   // nur die Einheit offen zeigen, bei der man gerade ist
  // Buch gewählt, aber keine Wörter daraus im Kasten: die erste Unidad ist offen
  if (d.books && d.bands[0].group && d.bands.every(b => state[b.id] === "none" || !state[b.id])) current[d.bands[0].group] = d.bands[0].id;
  let group = null;
  const star = t => `<span class="gstars" aria-label="${st[t.id] ? `beste Runde ${Math.round(st[t.id].best * 100)} Prozent` : "noch nicht geübt"}">${st[t.id] ? gStars(st[t.id]) : "neu"}</span>`;
  const item = (t, sub) => {
    const lock = !gUnlocked(t) || !!t.need;
    return `<button class="gtopic${lock ? " glocked" : ""}" data-topic="${t.id}"><span><b>${esc(t.t)}</b><span class="muted small">${sub || esc(t.de)}${t.rez ? " · erkennen" : ""}${!gUnlocked(t) ? ` · ${t.part ? `ab ${gPart(t.part)}` : "noch nicht dran"}` : t.need ? ` · ${esc(t.need)}` : ""}</span></span>${star(t)}</button>`;
  };
  const withParts = ts => { let last; return ts.map(t => { const p = t.part || ""; const head = p !== last && (p || !d.books) ? `<p class="gpart">${p ? gPart(p) : "Intro"}</p>` : ""; last = p; return head + item(t); }).join(""); };
  const bands = d.bands.map(b => {
    const ts = d.topics.filter(t => t.band === b.id);
    const rev = (b.review || []).map(id => d.topics.find(t => t.id === id)).filter(t => t && gReady(t));
    if (!ts.length && !rev.length) return "";
    const head = b.group && b.group !== group ? `<h2 class="ggroup">${esc(b.group)}</h2>` : "";
    group = b.group || null;
    const ready = ts.filter(t => gReady(t) || (t.gen && t.explain));
    const li = t => `<li>${esc(t.t)} <span class="muted">· ${esc(t.de)}${t.rez ? " · erkennen" : ""}${t.g8 ? " · nur G8" : ""}</span></li>`;
    if (b.group) {
      const list = ts.length ? ready : rev, done = list.filter(t => st[t.id]).length;
      const info = !list.length ? "Übungen folgen" : state[b.id] === "later" ? "noch nicht dran" : ts.length ? `${done} von ${list.length} geübt` : "Wiederholung";
      const open = gOpen.has(b.id) || current[b.group] === b.id;
      const revHtml = rev.map(t => item(t, `Wiederholung · ${esc(t.de)}`)).join("");
      const folgt = d.books ? ts.filter(t => !ready.includes(t)) : [];
      const soon = folgt.length ? `<p class="gpart">Übungen folgen</p><ul>${folgt.map(li).join("")}</ul>` : "";
      const body = ts.length ? withParts(ready) + (rev.length ? `<p class="gpart">Wiederholung</p>${revHtml}` : "") + soon : revHtml;
      return `${head}<details class="gband${state[b.id] === "later" ? " glater" : ""}" data-band="${b.id}"${open ? " open" : ""}><summary><b>${esc(gBandName(b))}</b><span class="muted small">${info}</span></summary>
        ${b.note ? `<p class="muted small">${esc(b.note)}.</p>` : ""}<div class="gtopics">${body}</div></details>`;
    }
    const H = "h2";
    return ready.length
      ? `${head}<section><div class="spread"><${H}>${esc(gBandName(b))}</${H}><span class="muted small">${ready.filter(t => st[t.id]).length}/${ready.length}</span></div>
          ${b.note ? `<p class="muted small">${esc(b.note)}.</p>` : ""}
          <div class="gtopics">${ready.map(t => item(t)).join("")}</div></section>`
      : `${head}<details class="panel gsoon"><summary><b>${esc(gBandName(b))}</b> <span class="muted small">· ${ts.length} ${ts.length === 1 ? "Thema" : "Themen"}, Übungen folgen</span></summary>
          ${b.note ? `<p class="muted small">${esc(b.note)}.</p>` : ""}<ul>${ts.map(li).join("")}</ul></details>`;
  }).join("");
  // Reihenfolge wählen: Die App nennt von sich aus kein Schulbuch (Davids Regel), der Name kommt aus den eigenen Wörtern.
  const folge = !d.books ? [] : d.books.map(b => [b.key, (gBuchKarten(b)[0] || {}).book]).filter(([k, n]) => n || k === d.buch).map(([k, n]) => [k, n ? `Wie in „${n.replace(/ \d+$/, "")}“` : "Wie bisher gewählt"]);
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Grammatik ${esc(L().name)}</h2></div>
    ${folge.length ? `<label class="small" for="gbuch">Reihenfolge der Themen</label><select id="gbuch">${[...folge, ["ohne", "Nach Themen"]].map(([k, n]) => `<option value="${k}"${k === d.buch ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>` : ""}
    ${bands}
    <p class="muted small">Grundlage: ${esc(d.source)}.</p>`));
  $("#back").onclick = renderHome;
  if ($("#gbuch")) $("#gbuch").onchange = e => { L().gbuch = e.target.value; save(); renderGrammar(); };
  $$("[data-topic]").forEach(b => b.onclick = () => renderTopic(b.dataset.topic));
  $$("details.gband").forEach(x => x.ontoggle = () => { x.open ? gOpen.add(x.dataset.band) : gOpen.delete(x.dataset.band); });
  window.scrollTo(0, 0);
}
function explainHtml(t) {
  return `${t.video ? `<div class="gvideo"><p class="eyebrow">Erklärvideo</p><video controls preload="none" playsinline src="${t.video}"></video></div>` : ""}${t.vgl ? `<details class="gvgl"><summary><b>Deutsche Erklärung</b> <span class="muted small">· Wie im Deutschen?</span></summary>${t.vgl.map(p => `<p>${gmark(p)}</p>`).join("")}${(t.vglEx || []).length ? `<p class="eyebrow">Beispiele</p>${t.vglEx.map(([f, de]) => `<div class="gex"><span>${gmark(f)}<br><span class="muted small">${gmark(de)}</span></span></div>`).join("")}` : ""}</details>` : ""}${(t.anim || []).map(morphHtml).join("")}<div class="gexplain">${t.explain.map(p => `<p>${gmark(p)}</p>`).join("")}</div>${t.aus ? `<div class="gaus"><p class="eyebrow">Ausnahmen – aufgepasst!</p>${t.aus.map(p => `<p>${gmark(p)}</p>`).join("")}</div>` : ""}
    ${t.ex && t.ex.length ? `<div class="gexamples"><p class="eyebrow">Beispiele</p>${t.ex.map(([f, de]) =>
      `<div class="gex"><span>${gmark(f)}<br><span class="muted small">${esc(de)}</span></span>
        ${canHear() ? `<button class="iconbtn gsay" data-say="${esc(f.replace(/\*\*/g, ""))}" aria-label="Vorlesen">${ICON.speaker}</button>` : ""}</div>`).join("")}</div>` : ""}`;
}
function bindSay(root = document) { $$("[data-say]", root).forEach(b => b.onclick = () => say(b.dataset.say)); playMorphs(root); }
// ---------- Bewegte Eselsbrücken ----------
// Grammatik: Satz a verwandelt sich in Satz b. Gleiche Wörter gleiten an ihren neuen Platz,
// was wegfällt, fällt herunter, und was neu ist, springt von oben hinein.
function morphHtml(m) {
  return `<div class="morph" data-a="${esc(m.a)}" data-b="${esc(m.b)}"><div class="mline" aria-label="${esc(m.a)} wird zu ${esc(m.b)}"></div>
    ${m.hint ? `<p class="mhint">${gmark(m.hint)}</p>` : ""}<button class="link mreplay" type="button">Nochmal ansehen</button></div>`;
}
function playMorphs(root = document) { $$(".morph", root).forEach(el => { if (!el.dataset.on) { el.dataset.on = 1; $(".mreplay", el).onclick = () => runMorph(el); runMorph(el); } }); }
function runMorph(el) {
  const line = $(".mline", el), A = el.dataset.a.split(" "), B = el.dataset.b.split(" ");
  const core = w => w.toLowerCase().replace(/[.,!?]/g, "");
  clearTimeout(el._t);
  const used = new Set(), pre = {};
  const map = B.map((w, j) => {
    let k = A.findIndex((x, i) => !used.has(i) && core(x) === core(w));
    if (k < 0) { k = A.findIndex((x, i) => !used.has(i) && core(x).length >= 2 && (core(w).startsWith(core(x)) || core(x).startsWith(core(w)))); if (k >= 0) pre[j] = Math.min(core(A[k]).length, core(w).length); }
    if (k >= 0) used.add(k);
    return k;
  });
  const bHtml = B.map((w, j) => map[j] < 0 ? `<span class="mtok mnew">${esc(w)}</span>`
    : pre[j] !== undefined && core(w).length > pre[j] ? `<span class="mtok" data-k="${map[j]}">${esc(w.slice(0, pre[j]))}<span class="mnew">${esc(w.slice(pre[j]))}</span></span>`
    : `<span class="mtok" data-k="${map[j]}">${esc(w)}</span>`).join(" ");
  if (reduced() || !line.animate) { line.innerHTML = bHtml; return; }
  line.innerHTML = A.map((w, i) => `<span class="mtok" data-i="${i}">${esc(w)}</span>`).join(" ");
  el._t = setTimeout(() => {
    if (!line.isConnected) return;
    const box = line.getBoundingClientRect();
    const old = $$(".mtok", line).map(x => x.getBoundingClientRect());
    line.innerHTML = bHtml;
    A.forEach((w, i) => {
      if (used.has(i)) return;
      const g = document.createElement("span"); g.className = "mtok mgone"; g.textContent = w;
      g.style.left = old[i].left - box.left + "px"; g.style.top = old[i].top - box.top + "px"; line.append(g);
      g.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(34px) rotate(14deg)", opacity: 0 }], { duration: 650, easing: "ease-in", fill: "forwards" });
    });
    $$(".mtok[data-k]", line).forEach(x => {
      const o = old[+x.dataset.k], n = x.getBoundingClientRect();
      x.animate([{ transform: `translate(${o.left - n.left}px,${o.top - n.top}px)` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.5,0,.2,1)" });
    });
    $$(".mnew", line).forEach((x, i) => x.animate([{ transform: "translateY(-36px) scale(1.4)", opacity: 0 }, { transform: "translateY(4px) scale(1.15)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }],
      { duration: 550, delay: 550 + i * 120, easing: "ease-out", fill: "backwards" }));
    el._t = setTimeout(() => { if (line.isConnected && (el._n = (el._n || 0) + 1) < 3) runMorph(el); }, 4200);
  }, 1300);
}
// Wörter: Die Bilder der Eselsbrücke laufen wie ein kleiner Film nacheinander ab; die Merkstelle im Wort springt hinein.
function playMnemo(root) {
  $$(".mnemo-pic[data-frames]", root).forEach(el => {
    const fr = el.dataset.frames.split("|"); let i = 0;
    if (fr.length < 2 || reduced()) { el.textContent = fr[fr.length - 1]; return; }
    const step = () => {
      if (!el.isConnected) return;
      el.textContent = fr[i % fr.length]; el.animate([{ transform: "scale(.4) rotate(-10deg)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .6 }, { transform: "none" }], { duration: 450, easing: "ease-out" });
      if (++i < fr.length * 2) setTimeout(step, i % fr.length ? 1000 : 1700);
    };
    step();
  });
}
// Lernstand je Thema: jede Fehlerquelle mit Stufe 1–5, Erklärung der Stufe und nächstem Termin
function renderLernstand(id) {
  const d = gData(), t = d.topics.find(x => x.id === id), now = Date.now();
  const ks = Object.keys(t.cats).sort((a, b) => gCat(t, a).lv - gCat(t, b).lv);
  const when = c => !c.lv ? "" : c.due <= now ? "heute dran" : (n => n === 1 ? "morgen dran" : `in ${n} Tagen dran`)(Math.round((c.due - today()) / DAY));
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><span class="eyebrow">Lernstand</span></div>
    <header><h1>${esc(t.t)}</h1><p class="muted">${ks.length} Fehlerquellen · Stufe 1 bis 5</p></header>
    <div class="glist">${ks.map(k => { const c = gCat(t, k); return `<details class="panel glrow"><summary><span><b>${esc(t.cats[k].n)}</b>
        <span class="muted small">${GL_NAME[c.lv]}${when(c) ? " · " + when(c) : ""}</span></span>${glDots(c.lv)}</summary>
        <p class="small muted">${GL_WHY[c.lv]}</p><p class="small">${gmark(t.cats[k].tip)}</p></details>`; }).join("")}</div>
    <details class="panel"><summary><b>Was bedeuten die Stufen?</b></summary>${GL_NAME.slice(1).map((n, i) => `<p class="small">${glDots(i + 1)} <b>${n}</b>: ${GL_WHY[i + 1]}</p>`).join("")}
      <p class="small muted">Eine Stufe steigt nur, wenn die Fehlerquelle beim ersten Versuch richtig war und schon wieder dran war. Nach einem Fehler kommt die gleiche Frage nochmal und eine neue. Klappt die neue, sinkt die Stufe nur um eins.</p></details>
    <button class="btn wide" id="go">Jetzt üben</button>`));
  $("#back").onclick = () => renderTopic(t.id);
  $("#go").onclick = () => startGrammar(t);
  window.scrollTo(0, 0);
}
function renderTopic(id) {
  gGen();
  const d = gData(), t = d.topics.find(x => x.id === id), band = d.bands.find(b => b.id === t.band);
  const r = gStore()[t.id];
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><span class="eyebrow">${gBandName(band) ? esc(gBandName(band)) + " · " : ""}Grammatik</span></div>
    <header><h1>${esc(t.t)}</h1><p class="muted">${esc(t.de)}</p></header>
    <section class="panel">${explainHtml(t)}</section>
    ${t.rez ? `<p class="muted small">Dieses Thema sollst du laut Bildungsplan vor allem erkennen. Die Aufgaben sind deshalb zum Auswählen.</p>` : ""}
    ${t.need ? `<p class="status">${esc(t.need)}. Sobald du mehr Wörter freigeschaltet hast, übst du hier mit deinen eigenen Wörtern.</p>` : `<button class="btn wide" id="go">Üben: ${t.catOf ? `${G_MIN}–${G_MAX} Aufgaben` : `${t.tasks.length} Aufgaben`}</button>
    ${t.catOf ? `<p class="muted small" style="text-align:center">Jede Runde mischt neu aus ${t.tasks.length} Fragen zu ${Object.keys(t.cats).length} Fehlerquellen. Was dir schwerfällt, kommt öfter.</p>
    <button class="btn ghost wide" id="lstand">Mein Lernstand</button>` : ""}`}
    ${r ? `<p class="muted small" style="text-align:center">Beste Runde: ${Math.round(r.best * 100)} % ${gStars(r)}</p>` : ""}`));
  $("#back").onclick = renderGrammar;
  if ($("#go")) $("#go").onclick = () => startGrammar(t);
  if ($("#lstand")) $("#lstand").onclick = () => renderLernstand(t.id);
  bindSay();
  window.scrollTo(0, 0);
}
function startGrammar(t) {
  const q = gPick(t);
  G = { t, queue: q, total: q.length, done: new Set(), first: {}, good: 0, last: Date.now(), newBadges: [], miss: new Set(), rc: {}, used: new Set(q) };
  renderTask();
}
// Vergleich ohne Groß-/Kleinschreibung, Satzzeichen am Ende und mit einheitlichen Apostrophen.
function gnorm(s) { return norm(s).replace(/[,!?.]/g, "").replace(/\s+/g, " ").trim(); }
function taskQuestion(task) {
  return task[0] === "order" ? "Bring die Wörter in die richtige Reihenfolge."
    : tapWords(task[1]).replace(/___/g, '<span class="gapline" aria-label="Lücke">&nbsp;</span>');
}
// Antippen übersetzt ein Wort für TAP_MS. Quelle: eigene Wortkarten, dann die Grundwörter aus grammar.js.
const TAP_MS = 2000;
function tapWords(s) { return esc(s).replace(/\p{L}[\p{L}'’]*/gu, w => `<span class="tw" data-w="${w}">${w}</span>`); }
let glossMap = null, glossLang = null;
function glossOf(w) {
  if (glossLang !== S.cur || !glossMap) {
    glossLang = S.cur; glossMap = new Map(Object.entries((gData() || {}).gloss || {}));
    cardsL().forEach(c => String(c.en).split(/[,/;]/).forEach(e => {
      const k = e.replace(/\([^)]*\)/g, "").replace(/^\s*to\s+/i, "").trim().toLowerCase();
      if (k && !k.includes(" ") && !glossMap.has(k)) glossMap.set(k, c.de);
    }));
  }
  const l = w.toLowerCase().replace(/’/g, "'"), b = l.replace(/'s$/, "");
  const tries = [l, b, b.replace(/s$/, ""), b.replace(/es$/, ""), b.replace(/ies$/, "y"), b.replace(/ied$/, "y"), b.replace(/ed$/, ""), b.replace(/d$/, ""),
    b.replace(/ing$/, ""), b.replace(/ing$/, "e"), b.replace(/(.)\1(ing|ed)$/, "$1"), b.replace(/(er|est)$/, ""), b.replace(/i(er|est)$/, "y"), b.replace(/(.)\1(er|est)$/, "$1")];
  for (const k of tries) if (glossMap.has(k)) return glossMap.get(k);
  return "";
}
document.addEventListener("click", e => {
  const el = e.target.closest(".tw"); if (!el) return;
  const old = $(".twpop"); if (old) old.remove();
  const pop = h(`<span class="twpop" role="status">${esc(glossOf(el.dataset.w) || "nicht in deinen Karten")}</span>`).firstElementChild;
  el.append(pop); setTimeout(() => pop.remove(), TAP_MS);
});
// Zeichnet eine Aufgabe (auswählen, Lücke, Reihenfolge) und meldet done(richtig, ganzer Satz, Begründung).
function drawTask(task, area, done) {
  const [type, q] = task;
  if (type === "gap" && task[4]) return drawTask(["pick", q, [task[2].split("|")[0], ...task[4]], task[3]], area, done);
  if (type === "pick") {
    const right = task[2][0], opts = shuffle([...task[2]]);
    // Antippen setzt die Wahl nur in die Lücke; bewertet wird erst mit „Prüfen“.
    area.replaceChildren(h(`<div class="choices">${opts.map((o, k) => `<button class="choice" data-k="${k}" aria-pressed="false">${esc(o)}</button>`).join("")}</div>
      <button class="btn wide" id="chk" style="margin-top:12px" disabled>Prüfen</button>
      <div class="row lrow"><button class="link" id="ggive">Weiß ich nicht</button></div>`));
    const gap = area.closest(".icard") && area.closest(".icard").querySelector(".gapline");
    let sel = null;
    $$(".choice", area).forEach(b => b.onclick = () => {
      sound("tap");
      if (sel === b) {
        // Davids Wunsch: Die gewählte Antwort noch einmal antippen nimmt die Wahl zurück, dann gibt es wieder „Weiß ich nicht“.
        sel = null; b.classList.remove("sel"); b.setAttribute("aria-pressed", false);
        if (gap) { gap.innerHTML = "&nbsp;"; gap.classList.remove("filled"); }
        $("#chk", area).disabled = true; $("#ggive", area).hidden = false;
        return;
      }
      sel = b;
      $$(".choice", area).forEach(x => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", x === b); });
      if (gap) { gap.textContent = opts[+b.dataset.k]; gap.classList.add("filled"); }
      $("#chk", area).disabled = false;
      // Wer schon gewählt hat, soll nicht aus Versehen „Weiß ich nicht“ treffen (lag direkt unter „Prüfen“).
      $("#ggive", area).hidden = true;
    });
    $("#chk", area).onclick = () => {
      if (!sel) return;
      const ok = opts[+sel.dataset.k] === right;
      $$(".choice, #chk", area).forEach(x => { x.disabled = true; if (opts[+x.dataset.k] === right) x.classList.add("right"); });
      sel.classList.remove("sel"); if (!ok) sel.classList.add("wrong");
      $("#chk", area).hidden = true; $("#ggive", area).hidden = true;
      if (gap) gap.classList.add(ok ? "ok" : "bad");
      done(ok, q.includes("___") ? q.replace(/\s*\([^)]*\)\s*$/, "").replace("___", right) : right, task[3]);
    };
    $("#ggive", area).onclick = () => {
      $$(".choice, #chk", area).forEach(x => { x.disabled = true; if (opts[+x.dataset.k] === right) x.classList.add("right"); });
      $("#chk", area).hidden = true; $("#ggive", area).hidden = true;
      if (sel) sel.classList.remove("sel");
      // Lösung zeigen, aber nicht durchstreichen: Durchgestrichen sah aus, als sei die richtige Antwort falsch.
      if (gap) { gap.textContent = right; gap.classList.add("filled"); }
      done(false, q.includes("___") ? q.replace(/\s*\([^)]*\)\s*$/, "").replace("___", right) : right, task[3]);
    };
  } else if (type === "gap") {
    const sols = task[2].split("|");
    area.replaceChildren(h(`<form id="f" autocomplete="off">
      <input class="answer" id="ans" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Lücke ausfüllen …" aria-label="Deine Antwort">
      ${accKeys().length ? `<div class="frkeys acckeys">${accKeys().map(c => `<button type="button" data-c="${c}">${c}</button>`).join("")}</div>` : ""}
      <button class="btn wide" type="submit" style="margin-top:12px">Prüfen</button></form>`));
    const inp = $("#ans", area); setTimeout(() => inp.focus({ preventScroll: true }), 50);
    $$(".acckeys button", area).forEach(b => b.onclick = () => {
      const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.c + inp.value.slice(inp.selectionEnd ?? p);
      inp.focus(); inp.setSelectionRange(p + 1, p + 1);
    });
    $("#f", area).onsubmit = e => {
      e.preventDefault(); if (!inp.value.trim()) return;
      inp.disabled = true; $$("button", e.target).forEach(b => b.hidden = true);
      done(sols.some(s => gnorm(s) === gnorm(inp.value) || canonKeys(s).some(k => canonKeys(inp.value).includes(k))), q.includes("___") ? q.replace(/\s*\([^)]*\)\s*$/, "").replace("___", sols[0]) : `${q.replace(/\s*\([^)]*\)\s*$/, "").replace(/\s*heißt:$/, "")} → ${sols[0]}`, task[3]);
    };
  } else {
    const sols = q.split("|"), words = sols[0].replace(/\s*[.!?]$/, "").split(" ");
    if (words[0] !== "I") words[0] = words[0].charAt(0).toLowerCase() + words[0].slice(1);
    let pool = shuffle(words.map((w, k) => ({ w, k })));
    if (pool.map(x => x.w).join(" ") === words.join(" ")) pool.reverse();   // nie schon fertig gemischt
    const picked = [];
    const draw = () => {
      area.replaceChildren(h(`<div class="oline" aria-label="Dein Satz">${picked.map((x, k) => `<button class="tile" data-back="${k}">${esc(x.w)}</button>`).join("") || '<span class="muted small">Tipp die Wörter unten an.</span>'}</div>
        <div class="opool">${pool.map((x, k) => `<button class="tile" data-take="${k}">${esc(x.w)}</button>`).join("")}</div>
        <button class="btn wide" id="chk" ${pool.length ? "disabled" : ""}>Prüfen</button>`));
      $$("[data-take]", area).forEach(b => b.onclick = () => { picked.push(pool.splice(+b.dataset.take, 1)[0]); sound("tap"); draw(); });
      $$("[data-back]", area).forEach(b => b.onclick = () => { pool.push(picked.splice(+b.dataset.back, 1)[0]); draw(); });
      $("#chk", area).onclick = () => {
        $$(".tile, #chk", area).forEach(x => x.disabled = true);
        done(sols.some(s => gnorm(s) === gnorm(picked.map(x => x.w).join(" "))), sols[0], task[2]);
      };
    };
    draw();
  }
}
// Warum-Frage: Welche Regel steckt dahinter? Auswahl aus der richtigen Fehlerquelle und zwei anderen des Themas.
function whyHtml(t, i) {
  const ks = t && t.cats && t.catOf ? Object.keys(t.cats) : [], k = ks.length >= 2 && t.catOf[i];
  if (!k || !t.cats[k]) return "";
  const opts = shuffle([k, ...shuffle(ks.filter(x => x !== k)).slice(0, 2)]);
  return `<div class="whyq" data-right="${esc(k)}"><b>Warum ist das richtig?</b>
    <div class="choices">${opts.map(x => `<button class="choice" data-why="${esc(x)}">${esc(t.cats[x].n)}</button>`).join("")}</div><div class="whyfb"></div></div>`;
}
function bindWhy(root, t, after) {
  const box = $(".whyq", root); if (!box) return false;
  $$("[data-why]", box).forEach(b => b.onclick = () => {
    const ok = b.dataset.why === box.dataset.right, c = t.cats[box.dataset.right];
    $$("[data-why]", box).forEach(x => { x.disabled = true; if (x.dataset.why === box.dataset.right) x.classList.add("right"); });
    if (!ok) b.classList.add("wrong");
    sound(ok ? "good" : "bad"); if (ok) addXp(2);
    $(".whyfb", box).replaceChildren(h(`<p class="small">${ok ? "Genau. " : "Nicht ganz. "}${gmark(c.tip)}</p>`));
    after && after();
  });
  return true;
}
function taskFeedback(ok, full, why, t, hideWhy) {
  const say1 = canHear() ? `<button class="speak" id="say2">${ICON.speaker}Anhören</button>` : "";
  return ok
    ? `<div class="feedback good"><strong>Richtig!</strong><span class="sol">${esc(full)}</span>${why && !hideWhy ? `<span class="small">${esc(why)}</span>` : ""}<div class="row">${say1}</div></div>`
    : `<div class="feedback bad"><strong>Noch nicht.</strong><span class="fbtext">Richtig ist: <span class="sol">${esc(full)}</span>
        ${why ? `<span class="small">${esc(why)}</span>` : ""}<span class="small">Die Aufgabe kommt gleich noch einmal.</span></span><div class="row">${say1}</div>
        ${t ? `<details class="gagain" open><summary><b>Erklärung</b></summary>${explainHtml(t)}</details>` : ""}</div>`;
}
function renderTask() {
  tick();
  if (!G.queue.length) return renderGSummary();
  const t = G.t, i = G.queue[0], task = gTyped(t.tasks[i], t, i);
  const pct = Math.round(G.done.size / G.total * 100);
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="quit" aria-label="Übung beenden">${ICON.x}</button>
      <div class="bar"><i style="width:${pct}%"></i></div><span class="small muted" style="font-variant-numeric:tabular-nums">${G.done.size}/${G.total}</span></div>
    <div class="icard pop">
      <span class="eyebrow">${esc(t.t)}</span>
      <div class="gq">${taskQuestion(task)}</div>
      <div id="answerArea"></div>
      <div id="fb"></div>
    </div>
    <details class="panel gagain"><summary><b>Erklärung ansehen</b></summary>${explainHtml(t)}</details>`));
  $("#quit").onclick = () => { tick(); save(); G = null; renderGrammar(); };
  bindSay();
  drawTask(task, $("#answerArea"), gAnswered);
}
function gAnswered(ok, full, why) {
  tick();
  const i = G.queue.shift(), firstTime = !(i in G.first);
  dayLog().gram++;
  if (firstTime) { G.first[i] = ok; if (ok) G.good++; if (!ok && G.t.catOf) G.miss.add(G.t.catOf[i]); }
  if (firstTime && G.t.catOf) { const j = gCatAnswer(G.rc, G.t, i, ok, G.used); if (j >= 0) { G.queue.splice(Math.min(G.queue.length + (ok ? 0 : 1), 5), 0, j); G.total++; } }
  if (ok) G.done.add(i); else G.queue.splice(Math.min(G.queue.length, 3), 0, i);
  sound(ok ? "good" : "bad");
  const wq = ok && firstTime ? whyHtml(G.t, i) : "";
  $("#fb").replaceChildren(h(taskFeedback(ok, full, why, null, !!wq) + (ok ? "" : gTip(G.t, i)) + wq));
  bindWhy($("#fb"), G.t, save);
  $("#fb").append(h(`<button class="btn wide" id="next" style="margin-top:12px">Weiter</button>`));
  if ($("#say2")) $("#say2").onclick = () => say(full);
  addXp(ok ? (firstTime ? 10 : 4) : 0);
  checkGoal(); checkBadges();
  save();
  const nx = $("#next"); nx.focus({ preventScroll: true }); nx.onclick = renderTask;
}
function renderGSummary() {
  tick();
  const t = G.t, n = G.total, g = G.good, st = gStore(), old = st[t.id], ok = n - g <= G_MAX_ERR;
  st[t.id] = { best: Math.max(old ? old.best : 0, g / n), last: dayKey(), n: (old ? old.n : 0) + 1, box: old && old.box || 0, due: old ? old.due : 0 };
  let moved = null;
  if (t.cats) moved = gCatFinish(t, G.rc);
  else if (!old || !old.box) { st[t.id].box = ok ? 2 : 1; st[t.id].due = today() + INTERVAL[st[t.id].box] * DAY; }
  else gMove(t.id, ok);
  G.finished = true; checkBadges();
  save();
  const d = gData(), ready = d.topics.filter(gReady), next = ready[ready.indexOf(t) + 1], box = st[t.id].box;
  app.replaceChildren(h(`<div class="done">
    <p class="eyebrow">${esc(t.t)} geschafft</p>
    <div class="score">${g}/${n}</div>
    <p>${g === n ? "Alles beim ersten Versuch richtig." : "beim ersten Versuch richtig. Die anderen hast du am Ende auch geschafft."}</p>
    <p class="gstars big" aria-label="Sterne">${gStars(st[t.id])}</p>
    ${G.miss && G.miss.size ? `<div class="panel gfocus"><p class="eyebrow">Darauf achtest du nächstes Mal</p>${[...G.miss].map(k => `<p class="small"><b>${esc(t.cats[k].n)}:</b> ${gmark(t.cats[k].tip)}</p>`).join("")}</div>` : ""}
    ${moved && moved.length ? `<button class="btn ghost" id="lstand">Mein Lernstand: ${moved.filter(m => m[2] > m[1]).length} Fehlerquellen gestiegen</button>` : ""}
    <p class="small">Im Grammatik-Kasten liegt das Thema jetzt in Fach ${box} und meldet sich ${FACH_IN[box]} in deiner Tagesrunde.</p>
    ${G.newBadges && G.newBadges.length ? `<div class="newbadges">${G.newBadges.map(b => `<div class="badge got"><span>${b.icon}</span><b>${esc(b.name)}</b></div>`).join("")}</div>` : ""}
    <button class="streak" id="toCal">${ICON.flame}<span>${liveStreak()} ${liveStreak() === 1 ? "Tag" : "Tage"} am Stück · heute ${fmtMin(dayLog().sec)}</span></button>
    <div class="row" style="justify-content:center"><button class="btn" id="again">Nochmal</button>
      ${next ? `<button class="btn ghost" id="next">Nächstes Thema</button>` : ""}<button class="btn ghost" id="list">Übersicht</button></div>
  </div>`));
  if (g === n) confetti();
  $("#again").onclick = () => startGrammar(t);
  if ($("#lstand")) $("#lstand").onclick = () => { G = null; renderLernstand(t.id); };
  if (next) $("#next").onclick = () => { G = null; renderTopic(next.id); };
  $("#list").onclick = () => { G = null; renderGrammar(); };
  $("#toCal").onclick = () => { G = null; renderCalendar(); scrollTo(0, 0); };
}

// ---------- Übungskalender ----------
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
let calMonth = null, calSel = null;
function weekStart(k) { const [y, m, d] = k.split("-").map(Number); const wd = (new Date(y, m - 1, d).getDay() + 6) % 7; return shiftDay(k, -wd); }
function sumDays(from, n, f) { let t = 0; for (let i = 0; i < n; i++) { const d = S.log[shiftDay(from, i)]; if (d) t += d[f]; } return t; }
function renderCalendar() {
  const tk = dayKey();
  if (!calMonth) { const d = new Date(); calMonth = [d.getFullYear(), d.getMonth()]; }
  if (!calSel) calSel = tk;
  const [y, m] = calMonth;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const maxSec = Math.max(600, ...Object.values(S.log).map(d => d.sec));
  const cells = [], pauses = streakInfo().pauses;
  for (let i = 0; i < lead; i++) cells.push(`<span></span>`);
  for (let d = 1; d <= days; d++) {
    const k = dayKey(new Date(y, m, d).getTime()), e = S.log[k];
    const lvl = practiced(k) ? Math.min(4, 1 + Math.floor(e.sec / maxSec * 3.99)) : 0;
    cells.push(`<button class="day lv${lvl}${k === tk ? " today" : ""}${pauses.has(k) ? " pause" : ""}" data-day="${k}" aria-pressed="${k === calSel}"
      aria-label="${d}. ${MONTHS[m]}${practiced(k) ? ", " + fmtMin(e.sec) + " geübt" : pauses.has(k) ? ", Pausentag" : ""}">${d}${e && e.added ? '<i class="dot"></i>' : ""}</button>`);
  }
  const ws = weekStart(tk), weekSec = sumDays(ws, 7, "sec");
  const weekDays = [...Array(7)].filter((_, i) => practiced(shiftDay(ws, i))).length;
  const sel = S.log[calSel] || { sec: 0, ans: 0, right: 0, learned: 0, added: 0, gram: 0 };
  const [sy, sm, sd] = calSel.split("-").map(Number);
  const selDate = new Date(sy, sm - 1, sd).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const weeks = [...Array(6)].map((_, i) => { const st = shiftDay(ws, -7 * i); return { st, sec: sumDays(st, 7, "sec"), added: sumDays(st, 7, "added") }; });
  const wmax = Math.max(60, ...weeks.map(w => w.sec));
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Übungskalender</h2></div>
    <section class="today">
      <div class="stats" style="flex-wrap:wrap">
        <div><span class="big">${liveStreak()}</span><span class="muted small">Tage am Stück</span></div>
        <div><span class="big">${Math.ceil(dayLog(tk).sec / 60)}</span><span class="muted small">Min heute</span></div>
        <div><span class="big">${Math.ceil(weekSec / 60)}</span><span class="muted small">Min diese Woche</span></div>
      </div>
      <p class="muted small">${weekDays ? `Diese Woche an ${weekDays} ${weekDays === 1 ? "Tag" : "Tagen"} geübt, im Schnitt ${fmtMin(weekSec / weekDays)} pro Übungstag.` : "Diese Woche noch nicht geübt."}</p>
    </section>
    <section class="panel">
      <div class="spread"><button class="iconbtn" id="prevM" aria-label="Voriger Monat">${ICON.back}</button>
        <h3>${MONTHS[m]} ${y}</h3>
        <button class="iconbtn" id="nextM" aria-label="Nächster Monat" style="transform:scaleX(-1)">${ICON.back}</button></div>
      <div class="cal">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(d => `<span class="wd">${d}</span>`).join("")}${cells.join("")}</div>
      <p class="muted small legend"><span class="day lv2 sw"></span> geübt, je dunkler, desto länger · <span class="dot" style="position:static;display:inline-block"></span> neue Wörter dazu · 💤 Pausentag</p>
      <p class="muted small">Pro Woche darf ein Tag ausfallen, ohne dass deine Serie reißt. Das ist dein Pausentag.</p>
    </section>
    <section class="panel">
      <h3>${selDate}</h3>
      ${sel.ans || sel.sec || sel.added || sel.gram ? `<dl class="facts">
        <div><dt>Geübt</dt><dd>${fmtMin(sel.sec)}</dd></div>
        ${sel.ans || !sel.gram ? `<div><dt>Abgefragt</dt><dd>${sel.ans} ${sel.ans === 1 ? "Wort" : "Wörter"}</dd></div>
        <div><dt>Richtig</dt><dd>${sel.ans ? Math.round(sel.right / sel.ans * 100) : 0} %</dd></div>` : ""}
        <div><dt>Zum ersten Mal geübt</dt><dd>${sel.learned}</dd></div>
        <div><dt>Neu hinzugefügt</dt><dd>${sel.added}</dd></div>
        ${sel.gram ? `<div><dt>Grammatik</dt><dd>${sel.gram} ${sel.gram === 1 ? "Aufgabe" : "Aufgaben"}</dd></div>` : ""}
      </dl>` : `<p class="muted small">${pauses.has(calSel) ? "Pausentag. Deine Serie lief trotzdem weiter." : "An diesem Tag wurde nicht geübt."}</p>`}
    </section>
    <section class="panel">
      <h3>Letzte Wochen</h3>
      <div class="weeks">${weeks.map(w => { const [a, b, c] = w.st.split("-").map(Number);
        return `<div class="wk"><span class="small">ab ${c}.${b}.</span><span class="bar"><i style="width:${Math.round(w.sec / wmax * 100)}%"></i></span>
          <span class="small" style="text-align:right">${fmtMin(w.sec)}${w.added ? ` · +${w.added} Wörter` : ""}</span></div>`; }).join("")}</div>
    </section>`));
  $("#back").onclick = () => { calMonth = null; calSel = null; renderHome(); };
  const stay = f => () => { const sy = scrollY; f(); renderCalendar(); scrollTo(0, sy); };
  $("#prevM").onclick = stay(() => calMonth = m === 0 ? [y - 1, 11] : [y, m - 1]);
  $("#nextM").onclick = stay(() => calMonth = m === 11 ? [y + 1, 0] : [y, m + 1]);
  $$("[data-day]").forEach(b => b.onclick = stay(() => calSel = b.dataset.day));
}

// ---------- Einstellungen ----------
let deferredInstall = null, confirmLangDelete = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; });
// „Auf Update prüfen“: sw.js frisch vom Server holen und VERSION mit dem Cache vergleichen.
// Nicht auf reg.update() allein verlassen: Das schlägt auf manchen Handys fehl, obwohl Internet da ist.
async function checkUpdate() {
  let have = "", srv = "";
  try { have = ((await caches.keys()).filter(k => /^v\d+$/.test(k)).sort((a, b) => b.slice(1) - a.slice(1))[0]) || ""; } catch (e) {}
  try {
    const r = await fetch("sw.js?u=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    srv = ((await r.text()).match(/VERSION\s*=\s*"(v\d+)"/) || [])[1] || "";
  } catch (e) { toast("Keine Verbindung zum Server. Bist du online?"); return; }
  if (!srv) { toast("Version auf dem Server nicht lesbar"); return; }
  if (have && +srv.slice(1) <= +have.slice(1)) { toast(`Du hast die neueste Version (${srv.slice(1)})`); return; }
  toast(`Neue Version ${srv.slice(1)} wird geladen …`);
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update();
      const w = reg.installing;
      if (w) w.addEventListener("statechange", () => { if (w.state === "installed") swTakeOver(reg, true); });
      swTakeOver(reg, true);
    }
  } catch (e) {}
  // Neu laden, sobald der neue Service Worker übernimmt, spätestens nach 15 Sekunden.
  let done = false; const go = () => { if (!done) { done = true; save(); location.reload(); } };
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("controllerchange", go, { once: true });
  setTimeout(go, 15000);
}
function renderSettings(msg) {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Einstellungen</h2></div>
    ${standalone ? "" : `<section class="panel">
      <h3>Als App installieren</h3>
      ${deferredInstall ? `<button class="btn wide" id="install">Auf den Startbildschirm legen</button>`
        : ios ? `<p class="muted small">Tipp in Safari unten auf <b>Teilen</b> und dann auf <b>Zum Home-Bildschirm</b>.</p>`
        : `<p class="muted small">Öffne das Browser-Menü (⋮) und wähle <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b>.</p>`}
      <p class="muted small">Danach startet der Vokabelkasten wie eine App und funktioniert auch ohne Internet.</p>
    </section>`}
    <section class="panel">
      <form id="nameForm" class="f" style="gap:8px"><label class="f" style="margin:0">Dein Name
        <input class="input" id="nameIn" maxlength="30" placeholder="Vorname oder Spitzname" value="${esc(S.name)}"></label>
        <button class="btn ghost small" type="submit" style="align-self:flex-start">Speichern</button></form>
    </section>
    <section class="panel">
      <h3>Diese Sprache</h3>
      ${S.langs.filter(l => l.id === LANG_ID).map(l => `<div class="spread"><span><span class="flag">${flagOf(l)}</span> ${esc(l.name)} <span class="muted small">· ${S.cards.filter(c => c.lang === l.id).length} Wörter</span></span>
        ${confirmLangDelete === l.id
          ? `<span class="row small" style="gap:8px">Mit allen Wörtern löschen?<button class="link" data-ldel-yes="${l.id}">Ja</button><button class="link" data-ldel-no>Nein</button></span>`
          : `<button class="link" data-ldel="${l.id}">Löschen</button>`}</div>`).join("")}
      <p class="muted small">Jede Sprache hat ihren eigenen Kasten. Eine andere Sprache wählst du auf der Startseite.</p>
      <button class="btn ghost small" id="addLang2" style="align-self:flex-start">Sprache wechseln</button>
    </section>
    <section class="panel">
      <h3>Tagesziel</h3>
      <div class="chips">${[10, 20, 30, 50].map(n => `<button class="chip" data-goal="${n}" aria-pressed="${S.goal === n}">${n} Antworten</button>`).join("")}</div>
      <p class="muted small">Der Ring auf der Startseite zeigt, wie viel von „Heute dran“ geschafft ist. Nur wenn heute nichts dran ist, zählt er stattdessen so viele Antworten. 20 Antworten sind etwa 5 Minuten.</p>
      <label class="toggle"><span><b>Töne</b><br><span class="muted small">Kurze Klänge bei richtig, falsch und wenn eine Karte im Fach landet.</span></span>
        <input type="checkbox" id="sound" ${S.sound ? "checked" : ""}></label>
    </section>
    <section class="panel">
      <h3>Neue Wörter pro Tag</h3>
      <div class="chips">${[5, 10, 15, 20].map(n => `<button class="chip" data-npd="${n}" aria-pressed="${S.newPerDay === n}">${n}</button>`).join("")}</div>
      <p class="muted small">Mehr neue Wörter heißt später auch mehr Wiederholungen. 10 am Tag sind etwa 10 Minuten.</p>
    </section>
    <section class="panel">
      <label class="toggle"><span><b>KI-Hilfe bei jedem Wort</b><br><span class="muted small">Zeigt nach der Antwort einen Knopf, der deinen KI-Chat mit einer Frage zum Wort öffnet. Die großen KI-Chats sind für Kinder unter 13 Jahren nicht erlaubt, deshalb ist das anfangs aus.</span></span>
        <input type="checkbox" id="aiHelp" ${S.aiHelp ? "checked" : ""}></label>
      <label class="f">Dein KI-Chat
        <select id="bot">${Object.entries(BOTS).map(([k, b]) => `<option value="${k}" ${S.bot === k ? "selected" : ""}>${b.name}</option>`).join("")}</select></label>
    </section>
    <section class="panel">
      <h3>Lernstand sichern</h3>
      <p class="muted small">Der Lernstand liegt nur in diesem Browser. Sichere ihn ab und zu als Datei, zum Beispiel bevor du das Handy wechselst.</p>
      <div class="row">${canShareFile() ? `<button class="btn ghost small" id="shareBk">Sicherung verschicken</button>` : ""}<button class="btn ghost small" id="export">Als Datei sichern</button>
        <label class="btn ghost small" for="importFile">Aus Datei laden</label><input type="file" id="importFile" hidden></div>
      <details id="pasteBk"><summary class="small">Datei lässt sich nicht auswählen?</summary>
        <p class="muted small">Öffne die Datei, markiere den ganzen Text und kopiere ihn. Tippe dann hier auf „Einfügen“. Das geht auch mit einem kopierten Vokabel-Link.</p>
        ${navigator.clipboard && navigator.clipboard.readText ? '<button class="btn ghost small" id="bkClip">Einfügen</button>' : ""}
        <label class="f">Oder hier lange tippen und einsetzen<textarea class="input" id="bkText" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>
      </details>
      ${msg ? `<p class="status">${esc(msg)}</p>` : ""}
    </section>
    <details class="panel"><summary><b>Für Eltern: Fehlerprotokoll</b> <span class="muted small">(${errList().length ? errList().length + " Einträge" : "leer"})</span></summary>
      <p class="muted small">Hier merkt sich die App, wenn etwas schiefgeht. Es bleibt nur auf diesem Gerät und enthält keinen Namen und keine Wörter. Zum Melden kopieren und weitergeben.</p>
      ${errList().length ? `<pre class="errlog">${esc(errList().slice().reverse().map(x => `${x.t}  ${x.m}${x.n ? ` (${x.n}×)` : ""}  ${x.w}`).join("\n"))}</pre>
      <div class="row"><button class="btn ghost small" id="errCopy">Kopieren</button><button class="link" id="errClear">Leeren</button></div>` : ""}
    </details>
    <section class="panel" id="datenschutz">
      <h3>Datenschutz</h3>
      <p class="small">Der Vokabelkasten braucht keine Anmeldung. Dein Name, alle Vokabeln und der Lernstand bleiben in deinem Browser auf diesem Gerät. Die App schickt nichts an einen Server. Sie lädt keine Schriften, Werbung oder Statistik-Dienste von anderen Anbietern.</p>
      <p class="small">Fotos und Fragen gehen nur dann an einen KI-Chat, wenn du sie selbst teilst oder den Chat öffnest. Dafür gelten die Regeln des jeweiligen Anbieters.</p>
      <p class="small">Die Spracheingabe nutzt die Spracherkennung deines Browsers. Bei Chrome läuft sie über Server von Google, bei Safari über Apple.</p>
      <p class="small muted">Beim Laden der Seite sieht der Webserver (GitHub Pages) technisch bedingt deine IP-Adresse.</p>
    </section>
    <div class="footer small muted"><span>Vokabelkasten <span id="appVer"></span> · <button class="linkbtn" id="updCheck">Auf Update prüfen</button></span><a href="https://github.com/davidpricking/vokabelkasten" target="_blank" rel="noopener">Quellcode</a></div>
  `));
  // Version = Name des Offline-Caches aus sw.js (VERSION)
  if (window.caches) caches.keys().then(ks => { const v = ks.filter(k => /^v\d+$/.test(k)).sort((a, b) => b.slice(1) - a.slice(1))[0]; if (v && $("#appVer")) $("#appVer").textContent = "· Version " + v.slice(1); }).catch(() => {});
  $("#updCheck").onclick = () => checkUpdate();
  $("#back").onclick = () => { confirmLangDelete = null; renderHome(); };
  if ($("#install")) $("#install").onclick = async () => { deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; renderSettings(); };
  $$("[data-npd]").forEach(b => b.onclick = () => { S.newPerDay = +b.dataset.npd; save(); keepScroll(renderSettings); });
  $("#nameForm").onsubmit = e => { e.preventDefault(); S.name = $("#nameIn").value.trim().slice(0, 30); S.onboarded = true; save(); toast("Name gespeichert"); };
  $("#addLang2").onclick = goStart;
  $$("[data-ldel]").forEach(b => b.onclick = () => { confirmLangDelete = b.dataset.ldel; renderSettings(); });
  $$("[data-ldel-no]").forEach(b => b.onclick = () => { confirmLangDelete = null; renderSettings(); });
  $$("[data-ldel-yes]").forEach(b => b.onclick = () => {
    const id = b.dataset.ldelYes; if (id !== LANG_ID) return;
    try { localStorage.removeItem(langKey(id)); } catch (e) {}
    HUB.apps = HUB.apps.filter(a => a.id !== id); hubSave();
    S = null; LANG_ID = null; location.replace(location.pathname + location.search);
  });
  $("#aiHelp").onchange = e => { S.aiHelp = e.target.checked; save(); };
  $$("[data-goal]").forEach(b => b.onclick = () => { S.goal = +b.dataset.goal; save(); keepScroll(renderSettings); });
  $("#sound").onchange = e => { S.sound = e.target.checked; save(); if (S.sound) sound("good"); };
  $("#bot").onchange = e => { S.bot = e.target.value; save(); };
  if ($("#errCopy")) $("#errCopy").onclick = async () => {
    const ver = ((await caches.keys().catch(() => [])).filter(k => /^v\d+$/.test(k)).sort((a, b) => b.slice(1) - a.slice(1))[0]) || "?";
    const txt = `Vokabelkasten ${ver}, ${navigator.userAgent}\n` + errList().map(x => `${x.t} ${x.m}${x.n ? ` (${x.n}x)` : ""} ${x.w}`).join("\n");
    toast(await copyText(txt) ? "Kopiert" : "Kopieren ging nicht");
  };
  if ($("#errClear")) $("#errClear").onclick = () => { localStorage.removeItem(ERR_KEY); keepScroll(() => renderSettings()); };
  if ($("#shareBk")) $("#shareBk").onclick = async () => { if (await shareBackup()) keepScroll(() => renderSettings("Gesichert und verschickt.")); };
  $("#export").onclick = () => { exportBackup(); keepScroll(() => renderSettings("Gesichert. Die Datei liegt bei deinen Downloads.")); };
  $("#importFile").onchange = e => {
    // Kein accept am Feld: Android und iPhone können .json-Dateien sonst in der Auswahl sperren, je nach gemeldetem Dateityp. Geprüft wird der Inhalt.
    const f = e.target.files[0]; if (f) restoreFile(f);
  };
  // Zweiter Weg ohne Dateiauswahl: Text der Sicherung (oder ein Vokabel-Link) aus der Zwischenablage
  if ($("#bkClip")) $("#bkClip").onclick = async () => {
    let t = ""; try { t = await navigator.clipboard.readText(); } catch (e) { toast("Kein Zugriff auf die Zwischenablage. Tippe lange in das Feld und wähle „Einsetzen“."); return; }
    if (t.trim()) restoreText(t); else toast("In der Zwischenablage ist kein Text.");
  };
  $("#bkText").onpaste = e => {
    const c = e.clipboardData, f = c && c.files && c.files[0], t = c ? c.getData("text/plain") : "";
    if (!f && !t.trim()) return;
    e.preventDefault();   // über 1 MB Text gar nicht erst ins Feld malen, das bremst das Handy
    if (f) restoreFile(f); else restoreText(t);
  };
  $("#bkText").oninput = e => { if (e.target.value.trim().length > 20) restoreText(e.target.value); };
}
async function restoreFile(f) {
  let text = ""; try { text = await f.text(); } catch (err) { renderSettings("Das Handy konnte die Datei nicht öffnen. Lade sie noch einmal herunter und wähle sie dann aus dem Ordner „Downloads“."); return; }
  restoreText(text);
}
function restoreText(text) {
  // Vokabel-Link: Auf dem iPhone öffnen Links immer Safari, die App auf dem Home-Bildschirm hat aber einen eigenen Speicher. Darum hier einfügen.
  const link = text.trim().match(/^https?:\/\/\S*(#pack=[zj][A-Za-z0-9_-]+)$/);
  if (link) { save(); history.replaceState(null, "", location.pathname + link[1]); location.reload(); return; }
  let data = null; try { data = JSON.parse(text.replace(/^\uFEFF/, "").trim()); } catch (err) {}
  // Streng prüfen (speicher.js), dann erst nachfragen: nie ohne Rückfrage über den jetzigen Stand legen
  const chk = SPEICHER.checkBackup(data);
  if (!chk.ok) { renderSettings(chk.text); return; }
  confirmRestore(chk);
}
// Rückfrage vor dem Einspielen: Was steckt in der Datei, was ist jetzt auf dem Gerät? Vorher wird der jetzige Stand als Datei gesichert.
function confirmRestore(chk) {
  const day = k => k ? new Date(k + "T12:00").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" }) : "noch nie";
  const a = chk.summary, b = SPEICHER.summary(S);
  // iPhone und iPad zeigen einen Download bildschirmfüllend über der App, das wirkt wie ein Fehler. Darum dort über das Teilen-Menü sichern,
  // und gar nicht, wenn nichts verloren gehen kann.
  const ios = isIos(), free = ios && SPEICHER.verlustfrei(S, chk.data, SAMPLE_UNIT), share = ios && !free && canShareFile();
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Sicherung einspielen?</h2></div>
    <section class="panel">
      <p><b>In der Datei:</b> ${a.words} Wörter, davon ${a.inBox} im Kasten. Zuletzt geübt: ${esc(day(a.lastDay))}.</p>
      <p><b>Jetzt auf diesem Gerät:</b> ${b.words} Wörter, davon ${b.inBox} im Kasten. Zuletzt geübt: ${esc(day(b.lastDay))}.</p>
      ${chk.fixed ? `<p class="muted small">${chk.fixed} kleine Fehler in der Datei wurden repariert.</p>` : ""}
      ${b.lastDay > a.lastDay ? `<p class="status"><b>Achtung:</b> Auf diesem Gerät wurde später geübt als in der Sicherung. Was seitdem gelernt wurde, wäre weg.</p>` : ""}
      ${free ? "" : `<p class="muted small">${share ? "Zuerst sicherst du deinen jetzigen Stand: Wähle im nächsten Fenster „In Dateien sichern“. Danach wird die Sicherung eingespielt." : "Bevor die Sicherung eingespielt wird, speichert die App deinen jetzigen Stand als Datei bei deinen Downloads."}</p>`}
      <p class="status" id="rsNote" hidden></p>
      <div class="row"><button class="btn" id="rsYes">${share ? "Sichern und einspielen" : "Ja, einspielen"}</button><button class="btn ghost" id="rsNo">Abbrechen</button></div>
    </section>`));
  $("#back").onclick = $("#rsNo").onclick = () => renderSettings();
  $("#rsYes").onclick = async () => {
    const yes = $("#rsYes");
    if (share) {
      yes.disabled = true;
      const done = await shareBackup();
      if (!yes.isConnected) return;
      yes.disabled = false;
      if (!done) { const n = $("#rsNote"); n.textContent = "Noch nichts geändert: Dein jetziger Stand wurde nicht gesichert. Tippe noch einmal auf „Sichern und einspielen“."; n.hidden = false; return; }
    } else if (b.words && !free) exportBackup();
    try {
      const data = chk.data;
      // Eine Sicherung kann eine Sprache oder (von früher) mehrere enthalten: jede kommt in ihren eigenen Kasten
      const parts = splitState(data);
      if (!parts.length) throw new Error("leer");
      if (!writeParts(parts)) { renderSettings("Der Speicher ist voll. Die Sicherung konnte nicht geladen werden."); return; }
      // Neues Handy: Dort gibt es oft schon einen (fast leeren) Kasten derselben Sprache mit anderer Kennung.
      // Die Sicherung ersetzt den gerade offenen Kasten (er wurde oben als Datei gesichert), sonst gäbe es zwei Kacheln „Englisch“.
      const same = parts.find(x => x.app.id !== LANG_ID && String(x.app.name).toLowerCase() === String(L().name).toLowerCase());
      if (same && !parts.some(x => x.app.id === LANG_ID)) {
        HUB.apps = HUB.apps.filter(a => a.id !== LANG_ID); hubSave();
        try { localStorage.removeItem(langKey(LANG_ID)); } catch (e) {}
      }
      const next = (parts.find(x => x.app.id === LANG_ID) || same || parts[0]).app.id;
      LANG_ID = null;   // ab jetzt nichts mehr speichern, sonst überschreibt der alte Stand die eingespielte Sicherung vor dem Neuladen
      history.replaceState(null, "", location.pathname + location.search + "#l=" + encodeURIComponent(next));
      // Klare Meldung statt stillem Neuladen. Gespeichert ist schon alles, auch wenn man die App hier schließt.
      const units = new Map();
      parts.forEach(x => x.s.cards.forEach(c => {
        const book = [parts.length > 1 ? x.app.name : "", c.book || ""].filter(Boolean).join(" · "), key = book + "|" + (c.unit || "");
        if (!units.has(key)) units.set(key, { book, unit: c.unit || "", added: 0 });
        units.get(key).added++;
      }));
      renderImported({ units: [...units.values()], title: `<b>${a.words} ${a.words === 1 ? "Wort ist" : "Wörter sind"}</b> jetzt auf diesem Gerät.`,
        note: parts.some(x => x.s.langs.some(l => (l.paused || []).length && !l.pos)) && !a.inBox ? "Es kommt noch kein Wort dran. Tippe gleich bei <b>„Wir sind bei“</b> auf <b>„einstellen“</b> und wähle, wo ihr im Buch seid." : "",
        next: "Los geht’s", go: () => location.reload() });
    } catch (err) { renderSettings("Diese Datei ist keine Sicherung des Vokabelkastens."); }
  };
}

// ---------- Start ----------
// ---------- Pausentag: Hinweis, wenn gestern einer gebraucht wurde ----------
function pauseNotice() {
  const y = shiftDay(dayKey(), -1);
  if (S.pauseNote === y || !streakInfo().pauses.has(y)) return;
  S.pauseNote = y; save();
  setTimeout(() => toast("💤 Gestern war dein Pausentag. Deine Serie läuft weiter!"), 700);
}

// ---------- Wortzähler: „Ich kann schon … Wörter“, mit großem Fest bei jedem Meilenstein ----------
const MILES = [10, 25, 50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000];
function sitCount() { return cardsL().filter(c => c.level >= 3).length; }
function mileSt() { S.miles = S.miles || {}; return S.miles[S.cur] || (S.miles[S.cur] = {}); }
function counterCard() {
  if (!cardsL().length) return "";
  const n = sitCount(), st = mileSt(), from = Math.min(st.shown ?? n, n);
  const next = MILES.find(m => m > n), prev = [...MILES].reverse().find(m => m <= n) || 0;
  return `<section class="panel wcount">
    <div class="wc-row"><b class="wc-num" id="wcN" data-from="${from}" data-to="${n}">${from}</b>
      <span class="wc-txt"><b>${n === 1 ? "Wort" : "Wörter"} kannst du schon</b><span class="muted small">Alle, die ab Fach 3 sitzen</span></span></div>
    ${next ? `<div class="bar gold"><i style="width:${Math.round((n - prev) / (next - prev) * 100)}%"></i></div>
      <p class="muted small">Noch ${next - n} ${next - n === 1 ? "Wort" : "Wörter"} bis zur ${next}!</p>` : ""}
  </section>`;
}
function animateCounter() {
  const el = $("#wcN"); if (!el) return;
  const a = +el.dataset.from, b = +el.dataset.to; mileSt().shown = b; save();
  if (a === b || reduced()) { el.textContent = b; return; }
  const t0 = performance.now(), dur = Math.min(1800, 500 + (b - a) * 70);
  (function f(t) {
    const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(a + (b - a) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(f); else { el.classList.add("bump"); sound("land"); }
  })(t0);
}
// Ein Meilenstein wird nur einmal gefeiert; liefert true, wenn gerade gefeiert wird.
function checkMilestone() {
  const n = sitCount(), st = mileSt(), hit = [...MILES].reverse().find(m => m <= n);
  if (!hit || (st.best || 0) >= hit) return false;
  st.best = hit; save(); showMilestone(hit); return true;
}
function showMilestone(m) {
  const lang = L().name, d = document.createElement("div");
  d.className = "mile"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", `Meilenstein: ${m} Wörter`);
  d.innerHTML = `<div class="mile-rays" aria-hidden="true"></div><div class="mile-box">
    <p class="eyebrow">Meilenstein</p><div class="mile-n" id="mileN">0</div>
    <p class="mile-sub">${lang === "Englisch" ? "englische " : ""}Wörter kannst du jetzt${S.name ? `, ${esc(S.name)}` : ""}!</p>
    <p class="muted">${esc(PROFIL.meilen[m] || "")}</p><button class="btn big" id="mileOk">Weiter</button></div>`;
  document.body.append(d); sound("up");
  const el = d.querySelector("#mileN"), t0 = performance.now();
  if (reduced()) el.textContent = m;
  else (function f(t) { const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(m * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(f); else { confetti(); sound("up"); } })(t0);
  setTimeout(() => d.classList.add("on"), 20);
  d.querySelector("#mileOk").onclick = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 300); };
}

// ---------- Wortmonster: Wörter, die oft danebengehen, werden zu kleinen Monstern ----------
// Ein Wort wird zum Monster, wenn es an drei verschiedenen Tagen falsch war (card.fx.n, Hilfe nach Fehlern).
// Jeder Tag, an dem es gleich richtig ist, kostet das Monster ein Herz. Nach drei Tagen ist es besiegt und es gibt ein goldenes Päckchen.
const MONSTER_MISS = 3;
function monsters() { return S.monsters || (S.monsters = {}); }        // Karten-id: { b: Tag geboren, s: Tag besiegt, k: richtige Tage, kd: letzter richtiger Tag }
function isMonster(c) { const m = monsters()[c.id]; return !!m && !m.s; }
function monK(c) { const m = monsters()[c.id]; return m ? Math.min(3, m.k || 0) : 0; }
function wakeMonster(c) {
  const m = monsters()[c.id];
  if (!c.fx || c.fx.n < MONSTER_MISS || (m && !m.s) || (m && m.s >= c.fx.d)) return false;
  monsters()[c.id] = { b: dayKey(), s: 0, k: 0 }; return true;
}
// aus answered(): merkt sich, was in dieser Runde mit Monstern passiert ist
function monsterHit(card, from, to, result, moved) {
  if (!R) return;
  R.mon = R.mon || [];
  if (result === "bad") { if (wakeMonster(card)) R.mon.push({ id: card.id, born: true }); return; }
  const m = monsters()[card.id], dk = dayKey();
  if (!m || m.s || !moved || result !== "good" || m.kd === dk) return;
  const k0 = m.k || 0; m.k = k0 + 1; m.kd = dk;
  const slain = m.k >= 3;
  if (slain) { m.s = dk; earnPack({ up: 6, sat: 2 }, true); }
  R.mon = R.mon.filter(x => x.id !== card.id); R.mon.push({ id: card.id, from: k0, to: m.k, slain });
}
function monsterSvg(id) {
  let h = 7; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
  const COLS = [["#9B5DE5", "#C9A6F5"], ["#F15BB5", "#F9A8D8"], ["#00A8E8", "#8FDBFA"], ["#00B386", "#8EE6C9"], ["#FF9F1C", "#FFD08A"], ["#FF6B6B", "#FFB3B3"], ["#7DBA2F", "#C4E59A"], ["#4D7CFE", "#A9BFFF"]];
  const [c, light] = COLS[Math.floor(r() * COLS.length)], eyes = 1 + Math.floor(r() * 3), top = Math.floor(r() * 3), teeth = r() < .6, spots = r() < .5, wide = r() < .5;
  const body = wide ? "M50 22C82 22 94 46 92 68C90 88 72 94 50 94C28 94 10 88 8 68C6 46 18 22 50 22Z" : "M50 12C76 12 86 38 85 64C84 88 70 95 50 95C30 95 16 88 15 64C14 38 24 12 50 12Z";
  const ey = wide ? 50 : 44, E = eyes === 1 ? [[50, ey, 13]] : eyes === 2 ? [[36, ey, 10], [64, ey, 10]] : [[31, ey + 3, 8], [50, ey - 7, 8], [69, ey + 3, 8]];
  const hy = wide ? 24 : 15;
  return `<svg viewBox="0 0 100 110" aria-hidden="true"><g class="mb">
    ${top === 1 ? `<path d="M30 ${hy + 6}L24 ${hy - 12}L40 ${hy}Z M70 ${hy + 6}L76 ${hy - 12}L60 ${hy}Z" fill="${light}"/>` : top === 2 ? `<circle cx="28" cy="${hy + 4}" r="9" fill="${c}"/><circle cx="72" cy="${hy + 4}" r="9" fill="${c}"/>` : `<path d="M50 ${hy}Q52 ${hy - 14} 60 ${hy - 14}" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="61" cy="${hy - 14}" r="4" fill="${light}"/>`}
    <ellipse cx="34" cy="98" rx="11" ry="6" fill="${c}" filter="brightness(.8)"/><ellipse cx="66" cy="98" rx="11" ry="6" fill="${c}"/>
    <path d="${body}" fill="${c}"/>
    <ellipse cx="50" cy="${wide ? 74 : 72}" rx="${wide ? 28 : 22}" ry="16" fill="${light}" opacity=".7"/>
    ${spots ? `<circle cx="22" cy="66" r="4" fill="${light}"/><circle cx="80" cy="60" r="3" fill="${light}"/><circle cx="76" cy="76" r="2.5" fill="${light}"/>` : ""}
    ${E.map(([x, y, s]) => `<circle cx="${x}" cy="${y}" r="${s}" fill="#fff"/><circle class="pu" cx="${x + s * .2}" cy="${y + s * .15}" r="${s * .5}" fill="#1D2A36"/><circle cx="${x + s * .4}" cy="${y - s * .25}" r="${s * .18}" fill="#fff"/>`).join("")}
    <path d="M38 ${ey + 22}Q50 ${ey + 32} 62 ${ey + 22}" stroke="#1D2A36" stroke-width="3" fill="${teeth ? "#7A2E3A" : "none"}" stroke-linecap="round"/>
    ${teeth ? `<path d="M43 ${ey + 24.5}l3 4 3-3.5Z M53 ${ey + 25}l3 3.5 3-4.5Z" fill="#fff"/>` : ""}
    <path d="M12 60Q2 56 4 46" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M88 60Q98 56 96 46" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>
  </g></svg>`;
}
function monsterHtml(c, cls = "", k = monK(c)) {
  const hearts = Math.max(0, 3 - k);
  return `<div class="mon ${cls}" aria-label="Wortmonster ${esc(c.en)}, noch ${hearts} ${hearts === 1 ? "Herz" : "Herzen"}">
    ${monsterSvg(c.id)}<span class="mon-hp" aria-hidden="true">${"♥".repeat(hearts)}<i>${"♥".repeat(3 - hearts)}</i></span><b class="mon-w">${esc(c.en)}</b></div>`;
}
function monsterCard() {
  const all = cardsL(); all.forEach(wakeMonster);
  const act = all.filter(isMonster), slain = all.filter(c => monsters()[c.id] && monsters()[c.id].s).length;
  if (!act.length && !slain) return "";
  return `<section class="panel moncard">
    <div class="spread"><h2>Wortmonster</h2><span class="muted small">${slain} besiegt</span></div>
    ${act.length ? `<div class="monrow">${act.slice(0, 6).map((c, i) => monsterHtml(c, "").replace('class="mon ', `style="--d:${i * .37}s" class="mon `)).join("")}</div>
      ${act.length > 6 ? `<p class="muted small">… und noch ${act.length - 6} weitere.</p>` : ""}` : `<p class="moncheer">🏆 Alle Monster besiegt!</p>`}
    <p class="muted small">Diese Wörter waren an drei Tagen falsch. An jedem Tag, an dem du eins gleich richtig weißt, verliert sein Monster ein Herz. Nach drei Tagen ist es besiegt, dafür gibt es ein goldenes Päckchen.</p>
  </section>`;
}
function monsterSummary() {
  if (!R || !R.mon || !R.mon.length) return "";
  return `<div class="monsum">${R.mon.map(x => { const c = S.cards.find(k => k.id === x.id); if (!c) return "";
    if (x.born) return `<div class="monline">${monsterHtml(c, "born")}<span><b>Ein Wortmonster ist aufgetaucht!</b><span class="small">„${esc(c.en)}“ war an drei Tagen falsch. Weißt du es an drei Tagen gleich richtig, ist es besiegt.</span></span></div>`;
    if (x.slain) return `<div class="monline">${monsterHtml(c, "slain", x.from)}<span><b>Monster besiegt!</b><span class="small">„${esc(c.en)}“ sitzt jetzt. Dafür gibt es ein goldenes Päckchen.</span></span></div>`;
    return `<div class="monline">${monsterHtml(c, "hit", x.from).replace(/<span class="mon-hp"[^]*?<\/span>/, `<span class="mon-hp" aria-hidden="true">${"♥".repeat(3 - x.to)}<i class="lost">${"♥".repeat(x.to - x.from)}</i><i>${"♥".repeat(x.from)}</i></span>`)}<span><b>Treffer!</b><span class="small">„${esc(c.en)}“ war heute gleich richtig, Tag ${x.to} von 3. Noch ${3 - x.to} ${3 - x.to === 1 ? "Herz" : "Herzen"}.</span></span></div>`;
  }).join("")}</div>`;
}

// ---------- Zeit-Training und Duell: Auswahl aus vier, am selben Handy ----------
// Duell: zwei spielen nacheinander dieselben 10 Wörter; mehr richtig gewinnt, bei Gleichstand die schnellere Zeit.
// Zeit-Training: 15 Wörter aus einer Unit bis zu einem Teil (1, 2, A1 … wie im Buch); jeder Fehler kostet 3 Strafsekunden.
// Jede Auswahl hat ihren eigenen Rekord. Danach kann man jemanden mit denselben Wörtern herausfordern. Die Fächer ändern sich nie.
const DUEL_N = 10, SPRINT_N = 15, PENALTY = 3000;
let D = null;
function duelsWeek(ws = weekStart(dayKey())) { return (S.duels || []).filter(d => d.w === ws); }
const penTime = p => p.t + ((p.c ?? (p.a || []).length) - p.s) * PENALTY;
function duelWinner(d) {
  const [a, b] = d.p; if (!b) return -1;
  if (d.m === "sprint") { const x = penTime(a), y = penTime(b); return x === y ? -1 : x < y ? 0 : 1; }
  return a.s !== b.s ? (a.s > b.s ? 0 : 1) : a.t !== b.t ? (a.t < b.t ? 0 : 1) : -1;
}
function duelTally(list) {
  const t = {}; list.forEach(d => { const w = duelWinner(d); d.p.forEach((p, i) => { t[p.n] = t[p.n] || 0; if (w === i) t[p.n]++; }); });
  return Object.entries(t).sort((a, b) => b[1] - a[1]);
}
const secTxt = t => (t / 1000).toFixed(1).replace(".", ",") + " s";
function medal(t, n, s = n) { if (s < n * 0.8) return ""; const per = t / n / 1000; return per <= 2 ? "🥇" : per <= 3.5 ? "🥈" : per <= 5 ? "🥉" : ""; }
// Zeit-Training (Davids Wunsch): erst die Unit wählen, dann die Teile aus dem Buch (blaue Marker 1, 2, A1 …) anhaken.
// Die Häkchen bleiben gespeichert. Es zählen nur freigeschaltete Wörter, und gestartet wird erst ab SPRINT_N Wörtern.
function unitPartList(u) {
  const cs = cardsL().filter(c => c.unit === u && c.en && c.de && !isPaused(c)), groups = [], seen = new Set();
  let last = cs.some(c => c.part) ? "1" : "alle";
  // Wörter, die im Buch zweimal vorkommen, tragen ihren ersten Teil: sie zählen zum aktuellen Abschnitt
  cs.forEach(c => { if (c.part && !seen.has(c.part)) { last = c.part; seen.add(last); } let g = groups.find(x => x.p === last); if (!g) groups.push(g = { p: last, l: [] }); g.l.push(c); });
  return groups;
}
function makeQuestions(cards) {
  const all = cardsL().filter(c => c.en && c.de);
  return cards.map(c => {
    const opts = choiceOpts(c, c.en, "de-en", all.filter(x => x.id !== c.id));
    // sehr ähnliche Kästen liefern manchmal zu wenig Fallen: dann mit zufälligen Wörtern auffüllen
    for (const x of shuffle(all.filter(x => x.id !== c.id))) { if (opts.length >= 4) break; if (!opts.some(o => norm(o) === norm(x.en))) opts.splice(Math.floor(Math.random() * (opts.length + 1)), 0, x.en); }
    return { id: c.id, de: c.de, sol: c.en, opts };
  });
}
const newPlayer = n => ({ n, s: 0, t: 0, a: [] });
function renderSprint() {
  const units = [...new Set(cardsL().map(c => c.unit))].filter(u => unitPartList(u).length), R2 = S.records || {};
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Auf Zeit üben</h2></div>
    <p class="muted small">Wähl eine Unit und hak die Teile an, die du üben willst. Du bekommst ${SPRINT_N} Wörter daraus und tippst so schnell wie möglich die richtige Antwort an. Jeder Fehler kostet ${PENALTY / 1000} Strafsekunden.</p>
    <div class="sprintparts">${units.map((u, i) => { const n = Object.keys(R2).filter(k => k.startsWith(`${S.cur}|${u}|`)).length;
      return `<button class="sprintpart${n ? " done" : ""}" data-i="${i}"><b style="overflow-wrap:anywhere">${esc(u)}</b><span class="rec">${n ? `${n} ${n === 1 ? "Rekord" : "Rekorde"}` : "–"}</span></button>`; }).join("")
      || `<p class="muted">Noch keine freigeschalteten Wörter.</p>`}</div>`));
  $("#back").onclick = renderHome;
  $$(".sprintpart").forEach(b => b.onclick = () => renderSprintUnit(units[+b.dataset.i]));
  window.scrollTo(0, 0);
}
function renderSprintUnit(u) {
  const groups = unitPartList(u), selAll = S.sprintSel = S.sprintSel || {}, k0 = S.cur + "|" + u;
  if (!selAll[k0]) selAll[k0] = groups.map(g => g.p);
  const draw = () => {
    const sel = selAll[k0].filter(p => groups.some(g => g.p === p)), pick = groups.filter(g => sel.includes(g.p)), n = pick.reduce((a, g) => a + g.l.length, 0);
    const key = `${k0}|${pick.map(g => g.p).join(",")}`, r = (S.records || {})[key];
    app.replaceChildren(h(`
      <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2 style="overflow-wrap:anywhere">${esc(u)}</h2></div>
      ${groups.length > 1 ? `<div class="row"><button class="btn ghost small" id="pAll">Alle</button><button class="btn ghost small" id="pNone">Keine</button></div>
      <div class="partchecks">${groups.map(g => `<label class="partcheck${sel.includes(g.p) ? " on" : ""}"><input type="checkbox" data-p="${esc(g.p)}"${sel.includes(g.p) ? " checked" : ""}><b>${esc(g.p)}</b><span class="small muted">${g.l.length}</span></label>`).join("")}</div>` : ""}
      <section class="panel"><div class="spread"><b>${n} Wörter ausgewählt</b><span class="rec">${r ? `Rekord ${medal(r.t, r.n, r.s)} ${secTxt(r.t)}` : ""}</span></div>
        ${n < SPRINT_N ? `<p class="muted small">Hak noch mehr Teile an: Für ein Zeit-Training brauchst du mindestens ${SPRINT_N} Wörter.</p>` : ""}
        <button class="btn big wide" id="spGo"${n < SPRINT_N ? " disabled" : ""}>⏱️ Los</button></section>`));
    $("#back").onclick = renderSprint;
    const set = l => { selAll[k0] = l; save(); keepScroll(draw); };
    if ($("#pAll")) { $("#pAll").onclick = () => set(groups.map(g => g.p)); $("#pNone").onclick = () => set([]); }
    $$(".partcheck input").forEach(c => c.onchange = () => set(c.checked ? [...sel, c.dataset.p] : sel.filter(p => p !== c.dataset.p)));
    $("#spGo").onclick = () => startSprint(u, { key, name: groups.length > 1 && pick.length < groups.length ? `Teil ${pick.map(g => g.p).join(", ")}` : "ganze Unit", cards: pick.flatMap(g => g.l) });
  };
  draw(); window.scrollTo(0, 0);
}
// Spezielle Vokabeln üben (Davids Wunsch): Unit wählen, Abschnitte und einzelne Wörter anhaken, Übungsart wählen.
// Gezählt wird wie beim Testtraining: Richtige bleiben im Fach, Falsche rutschen zurück. Die Auswahl bleibt gespeichert.
const PICK_MAX = 30;
const PICK_MODES = [["mix", "Gemischt", "wie in der Tagesrunde"], ["choice", "Auswählen", "aus 4 Antworten"], ["tiles", "Ergänzen", "Buchstaben legen"],
  ["keyboard", "Selbst schreiben", "ganzes Wort tippen"], ["hear", "Hören", "anhören und schreiben"], ["ende", "Umgekehrt", "Fremdsprache → Deutsch"]];
// Markierung pro Wort: roter Punkt = noch nicht im Kasten, sonst die Fachnummer in der Fachfarbe
const fachMark = c => c.level ? `<span class="pfach" style="background:var(--t${Math.min(7, c.level)})" title="Fach ${c.level}">${c.level}</span>` : '<span class="pdot" title="Noch nicht im Kasten"></span>';
function renderPick() {
  const units = [...new Set(cardsL().map(c => c.unit))].filter(u => unitPartList(u).length), sel = S.pickSel || {};
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Spezielle Vokabeln</h2></div>
    <p class="muted small">Wähl eine ${isEn() ? "Unit" : "Unité"}. Danach hakst du Abschnitte oder einzelne Wörter an und suchst dir aus, wie du üben willst.</p>
    <div class="sprintparts">${units.map((u, i) => { const n = (sel[S.cur + "|" + u] || []).length;
      return `<button class="sprintpart${n ? " done" : ""}" data-i="${i}"><b style="overflow-wrap:anywhere">${esc(u)}</b><span class="rec">${n ? `${n} gewählt` : "–"}</span></button>`; }).join("")
      || `<p class="muted">Noch keine freigeschalteten Wörter.</p>`}</div>`));
  $("#back").onclick = renderHome;
  $$(".sprintpart").forEach(b => b.onclick = () => renderPickUnit(units[+b.dataset.i]));
  window.scrollTo(0, 0);
}
function renderPickUnit(u) {
  const groups = unitPartList(u), all = groups.flatMap(g => g.l), k0 = S.cur + "|" + u;
  S.pickSel = S.pickSel || {};
  const ids = () => new Set((S.pickSel[k0] || []).filter(id => all.some(c => c.id === id)));
  const open = new Set();
  const draw = () => {
    const on = ids(), n = on.size, mode = S.pickMode || "mix", modes = PICK_MODES.filter(m => m[0] !== "hear" || canHear());
    app.replaceChildren(h(`
      <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2 style="overflow-wrap:anywhere">${esc(u)}</h2></div>
      <div class="row"><button class="btn ghost small" id="pAll">Alle</button><button class="btn ghost small" id="pNone">Keine</button></div>
      <div class="picklist">${groups.map((g, gi) => { const k = g.l.filter(c => on.has(c.id)).length, st = k === g.l.length ? "on" : k ? "some" : "";
        return `<div class="pickgrp ${st}"><div class="pickhead"><label class="partcheck${st === "on" ? " on" : ""}"><input type="checkbox" data-g="${gi}"${st === "on" ? " checked" : ""}><b>${g.p !== "alle" ? esc(g.p) : "Alle Wörter"}</b><span class="small muted">${k ? `${k} von ${g.l.length}` : g.l.length}</span></label>
          <button class="link small" data-open="${gi}" aria-expanded="${open.has(gi)}">${open.has(gi) ? "Wörter zu" : "Einzelne Wörter"}</button></div>
          ${open.has(gi) ? `<div class="pickwords">${g.l.map(c => `<button class="pickw${on.has(c.id) ? " on" : ""}" data-w="${esc(c.id)}" aria-pressed="${on.has(c.id)}"><b>${esc(c.en)}</b><span class="small muted">${esc(c.de)}</span>${fachMark(c)}</button>`).join("")}</div>` : ""}</div>`; }).join("")}</div>
      ${open.size ? '<p class="muted small pickkey"><span class="pdot"></span> noch nicht im Kasten · <span class="pfach" style="background:var(--t3)">3</span> im Kasten, Fach 3</p>' : ""}
      <section class="panel"><b>Wie willst du üben?</b>
        <div class="pickmodes">${modes.map(m => `<button class="pickmode${m[0] === mode ? " on" : ""}" data-m="${m[0]}" aria-pressed="${m[0] === mode}"><b>${m[1]}</b><span class="small muted">${m[2]}</span></button>`).join("")}</div>
        <div class="spread" style="margin-top:10px"><b>${n} ${n === 1 ? "Wort" : "Wörter"} ausgewählt</b></div>
        ${n > PICK_MAX ? `<p class="muted small">Pro Runde kommen ${PICK_MAX} zufällige davon.</p>` : ""}
        <button class="btn big wide" id="pkGo"${n ? "" : " disabled"}>🎯 Los</button></section>`));
    $("#back").onclick = renderPick;
    const set = l => { S.pickSel[k0] = [...l]; save(); keepScroll(draw); };
    $("#pAll").onclick = () => set(all.map(c => c.id)); $("#pNone").onclick = () => set([]);
    $$("[data-g]").forEach(c => c.onchange = () => { const s2 = ids(); groups[+c.dataset.g].l.forEach(x => c.checked ? s2.add(x.id) : s2.delete(x.id)); set(s2); });
    $$("[data-open]").forEach(b => b.onclick = () => { const gi = +b.dataset.open; open.has(gi) ? open.delete(gi) : open.add(gi); keepScroll(draw); });
    $$("[data-w]").forEach(b => b.onclick = () => { const s2 = ids(), id = b.dataset.w; s2.has(id) ? s2.delete(id) : s2.add(id); set(s2); });
    $$("[data-m]").forEach(b => b.onclick = () => { S.pickMode = b.dataset.m; save(); keepScroll(draw); });
    $("#pkGo").onclick = () => { S.pickRun = { ids: [...on], mode }; save(); startRound(PICK); };
  };
  if (!S.pickSel[k0]) S.pickSel[k0] = [];
  draw(); window.scrollTo(0, 0);
}
function startSprint(u, p, name = S.name || "Ich") {
  D = { m: "sprint", unit: u, pool: p, key: p.key, label: `${u} · ${p.name}`, p: [newPlayer(name)], cur: 0, i: 0, q: makeQuestions(shuffle([...p.cards]).slice(0, SPRINT_N)) };
  duelHandover();
}
function renderDuelSetup() {
  const me = S.name || "Ich", other = S.duelOther || "Papa";
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Duell</h2></div>
    <section class="hero duelhero">
      <div class="duelvs"><span class="dv a">${esc(me)}</span><b>gegen</b><input class="dv b" id="duelOther" value="${esc(other)}" maxlength="16" aria-label="Name des Gegners"></div>
      <p class="muted small">Beide bekommen dieselben ${DUEL_N} Wörter aus deinem Kasten und tippen jeweils die richtige von vier Antworten an. Erst spielst du, dann gibst du das Handy weiter. Nicht spicken!</p>
      <button class="btn big wide" id="duelStart">Los geht's</button>
    </section>`));
  $("#back").onclick = renderHome;
  $("#duelStart").onclick = () => {
    const o = $("#duelOther").value.trim() || "Papa"; S.duelOther = o; save();
    const all = cardsL().filter(c => c.en && c.de && (c.level || !isPaused(c)));
    const pick = [...shuffle(all.filter(c => c.level > 0)), ...shuffle(all.filter(c => !c.level))].slice(0, DUEL_N);
    D = { m: "duel", p: [newPlayer(me), newPlayer(o === me ? o + " 2" : o)], cur: 0, i: 0, q: makeQuestions(pick) };
    duelHandover();
  };
  window.scrollTo(0, 0);
}
// Herausforderung nach dem Zeit-Training: jemand anderes spielt dieselben Wörter in derselben Reihenfolge
function renderChallenge() {
  const other = S.duelOther || "Papa", me = D.p[0];
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="back" aria-label="Zurück">${ICON.back}</button><h2>Herausforderung</h2></div>
    <section class="hero duelhero">
      <p class="eyebrow">${esc(D.label)}</p>
      <h1 style="text-align:center">${esc(me.n)} hat ${secTxt(penTime(me))} vorgelegt</h1>
      <div class="duelvs"><b>Wer traut sich?</b><input class="dv b" id="duelOther" value="${esc(other)}" maxlength="16" aria-label="Name des Gegners"></div>
      <p class="muted small">Dieselben ${D.q.length} Wörter in derselben Reihenfolge. Jeder Fehler kostet ${PENALTY / 1000} Strafsekunden. Wer insgesamt schneller ist, gewinnt.</p>
      <button class="btn big wide" id="chGo">Handy weitergeben</button>
    </section>`));
  $("#back").onclick = sprintResult;
  $("#chGo").onclick = () => { const o = $("#duelOther").value.trim() || "Papa"; S.duelOther = o; save(); D.p = [D.p[0], newPlayer(o === me.n ? o + " 2" : o)]; D.cur = 1; duelHandover(); };
  window.scrollTo(0, 0);
}
function duelHandover() {
  const p = D.p[D.cur], sprint = D.m === "sprint", rec = sprint && S.records && S.records[D.key];
  app.replaceChildren(h(`<div class="done duelhand">
    <p class="eyebrow">${D.cur ? "Handy weitergeben" : sprint ? esc(D.label) : "Spieler 1"}</p>
    <div class="duelbig" aria-hidden="true">${D.cur ? "🤝" : sprint ? "⏱️" : "🎯"}</div>
    <h1>${esc(p.n)} ist dran!</h1>
    <p class="muted">${D.cur ? (sprint ? `Die Zeit, die du schlagen musst: ${secTxt(penTime(D.p[0]))}.` : `${esc(D.p[0].n)} ist fertig. Das Ergebnis bleibt geheim, bis ${esc(p.n)} auch gespielt hat.`)
      : sprint ? `${D.q.length} Wörter. Die Uhr läuft ab dem ersten Wort.${rec ? ` Dein Rekord: ${secTxt(rec.t)}.` : ""}` : `${DUEL_N} Wörter, so schnell und richtig wie möglich.`}</p>
    <button class="btn big" id="dReady">Bereit</button></div>`));
  sound("tap");
  $("#dReady").onclick = () => { D.i = 0; duelQuestion(); };
  window.scrollTo(0, 0);
}
function duelQuestion() {
  const p = D.p[D.cur], q = D.q[D.i], N = D.q.length, sprint = D.m === "sprint";
  app.replaceChildren(h(`
    <div class="progress"><button class="iconbtn" id="dQuit" aria-label="Abbrechen">✕</button>
      <div class="bar" style="flex:1"><i style="width:${Math.round(D.i / N * 100)}%"></i></div><b class="small">${esc(p.n)} · ${D.i + 1}/${N}</b></div>
    <div class="icard"><div class="spread"><span class="eyebrow">Deutsch → ${esc(lname0())}</span>${sprint ? `<b class="dclock" id="dClock">${secTxt(penTime(p))}</b>` : ""}</div>
      <div class="q">${esc(q.de)}</div>
      <div class="choices">${q.opts.map((o, i) => `<button class="choice" data-i="${i}">${esc(o)}</button>`).join("")}</div></div>`));
  const t0 = performance.now(), base = penTime(p);
  const tick2 = sprint ? setInterval(() => { const c = $("#dClock"); if (c) c.textContent = secTxt(base + performance.now() - t0); }, 100) : 0;
  $("#dQuit").onclick = () => { clearInterval(tick2); D = null; renderHome(); };
  $$(".choice").forEach(b => b.onclick = () => {
    clearInterval(tick2);
    const ok = q.opts[+b.dataset.i] === q.sol;
    p.t += performance.now() - t0; p.a.push(ok); if (ok) p.s++;
    $$(".choice").forEach(x => { x.disabled = true; if (q.opts[+x.dataset.i] === q.sol) x.classList.add("right"); });
    if (!ok) { b.classList.add("wrong"); const c = $("#dClock"); if (c) { c.textContent = secTxt(penTime(p)); c.classList.add("pen"); } }
    sound(ok ? "good" : "bad");
    setTimeout(() => {
      if (++D.i < N) return duelQuestion();
      if (D.cur === 0) return sprint && !D.rev ? sprintResult(true) : (D.cur = 1, duelHandover());
      duelResult();
    }, ok ? 350 : 1100);
  });
  window.scrollTo(0, 0);
}
function sprintResult(fresh) {
  const p = D.p[0], t = Math.round(penTime(p)), n = p.a.length, R2 = S.records = S.records || {};
  if (fresh) { D.old = R2[D.key]; D.best = !D.old || t < D.old.t; if (D.best) R2[D.key] = { t, s: p.s, n, d: dayKey() }; save(); }
  const old = D.old, best = D.best;
  app.replaceChildren(h(`<div class="done sprintres">
    <p class="eyebrow">${esc(D.label)}</p>
    ${best ? `<div class="newrec">${old ? "Neuer Rekord!" : "Erster Rekord!"}</div>` : ""}
    <div class="score">${secTxt(t)}</div>
    <p>${p.s} von ${n} richtig${n - p.s ? ` · ${n - p.s} × ${PENALTY / 1000} Strafsekunden` : ", ohne Strafsekunden"} ${medal(t, n, p.s)}</p>
    ${old ? `<p class="muted small">${best ? `Alter Rekord: ${secTxt(old.t)}. Du warst ${secTxt(old.t - t)} schneller!` : `Dein Rekord: ${secTxt(old.t)}. Noch ${secTxt(t - old.t)} schneller, dann knackst du ihn.`}</p>` : ""}
    <div class="duelwords">${D.q.map((q, k) => `<div class="dw"><span>${esc(q.de)} = <b>${esc(q.sol)}</b></span><span>${p.a[k] ? "✅" : "❌"}</span></div>`).join("")}</div>
    <div class="row" style="justify-content:center"><button class="btn${best ? "" : " ghost"}" id="chal">🤺 Jemanden herausfordern</button><button class="btn${best ? " ghost" : ""}" id="sAgain">Nochmal</button><button class="btn ghost" id="sHome">Fertig</button></div></div>`));
  if (fresh && best) { confetti(); sound("up"); }
  $("#chal").onclick = renderChallenge;
  $("#sAgain").onclick = () => { startSprint(D.unit, D.pool, p.n); };
  $("#sHome").onclick = () => { const u = D.unit; D = null; renderSprintUnit(u); };
  window.scrollTo(0, 0);
}
function duelResult() {
  const sprint = D.m === "sprint";
  const rec = { m: D.m, w: weekStart(dayKey()), day: dayKey(), p: D.p.map(x => ({ n: x.n, s: x.s, t: Math.round(x.t), c: x.a.length })) };
  S.duels = [...(S.duels || []), rec].slice(-200); save();
  const win = duelWinner(rec), shown = p => sprint ? secTxt(penTime(p)) : `${p.s}/${p.a.length}`;
  app.replaceChildren(h(`<div class="done duelres">
    <p class="eyebrow">${sprint ? "Herausforderung · " + esc(D.label) : "Duell"}</p>
    <h1>${win < 0 ? "Unentschieden!" : `${esc(D.p[win].n)} gewinnt!`}</h1>
    <div class="duelpods">${D.p.map((p, i) => `<div class="pod${i === win ? " win" : ""}" style="--h:${30 + p.s * (sprint ? 5 : 7)}px"><span class="crown" aria-hidden="true">${i === win ? "👑" : ""}</span>
      <b>${esc(p.n)}</b><span class="podbar"><span class="podn">${shown(p)}</span></span><span class="small muted">${sprint ? `${p.s}/${p.a.length} richtig` : secTxt(p.t)}</span></div>`).join("")}</div>
    ${!sprint && win >= 0 && D.p[0].s === D.p[1].s ? `<p class="muted small">Gleich viele richtig, ${esc(D.p[win].n)} war schneller.</p>` : ""}
    <div class="duelwords">${D.q.map((q, k) => `<div class="dw"><span>${esc(q.de)} = <b>${esc(q.sol)}</b></span><span>${D.p.map(p => p.a[k] ? "✅" : "❌").join(" ")}</span></div>`).join("")}</div>
    <p class="muted small">Diese Woche: ${duelTally(duelsWeek()).map(([n, w]) => `${esc(n)} ${w} ${w === 1 ? "Sieg" : "Siege"}`).join(", ")}</p>
    <div class="row" style="justify-content:center"><button class="btn" id="dAgain">Revanche</button><button class="btn ghost" id="dHome">Fertig</button></div></div>`));
  if (win >= 0) { confetti(); sound("up"); }
  $("#dAgain").onclick = () => { if (sprint) { D.p = D.p.map(x => newPlayer(x.n)); D.cur = 0; D.rev = true; duelHandover(); } else { D = null; renderDuelSetup(); } };
  $("#dHome").onclick = () => { D = null; renderHome(); };
  window.scrollTo(0, 0);
}
// ---------- Camden-Welt: Viertel und Schatz (die 3D-Seite liegt in welt/welt.js) ----------
function weltUnits() {
  const g = {};
  S.cards.forEach(c => { if (c.unit === SAMPLE_UNIT) return; const k = c.lang + "|" + c.unit; const u = g[k] || (g[k] = { key: k, name: c.unit, n: 0, sit: 0 }); u.n++; if (c.level >= 3) u.sit++; });
  return Object.values(g).map(u => ({ ...u, pct: u.sit / u.n, done: u.n >= 8 && u.sit / u.n >= .8 }));
}
// Stadtteil, in dem neue Wörter gerade bauen (Paris: nach Montmartre die nächsten Teile, welt/stadt.js), und sein Ortsname für die Startseite
function weltCur() { const W = S.welt || {}; return W.bau ? (W.tv?.[W.bau] || {}) : W; }
function weltOrt() { const W = S.welt || {}; return W.bau ? (W.to?.[W.bau] || "in " + (W.tn?.[W.bau] || "")) : (PROFIL.weltOrt || "in Camden"); }
function weltDistrictNew() { if (!PROFIL.welt) return false; const W = S.welt || {}, cur = weltCur(), have = new Set([W, ...Object.values(W.tv || {})].flatMap(s => s.dist || [])); return (cur.dist || []).length < (cur.nd || PROFIL.weltViertel || 7) - 1 && weltUnits().some(u => u.done && !have.has(u.key)); }
function treasureReady() { return !!PROFIL.welt && !!S.cards.length && goalCount() >= Math.min(S.goal, ROUND_SIZE) && !dayLog().treasure && (S.welt.built || []).length >= 3; }

async function boot() {
  if (!initHub()) return renderStoreFull();
  const m = location.hash.match(/^#pack=([zj][A-Za-z0-9_-]+)$/);
  if (m) {
    history.replaceState(null, "", location.pathname);
    try {
      const p = await decodePack(m[1]);
      if (p.units.length) {
        // Der Link gehört zu einer Sprache: deren Kasten öffnen oder anlegen
        const ex = HUB.apps.find(a => a.name.toLowerCase() === p.lang.toLowerCase());
        if (ex) openApp(ex.id); else createApp(p.lang, p.code);
        if (!S) return;
        if (!S.onboarded) S.onboarded = true;
        save();
        if (p.units.length === 1 && !p.isBook) renderImport({ name: p.units[0].name, rows: p.units[0].rows }); else renderBook(p);
        return;
      }
    } catch (e) {}
    toast("Dieser Link enthält keine lesbare Unit.");
  }
  const l = location.hash.match(/^#l=(.+)$/), id = l && decodeURIComponent(l[1]);
  if (id && HUB.apps.some(a => a.id === id)) return openApp(id);
  renderStart();
}
// Nur wenn der Speicher beim Aufteilen voll war: alter Stand bleibt unberührt und lässt sich herunterladen
function renderStoreFull() {
  app.replaceChildren(h(`<div class="welcome"><h1>Speicher voll</h1>
    <section class="panel"><p>Der Vokabelkasten konnte die Sprachen nicht trennen, weil der Speicher auf diesem Gerät voll ist. Dein Lernstand ist nicht verloren.</p>
    <button class="btn wide" id="oldDl">Lernstand herunterladen</button></section></div>`));
  $("#oldDl").onclick = () => {
    const blob = new Blob([localStorage.getItem(KEY) || "{}"], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "vokabelkasten-alt.json"; document.body.append(a); a.click(); a.remove();
  };
}
boot();
// Nur auf der Startseite (oder im Hintergrund) und ohne laufende Runde darf eine neue Fassung übernehmen.
function appIdle() { return !R && !G && !P && (document.visibilityState !== "visible" || !!$(".hero, .start")); }
// Eine neue Fassung wartet, bis die App ruhig ist, und übernimmt erst dann. So treffen nie altes app.js und neue Dateien
// mitten in einer Runde aufeinander. force: „Auf Update prüfen“ gedrückt, dann sofort.
function swTakeOver(reg, force) {
  if (!reg || !reg.waiting || !navigator.serviceWorker.controller) return;
  if (force || appIdle()) { reg.waiting.postMessage("skip"); return; }
  clearTimeout(swTakeOver.t); swTakeOver.t = setTimeout(() => swTakeOver(reg), 5000);
}
// Neue Fassung: beim Start und jedes Mal, wenn die App wieder in den Vordergrund kommt, nachsehen.
// Ist eine neue Fassung aktiv, lädt die App sich einmal neu, aber nicht mitten in einer Runde.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
    const check = () => reg.update().then(() => swTakeOver(reg)).catch(() => {});
    swTakeOver(reg);
    reg.addEventListener("updatefound", () => { const w = reg.installing; if (w) w.addEventListener("statechange", () => { if (w.state === "installed") swTakeOver(reg); }); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
  let reloading = false;
  const reloadSoon = () => {
    if (reloading) return;
    if (!appIdle()) { setTimeout(reloadSoon, 5000); return; }
    reloading = true; location.reload();
  };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadCtrl) reloadSoon(); });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
