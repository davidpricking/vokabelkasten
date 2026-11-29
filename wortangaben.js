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
// Stufe 1, Englisch:
//   Wortart wie oben (art mit "quant" für some/any/much/many, pron mit "poss" für mine/yours …, v mit "modal" für can/must …)
//   Nomen:     Sachgruppe wie oben | uncount | plonly | pl=… (unregelmäßig) | an / a (Ausnahme zum Anfangsbuchstaben: an hour, a uniform) | eigen
//   Verb:      irr (Formen aus IRREG in verbs.js, sonst past=… pp=…) | dbl (stop → stopped) | state (Zustandsverb) | modal | sth sb
//   Adjektiv:  comp=er | comp=more | comp=none (nicht steigerbar) | comp=better,best (unregelmäßig) | comp-of=good (ist selbst Steigerungsform) | adv=well (Adverb-Ausnahme)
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
    if (lang(code) === "en") {
      const w = word.replace(/^to\s+/i, "").toLowerCase(), head = w.split(/\s+/)[0] || "";
      if (!info.pos) info.pos = /^to\s/i.test(word) ? "v" : "";
      if (info.pos === "n") {
        info.count = !has("uncount"); info.mass = !info.count; info.plonly = has("plonly"); info.proper = has("eigen");
        info.plural = info.pl || (info.plonly ? w : info.mass ? "" : enPlural(w));
        info.article = has("an") ? "an" : has("a") ? "a" : /^[aeiou]/.test(w) ? "an" : "a";
      }
      if (info.pos === "v") {
        info.modal = has("modal"); info.state = has("state"); info.dbl = has("dbl");
        const irr = typeof IRREG !== "undefined" && IRREG.find(r => r[0] === head);
        info.irr = has("irr") || !!irr;
        info.base = head;
        info.pastForm = val.past ? val.past.split("/")[0] : irr ? irr[1].split("/")[0] : info.modal ? "" : enEd(head, info.dbl);
        info.ppForm = val.pp ? val.pp.split("/")[0] : irr ? irr[2].split("/")[0] : info.modal ? "" : enEd(head, info.dbl);
        info.ingForm = info.modal ? "" : enIng(head, info.dbl);
        info.compl = toks.filter(t => /^(sth|sb|to-inf|ing)$/.test(t));
      }
      if (info.pos === "adj") {
        const c = val.comp || "";
        info.gradable = c !== "none" && !val["comp-of"];
        info.compType = c.includes(",") ? "irr" : c || "";
        const f = c.includes(",") ? c.split(",") : c === "er" ? enEr(w) : c === "more" ? ["more " + w, "most " + w] : [];
        info.comparative = f[0] || ""; info.superlative = f[1] || "";
        info.adverb = val.adv || (info.compType === "irr" || !info.gradable ? "" : enLy(w));
      }
    }
    return info;
  }
  // Englische Regelformen (nur Regeln; Ausnahmen kommen aus dem Feld oder aus IRREG in verbs.js)
  const CONS = "bcdfghjklmnpqrstvwxz";
  function enPlural(w) {
    if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + "ies";
    if (/(s|x|z|ch|sh)$/.test(w)) return w + "es";
    return w + "s";
  }
  function enEd(v, dbl) {
    if (dbl) return v + v.slice(-1) + "ed";
    if (/e$/.test(v)) return v + "d";
    if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ied";
    return v + "ed";
  }
  function enIng(v, dbl) {
    if (dbl) return v + v.slice(-1) + "ing";
    if (/ie$/.test(v)) return v.slice(0, -2) + "ying";
    if (/[^e]e$/.test(v) && v !== "be") return v.slice(0, -1) + "ing";
    return v + "ing";
  }
  function enEr(a) {
    let b = a;
    if (/[^aeiou]y$/.test(a)) b = a.slice(0, -1) + "i";
    else if (/e$/.test(a)) b = a.slice(0, -1);
    else if (new RegExp("^[" + CONS + "]*[aeiou][" + CONS.replace(/[wxy]/g, "") + "]$").test(a)) b = a + a.slice(-1);
    return [b + "er", b + "est"];
  }
  function enLy(a) {
    if (/ly$/.test(a)) return "in a " + a + " way";
    if (/[^aeiou]y$/.test(a)) return a.slice(0, -1) + "ily";
    if (/[^aeiou]le$/.test(a)) return a.slice(0, -1) + "y";
    if (/ic$/.test(a)) return a + "ally";
    return a + "ly";
  }
  window.waClean = waClean;
  window.wortInfo = wortInfo;
  window.WA = { POS, GROUPS, KEYS };
})();
