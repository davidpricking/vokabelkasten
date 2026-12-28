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
// Themen ohne explain stehen in der Übersicht als „kommt noch“.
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
    { id: "es_akzent_sinn", grp: "aussprache", t: "tú o tu, sí o si", de: "Der Akzent ändert die Bedeutung" },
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
    { id: "es_demo", grp: "nomen", t: "este, ese, aquel", de: "Dieser hier, der da, der dort" },
    { id: "es_otro", grp: "nomen", t: "otro, otra", de: "Ein anderer, noch einer (ohne un)" },
    { id: "es_menge_de", grp: "nomen", t: "un kilo de …", de: "Mengenangaben mit de" },
    { id: "es_diminutiv", grp: "nomen", t: "-ito, -ita", de: "Verkleinern" },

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
    { id: "es_adj_farbe", grp: "adjektiv", t: "rojo, azul, naranja", de: "Farben" },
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
    { id: "es_komparativ", grp: "adjektiv", t: "más … que, tan … como", de: "Vergleichen" },
    { id: "es_superlativ", grp: "adjektiv", t: "el más …, el mejor", de: "Der höchste, der beste" },
    { id: "es_adj_kurz", grp: "adjektiv", t: "buen, gran, primer", de: "Stellung und Verkürzung" },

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
    { id: "es_ser_estar_adj", grp: "ser", t: "es simpático, está enfadado", de: "ser oder estar mit Adjektiv" },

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
    { id: "es_frage_2", grp: "fragen", t: "cuándo, adónde, por qué", de: "Wann, wohin, warum" },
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
    { id: "es_que_cual", grp: "fragen", t: "¿qué o cuál?", de: "Was oder welcher" },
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
    { id: "es_no_nunca", grp: "fragen", t: "no … nunca, nadie, nada", de: "Doppelte Verneinung" },
    { id: "es_tambien", grp: "fragen", t: "también, tampoco", de: "Auch, auch nicht" },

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
    { id: "es_zeitadverb", grp: "satz", t: "siempre, a veces, después", de: "Wie oft und in welcher Reihenfolge" },
    { id: "es_cuando", grp: "satz", t: "cuando", de: "Wenn, immer wenn" },
    { id: "es_relativ_que", grp: "satz", t: "que", de: "Der, die, das im Nebensatz" },
    { id: "es_relativ_donde", grp: "satz", t: "donde", de: "Wo im Nebensatz" },
    { id: "es_para_inf", grp: "satz", t: "para + infinitivo", de: "Um … zu" },
    { id: "es_ind_rede", grp: "satz", t: "dice que …", de: "Weitersagen, was jemand sagt" },
    { id: "es_si_ind", grp: "satz", t: "si + presente", de: "Wenn, falls" },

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
    { id: "es_diphthong", grp: "praesens", t: "quiero, puedo", de: "e wird ie, o wird ue" },
    { id: "es_e_i", grp: "praesens", t: "pido", de: "e wird i" },
    { id: "es_reflexiv", grp: "praesens", t: "me levanto", de: "Reflexive Verben" },

    // ---------- Verbverbindungen und Verbpaare ----------
    { id: "es_tener_que", grp: "verbindung", t: "tener que + infinitivo", de: "Müssen" },
    { id: "es_ir_a", grp: "verbindung", t: "ir a + infinitivo", de: "Was du vorhast" },
    { id: "es_acabar_de", grp: "verbindung", t: "acabar de + infinitivo", de: "Gerade eben" },
    { id: "es_gerundio", grp: "verbindung", t: "estar + gerundio", de: "Was gerade passiert" },
    { id: "es_saber_poder", grp: "verbindung", t: "¿saber o poder?", de: "Zwei Wörter für können" },
    { id: "es_ir_venir", grp: "verbindung", t: "ir / venir, llevar / traer", de: "Hin oder her" },

    // ---------- Gefallen und Objekte ----------
    { id: "es_gusta", grp: "objekt", t: "me gusta", de: "Mir gefällt, ich mag" },
    { id: "es_gustan", grp: "objekt", t: "¿gusta o gustan?", de: "Eins oder mehrere, auch encantar" },
    { id: "es_a_mi_me", grp: "objekt", t: "a mí me gusta", de: "Betonen, wem etwas gefällt" },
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
    { id: "es_obj_dir", grp: "objekt", t: "lo, la, los, las", de: "Ihn, sie, es" },
    { id: "es_obj_ind", grp: "objekt", t: "le, les", de: "Ihm, ihr, ihnen" },
    { id: "es_pron_praep", grp: "objekt", t: "conmigo, contigo", de: "Mit mir, mit dir" },

    // ---------- Imperativ ----------
    { id: "es_imp_sg", grp: "imperativ", t: "¡Habla!", de: "Einen auffordern (tú)" },
    { id: "es_imp_pl", grp: "imperativ", t: "¡Hablad!", de: "Mehrere auffordern (vosotros)" },
    { id: "es_imp_unreg", grp: "imperativ", t: "pon, haz, sal, ten", de: "Unregelmäßige Kurzformen" },

    // ---------- Vergangenheit ----------
    { id: "es_indef_ar", grp: "indefinido", t: "hablé, hablaste …", de: "Regelmäßig auf -ar" },
    { id: "es_indef_er_ir", grp: "indefinido", t: "comí, viví …", de: "Regelmäßig auf -er und -ir" },
    { id: "es_indef_ser_ir", grp: "indefinido", t: "fui, fuiste …", de: "ser und ir" },
    { id: "es_indef_schreib", grp: "indefinido", t: "busqué, llegué, leyó", de: "Was sich beim Schreiben ändert" },
    { id: "es_indef_unreg1", grp: "indefinido", t: "hice, tuve", de: "hacer und tener" },
    { id: "es_indef_unreg2", grp: "indefinido", t: "estuve, pude, dije …", de: "Weitere unregelmäßige Verben" },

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
    { id: "es_zahl_ab100", grp: "zahl", t: "ciento uno, doscientos …", de: "Zahlen ab 101" },
    { id: "es_jahreszahl", grp: "zahl", t: "dos mil veintiséis", de: "Jahreszahlen" },
    { id: "es_ordnung_10", grp: "zahl", t: "primero, segundo, tercero", de: "Der erste bis der zehnte",
      explain: ["primero, segundo, tercero, cuarto, quinto, sexto, séptimo, octavo, noveno, décimo", "Sie passen sich dem Nomen an: la segund**a** calle, el segund**o** piso.", "Vor männlichen Nomen werden primero und tercero **kurz**: el **primer** piso, el **tercer** día."],
      ex: [["Vivo en el **tercer** piso.", "Ich wohne im dritten Stock."], ["la **primera** calle", "die erste Straße"]],
      tasks: [
        P("la ___ calle (1.)", ["primera", "primer", "primero"], "la calle: primera."), P("el ___ piso (1.)", ["primer", "primero", "primera"], "Vor männlichen Nomen: primer."), P("el ___ día (3.)", ["tercer", "tercero", "tres"], "Vor männlichen Nomen: tercer."),
        P("la ___ clase (2.)", ["segunda", "segundo", "dos"], "la clase: segunda."), P("el ___ libro (4.)", ["cuarto", "cuatro", "cuarta"], "cuarto = vierter, cuatro = vier."), P("la ___ semana (5.)", ["quinta", "quince", "cinco"], "quinta = fünfte."),
        P("Welche Zahl ist noveno?", ["9.", "2.", "90."], "noveno kommt von nueve."), P("Was kommt nach sexto?", ["séptimo", "quinto", "octavo"], "sexto, séptimo, octavo."), G("Vivo en el ___ piso. (2.)", "segundo", "el piso: segundo."), O("Mi clase está en el primer piso.|En el primer piso está mi clase.", "Vor männlichen Nomen: primer.")
      ] },
    { id: "es_uhrzeit", grp: "zahl", t: "¿Qué hora es?", de: "Uhrzeit" },
    { id: "es_wochentage", grp: "zahl", t: "el lunes, los lunes", de: "Wochentage" },
    { id: "es_datum", grp: "zahl", t: "el dos de mayo", de: "Datum" }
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
    "zumo": "Saft"
  };

  window.GRAMMAR.Spanisch = { source: "Themen des ersten Lernjahrs, geordnet nach deinem Buch", groups, books, gloss, topics, bands: [] };
})();
