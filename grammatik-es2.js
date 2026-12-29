// Spanisch, 2. Lernjahr: ergänzt grammatik-es.js (muss davor geladen sein). Gleicher Aufbau, gleiche Regeln:
// Alle Sätze, Erklärungen und Aufgaben sind selbst geschrieben. Die Themen kennen kein Buch, die Reihenfolge steht ganz unten.
(() => {
  const S = window.GRAMMAR && window.GRAMMAR.Spanisch; if (!S) return;
  const P = (satz, wahl, warum) => ["pick", satz, wahl, warum], G = (satz, loesung, warum) => ["gap", satz, loesung, warum], O = (satz, warum) => ["order", satz, warum];

  S.groups.push(["imperfecto", "Vergangenheit (imperfecto)"], ["perfecto", "Vergangenheit (perfecto)"], ["futuro", "Zukunft (futuro)"], ["subjuntivo", "subjuntivo"]);

  const topics = [
    // ---------- Vergangenheit (imperfecto) ----------
    { id: "es_impf_reg", grp: "imperfecto", t: "hablaba, comía", de: "imperfecto: So war es früher",
      explain: ["Das **imperfecto** erzählt, wie es früher **war** oder was man **immer wieder** tat.", "**-ar**: habl**aba**, -abas, -aba, -ábamos, -abais, -aban.", "**-er und -ir** haben dieselben Endungen: com**ía**, -ías, -ía, -íamos, -íais, -ían.", "Der Stamm ändert sich **nie**: jugar → **jug**aba, querer → **quer**ía."],
      vgl: ["Im Deutschen sagst du oft „früher“ oder „immer“ dazu: Früher **spielte** ich viel. = Antes **jugaba** mucho."],
      aus: ["yo und él sehen gleich aus: yo hablaba, él hablaba. Wer gemeint ist, sagt das Pronomen."],
      ex: [["Antes **vivíamos** en un pueblo.", "Früher wohnten wir in einem Dorf."], ["Mi abuela **cocinaba** todos los domingos.", "Meine Oma kochte jeden Sonntag."]],
      tasks: [
        P("Antes yo ___ mucho al fútbol. (jugar)", ["jugaba", "juegaba", "jugía"], "-ar: -aba, der Stamm bleibt."), P("De pequeña, Ana ___ mucha leche. (beber)", ["bebía", "bebaba", "bebia"], "-er: -ía mit Akzent."), P("Nosotros ___ en una casa con jardín. (vivir)", ["vivíamos", "viviamos", "vivábamos"], "-ir: -íamos."),
        P("Mis abuelos ___ en una fábrica. (trabajar)", ["trabajaban", "trabajían", "trabajaba"], "ellos: -aban."), P("Antes tú ___ un perro, ¿verdad? (tener)", ["tenías", "tienías", "tenabas"], "Der Stamm bleibt: ten-, -ías."), P("„Früher sang ich viel.“", ["Antes cantaba mucho.", "Antes canto mucho.", "Antes cantía mucho."], "-ar: -aba."),
        G("Los sábados mi padre ___ una paella. (preparar)", "preparaba", "él: -aba."), G("Vosotros ___ mucho chocolate. (comer)", "comíais", "vosotros: -íais."), G("Nosotros ___ música en el coche. (escuchar)", "escuchábamos", "nosotros: -ábamos mit Akzent."), O("Antes mi hermano leía muchos libros.|Mi hermano antes leía muchos libros.", "leer → leía.")
      ] },
    { id: "es_impf_unreg", grp: "imperfecto", t: "era, iba, veía", de: "Nur drei Verben sind unregelmäßig",
      explain: ["Im imperfecto gibt es nur **drei** unregelmäßige Verben.", "**ser**: era, eras, era, éramos, erais, eran.", "**ir**: iba, ibas, iba, íbamos, ibais, iban.", "**ver**: veía, veías, veía, veíamos, veíais, veían (das **e** bleibt).", "hay heißt **había** = es gab, auch in der Mehrzahl."],
      vgl: ["„Es gab viele Bäume“ und „Es gab einen Baum“: beides **había**, wie im Deutschen nur eine Form."],
      ex: [["Cuando **era** pequeño, **iba** al colegio a pie.", "Als ich klein war, ging ich zu Fuß zur Schule."], ["Aquí **había** un cine.", "Hier gab es ein Kino."]],
      tasks: [
        P("Cuando yo ___ pequeño, vivía en Sevilla. (ser)", ["era", "sería", "fui"], "ser: yo era."), P("Los domingos nosotros ___ a la playa. (ir)", ["íbamos", "íamos", "ibamos"], "ir: íbamos mit Akzent."), P("Mi abuelo ___ la tele por la noche. (ver)", ["veía", "vía", "veaba"], "ver: Das e bleibt, veía."),
        P("Antes ___ muchos árboles aquí. (haber)", ["había", "habían", "hayba"], "es gab = había, auch in der Mehrzahl."), P("Mis tías ___ muy simpáticas. (ser)", ["eran", "erán", "estaban"], "ser: ellas eran."), P("¿Tú ___ en autobús al colegio? (ir)", ["ibas", "ías", "vabas"], "ir: tú ibas."),
        G("Nosotros ___ buenos amigos. (ser)", "éramos", "nosotros éramos, mit Akzent."), G("Mis padres ___ al cine los viernes. (ir)", "iban", "ellos iban."), P("„Wir sahen unsere Großeltern oft.“", ["Veíamos mucho a nuestros abuelos.", "Víamos mucho a nuestros abuelos.", "Vemos mucho a nuestros abuelos."], "ver: veíamos."), O("Antes había una fábrica en este barrio.|Antes en este barrio había una fábrica.|En este barrio antes había una fábrica.|En este barrio había antes una fábrica.|Antes había en este barrio una fábrica.", "es gab = había.")
      ] },
    { id: "es_impf_indef", grp: "imperfecto", t: "¿era o fue?", de: "imperfecto oder indefinido",
      explain: ["**imperfecto** = der **Hintergrund**: wie es war, was gerade lief, was man immer tat.", "**indefinido** = die **Handlung**: was dann passierte, einmal und fertig.", "Oft in einem Satz: **Dormía** (Hintergrund), cuando **sonó** el teléfono (Ereignis).", "imperfecto-Wörter: antes, siempre, todos los días, mientras. indefinido-Wörter: ayer, de repente, un día, el lunes."],
      vgl: ["Im Deutschen hilft eine Frage: **Was war los?** → imperfecto. **Und was passierte dann?** → indefinido."],
      ex: [["**Llovía** y **estábamos** en casa. De repente **llegó** Pablo.", "Es regnete und wir waren zu Hause. Plötzlich kam Pablo."], ["Mientras **comía**, **leía** el periódico.", "Während er aß, las er die Zeitung."]],
      tasks: [
        P("Yo dormía cuando ___ el teléfono.", ["sonó", "sonaba"], "Das Ereignis: indefinido."), P("Ayer ___ a mi prima en el mercado.", ["vi", "veía"], "ayer, einmal passiert: indefinido."), P("Antes ___ al parque todos los días.", ["íbamos", "fuimos"], "immer wieder: imperfecto."),
        P("___ mucho frío y no había nadie en la calle.", ["Hacía", "Hizo"], "Hintergrund, wie es war: imperfecto."), P("De repente la puerta se ___.", ["abrió", "abría"], "de repente: indefinido."), P("Mientras mi madre cocinaba, yo ___ los deberes.", ["hacía", "hice"], "Zwei Dinge laufen gleichzeitig: imperfecto."),
        P("Was ist der Hintergrund? Veíamos la tele cuando llegó mi tío.", ["Veíamos la tele", "llegó mi tío"], "imperfecto = Hintergrund."), G("Un día mi abuelo me ___ un reloj. (regalar)", "regaló", "un día, einmal: indefinido."), G("Cuando yo ___ pequeña, tenía un gato. (ser)", "era", "Wie es war: imperfecto."), P("„Es regnete, als wir ankamen.“", ["Llovía cuando llegamos.", "Llovió cuando llegábamos.", "Llueve cuando llegamos."], "Regen = Hintergrund, Ankunft = Ereignis.")
      ] },
    { id: "es_bedeut_impf", grp: "imperfecto", t: "conocía o conocí", de: "Verben, die ihren Sinn ändern",
      explain: ["Einige Verben haben in den beiden Vergangenheiten eine **andere Übersetzung**.", "**conocer**: conocía = ich **kannte**, conocí = ich **lernte kennen**.", "**saber**: sabía = ich **wusste**, supe = ich **erfuhr**.", "**tener**: tenía = ich **hatte**, tuve = ich **bekam** (tuve una idea, tuve miedo)."],
      vgl: ["Das Deutsche braucht zwei Verben (kennen, kennenlernen). Das Spanische ändert nur die **Zeit**."],
      ex: [["**Conocí** a Laura en Granada.", "Ich lernte Laura in Granada kennen."], ["No **sabía** tu nombre.", "Ich wusste deinen Namen nicht."], ["Ayer **supe** la verdad.", "Gestern erfuhr ich die Wahrheit."]],
      tasks: [
        P("Was heißt: Conocí a tu hermano ayer?", ["Ich lernte deinen Bruder gestern kennen.", "Ich kannte deinen Bruder gestern."], "conocí = lernte kennen."), P("Was heißt: Ya conocía la ciudad?", ["Ich kannte die Stadt schon.", "Ich lernte die Stadt schon kennen."], "conocía = kannte."), P("„Ich wusste es nicht.“", ["No lo sabía.", "No lo supe."], "wusste = sabía."),
        P("El lunes ___ la noticia por mi madre. (ich erfuhr)", ["supe", "sabía", "sabí"], "erfuhr = supe."), P("De repente ___ una idea. (ich bekam)", ["tuve", "tenía", "tení"], "Eine Idee bekommen = tuve una idea."), P("Antes mi abuelo ___ un caballo. (hatte)", ["tenía", "tuvo", "teñía"], "Er besaß es, Zustand: tenía."),
        P("El año pasado Pablo ___ a su novia en un concierto. (lernte kennen)", ["conoció", "conocía", "conozco"], "einmal, neu: conoció."), P("Nadie ___ dónde estaba Ana. (wusste)", ["sabía", "supo", "sabe"], "Zustand: sabía."), G("Yo no ___ a nadie en la fiesta. (kannte)", "conocía", "kannte = conocía."), O("Conocí a mi mejor amiga en el colegio.|En el colegio conocí a mi mejor amiga.", "conocí = lernte kennen.")
      ] },

    // ---------- Nomen, Adjektive, Adverbien ----------
    { id: "es_todo", grp: "nomen", t: "todo, toda, todos, todas", de: "Ganz, alle, alles",
      explain: ["Einzahl mit Artikel = **der ganze**: **todo el** día, **toda la** clase.", "Mehrzahl mit Artikel = **alle** oder **jeden**: **todos los** alumnos, **todos los** días.", "Allein: **todo** = alles, **todos** = alle (Personen)."],
      vgl: ["Im Spanischen steht der Artikel **hinter** todo: toda **la** noche = **die** ganze Nacht."],
      ex: [["Ayer trabajé **todo el** día.", "Gestern arbeitete ich den ganzen Tag."], ["**Todas las** tiendas están cerradas.", "Alle Geschäfte sind geschlossen."], ["**Todo** está bien.", "Alles ist gut."]],
      tasks: [
        P("Estudié ___ la tarde.", ["toda", "todo", "todas"], "la tarde: toda la tarde."), P("Voy al colegio ___ los días.", ["todos", "todo", "todas"], "los días: todos los días."), P("„die ganze Familie“", ["toda la familia", "la toda familia", "toda familia"], "todo steht vor dem Artikel."),
        P("Mi hermano se comió ___ el pan.", ["todo", "toda", "todos"], "el pan: todo el pan."), P("Conozco a ___ las chicas de la clase.", ["todas", "todos", "toda"], "las chicas: todas."), P("Was heißt: Lo sé todo?", ["Ich weiß alles.", "Ich kenne alle."], "todo allein = alles."),
        G("___ los niños quieren helado. (alle)", "Todos", "los niños: todos."), G("Llovió ___ la semana. (die ganze Woche)", "toda", "la semana: toda."), P("Was heißt: todos los lunes?", ["jeden Montag", "den ganzen Montag", "alle am Montag"], "todos los + Tag = jeden."), O("Ana escucha música todo el día.|Ana escucha todo el día música.|Todo el día Ana escucha música.", "todo + el + día.")
      ] },
    { id: "es_lo_adj", grp: "adjektiv", t: "lo bueno, lo mejor", de: "Das Gute, das Beste",
      explain: ["**lo + Adjektiv** = **das Gute, das Wichtige**. Es geht um eine Sache allgemein, nicht um ein Nomen.", "Das Adjektiv endet immer auf **-o** oder bleibt, wie es ist: **lo bonito**, **lo importante**.", "Steigern: **lo más** divertido = das Lustigste, **lo mejor** = das Beste, **lo peor** = das Schlimmste."],
      vgl: ["Im Deutschen wird das Adjektiv großgeschrieben: **das Gute**. Im Spanischen bleibt es klein: **lo bueno**."],
      aus: ["Vor einem Nomen steht nie lo: **el** libro bueno, **la** mejor idea."],
      ex: [["**Lo bueno** es que no hay clase mañana.", "Das Gute ist, dass morgen kein Unterricht ist."], ["**Lo mejor** del viaje fue la playa.", "Das Beste an der Reise war der Strand."]],
      tasks: [
        P("___ importante es participar.", ["Lo", "El", "La"], "das Wichtige = lo importante."), P("„das Schlimmste“", ["lo peor", "el malo", "la peor"], "das Schlimmste = lo peor."), P("Lo ___ de mi barrio es el parque.", ["bonito", "bonita", "bonitos"], "nach lo: -o."),
        P("___ mejor de la fiesta fue la música.", ["Lo", "La", "El"], "das Beste = lo mejor."), P("___ mejor amiga de Ana es Sara.", ["La", "Lo", "El"], "amiga ist ein Nomen: la."), P("„das Lustigste“", ["lo más divertido", "el más divertido", "lo divertido más"], "lo + más + Adjektiv."),
        G("Lo ___ es que no tengo dinero. (malo)", "malo", "nach lo: -o."), G("Eso es ___ más difícil del examen. (das)", "lo", "das Schwierigste = lo más difícil."), O("Lo bueno es que mañana no llueve.|Lo bueno es que no llueve mañana.", "lo + Adjektiv am Anfang."), O("Lo más interesante fue el museo.|El museo fue lo más interesante.", "lo + más + Adjektiv.")
      ] },
    { id: "es_adj_stellung", grp: "adjektiv", t: "un viejo amigo, un amigo viejo", de: "Vor oder hinter dem Nomen",
      explain: ["Einige Adjektive ändern ihren Sinn, je nachdem, wo sie stehen.", "**Hinter** dem Nomen gilt der **normale** Sinn: un amigo **viejo** = alt an Jahren, un chico **pobre** = ohne Geld, una ciudad **grande** = groß.", "**Vor** dem Nomen gilt der **übertragene** Sinn: un **viejo** amigo = seit Langem ein Freund, un **pobre** chico = zu bedauern, una **gran** ciudad = großartig.", "**antiguo**: una casa **antigua** = alt, mi **antiguo** profesor = mein früherer Lehrer. **nuevo**: un **nuevo** móvil = ein anderes, neues, un móvil **nuevo** = nagelneu."],
      vgl: ["Im Deutschen steht das Adjektiv immer davor. Dort hilft nur ein anderes Wort: ein **alter** Mann, ein **langjähriger** Freund."],
      ex: [["Es una **gran** actriz.", "Sie ist eine großartige Schauspielerin."], ["Mi **antiguo** colegio está cerrado.", "Meine frühere Schule ist geschlossen."]],
      tasks: [
        P("Was heißt: un viejo amigo?", ["ein langjähriger Freund", "ein alter Mann als Freund"], "vor dem Nomen: seit Langem."), P("Was heißt: un hombre pobre?", ["ein Mann ohne Geld", "ein bedauernswerter Mann"], "hinter dem Nomen: ohne Geld."), P("„eine großartige Idee“", ["una gran idea", "una idea grande", "una grande idea"], "großartig = gran vor dem Nomen."),
        P("„meine frühere Lehrerin“", ["mi antigua profesora", "mi profesora antigua"], "früher = antigua vor dem Nomen."), P("„ein sehr altes Haus“", ["una casa muy antigua", "una muy casa antigua"], "alt = hinter dem Nomen."), P("Was heißt: ¡Pobre niño! Está solo.", ["Der arme Junge tut mir leid.", "Der Junge hat kein Geld."], "vor dem Nomen: zu bedauern."),
        P("Madrid es una ciudad muy ___. Tiene tres millones de personas.", ["grande", "gran"], "Größe, hinter dem Nomen: grande."), P("Picasso fue un ___ artista.", ["gran", "grande"], "großartig, vor dem Nomen: gran."), O("Ana es una vieja amiga de mi madre.", "langjährig: vieja vor amiga."), O("Vivimos en una casa muy antigua.", "alt: antigua hinter casa.")
      ] },
    { id: "es_algun_ningun", grp: "nomen", t: "algún, ningún", de: "Irgendein, kein",
      explain: ["**algún, alguna** = irgendein, **algunos, algunas** = einige.", "**ningún, ninguna** = kein, kein einziger. Fast immer in der **Einzahl**.", "Vor einem männlichen Nomen kurz und mit Akzent: **algún** libro, **ningún** libro. Allein: **alguno, ninguno**.", "Steht ningún **hinter** dem Verb, braucht das Verb **no**: **No** tengo **ningún** problema."],
      vgl: ["Das Deutsche sagt „keine Bücher“ in der Mehrzahl. Das Spanische sagt **ningún libro** in der Einzahl."],
      ex: [["¿Tienes **algún** libro sobre México?", "Hast du irgendein Buch über Mexiko?"], ["No, no tengo **ninguno**.", "Nein, ich habe keins."], ["**Algunas** amigas mías juegan al tenis.", "Einige Freundinnen von mir spielen Tennis."]],
      tasks: [
        P("¿Hay ___ restaurante por aquí? (irgendein)", ["algún", "alguno", "alguna"], "vor männlichem Nomen: algún."), P("No conozco a ___ chica de su clase. (keine)", ["ninguna", "ningún", "alguna"], "chica ist weiblich: ninguna."), P("___ alumnos vienen en bici. (einige)", ["Algunos", "Algún", "Ningunos"], "einige = algunos."),
        P("–¿Cuántos hermanos tienes? –No tengo ___.", ["ninguno", "ningún", "alguno"], "allein, ohne Nomen: ninguno."), P("„Ich habe kein Problem.“", ["No tengo ningún problema.", "Tengo ningún problema.", "No tengo ninguno problema."], "no vor dem Verb, ningún vor dem Nomen."), P("¿Tienes ___ pregunta? (irgendeine)", ["alguna", "algún", "ninguna"], "pregunta ist weiblich: alguna."),
        G("Ayer no vi ___ película. (keinen)", "ninguna", "película ist weiblich."), G("Compré ___ revistas para el viaje. (einige)", "algunas", "revistas: weiblich, Mehrzahl."), P("¿Has leído alguno de estos libros? – No, ___.", ["ninguno", "ningún", "nadie"], "allein: ninguno."), O("Hoy no tengo ninguna clase.|No tengo ninguna clase hoy.|No tengo hoy ninguna clase.", "no vor dem Verb, ninguna vor clase.")
      ] },
    { id: "es_cualquier_cada", grp: "nomen", t: "cada, cualquier", de: "Jeder, irgendein beliebiger",
      explain: ["**cada** = jeder **einzelne**. Es ändert sich nie: **cada** día, **cada** semana.", "**cualquier** + Nomen = jeder **beliebige**, egal welcher: **cualquier** día, **cualquier** persona.", "Ohne Nomen heißt es **cualquiera**: **Cualquiera** puede hacerlo = Das kann jeder."],
      vgl: ["Beides heißt „jeder“. Frage dich: **einer nach dem anderen** (cada) oder **egal welcher** (cualquier)?"],
      aus: ["todos los días = jeden Tag, ohne den einzelnen zu betonen. cada día = Tag für Tag."],
      ex: [["**Cada** alumno tiene un libro.", "Jeder Schüler hat ein Buch."], ["Puedes venir a **cualquier** hora.", "Du kannst zu jeder beliebigen Zeit kommen."]],
      tasks: [
        P("___ niño recibe un regalo. (jeder einzelne)", ["Cada", "Cualquiera", "Todo"], "jeder einzelne = cada."), P("Puedes llamarme a ___ hora. (egal welche)", ["cualquier", "cualquiera", "cada"], "egal welche, vor dem Nomen: cualquier."), P("¿Qué libro quieres? –___. Me gustan todos.", ["Cualquiera", "Cualquier", "Cada"], "ohne Nomen: cualquiera."),
        P("„jede Woche“", ["cada semana", "cadas semanas", "cualquier semana"], "cada ändert sich nie."), P("___ año vamos a la montaña. (Jahr für Jahr)", ["Cada", "Cualquier", "Cualquiera"], "Jahr für Jahr = cada año."), P("Was heißt: Eso lo sabe cualquiera?", ["Das weiß jeder.", "Das weiß keiner.", "Das wissen einige."], "cualquiera = jeder beliebige."),
        P("En ___ tienda hay pan. (egal in welchem)", ["cualquier", "cualquiera", "cadas"], "vor dem Nomen: cualquier."), G("Ana entrena tres horas ___ día. (jeden einzelnen)", "cada", "jeden einzelnen = cada."), O("Cada alumno tiene su propio ordenador.", "cada + Einzahl."), O("Puedes venir cualquier día.|Cualquier día puedes venir.", "egal welcher = cualquier.")
      ] },
    { id: "es_poss_betont", grp: "nomen", t: "el mío, la tuya", de: "Meiner, deiner, seiner",
      explain: ["Ohne Nomen heißt es **el mío, el tuyo, el suyo, el nuestro, el vuestro, el suyo**.", "Die Endung richtet sich nach der **Sache**: la mochila → **la mía**, los zapatos → **los tuyos**.", "Hinter einem Nomen ohne den: **un amigo mío** = ein Freund von mir.", "Nach ser meist ohne Artikel: Este libro es **mío** = Das Buch gehört mir."],
      vgl: ["Wie im Deutschen: Das ist mein Rad, wo ist **deins**? = ¿dónde está **la tuya**?"],
      ex: [["Mi móvil es viejo. ¿Y **el tuyo**?", "Mein Handy ist alt. Und deins?"], ["Es una prima **mía**.", "Sie ist eine Cousine von mir."]],
      tasks: [
        P("Mi bici es roja. ¿De qué color es ___?", ["la tuya", "el tuyo", "tu"], "la bici: la tuya."), P("Estas llaves son ___. (gehören mir)", ["mías", "míos", "mis"], "las llaves: mías."), P("„ein Freund von mir“", ["un amigo mío", "un mío amigo", "un amigo mi"], "hinter dem Nomen: mío."),
        P("Mis padres son españoles. ¿Y ___?", ["los tuyos", "las tuyas", "tus"], "los padres: los tuyos."), P("Nuestra casa es pequeña, pero ___ es grande.", ["la vuestra", "el vuestro", "vuestra"], "la casa: la vuestra."), P("Was heißt: Este perro es suyo?", ["Dieser Hund gehört ihm.", "Dieser Hund gehört mir."], "suyo = seins, ihres."),
        G("Tu mochila está aquí. ¿Dónde está la ___? (meine)", "mía", "la mochila: la mía."), G("Este coche es ___. (gehört uns)", "nuestro", "el coche: nuestro."), O("Laura es una amiga mía.", "Nomen, dann mía."), O("Mi hermano es más alto que el tuyo.|El tuyo es más alto que mi hermano.", "el hermano: el tuyo.")
      ] },
    { id: "es_adv_mente", grp: "adjektiv", t: "tranquilamente", de: "Adverbien auf -mente",
      explain: ["Das **Adverb** sagt, **wie** jemand etwas tut. Es gehört zum Verb.", "Weibliche Form + **-mente**: tranquila → **tranquilamente**. Ohne -o/-a direkt: fácil → **fácilmente**.", "Der Akzent des Adjektivs bleibt: rápido → **rápidamente**.", "Unregelmäßig: bueno → **bien**, malo → **mal**."],
      vgl: ["Im Deutschen sehen Adjektiv und Adverb gleich aus: Er ist **ruhig**. Er spricht **ruhig**. Im Spanischen: Es **tranquilo**. Habla **tranquilamente**."],
      ex: [["Mi abuela habla **lentamente**.", "Meine Oma spricht langsam."], ["Ana canta muy **bien**.", "Ana singt sehr gut."]],
      tasks: [
        P("El chico espera ___. (tranquilo)", ["tranquilamente", "tranquilomente", "tranquilo mente"], "weibliche Form + -mente."), P("Encontramos el hotel ___. (fácil)", ["fácilmente", "facilamente", "fácilemente"], "fácil + -mente, Akzent bleibt."), P("Mi hermana toca ___ el piano.", ["bien", "buena", "bueno"], "wie spielt sie? bien."),
        P("Este examen es ___.", ["fácil", "fácilmente"], "wie ist der Test? Adjektiv."), P("Ayer jugamos muy ___. Perdimos.", ["mal", "malo", "mala"], "wie spielten wir? mal."), P("Mi padre conduce ___. (lento)", ["lentamente", "lentomente", "lenta"], "weibliche Form + -mente."),
        G("Contesta la pregunta ___. (rápido)", "rápidamente", "rápida + -mente, Akzent bleibt."), G("Voy al cine ___. (normal)", "normalmente", "normal + -mente."), P("Pablo es un chico ___.", ["alegre", "alegremente"], "wie ist er? Adjektiv."), O("Mi abuelo camina muy lentamente.", "wie läuft er? Adverb.")
      ] },
    { id: "es_adv_steig", grp: "adjektiv", t: "más despacio, mejor", de: "Adverbien steigern",
      explain: ["Steigern mit **más … que** oder **menos … que**: Corre **más** rápido **que** yo.", "Gleich: **tan … como**: Hablo **tan** bien **como** tú.", "Unregelmäßig: bien → **mejor**, mal → **peor**, mucho → **más**, poco → **menos**.", "**lo más pronto posible** = so bald wie möglich."],
      vgl: ["„besser als“ = mejor **que**. Das **más** fällt bei mejor und peor weg."],
      ex: [["Sara canta **mejor que** yo.", "Sara singt besser als ich."], ["Habla **más despacio**, por favor.", "Sprich bitte langsamer."]],
      tasks: [
        P("Mi hermana nada ___ que yo. (besser)", ["mejor", "más bien", "más mejor"], "bien → mejor, ohne más."), P("Hoy he dormido ___ que ayer. (schlechter)", ["peor", "más mal", "menos mal"], "mal → peor."), P("El tren llega ___ pronto que el autobús.", ["más", "tan", "mejor"], "más … que."),
        P("Hablas español ___ bien como tu padre.", ["tan", "más", "tanto"], "tan … como."), P("„so bald wie möglich“", ["lo más pronto posible", "más pronto como posible", "lo pronto más"], "lo más … posible."), P("Pablo estudia ___ que Ana. Tiene malas notas. (weniger)", ["menos", "poco", "peor"], "poco → menos."),
        G("Mi perro corre más rápido ___ el tuyo. (als)", "que", "Vergleich: más … que."), G("Este año trabajo ___ que antes. (mehr)", "más", "mucho → más."), O("Mi hermano cocina mejor que mi padre.|Mi padre cocina mejor que mi hermano.", "mejor que."), O("Ana escribe tan rápido como Luis.|Luis escribe tan rápido como Ana.", "tan … como.")
      ] },

    // ---------- subjuntivo ----------
    { id: "es_subj_reg", grp: "subjuntivo", t: "que hables, que comas", de: "subjuntivo: Die Formen",
      explain: ["Den **subjuntivo** brauchst du nach bestimmten Wörtern, zum Beispiel nach **quiero que** …", "Die Vokale werden **getauscht**. **-ar** bekommt **e**: hable, hables, hable, hablemos, habléis, hablen.", "**-er und -ir** bekommen **a**: coma, comas, coma, comamos, comáis, coman.", "Die Aussprache bleibt, darum ändert sich die Schrift: buscar → bus**que**, llegar → lle**gue**, empezar → empie**ce**."],
      vgl: ["Das Deutsche hat dafür keine eigene Form: Ich will, dass du **sprichst** = Quiero que **hables**."],
      ex: [["Quiero que me **escuches**.", "Ich will, dass du mir zuhörst."], ["Mi madre quiere que **comamos** fruta.", "Meine Mutter will, dass wir Obst essen."]],
      tasks: [
        P("Quiero que tú ___ conmigo. (hablar)", ["hables", "hablas", "hablías"], "-ar bekommt e: hables."), P("Mi padre quiere que yo ___ más verdura. (comer)", ["coma", "como", "come"], "-er bekommt a: coma."), P("La profesora quiere que nosotros ___ un texto. (escribir)", ["escribamos", "escribimos", "escribemos"], "-ir bekommt a: escribamos."),
        P("Quiero que vosotros me ___. (ayudar)", ["ayudéis", "ayudáis", "ayudad"], "-ar bekommt e: ayudéis."), P("Quieren que yo ___ el libro. (buscar)", ["busque", "busce", "busco"], "Der Laut k bleibt: busque."), P("Quiero que mis amigos ___ pronto. (llegar)", ["lleguen", "llegen", "llegan"], "Der Laut g bleibt: lleguen."),
        G("Mis padres quieren que yo ___ más. (estudiar)", "estudie", "-ar bekommt e."), G("Quiero que tú ___ este libro. (leer)", "leas", "-er bekommt a."), P("Welche Form ist subjuntivo?", ["vivan", "viven", "vivían"], "-ir mit a: vivan."), O("Quiero que me llames esta tarde.|Quiero que esta tarde me llames.|Esta tarde quiero que me llames.", "quiero que + subjuntivo.")
      ] },
    { id: "es_subj_stamm", grp: "subjuntivo", t: "que tenga, que pueda", de: "Von der yo-Form zum subjuntivo",
      explain: ["Nimm die **yo-Form** des Präsens und tausche das **o** gegen **a**: ten**go** → ten**ga**, conoz**co** → conoz**ca**, ha**go** → ha**ga**.", "Das g oder zc bleibt in **allen** Personen: tengamos, tengáis.", "Schuhverben: p**ue**da, aber p**o**damos. qu**ie**ra, aber qu**e**ramos.", "Verben wie pedir behalten das **i** überall: p**i**da, p**i**damos."],
      vgl: ["Eine Regel für viele Verben: **digo → diga, pongo → ponga, salgo → salga, vengo → venga, traigo → traiga**."],
      aus: ["Bei -ir-Verben mit Vokalwechsel haben nosotros und vosotros einen eigenen Vokal: dormir → d**u**rmamos, sentir → s**i**ntamos."],
      ex: [["Quiero que **vengas** a mi casa.", "Ich will, dass du zu mir kommst."], ["Espero que **puedas** dormir.", "Ich hoffe, dass du schlafen kannst."]],
      tasks: [
        P("Quiero que tú me ___ la verdad. (decir)", ["digas", "dices", "dezas"], "yo digo → digas."), P("Espero que Ana ___ tiempo. (tener)", ["tenga", "tiene", "tena"], "yo tengo → tenga."), P("Mi madre quiere que nosotros ___ la cama. (hacer)", ["hagamos", "hacemos", "hazamos"], "yo hago → hagamos."),
        P("Espero que vosotros ___ venir. (poder)", ["podáis", "puedáis", "podéis"], "vosotros ohne ue: podáis."), P("Quiero que tú ___ a mis padres. (conocer)", ["conozcas", "conoces", "conocas"], "yo conozco → conozcas."), P("El profesor quiere que nosotros ___ ayuda. (pedir)", ["pidamos", "pedimos", "pedamos"], "Das i bleibt überall: pidamos."),
        G("Quiero que ellos ___ conmigo. (venir)", "vengan", "yo vengo → vengan."), G("Espero que el autobús ___ pronto. (salir)", "salga", "yo salgo → salga."), G("Mis padres quieren que yo ___ la mesa. (poner)", "ponga", "yo pongo → ponga."), O("Espero que tengas mucha suerte.", "yo tengo → tengas.")
      ] },
    { id: "es_subj_unreg", grp: "subjuntivo", t: "sea, esté, vaya", de: "Sechs unregelmäßige Formen",
      explain: ["Nur **sechs** Verben passen zu keiner Regel. Ihre yo-Form endet im Präsens **nicht auf -o**.", "**ser** → sea, seas, sea … **estar** → esté, estés, esté, estemos …", "**ir** → vaya, vayas … **saber** → sepa, sepas …", "**dar** → dé, des, dé, demos … **haber** (hay) → haya."],
      vgl: ["**estar** und **dar** sind fast normal, nur die Akzente sind besonders. **dé** mit Akzent, damit man es nicht mit **de** (von) verwechselt."],
      ex: [["Quiero que **seas** feliz.", "Ich will, dass du glücklich bist."], ["Espero que no **haya** problemas.", "Ich hoffe, dass es keine Probleme gibt."]],
      tasks: [
        P("Espero que tú ___ bien. (estar)", ["estés", "estás", "estes"], "estar → estés, mit Akzent."), P("Quiero que nosotros ___ amigos. (ser)", ["seamos", "somos", "sejamos"], "ser → seamos."), P("Mi madre quiere que yo ___ al médico. (ir)", ["vaya", "voy", "va"], "ir → vaya."),
        P("Espero que Pablo ___ la respuesta. (saber)", ["sepa", "sabe", "saba"], "saber → sepa."), P("Espero que ___ sitio para todos. (hay)", ["haya", "hay", "ha"], "hay → haya."), P("Quiero que el profesor me ___ el libro. (dar)", ["dé", "da", "de"], "dar → dé, mit Akzent."),
        G("Espero que la película ___ divertida. (ser)", "sea", "ser → sea."), G("Mis padres quieren que nosotros ___ a España. (ir)", "vayamos", "ir → vayamos."), P("Welches Verb steckt in „sepáis“?", ["saber", "ser", "estar"], "saber → sepa, sepáis."), O("Espero que no haya mucho tráfico.", "hay → haya.")
      ] },
    { id: "es_subj_wunsch", grp: "subjuntivo", t: "quiero que, espero que", de: "Wünsche und Bitten",
      explain: ["Will jemand, dass **ein anderer** etwas tut, steht nach **que** der **subjuntivo**.", "Auslöser: **querer que, esperar que, preferir que, pedir que, proponer que, aconsejar que**.", "**Ojalá** = hoffentlich, immer mit subjuntivo: **Ojalá** no **llueva**."],
      vgl: ["Im Deutschen: Ich will, **dass** du kommst. Das **que** darf im Spanischen nie fehlen: Quiero **que** vengas."],
      ex: [["Te pido que me **ayudes**.", "Ich bitte dich, mir zu helfen."], ["**Ojalá haga** sol mañana.", "Hoffentlich scheint morgen die Sonne."]],
      tasks: [
        P("Espero que ___ una buena nota.", ["saques", "sacas", "sacar"], "esperar que + subjuntivo."), P("Ojalá ___ sol mañana.", ["haga", "hace", "hizo"], "ojalá + subjuntivo."), P("Prefiero que nosotros ___ en casa.", ["comamos", "comemos", "comer"], "preferir que + subjuntivo."),
        P("Mis padres me piden que ___ mi habitación.", ["limpie", "limpio", "limpiar"], "pedir que + subjuntivo."), P("Quiero ___ me escuches.", ["que", "de", "–"], "dass = que, darf nicht fehlen."), P("„Ich will, dass du bleibst.“", ["Quiero que te quedes.", "Quiero que te quedas.", "Quiero te quedar."], "querer que + subjuntivo."),
        G("Te aconsejo que ___ más. (dormir)", "duermas", "aconsejar que + subjuntivo."), G("Ojalá ___ mis amigos. (venir)", "vengan", "ojalá + subjuntivo."), P("Welches Wort löst den subjuntivo aus?", ["quiero que", "veo que", "sé que"], "Ein Wunsch: quiero que."), O("Mi hermana quiere que la ayude.", "querer que + subjuntivo.")
      ] },
    { id: "es_subj_gefuehl", grp: "subjuntivo", t: "me alegro de que", de: "Gefühle und Wertungen",
      explain: ["Nach einem **Gefühl** über etwas steht der subjuntivo: **Me alegro de que estés** aquí.", "Auslöser: **me gusta que, me molesta que, me encanta que, me da pena que, siento que, tengo miedo de que, me alegro de que**.", "Es ist egal, ob die Sache **wirklich** so ist. Das Gefühl zählt."],
      vgl: ["Im Deutschen steht die normale Form: Ich freue mich, dass du da **bist**. Im Spanischen: … que **estés** aquí."],
      ex: [["Me molesta que **hables** tan alto.", "Es stört mich, dass du so laut sprichst."], ["Siento que no **puedas** venir.", "Es tut mir leid, dass du nicht kommen kannst."]],
      tasks: [
        P("Me alegro de que tú ___ aquí.", ["estés", "estás", "estar"], "Gefühl: subjuntivo."), P("Me molesta que mi hermano ___ mis cosas.", ["use", "usa", "usar"], "me molesta que + subjuntivo."), P("Me da pena que ellos no ___ venir.", ["puedan", "pueden", "poder"], "me da pena que + subjuntivo."),
        P("Tengo miedo de que ___ tarde.", ["lleguemos", "llegamos", "llegar"], "tener miedo de que + subjuntivo."), P("„Es gefällt mir, dass du singst.“", ["Me gusta que cantes.", "Me gusta que cantas.", "Me gusta cantar."], "me gusta que + subjuntivo."), P("Welcher Satz braucht den subjuntivo?", ["Me encanta que … (venir).", "Veo que … (venir).", "Sé que … (venir)."], "me encanta que = Gefühl."),
        G("Siento que tu perro ___ enfermo. (estar)", "esté", "Gefühl: subjuntivo."), G("Me alegro de que mis abuelos ___ cerca. (vivir)", "vivan", "Gefühl: subjuntivo."), O("Me gusta que la casa tenga jardín.", "me gusta que + subjuntivo."), O("Me molesta que siempre llegues tarde.|Me molesta que llegues siempre tarde.|Siempre me molesta que llegues tarde.", "me molesta que + subjuntivo.")
      ] },
    { id: "es_subj_unpers", grp: "subjuntivo", t: "es importante que", de: "Es ist wichtig, dass …",
      explain: ["**Es + Adjektiv + que** mit einer Bewertung braucht den subjuntivo: **Es importante que duermas**.", "Weitere: es necesario que, es mejor que, es posible que, es normal que, es una lástima que.", "**Achtung**: Wer etwas als **sicher** hinstellt, nimmt die normale Form: **Es verdad que**, **está claro que**, **es seguro que**."],
      vgl: ["Frage dich: Bewerte ich etwas (subjuntivo) oder **stelle ich etwas fest** (normale Form)?"],
      ex: [["Es mejor que **vayamos** en tren.", "Es ist besser, dass wir mit dem Zug fahren."], ["Es verdad que Ana **vive** en Cádiz.", "Es stimmt, dass Ana in Cádiz wohnt."]],
      tasks: [
        P("Es necesario que tú ___ agua.", ["bebas", "bebes", "beber"], "Bewertung: subjuntivo."), P("Es verdad que mi hermano ___ alemán.", ["habla", "hable"], "Feststellung: normale Form."), P("Es una lástima que no ___ entradas.", ["haya", "hay", "ha"], "Bewertung: subjuntivo."),
        P("Es posible que mañana ___.", ["llueva", "llueve", "llover"], "möglich, nicht sicher: subjuntivo."), P("Está claro que Pablo ___ razón.", ["tiene", "tenga"], "Feststellung: normale Form."), P("Was braucht den subjuntivo?", ["es mejor que", "es verdad que", "está claro que"], "Bewertung: es mejor que."),
        G("Es importante que nosotros ___ la verdad. (decir)", "digamos", "Bewertung: subjuntivo."), G("Es normal que tú ___ nervioso. (estar)", "estés", "Bewertung: subjuntivo."), O("Es mejor que salgas ahora.|Es mejor que ahora salgas.", "es mejor que + subjuntivo."), O("Es verdad que tengo mucho trabajo.", "Feststellung: normale Form.")
      ] },
    { id: "es_subj_inf", grp: "subjuntivo", t: "quiero ir, quiero que vayas", de: "Infinitiv oder subjuntivo",
      explain: ["**Gleiche** Person: **Grundform**, ohne que. Quiero **ir** = Ich will gehen.", "**Andere** Person: **que + subjuntivo**. Quiero **que vayas** = Ich will, dass du gehst.", "Genauso bei Gefühlen: Me alegro de **estar** aquí. Me alegro de **que estés** aquí.", "Allgemein für alle: Es importante **dormir**."],
      vgl: ["Das ist wie im Deutschen: „Ich will **gehen**“ und „Ich will, **dass du gehst**“."],
      ex: [["Espero **aprobar** el examen.", "Ich hoffe, dass ich die Prüfung bestehe."], ["Espero que **apruebes** el examen.", "Ich hoffe, dass du die Prüfung bestehst."]],
      tasks: [
        P("„Ich will schlafen.“", ["Quiero dormir.", "Quiero que duermo.", "Quiero que duerma yo."], "Gleiche Person: Grundform."), P("„Ich will, dass du schläfst.“", ["Quiero que duermas.", "Quiero dormir.", "Quiero que duermes."], "Andere Person: que + subjuntivo."), P("Ana quiere ___ médica. (sie selbst, ser)", ["ser", "que sea", "es"], "Gleiche Person: Grundform."),
        P("Mis padres quieren que yo ___ médico.", ["sea", "ser", "soy"], "Andere Person: subjuntivo."), P("Me gusta ___ en el mar. (ich selbst, nadar)", ["nadar", "que nade", "nado"], "Gleiche Person: Grundform."), P("Es importante ___ mucha agua. (allgemein, beber)", ["beber", "que beber", "bebas"], "Allgemein: Grundform."),
        P("Espero ___ pronto. (ich selbst, llegar)", ["llegar", "que llegue", "llego"], "Gleiche Person: Grundform."), G("Prefiero que tú ___ las entradas. (comprar)", "compres", "Andere Person: subjuntivo."), O("Quiero que mi hermano venga con nosotros.|Quiero que venga con nosotros mi hermano.|Quiero que venga mi hermano con nosotros.", "Andere Person: que + subjuntivo."), O("Queremos ir a la playa mañana.|Mañana queremos ir a la playa.|Queremos ir mañana a la playa.", "Gleiche Person: Grundform.")
      ] },
    { id: "es_subj_zweifel", grp: "subjuntivo", t: "no creo que", de: "Meinung und Zweifel",
      explain: ["**Creo que** = Ich glaube, dass: **normale Form**. Creo que **es** verdad.", "Mit **no** davor kommt der **subjuntivo**: No creo que **sea** verdad.", "Genauso: pienso que / **no pienso que**, me parece que / **no me parece que**.", "**dudar que** = bezweifeln, dass: immer subjuntivo."],
      vgl: ["Im Deutschen ändert sich nichts: Ich glaube (nicht), dass er **kommt**."],
      aus: ["Nach **quizás** (vielleicht) steht meistens der subjuntivo: Quizás **venga** Ana."],
      ex: [["No creo que **llueva** hoy.", "Ich glaube nicht, dass es heute regnet."], ["Dudo que **tengan** tiempo.", "Ich bezweifle, dass sie Zeit haben."]],
      tasks: [
        P("Creo que Ana ___ en casa.", ["está", "esté"], "creo que: normale Form."), P("No creo que Ana ___ en casa.", ["esté", "está"], "no creo que: subjuntivo."), P("Dudo que Pablo ___ cocinar.", ["sepa", "sabe"], "dudar que: subjuntivo."),
        P("Pienso que este libro ___ interesante.", ["es", "sea"], "pienso que: normale Form."), P("No me parece que ___ una buena idea.", ["sea", "es"], "Verneinte Meinung: subjuntivo."), P("Was braucht den subjuntivo?", ["no pienso que", "pienso que", "creo que"], "Nur die verneinte Meinung."),
        G("No creo que mis padres me ___ ir. (dejar)", "dejen", "no creo que: subjuntivo."), G("Dudo que nosotros ___ el partido. (ganar)", "ganemos", "dudar que: subjuntivo."), O("No creo que haya clase mañana.|No creo que mañana haya clase.", "no creo que + subjuntivo."), O("Creo que tienes razón.", "creo que: normale Form.")
      ] },
    { id: "es_subj_konj", grp: "subjuntivo", t: "para que, sin que, antes de que", de: "Bindewörter mit subjuntivo",
      explain: ["Nach diesen drei steht **immer** der subjuntivo:", "**para que** = damit, **sin que** = ohne dass, **antes de que** = bevor.", "Bleibt es **dieselbe** Person, nimm die Grundform ohne que: **para** aprender, **sin** decir nada, **antes de** comer."],
      vgl: ["Wie im Deutschen: **damit du** lernst = para que aprendas, **um** zu lernen = para aprender."],
      ex: [["Hablo despacio **para que** me **entiendas**.", "Ich spreche langsam, damit du mich verstehst."], ["Pablo sale **sin que** nadie lo **vea**.", "Pablo geht hinaus, ohne dass ihn jemand sieht."]],
      tasks: [
        P("Te doy el libro para que lo ___.", ["leas", "lees", "leer"], "para que + subjuntivo."), P("Vamos a casa antes de que ___.", ["llueva", "llueve", "llover"], "antes de que + subjuntivo."), P("Entro en la habitación sin que mi hermana me ___.", ["vea", "ve", "ver"], "sin que + subjuntivo."),
        P("„damit“", ["para que", "para", "porque"], "damit = para que."), P("Me lavo las manos ___ comer. (bevor ich esse)", ["antes de", "antes de que", "antes"], "Dieselbe Person: antes de + Grundform."), P("Estudio mucho ___ sacar buenas notas. (um zu)", ["para", "para que", "sin que"], "Dieselbe Person: para + Grundform."),
        G("Mi padre trabaja para que nosotros ___ una casa. (tener)", "tengamos", "para que + subjuntivo."), G("Llámame antes de que ___ tus padres. (llegar)", "lleguen", "antes de que + subjuntivo."), O("Te llamo para que no me olvides.", "para que + subjuntivo."), O("Pablo sale sin decir nada.|Sin decir nada sale Pablo.", "Dieselbe Person: sin + Grundform.")
      ] },
    { id: "es_bitte_que", grp: "subjuntivo", t: "dice que vengas", de: "Aufforderungen weitergeben",
      explain: ["Gibst du eine **Aufforderung** weiter, wird aus dem Befehl **que + subjuntivo**.", "„¡Ven!“ → Dice que **vengas**. = Er sagt, du sollst kommen.", "Verben: **decir que, pedir que, querer que**.", "Gibst du eine **Aussage** weiter, bleibt die normale Form: Dice que **viene** = Er sagt, dass er kommt.", "Pronomen rücken vor das Verb: ¡Llámame! → Dice que **la llames**."],
      vgl: ["Das deutsche Signal ist **sollen**: Sie sagt, du **sollst** warten = Dice que **esperes**."],
      ex: [["Mamá dice que **pongas** la mesa.", "Mama sagt, du sollst den Tisch decken."], ["El profesor pide que **leamos** el texto.", "Der Lehrer bittet uns, den Text zu lesen."]],
      tasks: [
        P("„¡Espera!“ → Dice que ___.", ["esperes", "esperas", "espera"], "Aufforderung: subjuntivo."), P("Was heißt: Ana dice que vengas?", ["Ana sagt, du sollst kommen.", "Ana sagt, dass du kommst."], "subjuntivo = sollen."), P("Was heißt: Ana dice que vienes?", ["Ana sagt, dass du kommst.", "Ana sagt, du sollst kommen."], "normale Form = Aussage."),
        P("„¡Haz los deberes!“ → Mi padre dice que ___ los deberes. (ich)", ["haga", "hago", "haz"], "Aufforderung: subjuntivo."), P("„¡Bebe agua!“ → Mi madre dice que yo ___ agua.", ["beba", "bebo", "bebe"], "Bitte weitergesagt: subjuntivo, yo beba."), P("„Estoy cansada.“ → Dice que ___ cansada.", ["está", "esté"], "Aussage: normale Form."),
        G("„¡Escribid!“ → La profesora pide que nosotros ___. (escribir)", "escribamos", "Aufforderung: subjuntivo."), G("„¡Cierra la puerta!“ → Mi abuela dice que yo ___ la puerta. (cerrar)", "cierre", "Aufforderung: subjuntivo."), O("Mi madre dice que limpies la cocina.", "Aufforderung: que + subjuntivo."), O("El médico pide que beba mucha agua.", "pedir que + subjuntivo.")
      ] },
    { id: "es_perf_subj", grp: "subjuntivo", rez: true, t: "que haya llegado", de: "perfecto de subjuntivo verstehen",
      explain: ["Es ist das **perfecto** nach einem subjuntivo-Auslöser: **haya, hayas, haya, hayamos, hayáis, hayan** + Partizip.", "Me alegro de que **hayas venido** = Ich freue mich, dass du **gekommen bist**.", "Es geht um etwas, das schon **passiert** ist.", "Hier reicht es, die Form zu **erkennen**."],
      vgl: ["Im Deutschen ist es einfach das Perfekt: dass du **gekommen bist**, dass er **gegessen hat**."],
      ex: [["Espero que **hayáis dormido** bien.", "Ich hoffe, dass ihr gut geschlafen habt."], ["No creo que Pablo **haya comido**.", "Ich glaube nicht, dass Pablo gegessen hat."]],
      tasks: [
        P("Was heißt: Espero que hayas ganado?", ["Ich hoffe, dass du gewonnen hast.", "Ich hoffe, dass du gewinnst."], "haya + Partizip = schon passiert."), P("Was heißt: Espero que ganes?", ["Ich hoffe, dass du gewinnst.", "Ich hoffe, dass du gewonnen hast."], "einfacher subjuntivo = jetzt oder später."), P("Was heißt: No creo que hayan llegado?", ["Ich glaube nicht, dass sie angekommen sind.", "Ich glaube nicht, dass sie ankommen."], "hayan + Partizip = schon passiert."),
        P("Me alegro de que ___ venido.", ["hayas", "has", "haces"], "Gefühl + schon passiert: hayas."), P("Zu welcher Person gehört „hayamos visto“?", ["nosotros", "vosotros", "ellos"], "-mos = nosotros."), P("Es una lástima que no ___ visto la película. (du)", ["hayas", "has", "habías"], "Bewertung: subjuntivo."),
        P("Creo que Ana ___ salido.", ["ha", "haya"], "creo que: normale Form."), P("No creo que Ana ___ salido.", ["haya", "ha"], "no creo que: subjuntivo."), P("Was ist schon passiert?", ["que haya comido", "que coma"], "haya + Partizip."), O("Espero que hayas dormido bien.", "hayas + Partizip.")
      ] },

    // ---------- Fragen und Verneinen, Sätze bauen ----------
    { id: "es_neg_vorn", grp: "fragen", t: "Nadie sabe nada", de: "Verneinen mit nunca, ni … ni, ya no",
      explain: ["Beginnt der Satz mit **Nunca, Nadie, Nada, Tampoco**, steht **kein no** vor dem Verb: **Nadie** viene.", "Weitere Verneinungen dürfen folgen: **Nadie** dice **nada nunca**.", "**ni … ni** = weder … noch: No como **ni** carne **ni** pescado.", "**ya no** = nicht mehr, **todavía no** = noch nicht."],
      vgl: ["Verwechsle nicht: **Ya no** vive aquí = Er wohnt **nicht mehr** hier. **Todavía no** vive aquí = Er wohnt **noch nicht** hier."],
      ex: [["**Nada** es imposible.", "Nichts ist unmöglich."], ["**Ya no** juego al tenis.", "Ich spiele nicht mehr Tennis."], ["No tengo **ni** tiempo **ni** dinero.", "Ich habe weder Zeit noch Geld."]],
      tasks: [
        P("„Niemand weiß es.“", ["Nadie lo sabe.", "Nadie no lo sabe.", "No nadie lo sabe."], "nadie vorne: ohne no."), P("Mi abuelo ___ trabaja. Tiene 70 años. (nicht mehr)", ["ya no", "todavía no", "no ya"], "nicht mehr = ya no."), P("(noch nicht) ___ he terminado. Necesito cinco minutos.", ["Todavía no", "Ya no", "No ya"], "noch nicht = todavía no."),
        P("„Ich trinke weder Kaffee noch Tee.“", ["No bebo ni café ni té.", "Bebo ni café ni té.", "No bebo o café o té."], "weder … noch = ni … ni. Vor dem Verb steht no."), P("___ me gusta de esta tienda.", ["Nada", "Nadie", "No nada"], "nichts = nada."), P("–No tengo hambre. –Yo ___.", ["tampoco", "también", "nunca no"], "ich auch nicht = yo tampoco."),
        G("___ he estado en México. (nie)", "Nunca", "nie = nunca, vorne ohne no."), G("No conozco ni a Ana ___ a Luis. (noch)", "ni", "weder … noch = ni … ni."), O("Nadie quiere hacer nada.", "nadie vorne, nada hinten."), O("Mi hermana ya no come carne.|Ya no come carne mi hermana.", "nicht mehr = ya no.")
      ] },
    { id: "es_relativ_praep", grp: "satz", t: "con la que, en el que", de: "Mit der, in dem: Relativsätze",
      explain: ["Braucht das Verb ein Verhältniswort, steht es **vor** dem Relativwort: la amiga **con la que** hablo.", "Der Artikel richtet sich nach dem **Bezugswort**: el libro **del que** hablo, las chicas **con las que** juego.", "Bei Personen geht auch **quien**: la amiga **con quien** hablo.", "Bei Orten geht auch **donde**: la casa **en la que** vivo = la casa **donde** vivo."],
      vgl: ["Genau wie im Deutschen: die Freundin, **mit der** ich spreche."],
      aus: ["de + el = **del que**, a + el = **al que**."],
      ex: [["Es el chico **con el que** voy al colegio.", "Das ist der Junge, mit dem ich zur Schule gehe."], ["Los amigos **a los que** escribo viven en Chile.", "Die Freunde, denen ich schreibe, wohnen in Chile."]],
      tasks: [
        P("Es la chica con ___ juego al tenis.", ["la que", "el que", "que la"], "la chica: con la que."), P("El libro ___ te hablo es muy bueno.", ["del que", "de la que", "que de"], "hablar de + el libro: del que."), P("Son los amigos con ___ viajo.", ["los que", "las que", "que"], "los amigos: con los que."),
        P("La señora ___ quien trabajo es simpática. (mit)", ["con", "de la", "que"], "mit der = con quien."), P("Es el equipo ___ el que juego.", ["en", "que", "–"], "jugar en un equipo: en el que."), P("„die Stadt, in der ich wohne“", ["la ciudad en la que vivo", "la ciudad que vivo en", "la ciudad en el que vivo"], "en steht vor la que."),
        P("Las primas ___ escribo viven en Perú.", ["a las que", "a los que", "las que a"], "escribir a + las primas."), G("Es el ordenador con el ___ trabajo. (dem)", "que", "con el que."), O("Esta es la amiga con la que estudio.", "con vor la que."), O("Es el hotel en el que trabaja mi tío.|Es el hotel en el que mi tío trabaja.", "en vor el que.")
      ] },
    { id: "es_lo_que", grp: "satz", t: "lo que", de: "Das, was …",
      explain: ["**lo que** = **was** oder **das, was**. Es steht für eine ganze Sache, nicht für ein Nomen.", "**Lo que** quiero es dormir. = Was ich will, ist schlafen.", "**todo lo que** = alles, was.", "In der Frage, auch in der indirekten, heißt es **qué** mit Akzent: ¿**Qué** quieres? No sé **qué** quieres."],
      vgl: ["Deutsch **was** kann beides sein: Er macht, **was** er will = Hace **lo que** quiere. **Was** will er? = ¿**Qué** quiere?"],
      ex: [["No entiendo **lo que** dices.", "Ich verstehe nicht, was du sagst."], ["Eso es todo **lo que** sé.", "Das ist alles, was ich weiß."]],
      tasks: [
        P("___ más me gusta es la música.", ["Lo que", "Que", "Qué"], "das, was = lo que."), P("¿___ haces esta tarde?", ["Qué", "Lo que", "Que"], "Frage: qué."), P("Te doy todo ___ tengo.", ["lo que", "que", "qué"], "alles, was = todo lo que."),
        P("El libro ___ leo es interesante.", ["que", "lo que", "qué"], "Bezug auf ein Nomen: que."), P("Mi hermano hace siempre ___ quiere.", ["lo que", "que", "el que"], "was er will = lo que quiere."), P("„Das, was du sagst, stimmt.“", ["Lo que dices es verdad.", "Que dices es verdad.", "El que dices es verdad."], "das, was = lo que."),
        G("No me gusta ___ que haces. (das)", "lo", "das, was = lo que."), G("Todo lo ___ compro es para ti. (was)", "que", "alles, was = todo lo que."), O("Lo que necesito es un café.", "lo que am Anfang."), O("No creo todo lo que dice.", "alles, was = todo lo que.")
      ] },
    { id: "es_se_pasiva", grp: "satz", t: "se habla, se venden", de: "Man spricht, wird verkauft",
      explain: ["**se + Verb** = **man** tut etwas oder etwas **wird getan**.", "Das Verb richtet sich nach der **Sache**: **Se vende** una casa. **Se venden** libros.", "Ohne Sache steht die Einzahl: Aquí **se come** bien.", "Wer es tut, ist unwichtig und wird nicht genannt."],
      vgl: ["„Hier spricht man Spanisch“ und „Hier wird Spanisch gesprochen“: beides **Aquí se habla español**."],
      ex: [["En España **se cena** tarde.", "In Spanien isst man spät zu Abend."], ["Aquí **se alquilan** bicicletas.", "Hier werden Fahrräder vermietet."]],
      tasks: [
        P("Aquí se ___ español.", ["habla", "hablan", "hablar"], "español: Einzahl."), P("En esta tienda se ___ zapatos.", ["venden", "vende", "vender"], "zapatos: Mehrzahl."), P("„Man isst hier gut.“", ["Aquí se come bien.", "Aquí comen se bien.", "Aquí hombre come bien."], "man = se."),
        P("En este país se ___ tres lenguas.", ["hablan", "habla", "habláis"], "tres lenguas: Mehrzahl."), P("No se ___ comer en clase.", ["puede", "pueden", "puedes"], "man kann = se puede."), P("El vino se ___ con uvas.", ["hace", "hacen", "haz"], "el vino: Einzahl."),
        G("En Navidad se ___ muchos regalos. (comprar)", "compran", "muchos regalos: Mehrzahl."), G("Aquí se ___ el mejor pan. (hacer)", "hace", "el pan: Einzahl."), O("En este restaurante se come muy bien.|Se come muy bien en este restaurante.", "man isst = se come."), O("Aquí se venden libros antiguos.|Se venden aquí libros antiguos.|Se venden libros antiguos aquí.", "libros: Mehrzahl.")
      ] },

    // ---------- Vergangenheit (perfecto) ----------
    { id: "es_perf_reg", grp: "perfecto", t: "he hablado, he comido", de: "perfecto bilden",
      explain: ["**haber** + Partizip: **he, has, ha, hemos, habéis, han**.", "Partizip: **-ar → -ado** (hablado), **-er und -ir → -ido** (comido, vivido).", "Das Partizip ändert sich **nie**: Ana ha **comido**, ellos han **comido**.", "Nichts darf dazwischenstehen. no und Pronomen kommen **davor**: **No lo** he visto."],
      vgl: ["Das Deutsche nimmt „haben“ oder „sein“: Ich **bin** gegangen. Das Spanische nimmt **immer haber**: **He** ido."],
      ex: [["Hoy **he desayunado** muy tarde.", "Heute habe ich sehr spät gefrühstückt."], ["¿**Habéis estado** en Toledo?", "Seid ihr in Toledo gewesen?"]],
      tasks: [
        P("Hoy yo ___ comido pescado.", ["he", "tengo", "ha"], "yo he."), P("Mis padres han ___ una casa. (comprar)", ["comprado", "comprados", "comprido"], "-ar: -ado, ändert sich nie."), P("¿Tú ___ dormido bien?", ["has", "tienes", "eres"], "tú has."),
        P("Nosotros hemos ___ mucho hoy. (beber)", ["bebido", "bebado", "bebidos"], "-er: -ido."), P("„Ich bin im Kino gewesen.“", ["He estado en el cine.", "Soy estado en el cine.", "Estoy estado en el cine."], "immer haber."), P("„Ich habe ihn nicht angerufen.“", ["No lo he llamado.", "He no lo llamado.", "No he lo llamado."], "no und lo stehen vor haber."),
        G("Ana ___ ido al médico. (haber)", "ha", "ella ha."), G("¿Vosotros habéis ___ el autobús? (perder)", "perdido", "-er: -ido."), G("Los niños ___ jugado en el parque. (haber)", "han", "ellos han."), O("Hoy no he estudiado nada.|No he estudiado nada hoy.", "no vor haber, dann das Partizip.")
      ] },
    { id: "es_part_unreg", grp: "perfecto", t: "hecho, visto, escrito", de: "Unregelmäßige Partizipien",
      explain: ["Diese musst du lernen: hacer → **hecho**, decir → **dicho**, ver → **visto**, poner → **puesto**.", "escribir → **escrito**, abrir → **abierto**, volver → **vuelto**, romper → **roto**, morir → **muerto**.", "Zusammengesetzte Verben gehen gleich: descubrir → **descubierto**, describir → **descrito**.", "Mit Akzent: leer → **leído**, traer → **traído**, oír → **oído**."],
      vgl: ["Wie im Deutschen „geschrieben“ statt „geschreibt“: Gerade die häufigen Verben sind unregelmäßig."],
      ex: [["¿Qué **has hecho** hoy?", "Was hast du heute gemacht?"], ["Mi hermano **ha roto** la ventana.", "Mein Bruder hat das Fenster kaputt gemacht."]],
      tasks: [
        P("¿Has ___ mis llaves? (ver)", ["visto", "veído", "vido"], "ver → visto."), P("Hoy he ___ un pastel. (hacer)", ["hecho", "hacido", "hizo"], "hacer → hecho."), P("Mi amiga me ha ___ una carta. (escribir)", ["escrito", "escribido", "escrita"], "escribir → escrito."),
        P("¿Quién ha ___ la puerta? (abrir)", ["abierto", "abrido", "abrito"], "abrir → abierto."), P("Mis padres todavía no han ___. (volver)", ["vuelto", "volvido", "volto"], "volver → vuelto."), P("¿Dónde has ___ el móvil? (poner)", ["puesto", "ponido", "posto"], "poner → puesto."),
        G("Pablo no ha ___ la verdad. (decir)", "dicho", "decir → dicho."), G("Se me ha ___ el reloj. (romper)", "roto", "romper → roto."), G("Hemos ___ un libro muy bueno. (leer)", "leído", "leer → leído, mit Akzent."), O("Hoy hemos visto una película divertida.|Hemos visto hoy una película divertida.|Hemos visto una película divertida hoy.", "ver → visto.")
      ] },
    { id: "es_perf_signal", grp: "perfecto", t: "hoy, esta semana, ya", de: "Wann nimmt man das perfecto?",
      explain: ["Das perfecto passt, wenn der Zeitraum **noch nicht vorbei** ist: **hoy, esta mañana, esta semana, este año**.", "Auch bei **ya** (schon), **todavía no** (noch nicht), **alguna vez** (jemals), **nunca** (nie).", "**hace poco** = vor Kurzem, wenn es sich noch nah anfühlt.", "So spricht man in Spanien. In Lateinamerika hört man hier oft das indefinido."],
      vgl: ["Deutsch nimmt das Perfekt auch für gestern: Ich **habe** gestern **gegessen**. Im Spanischen geht das nicht: Ayer **comí**."],
      ex: [["**Esta semana** he trabajado mucho.", "Diese Woche habe ich viel gearbeitet."], ["¿Has comido **alguna vez** paella?", "Hast du jemals Paella gegessen?"]],
      tasks: [
        P("___ he comido dos manzanas.", ["Hoy", "Ayer", "El lunes pasado"], "hoy ist noch nicht vorbei."), P("Welches Wort passt zum perfecto?", ["este año", "el año pasado", "en 2020"], "este año läuft noch."), P("(noch) ___ no he hecho los deberes.", ["Todavía", "Ya", "Ayer"], "noch nicht = todavía no."),
        P("¿Has estado ___ en Argentina? (jemals)", ["alguna vez", "ayer", "la semana pasada"], "jemals = alguna vez."), P("¿Ya ___ llamado a tu abuela? (du)", ["has", "eres", "llevas"], "ya + perfecto: tú has."), P("___ he visto el mar. (nie)", ["Nunca", "Nada", "Nadie"], "nie = nunca."),
        G("Esta mañana yo ___ desayunado con mi padre. (haber)", "he", "esta mañana + perfecto."), G("¿Vosotros ya ___ comido? (haber)", "habéis", "vosotros habéis."), O("Esta semana hemos tenido tres exámenes.|Hemos tenido tres exámenes esta semana.|Hemos tenido esta semana tres exámenes.", "esta semana + perfecto."), O("Mi hermano todavía no ha llegado.|Todavía no ha llegado mi hermano.", "todavía no vor haber.")
      ] },
    { id: "es_perf_indef", grp: "perfecto", t: "¿he ido o fui?", de: "perfecto oder indefinido",
      explain: ["**perfecto**: Der Zeitraum **läuft noch** oder der Zeitpunkt ist egal. Hoy **he ido** al cine.", "**indefinido**: Der Zeitraum ist **vorbei**. Ayer **fui** al cine.", "perfecto-Wörter: hoy, esta semana, este mes, ya, nunca.", "indefinido-Wörter: ayer, la semana pasada, el mes pasado, en 2015, hace dos años."],
      vgl: ["Im Deutschen heißt beides oft „ich **bin gegangen**“. Schau im Spanischen auf das **Zeitwort**."],
      ex: [["Este año **hemos viajado** poco. El año pasado **viajamos** mucho.", "Dieses Jahr sind wir wenig gereist. Letztes Jahr sind wir viel gereist."]],
      tasks: [
        P("Ayer ___ una carta.", ["escribí", "he escrito"], "ayer ist vorbei: indefinido."), P("Hoy ___ una carta.", ["he escrito", "escribí"], "hoy läuft noch: perfecto."), P("La semana pasada mi tía ___ de México.", ["volvió", "ha vuelto"], "la semana pasada: indefinido."),
        P("Este mes ___ tres libros.", ["he leído", "leí"], "este mes: perfecto."), P("Hace dos años ___ en Barcelona.", ["vivimos", "hemos vivido"], "hace dos años: indefinido."), P("Esta tarde ___ a mi primo en el parque.", ["he visto", "vi"], "esta tarde: perfecto."),
        G("El verano pasado nosotros ___ a Mallorca. (ir)", "fuimos", "vorbei: indefinido."), G("Hoy Ana ___ tarde a clase. (llegar)", "ha llegado", "hoy: perfecto."), G("En 2020 mis padres ___ un coche. (comprar)", "compraron", "en 2020: indefinido."), O("Esta mañana he visto a tu hermana.|He visto a tu hermana esta mañana.|He visto esta mañana a tu hermana.", "esta mañana + perfecto.")
      ] },
    { id: "es_plusc", grp: "perfecto", t: "había salido", de: "pluscuamperfecto: Was vorher war",
      explain: ["Es zeigt, was **vor** etwas anderem in der Vergangenheit passiert war.", "**había, habías, había, habíamos, habíais, habían** + Partizip.", "Cuando llegué, el tren ya **había salido**. = Als ich ankam, war der Zug schon **abgefahren**."],
      vgl: ["Wie das deutsche Plusquamperfekt: ich **hatte** gegessen, ich **war** gegangen. Im Spanischen immer **había**."],
      ex: [["No tenía hambre porque ya **había comido**.", "Ich hatte keinen Hunger, weil ich schon gegessen hatte."], ["Nunca **habíamos visto** el mar.", "Wir hatten das Meer noch nie gesehen."]],
      tasks: [
        P("Cuando llegué a casa, mis padres ya ___ cenado.", ["habían", "han", "eran"], "Vorher passiert: habían."), P("Estaba cansada porque ___ dormido mal. (ich)", ["había", "he", "estaba"], "Vorher passiert: había."), P("Was passierte zuerst? Cuando llamé, Ana ya había salido.", ["Ana ging weg.", "Ich rief an."], "había + Partizip = vorher."),
        P("Nosotros nunca ___ estado en Asturias.", ["habíamos", "éramos", "estábamos"], "nosotros habíamos."), P("„Ich hatte es vergessen.“", ["Lo había olvidado.", "Lo tenía olvidado yo.", "Había lo olvidado."], "Pronomen vor había."), P("La tienda ya había ___. (cerrar)", ["cerrado", "cerrada", "cerró"], "Das Partizip ändert sich nie."),
        G("Pablo no fue al cine porque ya ___ visto la película. (haber)", "había", "Vorher passiert: había."), G("Cuando empezó a llover, nosotros ya ___ llegado al hotel. (haber)", "habíamos", "nosotros habíamos."), G("Ana estaba triste porque había ___ su móvil. (perder)", "perdido", "-er: -ido."), O("El autobús ya había salido.|Ya había salido el autobús.", "ya vor había.")
      ] },

    // ---------- Imperativ ----------
    { id: "es_imp_neg", grp: "imperativ", t: "¡No hables!", de: "Verneinter Imperativ",
      explain: ["Beim Verbot nimmst du **no + subjuntivo**: ¡Habla! → ¡**No hables**! ¡Come! → ¡**No comas**!", "Zu mehreren: ¡Hablad! → ¡**No habléis**!", "Unregelmäßig wie im subjuntivo: ¡**No vayas**! ¡**No seas** tonto! ¡**No hagas** eso! ¡**No digas** nada!", "Pronomen stehen jetzt **vor** dem Verb: ¡Cómpra**lo**! → ¡No **lo** compres!"],
      vgl: ["Im Deutschen bleibt die Form gleich: **Sprich!** – **Sprich** nicht! Im Spanischen wechselt sie."],
      ex: [["¡**No corras**!", "Lauf nicht!"], ["¡**No te preocupes**!", "Mach dir keine Sorgen!"], ["¡**No abráis** la ventana!", "Macht das Fenster nicht auf!"]],
      tasks: [
        P("¡No ___ tan alto! (hablar, tú)", ["hables", "hablas", "habla"], "Verbot: subjuntivo."), P("¡No ___ eso! (comer, tú)", ["comas", "come", "comes"], "-er bekommt a: comas."), P("¡No ___ en el pasillo! (correr, vosotros)", ["corráis", "corred", "corréis"], "vosotros: corráis."),
        P("¡Haz los deberes! Das Gegenteil:", ["¡No hagas los deberes!", "¡No haz los deberes!", "¡No haces los deberes!"], "Verbot: no hagas."), P("¡Cómpralo! Das Gegenteil:", ["¡No lo compres!", "¡No cómpralo!", "¡No compres lo!"], "Pronomen vor dem Verb."), P("¡No ___ al parque solo! (ir, tú)", ["vayas", "ve", "vas"], "ir → no vayas."),
        G("¡No ___ la puerta! (abrir, tú)", "abras", "-ir bekommt a: abras."), G("¡No ___ tonto! (ser, tú)", "seas", "ser → no seas."), G("¡No ___ mi bici! (usar, vosotros)", "uséis", "vosotros: uséis."), P("„Sag nichts!“", ["¡No digas nada!", "¡No di nada!", "¡No dices nada!"], "decir → no digas.")
      ] },
    { id: "es_imp_usted", grp: "imperativ", t: "¡Hable! ¡Coman!", de: "Höflich auffordern: usted, ustedes",
      explain: ["Zu Personen, die du siezt, nimmst du die Form des **subjuntivo**.", "**usted**: ¡Hable! ¡Coma! ¡Escriba! **ustedes**: ¡Hablen! ¡Coman! ¡Escriban!", "Unregelmäßig: ¡**Venga**! ¡**Haga**! ¡**Ponga**! ¡**Diga**! ¡**Vaya**!", "Pronomen hängen hinten an: ¡Siénte**se**! ¡Cómpre**lo**! Beim Verbot stehen sie davor: ¡No **se** preocupe!"],
      vgl: ["Das ist das deutsche „**Sprechen Sie!**“. Das Sie wird im Spanischen meist weggelassen."],
      ex: [["**Siga** todo recto, señora.", "Gehen Sie geradeaus."], ["**Esperen** aquí, por favor.", "Warten Sie bitte hier."]],
      tasks: [
        P("¡___ aquí, señor! (firmar, usted)", ["Firme", "Firma", "Firmas"], "-ar bekommt e."), P("¡___ la puerta, por favor! (abrir, ustedes)", ["Abran", "Abren", "Abrid"], "-ir bekommt a."), P("¡___ usted a las ocho! (venir)", ["Venga", "Ven", "Viene"], "yo vengo → venga."),
        P("Zu wem passt „¡Come más!“?", ["zu einem Freund", "zu einer fremden Dame"], "come = tú."), P("Zu wem passt „¡Tome asiento!“?", ["zu einem fremden Herrn", "zu deinem Bruder"], "tome = usted."), P("„Setzen Sie sich!“", ["¡Siéntese!", "¡Siéntate!", "¡Se siente!"], "usted, Pronomen hinten."),
        G("¡___ más despacio, por favor! (hablar, usted)", "Hable", "-ar bekommt e."), G("¡___ mucha agua! (beber, ustedes)", "Beban", "-er bekommt a."), G("¡No ___ aquí! (entrar, usted)", "entre", "usted: subjuntivo."), P("„Machen Sie sich keine Sorgen!“", ["¡No se preocupe!", "¡No preocúpese!", "¡No te preocupes!"], "Verbot: Pronomen davor.")
      ] },

    // ---------- Objekte ----------
    { id: "es_obj_zwei", grp: "objekt", t: "me lo da", de: "Zwei Pronomen in einem Satz",
      explain: ["Erst die **Person**, dann die **Sache**: **me lo** da = er gibt es mir.", "Person: **me, te, nos, os**. Sache: **lo, la, los, las**.", "Beide stehen vor dem Verb: ¿El libro? Ana **me lo** compra.", "An Grundform und bejahten Imperativ hängen sie hinten dran, mit Akzent: Quiere comprár**melo**. ¡Dá**melo**!"],
      vgl: ["Im Deutschen ist es andersherum: Er gibt **es mir**. Im Spanischen: **me lo** da."],
      ex: [["¿Las fotos? Pablo **me las** manda.", "Die Fotos? Pablo schickt sie mir."], ["¿El secreto? **Te lo** digo mañana.", "Das Geheimnis? Ich sage es dir morgen."]],
      tasks: [
        P("¿El libro? Mi tía ___ compra.", ["me lo", "lo me", "me la"], "erst Person, dann Sache."), P("¿Las llaves? Ana ___ da.", ["me las", "las me", "me los"], "las llaves: las."), P("¿Los deberes? Mi padre ___ explica. (uns)", ["nos los", "los nos", "nos las"], "uns = nos, los deberes: los."),
        P("„Ich schicke sie dir.“ (la foto)", ["Te la mando.", "La te mando.", "Te lo mando."], "erst te, dann la."), P("„Gib es mir!“ (el lápiz)", ["¡Dámelo!", "¡Dálome!", "¡Me lo da!"], "Imperativ: hinten dran, erst me."), P("¿Me compras el helado? – Sí, ___ compro.", ["te lo", "me lo", "lo te"], "Ich kaufe es dir: te lo."),
        G("¿La verdad? Os ___ digo ahora. (sie)", "la", "la verdad: la."), G("¿Los zapatos? Mi madre ___ los compra. (mir)", "me", "mir = me, vor der Sache."), O("Mi hermano me lo explica siempre.|Mi hermano siempre me lo explica.|Siempre me lo explica mi hermano.|Siempre mi hermano me lo explica.", "me lo vor dem Verb."), O("Pablo nos las manda hoy.|Hoy Pablo nos las manda.|Pablo hoy nos las manda.|Hoy nos las manda Pablo.", "nos las vor dem Verb.")
      ] },
    { id: "es_obj_se", grp: "objekt", t: "se lo doy", de: "Aus le und les wird se",
      explain: ["Vor **lo, la, los, las** werden **le** und **les** immer zu **se**.", "~~Le lo~~ doy → **Se lo** doy = Ich gebe es ihm.", "se kann ihm, ihr, ihnen oder Ihnen heißen. Zur Klarheit hängst du es an: **Se lo** doy **a Ana**."],
      vgl: ["Dieses se hat nichts mit „sich“ zu tun. Es ist nur ein **le** in anderer Kleidung."],
      ex: [["¿El regalo? **Se lo** doy a mi madre.", "Das Geschenk? Ich gebe es meiner Mutter."], ["¿Las fotos? **Se las** mando a mis abuelos.", "Die Fotos? Ich schicke sie meinen Großeltern."]],
      tasks: [
        P("¿El libro? ___ doy a Pablo.", ["Se lo", "Le lo", "Lo se"], "le + lo = se lo."), P("¿La carta? ___ escribo a mis tíos.", ["Se la", "Les la", "Se lo"], "les + la = se la."), P("„Ich erkläre es ihr.“ (el problema)", ["Se lo explico.", "Le explico lo.", "Le lo explico."], "le + lo = se lo."),
        P("¿Las entradas? ___ compramos a los niños.", ["Se las", "Les las", "Las se"], "les + las = se las."), P("¿Los zapatos? Ana ___ regala a su hermano.", ["se los", "le los", "se las"], "los zapatos: se los."), P("Was heißt: Se lo digo?", ["Ich sage es ihm.", "Ich sage mir etwas.", "Er sagt es mir."], "se = ihm, ihr, ihnen."),
        G("¿El secreto? No ___ lo digo a nadie. (niemandem)", "se", "le + lo = se lo."), G("¿La foto? Se ___ mando a mi prima. (sie)", "la", "la foto: se la."), O("Mi padre se lo compra a Laura.", "se lo vor dem Verb."), O("Se las doy a mi abuela.|A mi abuela se las doy.", "se las vor dem Verb.")
      ] },

    // ---------- Verbverbindungen ----------
    { id: "es_seguir_ger", grp: "verbindung", t: "sigo estudiando", de: "Weiter, schon lange, die ganze Zeit",
      explain: ["**seguir** oder **continuar + gerundio** = etwas **weiterhin** tun: **Sigo viviendo** aquí = Ich wohne immer noch hier.", "**llevar + Zeit + gerundio** = etwas **schon so lange** tun: **Llevo dos años aprendiendo** español.", "**pasar + Zeit + gerundio** = Zeit damit **verbringen**: **Paso la tarde leyendo**."],
      vgl: ["Im Deutschen sind das kleine Wörter: **immer noch**, **schon seit**. Im Spanischen steckt es im Verb."],
      aus: ["Verneint: **seguir sin** + Grundform: Sigo **sin entender** = Ich verstehe es immer noch nicht."],
      ex: [["Mi abuelo **sigue trabajando**.", "Mein Opa arbeitet immer noch."], ["**Llevamos** una hora **esperando**.", "Wir warten schon seit einer Stunde."]],
      tasks: [
        P("Was heißt: Sigue lloviendo?", ["Es regnet immer noch.", "Es fängt an zu regnen.", "Es hört auf zu regnen."], "seguir + gerundio = weiterhin."), P("___ tres años aprendiendo inglés. (ich lerne seit)", ["Llevo", "Sigo", "Hago"], "llevar + Zeit + gerundio."), P("Mi hermana sigue ___. (dormir)", ["durmiendo", "dormir", "dormida"], "seguir + gerundio."),
        P("„Ich warte schon seit zehn Minuten.“", ["Llevo diez minutos esperando.", "Espero llevando diez minutos.", "Llevo esperar diez minutos."], "llevar + Zeit + gerundio."), P("Mis primos ___ la tarde jugando.", ["pasan", "siguen", "dejan"], "Zeit verbringen = pasar."), P("¿Continúas ___ en el mismo equipo? (jugar)", ["jugando", "jugar", "jugado"], "continuar + gerundio."),
        G("Nosotros ___ viviendo en la misma casa. (seguir)", "seguimos", "nosotros seguimos."), G("Ana lleva dos horas ___. (estudiar)", "estudiando", "llevar + Zeit + gerundio."), O("Mi padre sigue trabajando en Madrid.|En Madrid sigue trabajando mi padre.", "seguir + gerundio."), O("Llevamos mucho tiempo buscando un piso.", "llevar + Zeit + gerundio.")
      ] },
    { id: "es_dejar_volver", grp: "verbindung", t: "dejar de, volver a", de: "Aufhören, wieder tun",
      explain: ["**dejar de + Grundform** = **aufhören**: **Dejo de** fumar.", "**volver a + Grundform** = etwas **wieder** tun: **Vuelvo a** llamar = Ich rufe noch einmal an.", "**empezar a + Grundform** = **anfangen**: **Empiezo a** trabajar."],
      vgl: ["„wieder“ ist im Deutschen ein kleines Wort. Im Spanischen steckt es im Verb **volver a**."],
      ex: [["¡**Deja de** gritar!", "Hör auf zu schreien!"], ["Mi madre **ha vuelto a** estudiar.", "Meine Mutter studiert wieder."]],
      tasks: [
        P("Mi tío ha dejado ___ fumar.", ["de", "a", "–"], "aufhören = dejar de."), P("No contesta. Vuelvo ___ llamar.", ["a", "de", "–"], "wieder tun = volver a."), P("Was heißt: Ha vuelto a llover?", ["Es hat wieder geregnet.", "Es hat aufgehört zu regnen.", "Er kam im Regen zurück."], "volver a = wieder."),
        P("¡___ de hablar! El profesor está aquí. (hör auf)", ["Deja", "Vuelve", "Empieza"], "aufhören = dejar de."), P("(wieder) Ana ___ a tocar el piano después de tres años.", ["vuelve", "deja", "sigue"], "wieder = volver a."), P("„Ich habe aufgehört, Fleisch zu essen.“", ["He dejado de comer carne.", "He vuelto a comer carne.", "He dejado comiendo carne."], "dejar de + Grundform."),
        G("Mi hermana empieza ___ cocinar a las siete. (kleines Wort nach empezar)", "a", "anfangen = empezar a."), G("Nunca volvemos a ___ en ese restaurante. (comer)", "comer", "volver a + Grundform."), O("Pablo vuelve a jugar al fútbol.", "volver a + Grundform."), O("Mis vecinos no dejan de gritar.", "dejar de + Grundform.")
      ] },
    { id: "es_ser_estar_sinn", grp: "ser", t: "es listo, está listo", de: "Adjektive, die ihren Sinn ändern",
      explain: ["Mit ser und estar bedeuten einige Adjektive **etwas anderes**:", "**listo**: ser = klug, estar = fertig. **rico**: ser = reich, estar = lecker.", "**bueno**: ser = brav, gut, estar = gesund oder lecker. **malo**: ser = böse, estar = krank.", "**abierto / cerrado**: ser = offen / verschlossen (Mensch), estar = geöffnet / geschlossen.", "**atento**: ser = höflich, estar = aufmerksam. **claro**: ser = hell, estar = klar."],
      vgl: ["Merke: **ser** beschreibt den **Charakter** oder die Art, **estar** den **Zustand** jetzt."],
      ex: [["La sopa **está rica**.", "Die Suppe ist lecker."], ["Su familia **es rica**.", "Seine Familie ist reich."], ["¿**Estás listo**? Nos vamos.", "Bist du fertig? Wir gehen."]],
      tasks: [
        P("La paella ___ muy rica. (lecker)", ["está", "es"], "lecker = estar rico."), P("Ana saca buenas notas. ___ muy lista.", ["Es", "Está"], "klug = ser listo."), P("Un momento, todavía no ___ listo. (fertig)", ["estoy", "soy"], "fertig = estar listo."),
        P("Was heißt: Mi hermano está malo?", ["Mein Bruder ist krank.", "Mein Bruder ist böse."], "estar malo = krank."), P("Was heißt: Mi tía es muy abierta?", ["Meine Tante ist ein offener Mensch.", "Meine Tante hat geöffnet."], "ser abierto = Charakter."), P("El museo ___ cerrado los lunes.", ["está", "es"], "geschlossen = estar cerrado."),
        P("Tienes que ___ atento en clase. (aufpassen)", ["estar", "ser"], "aufpassen = estar atento."), P("El dueño de esta empresa ___ muy rico. (hat viel Geld)", ["es", "está"], "reich = ser rico."), G("Mi habitación ___ muy clara, tiene dos ventanas. (hell)", "es", "hell = ser claro."), O("Hoy la sopa está muy buena.|La sopa está muy buena hoy.|La sopa hoy está muy buena.", "lecker = estar bueno.")
      ] },

    // ---------- Zukunft ----------
    { id: "es_fut_reg", grp: "futuro", t: "hablaré, comerás", de: "futuro: Was sein wird",
      explain: ["Endungen direkt an die **ganze Grundform**: hablar**é**, hablar**ás**, hablar**á**, hablar**emos**, hablar**éis**, hablar**án**.", "Für **-ar, -er und -ir** sind sie gleich: comer**é**, vivir**é**.", "Alle außer nosotros haben einen **Akzent**.", "Für nahe Pläne sagt man öfter **ir a**: Voy a comer. Das futuro passt für Vorhersagen, Versprechen und Vermutungen: **Será** tarde = Es wird wohl spät sein."],
      vgl: ["Das deutsche „ich **werde** sprechen“ sind zwei Wörter. Im Spanischen ist es **eins**: hablaré."],
      ex: [["En 2050 **viviremos** en otros planetas.", "2050 werden wir auf anderen Planeten leben."], ["Te **llamaré** mañana.", "Ich werde dich morgen anrufen."]],
      tasks: [
        P("Mañana yo ___ a mi abuela. (llamar)", ["llamaré", "llamará", "llamé"], "yo: -é an die Grundform."), P("En el futuro los coches ___. (volar)", ["volarán", "vuelarán", "volán"], "ganze Grundform + -án."), P("Nosotros ___ en una casa grande. (vivir)", ["viviremos", "vivirémos", "viveremos"], "nosotros: -emos ohne Akzent."),
        P("¿Tú ___ conmigo? (comer)", ["comerás", "comarás", "comeras"], "tú: -ás mit Akzent."), P("Was heißt: Será tarde?", ["Es wird wohl spät sein.", "Es war spät."], "futuro = Vermutung."), P("Mañana ___ mucho. (llover)", ["lloverá", "llovió", "llueverá"], "Grundform + -á."),
        G("Vosotros ___ mucho en España. (aprender)", "aprenderéis", "vosotros: -éis."), G("Ana ___ médica. (ser)", "será", "Grundform ser + -á."), G("Yo nunca ___ este viaje. (olvidar)", "olvidaré", "yo: -é."), O("El próximo año viajaremos a Perú.|Viajaremos a Perú el próximo año.|Viajaremos el próximo año a Perú.", "nosotros: -emos.")
      ] },
    { id: "es_fut_unreg", grp: "futuro", t: "tendré, haré, podré", de: "futuro mit neuem Stamm",
      explain: ["Die Endungen bleiben gleich, nur der **Stamm** ändert sich.", "Mit **d**: tener → **tendré**, poner → **pondré**, salir → **saldré**, venir → **vendré**.", "Ohne **e**: poder → **podré**, querer → **querré**, saber → **sabré**, haber → **habré**, hay → **habrá**.", "Ganz kurz: hacer → **haré**, decir → **diré**."],
      vgl: ["Merke dir nur die yo-Form. Der Rest geht wie immer: tendr**é**, tendr**ás**, tendr**á** …"],
      ex: [["Mañana **haremos** una excursión.", "Morgen werden wir einen Ausflug machen."], ["¿**Podrás** venir el sábado?", "Wirst du am Samstag kommen können?"]],
      tasks: [
        P("Mañana yo no ___ tiempo. (tener)", ["tendré", "teneré", "tiendré"], "tener → tendré."), P("¿Qué ___ tú en verano? (hacer)", ["harás", "hacerás", "hazás"], "hacer → harás."), P("Mis amigos ___ a las ocho. (venir)", ["vendrán", "venirán", "viendrán"], "venir → vendrán."),
        P("Nosotros te ___ la verdad. (decir)", ["diremos", "deciremos", "dicimos"], "decir → diremos."), P("Mañana ___ mucha gente en la playa. (hay)", ["habrá", "hayrá", "habrán"], "hay → habrá, immer Einzahl."), P("El tren ___ a las diez. (salir)", ["saldrá", "salirá", "saliré"], "salir → saldrá."),
        G("Vosotros ___ venir con nosotros. (poder)", "podréis", "poder → podréis."), G("Pronto yo ___ la respuesta. (saber)", "sabré", "saber → sabré."), G("Ana ___ la mesa. (poner)", "pondrá", "poner → pondrá."), O("El domingo haremos una fiesta.|Haremos una fiesta el domingo.|Haremos el domingo una fiesta.", "hacer → haremos.")
      ] }
  ];
  topics.forEach(t => { t.jahr = 2; });
  S.topics.push(...topics);

  // Reihenfolge für das zweite Lernjahr. Nummern ab 11, damit sie sich nicht mit dem ersten Jahr überschneiden.
  // Sie zählt nur, wenn Wörter mit diesen Unit-Namen im Kasten liegen (gBuch in app.js).
  const va = S.books.find(b => b.key === "va1");
  va.vor = "¡Vamos! ¡Adelante!";   // beide Bände
  va.units.push(
    [11, "Band 2, Unidad 1", { A: "es_impf_reg es_impf_unreg es_todo", B: "es_impf_indef es_lo_adj es_bedeut_impf" }],
    [12, "Band 2, Unidad 2", { PP: "es_ser_estar_adj", A: "es_subj_reg es_subj_stamm es_subj_unreg es_subj_wunsch es_subj_gefuehl", B: "es_subj_unpers es_subj_inf" }],
    [13, "Band 2, Unidad 3", { A: "es_subj_zweifel", B: "es_neg_vorn es_subj_konj" }],
    [14, "Band 2, Unidad 4", { A: "es_perf_reg es_part_unreg es_perf_signal es_algun_ningun", B: "es_adj_stellung", C: "es_perf_indef" }],
    [15, "Band 2, Unidad 5", { A: "es_imp_neg es_adv_mente es_adv_steig", B: "es_obj_zwei es_obj_se es_poss_betont" }],
    [16, "Band 2, Unidad 6", { A: "es_se_pasiva es_relativ_praep es_bitte_que es_imp_usted", B: "es_plusc es_lo_que" }],
    [17, "Band 2, Unidad 7", { A: "es_perf_subj es_seguir_ger", B: "es_fut_reg es_fut_unreg es_dejar_volver", C: "es_ser_estar_sinn es_cualquier_cada" }]
  );

  // Grundwörter zum Antippen, die im ersten Jahr noch nicht vorkommen
  Object.entries({
    "da": "gibt (dar)", "haremos": "wir werden machen (hacer)", "aconsejo": "ich rate (aconsejar)", "alegro": "me alegro = ich freue mich", "alguno": "irgendeiner", "alguna": "irgendeine", "alumno": "Schüler", "alumnos": "Schüler (Mehrzahl)", "antes": "früher, vorher",
    "antigua": "alt; früher", "antiguos": "alt; früher (Mehrzahl)", "aprendiendo": "lernend (aprender)", "argentina": "Argentinien", "artista": "Künstler, Künstlerin",
    "asturias": "Asturien (Region in Nordspanien)", "atento": "aufmerksam; höflich", "avión": "Flugzeug", "ayuda": "Hilfe; hilft (ayudar)", "ayude": "helfe, subjuntivo (ayudar)", "año": "Jahr",
    "barrio": "Stadtviertel", "beba": "trinke, subjuntivo (beber)", "bici": "Fahrrad", "buenas": "gut (Mehrzahl)", "bueno": "gut", "buenos": "gut (Mehrzahl)", "buscando": "suchend (buscar)", "caballo": "Pferd",
    "cada": "jeder (einzelne)", "camina": "geht zu Fuß (caminar)", "cenado": "zu Abend gegessen (cenar)", "cerrado": "geschlossen", "cierra": "schließt (cerrar)", "clara": "hell; klar", "claro": "klar; hell",
    "coches": "Autos", "cocina": "Küche; kocht (cocinar)", "cocinaba": "kochte (cocinar)", "come": "isst (comer)", "comido": "gegessen (comer)", "comió": "aß (comer)", "compramos": "wir kaufen (comprar)",
    "compré": "ich kaufte (comprar)", "concierto": "Konzert", "conduce": "fährt Auto (conducir)", "conmigo": "mit mir", "conocí": "ich lernte kennen (conocer)", "conozco": "ich kenne (conocer)",
    "contesta": "antwortet; antworte! (contestar)", "continúas": "du machst weiter (continuar)", "corre": "läuft, rennt (correr)", "cosas": "Sachen", "creo": "ich glaube (creer)",
    "cualquier": "jeder beliebige", "cuántos": "wie viele", "cómpralo": "kauf es! (comprar)", "das": "du gibst (dar)", "decir": "sagen", "dejado": "gelassen; dejar de = aufhören",
    "dejan": "sie lassen; dejar de = aufhören", "desayunado": "gefrühstückt (desayunar)", "despacio": "langsam", "difícil": "schwierig", "digo": "ich sage (decir)", "divertida": "lustig",
    "dormido": "geschlafen (dormir)", "dormía": "schlief (dormir)", "dudo": "ich bezweifle (dudar)", "dueño": "Besitzer", "empezó": "fing an (empezar)", "empresa": "Firma",
    "encontramos": "wir finden, wir fanden (encontrar)", "entradas": "Eintrittskarten", "entrena": "trainiert (entrenar)", "entro": "ich gehe hinein (entrar)", "era": "war (ser)",
    "escribe": "schreibt (escribir)", "escribid": "schreibt! (escribir)", "escucha": "hört (escuchar)", "escuches": "zuhörst, subjuntivo (escuchar)", "ese": "dieser da", "eso": "das da",
    "espera": "wartet; warte! (esperar)", "espero": "ich hoffe; ich warte (esperar)", "estaba": "war (estar)", "estado": "gewesen (estar)", "estas": "diese hier (Mehrzahl)", "estos": "diese hier (Mehrzahl)",
    "estudiado": "gelernt (estudiar)", "estudié": "ich lernte (estudiar)", "explica": "erklärt (explicar)", "exámenes": "Prüfungen", "frío": "kalt; Kälte", "fumar": "rauchen", "futuro": "Zukunft",
    "fábrica": "Fabrik", "gritar": "schreien", "ha": "hat (haber)", "habitación": "Zimmer", "habéis": "ihr habt (haber)", "había": "hatte; es gab (haber)", "han": "sie haben (haber)", "has": "du hast (haber)",
    "haya": "habe, subjuntivo (haber); es gebe", "hayas": "habest, subjuntivo (haber)", "haz": "mach! (hacer)", "he": "ich habe (haber)", "hecho": "gemacht (hacer)", "hemos": "wir haben (haber)",
    "horas": "Stunden", "ido": "gegangen (ir)", "importante": "wichtig", "joven": "jung", "jugado": "gespielt (jugar)", "jugamos": "wir spielen, wir spielten (jugar)", "lavo": "me lavo = ich wasche mir",
    "lenguas": "Sprachen", "lentamente": "langsam", "leía": "las (leer)", "leído": "gelesen (leer)", "limpies": "putzt, subjuntivo (limpiar)", "lista": "klug; fertig", "listo": "klug; fertig",
    "llamar": "anrufen, rufen", "llamarme": "mich anrufen", "llamado": "angerufen (llamar)", "llames": "anrufst, subjuntivo (llamar)", "llega": "kommt an (llegar)", "llegado": "angekommen (llegar)",
    "llegues": "ankommst, subjuntivo (llegar)", "llegué": "ich kam an (llegar)", "lleva": "trägt; llevar + Zeit = schon so lange (llevar)", "llevamos": "wir tragen; llevar + Zeit = schon so lange (llevar)",
    "llover": "regnen", "llovió": "regnete (llover)", "llueve": "es regnet (llover)", "llámame": "ruf mich an! (llamar)", "lo": "es, ihn; lo bueno = das Gute", "lástima": "una lástima = schade",
    "mal": "schlecht", "malas": "schlecht (Mehrzahl)", "mamá": "Mama", "manda": "schickt (mandar)", "mando": "ich schicke (mandar)", "manos": "Hände", "manzanas": "Äpfel", "mar": "Meer", "mes": "Monat",
    "miedo": "Angst", "mientras": "während", "millones": "Millionen", "minutos": "Minuten", "misma": "gleiche", "mismo": "gleicher", "molesta": "stört (molestar)", "montaña": "Berg, Gebirge",
    "médica": "Ärztin", "méxico": "Mexiko", "mía": "meine", "nada": "nichts; schwimmt (nadar)", "nadie": "niemand", "navidad": "Weihnachten", "necesario": "nötig", "nervioso": "nervös",
    "ni": "ni … ni = weder … noch", "ninguna": "keine", "niño": "Kind, Junge", "niños": "Kinder", "normal": "normal", "nota": "Note", "notas": "Noten", "noticia": "Nachricht", "novia": "Freundin (Liebe)",
    "nuestra": "unsere", "ojalá": "hoffentlich", "olvides": "vergisst, subjuntivo (olvidar)", "ordenador": "Computer", "os": "euch", "parece": "scheint; me parece = ich finde (parecer)",
    "participar": "teilnehmen", "partido": "Spiel", "pasado": "vergangen, letzter", "pasillo": "Flur", "pastel": "Kuchen", "país": "Land", "pena": "me da pena = es tut mir leid", "pequeña": "klein",
    "perdimos": "wir verloren (perder)", "pero": "aber", "personas": "Personen", "perú": "Peru", "pide": "bittet (pedir)", "piden": "sie bitten (pedir)", "pienso": "ich denke (pensar)", "posible": "möglich",
    "prefiero": "ich mag lieber (preferir)", "prima": "Cousine", "primas": "Cousinen", "primo": "Cousin", "primos": "Cousins", "pronto": "bald, früh", "propio": "eigener", "próximo": "nächster",
    "puedes": "du kannst (poder)", "queremos": "wir wollen (querer)", "quien": "wer, der, die", "quiere": "will (querer)", "quieren": "sie wollen (querer)", "razón": "tener razón = recht haben",
    "recibe": "bekommt (recibir)", "regala": "schenkt (regalar)", "regalos": "Geschenke", "reloj": "Uhr", "repente": "de repente = plötzlich", "respuesta": "Antwort", "revistas": "Zeitschriften",
    "rica": "reich; lecker", "rico": "reich; lecker", "saca": "sacar notas = Noten bekommen (sacar)", "sacar": "sacar notas = Noten bekommen", "sale": "geht hinaus (salir)",
    "salgas": "hinausgehst, subjuntivo (salir)", "salido": "hinausgegangen (salir)", "secreto": "Geheimnis", "siempre": "immer", "siento": "ich fühle; es tut mir leid (sentir)",
    "sigue": "macht weiter, immer noch (seguir)", "sitio": "Platz", "solo": "nur; allein", "sopa": "Suppe", "sábados": "Samstage", "tele": "Fernsehen", "tenga": "habe, subjuntivo (tener)",
    "tengas": "habest, subjuntivo (tener)", "tenido": "gehabt (tener)", "tenía": "hatte (tener)", "terminado": "beendet (terminar)", "ti": "dich, dir", "toca": "berührt; spielt (Instrument) (tocar)",
    "todavía": "noch", "todo": "ganz; alles", "todos": "alle", "tonto": "dumm", "trabajo": "Arbeit; ich arbeite (trabajar)", "tráfico": "Verkehr", "tuyo": "deiner, deins", "tía": "Tante", "tías": "Tanten",
    "tío": "Onkel", "tíos": "Onkel und Tante", "uvas": "Trauben", "vecinos": "Nachbarn", "venden": "sie verkaufen (vender)", "venga": "komme, subjuntivo (venir)", "venido": "gekommen (venir)",
    "verano": "Sommer", "vi": "ich sah (ver)", "viajaremos": "wir werden reisen (viajar)", "viaje": "Reise", "viajo": "ich reise (viajar)", "vieja": "alt; langjährig", "vienen": "sie kommen (venir)",
    "visto": "gesehen (ver)", "viviendo": "wohnend (vivir)", "vivía": "wohnte (vivir)", "volvemos": "wir kommen zurück; volver a = wieder tun (volver)", "vuelve": "kommt zurück; volver a = wieder tun (volver)",
    "vuelvo": "ich komme zurück; volver a = wieder tun (volver)", "árboles": "Bäume"
  }).forEach(([k, v]) => { if (!S.gloss[k]) S.gloss[k] = v; });
})();
