// Rauchtest: prüft in wenigen Sekunden, ob die App grundsätzlich noch läuft und der Lernstand sicher ist.
// Läuft bei jedem PR als GitHub Action (.github/workflows/rauchtest.yml). Lokal: npm i playwright && node tests/rauchtest.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(data);
  });
});
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/`;

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "  ✓ " : "  ✗ ") + msg); if (!cond) failed++; };
const browser = await chromium.launch();
async function fresh() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message + " @ " + (e.stack || "").split("\n").slice(1, 3).join(" ")));
  return { ctx, page, errors };
}
async function test(name, fn) {
  console.log(name);
  const t = await fresh();
  try { await fn(t); } catch (e) { ok(false, "Abbruch: " + e.message.split("\n")[0]); }
  ok(!t.errors.length, "keine JavaScript-Fehler" + (t.errors.length ? ": " + t.errors.join(" | ") : ""));
  await t.ctx.close();
}
const store = page => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const langState = async page => { const s = await store(page); const k = Object.keys(s).find(k => k.startsWith("vokabelkasten.sprache.")); return k ? JSON.parse(s[k]) : null; };
async function onboard(page, tile = 0) {
  await page.goto(URL0);
  await page.click(`.starttile[data-t="${tile}"]`);
  await page.fill("#nameIn", "Testkind");
  await page.click("button.btn.wide");
  await page.waitForSelector("#go, .hero", { timeout: 5000 });
}

// 1. Alle Dateien, die der Service Worker vorab speichert, müssen existieren, sonst scheitert jedes Update.
console.log("Service Worker");
{
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const files = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
  const missing = files.filter(f => f !== "./" && !fs.existsSync(path.join(ROOT, f)));
  ok(!missing.length, `alle ${files.length} vorab gespeicherten Dateien vorhanden` + (missing.length ? ": fehlt " + missing.join(", ") : ""));
  ok(!files.some(f => /^(welt\/|vendor\/three)/.test(f)), "3D-Welt wird nicht vorab geladen");
}

await test("Englisch: Start, Name, Startseite", async ({ page }) => {
  await onboard(page, 0);
  ok(await page.isVisible("#go"), "Knopf „Los geht's“ sichtbar");
  const s = await langState(page);
  ok(s && s.name === "Testkind" && s.cards.length > 0, "Name und Beispielwörter gespeichert");
});

await test("Französisch: Startseite", async ({ page }) => {
  await onboard(page, 1);
  ok(await page.isVisible("#go, .hero"), "Startseite sichtbar");
});

await test("Runde starten, Lernstand übersteht Neuladen", async ({ page }) => {
  await onboard(page, 0);
  await page.click("#go");
  await page.waitForSelector("#next, #quit", { timeout: 5000 });
  ok(await page.isVisible("#quit"), "Runde läuft");
  if (await page.isVisible("#next")) await page.click("#next");
  await page.reload();
  await page.click(".starttile").catch(() => {});
  await page.waitForSelector("#go, .hero", { timeout: 5000 });
  const s = await langState(page);
  ok(s && s.name === "Testkind" && s.cards.length >= 20, "nach Neuladen alles noch da");
});

await test("Alter Spielstand (vor der Sprachtrennung) wird übernommen", async ({ page }) => {
  await page.goto(URL0);
  await page.evaluate(() => {
    localStorage.clear();
    const cards = [["dog", "Hund"], ["cat", "Katze"], ["house", "Haus"]].map(([en, de], i) => ({ id: "c" + i, en, de, unit: "Unit 1", level: 3, due: 0 }));
    localStorage.setItem("vokabelkasten.v1", JSON.stringify({ name: "Alt", cards, xp: 120 }));
  });
  await page.reload();
  await page.waitForTimeout(500);
  const s = await langState(page);
  ok(s && s.cards.length === 3 && s.cards.every(c => c.level === 3), "Wörter und Fächer übernommen");
  ok(s && s.xp === 120, "Punkte übernommen");
});

await test("Alter Spielstand (Schema 2) mit Wortmonster: Hilfe nach Fehlern übernimmt ihn", async ({ page }) => {
  await page.goto(URL0);
  await page.evaluate(() => {
    localStorage.clear();
    const cards = [["dog", "Hund", 4], ["cat", "Katze", 1], ["house", "Haus", 0]].map(([en, de, level], i) => ({ id: "c" + i, en, de, unit: "Unit 1", level, due: 0, miss: 5 }));
    localStorage.setItem("vokabelkasten.v1", JSON.stringify({ schema: 2, name: "Alt", onboarded: true, cards, xp: 50, monsters: { c1: { b: "2026-12-01", s: 0 } } }));
  });
  await page.reload();
  await page.waitForTimeout(500);
  const s = await langState(page);
  ok(s && s.cards.length === 3 && s.cards[0].top === 4 && s.cards[1].top === 1 && !("top" in s.cards[2]), "höchstes Fach aus dem jetzigen Fach übernommen");
  ok(s && s.cards.every(c => !c.fx) && s.monsters && s.monsters.c1 && !s.monsters.c1.s, "keine erfundenen Fehlertage, altes Monster bleibt");
  ok(s && !s.monsters.c0 && !s.monsters.c2, "alte Fehlerzahl allein macht kein neues Monster");
});

await test("Speichern scheitert: Warnung erscheint und geht wieder weg", async ({ page }) => {
  await onboard(page, 0);
  await page.evaluate(() => {
    window.__set = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException("voll", "QuotaExceededError"); };
  });
  await page.click("#go");
  await page.waitForSelector("#next, #quit", { timeout: 5000 });
  if (await page.isVisible("#next")) await page.click("#next");
  await page.click("#quit").catch(() => {});
  await page.waitForSelector("#saveWarn", { timeout: 3000 });
  ok(await page.isVisible("#saveWarn button"), "Warnband mit „Jetzt sichern“ sichtbar");
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; });
  await page.click("#go");
  await page.waitForSelector("#next, #quit", { timeout: 5000 });
  if (await page.isVisible("#next")) await page.click("#next");
  await page.click("#quit").catch(() => {});
  await page.waitForTimeout(500);
  ok(!(await page.isVisible("#saveWarn")), "Warnband weg, sobald Speichern wieder klappt");
});

await test("Sicherung einspielen: prüfen, nachfragen, vorher sichern", async ({ page }) => {
  await onboard(page, 0);
  await page.click("#settings");
  await page.setInputFiles("#importFile", { name: "kaputt.json", mimeType: "application/json", buffer: Buffer.from('{"cards":[') });
  await page.waitForSelector(".status", { timeout: 3000 });
  ok(/keine Sicherung/.test(await page.textContent(".status")), "kaputte Datei wird abgelehnt");
  const backup = { schema: 2, name: "Testkind", onboarded: true, cards: [...Array(30)].map((_, i) => ({ id: "k" + i, en: "word" + i, de: "Wort " + i, unit: "Unit 1", level: 2, due: 0 })), log: { "2026-09-01": { sec: 300, ans: 20 } }, xp: 77 };
  ok(!await page.getAttribute("#importFile", "accept"), "Dateiauswahl sperrt keine Dateitypen (Android)");
  await page.setInputFiles("#importFile", { name: "sicherung.json.bin", mimeType: "application/octet-stream", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForSelector("#rsYes", { timeout: 3000 });
  ok(/30 Wörter/.test(await page.textContent("#app")), "Rückfrage zeigt, was in der Datei steckt");
  const dl = page.waitForEvent("download", { timeout: 3000 }).catch(() => null);
  await page.click("#rsYes");
  ok(!!(await dl), "jetziger Stand wird vorher als Datei gesichert");
  ok(/30 Wörter/.test(await page.textContent("#app")), "klare Meldung nach dem Einspielen");
  await page.click("#impGo");
  await page.waitForSelector("#go, .hero", { timeout: 8000 });
  await page.waitForTimeout(300);
  const s = JSON.parse((await store(page))["vokabelkasten.sprache.en"] || "null");
  ok(s && s.cards.length === 30 && s.xp === 77 && s.schema === 3, "Sicherung ist eingespielt, mit Schema-Nummer");
  ok(/HALLO, TESTKIND/i.test(await page.textContent("#app")), "App öffnet den eingespielten Stand");
});

await test("iPhone: Einspielen bleibt in der App, Gelerntes wird vorher geteilt", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" });
    navigator.canShare = () => true; window.geteilt = 0; window.abbruch = false;
    navigator.share = async () => { if (window.abbruch) throw new DOMException("x", "AbortError"); window.geteilt++; };
  });
  let downloads = 0; page.on("download", () => downloads++);
  await onboard(page, 0);
  const file = (level, n) => ({ name: "s.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ schema: 2, name: "Testkind", onboarded: true, cards: [...Array(n)].map((_, i) => ({ id: "k" + i, en: "word" + i, de: "Wort " + i, unit: "Unit 1", level, due: 0 })), log: {}, xp: 0 })) });
  const load = async f => { await page.click("#settings"); await page.setInputFiles("#importFile", f); await page.waitForSelector("#rsYes", { timeout: 3000 }); };
  await load(file(2, 30));
  await page.click("#rsYes"); await page.waitForSelector("#impGo", { timeout: 3000 });
  ok(downloads === 0 && await page.evaluate(() => window.geteilt) === 0, "nichts gelernt: keine Kopie, kein Download");
  await page.click("#impGo"); await page.waitForSelector("#go, .hero", { timeout: 8000 });
  await load(file(0, 40));
  await page.evaluate(() => { window.abbruch = true; });
  await page.click("#rsYes"); await page.waitForSelector("#rsNote:not([hidden])", { timeout: 3000 });
  ok((await langState(page)).cards.length === 30, "Teilen abgebrochen: Lernstand bleibt unverändert");
  await page.evaluate(() => { window.abbruch = false; });
  await page.click("#rsYes"); await page.waitForSelector("#impGo", { timeout: 3000 });
  ok(await page.evaluate(() => window.geteilt) === 1 && downloads === 0, "Lernstand wird geteilt, dann erst eingespielt");
  ok((await langState(page)).cards.length === 40, "neuer Stand ist gespeichert");
});

await test("Sicherung und Vokabel-Link ohne Dateiauswahl einfügen", async ({ page }) => {
  await onboard(page, 0);
  const paste = async text => {
    await page.click("#settings");
    await page.click("#pasteBk summary");
    await page.evaluate(t => { const d = new DataTransfer(); d.setData("text/plain", t); document.querySelector("#bkText").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, text);
  };
  await paste('{"cards":[');
  await page.waitForSelector(".status", { timeout: 3000 });
  ok(/keine Sicherung/.test(await page.textContent(".status")), "abgeschnittener Text wird abgelehnt");
  await page.click("#back");
  const alt = { schema: 2, name: "Testkind", onboarded: true, cards: [...Array(4000)].map((_, i) => ({ id: "k" + i, en: "word" + i, de: "Wort " + i, unit: "Unit 1", level: 2, due: 0 })), log: {}, xp: 5 };
  await paste(JSON.stringify(alt));
  await page.waitForSelector("#rsYes", { timeout: 5000 });
  ok(/4000 Wörter/.test(await page.textContent("#app")), "eingefügte Sicherung fragt vor dem Einspielen nach");
  await page.click("#rsNo");
  await page.click("#back");
  const pack = "j" + Buffer.from(JSON.stringify({ n: "Unit 7", l: "Englisch", c: "en-GB", w: [["lamp", "Lampe"]] })).toString("base64url");
  await paste("https://davidpricking.github.io/vokabelkasten/#pack=" + pack);
  await page.waitForFunction(() => /Unit geschickt/.test(document.querySelector("#app").textContent), null, { timeout: 8000 });
  ok(true, "eingefügter Vokabel-Link öffnet die Vorschau");
});

await test("Sicherung über „Antwort-Datei laden“ führt zur Rückfrage", async ({ page }) => {
  await onboard(page, 0);
  await page.click("#add");
  await page.waitForSelector("#paste");
  ok(!await page.getAttribute("#answerFile", "accept"), "Dateiauswahl sperrt keine Dateitypen (iPhone)");
  await page.setInputFiles("#answerFile", { name: "liste.txt", mimeType: "text/plain", buffer: Buffer.from("lion ; Löwe\ntiger ; Tiger") });
  await page.waitForFunction(() => /2/.test(document.querySelector("#rcount").textContent), null, { timeout: 3000 });
  ok(true, "Vokabelliste wird weiter eingelesen");
  const alt = { schema: 2, name: "Testkind", onboarded: true, cards: [...Array(30)].map((_, i) => ({ id: "k" + i, en: "word" + i, de: "Wort " + i, unit: "Unit 1", level: 2, due: 0 })), log: {}, xp: 5 };
  await page.setInputFiles("#answerFile", { name: "sicherung.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(alt)) });
  await page.waitForSelector("#rsYes", { timeout: 3000 });
  ok(/30 Wörter/.test(await page.textContent("#app")), "Sicherung wird erkannt und fragt vor dem Einspielen nach");
});

await test("KI-Antwort mit zwei Units und Fortsetzung einlesen", async ({ page }) => {
  await onboard(page, 0);
  await page.click("#add");
  await page.waitForSelector("#paste");
  ok(/!!! FERTIG/.test(await page.textContent("#promptText")), "Auftrag erklärt Units, Abschnitte und Schlusszeile");
  // erster Teil der Antwort: Unit 1 komplett, Unit 2 angefangen, dann „WEITER“
  await page.fill("#paste", "```\n# Unit 1\n## A\nlion ; Löwe ; ; #tiere\ntiger ; Tiger ; ; #tiere\n# Unit 2\napple ; Apfel ; ; #essen\n!!! WEITER\n```");
  await page.click("#parse");
  ok(/Es fehlt noch ein Teil/.test(await page.textContent("#rnote")), "Hinweis: Rest fehlt noch");
  // Fortsetzung ohne eigene Unit-Zeile gehört zu Unit 2
  await page.fill("#paste", "bread ; Brot ; ; #essen\n!!! FERTIG 4");
  await page.click("#parse");
  ok(/4 Wörter in 2 Units/.test(await page.textContent("#rcount")), "4 Wörter in 2 Units erkannt");
  ok(!/⚠️/.test(await page.textContent("#rnote")), "Zählung des Chats stimmt");
  await page.click("#save");
  ok((await langState(page)).cards.some(c => c.en === "bread"), "gespeichert, bevor der Balken fertig ist");
  await page.waitForSelector("#impGo", { timeout: 5000 });
  const zeilen = () => page.$$eval(".implist li", l => l.map(x => x.innerText.replace(/\s+/g, " ").trim()).join("|"));
  ok(/^Unit 1 2 neu\|Unit 2 2 neu$/.test(await zeilen()) && /4 neue Wörter/.test(await page.textContent("#impEnd")), "Übersicht zeigt jedes Kapitel mit Anzahl");
  await page.click("#impGo");
  await page.waitForSelector(".posunit", { timeout: 3000 });
  ok(/Wie weit seid ihr/.test(await page.textContent("#app")), "danach: „Wie weit seid ihr?“");
  const s = await langState(page);
  const u = n => s.cards.filter(c => c.unit === n).map(c => c.en).join(",");
  ok(u("Unit 1") === "lion,tiger" && u("Unit 2") === "apple,bread", "Wörter in der richtigen Unit");
  ok(s.cards.find(c => c.en === "lion").part === "A", "Abschnitt übernommen");
  const paused = (s.langs || []).flatMap(l => l.paused || []);
  ok(paused.includes("Unit 1") && paused.includes("Unit 2"), "neue Units warten, bis man den Stand antippt");
  // Zweites Mal: Bekanntes wird als „schon da“ gezählt
  const nochmal = async t => { await page.click("#back"); await page.click("#add"); await page.fill("#paste", t); await page.click("#parse"); await page.click("#save"); await page.waitForSelector("#impGo", { timeout: 5000 }); };
  await nochmal("# Unit 1\nlion ; Löwe\n# Unit 2\napple ; Apfel\npear ; Birne");
  ok(/^Unit 1 nichts Neues\|Unit 2 1 neu, 1 schon da$/.test(await zeilen()), "Übersicht trennt Neues und schon Bekanntes");
  await page.click("#impGo"); await page.waitForSelector(".posunit", { timeout: 3000 });
  await nochmal("# Unit 1\nlion ; Löwe\n# Unit 2\napple ; Apfel");
  ok(/Alles schon da/.test(await page.textContent("#impTitle")), "nichts Neues: klare Meldung statt „Geschafft“");
});

await test("Spanisch: Grammatik passt sich dem Schulbuch an, Lernstand bleibt", async ({ page }) => {
  await onboard(page, 2);
  // Spielstand ohne Buchwahl (wie vor dieser Fassung), mit Wörtern aus einem Buch: Unidad 1 offen, Unidad 2 pausiert
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(k => k.startsWith("vokabelkasten.sprache.")), s = JSON.parse(localStorage[k]), l = s.langs.find(x => x.id === s.cur);
    [["la mesa", "der Tisch", "Unidad 1"], ["el parque", "der Park", "Unidad 2"]].forEach(([en, de, unit], i) => s.cards.push({ id: "es" + i, en, de, unit, book: "¡Vamos! ¡Adelante! 1", lang: l.id, level: 2, due: 0 }));
    l.paused = ["Unidad 2"]; localStorage[k] = JSON.stringify(s);
  });
  const oeffnen = async () => { await page.reload(); if (await page.isVisible(".starttile")) await page.click(".starttile"); await page.waitForSelector("#gram"); await page.click("#gram"); await page.waitForSelector("#gbuch"); };
  await oeffnen();
  ok(await page.inputValue("#gbuch") === "va1", "Buch an den eigenen Wörtern erkannt");
  ok(await page.isVisible('[data-band="va1-1"] [data-topic="es_art_def"]') && await page.locator('[data-band="va1-2"].glater').count() === 1, "erreichte Unidad offen, nächste noch nicht dran");
  await page.click('[data-topic="es_art_def"]'); await page.click("#go");
  for (let i = 0; i < 60 && !await page.isVisible("#again"); i++) {   // eine Runde: immer die richtige Antwort suchen
    await page.evaluate(() => {
      const q = document.querySelector(".gq").textContent.replace(/\s+/g, " ").trim(), T = window.GRAMMAR.Spanisch.topics.find(t => t.id === "es_art_def").tasks;
      const click = s => document.querySelector(s).click(), a = T.find(a => a[0] !== "order" && a[1].replace("___", "").replace(/\s+/g, " ").trim() === q) || T.find(a => a[0] === "order");
      if (a[0] === "pick") { [...document.querySelectorAll(".choice")].find(b => b.textContent === a[2][0]).click(); click("#chk"); }
      else if (a[0] === "gap") { document.querySelector("#ans").value = a[2]; click("#f button[type=submit]"); }
      else { a[1].split("|")[0].replace(/[.?]$/, "").split(" ").forEach(w => [...document.querySelectorAll("[data-take]")].find(b => b.textContent.toLowerCase() === w.toLowerCase()).click()); click("#chk"); }
    });
    await page.click("#next");
  }
  ok(await page.isVisible("#again") && (await page.textContent(".score")) === "10/10", "ganze Runde richtig gelöst");
  // Zweites Lernjahr: ohne Wörter daraus nur unter „Mehr üben“, mit Wörtern als eigene Einheiten
  await oeffnen();
  ok(!await page.locator('[data-band="va1-11"]').count() && await page.locator('[data-band="mehr2"] [data-topic="es_impf_reg"]').count() === 1, "zweites Lernjahr ohne Wörter unter „Mehr üben“");
  ok(!/Mein Schulbuch|Puente/.test(await page.textContent("body")), "App nennt kein fremdes Schulbuch");
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(k => k.startsWith("vokabelkasten.sprache.")), s = JSON.parse(localStorage[k]), l = s.langs.find(x => x.id === s.cur);
    ["Band 2, Unidad 1", "Band 2, Unidad 2"].forEach((unit, i) => s.cards.push({ id: "ez" + i, en: "el sol " + i, de: "die Sonne " + i, unit, book: "¡Vamos! ¡Adelante! 2", lang: l.id, level: 0, due: 0 }));
    l.paused = ["Unidad 2", "Band 2, Unidad 2"]; l.gbuch = undefined; localStorage[k] = JSON.stringify(s);
  });
  await oeffnen();
  ok(await page.isVisible('[data-band="va1-11"] [data-topic="es_impf_reg"]') && await page.locator('[data-band="va1-12"].glater').count() === 1, "Wörter aus Band 2: erreichte Einheit offen, nächste noch nicht dran");
  // Wörter aus einem zweiten Buch: Dann lässt sich die Reihenfolge umstellen
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(k => k.startsWith("vokabelkasten.sprache.")), s = JSON.parse(localStorage[k]);
    s.cards.push({ id: "ep0", en: "la luna", de: "der Mond", unit: "Bienvenidos", book: "Puente al Español", lang: s.cur, level: 0, due: 0 }); localStorage[k] = JSON.stringify(s);
  });
  await oeffnen();
  await page.selectOption("#gbuch", "pe1");
  ok(await page.isVisible('[data-band="pe1-0"] [data-topic="es_art_def"]') && (await page.textContent('[data-topic="es_art_def"] .gstars')).includes("★"), "anderes Buch: neue Reihenfolge, Sterne bleiben");
  await oeffnen();
  ok(await page.inputValue("#gbuch") === "pe1", "Buchwahl übersteht Neuladen");
  await page.selectOption("#gbuch", "ohne");
  ok(await page.isVisible('[data-topic="es_pres_ar"]') && !await page.locator(".gband").count(), "ohne Buch nach Themen geordnet");
  const s = await langState(page); ok(s.cards.find(c => c.id === "es0").level === 2, "Wörter unverändert");
});

await test("Spanisch: Kasten für unregelmäßige Verben", async ({ page }) => {
  await onboard(page, 2);
  await page.click("#verbMenu");
  await page.click('[data-vplus="tener"]');
  ok(await page.isVisible("#verbGo") && !await page.locator('[data-vplus="tener"]').count(), "Verb ohne eigene Vokabeln ausgewählt");
  await page.click("#verbGo"); await page.click("#frgo");
  for (const f of ["tengo", "tienes", "tiene", "tenemos", "tenéis", "tienen"]) await page.locator(".frchip", { hasText: new RegExp(`^${f}$`) }).click();
  await page.waitForSelector("#next");
  ok((await page.textContent(".frtab")).includes("nosotros/-as"), "Reihe mit spanischen Personen gebaut");
  // Eigene Vokabeln freigeschaltet: Das Verb kommt von selbst dazu, die Vergangenheit erst mit ihrem Grammatikthema
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(k => k.startsWith("vokabelkasten.sprache.")), s = JSON.parse(localStorage[k]), l = s.langs.find(x => x.kind !== "verbs"); s.cur = l.id;
    [["hacer (irr.) (algo)", "machen", "Unidad 4"], ["la playa", "der Strand", "Unidad 7"]].forEach(([en, de, unit], i) => s.cards.push({ id: "ev" + i, en, de, unit, book: "¡Vamos! ¡Adelante! 1", part: "B", lang: l.id, level: 1, due: 0 }));
    l.paused = ["Unidad 7"]; localStorage[k] = JSON.stringify(s);
  });
  await page.reload(); if (await page.isVisible(".starttile")) await page.click(".starttile"); await page.waitForSelector("#verbMenu");
  const fv = (await langState(page)).cards.filter(c => c.fv).map(c => c.fv);
  ok(fv.includes("tener") && fv.includes("hacer") && !fv.includes("hacer (indefinido)"), "Verb aus den Vokabeln kommt dazu, Vergangenheit wartet");
});

await browser.close();
server.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlles in Ordnung");
process.exit(failed ? 1 : 0);
