// Wortangaben: Zusatzwissen pro Vokabel als kurze Kürzel, z. B. "n f menge essen" oder "v irr être pp=venu".
// Im Import steht es als eigenes Feld mit @ davor:  la ville ; die Stadt ; Beispiel ; #stadt ; @n f ort
// Auf der Karte liegt die Zeichenkette in card.wa, im Buch-Link an Stelle 9 der Zeile.
// Fehlt etwas, leitet wortInfo() ab, was geht (Artikel → Geschlecht, -er → Verbgruppe, se/s' → reflexiv + être).
// Ein Kürzel aus dem Feld schlägt immer die Ableitung. Ein fehlendes oder unbekanntes Kürzel blockiert nie den Import.
//
// Stufe 1 (Grammatik), Französisch:
//   Wortart:   n v adj adv prep pron konj art zahl expr name      (art = Begleiter, mit "poss" für mon/ton …)
//   Nomen:     m f mf | pl=… | plonly | menge (nicht zählbar: du/de la) | h-asp | eigen (Eigenname mit Artikel)
//              Sachgruppe: person tier essen ort ding fach zeit hobby körper kleidung abstrakt
//   Verb:      er ir re irr | être | refl | pp=… | Schreibung: ge ç è ll é-è
//              Ergänzung: qc qn à-qn à-qc de-qn de-qc inf à-inf de-inf
//   Adjektiv:  fem=… | pl=… | avant (steht vor dem Nomen) | inv (unveränderlich)
// Stufe 1, Englisch (vorgesehen): count uncount pl=… an (a/an-Ausnahme) state comp=better,best adv=well irr past=… pp=…
// Stufe 2 (reserviert, noch ohne Funktion): fam= syn= anti= col= reg= abi= ipa= ety= ff= ex2= img=
// Werte ohne Leerzeichen: Leerzeichen als _ schreiben, mehrere Werte mit Komma (pl=pommes_de_terre, syn=joli,beau).
(function () {
  const KEYS = ["pl", "pp", "fem", "comp", "adv", "past", "fam", "syn", "anti", "col", "reg", "abi", "ipa", "ety", "ff", "ex2", "img"];
  const POS = ["n", "v", "adj", "adv", "prep", "pron", "konj", "art", "zahl", "expr", "name"];
  const GROUPS = ["person", "tier", "essen", "ort", "ding", "fach", "zeit", "hobby", "körper", "kleidung", "abstrakt"];
  // Zeichenkette säubern: nur Kürzel aus Buchstaben, Ziffern, - und =wert; höchstens 40 Stück
  function waClean(s) {
    if (!s) return "";
    const out = [];
    String(s).replace(/^@/, "").split(/[\s@]+/).forEach(t => {
      t = t.trim(); if (!t || t.length > 80) return;
      const m = t.match(/^([\p{L}-]+)(=(.+))?$/u); if (!m) return;
      if (!out.includes(t)) out.push(t);
    });
    return out.slice(0, 40).join(" ");
  }
  function lang(code) { return String(code || "").slice(0, 2); }
  // Liest card.wa und ergänzt Ableitbares. code: Sprachcode des Kastens (fr-FR, en-GB).
  function wortInfo(card, code) {
    const toks = waClean(card && card.wa).split(" ").filter(Boolean), has = t => toks.includes(t);
    const val = {}; toks.forEach(t => { const i = t.indexOf("="); if (i > 0) val[t.slice(0, i)] = t.slice(i + 1).replace(/_/g, " "); });
    const word = String(card && card.en || "").replace(/\s*\([^)]*\)/g, "").trim();
    const info = { raw: toks.join(" "), pos: POS.find(has) || "", group: GROUPS.find(has) || "", val };
    KEYS.forEach(k => { if (val[k] !== undefined) info[k] = val[k]; });
    if (lang(code) === "fr") {
      const art = word.match(/^(une|un|les|le|la|l'|l’)(?:\s|(?<=['’])|$)/i);
      if (!info.pos) info.pos = art ? "n" : /^(se |s'|s’)/i.test(word) ? "v" : /^[a-zàâäéèêëîïôöûüç-]+(er|ir|re)$/.test(word) ? "v" : "";
      if (info.pos === "n") {
        info.gender = has("mf") ? "mf" : has("m") ? "m" : has("f") ? "f" : art && /^(le|un)$/i.test(art[1]) ? "m" : art && /^(la|une)$/i.test(art[1]) ? "f" : "";
        info.plonly = has("plonly"); info.mass = has("menge"); info.hAsp = has("h-asp"); info.proper = has("eigen");
        info.vowel = !info.hAsp && /^[aeiouyhàâäéèêëîïôöûü]/i.test(word.replace(/^(une|un|les|le|la|l'|l’)\s?/i, ""));
      }
      if (info.pos === "v") {
        info.refl = has("refl") || /^(se |s'|s’)/i.test(word);
        info.verbGroup = has("irr") ? "irr" : has("er") ? "er" : has("ir") ? "ir" : has("re") ? "re" : /er$/.test(word) && word !== "aller" ? "er" : "";
        info.etre = has("être") || info.refl;
        info.spelling = ["ge", "ç", "è", "ll", "é-è"].find(has) || "";
        info.compl = toks.filter(t => /^((à|de)-)?(qc|qn|inf)$/.test(t));
      }
      if (info.pos === "adj") { info.inv = has("inv"); info.before = has("avant"); }
    }
    return info;
  }
  window.waClean = waClean;
  window.wortInfo = wortInfo;
  window.WA = { POS, GROUPS, KEYS };
})();
