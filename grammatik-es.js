// Spanisch, 1. Lernjahr: Grammatikteile, die zu jedem Schulbuch passen.
// Alle Sätze, Erklärungen und Aufgaben sind selbst geschrieben, aus Büchern wird nichts übernommen.
// Aufbau der Themen und Aufgaben: siehe Kopf von grammar.js.
//
// So passt die Datei zu mehreren Büchern:
//   groups  = Ordnung nach Thema. Sie gilt, wenn kein Buch gewählt ist.
//   topics  = kleine Teile. Sie kennen kein Buch, nur ihre Gruppe (grp). Ihre id bleibt für immer gleich, daran hängt der Lernstand.
//   books   = je Buch nur die Reihenfolge: welche Unidad bringt welche Teile. Ein neues Buch braucht nur einen neuen Eintrag hier.
//             units: [Nummer, Name der Unidad, "id id"] oder [Nummer, Name, { Abschnitt: "id id" }]
// app.js (gBuch) baut daraus die Bänder und sortiert die Themen, wenn das Kind sein Buch wählt.
(() => {
  if (!window.GRAMMAR) return;
  const P = (satz, wahl, warum) => ["pick", satz, wahl, warum], G = (satz, loesung, warum) => ["gap", satz, loesung, warum], O = (satz, warum) => ["order", satz, warum];

  const groups = [
    ["aussprache", "Aussprache und Schreibung"], ["nomen", "Nomen und Begleiter"], ["adjektiv", "Adjektive"], ["ser", "ser, estar, hay"],
    ["fragen", "Fragen und Verneinen"], ["satz", "Sätze bauen"], ["praesens", "Präsens"], ["verbindung", "Verbverbindungen und Verbpaare"],
    ["objekt", "Gefallen und Objekte"], ["imperativ", "Imperativ"], ["indefinido", "Vergangenheit (indefinido)"], ["zahl", "Zahlen und Zeit"]
  ];

  const topics = [
    // ---------- Aussprache und Schreibung ----------
    { id: "es_alphabet", grp: "aussprache", t: "El alfabeto", de: "Buchstabieren",
      explain: ["Die meisten Buchstaben heißen fast wie im Deutschen. Diese heißen anders: **h** = hache, **j** = jota, **ñ** = eñe, **y** = ye, **z** = zeta, **v** = uve, **w** = uve doble, **x** = equis, **q** = cu.",
        "Das **ñ** ist ein eigener Buchstabe. Im Wörterbuch steht es nach dem n.",
        "So fragst du nach der Schreibweise: **¿Cómo se escribe?**"],
      ex: [["¿Cómo se escribe tu nombre?", "Wie schreibt man deinen Namen?"], ["Se escribe con **hache**.", "Man schreibt es mit h."], ["**eñe, o, eñe, o**", "ñ, o, ñ, o"]],
      tasks: [
        P("Wie heißt der Buchstabe j?", ["jota", "ye", "ge"], "j = jota."),
        P("Wie heißt der Buchstabe h?", ["hache", "ache de", "cu"], "h = hache. Man schreibt ihn, spricht ihn aber nicht."),
        P("Wie heißt der Buchstabe z?", ["zeta", "equis", "ese"], "z = zeta."),
        P("Wie heißt der Buchstabe v?", ["uve", "efe", "be"], "v = uve. efe ist das f, be ist das b."),
        P("Welches Wort ist das? ce, a, ese, a", ["casa", "caza", "cosa"], "ce = c, ese = s. Mit zeta wäre es caza."),
        P("Welches Wort ist das? ene, i, eñe, o", ["niño", "nino", "ñino"], "ene = n, eñe = ñ."),
        P("Welches Wort ist das? hache, o, ele, a", ["hola", "jola", "ola"], "hache = h, ele = l."),
        P("Welches Wort ist das? jota, u, e, ge, o", ["juego", "guego", "yuego"], "jota = j, ge = g."),
        P("Wo steht das ñ im Alphabet? eme, ene, ___, o", ["eñe", "ele", "equis"], "ñ steht direkt nach dem n."),
        O("¿Cómo se escribe tu nombre?", "¿Cómo se escribe …? = Wie schreibt man …?")
      ] },
    { id: "es_ausspr_c_z_qu", grp: "aussprache", t: "casa, cena, queso", de: "c, z und qu aussprechen",
      explain: ["**c** vor a, o, u klingt wie **k**: casa, cosa, cuatro.", "**c** vor e, i und jedes **z** klingen in Spanien wie das englische **th**: cena, cine, zapato. In Lateinamerika spricht man ein **s**.",
        "**qu** steht nur vor e und i und klingt wie **k**. Das u hört man nicht: queso, aquí."],
      vgl: ["Im Deutschen sprichst du qu wie „kw“ (Quelle). Im Spanischen ist es nur ein **k**: queso klingt wie „keso“."],
      ex: [["**ca**sa, **co**sa, **cu**atro", "Haus, Sache, vier"], ["**ce**na, **ci**ne, **za**pato", "Abendessen, Kino, Schuh"], ["**que**so, a**quí**", "Käse, hier"]],
      tasks: [
        P("Welches Wort fängt mit einem k-Laut an?", ["casa", "cena", "cine"], "c vor a klingt wie k."),
        P("Welches Wort fängt mit einem k-Laut an?", ["queso", "zapato", "cinco"], "qu klingt wie k, das u ist stumm."),
        P("Welches Wort fängt nicht mit einem k-Laut an?", ["cinco", "cuatro", "quince"], "c vor i klingt wie das englische th."),
        P("Welches Wort hat vorne denselben Laut wie zapato?", ["cena", "casa", "queso"], "z und c vor e klingen gleich."),
        P("Welches Wort hat vorne denselben Laut wie cosa?", ["quién", "cero", "zumo"], "qu und c vor o klingen beide wie k."),
        P("Schreib den k-Laut richtig: ___eso (Käse)", ["qu", "c", "k"], "k-Laut vor e: qu."),
        P("Schreib den k-Laut richtig: ___asa (Haus)", ["c", "qu", "k"], "k-Laut vor a: c."),
        P("Schreib den k-Laut richtig: a___í (hier)", ["qu", "c", "k"], "k-Laut vor i: qu."),
        P("Mehrzahl von lápiz: los lápi___es", ["c", "z", "qu"], "Vor e schreibt man c statt z. Der Laut bleibt gleich."),
        P("Bei welchem Wort hört man das u nicht?", ["queso", "cuatro", "cuando"], "In que und qui ist das u stumm.")
      ] },
    { id: "es_ausspr_g_j", grp: "aussprache", t: "gato, gente, guitarra", de: "g, j und gue/gui aussprechen",
      explain: ["**g** vor a, o, u klingt wie das deutsche **g**: gato, gol, gusto.", "**g** vor e, i und jedes **j** klingen wie **ch** in „Bach“: gente, Jorge, jamón.",
        "Soll vor e oder i ein **g** zu hören sein, schreibt man **gu**. Das u ist stumm: guitarra, Miguel."],
      vgl: ["Das spanische **j** klingt nie wie das deutsche j in „ja“. Typischer Fehler: Juan mit deutschem j sprechen."],
      ex: [["**ga**to, a**go**sto", "Katze, August"], ["**ge**nte, **ja**món", "Leute, Schinken"], ["**gui**tarra, hambur**gue**sa", "Gitarre, Hamburger"]],
      tasks: [
        P("Welches Wort fängt wie das deutsche „g“ an?", ["gato", "gente", "jamón"], "g vor a klingt wie das deutsche g."),
        P("Welches Wort fängt wie das deutsche „g“ an?", ["guitarra", "girasol", "jirafa"], "gui: Das u ist stumm, das g klingt wie im Deutschen."),
        P("Welches Wort fängt mit dem ch-Laut aus „Bach“ an?", ["gente", "gusto", "guerra"], "g vor e klingt wie ch in Bach."),
        P("Welches Wort hat vorne denselben Laut wie jamón?", ["gente", "gato", "guitarra"], "j und g vor e klingen gleich."),
        P("Welches Wort fängt nicht mit dem ch-Laut an?", ["gol", "Jorge", "julio"], "g vor o klingt wie das deutsche g."),
        P("Schreib den g-Laut richtig: ___itarra (Gitarre)", ["gu", "g", "j"], "g-Laut vor i: gu."),
        P("Schreib den g-Laut richtig: ___ato (Katze)", ["g", "gu", "j"], "g-Laut vor a: g."),
        P("Schreib den g-Laut richtig: hambur___esa (Hamburger)", ["gu", "g", "j"], "g-Laut vor e: gu."),
        P("Bei welchem Wort hört man das u nicht?", ["guitarra", "gusto", "agua"], "In gue und gui ist das u stumm."),
        P("Welche zwei Laute stecken in Jorge?", ["zweimal ch wie in Bach", "erst j wie in ja, dann g", "erst ch, dann g wie in Garten"], "j ist immer ch, und g vor e auch.")
      ] },
    { id: "es_ausspr_b_v", grp: "aussprache", t: "b = v", de: "b und v klingen gleich",
      explain: ["**b** und **v** klingen im Spanischen **gleich**. Am Wortanfang nach einer Pause klingen sie wie ein deutsches **b**: bueno, vamos.", "Zwischen Vokalen sind beide ganz weich, die Lippen berühren sich kaum: Cuba, uva.",
        "Darum musst du beim Lernen auf die **Schreibung** achten. Hören kannst du den Unterschied nicht."],
      vgl: ["Im Deutschen klingt v wie f (Vater) oder w (Vase). Im Spanischen **nie**: vamos klingt vorne wie „bamos“."],
      ex: [["**v**amos, **b**ueno", "los geht's, gut"], ["**v**i**v**ir, **b**e**b**er", "wohnen, trinken"]],
      tasks: [
        P("Wie klingt das v in vamos?", ["wie b", "wie f", "wie w"], "Am Wortanfang klingt v wie b."),
        P("Welches Wort fängt genauso an wie vino?", ["bien", "fin", "gol"], "v und b klingen gleich."),
        P("Welche zwei Wörter klingen genau gleich?", ["vaca und baca", "vino und fino", "beso und peso"], "b und v klingen gleich."),
        P("Welches Wort ist richtig geschrieben? (wohnen, leben)", ["vivir", "bivir", "vibir"], "vivir hat zweimal v."),
        P("Welches Wort ist richtig geschrieben? (trinken)", ["beber", "bever", "veber"], "beber hat zweimal b."),
        P("Welches Wort ist richtig geschrieben? (zwanzig)", ["veinte", "beinte", "feinte"], "veinte mit v."),
        P("Welches Wort ist richtig geschrieben? (gut)", ["bueno", "vueno", "wueno"], "bueno mit b."),
        P("Welches Wort ist richtig geschrieben? (sprechen)", ["hablar", "havlar", "hawlar"], "hablar mit b."),
        P("Welches Wort ist richtig geschrieben? (neun)", ["nueve", "nuebe", "nuewe"], "nueve mit v."),
        P("Welches Wort ist richtig geschrieben? (arbeiten)", ["trabajar", "travajar", "trawajar"], "trabajar mit b.")
      ] },
    { id: "es_ausspr_h_ll_n", grp: "aussprache", t: "hola, llave, niño", de: "h, ch, ll, ñ, r und rr aussprechen",
      explain: ["**h** ist immer **stumm**: hola klingt wie „ola“.", "**ch** klingt wie **tsch**: chico.", "**ll** klingt wie das deutsche **j** in „ja“: me llamo.", "**ñ** klingt wie **nj**: España.",
        "**r** wird mit der Zunge gerollt: zwischen Vokalen kurz (pero), am Wortanfang und bei **rr** lang (rojo, perro)."],
      ex: [["**h**ola, **ch**ico", "hallo, Junge"], ["me **ll**amo, Espa**ñ**a", "ich heiße, Spanien"], ["pe**r**o, pe**rr**o", "aber, Hund"]],
      tasks: [
        P("Welchen Buchstaben hört man in hola nicht?", ["h", "l", "a"], "Das h ist immer stumm."),
        P("Wie klingt ch in chico?", ["wie tsch", "wie ch in Bach", "wie sch"], "ch = tsch."),
        P("Wie klingt ll in me llamo?", ["wie j in ja", "wie ein langes l", "wie tsch"], "ll klingt wie das deutsche j."),
        P("Wie klingt ñ in España?", ["wie nj", "wie n", "wie ng"], "ñ = nj."),
        P("Welches Wort hat ein lang gerolltes r?", ["perro", "pero", "cara"], "rr wird lang gerollt."),
        P("Welches Wort hat ein lang gerolltes r?", ["rojo", "caro", "hora"], "Am Wortanfang wird auch ein einzelnes r lang gerollt."),
        P("Mein Hund ist klein. Mi ___ es pequeño.", ["perro", "pero", "pelo"], "perro = Hund, pero = aber, pelo = Haar."),
        P("Er ist klein, aber stark. Es pequeño ___ fuerte.", ["pero", "perro", "pera"], "pero = aber."),
        P("Welches Wort ist richtig geschrieben? (heute)", ["hoy", "oy", "joy"], "Das h hört man nicht, aber man schreibt es."),
        P("Welches Wort ist richtig geschrieben? (Junge, Kind)", ["niño", "ninjo", "nino"], "Der nj-Laut wird ñ geschrieben.")
      ] },
    { id: "es_betonung", grp: "aussprache", t: "La sílaba tónica", de: "Welche Silbe ist betont, wann steht ein Akzent?",
      explain: ["Endet ein Wort auf **Vokal, -n oder -s**, ist die **vorletzte** Silbe betont: **ca**sa, **ha**blan, a**mi**gos.", "Endet es auf einen **anderen Konsonanten**, ist die **letzte** Silbe betont: ha**blar**, espa**ñol**, ciu**dad**.",
        "Ist es anders, zeigt ein **Akzent** die betonte Silbe: ca**fé**, **lá**piz, avi**ón**."],
      vgl: ["Im Deutschen musst du die Betonung einfach wissen. Im Spanischen kannst du sie an jedem geschriebenen Wort **ablesen**."],
      ex: [["**ca**sa, a**mi**gos", "vorletzte Silbe"], ["ha**blar**, espa**ñol**", "letzte Silbe"], ["ca**fé**, **lá**piz", "Der Akzent zeigt die Silbe."]],
      tasks: [
        P("Welche Silbe ist betont: amigo?", ["mi", "a", "go"], "Endet auf Vokal: vorletzte Silbe."),
        P("Welche Silbe ist betont: hablar?", ["blar", "ha"], "Endet auf -r: letzte Silbe."),
        P("Welche Silbe ist betont: hablan?", ["ha", "blan"], "Endet auf -n: vorletzte Silbe."),
        P("Welche Silbe ist betont: ciudad?", ["dad", "ciu"], "Endet auf -d: letzte Silbe."),
        P("Welche Silbe ist betont: teléfono?", ["lé", "te", "fo", "no"], "Der Akzent zeigt die betonte Silbe."),
        P("Welche Silbe ist betont: profesor?", ["sor", "pro", "fe"], "Endet auf -r: letzte Silbe."),
        P("Welche Silbe ist betont: ventana?", ["ta", "ven", "na"], "Endet auf Vokal: vorletzte Silbe."),
        P("Man betont die letzte Silbe. Wie schreibt man es? (Kaffee)", ["café", "cafe", "cáfe"], "Endet auf Vokal, ist aber hinten betont: Akzent auf dem é."),
        P("Man betont die letzte Silbe. Wie schreibt man es? (Flugzeug)", ["avión", "avion", "ávion"], "Endet auf -n, ist aber hinten betont: Akzent auf dem ó."),
        P("Warum hat español keinen Akzent?", ["endet auf -l, letzte Silbe betont: Regel", "Das Wort ist zu kurz.", "Wegen des ñ."], "Akzente stehen nur, wenn die Betonung von der Regel abweicht.")
      ] },
    { id: "es_akzent_sinn", grp: "aussprache", t: "tú o tu, sí o si", de: "Der Akzent ändert die Bedeutung",
      explain: ["Manche Wörter klingen gleich, und nur der **Akzent** unterscheidet sie: **tú** (du) / **tu** (dein), **él** (er) / **el** (der), **sí** (ja) / **si** (wenn, falls), **mí** (mir, mich) / **mi** (mein).",
        "Fragewörter haben einen Akzent: **qué** (was) / **que** (dass, der, die, das), **dónde** (wo?) / **donde** (wo im Nebensatz).",
        "Bei Verben ändert der Akzent Person und Zeit: **hablo** = ich spreche, **habló** = er oder sie sprach."],
      ex: [["**Tú** buscas **tu** libro.", "Du suchst dein Buch."], ["**Él** es **el** profesor.", "Er ist der Lehrer."], ["Hoy **hablo** yo, ayer **habló** Ana.", "Heute spreche ich, gestern sprach Ana."]],
      tasks: [
        P("¿Cómo se llama ___ hermano? (dein)", ["tu", "tú"], "tu ohne Akzent = dein."), P("Yo soy de Berlín, ¿y ___? (du)", ["tú", "tu"], "tú mit Akzent = du."), P("___ es mi amigo. (er)", ["Él", "El"], "él mit Akzent = er."),
        P("___, soy de aquí. (ja)", ["Sí", "Si"], "sí mit Akzent = ja."), P("___ tienes tiempo, vamos al cine. (wenn)", ["Si", "Sí"], "si ohne Akzent = wenn, falls."), P("Este regalo es para ___. (mich)", ["mí", "mi"], "mí mit Akzent = mir, mich."),
        P("¿___ haces? (was)", ["Qué", "Que"], "Fragewörter haben einen Akzent."), P("Ayer Ana ___ con su abuela. (sprach)", ["habló", "hablo"], "habló = sie sprach, hablo = ich spreche."), P("Ahora yo ___ con mi madre. (spreche)", ["hablo", "habló"], "hablo = ich spreche."),
        P("Ayer yo ___ un libro. (kaufte)", ["compré", "compre"], "compré = ich kaufte, der Akzent zeigt die Vergangenheit.")
      ] },
    { id: "es_zeichen", grp: "aussprache", t: "¿…? y ¡…!", de: "Satzzeichen und Kleinschreibung",
      explain: ["Fragen und Ausrufe haben **zwei** Zeichen: umgedreht am Anfang, normal am Ende: **¿**Qué tal**?** **¡**Hola**!**", "Das umgedrehte Zeichen steht dort, wo die Frage **anfängt**, auch mitten im Satz: Y tú, **¿**cómo te llamas**?**",
        "Groß schreibt man nur den **Satzanfang** und **Eigennamen** (Ana, Madrid, España). Nomen, Sprachen, Wochentage und Monate schreibt man **klein**."],
      vgl: ["Im Deutschen schreiben wir alle Nomen groß. Im Spanischen: la **c**asa, el **l**unes, el **e**spañol."],
      ex: [["**¿**Cómo te llamas**?**", "Wie heißt du?"], ["Ana es de **M**adrid y habla **e**spañol.", "Ana ist aus Madrid und spricht Spanisch."]],
      tasks: [
        P("Was ist richtig?", ["¿Qué tal?", "Qué tal?", "?Qué tal¿"], "Vorne umgedreht, hinten normal."),
        P("Was ist richtig?", ["¡Hola!", "Hola!", "!Hola¡"], "Auch Ausrufe haben zwei Zeichen."),
        P("Was ist richtig?", ["Hola, ¿cómo estás?", "¿Hola, cómo estás", "Hola, cómo estás?"], "Das ¿ steht dort, wo die Frage anfängt."),
        P("Was ist richtig?", ["Hablo español.", "Hablo Español."], "Sprachen schreibt man klein."),
        P("Was ist richtig?", ["Es de España.", "Es de españa."], "Ländernamen sind Eigennamen: groß."),
        P("Was ist richtig?", ["La casa es grande.", "La Casa es grande."], "Nomen schreibt man klein."),
        P("Was ist richtig?", ["Hoy es lunes.", "Hoy es Lunes."], "Wochentage schreibt man klein."),
        P("Was ist richtig?", ["Me llamo Pablo.", "Me llamo pablo."], "Namen schreibt man groß."),
        P("___Dónde está Ana?", ["¿", "?", "¡"], "Vor der Frage steht das umgedrehte Fragezeichen."),
        P("Was ist richtig?", ["Mi amiga es alemana.", "Mi amiga es Alemana.", "Mi Amiga es alemana."], "Nomen und Adjektive der Herkunft schreibt man klein.")
      ] },

    // ---------- Nomen und Begleiter ----------
    { id: "es_genus", grp: "nomen", t: "¿Masculino o femenino?", de: "Männlich oder weiblich",
      explain: ["Es gibt nur **männlich** und **weiblich**, kein „das“.", "**-o** ist meistens männlich: el libro. **-a** ist meistens weiblich: la casa.", "**-ción**, **-sión** und **-dad** sind weiblich: la canción, la ciudad.",
        "Bei **-e** oder anderen Konsonanten kann beides sein: el coche, la clase. Lerne sie **mit Artikel**.", "Eine gemischte Gruppe ist **männlich**: Ana y Pablo son mis amig**os**."],
      vgl: ["Das deutsche Geschlecht hilft dir nicht: **der** Tisch = **la** mesa, **die** Schule = **el** colegio oder **la** escuela."],
      aus: ["**el** problema, **el** día, **el** mapa enden auf -a und sind männlich.", "**la** mano und **la** foto enden auf -o und sind weiblich."],
      ex: [["**el** libr**o**, **la** cas**a**", "das Buch, das Haus"], ["**la** can**ción**, **la** ciu**dad**", "das Lied, die Stadt"], ["**el** día, **la** mano", "der Tag, die Hand"]],
      tasks: [
        P("___ libro", ["el", "la"], "-o ist meistens männlich."), P("___ mesa", ["la", "el"], "-a ist meistens weiblich, auch wenn es „der Tisch“ heißt."),
        P("___ canción", ["la", "el"], "-ción ist weiblich."), P("___ ciudad", ["la", "el"], "-dad ist weiblich."),
        P("___ problema", ["el", "la"], "Ausnahme: el problema."), P("___ mano", ["la", "el"], "Ausnahme: la mano."), P("___ día", ["el", "la"], "Ausnahme: el día."),
        P("Welches Wort ist weiblich?", ["foto", "mapa", "libro"], "Ausnahme: la foto. el mapa ist männlich."),
        P("Welches Wort ist männlich?", ["cuaderno", "ventana", "televisión"], "-o ist meistens männlich, -sión ist weiblich."),
        P("Lucía, Marta y Diego son ___.", ["amigos", "amigas"], "Gemischte Gruppe: männliche Form.")
      ] },
    { id: "es_art_def", grp: "nomen", t: "el, la, los, las", de: "Der bestimmte Artikel",
      explain: ["Einzahl: **el** (männlich), **la** (weiblich). Mehrzahl: **los** (männlich), **las** (weiblich).", "el libro → **los** libros, la casa → **las** casas."],
      vgl: ["Im Deutschen heißt die Mehrzahl immer „die“. Im Spanischen gibt es **zwei** Formen: **los** und **las**.", "Typischer Fehler: ~~la libros~~, weil es „die Bücher“ heißt."],
      ex: [["**el** chico y **la** chica", "der Junge und das Mädchen"], ["**los** libros y **las** mesas", "die Bücher und die Tische"]],
      tasks: [
        P("___ chico", ["el", "la", "los", "las"], "männlich, Einzahl: el."), P("___ chicas", ["las", "los", "la", "el"], "weiblich, Mehrzahl: las."),
        P("___ libros", ["los", "las", "el", "la"], "männlich, Mehrzahl: los."), P("___ casa", ["la", "el", "las", "los"], "weiblich, Einzahl: la."),
        P("___ canciones", ["las", "los", "la"], "la canción → las canciones."), P("___ días", ["los", "las", "el"], "el día → los días."),
        G("¿Dónde está ___ mochila? (der Rucksack)", "la", "mochila endet auf -a: la."), G("___ profesores son simpáticos. (die Lehrer)", "Los", "männlich, Mehrzahl: los."),
        G("___ ventanas son grandes. (die Fenster)", "Las", "la ventana → las ventanas."), O("El perro y la gata son de Ana.|La gata y el perro son de Ana.", "el perro, la gata.")
      ] },
    { id: "es_art_indef", grp: "nomen", t: "un, una, unos, unas", de: "Der unbestimmte Artikel",
      explain: ["**un** vor männlichen, **una** vor weiblichen Nomen: un libro, una mesa.", "**unos / unas** heißt **einige, ein paar**: unos amigos, unas fotos.", "Vor einem Nomen heißt es **un**, nicht ~~uno~~."],
      vgl: ["Für „ein“ und „eine“ nimmst du un und una. Aber Vorsicht: **ein** Tisch = **una** mesa. Es zählt das spanische Geschlecht."],
      ex: [["Tengo **un** hermano y **una** hermana.", "Ich habe einen Bruder und eine Schwester."], ["Son **unos** amigos de Madrid.", "Das sind ein paar Freunde aus Madrid."]],
      tasks: [
        P("___ libro", ["un", "una", "uno"], "männlich: un, vor dem Nomen nie uno."), P("___ mesa", ["una", "un", "uno"], "la mesa → una mesa."),
        P("___ foto", ["una", "un", "uno"], "la foto → una foto."), P("___ problema", ["un", "una", "uno"], "el problema → un problema."),
        P("Son ___ amigas de Marta. (ein paar)", ["unas", "unos", "una"], "weiblich, Mehrzahl: unas."), P("Compro ___ libros. (ein paar)", ["unos", "unas", "un"], "männlich, Mehrzahl: unos."),
        G("Tengo ___ hermano. (einen)", "un", "Vor dem Nomen: un."), G("Es ___ ciudad grande. (eine)", "una", "la ciudad → una ciudad."),
        G("Es ___ canción de España. (ein)", "una", "la canción → una canción, auch wenn es „ein Lied“ heißt."), O("Tengo un perro y una gata.|Tengo una gata y un perro.", "un perro, una gata.")
      ] },
    { id: "es_plural", grp: "nomen", t: "El plural", de: "Die Mehrzahl der Nomen",
      explain: ["Endet das Wort auf **Vokal**, kommt **-s** dazu: libro → libro**s**.", "Endet es auf **Konsonant**, kommt **-es** dazu: profesor → profesor**es**.", "Aus **-z** wird **-ces**: lápiz → lápi**ces**.",
        "Bei **-ión** fällt der Akzent weg: canción → canci**ones**."],
      vgl: ["Im Deutschen gibt es viele Mehrzahlformen (Häuser, Autos, Lampen). Im Spanischen reicht diese eine Regel."],
      ex: [["la casa → las casa**s**", "das Haus → die Häuser"], ["la ciudad → las ciudad**es**", "die Stadt → die Städte"], ["el lápiz → los lápi**ces**", "der Bleistift → die Bleistifte"]],
      tasks: [
        P("la chica → las ___", ["chicas", "chicaes", "chica"], "Vokal am Ende: -s."), P("el profesor → los ___", ["profesores", "profesors", "profesor"], "Konsonant am Ende: -es."),
        P("el lápiz → los ___", ["lápices", "lápizes", "lápizs"], "Aus -z wird -ces."), P("la canción → las ___", ["canciones", "canciónes", "cancións"], "-es, und der Akzent fällt weg."),
        P("la clase → las ___", ["clases", "clasees", "clase"], "Auch -e ist ein Vokal: nur -s."), P("la vez → las ___", ["veces", "vezes", "vezs"], "Aus -z wird -ces."),
        G("un amigo, dos ___", "amigos", "Vokal am Ende: -s."), G("una ciudad, dos ___", "ciudades", "Konsonant am Ende: -es."), G("un hotel, tres ___", "hoteles", "Konsonant am Ende: -es."),
        P("Welche Mehrzahl ist falsch gebildet?", ["los papels", "los papeles", "los coches"], "el papel → los papeles, denn l ist ein Konsonant.")
      ] },
    { id: "es_del", grp: "nomen", t: "del", de: "de + el wird zu del",
      explain: ["**de + el** verschmilzt immer zu **del**: el perro **del** profesor.", "Mit la, los, las verschmilzt nichts: **de la** chica, **de los** chicos, **de las** chicas.", "Vor Namen steht nur **de**: el perro **de** Ana."],
      vgl: ["Das ist wie im Deutschen „von dem“ → „vom“. Im Spanischen ist es aber **Pflicht**.", "Ein Genitiv-s gibt es nicht: Anas Hund = el perro **de** Ana."],
      aus: ["Gehört El zu einem Eigennamen, bleibt es getrennt: Soy de **El** Salvador."],
      ex: [["la casa **del** profesor", "das Haus des Lehrers"], ["el libro **de la** chica", "das Buch des Mädchens"]],
      tasks: [
        P("el coche ___ profesor", ["del", "de el", "de la"], "de + el = del."), P("la mochila ___ chica", ["de la", "del", "de el"], "de la bleibt getrennt."),
        P("el perro ___ Ana", ["de", "del", "de la"], "Vor Namen steht kein Artikel."), P("los libros ___ chicos", ["de los", "del", "dels"], "de los bleibt getrennt."),
        P("la puerta ___ colegio", ["del", "de el", "de"], "el colegio: de + el = del."), P("las ventanas ___ casa", ["de la", "del", "de las"], "la casa: de la."),
        P("„Pablos Fahrrad“", ["la bicicleta de Pablo", "la bicicleta del Pablo", "Pablos bicicleta"], "Besitz: de + Name."),
        G("Vengo ___ parque. (aus dem Park)", "del", "el parque: de + el = del."), G("Es el gato ___ vecino. (vom Nachbarn)", "del", "el vecino: de + el = del."), O("La casa del profesor es muy grande.", "de + el = del.")
      ] },
    { id: "es_al", grp: "nomen", t: "al", de: "a + el wird zu al",
      explain: ["**a + el** verschmilzt immer zu **al**: Voy **al** cine.", "Mit la, los, las verschmilzt nichts: Voy **a la** playa.", "Auf die Frage **wohin?** steht a."],
      vgl: ["Wie „zu dem“ → „zum“. Aber **zur** Schule: el colegio → **al** colegio. Es zählt das spanische Geschlecht."],
      ex: [["Voy **al** cine.", "Ich gehe ins Kino."], ["Vamos **a la** playa.", "Wir gehen an den Strand."]],
      tasks: [
        P("Voy ___ cine.", ["al", "a el", "a la"], "a + el = al."), P("Vamos ___ playa.", ["a la", "al", "a"], "la playa: a la bleibt getrennt."), P("Ana va ___ colegio.", ["al", "a la", "a el"], "el colegio: a + el = al."),
        P("Voy ___ Madrid.", ["a", "al", "a la"], "Vor Städten steht kein Artikel."), P("Vamos ___ tiendas.", ["a las", "al", "a la"], "las tiendas: a las."),
        P("Pablo va ___ parque.", ["al", "en el", "a el"], "Wohin? a + el = al."), G("Voy ___ mercado. (auf den Markt)", "al", "el mercado: a + el = al."), G("¿Vas ___ museo? (ins Museum)", "al", "el museo: a + el = al."),
        P("Welcher Satz ist falsch?", ["Voy a el parque.", "Voy al parque.", "Voy a la escuela."], "a + el muss zu al werden."), O("Mi padre va al cine.", "a + el cine = al cine.")
      ] },
    { id: "es_poss", grp: "nomen", t: "mi, tu, su, nuestro …", de: "Mein, dein, sein",
      explain: ["Einzahl: **mi, tu, su**. Mehrzahl: **mis, tus, sus**.", "**nuestro** (unser) und **vuestro** (euer) richten sich auch nach männlich und weiblich: nuestr**a** casa, vuestr**os** libros.",
        "Der Begleiter richtet sich nach dem **Ding**, nicht nach dem Besitzer: **mis** libros.", "**su** heißt sein, ihr und Ihr. **sus** sagt nur, dass es **mehrere Dinge** sind."],
      vgl: ["Im Deutschen unterscheiden wir **sein** Hund und **ihr** Hund. Im Spanischen heißt beides **su** perro.", "Typischer Fehler: ~~sus casa~~ für „ihr Haus“ bei mehreren Besitzern. Es ist **ein** Haus: **su** casa."],
      ex: [["**mi** hermano y **mis** padres", "mein Bruder und meine Eltern"], ["Ana y Pablo viven con **su** abuela.", "Ana und Pablo wohnen bei ihrer Oma."], ["**nuestra** clase", "unsere Klasse"]],
      tasks: [
        P("Yo tengo un perro. Es ___ perro.", ["mi", "mis", "su"], "Ein Hund: mi."), P("Yo tengo dos gatos. Son ___ gatos.", ["mis", "mi", "sus"], "Zwei Katzen: mis."),
        P("Ana tiene un hermano. ___ hermano se llama Diego.", ["Su", "Sus", "Tu"], "Ein Bruder: su."), P("Pablo y Ana tienen una casa. ___ casa es grande.", ["Su", "Sus", "Vuestra"], "Es ist nur ein Haus: su, auch bei zwei Besitzern."),
        P("Pablo busca ___ libros.", ["sus", "su", "suyos"], "Mehrere Bücher: sus."), P("Nosotros vivimos aquí. Es ___ casa.", ["nuestra", "nuestro", "nuestras"], "la casa: nuestra."),
        P("Vosotros tenéis amigos. Son ___ amigos.", ["vuestros", "vuestras", "vuestro"], "los amigos: vuestros."), G("¿Cómo se llama ___ madre? (deine)", "tu", "Eine Mutter: tu, ohne Akzent."),
        G("¿Dónde están ___ padres? (deine)", "tus", "Mehrzahl: tus."), O("Nuestro profesor es muy simpático.", "el profesor: nuestro.")
      ] },
    { id: "es_demo", grp: "nomen", t: "este, ese, aquel", de: "Dieser hier, der da, der dort",
      explain: ["**este, esta, estos, estas** = dieser **hier** (nah bei mir).", "**ese, esa, esos, esas** = der **da** (nah bei dir oder nicht weit).", "**aquel, aquella, aquellos, aquellas** = der **dort drüben** (weit weg von uns beiden).",
        "Sie passen sich dem Nomen an. Zeigst du auf etwas, das du nicht benennst, nimmst du **esto, eso, aquello**: ¿Qué es **esto**?"],
      vgl: ["Im Deutschen reicht oft „der hier“ und „der da“. Im Spanischen gibt es **drei** Stufen: aquí → **este**, ahí → **ese**, allí → **aquel**.", "Typischer Fehler: ~~esto libro~~. Vor männlichen Nomen heißt es **este** libro."],
      ex: [["**Esta** camiseta es bonita.", "Dieses T-Shirt hier ist schön."], ["¿Cuánto cuestan **esos** zapatos?", "Wie viel kosten die Schuhe da?"], ["**Aquella** casa es de mi abuelo.", "Das Haus dort drüben gehört meinem Opa."]],
      tasks: [
        P("___ libro es interesante. (dieses hier)", ["Este", "Esto", "Esta"], "Vor männlichen Nomen: este, nicht esto."), P("___ camiseta es roja. (dieses hier)", ["Esta", "Este", "Estas"], "la camiseta: esta."), P("___ zapatos son caros. (diese hier)", ["Estos", "Estes", "Estas"], "los zapatos: estos."),
        P("___ chicas son mis amigas. (die da)", ["Esas", "Esos", "Esa"], "las chicas: esas."), P("___ coche es de Pablo. (das dort drüben)", ["Aquel", "Aquello", "Aquella"], "el coche: aquel."), P("___ montañas son muy altas. (die dort drüben)", ["Aquellas", "Aquellos", "Aquella"], "las montañas: aquellas."),
        P("¿Qué es ___? (das hier, du weißt es nicht)", ["esto", "este", "esta"], "Ohne Nomen und unbekannt: esto."), P("Welches Wort passt zu „allí“ (dort drüben)?", ["aquel", "este", "ese"], "allí ist weit weg: aquel."),
        G("¿Cuánto cuesta ___ falda? (dieser hier)", "esta", "la falda: esta."), O("Estos libros son de mi hermano.", "los libros: estos.")
      ] },
    { id: "es_otro", grp: "nomen", t: "otro, otra", de: "Ein anderer, noch einer (ohne un)",
      explain: ["**otro, otra, otros, otras** heißt **ein anderer** oder **noch einer**.", "Davor steht **nie** un oder una: **otro** libro.", "Mit el, la, mi geht es: **el otro** libro, **mi otra** hermana."],
      vgl: ["Im Deutschen sagst du „**ein** anderes Buch“. Im Spanischen fällt „ein“ weg. Falsch ist ~~un otro libro~~."],
      ex: [["¿Me das **otro** zumo?", "Gibst du mir noch einen Saft?"], ["Vivo en **otra** ciudad.", "Ich wohne in einer anderen Stadt."]],
      tasks: [
        P("Quiero ___ helado. (noch ein)", ["otro", "un otro", "otra"], "Vor otro steht nie un."), P("Ana vive en ___ calle. (einer anderen)", ["otra", "una otra", "otro"], "la calle: otra, ohne una."), P("Tengo ___ amigos en Madrid. (andere)", ["otros", "unos otros", "otras"], "los amigos: otros."),
        P("¿Tienes ___ ideas? (andere)", ["otras", "otros", "unas otras"], "las ideas: otras."), P("Un chico es alto, ___ otro es bajo. (der)", ["el", "un", "lo"], "el otro = der andere."), P("Welcher Satz ist richtig?", ["Busco otro hotel.", "Busco un otro hotel.", "Busco otro un hotel."], "Ohne un."),
        G("Necesito ___ silla. (noch einen)", "otra", "la silla: otra."), G("¿Quieres ___ café? (noch einen)", "otro", "el café: otro."), P("„Hier ist noch eine Tür.“", ["Aquí hay otra puerta.", "Aquí hay una otra puerta.", "Aquí hay otro puerta."], "la puerta: otra."), O("Vamos a otro restaurante.", "otro ohne un.")
      ] },
    { id: "es_menge_de", grp: "nomen", t: "un kilo de …", de: "Mengenangaben mit de",
      explain: ["Nach einer **Mengenangabe** steht **de**, und zwar **ohne Artikel**: un kilo **de** tomates, una botella **de** agua.", "Nach **mucho, poco** und Zahlen steht **kein** de: mucho pan, dos tomates.", "medio und media stehen **ohne un**: **medio** kilo **de** queso = ein halbes Kilo Käse."],
      vgl: ["Im Deutschen sagst du „ein Kilo Tomaten“ ohne Zwischenwort. Im Spanischen darf das **de** nicht fehlen."],
      ex: [["un litro **de** leche", "ein Liter Milch"], ["un paquete **de** galletas", "eine Packung Kekse"], ["**medio kilo de** manzanas", "ein halbes Kilo Äpfel"]],
      tasks: [
        P("un kilo ___ tomates", ["de", "de los", "–"], "Menge + de, ohne Artikel."), P("una botella ___ agua", ["de", "del", "con el"], "Menge + de, ohne Artikel."), P("muchas ___", ["naranjas", "de naranjas", "de las naranjas"], "Nach mucho steht kein de."),
        P("tres ___", ["plátanos", "de plátanos", "de los plátanos"], "Nach einer Zahl steht kein de."), P("„ein halbes Kilo Käse“", ["medio kilo de queso", "un medio kilo de queso", "medio kilo queso"], "medio ohne un, dann de."), P("100 ___ jamón", ["gramos de", "gramos", "gramos del"], "gramos ist eine Menge: de."),
        G("un paquete ___ arroz", "de", "Menge + de."), G("un vaso ___ zumo", "de", "Menge + de."), P("Welcher Ausdruck ist richtig?", ["un litro de leche", "un litro leche", "un litro de la leche"], "Menge + de, ohne Artikel."), O("Quiero una botella de agua.", "Menge + de.")
      ] },
    { id: "es_diminutiv", grp: "nomen", t: "-ito, -ita", de: "Verkleinern",
      explain: ["Mit **-ito / -ita** wird etwas klein, niedlich oder lieb: gato → gat**ito**, casa → cas**ita**.", "Endet das Wort auf **-o** oder **-a**, fällt dieser Vokal weg. Bei den meisten **Konsonanten** kommt -ito einfach dazu: árbol → arbol**ito**.", "Nach **-e**, **-n** oder **-r** heißt es oft **-cito / -cita**: coche → coche**cito**.",
        "Damit es gleich klingt, ändert sich manchmal die Schrift: chico → chi**qu**ito, amigo → ami**gu**ito."],
      vgl: ["Das ist wie **-chen** und **-lein**. Im Deutschen wird alles zu „das“ (das Kätzchen). Im Spanischen **bleibt das Geschlecht**: el gatito, la casita."],
      ex: [["un perr**ito**", "ein Hündchen"], ["mi abuel**ita**", "meine liebe Oma"], ["un moment**ito**", "ein Momentchen"]],
      tasks: [
        P("el gato → el ___", ["gatito", "gatoito", "gatita"], "-o fällt weg, dann -ito."), P("la casa → la ___", ["casita", "casaita", "casito"], "-a fällt weg, dann -ita."), P("el perro → el ___", ["perrito", "perroito", "perrita"], "-o fällt weg, dann -ito."),
        P("el coche → el ___", ["cochecito", "cocheito", "cochecita"], "Nach -e oft -cito."), P("el amigo → el ___", ["amiguito", "amigito", "amigoito"], "gu, damit das g gleich klingt."), P("el árbol → el ___", ["arbolito", "arbolecita", "arbolita"], "Konsonant am Ende: -ito dazu."),
        P("Was heißt una mesita?", ["ein kleiner Tisch", "ein großer Tisch", "viele Tische"], "-ita macht klein."), G("la hermana → la ___", "hermanita", "-a fällt weg, dann -ita."), G("el libro → el ___", "librito", "-o fällt weg, dann -ito."), G("un momento → un ___", "momentito", "-o fällt weg, dann -ito.")
      ] },

    // ---------- Adjektive ----------
    { id: "es_adj_angleich", grp: "adjektiv", t: "alto, alta, altos, altas", de: "Adjektive passen sich an",
      explain: ["Adjektive auf **-o** haben vier Formen: alt**o**, alt**a**, alt**os**, alt**as**.", "Adjektive auf **-e** oder Konsonant haben nur Einzahl und Mehrzahl: grande → grande**s**, azul → azul**es**.", "Das Adjektiv steht meistens **hinter** dem Nomen: una casa **grande**.",
        "Es passt sich auch nach ser an: Las chicas son alt**as**."],
      vgl: ["Im Deutschen bleibt das Adjektiv nach „sein“ gleich: Die Mädchen sind **groß**. Im Spanischen nicht: Las chicas son **altas**.", "Im Deutschen steht es vor dem Nomen: ein **rotes** Auto. Im Spanischen dahinter: un coche **rojo**."],
      aus: ["Herkunft auf Konsonant hat doch eine weibliche Form: español → español**a**, alemán → aleman**a**."],
      ex: [["Ana es alt**a** y simpátic**a**.", "Ana ist groß und nett."], ["una ciudad grande, dos ciudades grande**s**", "eine große Stadt, zwei große Städte"]],
      tasks: [
        P("Ana es ___.", ["alta", "alto", "altas"], "Ana: weiblich, Einzahl."), P("Los chicos son ___.", ["simpáticos", "simpático", "simpáticas"], "los chicos: männlich, Mehrzahl."),
        P("Las casas son ___.", ["bonitas", "bonitos", "bonita"], "las casas: weiblich, Mehrzahl."), P("Marta es ___.", ["inteligente", "inteligenta", "inteligentes"], "Adjektive auf -e haben keine eigene weibliche Form."),
        P("Los parques son ___.", ["grandes", "grandos", "grande"], "grande → grandes."), P("Lucía es ___.", ["española", "español", "españoles"], "Herkunft: español → española."),
        P("„ein interessantes Buch“", ["un libro interesante", "un interesante libro", "un libro interesanto"], "Das Adjektiv steht hinter dem Nomen."), G("La clase es ___. (aburrido)", "aburrida", "la clase: weiblich, Einzahl."),
        G("Mis hermanos son ___. (pequeño)", "pequeños", "mis hermanos: männlich, Mehrzahl."), O("Tengo una amiga muy simpática.", "Erst das Nomen, dann das Adjektiv.")
      ] },
    { id: "es_adj_farbe", grp: "adjektiv", t: "rojo, azul, naranja", de: "Farben",
      explain: ["Farben auf **-o** haben vier Formen: roj**o**, roj**a**, roj**os**, roj**as**. Ebenso blanco, negro, amarillo.", "**verde, azul, gris, marrón** haben nur Einzahl und Mehrzahl: verde**s**, azul**es**, gris**es**, marron**es**.",
        "**naranja, rosa, lila** kommen von Dingen (Orange, Rose, Flieder). Sie enden immer auf -a, auch bei männlichen Nomen: un coche **naranja**.", "Die Farbe steht **hinter** dem Nomen."],
      vgl: ["Im Deutschen steht die Farbe vor dem Nomen: ein **rotes** Auto. Im Spanischen dahinter: un coche **rojo**."],
      aus: ["In der Mehrzahl hörst und liest du beides: zapatos **naranja** und zapatos **naranjas**.", "Mit claro oder oscuro bleibt die Farbe gleich: ojos **azul claro**."],
      ex: [["una falda **negra**", "ein schwarzer Rock"], ["dos camisetas **azules**", "zwei blaue T-Shirts"], ["un jersey **rosa**", "ein rosa Pullover"]],
      tasks: [
        P("una camiseta ___ (rot)", ["roja", "rojo", "rojas"], "la camiseta: roja."), P("unos zapatos ___ (schwarz)", ["negros", "negro", "negras"], "los zapatos: negros."), P("dos faldas ___ (blau)", ["azules", "azulas", "azul"], "azul hat keine weibliche Form, Mehrzahl: azules."),
        P("un jersey ___ (rosa)", ["rosa", "roso", "rosas"], "rosa bleibt gleich."), P("un coche ___ (orange)", ["naranja", "naranjo", "naranjas"], "naranja bleibt gleich."), P("una chaqueta ___ (grün)", ["verde", "verda", "verdes"], "verde hat keine weibliche Form."),
        P("„das weiße Haus“", ["la casa blanca", "la blanca casa", "la casa blanco"], "Die Farbe steht hinter dem Nomen und passt sich an."), G("Los pantalones son ___. (gelb)", "amarillos", "los pantalones: amarillos."), G("Las flores son ___. (weiß)", "blancas", "las flores: blancas."), O("Quiero una camiseta verde.", "Erst das Nomen, dann die Farbe.")
      ] },
    { id: "es_mucho_poco", grp: "adjektiv", t: "mucho, poco, muy", de: "Viel, wenig, sehr",
      explain: ["Vor einem **Nomen** passen sich mucho und poco an: much**o** tiempo, much**a** gente, much**os** libros, much**as** chicas.", "Nach einem **Verb** bleiben sie gleich: Ana habla **mucho**.", "Vor einem **Adjektiv** steht **muy** (sehr): muy grande."],
      vgl: ["„viel“ und „sehr“ verwechselt man leicht: **viel** Zeit = **mucho** tiempo, **sehr** groß = **muy** grande. Falsch ist ~~mucho grande~~."],
      ex: [["Hay **muchas** tiendas y **poco** tráfico.", "Es gibt viele Geschäfte und wenig Verkehr."], ["Trabajo **mucho**.", "Ich arbeite viel."], ["Es **muy** simpática.", "Sie ist sehr nett."]],
      tasks: [
        P("Tengo ___ amigos.", ["muchos", "muchas", "mucho", "muy"], "los amigos: muchos."), P("Hay ___ tiendas.", ["muchas", "muchos", "mucho", "muy"], "las tiendas: muchas."),
        P("La casa es ___ grande.", ["muy", "mucho", "mucha"], "Vor Adjektiven: muy."), P("Pablo estudia ___.", ["mucho", "muy", "muchos"], "Nach dem Verb bleibt es mucho."),
        P("Tengo ___ tiempo. (wenig)", ["poco", "poca", "pocos"], "el tiempo: poco."), P("Hay ___ chicas en la clase. (wenige)", ["pocas", "pocos", "poco"], "las chicas: pocas."),
        P("Ana y Marta hablan ___.", ["mucho", "muchas", "muy"], "Nach dem Verb passt sich mucho nicht an."), G("En el parque hay ___ gente. (viel)", "mucha", "la gente ist weiblich und Einzahl: mucha."),
        G("El profesor es ___ simpático. (sehr)", "muy", "Vor Adjektiven: muy."), O("En la ciudad hay muchos museos.|Hay muchos museos en la ciudad.", "los museos: muchos.")
      ] },
    { id: "es_komparativ", grp: "adjektiv", t: "más … que, tan … como", de: "Vergleichen",
      explain: ["**más … que** = mehr / -er als: Ana es **más alta que** Pablo.", "**menos … que** = weniger als: Es **menos caro que** el otro.", "**tan … como** = so … wie: Soy **tan alto como** tú.", "Unregelmäßig: bueno → **mejor**, malo → **peor**, älter (Geschwister) → **mayor**, jünger → **menor**."],
      vgl: ["Im Deutschen hängst du -er an (groß, größer). Im Spanischen steht **más** davor: **más** grande.", "„als“ heißt hier **que**, „wie“ heißt **como**. Falsch ist ~~más bueno que~~, wenn du „besser“ meinst: **mejor** que."],
      aus: ["Vor Nomen heißt so viel … wie **tanto … como**: Tengo **tantos** libros **como** tú."],
      ex: [["El tren es **más rápido que** el autobús.", "Der Zug ist schneller als der Bus."], ["Mi hermana es **mayor que** yo.", "Meine Schwester ist älter als ich."], ["El azul es **tan bonito como** el rojo.", "Das blaue ist so schön wie das rote."]],
      tasks: [
        P("El tren es más rápido ___ el autobús.", ["que", "como", "de"], "más … que."), P("Ana es tan alta ___ Marta.", ["como", "que", "de"], "tan … como."), P("Este libro es ___ interesante que el otro. (weniger)", ["menos", "más", "tan"], "weniger = menos."),
        P("Mi móvil es ___ que tu móvil. (besser)", ["mejor", "más mejor", "más bien"], "besser = mejor, ohne más."), P("Pablo tiene 15 años y Ana 12. Pablo es ___ que Ana.", ["mayor", "menor", "peor"], "älter = mayor."), P("La falda es ___ cara que el jersey. (teurer)", ["más", "muy", "tan"], "teurer = más cara."),
        P("„so groß wie Madrid“", ["tan grande como Madrid", "tan grande que Madrid", "más grande como Madrid"], "tan … como."), G("Mi hermano es más alto ___ yo. (als)", "que", "als = que."), G("El tiempo hoy es ___ que ayer. (schlechter)", "peor", "schlechter = peor."), O("La camiseta es más barata que la falda.|La falda es más barata que la camiseta.", "más + Adjektiv + que.")
      ] },
    { id: "es_superlativ", grp: "adjektiv", t: "el más …, el mejor", de: "Der höchste, der beste",
      explain: ["**el / la / los / las + más + Adjektiv** = der, die, das …-ste: **la más alta**.", "Mit Nomen steht das Nomen dazwischen: **la** chica **más alta**.", "„von“ oder „in“ heißt danach **de**: la más alta **de** la clase.", "Unregelmäßig: **el mejor**, **el peor**, **el mayor**, **el menor**."],
      vgl: ["Im Deutschen: das **schönste** Haus **in** der Stadt. Im Spanischen: la casa **más bonita de** la ciudad, nicht ~~en la ciudad~~."],
      ex: [["Es **el** libro **más interesante de** todos.", "Es ist das interessanteste Buch von allen."], ["Ana es **la mejor** amiga del mundo.", "Ana ist die beste Freundin der Welt."]],
      tasks: [
        P("Marta es ___ alta de la clase.", ["la más", "más", "el más"], "die größte = la más alta."), P("Es la ciudad más grande ___ España.", ["de", "en", "que"], "Nach dem Superlativ steht de."), P("Pablo es ___ jugador del equipo. (der beste)", ["el mejor", "el más bueno", "mejor"], "der beste = el mejor."),
        P("„das schönste Haus“", ["la casa más bonita", "la más casa bonita", "la casa la más bonita"], "Das Nomen steht nach dem Artikel."), P("Es ___ día de la semana. (der schlechteste)", ["el peor", "peor", "el más peor"], "der schlechteste = el peor."), P("Son ___ zapatos más caros de la tienda.", ["los", "las", "unos"], "los zapatos: los."),
        G("Es el río más largo ___ España. (in)", "de", "Nach dem Superlativ steht de."), G("Ana es ___ mejor alumna. (die)", "la", "Ana: la mejor."), P("Welcher Satz heißt „Er ist der Kleinste“?", ["Es el más pequeño.", "Es más pequeño.", "Es muy pequeño."], "Mit Artikel wird aus kleiner der kleinste."), O("Es el parque más bonito de la ciudad.", "Artikel, Nomen, más, Adjektiv.")
      ] },
    { id: "es_adj_kurz", grp: "adjektiv", t: "buen, gran, primer", de: "Stellung und Verkürzung",
      explain: ["Einige Adjektive stehen oft **vor** dem Nomen und werden dann **kurz**.", "Vor **männlichen** Nomen in der Einzahl: bueno → **buen**, malo → **mal**, primero → **primer**, tercero → **tercer**, alguno → **algún**, ninguno → **ningún**.",
        "**grande** wird vor **allen** Nomen in der Einzahl zu **gran** und heißt dann meist **großartig**: una **gran** idea.", "Vor weiblichen Nomen bleiben die anderen lang: una **buena** amiga."],
      vgl: ["Die Stellung ändert den Sinn: una casa **grande** = ein großes Haus, un **gran** hombre = ein großartiger Mann."],
      ex: [["Es un **buen** libro.", "Das ist ein gutes Buch."], ["Hace **mal** tiempo.", "Das Wetter ist schlecht."], ["una **gran** ciudad", "eine großartige Stadt"]],
      tasks: [
        P("Es un ___ amigo. (gut)", ["buen", "bueno", "buena"], "Vor männlichen Nomen: buen."), P("Es una ___ idea. (gut)", ["buena", "buen", "bueno"], "Vor weiblichen Nomen bleibt es lang."), P("Hoy hace ___ tiempo. (schlecht)", ["mal", "malo", "mala"], "el tiempo: mal."),
        P("Es una ___ ciudad. (großartig)", ["gran", "grande", "granda"], "Vor dem Nomen: gran, auch weiblich."), P("Vivo en una casa ___. (groß)", ["grande", "gran", "granda"], "Hinter dem Nomen: grande."), P("Es un libro muy ___. (gut)", ["bueno", "buen", "buena"], "Nicht vor dem Nomen: lang."),
        P("„ein großartiger Lehrer“", ["un gran profesor", "un profesor grande", "un grande profesor"], "gran vor dem Nomen = großartig."), G("Es el ___ día de clase. (erste)", "primer", "el día: primer."), G("Son ___ amigas. (gute)", "buenas", "Mehrzahl, weiblich: buenas."), O("Es un buen restaurante.", "buen vor dem Nomen.")
      ] },

    // ---------- ser, estar, hay ----------
    { id: "es_ser", grp: "ser", t: "ser", de: "Sein: wer, was, woher",
      explain: ["**soy, eres, es, somos, sois, son**", "ser sagt, **wer oder was** jemand ist: Name, Beruf, Herkunft, Eigenschaft.", "Vor einem Beruf steht **kein Artikel**: Es profesora."],
      vgl: ["Für „sein“ gibt es zwei Verben: **ser** und **estar**. Wo etwas ist, sagt man mit estar: Madrid **está** en España."],
      ex: [["**Soy** Ana. **Soy** de Madrid.", "Ich bin Ana. Ich bin aus Madrid."], ["**Somos** amigos.", "Wir sind Freunde."], ["Mi madre **es** profesora.", "Meine Mutter ist Lehrerin."]],
      tasks: [
        P("Yo ___ de Alemania.", ["soy", "eres", "es"], "yo soy."), P("¿De dónde ___ tú?", ["eres", "es", "sois"], "tú eres."), P("Pablo ___ mi hermano.", ["es", "son", "eres"], "él es."),
        P("Nosotros ___ amigos.", ["somos", "sois", "son"], "nosotros somos."), P("Ana y Marta ___ españolas.", ["son", "sois", "es"], "Zwei Personen (ellas): son."), P("¿Vosotros ___ de aquí?", ["sois", "son", "somos"], "vosotros sois."),
        G("Me llamo Diego. ___ de Sevilla. (ich bin)", "Soy", "ich bin = soy."), G("Los libros ___ interesantes. (sind)", "son", "Mehrzahl: son."),
        P("„Mein Vater ist Lehrer.“", ["Mi padre es profesor.", "Mi padre es un profesor.", "Mi padre está profesor."], "Beruf: ser ohne Artikel."), O("Mis amigos son muy simpáticos.", "Mehrzahl: son.")
      ] },
    { id: "es_estar_ort", grp: "ser", t: "estar", de: "Wo etwas ist und wie es jemandem geht",
      explain: ["**estoy, estás, está, estamos, estáis, están**", "estar sagt, **wo** jemand oder etwas ist: Ana **está** en casa.", "Auch wie es jemandem **geht**: ¿Cómo **estás**? **Estoy** bien."],
      vgl: ["Im Deutschen sagen wir oft „liegt“ oder „steht“: Madrid **liegt** in Spanien. Auf Spanisch: Madrid **está** en España."],
      ex: [["¿Dónde **está** el baño?", "Wo ist die Toilette?"], ["**Estamos** en el parque.", "Wir sind im Park."], ["**Estoy** bien, gracias.", "Mir geht es gut, danke."]],
      tasks: [
        P("Yo ___ en casa.", ["estoy", "está", "soy"], "Wo? estar: yo estoy."), P("¿Dónde ___ tú?", ["estás", "está", "eres"], "tú estás."), P("Madrid ___ en España.", ["está", "es", "hay"], "Lage: estar."),
        P("Nosotros ___ en clase.", ["estamos", "somos", "están"], "nosotros estamos."), P("Los libros ___ en la mochila.", ["están", "son", "está"], "Mehrzahl: están."), P("¿Cómo ___, Pablo? – Bien, gracias.", ["estás", "eres", "está"], "Befinden: estar."),
        P("¿Vosotros ___ en el cine?", ["estáis", "sois", "están"], "vosotros estáis."), G("Ana y yo ___ en el parque. (sind)", "estamos", "Ana und ich = wir: estamos."),
        G("___ en el colegio. (ich bin)", "Estoy", "Wo? estoy."), O("¿Dónde está mi mochila?", "Fragewort, Verb, dann das Ding.")
      ] },
    { id: "es_hay", grp: "ser", t: "hay", de: "Es gibt, da ist, da sind",
      explain: ["**hay** = es gibt. Es bleibt **immer gleich**, auch in der Mehrzahl: **Hay** un parque. **Hay** dos parques.", "Nach hay stehen **un/una**, Zahlen, mucho/poco oder gar kein Begleiter.", "Nach hay steht **nie** el, la, los, las."],
      vgl: ["Im Deutschen sagst du „da **ist**“ und „da **sind**“. Im Spanischen reicht hay für beides."],
      ex: [["En mi calle **hay** una tienda.", "In meiner Straße gibt es ein Geschäft."], ["¿**Hay** un cine aquí?", "Gibt es hier ein Kino?"], ["No **hay** clase hoy.", "Heute ist kein Unterricht."]],
      tasks: [
        P("En el parque ___ muchos perros.", ["hay", "hayn", "están"], "hay hat keine Mehrzahl."), P("Aquí hay ___ museo.", ["un", "el", "los"], "Nach hay steht nie el."), P("¿Hay ___ farmacia aquí?", ["una", "la", "las"], "Nach hay steht nie la."),
        P("En la clase ___ dos ventanas.", ["hay", "son", "están"], "da sind zwei = hay dos."), P("„Es gibt keine Milch.“", ["No hay leche.", "No hay la leche.", "Hay no leche."], "no steht vor hay, ohne Artikel."),
        P("„Hier sind viele Leute.“", ["Aquí hay mucha gente.", "Aquí es mucha gente.", "Aquí hay la gente."], "es sind da = hay."), G("En mi ciudad ___ un río. (es gibt)", "hay", "es gibt = hay."),
        G("En la mesa ___ tres libros. (sind)", "hay", "Unbestimmte Dinge mit Zahl: hay."), P("Welcher Satz ist falsch?", ["Hay el cine en mi calle.", "Hay un cine en mi calle.", "Hay dos cines en mi calle."], "Nach hay steht nie el."),
        O("En mi calle hay una tienda pequeña.|Hay una tienda pequeña en mi calle.", "Ort, hay, dann das Ding.")
      ] },
    { id: "es_ser_estar_hay", grp: "ser", t: "¿ser, estar o hay?", de: "Drei Verben für „ist“ und „sind“",
      explain: ["**ser**: wer, was, woher, wie jemand ist. Ana **es** alta.", "**estar**: **wo** etwas Bestimmtes ist (el, la, mi, Namen). El cine **está** aquí.", "**hay**: dass es etwas **gibt** (un, una, Zahl, mucho). Aquí **hay** un cine.",
        "Merkhilfe: **un, una** → hay. **el, la** → está."],
      vgl: ["Im Deutschen sagst du dreimal „ist“: Er **ist** nett. Er **ist** im Park. Da **ist** ein Park. Im Spanischen: **es**, **está**, **hay**."],
      ex: [["**Hay** un parque. El parque **está** en el centro. **Es** muy bonito.", "Es gibt einen Park. Der Park ist im Zentrum. Er ist sehr schön."]],
      tasks: [
        P("En mi calle ___ un cine.", ["hay", "está", "es"], "un cine: hay."), P("El cine ___ en mi calle.", ["está", "hay", "es"], "el cine und wo? está."), P("El cine ___ muy grande.", ["es", "está", "hay"], "Eigenschaft: es."),
        P("¿Dónde ___ Ana?", ["está", "es", "hay"], "Wo? está."), P("Ana ___ de Sevilla.", ["es", "está", "hay"], "Herkunft: es."), P("¿___ una farmacia aquí?", ["Hay", "Está", "Es"], "una farmacia: hay."),
        P("Mis padres ___ en casa.", ["están", "son", "hay"], "Wo? están."), P("En el parque ___ veinte chicos.", ["hay", "están", "son"], "Zahl: hay."), P("Los chicos ___ de España.", ["son", "están", "hay"], "Herkunft: son."),
        P("Pablo ___ mi amigo y está en el parque.", ["es", "está", "hay"], "Wer ist er? es.")
      ] },
    { id: "es_ser_estar_adj", grp: "ser", t: "es simpático, está enfadado", de: "ser oder estar mit Adjektiv",
      explain: ["**ser + Adjektiv** = so **ist** jemand oder etwas, eine Eigenschaft: Ana **es** simpática.", "**estar + Adjektiv** = so geht es ihm oder so ist es **gerade**, ein Zustand: Ana **está** cansada.",
        "Mit estar stehen oft: cansado, enfadado, enfermo, contento, abierto, cerrado, ocupado.", "Einige Adjektive ändern den Sinn: **es** aburrido = er ist langweilig, **está** aburrido = ihm ist langweilig."],
      vgl: ["Im Deutschen heißt beides „ist“: Sie **ist** nett, sie **ist** müde. Frage dich: **Typ** (ser) oder **Zustand** (estar)?"],
      aus: ["listo: **es** listo = er ist klug, **está** listo = er ist fertig. rico: **es** rico = er ist reich, **está** rico = es schmeckt gut."],
      ex: [["Pablo **es** alto.", "Pablo ist groß."], ["Hoy Pablo **está** enfermo.", "Heute ist Pablo krank."], ["La tienda **está** cerrada.", "Das Geschäft ist geschlossen."]],
      tasks: [
        P("Ana ___ cansada.", ["está", "es"], "Zustand: estar."), P("Mi hermano ___ inteligente.", ["es", "está"], "Eigenschaft: ser."), P("La puerta ___ abierta.", ["está", "es"], "Zustand: estar."), P("Hoy yo ___ enfermo.", ["estoy", "soy"], "Zustand: estar."),
        P("Mis padres ___ enfadados.", ["están", "son"], "Zustand: estar."), P("Mis abuelos ___ españoles.", ["son", "están"], "Herkunft: ser."), P("Was heißt: Estoy aburrido?", ["Mir ist langweilig.", "Ich bin langweilig."], "estar aburrido = sich langweilen."), P("Was heißt: La película es aburrida?", ["Der Film ist langweilig.", "Dem Film ist langweilig."], "ser aburrido = langweilig sein."),
        G("Las tiendas ___ cerradas. (sind)", "están", "Zustand, Mehrzahl: están."), O("Mi hermana está muy contenta.", "Zustand: estar.")
      ] },

    // ---------- Fragen und Verneinen ----------
    { id: "es_frage_1", grp: "fragen", t: "qué, quién, cómo, dónde", de: "Die ersten Fragewörter",
      explain: ["**qué** = was, **quién** = wer (mehrere Personen: **quiénes**), **cómo** = wie, **dónde** = wo, **de dónde** = woher.", "Fragewörter haben immer einen **Akzent**.", "Nach dem Fragewort kommt gleich das **Verb**: ¿Dónde **vive** Ana?"],
      vgl: ["„wer“ und „where“ verwechseln viele: **quién** = wer, **dónde** = wo.", "Bei der Herkunft steht **de** ganz vorne: ¿**De** dónde eres? Nicht: ~~¿Dónde eres de?~~"],
      ex: [["¿**Cómo** te llamas?", "Wie heißt du?"], ["¿**De dónde** eres?", "Woher kommst du?"], ["¿**Quién** es?", "Wer ist das?"]],
      tasks: [
        P("¿___ te llamas? – Me llamo Ana.", ["Cómo", "Qué", "Quién"], "Wie heißt du? = ¿Cómo …?"), P("¿___ eres? – Soy de Berlín.", ["De dónde", "Dónde", "Cómo"], "woher = de dónde."), P("¿___ está Pablo? – En casa.", ["Dónde", "De dónde", "Quién"], "wo = dónde."),
        P("¿___ es? – Es mi profesora.", ["Quién", "Qué", "Dónde"], "Nach einer Person: quién."), P("¿___ es? – Es un libro.", ["Qué", "Quién", "Cómo"], "Nach einer Sache: qué."), P("¿___ son? – Son mis hermanos.", ["Quiénes", "Quién", "Qué"], "Mehrere Personen: quiénes."),
        P("¿___ estás? – Muy bien, gracias.", ["Cómo", "Dónde", "Qué"], "Wie geht es dir? = ¿Cómo estás?"), P("Was ist richtig?", ["¿Dónde vives?", "¿Donde vives?", "¿Dónde vives"], "Fragewörter haben einen Akzent, und hinten steht auch ein Fragezeichen."),
        P("„Woher ist Ana?“", ["¿De dónde es Ana?", "¿Dónde es Ana de?", "¿De dónde Ana es?"], "de steht vorne, dann das Verb."), O("¿Cómo se llama tu hermana?", "Fragewort, Verb, dann die Person.")
      ] },
    { id: "es_frage_2", grp: "fragen", t: "cuándo, adónde, por qué", de: "Wann, wohin, warum",
      explain: ["**cuándo** = wann, **a qué hora** = um wie viel Uhr, **adónde** = wohin, **por qué** = warum, **para qué** = wozu.", "**por qué** fragt mit zwei Wörtern und Akzent. Die Antwort beginnt mit **porque**, ein Wort ohne Akzent.", "**dónde** = wo (mit estar), **adónde** = wohin (mit ir)."],
      vgl: ["„um wie viel Uhr“: Das **a** steht ganz vorne: ¿**A** qué hora empieza?"],
      ex: [["¿**Cuándo** es tu cumpleaños?", "Wann ist dein Geburtstag?"], ["¿**Adónde** vas? – Al parque.", "Wohin gehst du? – In den Park."], ["¿**Por qué** no comes? – **Porque** no tengo hambre.", "Warum isst du nicht? – Weil ich keinen Hunger habe."]],
      tasks: [
        P("¿___ vas? – Al cine.", ["Adónde", "Dónde está", "De dónde"], "wohin = adónde."), P("¿___ es la fiesta? – El sábado.", ["Cuándo", "Cómo", "Quién"], "wann = cuándo."), P("¿___ empieza la clase? – A las ocho.", ["A qué hora", "Adónde", "Por qué"], "um wie viel Uhr = a qué hora."),
        P("¿___ estudias español? – Porque me gusta.", ["Por qué", "Porque", "Cuándo"], "warum = por qué, zwei Wörter."), P("No voy ___ no tengo tiempo.", ["porque", "por qué", "para qué"], "weil = porque, ein Wort."), P("¿___ está Ana? – En casa.", ["Dónde", "Adónde", "Cuándo"], "Wo? = dónde."),
        P("„Wann kommst du?“", ["¿Cuándo vienes?", "¿Cómo vienes?", "¿Cuando vienes?"], "Fragewörter haben einen Akzent."), P("¿___ vais? – A la playa.", ["Adónde", "De dónde", "Cuánto"], "wohin = adónde."), O("¿A qué hora comes?", "a qué hora steht vorne."), O("¿Por qué no vienes a la fiesta?", "por qué, dann no und das Verb.")
      ] },
    { id: "es_frage_cuanto", grp: "fragen", t: "cuánto, cuánta, cuántos, cuántas", de: "Wie viel, wie viele",
      explain: ["cuánto passt sich dem **Nomen** an: cuánt**o** tiempo, cuánt**a** gente, cuánt**os** libros, cuánt**as** chicas.", "Vor einem Verb bleibt es **cuánto**: ¿Cuánto **cuesta**?", "Nach dem Alter fragt man mit **tener**: ¿**Cuántos años tienes**?"],
      vgl: ["„Wie alt bist du?“ heißt wörtlich „Wie viele Jahre **hast** du?“. Falsch ist ~~¿Cómo viejo eres?~~"],
      ex: [["¿**Cuántos** años tienes?", "Wie alt bist du?"], ["¿**Cuántas** hermanas tiene Ana?", "Wie viele Schwestern hat Ana?"], ["¿**Cuánto** cuesta?", "Wie viel kostet das?"]],
      tasks: [
        P("¿___ años tienes?", ["Cuántos", "Cuántas", "Cuánto"], "los años: cuántos."), P("¿___ hermanas tienes?", ["Cuántas", "Cuántos", "Cuánta"], "las hermanas: cuántas."), P("¿___ cuesta el libro?", ["Cuánto", "Cuántos", "Cuánta"], "Vor dem Verb: cuánto."),
        P("¿___ tiempo tienes?", ["Cuánto", "Cuánta", "Cuántos"], "el tiempo: cuánto."), P("¿___ gente hay?", ["Cuánta", "Cuántas", "Cuánto"], "la gente ist weiblich und Einzahl: cuánta."), P("¿___ libros hay en la mesa?", ["Cuántos", "Cuántas", "Cuánto"], "los libros: cuántos."),
        P("„Wie alt ist Pablo?“", ["¿Cuántos años tiene Pablo?", "¿Cuántos años es Pablo?", "¿Cómo viejo es Pablo?"], "Alter: tener, nicht ser."), P("„Ich bin zwölf.“", ["Tengo doce años.", "Soy doce años.", "Estoy doce."], "Alter: tener … años."),
        P("¿___ chicas hay en tu clase? – Diez.", ["Cuántas", "Cuántos", "Cuánta"], "las chicas: cuántas."), O("¿Cuántos años tiene tu hermano?", "cuántos años, dann das Verb.")
      ] },
    { id: "es_que_cual", grp: "fragen", t: "¿qué o cuál?", de: "Was oder welcher",
      explain: ["**qué + Nomen** = welcher, was für ein: ¿**Qué** libro lees?", "**cuál / cuáles** steht **ohne** Nomen und fragt nach einer Auswahl: Hay dos libros. ¿**Cuál** quieres?", "**cuál es** nimmt man auch für Name, Nummer, Adresse, Lieblingsding: ¿**Cuál es** tu número?", "**qué es** fragt nach einer Erklärung: ¿**Qué es** una paella?"],
      vgl: ["„**Was** ist deine Lieblingsfarbe?“ heißt ¿**Cuál** es tu color favorito? Falsch ist ~~¿Qué es tu color favorito?~~"],
      ex: [["¿**Qué** camiseta quieres?", "Welches T-Shirt möchtest du?"], ["¿**Cuál** te gusta más?", "Welches gefällt dir besser?"], ["¿**Cuáles** son tus zapatos?", "Welche sind deine Schuhe?"]],
      tasks: [
        P("¿___ libro lees?", ["Qué", "Cuál es", "Cuáles"], "Vor einem Nomen: qué."), P("Hay dos camisetas. ¿___ quieres?", ["Cuál", "Qué es", "Quién"], "Auswahl ohne Nomen: cuál."), P("¿___ es tu número de teléfono?", ["Cuál", "Qué", "Cuánto"], "Nummer: cuál es."),
        P("¿___ es una tortilla? – Es una comida con huevos.", ["Qué", "Cuál", "Quién"], "Erklärung: qué es."), P("¿___ son tus zapatos? ¿Los rojos o los negros?", ["Cuáles", "Cuál", "Qué"], "Mehrzahl: cuáles."), P("¿___ es tu color favorito?", ["Cuál", "Qué", "Cómo"], "Lieblingsding: cuál es."),
        P("¿___ música te gusta?", ["Qué", "Cuál es", "Cuáles"], "Vor einem Nomen: qué."), P("„Welche Farbe magst du?“", ["¿Qué color te gusta?", "¿Quién color te gusta?", "¿Qué es color te gusta?"], "Vor einem Nomen: qué."), P("¿___ de los dos es más barato?", ["Cuál", "Qué", "Cómo"], "Auswahl: cuál de los dos."), O("¿Qué deporte te gusta?", "qué + Nomen, dann das Verb.")
      ] },
    { id: "es_no", grp: "fragen", t: "no", de: "Einfache Verneinung",
      explain: ["**no** steht direkt **vor dem Verb**: Ana **no** habla inglés.", "**no** heißt **nein**, **nicht** und **kein**: No, **no** tengo perro.", "Wer mit nein antwortet, sagt oft zweimal no: **No**, **no** soy de aquí."],
      vgl: ["Im Deutschen steht „nicht“ **hinter** dem Verb: Ich spreche **nicht**. Im Spanischen **davor**: **No** hablo."],
      ex: [["**No** hablo francés.", "Ich spreche kein Französisch."], ["**No**, **no** estoy en casa.", "Nein, ich bin nicht zu Hause."]],
      tasks: [
        P("„Ich wohne nicht in Berlin.“", ["No vivo en Berlín.", "Vivo no en Berlín.", "Vivo en Berlín no."], "no steht vor dem Verb."), P("„Ana ist nicht aus Madrid.“", ["Ana no es de Madrid.", "Ana es no de Madrid.", "No Ana es de Madrid."], "no steht vor dem Verb."),
        P("„Ich habe keine Geschwister.“", ["No tengo hermanos.", "Tengo no hermanos.", "Tengo nada hermanos."], "kein = no vor dem Verb."), P("¿Eres de aquí? – No, ___ de aquí.", ["no soy", "soy", "soy no"], "Zweimal no: nein, ich bin nicht."),
        P("¿Hablas inglés? – No, ___.", ["no hablo inglés", "hablo inglés", "hablo no inglés"], "no steht vor dem Verb."), P("Wo passt no? Pablo (1) trabaja (2) hoy (3).", ["1", "2", "3"], "Vor das Verb: Pablo no trabaja hoy."),
        P("„Das ist kein Problem.“", ["No es un problema.", "Es no problema.", "Es un no problema."], "no steht vor es."), O("Mi hermano no habla español.", "no steht vor dem Verb."), O("Hoy no estamos en casa.|No estamos en casa hoy.|No estamos hoy en casa.", "no steht vor dem Verb."), O("Mi hermana no tiene tiempo.", "no steht vor dem Verb.")
      ] },
    { id: "es_no_nunca", grp: "fragen", t: "no … nunca, nadie, nada", de: "Doppelte Verneinung",
      explain: ["**nunca** = nie, **nadie** = niemand, **nada** = nichts.", "Stehen sie **hinter** dem Verb, muss **vor** dem Verb **no** stehen: **No** como **nunca** carne.", "Stehen sie **vor** dem Verb, fällt no weg: **Nunca** como carne. **Nadie** habla."],
      vgl: ["Im Deutschen heben sich zwei Verneinungen auf. Im Spanischen gehören sie **zusammen**: **No** veo **nada** = Ich sehe nichts."],
      aus: ["Ist die Person Objekt, steht a davor: No veo **a** nadie."],
      ex: [["**No** tengo **nada**.", "Ich habe nichts."], ["**No** viene **nadie**.", "Es kommt niemand."], ["**Nunca** llego tarde.", "Ich komme nie zu spät."]],
      tasks: [
        P("___ como nunca carne.", ["No", "–", "Sí"], "nunca hinter dem Verb: vorne no."), P("„Ich sehe nichts.“", ["No veo nada.", "Veo nada.", "No veo algo."], "nada hinter dem Verb braucht no."), P("„Niemand spricht.“", ["Nadie habla.", "Nadie no habla.", "Habla nadie."], "nadie vor dem Verb: ohne no."),
        P("En la calle no hay ___. (niemand)", ["nadie", "nada", "nunca"], "niemand = nadie."), P("No quiero ___, gracias. (nichts)", ["nada", "nadie", "nunca"], "nichts = nada."), P("Mi padre no juega ___ al fútbol. (nie)", ["nunca", "nada", "nadie"], "nie = nunca."),
        P("Welcher Satz ist falsch?", ["Tengo nada.", "No tengo nada.", "Nunca tengo tiempo."], "nada hinter dem Verb braucht no."), G("___ llego tarde. (nie)", "Nunca", "Vor dem Verb reicht nunca."), O("Hoy no viene nadie.|No viene nadie hoy.|No viene hoy nadie.", "no vor dem Verb, nadie dahinter."), O("Mi hermana no come nunca pescado.", "no vor dem Verb, nunca dahinter.")
      ] },
    { id: "es_tambien", grp: "fragen", t: "también, tampoco", de: "Auch, auch nicht",
      explain: ["**también** = auch: Me gusta el cine. – A mí **también**.", "**tampoco** = auch nicht: No me gusta el fútbol. – A mí **tampoco**.", "Bist du anderer Meinung, sagst du **sí** oder **no**: No me gusta. – A mí **sí**.",
        "Bei gustar antwortest du mit **a mí**, bei normalen Verben mit **yo**: Hablo inglés. – **Yo** también."],
      vgl: ["„auch nicht“ ist im Spanischen **ein** Wort. Falsch ist ~~también no~~."],
      ex: [["Soy de Berlín. – **Yo también**.", "Ich bin aus Berlin. – Ich auch."], ["No tengo tiempo. – **Yo tampoco**.", "Ich habe keine Zeit. – Ich auch nicht."], ["Me gusta leer. – **A mí no**.", "Ich lese gern. – Ich nicht."]],
      tasks: [
        P("Soy de Berlín. – Yo ___. (auch)", ["también", "tampoco", "sí"], "auch = también."), P("No tengo hermanos. – Yo ___. (auch nicht)", ["tampoco", "también", "no también"], "auch nicht = tampoco."), P("Me gusta el chocolate. – ___ también.", ["A mí", "Yo", "Mi"], "Bei gustar: a mí."),
        P("Hablo inglés. – ___ también.", ["Yo", "A mí", "Me"], "Normales Verb: yo."), P("No me gusta el café. – A mí ___. (doch, ich schon)", ["sí", "no", "tampoco"], "Du bist anderer Meinung: sí."), P("Me gusta la música. – A mí ___. (ich nicht)", ["no", "sí", "tampoco"], "Du bist anderer Meinung: no."),
        P("No como carne. – ___", ["Yo tampoco.", "Yo también.", "A mí tampoco."], "Verneint und normales Verb: yo tampoco."), P("No me gusta leer. – ___", ["A mí tampoco.", "Yo tampoco.", "A mí también."], "Verneint und gustar: a mí tampoco."), G("Vivo en Alemania. – Ana ___ vive en Alemania. (auch)", "también", "auch = también."), O("Mi hermano también habla español.", "también steht vor dem Verb.")
      ] },

    // ---------- Sätze bauen ----------
    { id: "es_pron_subj", grp: "satz", t: "yo, tú, él, ella …", de: "Ich, du, er, sie",
      explain: ["**yo, tú, él / ella, nosotros/-as, vosotros/-as, ellos / ellas**", "Meistens lässt man sie **weg**, denn die Verbform sagt schon, wer gemeint ist: **Hablo** español.", "Man sagt sie zum **Betonen** oder zum Gegenüberstellen: **Yo** soy de Berlín, y **tú**, ¿de dónde eres?",
        "Nur Mädchen: nosotr**as**, vosotr**as**, ell**as**. Gemischt: nosotr**os**, vosotr**os**, ell**os**."],
      vgl: ["Im Deutschen muss „ich“ immer dastehen. Im Spanischen klingt „Yo hablo, yo vivo, yo soy“ übertrieben.", "**él** mit Akzent = er, **el** ohne Akzent = der."],
      ex: [["(Yo) **soy** Ana.", "Ich bin Ana."], ["**Él** es de Madrid y **ella** es de Sevilla.", "Er ist aus Madrid und sie ist aus Sevilla."]],
      tasks: [
        P("Pablo y yo = ___", ["nosotros", "vosotros", "ellos"], "Er und ich = wir."), P("Ana y Marta = ___", ["ellas", "ellos", "vosotras"], "Nur Mädchen: ellas."), P("Ana y Pablo = ___", ["ellos", "ellas", "nosotros"], "Gemischt: ellos."),
        P("tú y Diego = ___", ["vosotros", "ellos", "nosotros"], "Du und er = ihr."), P("Wer spricht? Hablo español.", ["yo", "tú", "ella"], "-o gehört zu yo."), P("Wer ist gemeint? Somos amigos.", ["nosotros", "vosotros", "ellos"], "somos gehört zu nosotros."),
        P("___ es mi hermano.", ["Él", "El", "Ella"], "er = él mit Akzent."), P("„Ich heiße Ana.“ Was klingt natürlich?", ["Me llamo Ana.", "Yo me llamo Ana yo.", "Yo llamo Ana."], "Das yo lässt man meistens weg."),
        P("Yo soy de Berlín, y ___, ¿de dónde eres?", ["tú", "tu", "él"], "du = tú mit Akzent. eres gehört zu tú."), P("Wer ist gemeint? ¿Sois de aquí?", ["vosotros", "nosotros", "ellos"], "sois gehört zu vosotros.")
      ] },
    { id: "es_usted", grp: "satz", t: "usted, ustedes", de: "Die höfliche Anrede",
      explain: ["**usted** = Sie (eine Person). Das Verb steht wie bei **er/sie**: ¿De dónde **es** usted?", "**ustedes** = Sie (mehrere). Das Verb steht wie bei **sie (Mehrzahl)**: ¿De dónde **son** ustedes?", "In Spanien duzt man sich schnell. usted sagt man zu älteren Fremden oder in förmlichen Situationen.",
        "In Lateinamerika heißt **ustedes** auch einfach **ihr**."],
      vgl: ["Im Deutschen nimmst du bei „Sie“ immer die Mehrzahl: **Sind** Sie …? Im Spanischen bei einer Person die **Einzahl**: ¿**Es** usted …?"],
      ex: [["¿Cómo **está** usted?", "Wie geht es Ihnen?"], ["¿**Hablan** ustedes alemán?", "Sprechen Sie Deutsch? (mehrere)"]],
      tasks: [
        P("¿De dónde ___ usted?", ["es", "eres", "son"], "usted: Form wie bei er/sie."), P("¿Cómo ___ usted, señora López?", ["está", "estás", "están"], "usted: está."), P("¿___ ustedes de aquí?", ["Son", "Sois", "Es"], "ustedes: Form wie bei sie (Mehrzahl)."),
        P("¿Habla ___ alemán, señor García?", ["usted", "tú", "ustedes"], "habla und eine Person: usted."), P("¿Hablan ___ inglés?", ["ustedes", "usted", "vosotros"], "hablan: ustedes."), P("¿Dónde ___ usted?", ["vive", "vives", "viven"], "usted: vive."),
        P("Du redest mit deiner Freundin.", ["¿Cómo estás?", "¿Cómo está usted?", "¿Cómo están ustedes?"], "Freunde duzt man."), P("Du redest mit einem alten Herrn, den du nicht kennst.", ["¿Cómo está usted?", "¿Cómo estás?", "¿Cómo estáis?"], "Höflich zu einer Person: usted."),
        P("„Kommen Sie aus Spanien?“ (eine Person)", ["¿Es usted de España?", "¿Son usted de España?", "¿Eres usted de España?"], "Eine Person: Einzahl."), O("¿Cómo se llama usted?", "usted: Form wie bei er/sie.")
      ] },
    { id: "es_praep_ort", grp: "satz", t: "encima de, al lado de …", de: "Wo ist es?",
      explain: ["**en** = in, auf. **encima de** = auf, über. **debajo de** = unter. **delante de** = vor. **detrás de** = hinter. **al lado de** = neben. **entre** = zwischen. **cerca de** = nah bei. **lejos de** = weit weg von.",
        "Fast alle haben **de**. Aus de + el wird **del**: al lado **del** cine.", "en und entre stehen **ohne** de."],
      vgl: ["Im Deutschen steht nur ein Wort: **neben** dem Kino. Im Spanischen brauchst du das de: al lado **de**l cine."],
      ex: [["El gato está **debajo de** la mesa.", "Die Katze ist unter dem Tisch."], ["El cine está **al lado del** parque.", "Das Kino ist neben dem Park."], ["Estoy **entre** Ana y Pablo.", "Ich bin zwischen Ana und Pablo."]],
      tasks: [
        P("El libro está ___ la mesa. (auf)", ["encima de", "debajo de", "detrás de"], "auf = encima de."), P("El perro está ___ la cama. (unter)", ["debajo de", "encima de", "delante de"], "unter = debajo de."), P("La tienda está al lado ___ cine.", ["del", "de el", "el"], "de + el = del."),
        P("Mi casa está cerca ___ colegio.", ["del", "de", "al"], "cerca de + el = cerca del."), P("El coche está ___ la casa. (vor)", ["delante de", "detrás de", "al lado de"], "vor = delante de."), P("El banco está ___ el cine y el museo. (zwischen)", ["entre", "entre de", "encima de"], "entre steht ohne de."),
        P("El parque está ___ la escuela. (hinter)", ["detrás de", "delante de", "debajo de"], "hinter = detrás de."), P("„weit weg vom Zentrum“", ["lejos del centro", "lejos el centro", "lejos al centro"], "lejos de + el = lejos del."),
        G("La mochila está ___ la clase. (in)", "en", "in = en, ohne de."), O("La farmacia está al lado del banco.", "al lado de + el = al lado del.")
      ] },
    { id: "es_zeitadverb", grp: "satz", t: "siempre, a veces, después", de: "Wie oft und in welcher Reihenfolge",
      explain: ["Wie oft? **siempre** (immer), **muchas veces** (oft), **a veces** (manchmal), **nunca** (nie), **todos los días** (jeden Tag).", "Wann? **ahora** (jetzt), **hoy** (heute), **mañana** (morgen), **temprano** (früh), **tarde** (spät).", "Reihenfolge: **primero** (zuerst), **luego / después** (danach), **al final** (am Ende).", "**antes de** und **después de** stehen vor Nomen oder Grundform: **después de** comer."],
      ex: [["**Siempre** desayuno en casa.", "Ich frühstücke immer zu Hause."], ["**Primero** como y **después** hago los deberes.", "Zuerst esse ich und danach mache ich die Hausaufgaben."], ["**A veces** vamos al cine.", "Manchmal gehen wir ins Kino."]],
      tasks: [
        P("___ voy al cine. (manchmal)", ["A veces", "Siempre", "Nunca"], "manchmal = a veces."), P("Mi abuela ___ está en casa. (immer)", ["siempre", "nunca", "luego"], "immer = siempre."), P("___ como y después estudio. (zuerst)", ["Primero", "Al final", "Luego"], "zuerst = primero."),
        P("Estudio y ___ juego. (danach)", ["después", "primero", "antes"], "danach = después."), P("Hago deporte ___. (jeden Tag)", ["todos los días", "todo el día", "el día"], "jeden Tag = todos los días. todo el día = den ganzen Tag."), P("___ comer hago los deberes. (nach dem)", ["Después de", "Después", "Luego de que"], "Vor einer Grundform: después de."),
        P("Welche Reihenfolge stimmt?", ["primero, después, al final", "al final, primero, después", "después, al final, primero"], "zuerst, danach, am Ende."), P("Was ist am häufigsten?", ["siempre", "a veces", "nunca"], "siempre = immer."), G("Hoy es lunes, ___ es martes. (morgen)", "mañana", "morgen = mañana."), O("Todos los días como en casa.|Como en casa todos los días.|Como todos los días en casa.", "Die Zeitangabe steht gern am Anfang oder am Ende.")
      ] },
    { id: "es_cuando", grp: "satz", t: "cuando", de: "Wenn, immer wenn",
      explain: ["**cuando** ohne Akzent verbindet zwei Sätze: **wenn, immer wenn**: **Cuando** llueve, estoy en casa.", "Für Gewohnheiten steht in beiden Teilen das **Präsens**.", "Steht der cuando-Satz vorne, kommt danach ein **Komma**.", "Mit Akzent ist es das Fragewort: ¿**Cuándo** vienes?"],
      vgl: ["Im Deutschen rückt das Verb ans Ende: wenn ich Zeit **habe**. Im Spanischen bleibt die Wortstellung gleich: cuando **tengo** tiempo.", "„wenn“ im Sinn von **falls** heißt nicht cuando, sondern **si**."],
      ex: [["**Cuando** tengo tiempo, leo.", "Wenn ich Zeit habe, lese ich."], ["Estoy contenta **cuando** hace sol.", "Ich freue mich, wenn die Sonne scheint."]],
      tasks: [
        P("___ llueve, voy en autobús. (immer wenn)", ["Cuando", "Cuándo", "Qué"], "Ohne Frage: cuando ohne Akzent."), P("¿___ es la fiesta?", ["Cuándo", "Cuando", "Si"], "Frage: mit Akzent."), P("Escucho música cuando ___ los deberes.", ["hago", "hacer", "haciendo"], "Nach cuando steht ein Verb mit Personalform."),
        P("„Wenn ich Hunger habe, esse ich.“", ["Cuando tengo hambre, como.", "Cuando hambre tengo, como.", "Cuándo tengo hambre, como."], "Das Verb steht direkt nach cuando."), P("Ana está triste ___ no ve a sus amigos.", ["cuando", "cuándo", "dónde"], "immer wenn = cuando."), P("Welcher Satz ist eine Frage?", ["¿Cuándo comes?", "Cuando comes, no hablas."], "Das Fragewort hat einen Akzent."),
        G("___ hace sol, vamos al parque. (immer wenn)", "Cuando", "cuando ohne Akzent."), G("Leo ___ tengo tiempo. (wenn)", "cuando", "cuando ohne Akzent."), O("Cuando llueve, vemos la tele.", "Nach cuando steht das Verb."), O("Estoy contento cuando no hay clase.", "cuando verbindet die beiden Teile.")
      ] },
    { id: "es_relativ_que", grp: "satz", t: "que", de: "Der, die, das im Nebensatz",
      explain: ["**que** heißt der, die, das (oder den, denen) im Nebensatz. Es bleibt **immer gleich**.", "Es gilt für Personen und Dinge: la chica **que** canta, el libro **que** leo.", "Man darf que **nie weglassen**, und es hat keinen Akzent."],
      vgl: ["Im Deutschen ändert sich das Wort: **der** Junge, **der** … / **die** Bücher, **die** … Im Spanischen reicht que.", "Im Deutschen steht ein Komma. Im Spanischen steht hier **keins**: el chico que canta."],
      ex: [["La chica **que** está allí es Ana.", "Das Mädchen, das dort ist, ist Ana."], ["Es un libro **que** me gusta mucho.", "Das ist ein Buch, das mir sehr gefällt."]],
      tasks: [
        P("El chico ___ canta es mi hermano.", ["que", "quien", "el"], "der = que."), P("Los libros ___ leo son interesantes.", ["que", "los", "ques"], "que bleibt auch in der Mehrzahl gleich."), P("Es una ciudad ___ me gusta.", ["que", "qué", "la"], "Ohne Akzent, denn es ist keine Frage."),
        P("„die Lehrerin, die Spanisch spricht“", ["la profesora que habla español", "la profesora la habla español", "la profesora habla español"], "que darf nicht fehlen."), P("Tengo un perro ___ se llama Lobo.", ["que", "él", "quién"], "der = que."), P("La camiseta ___ llevas es bonita.", ["que", "cual", "la"], "das = que."),
        G("Es la casa ___ tiene un jardín. (das)", "que", "Es bleibt immer que."), G("Las amigas ___ viven en Madrid son simpáticas. (die)", "que", "Es bleibt immer que."), O("Tengo una amiga que vive en Sevilla.", "Nomen, que, Verb."), O("El coche que veo es rojo.", "Nomen, que, Verb.")
      ] },
    { id: "es_relativ_donde", grp: "satz", t: "donde", de: "Wo im Nebensatz",
      explain: ["**donde** ohne Akzent heißt **wo** oder **in dem, in der** im Nebensatz: la casa **donde** vivo.", "Es steht nur nach **Orten**.", "**en que** oder **en el que** bedeutet dasselbe: la casa **en la que** vivo.", "**que** nimmst du, wenn der Ort selbst etwas tut oder ist: la ciudad **que** me gusta."],
      vgl: ["Im Deutschen: das Haus, **in dem** ich wohne. Im Spanischen geht es kürzer: la casa **donde** vivo."],
      ex: [["Es el parque **donde** jugamos.", "Das ist der Park, in dem wir spielen."], ["El pueblo **donde** viven mis abuelos es pequeño.", "Das Dorf, in dem meine Großeltern wohnen, ist klein."]],
      tasks: [
        P("Es la casa ___ vivo.", ["donde", "dónde", "que"], "in dem = donde, ohne Akzent."), P("¿___ vives?", ["Dónde", "Donde", "Que"], "Frage: mit Akzent."), P("Es la tienda ___ compro el pan.", ["donde", "que", "cuando"], "in dem = donde."),
        P("Es una ciudad ___ me gusta mucho.", ["que", "donde", "dónde"], "Die Stadt gefällt mir: die = que."), P("El colegio ___ estudio es grande.", ["donde", "que", "adónde"], "auf der = donde."), P("Es el parque ___ está al lado de mi casa.", ["que", "donde", "dónde"], "Der Park liegt dort: der = que."),
        G("Es el restaurante ___ comemos los domingos. (in dem)", "donde", "in dem = donde."), P("„das Dorf, in dem ich wohne“", ["el pueblo donde vivo", "el pueblo que vivo", "el pueblo vivo"], "in dem = donde."), O("Es el cine donde trabaja mi madre.|Es el cine donde mi madre trabaja.", "Ort, donde, Verb."), O("La ciudad donde vivo es muy bonita.", "Ort, donde, Verb.")
      ] },
    { id: "es_para_inf", grp: "satz", t: "para + infinitivo", de: "Um … zu",
      explain: ["**para + Grundform** = **um … zu**: Estudio **para aprender**.", "Danach fragt man mit **¿para qué?** = wozu.", "Pronomen hängen hinten an der Grundform: para comprar**lo**."],
      vgl: ["Im Deutschen steht das Verb am Ende: um Brot **zu kaufen**. Im Spanischen direkt nach para: para **comprar** pan."],
      ex: [["Voy a la tienda **para comprar** pan.", "Ich gehe in den Laden, um Brot zu kaufen."], ["¿**Para qué** necesitas el móvil?", "Wozu brauchst du das Handy?"]],
      tasks: [
        P("Voy al parque ___ jugar al fútbol. (um zu)", ["para", "por", "a que"], "um … zu = para + Grundform."), P("Llamo a Ana para ___ con ella.", ["hablar", "hablo", "hablando"], "Nach para steht die Grundform."), P("¿___ necesitas el dinero? – Para comprar un regalo.", ["Para qué", "Por qué no", "Cuándo"], "wozu = para qué."),
        P("„um Spanisch zu lernen“", ["para aprender español", "para español aprender", "para aprendo español"], "para, dann gleich das Verb."), P("Vamos a la playa para ___.", ["nadar", "nadamos", "nadando"], "Nach para steht die Grundform."), G("Uso el móvil ___ escuchar música. (um zu)", "para", "um … zu = para."),
        G("Voy a la biblioteca para ___ un libro. (leer)", "leer", "Nach para steht die Grundform."), P("Welche Antwort passt? ¿Para qué vas a Madrid?", ["Para ver a mi abuela.", "Porque es grande.", "En tren."], "wozu? para + Grundform."), O("Voy a la tienda para comprar leche.", "para, dann die Grundform."), O("Mi hermano estudia para ser médico.", "para, dann die Grundform.")
      ] },
    { id: "es_ind_rede", grp: "satz", t: "dice que …", de: "Weitersagen, was jemand sagt",
      explain: ["Steht das Einleitungsverb im **Präsens** (dice, pregunta), bleibt die **Zeit gleich**.", "Aussage: **dice que …** – „Tengo hambre.“ → Ana dice **que** tiene hambre.", "Ja/Nein-Frage: **pregunta si …** (ob). Frage mit Fragewort: pregunta **dónde …**, das Fragewort behält den Akzent.", "**Personen** ändern sich mit: yo → él / ella, mi → su."],
      vgl: ["Im Deutschen darf „dass“ fehlen: Sie sagt, sie hat Hunger. Im Spanischen ist **que Pflicht**."],
      ex: [["Pablo **dice que** está enfermo.", "Pablo sagt, dass er krank ist."], ["Ana **pregunta si** tienes tiempo.", "Ana fragt, ob du Zeit hast."]],
      tasks: [
        P("Ana: „Tengo hambre.“ → Ana dice que ___ hambre.", ["tiene", "tengo", "tener"], "Ana spricht von sich: ella tiene."), P("Pablo dice ___ no viene.", ["que", "si", "–"], "que darf nicht fehlen."), P("Marta pregunta ___ hay clase mañana. (ob)", ["si", "que", "cuando"], "ob = si."),
        P("Diego: „Mi hermana es simpática.“ → Diego dice que ___ hermana es simpática.", ["su", "mi", "tu"], "mi wird zu su."), P("Mis padres: „Estamos cansados.“ → Mis padres dicen que ___ cansados.", ["están", "estamos", "estáis"], "Aus wir wird sie: están."), P("Lucía pregunta ___ está el baño.", ["dónde", "donde", "si dónde"], "Das Fragewort behält den Akzent."),
        G("Pablo: „Vivo en Sevilla.“ → Pablo dice que ___ en Sevilla.", "vive", "Aus ich wird er: vive."), P("„Sie sagt, sie kommt morgen.“", ["Dice que viene mañana.", "Dice viene mañana.", "Dice si viene mañana."], "que ist Pflicht."), O("Mi madre dice que no tiene tiempo.", "dice que, dann der Satz."), O("Mi amigo pregunta si vamos al cine.", "pregunta si, dann der Satz.")
      ] },
    { id: "es_si_ind", grp: "satz", t: "si + presente", de: "Wenn, falls",
      explain: ["**si** ohne Akzent = **wenn, falls**. Etwas passiert nur unter einer **Bedingung**.", "Nach si steht hier das **Präsens**. Im Hauptsatz steht Präsens, ir a oder ein Imperativ: **Si** tienes tiempo, **ven**.", "Steht der si-Satz vorne, kommt danach ein Komma."],
      vgl: ["„wenn“ hat zwei Bedeutungen: **falls** = **si**, **immer wenn** = **cuando**.", "**sí** mit Akzent heißt ja."],
      ex: [["**Si** llueve, no vamos al parque.", "Wenn es regnet, gehen wir nicht in den Park."], ["**Si** quieres, puedes venir.", "Wenn du willst, kannst du kommen."]],
      tasks: [
        P("___ tienes tiempo, vamos al cine. (falls)", ["Si", "Sí", "Que"], "falls = si ohne Akzent."), P("Si mañana ___, no vamos a la playa. (llover)", ["llueve", "va llover", "llover"], "Nach si steht das Präsens."), P("Si no ___ la palabra, busca en el diccionario. (saber)", ["sabes", "saber", "sabiendo"], "Nach si steht das Präsens."),
        P("Si estás enfermo, ___ en casa.", ["tienes que estar", "estar", "estando"], "Der Hauptsatz braucht ein Verb mit Personalform."), P("¿Tienes hambre? – ___, mucha.", ["Sí", "Si", "Cuando"], "ja = sí mit Akzent."), P("„Wenn du willst, helfe ich dir.“", ["Si quieres, te ayudo.", "Sí quieres, te ayudo.", "Si querer, te ayudo."], "falls = si, dann das Präsens."),
        G("___ no comes, vas a tener hambre. (wenn)", "Si", "falls = si."), P("Was heißt si?", ["falls", "ja", "sein"], "si = falls, sí = ja."), O("Si hace sol, vamos a la playa.", "si, dann das Präsens."), O("Si quieres, puedes venir a mi casa.", "si, dann das Präsens.")
      ] },

    // ---------- Präsens ----------
    { id: "es_pres_ar", grp: "praesens", t: "hablar", de: "Verben auf -ar",
      explain: ["-ar weg, Endung dran: habl**o**, habl**as**, habl**a**, habl**amos**, habl**áis**, habl**an**.", "So gehen auch trabajar, estudiar, comprar, buscar, escuchar, llegar.", "Die Endung zeigt die Person. Darum fehlt yo, tú … meistens."],
      ex: [["**Hablo** alemán y **estudio** español.", "Ich spreche Deutsch und lerne Spanisch."], ["¿Dónde **trabaja** tu madre?", "Wo arbeitet deine Mutter?"]],
      tasks: [
        P("Yo ___ español. (hablar)", ["hablo", "habla", "hablas"], "yo: -o."), P("¿Tú ___ música? (escuchar)", ["escuchas", "escucha", "escucho"], "tú: -as."), P("Ana ___ en un hotel. (trabajar)", ["trabaja", "trabajas", "trabajan"], "ella: -a."),
        P("Nosotros ___ inglés. (estudiar)", ["estudiamos", "estudian", "estudiáis"], "nosotros: -amos."), P("¿Vosotros ___ pan? (comprar)", ["compráis", "compran", "compramos"], "vosotros: -áis."), P("Mis padres ___ mucho. (trabajar)", ["trabajan", "trabaja", "trabajáis"], "Sie, Mehrzahl: -an."),
        G("Yo ___ mi libro. (buscar)", "busco", "yo: -o."), G("Pablo y yo ___ con Ana. (hablar)", "hablamos", "Er und ich = wir: -amos."), G("¿Qué ___ tú? (comprar)", "compras", "tú: -as."), O("Mi hermana estudia en Madrid.", "Person, Verb, Ort.")
      ] },
    { id: "es_pres_er", grp: "praesens", t: "comer", de: "Verben auf -er",
      explain: ["-er weg, Endung dran: com**o**, com**es**, com**e**, com**emos**, com**éis**, com**en**.", "Wie bei -ar, nur mit **e** statt a.", "So gehen auch beber, leer, aprender, comprender, vender."],
      ex: [["**Como** en casa.", "Ich esse zu Hause."], ["¿Qué **lees**?", "Was liest du?"]],
      tasks: [
        P("Yo ___ agua. (beber)", ["bebo", "bebe", "bebes"], "yo: -o."), P("¿Tú ___ en el colegio? (comer)", ["comes", "comas", "come"], "tú bei -er: -es."), P("Marta ___ un libro. (leer)", ["lee", "lea", "lees"], "ella bei -er: -e."),
        P("Nosotros ___ español. (aprender)", ["aprendemos", "aprendamos", "aprenden"], "nosotros bei -er: -emos."), P("¿Vosotros ___ carne? (comer)", ["coméis", "comáis", "comís"], "vosotros bei -er: -éis."), P("Los chicos ___ zumo. (beber)", ["beben", "beban", "bebe"], "Mehrzahl bei -er: -en."),
        G("Yo no ___ la pregunta. (comprender)", "comprendo", "yo: -o."), G("¿Qué ___ tú? (beber)", "bebes", "tú: -es."), G("Ana y Diego ___ un bocadillo. (comer)", "comen", "Mehrzahl: -en."), O("Mi abuela lee un libro interesante.", "Person, Verb, dann das Ding.")
      ] },
    { id: "es_pres_ir", grp: "praesens", t: "vivir", de: "Verben auf -ir",
      explain: ["Endungen fast wie bei -er: viv**o**, viv**es**, viv**e**, viv**en**.", "Nur zwei sind anders: nosotros viv**imos**, vosotros viv**ís**.", "So gehen auch escribir, abrir, subir, recibir."],
      ex: [["**Vivimos** en Berlín.", "Wir wohnen in Berlin."], ["¿Dónde **vives**?", "Wo wohnst du?"]],
      tasks: [
        P("Yo ___ en Alemania. (vivir)", ["vivo", "vive", "vivi"], "yo: -o."), P("¿Tú ___ un mensaje? (escribir)", ["escribes", "escribis", "escribas"], "tú bei -ir: -es."), P("Nosotros ___ en Berlín. (vivir)", ["vivimos", "vivemos", "vivamos"], "nosotros bei -ir: -imos."),
        P("¿Vosotros ___ aquí? (vivir)", ["vivís", "vivéis", "viváis"], "vosotros bei -ir: -ís."), P("Pablo ___ la puerta. (abrir)", ["abre", "abri", "abra"], "él bei -ir: -e."), P("Mis abuelos ___ en Sevilla. (vivir)", ["viven", "vivin", "vivan"], "Mehrzahl bei -ir: -en."),
        G("Yo ___ una carta. (escribir)", "escribo", "yo: -o."), G("Ana y yo ___ la ventana. (abrir)", "abrimos", "Wir bei -ir: -imos."), G("¿Dónde ___ tú? (vivir)", "vives", "tú: -es."), O("Mis amigos viven en una casa grande.", "Person, Verb, Ort.")
      ] },
    { id: "es_diphthong", grp: "praesens", t: "quiero, puedo", de: "e wird ie, o wird ue",
      explain: ["Bei manchen Verben ändert sich der **Stammvokal**, wenn er betont ist: **e → ie** (qu**e**rer → qu**ie**ro), **o → ue** (p**o**der → p**ue**do).", "Das passiert bei yo, tú, él und ellos. Bei **nosotros** und **vosotros** bleibt der Vokal: qu**e**remos, p**o**déis.",
        "e → ie: querer, empezar, preferir, pensar, cerrar. o → ue: poder, dormir, volver, costar, encontrar. Nur **jugar** hat u → ue: j**ue**go."],
      vgl: ["Merkhilfe: Die geänderten Formen bilden in der Tabelle einen **Schuh**. nosotros und vosotros stehen außerhalb."],
      ex: [["¿**Quieres** un helado? – No **puedo**.", "Möchtest du ein Eis? – Ich kann nicht."], ["**Jugamos** al tenis, pero Pablo **juega** al fútbol.", "Wir spielen Tennis, aber Pablo spielt Fußball."]],
      tasks: [
        P("Yo ___ un zumo. (querer)", ["quiero", "quero", "queremos"], "e → ie: quiero."), P("Nosotros ___ ir al cine. (querer)", ["queremos", "quieremos", "quieren"], "Bei nosotros bleibt der Vokal."), P("¿Tú ___ venir? (poder)", ["puedes", "podes", "puede"], "o → ue: puedes."),
        P("¿Vosotros ___ hablar más alto? (poder)", ["podéis", "puedéis", "pueden"], "Bei vosotros bleibt der Vokal."), P("La clase ___ a las ocho. (empezar)", ["empieza", "empeza", "empiezo"], "e → ie: empieza."), P("Mis hermanos ___ mucho. (dormir)", ["duermen", "dormen", "duermes"], "o → ue: duermen."),
        P("Ana ___ al tenis. (jugar)", ["juega", "juga", "joga"], "u → ue: juega."), G("Yo no ___ ir a la fiesta. (poder)", "puedo", "o → ue: puedo."), G("Mi hermana y yo ___ al fútbol. (jugar)", "jugamos", "Bei nosotros bleibt der Vokal."), G("¿Qué ___ tú, carne o pescado? (preferir)", "prefieres", "e → ie: prefieres.")
      ] },
    { id: "es_e_i", grp: "praesens", t: "pido", de: "e wird i",
      explain: ["Einige Verben auf **-ir** ändern **e → i**: p**e**dir → p**i**do, p**i**des, p**i**de, p**i**den.", "Bei **nosotros** und **vosotros** bleibt das e: p**e**dimos, p**e**dís.", "So gehen auch **repetir, servir, seguir** (yo si**g**o) und **vestirse**."],
      vgl: ["„bitten um, bestellen“ = **pedir**, „fragen“ = **preguntar**. Ich **bitte um** Hilfe = **pido** ayuda. Ein „um“ brauchst du nicht."],
      ex: [["Siempre **pido** agua.", "Ich bestelle immer Wasser."], ["¿Qué **pedís**?", "Was bestellt ihr?"], ["La profesora **repite** la palabra.", "Die Lehrerin wiederholt das Wort."]],
      tasks: [
        P("Yo ___ una pizza. (pedir)", ["pido", "pedo", "piedo"], "e → i: pido."), P("Nosotros ___ agua. (pedir)", ["pedimos", "pidimos", "pedemos"], "Bei nosotros bleibt das e."), P("¿Tú ___ postre? (pedir)", ["pides", "pedes", "piedes"], "e → i: pides."),
        P("El camarero ___ la comida. (servir)", ["sirve", "serve", "sierve"], "e → i: sirve."), P("¿Vosotros ___ la pregunta? (repetir)", ["repetís", "repitís", "repiten"], "Bei vosotros bleibt das e."), P("Los chicos ___ helado. (pedir)", ["piden", "peden", "pieden"], "e → i: piden."),
        P("„Ich bitte um Hilfe.“", ["Pido ayuda.", "Pregunto ayuda.", "Pido para ayuda."], "bitten um = pedir, ohne Zusatz."), G("Ana ___ la palabra. (repetir)", "repite", "e → i: repite."), G("Mi amigo y yo ___ dos zumos. (pedir)", "pedimos", "Bei nosotros bleibt das e."), G("¿Qué ___ tú? (pedir)", "pides", "e → i: pides.")
      ] },
    { id: "es_reflexiv", grp: "praesens", t: "me levanto", de: "Reflexive Verben",
      explain: ["Zu einem reflexiven Verb gehört ein Pronomen: **me** levanto, **te** levantas, **se** levanta, **nos** levantamos, **os** levantáis, **se** levantan.", "Das Pronomen steht **vor** dem Verb. In der Grundform hängt es hinten: levantar**se**.", "Bei zwei Verben geht beides: **Me** voy a duchar oder voy a duchar**me**.", "Häufig: levantarse, ducharse, acostarse (o → ue), despertarse (e → ie), vestirse (e → i), llamarse."],
      vgl: ["Nicht jedes reflexive Verb ist es auch im Deutschen: **levantarse** = aufstehen, **llamarse** = heißen, **acostarse** = ins Bett gehen.", "Körperteile stehen mit Artikel: Me lavo **las** manos, nicht ~~mis manos~~."],
      ex: [["**Me levanto** a las siete.", "Ich stehe um sieben auf."], ["¿A qué hora **te acuestas**?", "Wann gehst du ins Bett?"]],
      tasks: [
        P("Yo ___ levanto a las siete.", ["me", "se", "te"], "yo: me."), P("Ana ___ ducha por la mañana.", ["se", "me", "su"], "ella: se."), P("Nosotros ___ levantamos tarde.", ["nos", "nosotros", "se"], "nosotros: nos."), P("¿Vosotros ___ acostáis a las diez?", ["os", "vos", "se"], "vosotros: os."),
        P("Mis padres ___ temprano. (levantarse)", ["se levantan", "levantan se", "nos levantan"], "Das Pronomen steht vor dem Verb."), P("¿Tú ___ a las once? (acostarse)", ["te acuestas", "te acostas", "se acuestas"], "te und o → ue."), P("„Ich wasche mir die Hände.“", ["Me lavo las manos.", "Me lavo mis manos.", "Lavo me las manos."], "Körperteile mit Artikel."),
        P("Tengo que ___. (mich duschen)", ["ducharme", "ducharse", "me ducho"], "Das Pronomen hängt an der Grundform und passt zur Person."), G("¿Cómo ___ llamas?", "te", "tú: te."), O("Mi hermano se levanta a las seis.", "Pronomen vor dem Verb.")
      ] },

    // ---------- Verbverbindungen und Verbpaare ----------
    { id: "es_tener_que", grp: "verbindung", t: "tener que + infinitivo", de: "Müssen",
      explain: ["**tener que + Grundform** = **müssen**: **Tengo que** estudiar.", "tener passt sich an: tengo, tienes, tiene, tenemos, tenéis, tienen. Das **que** bleibt immer.", "**no tener que** = **nicht müssen**, nicht brauchen. **hay que** = man muss."],
      vgl: ["Im Deutschen steht die Grundform am Ende: Ich **muss** heute viel **lernen**. Im Spanischen folgt sie direkt: **Tengo que estudiar** mucho hoy."],
      ex: [["**Tengo que hacer** los deberes.", "Ich muss die Hausaufgaben machen."], ["No **tienes que venir**.", "Du musst nicht kommen."]],
      tasks: [
        P("Yo ___ estudiar. (muss)", ["tengo que", "tengo", "tengo de"], "müssen = tener que."), P("Ana tiene que ___ a casa.", ["ir", "va", "yendo"], "Danach steht die Grundform."), P("Nosotros ___ que comprar pan.", ["tenemos", "tienen", "tenéis"], "nosotros tenemos."), P("¿Vosotros ___ que trabajar hoy?", ["tenéis", "tienen", "tenemos"], "vosotros tenéis."),
        P("Mis padres ___ trabajar mucho.", ["tienen que", "tiene que", "tienen"], "Mehrzahl: tienen que."), P("„Du musst nicht kommen.“", ["No tienes que venir.", "Tienes que no venir.", "No tienes venir."], "no steht vor tienes."), P("„Ich muss heute kochen.“", ["Hoy tengo que cocinar.", "Hoy tengo cocinar que.", "Hoy tengo que cocino."], "tener que + Grundform."),
        G("Tengo ___ hacer los deberes.", "que", "tener que."), G("¿Tú ___ que estudiar? (tener)", "tienes", "tú tienes."), O("Pablo y yo tenemos que ayudar en casa.", "tener que, dann die Grundform.")
      ] },
    { id: "es_ir_a", grp: "verbindung", t: "ir a + infinitivo", de: "Was du vorhast",
      explain: ["**ir a + Grundform** sagt, was jemand **vorhat** oder was gleich passiert: **Voy a** jugar.", "ir passt sich an: **voy, vas, va, vamos, vais, van**. Das **a** darf nicht fehlen.", "Signalwörter: mañana, esta tarde, el fin de semana."],
      vgl: ["Im Deutschen nehmen wir oft einfach die Gegenwart: Morgen **spiele** ich. Oder: Ich **werde** spielen. Beides passt zu **voy a jugar**."],
      ex: [["Mañana **voy a visitar** a mi abuela.", "Morgen besuche ich meine Oma."], ["¿Qué **vais a hacer** el sábado?", "Was macht ihr am Samstag?"]],
      tasks: [
        P("Mañana yo ___ a jugar al tenis.", ["voy", "va", "vas"], "yo voy."), P("Ana va ___ leer un libro.", ["a", "–", "de"], "Das a darf nicht fehlen."), P("Vamos a ___ una película.", ["ver", "vemos", "viendo"], "Nach ir a steht die Grundform."), P("¿Qué ___ a hacer tú esta tarde?", ["vas", "va", "voy"], "tú vas."),
        P("Mis amigos ___ a venir mañana.", ["van", "va", "vamos"], "Mehrzahl: van."), P("¿Vosotros ___ a comer en casa?", ["vais", "vas", "van"], "vosotros vais."), P("„Ich werde nicht kommen.“", ["No voy a venir.", "Voy a no vengo.", "No voy venir."], "no steht vor voy."),
        G("Mi hermana y yo ___ a cocinar. (ir)", "vamos", "nosotros vamos."), G("Esta tarde voy ___ estudiar.", "a", "ir a + Grundform."), O("Mañana vamos a comprar un regalo.|Vamos a comprar un regalo mañana.|Vamos mañana a comprar un regalo.", "ir a, dann die Grundform.")
      ] },
    { id: "es_acabar_de", grp: "verbindung", t: "acabar de + infinitivo", de: "Gerade eben",
      explain: ["**acabar de + Grundform** = etwas **gerade eben** getan haben: **Acabo de** comer.", "acabar steht im **Präsens**, obwohl es schon vorbei ist: acabo, acabas, acaba, acabamos, acabáis, acaban."],
      vgl: ["Im Deutschen nehmen wir die Vergangenheit: Ich **habe gerade gegessen**. Im Spanischen steht das **Präsens** von acabar."],
      ex: [["**Acabo de llegar**.", "Ich bin gerade angekommen."], ["Ana **acaba de llamar**.", "Ana hat gerade angerufen."]],
      tasks: [
        P("Yo ___ de comer.", ["acabo", "acaba", "acabé a"], "yo acabo."), P("Pablo acaba ___ llegar.", ["de", "a", "que"], "acabar de."), P("Acabamos de ___ una película.", ["ver", "vemos", "viendo"], "Danach steht die Grundform."), P("Mis padres ___ de salir.", ["acaban", "acaba", "acabamos"], "Mehrzahl: acaban."),
        P("Was heißt: Acabo de hablar con Ana?", ["Ich habe gerade mit Ana gesprochen.", "Ich spreche gleich mit Ana.", "Ich höre auf, mit Ana zu sprechen."], "acabar de = gerade eben getan haben."), P("„Sie ist gerade aufgestanden.“", ["Acaba de levantarse.", "Acaba levantarse.", "Está de levantarse."], "acabar de + Grundform."),
        P("Was kommt noch?", ["Voy a comer.", "Acabo de comer."], "ir a = gleich, acabar de = gerade eben."), G("¿Tú ___ de llegar? (acabar)", "acabas", "tú acabas."), G("Acabo ___ comprar pan.", "de", "acabar de."), O("Mi hermana acaba de hacer los deberes.", "acabar de, dann die Grundform.")
      ] },
    { id: "es_gerundio", grp: "verbindung", t: "estar + gerundio", de: "Was gerade passiert",
      explain: ["**estar + gerundio** = was **gerade jetzt** passiert: Ana **está leyendo**.", "-ar → **-ando**: hablando. -er/-ir → **-iendo**: comiendo, viviendo.", "Zwischen zwei Vokalen steht **y**: leer → le**y**endo, oír → o**y**endo.", "Einige ändern den Vokal: dormir → d**u**rmiendo, pedir → p**i**diendo, decir → d**i**ciendo."],
      vgl: ["Im Deutschen sagst du „Ich lese **gerade**“ oder „Ich bin **am Lesen**“. Für Gewohnheiten nimmst du weiter das Präsens: **Leo** todos los días."],
      ex: [["¿Qué **estás haciendo**? – **Estoy comiendo**.", "Was machst du gerade? – Ich esse gerade."], ["Los chicos **están jugando** en el parque.", "Die Kinder spielen gerade im Park."]],
      tasks: [
        P("Ana está ___ por teléfono. (hablar)", ["hablando", "habliendo", "hablar"], "-ar: -ando."), P("Estoy ___ un bocadillo. (comer)", ["comiendo", "comando", "comer"], "-er: -iendo."), P("Pablo está ___ un libro. (leer)", ["leyendo", "leiendo", "leando"], "Zwischen Vokalen: y."),
        P("El bebé está ___. (dormir)", ["durmiendo", "dormiendo", "duermiendo"], "o → u: durmiendo."), P("Nosotros ___ trabajando.", ["estamos", "somos", "están"], "estar + gerundio, nicht ser."), P("¿Qué ___ haciendo tú?", ["estás", "eres", "está"], "tú estás."),
        P("Jetzt gerade oder jeden Tag? Estoy desayunando.", ["jetzt gerade", "jeden Tag"], "estar + gerundio = gerade jetzt."), G("Mi hermana está ___ una carta. (escribir)", "escribiendo", "-ir: -iendo."), G("Los chicos ___ jugando. (estar)", "están", "Mehrzahl: están."), O("Mi madre está cocinando.", "estar, dann das gerundio.")
      ] },
    { id: "es_saber_poder", grp: "verbindung", t: "¿saber o poder?", de: "Zwei Wörter für können",
      explain: ["**saber + Grundform** = etwas **gelernt** haben, können: **Sé** nadar.", "**poder + Grundform** = **möglich** sein, gerade können oder dürfen: Hoy no **puedo** nadar.", "saber: **sé**, sabes, sabe, sabemos, sabéis, saben. saber heißt auch **wissen**."],
      vgl: ["Im Deutschen heißt beides „können“. Frage dich: Hast du es **gelernt**? Dann saber. Geht es **gerade** oder ist es **erlaubt**? Dann poder."],
      ex: [["Mi hermano **sabe** tocar la guitarra.", "Mein Bruder kann Gitarre spielen (er hat es gelernt)."], ["No **puedo** venir, estoy enfermo.", "Ich kann nicht kommen, ich bin krank."], ["¿**Puedo** abrir la ventana?", "Darf ich das Fenster öffnen?"]],
      tasks: [
        P("Ana tiene tres años y ya ___ leer.", ["sabe", "puede", "conoce"], "Gelernt: saber."), P("No ___ ir a la fiesta, tengo que estudiar.", ["puedo", "sé", "sabo"], "Nicht möglich: poder."), P("Yo ___ hablar español. (gelernt)", ["sé", "sabo", "puede"], "yo sé."), P("¿___ abrir la puerta, por favor? (Kannst du)", ["Puedes", "Sabes", "Sé"], "Bitte: poder."),
        P("Mi abuelo no ___ nadar. (nie gelernt)", ["sabe", "conoce", "saben"], "Er hat es nicht gelernt: saber."), P("¿___ dónde está Pablo? (Weißt du)", ["Sabes", "Puedes", "Conoces"], "wissen = saber."), P("En la biblioteca no ___ hablar alto. (dürft ihr)", ["podéis", "sabéis", "sabes"], "dürfen = poder."),
        P("Tengo el brazo roto. Hoy no ___ escribir.", ["puedo", "sé", "sabe"], "Gerade nicht möglich: poder."), G("¿Tú ___ tocar el piano? (gelernt)", "sabes", "tú sabes."), O("Mi hermana sabe cocinar muy bien.", "saber, dann die Grundform.")
      ] },
    { id: "es_ir_venir", grp: "verbindung", t: "ir / venir, llevar / traer", de: "Hin oder her",
      explain: ["Es zählt, **wo du gerade bist**.", "**venir** (kommen) und **traer** (mitbringen) = **hierher**, zu mir.", "**ir** (gehen) und **llevar** (hinbringen) = **dorthin**, weg von mir.", "venir: **vengo**, vienes, viene, venimos, venís, vienen. traer: **traigo**, traes, trae …"],
      vgl: ["Ruft dich jemand, sagst du auf Deutsch „Ich **komme**!“. Auf Spanisch gehst du von dir weg: **¡Voy!**, nicht ~~¡Vengo!~~"],
      ex: [["¿**Vienes** a mi casa? – Sí, **voy** a las cinco.", "Kommst du zu mir? – Ja, ich komme um fünf."], ["El camarero **trae** la comida.", "Der Kellner bringt das Essen (zu uns)."], ["**Llevo** a mi hermano al colegio.", "Ich bringe meinen Bruder in die Schule."]],
      tasks: [
        P("Estoy en casa. Mis amigos ___ a mi casa.", ["vienen", "van", "llevan"], "Hierher zu mir: venir."), P("Estoy en casa. Mañana ___ a Madrid.", ["voy", "vengo", "traigo"], "Weg von hier: ir."), P("¡Pablo, la comida! – ¡Ya ___!", ["voy", "vengo", "traigo"], "Du gehst zum anderen hin: ¡Voy!"), P("Camarero, ¿me ___ un agua, por favor?", ["trae", "lleva", "viene"], "Hierher bringen: traer."),
        P("Voy a la fiesta de Ana y ___ una tarta.", ["llevo", "traigo", "vengo"], "Dorthin bringen: llevar."), P("¿Me ___ el libro aquí?", ["traes", "llevas", "vas"], "Hierher: traer."), P("Yo ___ del colegio. (venir)", ["vengo", "veno", "viengo"], "yo vengo."), P("Welches Wort passt zu „aquí“?", ["venir", "ir", "llevar"], "venir = hierher kommen."),
        G("Ana ___ hoy a mi casa. (kommt)", "viene", "ella viene."), O("Mi padre lleva a mi hermana al colegio.", "Dorthin bringen: llevar.")
      ] },

    // ---------- Gefallen und Objekte ----------
    { id: "es_gusta", grp: "objekt", t: "me gusta", de: "Mir gefällt, ich mag",
      explain: ["Me gusta heißt wörtlich „**mir gefällt**“: **Me gusta** el cine.", "**me, te, le, nos, os, les** sagt, **wem** etwas gefällt.", "Vor Tätigkeiten steht die **Grundform**: Me gusta **leer**.", "Verneint: **No** me gusta. Nomen stehen mit **Artikel**: Me gusta **el** chocolate."],
      vgl: ["Im Deutschen: **Ich** mag Musik. Im Spanischen: **Mir** gefällt die Musik. Darum nie ~~Yo gusto~~."],
      ex: [["**Me gusta** la música.", "Ich mag Musik."], ["¿**Te gusta** bailar?", "Tanzt du gern?"], ["A Ana **no le gusta** el café.", "Ana mag keinen Kaffee."]],
      tasks: [
        P("„Ich mag das Kino.“", ["Me gusta el cine.", "Yo gusto el cine.", "Me gusto el cine."], "Mir gefällt: me gusta."), P("¿___ gusta el fútbol? (dir)", ["Te", "Tú", "Tu"], "dir = te."), P("A Pablo ___ gusta leer.", ["le", "se", "lo"], "ihm = le."), P("Nos gusta ___. (tanzen)", ["bailar", "bailamos", "bailando"], "Nach gusta steht die Grundform."),
        P("Me gusta ___ chocolate.", ["el", "–", "un"], "Nach gusta steht der Artikel."), P("„Ich tanze nicht gern.“", ["No me gusta bailar.", "Me no gusta bailar.", "Me gusta no bailar."], "no steht vor me."), P("A mis padres ___ gusta viajar.", ["les", "le", "los"], "ihnen = les."), P("¿A vosotros ___ gusta la playa?", ["os", "vos", "les"], "euch = os."),
        G("A nosotros ___ gusta el helado.", "nos", "uns = nos."), O("No me gusta el café.", "no steht vor me.")
      ] },
    { id: "es_gustan", grp: "objekt", t: "¿gusta o gustan?", de: "Eins oder mehrere, auch encantar",
      explain: ["Gefällt **eine** Sache oder eine **Tätigkeit**: **gusta**. Gefallen **mehrere** Dinge: **gustan**.", "Me gust**a** el perro. Me gust**an** los perros.", "Auch bei mehreren Tätigkeiten bleibt es **gusta**: Me gusta cantar y bailar.", "**encantar** (lieben, total gern mögen) geht genauso: Me **encanta** el mar. Me **encantan** los gatos. Dazu passt kein mucho."],
      vgl: ["Es zählt, **was** gefällt, nicht **wem**: Nos gust**a** el cine, denn el cine ist Einzahl."],
      ex: [["Me **gustan** los animales.", "Ich mag Tiere."], ["A Ana le **encanta** nadar.", "Ana schwimmt total gern."]],
      tasks: [
        P("Me ___ los perros.", ["gustan", "gusta", "gusto"], "los perros: Mehrzahl."), P("Me ___ la música.", ["gusta", "gustan", "gusto"], "la música: Einzahl."), P("Nos ___ el cine.", ["gusta", "gustan", "gustamos"], "Es zählt el cine: Einzahl."), P("A Ana le ___ las naranjas.", ["gustan", "gusta", "gustas"], "las naranjas: Mehrzahl."),
        P("Me ___ cantar y bailar.", ["gusta", "gustan", "gusto"], "Tätigkeiten: gusta."), P("Me ___ los gatos. (ich liebe)", ["encantan", "encanta", "encanto"], "los gatos: encantan."), P("Welcher Satz ist richtig?", ["Me encanta el mar.", "Me encanta mucho el mar.", "Yo encanto el mar."], "encantar ist schon stark, ohne mucho."),
        G("¿Te ___ los libros? (gustar)", "gustan", "los libros: Mehrzahl."), G("A mis padres les ___ viajar. (encantar)", "encanta", "Tätigkeit: encanta."), O("Me gustan mucho los animales.|Los animales me gustan mucho.", "los animales: gustan.")
      ] },
    { id: "es_a_mi_me", grp: "objekt", t: "a mí me gusta", de: "Betonen, wem etwas gefällt",
      explain: ["Zum **Betonen** steht vorne zusätzlich: **a mí** me, **a ti** te, **a él / a ella / a usted** le, **a nosotros** nos, **a vosotros** os, **a ellos** les.", "Das kurze Pronomen (me, te, le …) **bleibt trotzdem** stehen: A mí **me** gusta.", "Nennst du einen Namen, braucht es auch das a: **A Ana** le gusta leer.", "**mí** hat einen Akzent, **ti** nicht."],
      vgl: ["Im Deutschen sagst du nur einmal „mir“. Im Spanischen steht es **doppelt**: **A mí me** gusta."],
      ex: [["**A mí me** gusta el té, pero **a ella le** gusta el café.", "Ich mag Tee, aber sie mag Kaffee."], ["¿Y **a ti**?", "Und du?"]],
      tasks: [
        P("A ___ me gusta el tenis.", ["mí", "mi", "yo"], "mí mit Akzent."), P("¿A ___ te gusta el café?", ["ti", "tú", "tí"], "ti ohne Akzent."), P("___ Pablo le gusta el fútbol.", ["A", "–", "De"], "Vor dem Namen steht a."), P("A mí ___ gusta leer.", ["me", "–", "mi"], "Das kurze Pronomen bleibt."),
        P("A nosotros ___ gusta la playa.", ["nos", "se", "os"], "a nosotros nos."), P("A ellas ___ gustan los perros.", ["les", "le", "las"], "a ellas les."), P("„Ana mag Tee.“", ["A Ana le gusta el té.", "Ana gusta el té.", "Ana le gusta el té."], "A + Name + le."), P("Me gusta el arroz. ¿Y ___?", ["a ti", "tú", "ti"], "Bei gustar: a ti."),
        G("A ella ___ gusta bailar.", "le", "a ella le."), O("A mi hermana le gusta mucho cantar.", "A + Person + le.")
      ] },
    { id: "es_a_person", grp: "objekt", t: "Busco a Ana", de: "a vor Personen",
      explain: ["Ist das Objekt eine **Person**, steht davor **a**: Busco **a** Ana.", "Bei **Dingen** steht kein a: Busco mi libro.", "Aus a + el wird **al**: Busco **al** profesor.", "Auch das eigene Haustier bekommt oft ein a: Busco **a** mi perro."],
      vgl: ["Im Deutschen gibt es das nicht: Ich suche Ana. Ich suche mein Buch. Beide Sätze sind gleich gebaut."],
      aus: ["Nach **tener** und **hay** steht kein a: **Tengo** un hermano."],
      ex: [["Busco **a** mi hermana.", "Ich suche meine Schwester."], ["Busco mi mochila.", "Ich suche meinen Rucksack."], ["¿**A** quién buscas?", "Wen suchst du?"]],
      tasks: [
        P("Busco ___ Pablo.", ["a", "al", "de"], "Person: a."), P("Welcher Satz ist richtig?", ["Busco mi libro.", "Busco a mi libro."], "Ding: kein a."), P("Welcher Satz ist richtig?", ["Busco a mi hermano.", "Busco mi hermano."], "Person: a."),
        P("Busco ___ profesor.", ["al", "a el", "el"], "Person: a + el = al."), P("Welcher Satz ist richtig?", ["Tengo dos hermanos.", "Tengo a dos hermanos."], "Nach tener steht kein a."), P("Escucho ___ profesora.", ["a la", "la", "al"], "Person: a la."),
        P("Welcher Satz ist richtig?", ["Escucho música.", "Escucho a música."], "Ding: kein a."), P("„Wen suchst du?“", ["¿A quién buscas?", "¿Quién buscas?", "¿Qué buscas?"], "Frage nach einer Person als Objekt: a quién."),
        G("Miro ___ los chicos. (Person!)", "a", "Personen: a."), O("Mi padre busca a su hermana.", "Person als Objekt: a.")
      ] },
    { id: "es_obj_dir", grp: "objekt", t: "lo, la, los, las", de: "Ihn, sie, es",
      explain: ["Statt das Nomen zu wiederholen, nimmst du ein Pronomen: el libro → **lo**, la carta → **la**, los libros → **los**, las cartas → **las**.", "Für Personen: **me, te, lo / la, nos, os, los / las**.", "Es steht **vor** dem Verb: **Lo** compro. Mit no: No **lo** compro.", "Bei Grundform, gerundio und bejahtem Imperativ kann oder muss es **hinten** hängen: Quiero comprar**lo**. ¡Cómpra**lo**!"],
      vgl: ["Im Deutschen steht es hinter dem Verb: Ich kaufe **es**. Im Spanischen davor: **Lo** compro.", "Es zählt das spanische Geschlecht: der Tisch = la mesa → **la**."],
      aus: ["Für einen Mann hörst du in Spanien auch **le**: Le veo. Beides ist erlaubt."],
      ex: [["¿Tienes el móvil? – Sí, **lo** tengo.", "Hast du das Handy? – Ja, ich habe es."], ["¿Las naranjas? **Las** compro mañana.", "Die Orangen? Ich kaufe sie morgen."]],
      tasks: [
        P("¿Tienes el libro? – Sí, ___ tengo.", ["lo", "la", "el"], "el libro: lo."), P("¿Compras la leche? – Sí, ___ compro.", ["la", "lo", "le"], "la leche: la."), P("¿Dónde están los zapatos? No ___ veo.", ["los", "las", "les"], "los zapatos: los."), P("¿Las llaves? ___ tiene Ana.", ["Las", "Los", "Les"], "las llaves: las."),
        P("„Ich kaufe es nicht.“ (el pan)", ["No lo compro.", "Lo no compro.", "No compro lo."], "no, Pronomen, Verb."), P("Quiero el jersey. Voy a ___.", ["comprarlo", "lo comprar", "comprarla"], "An der Grundform hängt es hinten."), P("¿___ ves? Estoy aquí. (mich)", ["Me", "Yo", "Mí"], "mich = me."),
        G("¿La mesa? ___ limpio yo. (ihn)", "La", "la mesa: la, auch wenn es „der Tisch“ heißt."), G("¿Los deberes? ___ hago ahora. (sie)", "Los", "los deberes: los."), O("No lo compro hoy.|Hoy no lo compro.", "Pronomen vor dem Verb.")
      ] },
    { id: "es_obj_ind", grp: "objekt", t: "le, les", de: "Ihm, ihr, ihnen",
      explain: ["**Wem?** **me, te, le, nos, os, les**: **Le** doy el libro = Ich gebe ihm oder ihr das Buch.", "**le** heißt ihm, ihr und Ihnen (eine Person), **les** heißt ihnen und Ihnen (mehrere).", "Sie stehen **vor** dem Verb oder hängen an der Grundform: Voy a dar**le** un regalo.", "Nennst du die Person dazu, bleibt le meistens stehen: **Le** doy el libro **a Ana**."],
      vgl: ["Im Deutschen unterscheiden wir ihm und ihr. Im Spanischen heißt beides **le**.", "Wen oder was? → lo, la. **Wem?** → le."],
      ex: [["**Le** escribo un mensaje a mi abuela.", "Ich schreibe meiner Oma eine Nachricht."], ["¿**Me** das el pan?", "Gibst du mir das Brot?"]],
      tasks: [
        P("Escribo a Ana. = ___ escribo.", ["Le", "La", "Se"], "wem? ihr = le."), P("Doy el libro a mis amigos. = ___ doy el libro.", ["Les", "Los", "Le"], "wem? ihnen = les."), P("¿___ das el móvil, por favor? (mir)", ["Me", "Mi", "Yo"], "mir = me."), P("Pablo ___ compra un helado a su hermana.", ["le", "la", "les"], "wem? ihr = le."),
        P("Mis abuelos ___ dan un regalo a nosotros.", ["nos", "os", "les"], "uns = nos."), P("„Ich gebe ihm das Buch.“", ["Le doy el libro.", "Lo doy el libro.", "Doy le el libro."], "wem? le, vor dem Verb."), P("Voy a ___ una carta. (ihnen schreiben)", ["escribirles", "escribirlos", "les escribir"], "An der Grundform hängt es hinten: les."),
        G("El camarero ___ trae la comida. (euch)", "os", "euch = os."), G("¿Qué ___ pasa? (dir)", "te", "dir = te."), O("Le doy un regalo a mi madre.|Le doy a mi madre un regalo.", "le vor dem Verb.")
      ] },
    { id: "es_pron_praep", grp: "objekt", t: "conmigo, contigo", de: "Mit mir, mit dir",
      explain: ["Nach **para, de, a, sin, por** stehen: **mí, ti**, él, ella, usted, nosotros, vosotros, ellos, ellas.", "Nur **mí** und **ti** sehen anders aus als yo und tú. mí hat einen Akzent, ti nicht.", "Mit **con** gibt es Sonderformen: **conmigo** = mit mir, **contigo** = mit dir. Sonst normal: **con él**, con nosotros."],
      vgl: ["Falsch sind ~~con mí~~ und ~~con yo~~. Es heißt **conmigo**."],
      ex: [["¿Vienes **conmigo**?", "Kommst du mit mir?"], ["El regalo es **para ti**.", "Das Geschenk ist für dich."], ["Vamos **con ella**.", "Wir gehen mit ihr."]],
      tasks: [
        P("¿Quieres jugar ___? (mit mir)", ["conmigo", "con mí", "con yo"], "mit mir = conmigo."), P("Voy ___ al cine. (mit dir)", ["contigo", "con ti", "con tú"], "mit dir = contigo."), P("El helado es para ___. (mich)", ["mí", "yo", "mi"], "Nach para: mí mit Akzent."), P("Este libro es para ___. (dich)", ["ti", "tú", "tí"], "Nach para: ti ohne Akzent."),
        P("Vivo con ___. (ihnen, meinen Großeltern)", ["ellos", "les", "los"], "con + ellos."), P("No voy sin ___. (sie, Ana)", ["ella", "la", "su"], "sin + ella."), P("Ana viene ___. (mit uns)", ["con nosotros", "connosotros", "con nos"], "con nosotros bleibt getrennt."), P("Hablo mucho de ___. (dir)", ["ti", "tú", "te"], "de + ti."),
        G("¿Vienes ___? (mit mir)", "conmigo", "mit mir = conmigo."), O("Mi hermano quiere ir contigo.", "mit dir = contigo.")
      ] },

    // ---------- Imperativ ----------
    { id: "es_imp_sg", grp: "imperativ", t: "¡Habla!", de: "Einen auffordern (tú)",
      explain: ["So forderst du **eine** Person auf, die du duzt. Die Form sieht aus wie **er/sie** im Präsens: habla → **¡Habla!**, come → **¡Come!**, escribe → **¡Escribe!**", "Verben mit Stammwechsel behalten ihn: **¡Cierra** la puerta!", "Pronomen hängen **hinten**: ¡Mira**me**! Oft kommt ein Akzent dazu: ¡Láva**te**!"],
      vgl: ["Im Deutschen: du sprichst → **Sprich!** Im Spanischen fällt einfach das **-s** der tú-Form weg: habla**s** → ¡Habla!"],
      ex: [["**¡Escucha!**", "Hör zu!"], ["**Abre** la ventana, por favor.", "Mach bitte das Fenster auf."], ["**¡Levántate!**", "Steh auf!"]],
      tasks: [
        P("¡___ más alto, Pablo! (hablar)", ["Habla", "Hablas", "Hablar"], "Die tú-Form ohne -s."), P("¡___ la fruta, Ana! (comer)", ["Come", "Comes", "Coma tú"], "Die tú-Form ohne -s."), P("¡___ tu nombre! (escribir)", ["Escribe", "Escribes", "Escribir"], "Die tú-Form ohne -s."),
        P("¡___ la puerta! (cerrar)", ["Cierra", "Cerra", "Cierras"], "Der Stammwechsel bleibt: e → ie."), P("„Schau mich an!“", ["¡Mírame!", "¡Me mira!", "¡Mira yo!"], "Das Pronomen hängt hinten."), P("„Steh auf!“", ["¡Levántate!", "¡Te levanta!", "¡Levanta se!"], "Das Pronomen hängt hinten."),
        P("Welcher Satz ist eine Aufforderung?", ["¡Lee el texto!", "Lees el texto."], "Ohne -s ist es der Imperativ."), G("¡___ la ventana, Marta! (abrir)", "Abre", "Die tú-Form ohne -s."), G("¡___ un kilo de tomates! (comprar)", "Compra", "Die tú-Form ohne -s."), O("Escribe un mensaje a tu abuela.|Escribe a tu abuela un mensaje.", "Der Imperativ steht vorne.")
      ] },
    { id: "es_imp_pl", grp: "imperativ", t: "¡Hablad!", de: "Mehrere auffordern (vosotros)",
      explain: ["So forderst du **mehrere** Personen auf, die du duzt. Aus dem **-r** der Grundform wird **-d**: habla**r** → **¡Hablad!**, come**r** → **¡Comed!**, escribi**r** → **¡Escribid!**", "Das gilt für **alle** Verben, auch für unregelmäßige: haced, id, tened.", "Bei reflexiven Verben fällt das d weg: levantad + os → **¡Levantaos!**"],
      vgl: ["Im Deutschen sind „ihr sprecht“ und „Sprecht!“ gleich. Im Spanischen nicht: **habláis** → ¡Hab**lad**!"],
      aus: ["In Lateinamerika sagt man dafür die ustedes-Form: ¡Hablen!"],
      ex: [["**Escuchad**, por favor.", "Hört bitte zu."], ["**¡Abrid** los libros!", "Macht die Bücher auf!"], ["**¡Sentaos!**", "Setzt euch!"]],
      tasks: [
        P("¡___ más alto, chicos! (hablar)", ["Hablad", "Habláis", "Habla"], "Aus -r wird -d."), P("¡___ la verdura, chicas! (comer)", ["Comed", "Coméis", "Comad"], "Aus -r wird -d."), P("¡___ el texto! (escribir, ihr)", ["Escribid", "Escribed", "Escribís"], "Aus -r wird -d."),
        P("¡___ los deberes, chicos! (hacer)", ["Haced", "Haz", "Hacéis"], "Auch unregelmäßige Verben: Aus -r wird -d."), P("„Steht auf!“", ["¡Levantaos!", "¡Levantados!", "¡Os levantáis!"], "Vor os fällt das d weg."), P("Du redest mit zwei Freunden.", ["¡Mirad!", "¡Mira!", "¡Miráis!"], "Mehrere Personen: -d."),
        P("Du redest mit einer Freundin.", ["¡Ven aquí!", "¡Venid aquí!", "¡Vienes aquí!"], "Eine Person: Kurzform."), G("¡___ la puerta, chicos! (cerrar)", "Cerrad", "Aus -r wird -d, ohne Stammwechsel."), G("¡___ los libros, chicas! (abrir)", "Abrid", "Aus -r wird -d."), O("Escuchad la canción, por favor.|Por favor, escuchad la canción.", "Der Imperativ mit -d.")
      ] },
    { id: "es_imp_unreg", grp: "imperativ", t: "pon, haz, sal, ten", de: "Unregelmäßige Kurzformen",
      explain: ["Acht Verben haben bei **tú** eine **Kurzform**: decir → **di**, hacer → **haz**, ir → **ve**, poner → **pon**, salir → **sal**, ser → **sé**, tener → **ten**, venir → **ven**.", "Bei **vosotros** sind sie regelmäßig: decid, haced, id, poned, salid, sed, tened, venid.", "Mit Pronomen: **Dime** (sag mir), **Hazlo** (mach es), **Ponte** la chaqueta (zieh dir die Jacke an)."],
      ex: [["**Haz** los deberes.", "Mach die Hausaufgaben."], ["**Ven** aquí y **dime** la verdad.", "Komm her und sag mir die Wahrheit."], ["**Pon** la mesa, por favor.", "Deck bitte den Tisch."]],
      tasks: [
        P("¡___ los deberes, Ana! (hacer)", ["Haz", "Hace", "Has"], "hacer → haz."), P("¡___ aquí, Pablo! (venir)", ["Ven", "Viene", "Vene"], "venir → ven."), P("¡___ la mesa, por favor! (poner)", ["Pon", "Pone", "Pones"], "poner → pon."), P("¡___ la verdad! (decir)", ["Di", "Dice", "Dí tú"], "decir → di."),
        P("¡___ a la tienda! (ir)", ["Ve", "Va", "Vas"], "ir → ve."), P("¡___ cuidado! (tener)", ["Ten", "Tiene", "Tene"], "tener → ten."), P("¡___ de la casa! (salir)", ["Sal", "Sale", "Salte"], "salir → sal."), P("„Sag mir!“", ["¡Dime!", "¡Me di!", "¡Díceme!"], "di + me."),
        G("¡___ paciencia, Marta! (tener)", "Ten", "tener → ten."), O("Pon los platos en la mesa.", "poner → pon.")
      ] },

    // ---------- Vergangenheit ----------
    { id: "es_indef_ar", grp: "indefinido", t: "hablé, hablaste …", de: "Regelmäßig auf -ar",
      explain: ["Das **indefinido** erzählt, was **abgeschlossen** ist: ayer, la semana pasada, en 2020.", "-ar: habl**é**, habl**aste**, habl**ó**, habl**amos**, habl**asteis**, habl**aron**.", "Der **Akzent** ist wichtig: habl**o** = ich spreche, habl**ó** = er oder sie sprach.", "Die nosotros-Form ist gleich wie im Präsens: hablamos."],
      vgl: ["Im Deutschen erzählst du mündlich mit „habe gesprochen“. Im Spanischen nimmst du bei **ayer** das indefinido: Ayer **hablé** con Ana."],
      ex: [["Ayer **compré** un libro.", "Gestern habe ich ein Buch gekauft."], ["Ana **trabajó** el sábado.", "Ana hat am Samstag gearbeitet."]],
      tasks: [
        P("Ayer yo ___ con mi abuela. (hablar)", ["hablé", "hablo", "habló"], "yo: -é."), P("¿Tú ___ el sábado? (trabajar)", ["trabajaste", "trabajas", "trabajó"], "tú: -aste."), P("Ayer Pablo ___ un helado. (comprar)", ["compró", "compré", "compro"], "él: -ó."), P("La semana pasada nosotros ___ la casa. (limpiar)", ["limpiamos", "limpiemos", "limpiaron"], "nosotros: -amos."),
        P("¿Vosotros ___ ayer? (cocinar)", ["cocinasteis", "cocináis", "cocinaron"], "vosotros: -asteis."), P("Mis padres ___ el hotel. (reservar)", ["reservaron", "reservan ayer", "reservasteis"], "Mehrzahl: -aron."), P("Welches Wort passt zum indefinido?", ["ayer", "ahora", "mañana"], "ayer = gestern, abgeschlossen."),
        P("Wer? Compró un coche.", ["ella", "yo", "tú"], "-ó mit Akzent: er oder sie."), G("Ayer mis amigos ___ mucho. (bailar)", "bailaron", "Mehrzahl: -aron."), O("Ayer hablé con mi profesora.|Hablé ayer con mi profesora.|Hablé con mi profesora ayer.", "yo: -é.")
      ] },
    { id: "es_indef_er_ir", grp: "indefinido", t: "comí, viví …", de: "Regelmäßig auf -er und -ir",
      explain: ["-er und -ir haben **dieselben** Endungen: com**í**, com**iste**, com**ió**, com**imos**, com**isteis**, com**ieron**.", "viv**í**, viv**iste**, viv**ió**, viv**imos**, viv**isteis**, viv**ieron**.", "Bei -ir ist die nosotros-Form gleich wie im Präsens (vivimos). Bei -er nicht: com**e**mos → com**i**mos.", "ver hat keine Akzente: **vi, viste, vio** …"],
      ex: [["Ayer **comimos** en un restaurante.", "Gestern haben wir in einem Restaurant gegessen."], ["Ana **escribió** una carta.", "Ana hat einen Brief geschrieben."]],
      tasks: [
        P("Ayer yo ___ paella. (comer)", ["comí", "comé", "comió"], "yo: -í."), P("¿Tú ___ el mensaje? (escribir)", ["escribiste", "escribaste", "escribes"], "tú: -iste."), P("Ana ___ de casa a las ocho. (salir)", ["salió", "saló", "salí"], "ella: -ió."), P("Ayer nosotros ___ mucho. (aprender)", ["aprendimos", "aprendemos", "aprendamos"], "nosotros: -imos."),
        P("¿Vosotros ___ zumo? (beber)", ["bebisteis", "bebasteis", "bebéis"], "vosotros: -isteis."), P("Mis abuelos ___ en Sevilla de 1990 a 2000. (vivir)", ["vivieron", "vivaron", "viven"], "Mehrzahl: -ieron."), P("Ayer yo ___ una película. (ver)", ["vi", "vió", "veí"], "ver: vi, ohne Akzent."),
        P("Wer? Abrió la puerta.", ["él", "yo", "nosotros"], "-ió: er oder sie."), G("Ayer los chicos ___ pizza. (comer)", "comieron", "Mehrzahl: -ieron."), O("Ayer comimos en un restaurante.|Comimos ayer en un restaurante.|Comimos en un restaurante ayer.", "nosotros: -imos.")
      ] },
    { id: "es_indef_ser_ir", grp: "indefinido", t: "fui, fuiste …", de: "ser und ir",
      explain: ["**ser** und **ir** haben im indefinido **genau dieselben** Formen: **fui, fuiste, fue, fuimos, fuisteis, fueron**.", "Der Satz zeigt, was gemeint ist: **Fui a** Madrid (ir, mit a). **Fue** un día bonito (ser).", "Es gibt **keine Akzente**."],
      vgl: ["Deutsch: ich **ging** / ich **war**. Spanisch: beides **fui**."],
      ex: [["Ayer **fuimos al** cine.", "Gestern sind wir ins Kino gegangen."], ["La fiesta **fue** genial.", "Die Party war toll."]],
      tasks: [
        P("Ayer yo ___ al museo.", ["fui", "fue", "voy"], "yo: fui."), P("La película ___ muy buena.", ["fue", "fui", "fuí"], "Einzahl: fue."), P("¿Tú ___ a la playa?", ["fuiste", "fuistes", "fue"], "tú: fuiste, ohne -s am Ende."), P("El sábado nosotros ___ a Madrid.", ["fuimos", "fueron", "fuemos"], "nosotros: fuimos."),
        P("Mis padres ___ al restaurante.", ["fueron", "fuieron", "fue"], "Mehrzahl: fueron."), P("ser oder ir? Ayer fui a la tienda.", ["ir", "ser"], "Mit a und Ziel: ir."), P("ser oder ir? Fue un día muy bonito.", ["ser", "ir"], "Es war ein schöner Tag: ser."),
        P("¿Vosotros ___ a la fiesta?", ["fuisteis", "fueron", "fuistes"], "vosotros: fuisteis."), G("Ayer Ana ___ al médico. (ir)", "fue", "ella: fue."), O("El domingo fuimos a la playa.|Fuimos a la playa el domingo.|Fuimos el domingo a la playa.", "nosotros: fuimos.")
      ] },
    { id: "es_indef_schreib", grp: "indefinido", t: "busqué, llegué, leyó", de: "Was sich beim Schreiben ändert",
      explain: ["Vor **-é** ändert sich bei yo die Schrift, damit es gleich **klingt**: -car → **-qué** (buscar → bus**qué**), -gar → **-gué** (llegar → lle**gué**), -zar → **-cé** (empezar → empe**cé**).", "Die anderen Personen bleiben normal: buscaste, llegó, empezaron.", "Zwischen zwei Vokalen wird i zu **y**: leer → le**yó**, le**yeron**. Ebenso oír, creer, caer."],
      ex: [["**Llegué** a las ocho.", "Ich kam um acht an."], ["Ana **leyó** el libro.", "Ana hat das Buch gelesen."]],
      tasks: [
        P("Ayer yo ___ mis llaves. (buscar)", ["busqué", "buscé", "bucqué"], "-car → -qué."), P("Ayer yo ___ tarde. (llegar)", ["llegué", "llegé", "llejé"], "-gar → -gué."), P("Yo ___ a estudiar a las cinco. (empezar)", ["empecé", "empezé", "empiecé"], "-zar → -cé."), P("Pablo ___ tarde. (llegar)", ["llegó", "lleguó", "llegué"], "Nur bei yo ändert sich die Schrift."),
        P("Ana ___ un libro. (leer)", ["leyó", "leió", "leó"], "Zwischen Vokalen: y."), P("Los chicos ___ el texto. (leer)", ["leyeron", "leieron", "learon"], "Zwischen Vokalen: y."), P("Ayer yo ___ al fútbol. (jugar)", ["jugué", "jugé", "juegué"], "-gar → -gué, ohne Stammwechsel."),
        P("Ayer yo ___ la guitarra. (tocar)", ["toqué", "tocé", "tocqué"], "-car → -qué."), P("¿Tú ___ las llaves? (buscar)", ["buscaste", "busquaste", "busqueste"], "Nur bei yo ändert sich die Schrift."), P("Warum schreibt man busqué mit qu?", ["damit es wie k klingt", "weil es eine Frage ist", "weil es Mehrzahl ist"], "ce würde anders klingen.")
      ] },
    { id: "es_indef_unreg1", grp: "indefinido", t: "hice, tuve", de: "hacer und tener",
      explain: ["Diese Verben haben einen **neuen Stamm** und **keine Akzente**.", "**hacer**: hice, hiciste, **hizo**, hicimos, hicisteis, hicieron. Achtung: hi**z**o mit z.", "**tener**: tuve, tuviste, tuvo, tuvimos, tuvisteis, tuvieron.", "Die Endungen sind bei allen gleich: **-e, -iste, -o, -imos, -isteis, -ieron**."],
      ex: [["¿Qué **hiciste** ayer?", "Was hast du gestern gemacht?"], ["**Tuve** un examen.", "Ich hatte eine Prüfung."]],
      tasks: [
        P("¿Qué ___ tú ayer? (hacer)", ["hiciste", "haciste", "hice"], "Neuer Stamm: hic-."), P("Ayer Ana ___ una tarta. (hacer)", ["hizo", "hico", "hació"], "hizo mit z."), P("Ayer yo ___ los deberes. (hacer)", ["hice", "hací", "hizo"], "yo: hice, ohne Akzent."), P("Ayer yo ___ un examen. (tener)", ["tuve", "tení", "tuvé"], "yo: tuve, ohne Akzent."),
        P("Pablo ___ suerte. (tener)", ["tuvo", "tuve", "tenió"], "él: tuvo."), P("Nosotros ___ mucho deporte. (hacer)", ["hicimos", "hacimos", "hicemos"], "nosotros: hicimos."), P("Mis padres ___ que trabajar. (tener)", ["tuvieron", "tenieron", "tuvo"], "Mehrzahl: tuvieron."), G("¿Vosotros ___ una fiesta? (hacer)", "hicisteis", "vosotros: hicisteis."),
        G("Ayer nosotros no ___ clase. (tener)", "tuvimos", "nosotros: tuvimos."), O("Ayer mi madre hizo una paella.|Mi madre hizo una paella ayer.|Mi madre hizo ayer una paella.", "ella: hizo.")
      ] },
    { id: "es_indef_unreg2", grp: "indefinido", t: "estuve, pude, dije …", de: "Weitere unregelmäßige Verben",
      explain: ["Neuer Stamm, dieselben Endungen wie bei tener: **-e, -iste, -o, -imos, -isteis, -ieron**, ohne Akzent.", "estar → **estuv-**, poder → **pud-**, poner → **pus-**, saber → **sup-**, querer → **quis-**, venir → **vin-**, decir → **dij-**.", "Nach **j** fällt das i weg: dij**eron**, nicht ~~dijieron~~.", "**dar** ist besonders: di, diste, dio, dimos, disteis, dieron."],
      ex: [["Ayer **estuve** en casa.", "Gestern war ich zu Hause."], ["No **pudimos** venir.", "Wir konnten nicht kommen."], ["¿Qué **dijo** Ana?", "Was hat Ana gesagt?"]],
      tasks: [
        P("Ayer yo ___ en el cine. (estar)", ["estuve", "esté", "estové"], "estar: estuv-."), P("Pablo no ___ venir. (poder)", ["pudo", "podió", "puedo"], "poder: pud-."), P("Ana ___ la mesa. (poner)", ["puso", "ponió", "puse"], "poner: pus-, sie: -o."), P("Mis amigos ___ a mi casa. (venir)", ["vinieron", "venieron", "vinaron"], "venir: vin-."),
        P("¿Qué ___ ellos? (decir)", ["dijeron", "dijieron", "decieron"], "Nach j fällt das i weg."), P("Yo no ___ ir a la fiesta. (querer)", ["quise", "querí", "quisé"], "querer: quis-, ohne Akzent."), P("Ayer tú me ___ la verdad. (decir)", ["dijiste", "deciste", "dijeste"], "decir: dij-, du: -iste."),
        G("Ayer mi hermana y yo ___ en Madrid. (estar)", "estuvimos", "nosotros: estuvimos."), G("Mi abuelo me ___ un regalo. (dar)", "dio", "dar: dio, ohne Akzent."), O("Mis primos vinieron en tren.", "venir: vinieron.")
      ] },

    // ---------- Zahlen und Zeit ----------
    { id: "es_zahl_20", grp: "zahl", t: "0 a 20", de: "Zahlen bis 20",
      explain: ["cero, uno, dos, tres, cuatro, cinco, seis, siete, ocho, nueve, **diez**", "once, doce, trece, catorce, **quince**", "Ab 16 steckt **dieci-** (zehn und) drin: **dieci**séis, **dieci**siete, **dieci**ocho, **dieci**nueve. Dann **veinte**.", "Vor einem Nomen wird uno zu **un** oder **una**: un libro, una mesa."],
      ex: [["Tengo **doce** años.", "Ich bin zwölf Jahre alt."], ["**dieciséis** chicos y **quince** chicas", "16 Jungen und 15 Mädchen"]],
      tasks: [
        P("15", ["quince", "cinco", "catorce"], "15 = quince."), P("12", ["doce", "dos", "once"], "12 = doce."), P("14", ["catorce", "cuatro", "quince"], "14 = catorce."), P("17", ["diecisiete", "siete", "dieciséis"], "10 und 7: diecisiete."), P("11", ["once", "uno", "doce"], "11 = once."),
        P("Wie viel ist trece?", ["13", "3", "30"], "trece = 13."), P("siete + dos = ___", ["nueve", "ocho", "diez"], "7 + 2 = 9."), G("diez + diez = ___", "veinte", "10 + 10 = 20."), G("cinco + tres = ___", "ocho", "5 + 3 = 8."), G("seis + cuatro = ___", "diez", "6 + 4 = 10.")
      ] },
    { id: "es_zahl_30", grp: "zahl", t: "21 a 30", de: "Zahlen bis 30",
      explain: ["Von 21 bis 29 schreibt man **ein Wort** mit **veinti-**: veintiuno, veinticuatro.", "Mit Akzent: **veintidós, veintitrés, veintiséis**. Dann **treinta**.", "Vor männlichen Nomen: **veintiún** libros. Vor weiblichen: **veintiuna** mesas."],
      vgl: ["Im Deutschen kommt der Einer zuerst: **vier**undzwanzig. Im Spanischen zuerst der Zehner: **veinti**cuatro."],
      ex: [["**veinticinco** euros", "25 Euro"], ["Somos **veintiocho** en clase.", "Wir sind 28 in der Klasse."]],
      tasks: [
        P("24", ["veinticuatro", "cuatro y veinte", "veinte cuatro"], "Ein Wort mit veinti-."), P("22", ["veintidós", "veintidos", "doce"], "veintidós hat einen Akzent."), P("30", ["treinta", "trece", "tres"], "30 = treinta."), P("27", ["veintisiete", "diecisiete", "setenta y dos"], "20 und 7."),
        P("Wie viel ist veintinueve?", ["29", "92", "19"], "20 und 9."), P("Wie viel ist veinticinco?", ["25", "52", "15"], "20 und 5."), P("veinte + seis = ___", ["veintiséis", "veintiseis", "dieciséis"], "veintiséis hat einen Akzent."), P("___ libros (21)", ["veintiún", "veintiuno", "veintiuna"], "Vor männlichen Nomen: veintiún."),
        G("veinte + diez = ___", "treinta", "20 + 10 = 30."), G("veinte + ocho = ___", "veintiocho", "Ein Wort: veintiocho.")
      ] },
    { id: "es_zahl_100", grp: "zahl", t: "31 a 100", de: "Zahlen bis 100",
      explain: ["treinta, cuarenta, cincuenta, sesenta, setenta, ochenta, noventa, **cien**", "Ab 31 schreibt man meistens **drei Wörter** mit **y**: treinta **y** uno, cuarenta **y** cinco.", "Nicht verwechseln: **sesenta** = 60 (seis), **setenta** = 70 (siete)."],
      vgl: ["Zehner zuerst: fünfunddreißig = **treinta** y cinco, nicht ~~cinco y treinta~~."],
      ex: [["**treinta y dos**", "32"], ["Mi abuela tiene **setenta y seis** años.", "Meine Oma ist 76."]],
      tasks: [
        P("60", ["sesenta", "setenta", "seis"], "60 kommt von seis: sesenta."), P("70", ["setenta", "sesenta", "siete"], "70 kommt von siete: setenta."), P("45", ["cuarenta y cinco", "cincuenta y cuatro", "cinco y cuarenta"], "Zehner zuerst."), P("50", ["cincuenta", "quince", "cinco"], "50 = cincuenta."),
        P("33", ["treinta y tres", "treinta tres", "trece y tres"], "Zwischen Zehner und Einer steht y."), P("Wie viel ist noventa y dos?", ["92", "29", "82"], "90 und 2."), P("Wie viel ist sesenta y siete?", ["67", "76", "77"], "60 und 7."),
        G("cincuenta + cincuenta = ___", "cien", "50 + 50 = 100."), G("cuarenta + cuarenta = ___", "ochenta", "40 + 40 = 80."), G("veinte + veinte = ___", "cuarenta", "20 + 20 = 40.")
      ] },
    { id: "es_zahl_ab100", grp: "zahl", t: "ciento uno, doscientos …", de: "Zahlen ab 101",
      explain: ["Genau 100 heißt **cien**, ab 101 heißt es **ciento**: ciento uno, ciento veinte.", "200 bis 900 passen sich an: doscient**os** euros, doscient**as** casas. Besonders: **quinientos** (500), **setecientos** (700), **novecientos** (900).", "**mil** = 1000, dos mil = 2000. **un millón de** = eine Million.", "**y** steht nur zwischen Zehner und Einer: ciento cuarenta **y** dos."],
      vgl: ["Vor cien und mil steht **kein** un: 1000 Euro = **mil** euros, nicht ~~un mil~~."],
      ex: [["**ciento cincuenta** euros", "150 Euro"], ["**trescientas** personas", "300 Personen"], ["**un millón de** habitantes", "eine Million Einwohner"]],
      tasks: [
        P("100 euros", ["cien euros", "ciento euros", "un cien euros"], "Genau 100: cien."), P("105", ["ciento cinco", "cien cinco", "ciento y cinco"], "Ab 101: ciento, ohne y."), P("500", ["quinientos", "cincocientos", "cincuenta"], "500 ist besonders: quinientos."), P("___ casas (200)", ["doscientas", "doscientos", "dos cien"], "las casas: doscientas."),
        P("1000", ["mil", "un mil", "cien"], "Vor mil steht kein un."), P("Wie viel ist setecientos?", ["700", "600", "70"], "700 kommt von siete."), P("Wie viel ist novecientos?", ["900", "90", "1900"], "900 kommt von nueve."), P("142", ["ciento cuarenta y dos", "ciento y cuarenta dos", "cien cuarenta y dos"], "y nur zwischen Zehner und Einer."),
        P("un millón ___ euros", ["de", "–", "y"], "Nach millón steht de."), G("quinientos + quinientos = ___", "mil", "500 + 500 = 1000.")
      ] },
    { id: "es_jahreszahl", grp: "zahl", t: "dos mil veintiséis", de: "Jahreszahlen",
      explain: ["Jahreszahlen liest man wie eine **normale Zahl**: 1995 = **mil novecientos noventa y cinco**.", "Ab 2000: 2026 = **dos mil veintiséis**.", "„im Jahr …“ = **en**: **en** 2010 (en dos mil diez)."],
      vgl: ["Im Deutschen sagst du „neunzehnhundert…“. Im Spanischen heißt es „tausend neunhundert …“: **mil novecientos** …"],
      ex: [["Nací **en** dos mil catorce.", "Ich bin 2014 geboren."], ["en mil novecientos ochenta", "im Jahr 1980"]],
      tasks: [
        P("1980", ["mil novecientos ochenta", "diecinueve ochenta", "mil noventa ochenta"], "tausend neunhundert achtzig."), P("2015", ["dos mil quince", "veinte quince", "dos mil cinco"], "2000 und 15."), P("1492", ["mil cuatrocientos noventa y dos", "catorce noventa y dos", "mil cuatro noventa y dos"], "tausend vierhundert zweiundneunzig."), P("2026", ["dos mil veintiséis", "veinte veintiséis", "dos mil y veintiséis"], "2000 und 26, ohne y dazwischen."),
        P("Welches Jahr ist mil novecientos setenta y cinco?", ["1975", "1965", "1957"], "setenta = 70."), P("Welches Jahr ist dos mil doce?", ["2012", "2002", "2020"], "doce = 12."), P("Welches Jahr ist mil quinientos?", ["1500", "1050", "1005"], "quinientos = 500."), P("Mi hermana nació ___ 2018.", ["en", "a", "el"], "im Jahr = en."),
        P("1999", ["mil novecientos noventa y nueve", "mil novecientos setenta y nueve", "diecinueve noventa y nueve"], "neunhundert = novecientos, neunzig = noventa."), G("2000 = dos ___", "mil", "2000 = dos mil.")
      ] },
    { id: "es_ordnung_10", grp: "zahl", t: "primero, segundo, tercero", de: "Der erste bis der zehnte",
      explain: ["primero, segundo, tercero, cuarto, quinto, sexto, séptimo, octavo, noveno, décimo", "Sie passen sich dem Nomen an: la segund**a** calle, el segund**o** piso.", "Vor männlichen Nomen werden primero und tercero **kurz**: el **primer** piso, el **tercer** día."],
      ex: [["Vivo en el **tercer** piso.", "Ich wohne im dritten Stock."], ["la **primera** calle", "die erste Straße"]],
      tasks: [
        P("la ___ calle (1.)", ["primera", "primer", "primero"], "la calle: primera."), P("el ___ piso (1.)", ["primer", "primero", "primera"], "Vor männlichen Nomen: primer."), P("el ___ día (3.)", ["tercer", "tercero", "tres"], "Vor männlichen Nomen: tercer."),
        P("la ___ clase (2.)", ["segunda", "segundo", "dos"], "la clase: segunda."), P("el ___ libro (4.)", ["cuarto", "cuatro", "cuarta"], "cuarto = vierter, cuatro = vier."), P("la ___ semana (5.)", ["quinta", "quince", "cinco"], "quinta = fünfte."),
        P("Welche Zahl ist noveno?", ["9.", "2.", "90."], "noveno kommt von nueve."), P("Was kommt nach sexto?", ["séptimo", "quinto", "octavo"], "sexto, séptimo, octavo."), G("Vivo en el ___ piso. (2.)", "segundo", "el piso: segundo."), O("Mi clase está en el primer piso.|En el primer piso está mi clase.", "Vor männlichen Nomen: primer.")
      ] },
    { id: "es_uhrzeit", grp: "zahl", t: "¿Qué hora es?", de: "Uhrzeit",
      explain: ["**Es la** una. Bei allen anderen Stunden: **Son las** dos, son las tres.", "Nach der Stunde: **y** cinco, **y cuarto**, **y media**. Vor der Stunde: **menos** cuarto, **menos** diez.", "**um** … Uhr = **a la** una, **a las** dos.", "de la mañana (morgens), de la tarde (nachmittags), de la noche (abends, nachts)."],
      vgl: ["Vorsicht bei „halb“: **halb drei** ist 2:30, also **las dos y media**. Im Spanischen zählst du von der **vergangenen** Stunde aus."],
      ex: [["**Son las** tres **y cuarto**.", "Es ist Viertel nach drei."], ["**Es la** una **y media**.", "Es ist halb zwei."], ["La clase empieza **a las** ocho.", "Der Unterricht beginnt um acht."]],
      tasks: [
        P("¿Qué hora es? 1:00", ["Es la una.", "Son la una.", "Son las uno."], "Nur bei eins: Es la."), P("¿Qué hora es? 4:15", ["Son las cuatro y cuarto.", "Son las cuatro y cuatro.", "Es la cuatro y cuarto."], "Viertel nach = y cuarto."), P("¿Qué hora es? 2:30", ["Son las dos y media.", "Son las tres y media.", "Son las tres menos media."], "halb drei = las dos y media."),
        P("¿Qué hora es? 7:45", ["Son las ocho menos cuarto.", "Son las siete menos cuarto.", "Son las ocho y cuarto."], "Viertel vor acht."), P("¿Qué hora es? 5:50", ["Son las seis menos diez.", "Son las cinco menos diez.", "Son las seis y diez."], "zehn vor sechs."), P("La clase empieza ___ ocho.", ["a las", "son las", "en las"], "um acht = a las ocho."),
        P("Como ___ una.", ["a la", "a las", "es la"], "um eins = a la una."), P("„halb zehn“", ["las nueve y media", "las diez y media", "media diez"], "halb zehn ist 9:30."), P("Son las diez ___ noche.", ["de la", "en la", "a la"], "abends = de la noche."), O("La película empieza a las nueve.|A las nueve empieza la película.", "um neun = a las nueve.")
      ] },
    { id: "es_wochentage", grp: "zahl", t: "el lunes, los lunes", de: "Wochentage",
      explain: ["lunes, martes, miércoles, jueves, viernes, sábado, domingo", "**el lunes** = **am** Montag (einmal). **los lunes** = **montags**, jeden Montag. Es steht **kein en**.", "Bis viernes bleibt die Mehrzahl gleich: los viernes. Aber: los sábado**s**, los domingo**s**.", "Wochentage schreibt man **klein**."],
      vgl: ["„**am** Montag“ heißt **el** lunes, nicht ~~en lunes~~."],
      ex: [["**El sábado** voy al cine.", "Am Samstag gehe ich ins Kino."], ["**Los martes** tengo tenis.", "Dienstags habe ich Tennis."]],
      tasks: [
        P("___ lunes tengo un examen. (am, einmal)", ["El", "En", "Los"], "am Montag = el lunes."), P("___ viernes juego al fútbol. (jeden Freitag)", ["Los", "El", "En los"], "freitags = los viernes."), P("Was kommt nach martes?", ["miércoles", "jueves", "lunes"], "martes, miércoles, jueves."), P("Was kommt vor domingo?", ["sábado", "lunes", "viernes"], "viernes, sábado, domingo."),
        P("„sonntags“", ["los domingos", "el domingo", "los domingo"], "Jeden Sonntag: Mehrzahl mit -s."), P("„donnerstags“", ["los jueves", "los jueveses", "el jueves"], "Bis viernes bleibt die Mehrzahl gleich."), P("Hoy ___ martes.", ["es", "está en", "hay"], "Heute ist Dienstag = Hoy es martes."),
        P("Was ist richtig?", ["El sábado voy al parque.", "En sábado voy al parque.", "Al sábado voy al parque."], "am Samstag = el sábado."), G("Hoy es jueves, mañana es ___.", "viernes", "jueves, viernes."), O("Los domingos comemos con mis abuelos.|Comemos con mis abuelos los domingos.", "sonntags = los domingos.")
      ] },
    { id: "es_datum", grp: "zahl", t: "el dos de mayo", de: "Datum",
      explain: ["Datum: **el + Zahl + de + Monat**: **el dos de mayo**.", "Man nimmt normale Zahlen (dos, tres). Nur der Erste heißt oft **el primero** oder el uno.", "Mit Jahr kommt noch ein **de** dazu: el tres **de** julio **de** 2026.", "enero, febrero, marzo, abril, mayo, junio, julio, agosto, septiembre, octubre, noviembre, diciembre. Monate schreibt man **klein**."],
      vgl: ["Im Deutschen sagst du „der **zweite** Mai“. Im Spanischen „der **zwei** von Mai“: el **dos de** mayo.", "„im Mai“ = **en** mayo, „am 2. Mai“ = **el** dos de mayo."],
      ex: [["Mi cumpleaños es **el cinco de abril**.", "Mein Geburtstag ist am 5. April."], ["Hoy **es** tres de marzo.", "Heute ist der 3. März."]],
      tasks: [
        P("am 2. Mai", ["el dos de mayo", "el segundo mayo", "en dos de mayo"], "Normale Zahl + de + Monat."), P("Mi cumpleaños es el diez ___ junio.", ["de", "en", "del"], "Vor dem Monat steht de."), P("___ agosto vamos a la playa. (im)", ["En", "El", "De"], "im August = en agosto."), P("El examen es ___ cinco de marzo. (am)", ["el", "en", "a"], "am = el."),
        P("Was kommt nach enero?", ["febrero", "marzo", "diciembre"], "enero, febrero, marzo."), P("Was kommt nach septiembre?", ["octubre", "agosto", "noviembre"], "septiembre, octubre, noviembre."), P("am 3. Juli 2026", ["el tres de julio de 2026", "el tres julio 2026", "el tercero de julio en 2026"], "Zweimal de."), P("Welcher Monat ist julio?", ["Juli", "Juni", "Januar"], "julio = Juli, junio = Juni."),
        G("Hoy es ocho ___ abril.", "de", "Vor dem Monat steht de."), O("Mi cumpleaños es el doce de octubre.", "el + Zahl + de + Monat.")
      ] }
  ];

  const books = [
    { key: "va1", name: "¡Vamos! ¡Adelante! 1", units: [
      [1, "Unidad 1", "es_zahl_20 es_genus es_art_def es_art_indef es_plural es_zeichen"],
      [2, "Unidad 2", { A: "es_alphabet es_ser es_pron_subj es_pres_ar", B: "es_no es_frage_1 es_zahl_30 es_zahl_100" }],
      [3, "Unidad 3", { PP: "es_hay", A: "es_adj_angleich es_mucho_poco es_ordnung_10 es_usted es_estar_ort es_del es_praep_ort es_a_person", B: "es_ser_estar_hay es_al" }],
      [4, "Unidad 4", { PP: "es_gusta es_a_mi_me es_tambien", A: "es_pres_er es_pres_ir es_wochentage es_gustan es_zeitadverb", B: "es_uhrzeit es_frage_2 es_ir_a es_diphthong es_tener_que" }],
      [5, "Unidad 5", { PP: "es_frage_cuanto", A: "es_gerundio es_poss", B: "es_reflexiv es_acabar_de es_para_inf" }],
      [6, "Unidad 6", { PP: "es_datum", A: "es_imp_sg es_imp_pl es_imp_unreg es_si_ind", B: "es_obj_dir es_menge_de", C: "es_obj_ind es_e_i es_otro es_no_nunca" }],
      [7, "Unidad 7", { PP: "es_zahl_ab100", A: "es_komparativ es_superlativ es_ir_venir es_pron_praep", B: "es_indef_ar es_indef_er_ir es_indef_ser_ir es_indef_unreg1" }],
      [8, "Unidad 8", { A: "es_adj_farbe es_relativ_que es_ind_rede es_saber_poder es_demo es_que_cual", B: "es_indef_unreg2 es_adj_kurz" }]
    ] },
    { key: "pe1", name: "Puente al Español", units: [
      [0, "Bienvenidos", "es_ausspr_c_z_qu es_ausspr_g_j es_ausspr_h_ll_n es_betonung es_genus es_art_def es_art_indef es_plural es_alphabet es_zeichen"],
      [1, "Unidad 1", "es_adj_angleich es_del es_ser es_pron_subj es_usted es_zahl_20 es_zahl_30 es_frage_1 es_frage_cuanto es_no es_pres_ar es_ausspr_b_v"],
      [2, "Unidad 2", "es_estar_ort es_hay es_ser_estar_hay es_mucho_poco es_pres_er es_pres_ir es_poss es_zahl_100"],
      [3, "Unidad 3", "es_uhrzeit es_cuando es_ordnung_10 es_diphthong es_tener_que es_gusta es_gustan es_obj_ind es_a_mi_me es_tambien es_al es_frage_2"],
      [4, "Unidad 4", "es_reflexiv es_datum es_zeitadverb es_no_nunca es_ir_a es_saber_poder es_a_person es_ind_rede"],
      [5, "Unidad 5", "es_imp_sg es_imp_pl es_praep_ort es_obj_dir es_acabar_de es_ser_estar_adj es_gerundio"],
      [6, "Unidad 6", "es_adj_farbe es_demo es_komparativ es_superlativ es_relativ_que es_relativ_donde es_para_inf es_zahl_ab100 es_menge_de es_que_cual es_e_i es_ir_venir"],
      [7, "Unidad 7", "es_indef_ar es_indef_er_ir es_indef_ser_ir es_indef_schreib es_akzent_sinn es_jahreszahl es_diminutiv"],
      [8, "Unidad 8", "es_indef_unreg1 es_indef_unreg2 es_adj_kurz"]
    ] }
  ];

  // Grundwörter zum Antippen, falls sie nicht in den eigenen Wortkarten stehen
  const gloss = {
    "a": "in, nach, zu; vor Personen ohne Übersetzung", "abuela": "Großmutter", "abuelos": "Großeltern", "agua": "Wasser", "al": "a + el = zum, in den", "alemania": "Deutschland",
    "alemán": "Deutsch, deutsch", "amiga": "Freundin", "amigas": "Freundinnen", "amigo": "Freund", "amigos": "Freunde", "aquí": "hier",
    "años": "Jahre", "banco": "Bank", "bien": "gut", "bocadillo": "belegtes Brötchen", "busca": "sucht (buscar)", "busco": "ich suche (buscar)",
    "calle": "Straße", "cama": "Bett", "canciones": "Lieder", "canción": "Lied", "carne": "Fleisch", "carta": "Brief",
    "casa": "Haus; en casa = zu Hause", "casas": "Häuser", "cerca": "in der Nähe", "chica": "Mädchen", "chicas": "Mädchen (Mehrzahl)", "chico": "Junge",
    "chicos": "Jungen, Kinder", "cinco": "fünf", "cincuenta": "fünfzig", "cine": "Kino", "ciudad": "Stadt", "clase": "Klasse, Unterricht",
    "coche": "Auto", "colegio": "Schule", "compro": "ich kaufe (comprar)", "con": "mit", "cosa": "Sache", "cuarenta": "vierzig",
    "cuatro": "vier", "cuesta": "kostet", "cómo": "wie", "de": "von, aus", "del": "de + el = vom, des", "diez": "zehn",
    "dos": "zwei", "día": "Tag", "días": "Tage", "dónde": "wo", "el": "der, das (männlich)", "en": "in, auf",
    "entre": "zwischen", "eres": "du bist (ser)", "es": "ist (ser)", "escucho": "ich höre (zu) (escuchar)", "escuela": "Schule", "español": "Spanisch, spanisch",
    "españa": "Spanien", "españolas": "Spanierinnen, spanisch", "estudia": "lernt (estudiar)", "está": "ist, befindet sich (estar)", "están": "sind, befinden sich (estar)", "estás": "du bist, du befindest dich (estar)",
    "farmacia": "Apotheke", "foto": "Foto", "fuerte": "stark", "gato": "Katze", "gatos": "Katzen", "gente": "Leute",
    "gracias": "danke", "grande": "groß", "grandes": "groß (Mehrzahl)", "habla": "spricht (hablar)", "hablan": "sie sprechen (hablar)", "hablar": "sprechen",
    "hablas": "du sprichst (hablar)", "hablo": "ich spreche (hablar)", "hay": "es gibt", "hermana": "Schwester", "hermanas": "Schwestern", "hermano": "Bruder",
    "hermanos": "Geschwister, Brüder", "hola": "hallo", "hotel": "Hotel", "hoy": "heute", "inglés": "Englisch", "interesantes": "interessant (Mehrzahl)",
    "la": "die (weiblich)", "lado": "Seite; al lado de = neben", "las": "die (weiblich, Mehrzahl)", "libro": "Buch", "libros": "Bücher", "llama": "heißt (llamarse)",
    "llamas": "du heißt (llamarse)", "llamo": "me llamo = ich heiße", "los": "die (männlich, Mehrzahl)", "lápiz": "Bleistift", "madre": "Mutter", "mano": "Hand",
    "me": "mich; me llamo = ich heiße", "mensaje": "Nachricht", "mercado": "Markt", "mesa": "Tisch", "mi": "mein, meine", "miro": "ich sehe an (mirar)",
    "mis": "meine (Mehrzahl)", "mochila": "Rucksack", "mucho": "viel", "muchos": "viele", "museo": "Museum", "muy": "sehr",
    "música": "Musik", "no": "nein, nicht, kein", "nosotros": "wir", "noventa": "neunzig", "noveno": "neunter", "ocho": "acht",
    "padre": "Vater", "padres": "Eltern", "pan": "Brot", "parque": "Park", "parques": "Parks", "pequeño": "klein",
    "perro": "Hund", "perros": "Hunde", "piso": "Stockwerk, Wohnung", "playa": "Strand", "pregunta": "Frage", "problema": "Problem",
    "profesor": "Lehrer", "profesora": "Lehrerin", "profesores": "Lehrer (Mehrzahl)", "puerta": "Tür", "qué": "was, welcher", "quién": "wer",
    "río": "Fluss", "se": "sich; se llama = heißt", "seis": "sechs", "semana": "Woche", "sesenta": "sechzig", "sexto": "sechster",
    "señor": "Herr", "señora": "Frau (Anrede)", "siete": "sieben", "simpático": "nett", "simpáticos": "nett (Mehrzahl)", "sois": "ihr seid (ser)",
    "somos": "wir sind (ser)", "son": "sie sind (ser)", "soy": "ich bin (ser)", "su": "sein, ihr", "te": "dich; te llamas = du heißt", "teléfono": "Telefon",
    "tengo": "ich habe (tener)", "tenéis": "ihr habt (tener)", "tiempo": "Zeit; Wetter", "tienda": "Geschäft, Laden", "tiendas": "Geschäfte, Läden", "tiene": "hat (tener)",
    "tienen": "sie haben (tener)", "tienes": "du hast (tener)", "trabaja": "arbeitet (trabajar)", "trece": "dreizehn", "tres": "drei", "tu": "dein, deine",
    "tú": "du", "un": "ein (männlich)", "una": "eine (weiblich)", "usted": "Sie (eine Person)", "ustedes": "Sie (mehrere)", "va": "geht, fährt (ir)",
    "vamos": "wir gehen, los geht's (ir)", "vas": "du gehst (ir)", "vecino": "Nachbar", "veinte": "zwanzig", "veinticinco": "fünfundzwanzig", "veintinueve": "neunundzwanzig",
    "vengo": "ich komme (venir)", "ventana": "Fenster", "ventanas": "Fenster (Mehrzahl)", "vez": "Mal", "vino": "Wein", "vivimos": "wir wohnen (vivir)",
    "vivo": "ich wohne (vivir)", "vosotros": "ihr", "voy": "ich gehe, ich fahre (ir)", "y": "und", "yo": "ich", "zapato": "Schuh",
    "zumo": "Saft",
    "este": "dieser hier", "esta": "diese hier", "regalo": "Geschenk", "para": "für; um zu", "haces": "du machst (hacer)", "ayer": "gestern",
    "ahora": "jetzt", "interesante": "interessant", "camiseta": "T-Shirt", "camisetas": "T-Shirts", "roja": "rot", "rojos": "rot (Mehrzahl)",
    "zapatos": "Schuhe", "caros": "teuer (Mehrzahl)", "cara": "teuer", "montañas": "Berge", "altas": "groß, hoch (Mehrzahl)", "alta": "groß, hoch",
    "alto": "groß, hoch; laut", "cuánto": "wie viel", "falda": "Rock", "faldas": "Röcke", "quiero": "ich will, ich möchte (querer)", "quieres": "du willst (querer)",
    "helado": "Eis", "vive": "wohnt (vivir)", "vives": "du wohnst (vivir)", "viven": "sie wohnen (vivir)", "ideas": "Ideen", "idea": "Idee",
    "otro": "anderer, noch einer", "bajo": "klein, niedrig", "necesito": "ich brauche (necesitar)", "necesitas": "du brauchst (necesitar)", "silla": "Stuhl", "café": "Kaffee",
    "kilo": "Kilo", "tomates": "Tomaten", "botella": "Flasche", "muchas": "viele", "mucha": "viel", "paquete": "Packung",
    "arroz": "Reis", "vaso": "Glas", "árbol": "Baum", "mesita": "Tischchen", "momento": "Moment", "unos": "einige",
    "jersey": "Pullover", "chaqueta": "Jacke", "pantalones": "Hose", "flores": "Blumen", "tren": "Zug", "más": "mehr; más … que = -er als",
    "rápido": "schnell", "autobús": "Bus", "tan": "so", "que": "der, die, das; dass; als", "móvil": "Handy", "jugador": "Spieler",
    "equipo": "Mannschaft", "largo": "lang", "mejor": "besser", "alumna": "Schülerin", "hace": "macht (hacer); beim Wetter: es ist", "cansada": "müde",
    "cansados": "müde (Mehrzahl)", "inteligente": "klug", "abierta": "offen", "cerradas": "geschlossen (Mehrzahl)", "enfermo": "krank", "enfadados": "verärgert (Mehrzahl)",
    "españoles": "Spanier, spanisch", "estoy": "ich bin (estar)", "aburrido": "gelangweilt; langweilig", "aburrida": "langweilig; gelangweilt", "película": "Film", "fiesta": "Party, Fest",
    "sábado": "Samstag", "empieza": "fängt an (empezar)", "estudias": "du lernst (estudiar)", "estudio": "ich lerne (estudiar)", "estudiar": "lernen", "porque": "weil",
    "gusta": "gefällt (gustar)", "gustan": "gefallen (gustar)", "vais": "ihr geht (ir)", "lees": "du liest (leer)", "leer": "lesen", "leo": "ich lese (leer)",
    "número": "Nummer", "tortilla": "Kartoffelomelett", "comida": "Essen", "huevos": "Eier", "tus": "deine (Mehrzahl)", "negros": "schwarz (Mehrzahl)",
    "color": "Farbe", "favorito": "Lieblings-", "barato": "billig", "como": "wie; ich esse (comer)", "comes": "du isst (comer)", "comer": "essen",
    "comemos": "wir essen (comer)", "nunca": "nie", "juega": "spielt (jugar)", "juego": "ich spiele (jugar); Spiel", "jugar": "spielen", "jugando": "spielend (jugar)",
    "fútbol": "Fußball", "llego": "ich komme an (llegar)", "llegar": "ankommen", "tarde": "spät; Nachmittag", "chocolate": "Schokolade", "también": "auch",
    "mí": "mir, mich", "después": "danach", "hago": "ich mache (hacer)", "hacer": "machen", "haciendo": "machend (hacer)", "deporte": "Sport",
    "deberes": "Hausaufgaben", "lunes": "Montag", "martes": "Dienstag", "viernes": "Freitag", "domingo": "Sonntag", "domingos": "Sonntage",
    "jueves": "Donnerstag", "llueve": "es regnet (llover)", "cuando": "wenn, immer wenn", "triste": "traurig", "ve": "sieht (ver)", "veo": "ich sehe (ver)",
    "ves": "du siehst (ver)", "sus": "seine, ihre (Mehrzahl)", "sol": "Sonne", "canta": "singt (cantar)", "cantar": "singen", "bailar": "tanzen",
    "llevas": "du trägst (llevar)", "bonita": "schön", "bonito": "schön", "jardín": "Garten", "simpáticas": "nett (Mehrzahl)", "simpática": "nett",
    "restaurante": "Restaurant", "ella": "sie", "ellas": "sie (nur Frauen)", "ellos": "sie (Mehrzahl)", "dinero": "Geld", "comprar": "kaufen",
    "compras": "du kaufst (comprar)", "compra": "kauft (comprar)", "compró": "kaufte (comprar)", "uso": "ich benutze (usar)", "escuchar": "(zu)hören", "biblioteca": "Bibliothek",
    "dice": "sagt (decir)", "dicen": "sie sagen (decir)", "hambre": "Hunger", "viene": "kommt (venir)", "vienes": "du kommst (venir)", "venir": "kommen",
    "mañana": "morgen; Morgen", "por": "durch, wegen; por la mañana = morgens", "estamos": "wir sind (estar)", "baño": "Bad, Toilette", "si": "wenn, falls; ob", "sí": "ja; doch",
    "palabra": "Wort", "diccionario": "Wörterbuch", "tener": "haben", "ir": "gehen, fahren", "tenis": "Tennis", "pescado": "Fisch",
    "pizza": "Pizza", "postre": "Nachtisch", "camarero": "Kellner", "zumos": "Säfte", "levanto": "me levanto = ich stehe auf", "levantamos": "nos levantamos = wir stehen auf",
    "ducha": "se ducha = duscht sich", "acostáis": "os acostáis = ihr geht ins Bett", "temprano": "früh", "once": "elf", "doce": "zwölf", "trabajar": "arbeiten",
    "trabajando": "arbeitend (trabajar)", "cocinar": "kochen", "acaba": "acaba de = hat gerade", "acabo": "acabo de = ich habe gerade", "acabamos": "acabamos de = wir haben gerade", "salir": "hinausgehen, ausgehen",
    "bebé": "Baby", "desayunando": "frühstückend (desayunar)", "ya": "schon", "abrir": "öffnen", "abrió": "öffnete (abrir)", "favor": "por favor = bitte",
    "abuelo": "Großvater", "nadar": "schwimmen", "brazo": "Arm", "roto": "gebrochen, kaputt", "escribir": "schreiben", "escribo": "ich schreibe (escribir)",
    "tocar": "berühren; ein Instrument spielen", "piano": "Klavier", "guitarra": "Gitarre", "tarta": "Torte, Kuchen", "nos": "uns", "le": "ihm, ihr",
    "les": "ihnen", "viajar": "reisen", "naranjas": "Orangen", "leche": "Milch", "llaves": "Schlüssel (Mehrzahl)", "limpio": "ich putze (limpiar); sauber",
    "doy": "ich gebe (dar)", "dan": "sie geben (dar)", "trae": "bringt (traer)", "pasa": "passiert; ¿Qué te pasa? = Was ist mit dir los?", "sin": "ohne", "fruta": "Obst",
    "verdura": "Gemüse", "nombre": "Name", "texto": "Text", "verdad": "Wahrheit", "cuidado": "Vorsicht", "paciencia": "Geduld",
    "pasada": "vergangene, letzte", "paella": "Paella (Reispfanne)", "buena": "gut", "ser": "sein", "fui": "ich ging, ich war (ir, ser)", "fue": "ging, war (ir, ser)",
    "médico": "Arzt", "busqué": "ich suchte (buscar)", "examen": "Prüfung", "suerte": "Glück", "euros": "Euro (Mehrzahl)", "setecientos": "siebenhundert",
    "novecientos": "neunhundert", "quinientos": "fünfhundert", "millón": "Million", "mil": "tausend", "setenta": "siebzig", "nació": "wurde geboren (nacer)",
    "hora": "Stunde; ¿Qué hora es? = Wie spät ist es?", "noche": "Nacht, Abend", "cumpleaños": "Geburtstag", "enero": "Januar", "marzo": "März", "abril": "April",
    "junio": "Juni", "julio": "Juli", "agosto": "August", "septiembre": "September"
  };

  window.GRAMMAR.Spanisch = { source: "Themen der ersten zwei Lernjahre, alle Sätze selbst geschrieben", groups, books, gloss, topics, bands: [] };
})();
