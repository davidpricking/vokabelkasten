// Französisch Klasse 6: Grammatikthemen, deren Aufgaben aus den eigenen Wörtern entstehen.
// Die Satzvorlagen hier sind selbst geschrieben. Gefüllt werden sie nur mit Wörtern, die das Kind schon
// freigeschaltet hat (nicht pausiert). Es gibt keinen eingebauten Ersatzwortschatz: Fehlen Wörter,
// bleibt das Thema gesperrt und sagt, was noch fehlt (need). Fehlen sie nur für eine Fehlerquelle, fällt nur diese weg.
// Reihenfolge der Themen wie im Lehrwerk (band ap1-N = Unité N, part = Volet), Inhalte aus dem Buch werden nicht übernommen.
//
// gen(words) bekommt [{ c: Karte, i: wortInfo(Karte) }] und liefert { bank: { Fehlerquelle: [Aufgaben] }, need: "…" }.
// Aufgaben im gewohnten Format (siehe grammar.js). Alles ohne Zufall, damit die Fragennummern stabil bleiben.
(() => {
  const F = window.GRAMMAR && window.GRAMMAR.Französisch; if (!F) return;
  const strip = s => String(s || "").replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  // Nomen aufbereiten: Artikel, Grundform, Plural, Vokal, deutsches Wort mit Artikel
  function nouns(words) {
    const out = [], seen = new Set();
    words.forEach(({ c, i }) => {
      if (i.pos !== "n" || i.proper || i.gender === "mf" || !i.gender) return;
      let w = strip(c.en); const two = w.split(" / ");
      if (two.length === 2 && /^les /.test(two[1])) w = two[0];
      if (/[\/|…]|\.\.\./.test(w)) return;
      const m = w.match(/^(?:(les|le|la|une|un)\s+|(l['’]))(.+)$/i); if (!m) return;
      m[1] = m[1] || m[2]; m[2] = m[3];
      const base = m[2].trim(); if (!base || seen.has(base)) return; seen.add(base);
      const plonly = i.plonly || /^les$/i.test(m[1]);
      const pl = plonly ? base : i.pl ? strip(i.pl).replace(/^les\s+/i, "") : /[- ]/.test(base) ? "" : /[sxz]$/.test(base) ? base : base + "s";
      const d = strip(String(c.de || "").replace(/^hier:\s*/i, "")).split(/[,;/]/)[0].trim().match(/^(der|die|das) (\S+)$/);
      out.push({ base, g: i.gender, plonly, pl, vowel: i.vowel, group: i.group, de: d ? { art: d[1], n: d[2] } : null, id: c.id });
    });
    return out.sort((a, b) => a.base.localeCompare(b.base, "fr"));
  }
  const sg = n => !n.plonly;
  // Zählbare, greifbare Nomen: nur diese kommen in Sätze mit un/une, des, mon/ma (nicht „un bleu“, „des allemands“)
  const COUNT = ["person", "tier", "ding", "ort", "essen", "kleidung", "körper"];
  const thing = n => !n.mass && COUNT.includes(n.group);
  const cons = n => sg(n) && !n.vowel;
  const art = (n, def = true) => def ? (n.vowel ? "l'" : n.g === "m" ? "le " : "la ") + n.base : (n.g === "m" ? "un " : "une ") + n.base;
  const deDiff = n => n.de && (n.de.art === "das" || (n.de.art === "der") !== (n.g === "m"));
  const dePhrase = n => n.de ? `${n.de.art} ${n.de.n}` : "";
  const mw = g => g === "m" ? "männlich" : "weiblich";
  // Höchstens k Aufgaben pro Fehlerquelle, gleichmäßig über die Liste verteilt
  const spread = (xs, k = 12) => xs.length <= k ? xs : Array.from({ length: k }, (_, j) => xs[Math.floor(j * xs.length / k)]);
  // „Noch 3 weibliche Nomen nötig“
  function need(ns, minM, minF, ok = () => true) {
    ns = ns.filter(ok);
    const m = ns.filter(n => cons(n) && n.g === "m").length, f = ns.filter(n => cons(n) && n.g === "f").length, miss = [];
    if (m < minM) miss.push(`${minM - m} ${minM - m === 1 ? "männliches" : "männliche"}`);
    if (f < minF) miss.push(`${minF - f} ${minF - f === 1 ? "weibliches" : "weibliche"}`);
    return miss.length ? `Noch ${miss.join(" und ")} Nomen aus deinen Wörtern nötig` : "";
  }
  const unitBand = (u, label) => ({ id: `ap1-${u}`, group: "Klasse 6", label });
  F.bands.unshift(unitBand(1, "Kapitel 1"), unitBand(2, "Kapitel 2"));

  const T = [];
  // ---------- le, la, l', les ----------
  T.push({ id: "fr6-defart", band: "ap1-1", part: "V1", t: "le, la, l', les", de: "Der bestimmte Artikel",
    explain: [
      "Jedes französische Nomen ist entweder **männlich** (le) oder **weiblich** (la). Ein „das“ gibt es nicht.",
      "Vor einem Vokal oder stummen h werden le und la zu **l'**: l'ami, l'école, l'hôtel. So spricht es sich flüssiger.",
      "In der Mehrzahl heißt es immer **les**, egal ob männlich oder weiblich. Das Nomen bekommt ein **-s**, das man nicht hört: les amis.",
      "Lerne jedes Nomen gleich **mit Artikel**, dann musst du später nie raten."
    ],
    vgl: [
      "Im Deutschen gibt es drei Artikel (der, die, das), im Französischen nur zwei. Alles, was im Deutschen „das“ ist, wird auf Französisch le oder la.",
      "Das Geschlecht passt oft **nicht** zum Deutschen: **der** Mond = **la** lune, **die** Sonne = **le** soleil. Typischer Fehler: ~~le lune~~, weil man an „der Mond“ denkt."
    ],
    aus: ["Bei einem **h aspiré** bleibt le/la stehen: **le** hip-hop, **le** héros. Das steht dann extra bei der Vokabel."],
    ex: [["**la** lune et **le** soleil", "der Mond und die Sonne"], ["**l'**ami et **l'**école", "der Freund und die Schule"], ["**les** amis", "die Freunde"]],
    cats: {
      anders: { n: "Anders als im Deutschen", tip: "Nicht vom deutschen Artikel ausgehen: Lerne das Nomen mit **le** oder **la**." },
      genus: { n: "le oder la", tip: "Männlich → **le**, weiblich → **la**." },
      vokal: { n: "l' vor Vokal", tip: "Vor a, e, i, o, u und stummem h wird le/la zu **l'**." },
      plural: { n: "les in der Mehrzahl", tip: "Mehrzahl: immer **les**, und das Nomen bekommt ein stummes **-s**." }
    },
    gen(words) {
      const ns = nouns(words), bank = { anders: [], genus: [], vokal: [], plural: [] }, miss = need(ns, 4, 4);
      if (miss) return { need: miss };
      ns.filter(cons).forEach(n => {
        const k = deDiff(n) ? "anders" : "genus", other = (n.g === "m" ? "la " : "le ") + n.base;
        bank[k].push(["pick", n.de ? `„${dePhrase(n)}“ heißt:` : `Voilà ___ !`, [art(n), other],
          `${n.base} ist ${mw(n.g)}: **${art(n)}**${n.de && deDiff(n) ? `, obwohl es auf Deutsch „${n.de.art}“ heißt` : ""}.`]);
      });
      ns.filter(n => sg(n) && n.vowel).forEach(n => bank.vokal.push(["pick", n.de ? `„${dePhrase(n)}“ heißt:` : "Voilà ___ !", [art(n), "le " + n.base, "la " + n.base], `${n.base} fängt mit einem Vokal an: **l'${n.base}**.`]));
      ns.filter(n => sg(n) && thing(n) && n.pl && n.pl !== n.base).forEach(n => bank.plural.push(["pick", `Voilà ___ ! (${art(n)}, Mehrzahl)`, ["les " + n.pl, "les " + n.base, (n.vowel ? "l'" : n.g === "m" ? "le " : "la ") + n.pl],
        `Mehrzahl: **les ${n.pl}**. Das -s hört man nicht, aber man schreibt es.`]));
      Object.keys(bank).forEach(k => { bank[k] = spread(bank[k]); if (!bank[k].length) delete bank[k]; });
      if (bank.genus && bank.anders && bank.anders.length < 2) { bank.genus.push(...bank.anders); delete bank.anders; }
      return { bank };
    } });

  // ---------- un, une, des ----------
  T.push({ id: "fr6-indefart", band: "ap1-1", part: "V3", t: "un, une, des", de: "Der unbestimmte Artikel",
    explain: [
      "**un** steht vor männlichen Nomen, **une** vor weiblichen: un parc, une rue.",
      "In der Mehrzahl heißt es **des**: des parcs, des rues. Das Nomen bekommt wieder ein stummes -s.",
      "Vor Vokal ändert sich nichts. Man bindet nur beim Sprechen: un‿ami, des‿amis."
    ],
    vgl: [
      "Im Deutschen fällt der Artikel in der Mehrzahl einfach weg: „ein Park“ → „Parks“. Im Französischen steht dann **des**: un parc → **des** parcs.",
      "Typischer Fehler: ~~Il y a parcs.~~ Richtig: Il y a **des** parcs. Ein französisches Nomen steht fast nie ganz ohne Begleiter."
    ],
    aus: ["une hat ein **e** am Ende, das man mitspricht („ün“), un nicht („öñ“)."],
    ex: [["Il y a **un** parc et **une** rue.", "Es gibt einen Park und eine Straße."], ["Il y a **des** parcs.", "Es gibt Parks."]],
    cats: {
      genus: { n: "un oder une", tip: "Männlich → **un**, weiblich → **une**. Am le/la der Vokabel siehst du es." },
      anders: { n: "Anders als im Deutschen", tip: "„ein“ oder „eine“ im Deutschen hilft nicht: Schau, ob das Nomen **le** oder **la** hat." },
      des: { n: "des in der Mehrzahl", tip: "Mehrere, nicht genauer bestimmt: **des**. Im Deutschen steht hier gar kein Artikel." }
    },
    gen(words) {
      const ns = nouns(words).filter(thing), bank = { genus: [], anders: [], des: [] }, miss = need(ns, 4, 4);
      if (miss) return { need: miss };
      ns.filter(sg).forEach(n => {
        const k = deDiff(n) ? "anders" : "genus";
        bank[k].push(["pick", "Il y a ___.", [art(n, false), (n.g === "m" ? "une " : "un ") + n.base], `${n.base} ist ${mw(n.g)} (**${art(n)}**), also **${art(n, false)}**.`]);
      });
      ns.filter(n => n.pl && (n.plonly || n.pl !== n.base)).forEach(n => bank.des.push(["pick", `Il y a ___. (${n.base}, mehrere)`, ["des " + n.pl, n.pl, (n.g === "m" ? "un " : "une ") + n.pl],
        `Mehrere: **des ${n.pl}**. Auf Deutsch steht hier kein Artikel, auf Französisch schon.`]));
      Object.keys(bank).forEach(k => { bank[k] = spread(bank[k]); if (!bank[k].length) delete bank[k]; });
      if (bank.genus && bank.anders && bank.anders.length < 2) { bank.genus.push(...bank.anders); delete bank.anders; }
      return { bank };
    } });

  // ---------- mon, ton, son ----------
  const POSS = { 1: ["mon", "ma", "mes", "mein"], 2: ["ton", "ta", "tes", "dein"], 3: ["son", "sa", "ses", "sein/ihr"] };
  T.push({ id: "fr6-poss", band: "ap1-2", part: "V2", t: "mon, ma, mes", de: "Die Possessivbegleiter (mein, dein, sein/ihr)",
    explain: [
      "mein = **mon** (männlich), **ma** (weiblich), **mes** (Mehrzahl). Genauso: ton/ta/tes (dein), son/sa/ses (sein **und** ihr).",
      "Wichtig: Es kommt auf das **Ding** an, das jemandem gehört, nicht auf die Person. le vélo → **son** vélo, egal ob es Toms oder Lisas Fahrrad ist."
    ],
    vgl: [
      "Im Deutschen richtet sich „sein“ oder „ihr“ nach dem **Besitzer**: Tom → **sein** Rad, Lisa → **ihr** Rad.",
      "Im Französischen richtet sich son/sa nach dem **Ding**: le vélo → **son** vélo, für Tom **und** für Lisa. la maison → **sa** maison, für beide. Typischer Fehler: ~~Lisa et sa vélo~~ (weil Lisa ein Mädchen ist)."
    ],
    aus: ["Vor Vokal steht **mon/ton/son**, auch wenn das Wort weiblich ist: **mon** école, **son** amie. ~~ma amie~~ klingt holprig."],
    ex: [["Tom et **sa** maison", "Tom und sein Haus"], ["Lisa et **son** vélo", "Lisa und ihr Fahrrad"], ["**mon** amie", "meine Freundin"]],
    cats: {
      ding: { n: "Nach dem Ding richten", tip: "le-Wort → **mon/ton/son**, la-Wort → **ma/ta/sa**." },
      sonsa: { n: "son/sa = sein und ihr", tip: "Nicht auf die Person schauen, sondern auf das Ding: le … → **son**, la … → **sa**." },
      vokal: { n: "mon vor Vokal", tip: "Vor Vokal immer **mon/ton/son**, auch bei weiblichen Wörtern." },
      plural: { n: "mes, tes, ses", tip: "Mehrzahl: **mes, tes, ses**, für männlich und weiblich gleich." }
    },
    gen(words) {
      const ns = nouns(words).filter(thing), bank = { ding: [], sonsa: [], vokal: [], plural: [] }, miss = need(ns, 3, 3);
      if (miss) return { need: miss };
      const cs = ns.filter(cons);
      cs.forEach((n, j) => {
        const p = POSS[1 + (j % 2)], r = n.g === "m" ? p[0] : p[1];
        bank.ding.push(["pick", `C'est ___ ${n.base}. (${p[3]})`, [r, n.g === "m" ? p[1] : p[0], p[2]], `${art(n)} ist ${mw(n.g)}: **${r} ${n.base}**.`]);
        const who = n.g === "m" ? "Lisa" : "Tom", r3 = n.g === "m" ? "son" : "sa";
        bank.sonsa.push(["pick", `${who} et ___ ${n.base}`, [r3, n.g === "m" ? "sa" : "son"], `Es kommt auf ${art(n)} an, nicht auf ${who}: **${r3} ${n.base}**.`]);
      });
      ns.filter(n => sg(n) && n.vowel).forEach((n, j) => { const p = POSS[1 + (j % 3)];
        bank.vokal.push(["pick", `C'est ___ ${n.base}. (${p[3]})`, [p[0], p[1], p[2]], `${n.base} fängt mit Vokal an: **${p[0]} ${n.base}**${n.g === "f" ? ", obwohl es weiblich ist" : ""}.`]); });
      ns.filter(n => n.pl && (n.plonly || n.pl !== n.base)).forEach((n, j) => { const p = POSS[1 + (j % 3)];
        bank.plural.push(["pick", `Ce sont ___ ${n.pl}. (${p[3]})`, [p[2], n.g === "m" || n.vowel ? p[0] : p[1]], `Mehrzahl: **${p[2]} ${n.pl}**.`]); });
      Object.keys(bank).forEach(k => { bank[k] = spread(bank[k]); if (!bank[k].length) delete bank[k]; });
      return { bank };
    } });

  // ---------- Fragen ----------
  T.push({ id: "fr6-qint", band: "ap1-1", part: "V1", t: "Fragen mit der Stimme", de: "Intonationsfrage und où",
    explain: [
      "Die einfachste Frage: Du sagst einen ganz normalen Satz und gehst mit der **Stimme hoch**. C'est un parc. → C'est un parc **?**",
      "Mit **où** (wo) fragst du nach dem Ort: **Où** est la gare ? Im Alltag steht où auch oft am Ende: Tu habites **où** ?",
      "Vor dem Fragezeichen steht im Französischen ein **Leerzeichen**: C'est un parc ?"
    ],
    vgl: [
      "Im Deutschen stellst du das Verb nach vorn: Du **bist** … → **Bist** du …? Im Französischen bleibt bei der Intonationsfrage alles, wie es ist.",
      "Typischer Fehler: ~~Est c'est un parc ?~~ Richtig: **C'est** un parc ?"
    ],
    ex: [["C'est un parc ?", "Ist das ein Park?"], ["Où est la gare ?", "Wo ist der Bahnhof?"]],
    cats: {
      stimme: { n: "Satz bleibt gleich", tip: "Bei der Intonationsfrage nichts umstellen, nur die **Stimme** hebt die Frage." },
      ou: { n: "Fragen mit où", tip: "**Où est** + Ort: Où est la gare ?" }
    },
    gen(words) {
      const ns = nouns(words).filter(n => sg(n) && thing(n)), bank = { stimme: [], ou: [] };
      if (ns.length < 4) return { need: `Noch ${4 - ns.length} Nomen aus deinen Wörtern nötig` };
      ns.filter(n => n.de).forEach(n => bank.stimme.push(["pick", `„Ist das ${(n.de.art === "die" ? "eine " : "ein ") + n.de.n}?“ heißt:`,
        [`C'est ${art(n, false)} ?`, `Est c'est ${art(n, false)} ?`, `C'est ${art(n, false)}.`], `Satz wie immer, nur mit **?** und Stimme hoch: **C'est ${art(n, false)} ?**`]));
      ns.filter(n => n.group === "ort" || n.group === "ding").forEach(n => bank.ou.push(["order", `Où est ${art(n)} ?`, `Zuerst **où**, dann **est**, dann der Ort.`]));
      Object.keys(bank).forEach(k => { bank[k] = spread(bank[k], 8); if (!bank[k].length) delete bank[k]; });
      return { bank };
    } });
  T.push({ id: "fr6-qestce", band: "ap1-2", part: "V3", t: "Fragen mit est-ce que", de: "est-ce que + normaler Satz",
    explain: [
      "**Est-ce que** macht aus jedem Satz eine Ja/Nein-Frage. Du setzt es einfach **vor** den normalen Satz: C'est un parc. → **Est-ce que** c'est un parc ?",
      "Nach est-ce que bleibt alles, wie es ist. Nichts umstellen!",
      "Vor einem Vokal wird es zu **est-ce qu'**: **Est-ce qu'il** y a un parc ?"
    ],
    vgl: ["Im Deutschen stellst du um (Gibt es …?). Mit est-ce que nie umstellen: ~~Est-ce que y a-t-il …~~ Richtig: **Est-ce qu'il y a** un parc ?"],
    ex: [["**Est-ce que** c'est un parc ?", "Ist das ein Park?"], ["**Est-ce qu'il** y a une gare ?", "Gibt es einen Bahnhof?"]],
    cats: {
      vorne: { n: "est-ce que + normaler Satz", tip: "**Est-ce que** vorn, danach der Satz in normaler Reihenfolge." },
      elision: { n: "est-ce qu' vor Vokal", tip: "Vor il, elle, on: **est-ce qu'**." }
    },
    gen(words) {
      const ns = nouns(words).filter(n => sg(n) && thing(n)), bank = { vorne: [], elision: [] };
      if (ns.length < 4) return { need: `Noch ${4 - ns.length} Nomen aus deinen Wörtern nötig` };
      ns.forEach(n => {
        bank.vorne.push(["pick", "Wie fragst du mit est-ce que?", [`Est-ce que c'est ${art(n, false)} ?`, `Est-ce que est ${art(n, false)} ?`, `C'est est-ce que ${art(n, false)} ?`], `**Est-ce que** + normaler Satz (c'est …).`]);
        if (n.de && n.group !== "person") bank.elision.push(["pick", `„Gibt es ${(n.de.art === "die" ? "eine " : "einen ").replace("einen ", n.de.art === "das" ? "ein " : "einen ")}${n.de.n}?“ heißt:`,
          [`Est-ce qu'il y a ${art(n, false)} ?`, `Est-ce que il y a ${art(n, false)} ?`, `Est-ce il y a ${art(n, false)} ?`], `Vor **il** wird que zu **qu'**: **Est-ce qu'il y a** …`]);
      });
      Object.keys(bank).forEach(k => { bank[k] = spread(bank[k], 8); if (!bank[k].length) delete bank[k]; });
      return { bank };
    } });
  T.push({ id: "fr6-qqui", band: "ap1-2", part: "V3", t: "qui und qu'est-ce que", de: "Wer? und Was?",
    explain: [
      "Nach einer **Person** fragst du mit **qui** (wer): **Qui est-ce ?** – C'est mon frère.",
      "Nach einer **Sache** fragst du mit **qu'est-ce que** (was): **Qu'est-ce que c'est ?** – C'est un livre."
    ],
    vgl: ["Achtung, falscher Freund: **qui** sieht aus wie „wie“, heißt aber **wer**. Typischer Fehler: ~~Qui est-ce ? – C'est un livre.~~"],
    ex: [["**Qui** est-ce ? – C'est ma tante.", "Wer ist das? – Das ist meine Tante."], ["**Qu'est-ce que** c'est ? – C'est une table.", "Was ist das? – Das ist ein Tisch."]],
    cats: {
      person: { n: "qui für Personen", tip: "Person → **Qui est-ce ?**" },
      sache: { n: "qu'est-ce que für Sachen", tip: "Sache → **Qu'est-ce que c'est ?**" }
    },
    gen(words) {
      const ns = nouns(words).filter(n => sg(n) && thing(n)), ps = ns.filter(n => n.group === "person"), ds = ns.filter(n => n.group === "ding");
      const miss = [ps.length < 2 && `${2 - ps.length} Personen`, ds.length < 2 && `${2 - ds.length} Dinge`].filter(Boolean);
      if (miss.length) return { need: `Noch ${miss.join(" und ")} aus deinen Wörtern nötig` };
      const bank = { person: [], sache: [] }, Q = ["Qui est-ce ?", "Qu'est-ce que c'est ?"];
      ps.forEach(n => bank.person.push(["pick", `___ – C'est ${art(n, false)}.`, Q, `${art(n, false)} ist eine Person: **Qui est-ce ?**`]));
      ds.forEach(n => bank.sache.push(["pick", `___ – C'est ${art(n, false)}.`, [Q[1], Q[0]], `${art(n, false)} ist eine Sache: **Qu'est-ce que c'est ?**`]));
      Object.keys(bank).forEach(k => bank[k] = spread(bank[k], 8));
      return { bank };
    } });
  const rank = t => `${t.band}|${t.part}`;
  F.topics.unshift(...T.map((t, i) => [t, i]).sort((a, b) => rank(a[0]).localeCompare(rank(b[0])) || a[1] - b[1]).map(x => x[0]));
})();
