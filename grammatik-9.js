// Englisch Klasse 9: Grammatikthemen in der Reihenfolge von Camden Town 9 (Theme und Part laut Inhaltsverzeichnis).
// Alle Sätze, Erklärungen und Aufgaben sind selbst geschrieben, aus dem Buch wird nichts übernommen.
// Aufbau der Themen und Aufgaben: siehe Kopf von grammar.js. Diese Datei wird nach grammatik-78.js geladen.
// Was das Buch nur wiederholt, steht als review am Theme und zeigt auf die Themen aus Klasse 5 bis 8.
(() => {
  const E = window.GRAMMAR && window.GRAMMAR.Englisch; if (!E) return;
  const P = (satz, wahl, warum) => ["pick", satz, wahl, warum], O = (satz, warum) => ["order", satz, warum];
  const group = "Klasse 9 · Camden Town";

  const bands = [
    { id: "ct9-1", group, label: "Theme 1 · Who do you think you are?", review: ["tensemix", "modaltenses"] },
    { id: "ct9-2", group, label: "Theme 2 · A diverse family", review: ["pastperfect", "pastperfectprog", "comparison", "comparesent"] },
    { id: "ct9-3", group, label: "Theme 3 · Human rights" },
    { id: "ct9-4", group, label: "Theme 4 · Go with the flow", review: ["if3", "passive1", "reported", "reportedq", "reportedc"] },
    { id: "ct9-5", group, label: "Theme 5 · Great expectations", review: ["comparison", "comparesent", "bareinf"] },
    { id: "ct9-6", group, label: "Theme 6 · British voices", review: ["relative", "relative2", "contact", "gerund", "gerundprep"] }
  ];

  const topics = [
    // ---------- Theme 1 ----------
    { id: "partrel", band: "ct9-1", part: "C", t: "Participles instead of relative clauses", de: "the girl sitting there, the bike stolen last night",
      anim: [{ a: "The girl who is sitting there is my cousin.", b: "The girl sitting there is my cousin.", hint: "**who is** fällt weg. Das **-ing** bleibt." }],
      vgl: ["Im Deutschen geht das auch, aber vor dem Nomen: „das dort **sitzende** Mädchen“. Im Englischen steht alles Längere **hinter** dem Nomen: the girl **sitting there**.",
        "Falsch ist die deutsche Reihenfolge: ~~the there sitting girl~~.",
        "Typischer Fehler: ~~The girl is sitting there is my cousin.~~ In der Kurzform steht kein is."],
      vglEx: [["the man **waiting** outside", "der Mann, der draußen **wartet**"], ["a letter **written** in English", "ein auf Englisch **geschriebener** Brief"]],
      explain: ["Einen Relativsatz mit who, which oder that kannst du oft kürzen. Das Relativpronomen und die Form von be fallen weg.",
        "**Aktiv** (das Nomen tut etwas): **Verb + -ing**. The boy **playing** the guitar is Tom. = The boy who is playing …",
        "**Passiv** (mit dem Nomen wird etwas gemacht): **3. Form**. The phone **found** in the gym is mine. = The phone which was found …",
        "Test: Frage dich, ob das Nomen es **selbst tut** (-ing) oder ob es **gemacht wird** (3. Form)."],
      aus: ["Auch Zustandsverben bekommen hier ein -ing: people **living** in cities = people who **live** in cities.", "Ein einzelnes Partizip steht vor dem Nomen: a **broken** window, a **crying** baby."],
      ex: [["Do you know the woman **talking** to Dad?", "Kennst du die Frau, die mit Papa redet?"], ["The pictures **taken** by Mia are the best.", "Die Bilder, die Mia gemacht hat, sind die besten."], ["Anyone **wanting** to help is welcome.", "Jeder, der helfen will, ist willkommen."]],
      tasks: [
        P("The girl ___ next to Ben is my cousin.", ["sitting", "sits", "is sitting"], "Sie sitzt selbst: -ing. In der Kurzform steht kein is."),
        P("The bike ___ last night belonged to my sister.", ["stolen", "stealing", "was stolen"], "Das Rad wurde gestohlen: 3. Form ohne was."),
        P("People ___ in big cities often don't need a car.", ["living", "lived", "live"], "Die Leute wohnen dort selbst: -ing."),
        P("The songs ___ by the school band were great.", ["played", "playing", "were played"], "Die Lieder wurden gespielt: 3. Form ohne were."),
        P("Who is the man ___ to our teacher?", ["talking", "talked", "talks"], "Der Mann redet selbst: -ing."),
        P("I found an old letter ___ in French.", ["written", "writing", "wrote"], "Der Brief wurde geschrieben: 3. Form."),
        P("Do you know the boy ___ the red jacket?", ["wearing", "worn", "wears"], "Der Junge trägt sie selbst: -ing."),
        P("„die Frau, die am Fenster steht“", ["the woman standing at the window", "the at the window standing woman", "the woman is standing at the window"], "Alles Längere steht hinter dem Nomen, ohne is."),
        P("Kurzform von: The phone which was found in the gym is mine.", ["The phone found in the gym is mine.", "The phone finding in the gym is mine.", "The phone was found in the gym is mine."], "which was fällt weg, die 3. Form bleibt."),
        O("The cake made by my aunt tasted great.", "Erst das Nomen, dann die 3. Form mit by, dann das Hauptverb.")
      ] },

    // ---------- Theme 2 ----------
    { id: "pastperfmix", band: "ct9-2", part: "A", t: "Past perfect or simple past?", de: "Was war zuerst?",
      anim: [{ a: "The film started. Then we arrived.", b: "When we arrived, the film had started.", hint: "Was **vorher** war, bekommt **had + 3. Form**." }],
      vgl: ["Im Deutschen genauso gedacht: Als wir **ankamen**, **hatte** der Film schon **angefangen**. Beim Sprechen lassen wir das oft weg, im Englischen ändert sich dann aber der Sinn.",
        "Auch wo wir „war“ sagen, nimmt das Englische **had**: Er **war** gegangen → he **had** gone."],
      vglEx: [["When I came, she **had left**.", "Als ich kam, **war** sie schon **weg** (sie ging vorher)."], ["When I came, she **left**.", "Als ich kam, **ging** sie (erst dann)."]],
      explain: ["Zwei Dinge in der Vergangenheit: Das **frühere** steht im **past perfect** (had + 3. Form), das **spätere** im **simple past**.",
        "Signalwörter: **after, before, by the time, already, never … before, because**.",
        "Dauerte das Frühere länger an, nimmst du **had been + -ing**: They were tired because they **had been working** all day.",
        "Erzählst du einfach der Reihe nach, reicht das simple past: He **locked** the door and **went** home."],
      ex: [["I couldn't pay because I **had lost** my money.", "Ich konnte nicht zahlen, weil ich mein Geld verloren hatte."], ["She **had never flown** before that day.", "Sie war vor diesem Tag noch nie geflogen."], ["We **had been waiting** for an hour when he came.", "Wir hatten schon eine Stunde gewartet, als er kam."]],
      tasks: [
        P("We missed the beginning. When we got to the cinema, the film ___.", ["had already started", "has already started", "already starts"], "Der Film fing vorher an: had + 3. Form."),
        P("I ___ my keys at school, so I couldn't get into the house.", ["had left", "have left", "leave"], "Zuerst vergessen, dann vor der Tür stehen: had left."),
        P("They were tired because they ___ all day.", ["had been working", "have been working", "are working"], "Es dauerte vorher länger an: had been + -ing."),
        P("I had never seen snow before I ___ to Scotland.", ["went", "had gone", "have gone"], "Das Spätere steht im simple past."),
        P("First he locked the door. Then he ___ home.", ["walked", "had walked", "has walked"], "Der Reihe nach erzählt: simple past."),
        P("She ___ for two hours when the bus finally came.", ["had been waiting", "has been waiting", "is waiting"], "Bis zu einem Punkt in der Vergangenheit: had been + -ing."),
        P("By the time the doctor came, the pain ___.", ["had gone", "has gone", "goes"], "by the time: Das andere war vorher."),
        P("Was war zuerst? When I arrived, Mum had made dinner.", ["Mum made dinner.", "I arrived.", "Beides gleichzeitig."], "had made liegt vor arrived."),
        P("Was war zuerst? When I arrived, Mum made dinner.", ["I arrived.", "Mum made dinner.", "Das kann man nicht sagen."], "Zweimal simple past: eins nach dem anderen."),
        O("He was sad because he had lost the match.", "Hauptsatz, because, dann had + 3. Form.")
      ] },
    { id: "comparemore", band: "ct9-2", part: "C", t: "Comparison: more patterns", de: "the more … the better, twice as big as, much better",
      vgl: ["**je … desto** → **the … the …**, beide Male mit Steigerungsform: The **older** I get, the **more** I read.",
        "**doppelt so … wie** → **twice as … as**. **viel** besser → **much** better, nicht ~~very better~~.",
        "**immer** kälter → **colder and colder**, nicht ~~always colder~~."],
      vglEx: [["**The faster** you run, **the earlier** you'll be there.", "**Je schneller** du rennst, **desto früher** bist du da."], ["It's getting **darker and darker**.", "Es wird **immer dunkler**."]],
      explain: ["**the + Steigerungsform …, the + Steigerungsform …:** The **more** you practise, the **better** you get.",
        "**twice / three times / half + as … as:** Our house is **twice as big as** yours. Dazwischen steht die Grundform.",
        "Verstärken: **much, far, a lot** + better. Abschwächen: **a bit, a little** + better. Beim Superlativ: **by far** the best.",
        "**less + Adjektiv + than** heißt „weniger … als“: This film is **less** funny **than** the first one."],
      aus: ["Kurze Adjektive wiederholen die Endung (**bigger and bigger**), lange das more: **more and more expensive**."],
      ex: [["**The more** I think about it, **the less** I like it.", "Je mehr ich darüber nachdenke, desto weniger gefällt es mir."], ["He runs **twice as fast as** me.", "Er rennt doppelt so schnell wie ich."], ["She is **by far the best** player.", "Sie ist mit Abstand die beste Spielerin."]],
      tasks: [
        P("The more you practise, ___ you get.", ["the better", "better", "the best"], "je … desto: beide Male the + Steigerungsform."),
        P("___ we leave, the sooner we'll be there.", ["The earlier", "Earlier", "The earliest"], "je früher: the + Steigerungsform."),
        P("This laptop is twice as ___ as that one.", ["expensive", "more expensive", "most expensive"], "Zwischen as und as steht die Grundform."),
        P("My sister is ___ taller than me.", ["much", "very", "many"], "viel größer: much. very geht nicht vor einer Steigerungsform."),
        P("This is ___ the best film of the year.", ["by far", "very", "much more"], "mit Abstand: by far."),
        P("It's getting ___. Let's go inside.", ["colder and colder", "always colder", "cold and colder"], "immer kälter: Steigerungsform zweimal mit and."),
        P("His new song is less ___ than the old one.", ["interesting", "more interesting", "most interesting"], "Nach less steht die Grundform."),
        P("„halb so groß wie“", ["half as big as", "half so big than", "half bigger as"], "half + as + Grundform + as."),
        P("„Es wird immer teurer.“", ["It's getting more and more expensive.", "It's getting always more expensive.", "It's getting expensiver and expensiver."], "Langes Adjektiv: more and more."),
        O("This bag is three times as heavy as yours.", "three times + as + Grundform + as.")
      ] },

    // ---------- Theme 3 ----------
    { id: "partadv", band: "ct9-3", part: "C", t: "Participles instead of adverbial clauses", de: "Walking home, I met … / Having finished, she …",
      anim: [{ a: "When I was walking home, I met Tom.", b: "Walking home, I met Tom.", hint: "Gleiches Subjekt: **When I was** fällt weg." }],
      vgl: ["Im Deutschen klingt das altmodisch („**Pfeifend** ging er nach Hause“). Wir nehmen lieber einen Satz mit als, weil, nachdem. Im geschriebenen Englisch ist die Kurzform ganz normal.",
        "Beim Übersetzen ins Deutsche machst du wieder einen Nebensatz: **Feeling** ill, he stayed at home. → **Weil** er sich krank fühlte, blieb er zu Hause."],
      vglEx: [["**Being** late, we took a taxi.", "**Da** wir spät dran **waren**, nahmen wir ein Taxi."], ["**Having eaten**, they went out.", "**Nachdem** sie gegessen **hatten**, gingen sie hinaus."]],
      explain: ["Haben beide Satzteile **dasselbe Subjekt**, kannst du den Nebensatz kürzen: Bindewort und Subjekt fallen weg.",
        "**Gleichzeitig oder Grund: Verb + -ing.** **Hearing** a noise, she opened the door.",
        "**Vorher passiert: having + 3. Form.** **Having done** his homework, he went out.",
        "**Passiv: 3. Form.** **Built** in 1902, the bridge is still in use.",
        "Verneinung: **not** davor. **Not knowing** the answer, I said nothing."],
      aus: ["**while, when, before, after** dürfen stehen bleiben: **While waiting** for the bus, we talked.", "Bei verschiedenen Subjekten wird es unfreiwillig komisch: ~~Walking home, the rain started.~~ Hier würde der Regen nach Hause gehen."],
      ex: [["**Looking** out of the window, I saw a fox.", "Als ich aus dem Fenster schaute, sah ich einen Fuchs."], ["**Having lost** his key, he rang the bell.", "Weil er seinen Schlüssel verloren hatte, klingelte er."], ["**Surprised** by the question, she laughed.", "Überrascht von der Frage lachte sie."]],
      tasks: [
        P("___ home, I met my old teacher.", ["Walking", "Walked", "I walking"], "Gleichzeitig und selbes Subjekt: -ing, ohne I."),
        P("___ her homework, she went out to meet her friends.", ["Having finished", "Having finish", "Have finished"], "Vorher passiert: having + 3. Form."),
        P("___ in 1902, the bridge is still in use.", ["Built", "Building", "Having built"], "Die Brücke wurde gebaut: 3. Form."),
        P("___ tired, he went to bed early.", ["Feeling", "Felt", "He feeling"], "Grund mit demselben Subjekt: -ing."),
        P("Not ___ the answer, I said nothing.", ["knowing", "known", "knew"], "Verneinung: not + -ing."),
        P("While ___ for the bus, we ate our sandwiches.", ["waiting", "waited", "we waiting"], "while darf stehen bleiben, dann direkt -ing."),
        P("Kurzform von: Because she was ill, she stayed in bed.", ["Being ill, she stayed in bed.", "Been ill, she stayed in bed.", "Was ill, she stayed in bed."], "was wird zu being."),
        P("Kurzform von: After he had lost his key, he rang the bell.", ["Having lost his key, he rang the bell.", "Have lost his key, he rang the bell.", "Had losing his key, he rang the bell."], "had lost wird zu having lost."),
        P("Welcher Satz ist richtig?", ["Looking out of the window, I saw a fox.", "Looking out of the window, a fox was in the garden.", "Looked out of the window, I saw a fox."], "Ich schaue hinaus, nicht der Fuchs. Also muss I folgen."),
        O("Listening to music, she forgot the time.", "Erst die Kurzform mit -ing, dann Komma und Hauptsatz.")
      ] },

    // ---------- Theme 4 ----------
    { id: "ifmix", band: "ct9-4", part: "B", t: "Conditional clauses: type 1, 2 or 3?", de: "möglich, nur gedacht oder schon vorbei?",
      vgl: ["Das Deutsche hilft dir: **Wenn es regnet, bleiben wir** (Typ 1). **Wenn es regnen würde, blieben wir** (Typ 2). **Wenn es geregnet hätte, wären wir geblieben** (Typ 3).",
        "Der große Unterschied: „würde“ steht bei uns gern auch im wenn-Teil. Im Englischen steht im if-Teil **nie would**. Falsch ist ~~If I would have time~~."],
      vglEx: [["If I **had** time, I **would help** you.", "Wenn ich Zeit **hätte**, **würde** ich dir **helfen**."], ["If I **had had** time, I **would have helped** you.", "Wenn ich Zeit **gehabt hätte**, **hätte** ich dir **geholfen**."]],
      explain: ["**Typ 1, gut möglich:** if + simple present, **will** + Grundform. If I **see** her, I**'ll tell** her.",
        "**Typ 2, nur gedacht:** if + simple past, **would** + Grundform. If I **saw** her, I **would tell** her.",
        "**Typ 3, vorbei und nicht mehr zu ändern:** if + past perfect, **would have** + 3. Form. If I **had seen** her, I **would have told** her.",
        "So findest du den Typ: Schau auf den Satzteil, der schon dasteht. **will** gehört zu 1, **would** zu 2, **would have** zu 3."],
      aus: ["Statt will oder would gehen auch **can, may, could, might**: If you hurry, you **can** catch the bus.", "**unless** heißt „außer wenn“: I won't go **unless** you come too."],
      ex: [["If it **rains**, we**'ll stay** in.", "Wenn es regnet, bleiben wir drin."], ["If I **were** you, I **would say** sorry.", "Wenn ich du wäre, würde ich mich entschuldigen."], ["If you **had told** me, I **would have come**.", "Wenn du es mir gesagt hättest, wäre ich gekommen."]],
      tasks: [
        P("If it rains tomorrow, we ___ at home.", ["will stay", "would stay", "would have stayed"], "if + simple present: Typ 1 mit will."),
        P("If I ___ rich, I would travel around the world.", ["were", "am", "would be"], "would im Hauptsatz: Typ 2, im if-Teil simple past."),
        P("If you had asked me last week, I ___ you with the project.", ["would have helped", "will help", "helped"], "had asked und last week: Typ 3."),
        P("If she ___ earlier, she wouldn't have missed the bus.", ["had got up", "gets up", "would have got up"], "wouldn't have missed: Typ 3, im if-Teil had + 3. Form."),
        P("We would buy a dog if we ___ a garden.", ["had", "have", "would have"], "would buy: Typ 2, im if-Teil simple past."),
        P("I ___ you if I hear any news.", ["will call", "would call", "would have called"], "if I hear: Typ 1 mit will."),
        P("What would you do if you ___ a million pounds?", ["won", "win", "would win"], "would: Typ 2, im if-Teil nie would."),
        P("You won't pass the test ___ you study.", ["unless", "if", "because"], "außer wenn: unless."),
        P("Das Spiel ist schon verloren. Welcher Satz passt?", ["If they had trained more, they would have won.", "If they train more, they will win.", "If they trained more, they would win."], "Vorbei und nicht zu ändern: Typ 3."),
        P("Welcher Satz sagt: Das ist gut möglich?", ["If I find your pen, I'll tell you.", "If I found your pen, I'd tell you.", "If I had found your pen, I'd have told you."], "Gut möglich: Typ 1."),
        O("If I had seen you, I would have said hello.", "if + had + 3. Form, Komma, would have + 3. Form.")
      ] },
    { id: "passive2", band: "ct9-4", part: "C", t: "Passive voice: more forms", de: "must be done, is being built, I was given",
      anim: [{ a: "They must clean the room.", b: "The room must be cleaned.", hint: "Nach dem Modalverb: **be + 3. Form**." }],
      vgl: ["**Mir** wurde ein Platz angeboten. → **I** was offered a seat. Im Englischen darf die Person das Subjekt sein. Falsch ist ~~Me was offered a seat.~~",
        "„werden“ ist im Passiv nicht will oder become, sondern **be**: Das Haus **wird** gerade **gebaut**. → The house **is being** built.",
        "„muss gemacht **werden**“ → must **be** done."],
      vglEx: [["She **was given** a prize.", "**Ihr** wurde ein Preis **gegeben**."], ["It **can be seen** from here.", "Es **kann** von hier **gesehen werden**."]],
      explain: ["Immer gilt: **Form von be + 3. Form**. Nur die Form von be ändert sich.",
        "**Mit Modalverb:** can, must, should, will + **be** + 3. Form. The work **must be done**.",
        "**Gerade im Gange:** is/are **being** + 3. Form. **Schon fertig:** has/have **been** + 3. Form.",
        "**Verben mit zwei Objekten** (give, show, offer, tell, send): Die Person wird meist zum Subjekt. **He was shown** the way.",
        "**Verben mit Verhältniswort** behalten es: They laughed **at** him. → He was laughed **at**."],
      ex: [["The match **has been cancelled**.", "Das Spiel ist abgesagt worden."], ["We **were told** to wait.", "Uns wurde gesagt, dass wir warten sollen."], ["The baby **is being looked after** by Grandma.", "Um das Baby kümmert sich gerade Oma."]],
      tasks: [
        P("The rubbish must ___ today.", ["be taken out", "take out", "been taken out"], "Modalverb + be + 3. Form."),
        P("A new sports hall ___ at the moment.", ["is being built", "is been built", "being built"], "Gerade im Gange: is being + 3. Form."),
        P("I ___ a new phone for my birthday.", ["was given", "was gave", "am gave"], "Mir wurde gegeben: I was + given."),
        P("We ___ to wait outside.", ["were told", "told", "were telling"], "Uns wurde gesagt: were + told."),
        P("The letters ___ already been sent.", ["have", "are", "were"], "Schon fertig: have been + 3. Form."),
        P("Poor Tim! He ___ because of his hat.", ["was laughed at", "was laughed", "was laughing at"], "Das at von laugh at bleibt stehen."),
        P("The results will ___ on Friday.", ["be announced", "announce", "been announced"], "will + be + 3. Form."),
        P("This problem can ___ easily.", ["be solved", "solve", "been solved"], "can + be + 3. Form."),
        P("„Mir wurde ein Platz angeboten.“", ["I was offered a seat.", "Me was offered a seat.", "I offered a seat."], "Die Person wird zum Subjekt: I was offered."),
        O("She was shown the way by a friendly man.", "Person, was + 3. Form, Sache, dann by.")
      ] },

    // ---------- Theme 5 ----------
    { id: "lassen", band: "ct9-5", part: "B", t: "lassen: let, make, have or leave?", de: "erlauben, zwingen, beauftragen, zurücklassen",
      vgl: ["Unser „lassen“ hat viele Bedeutungen. Im Englischen musst du dich entscheiden: **erlauben, dazu bringen, beauftragen** oder **zurücklassen**?",
        "Hilfe: Sag im Deutschen erst, was du wirklich meinst. „Er ließ mich warten“ = Er **brachte mich dazu**. → He **made** me wait. „Er ließ mich gehen“ = Er **erlaubte** es. → He **let** me go."],
      vglEx: [["She **let** me drive.", "Sie **ließ** mich fahren (erlaubt)."], ["She **made** me clean up.", "Sie **ließ** mich aufräumen (gezwungen)."], ["I **left** my bag at home.", "Ich **ließ** meine Tasche zu Hause."]],
      explain: ["**let sb do** = erlauben: My parents **let** me **go**.",
        "**make sb do** = zwingen oder dazu bringen: The teacher **made** us **stay**. The film **made** me **cry**.",
        "**have sb do** = beauftragen, dafür sorgen, dass jemand es tut: I**'ll have** my brother **help** you.",
        "Nach allen dreien steht **Person + Grundform ohne to**.",
        "**leave** = zurücklassen oder so lassen, wie es ist: **Leave** the door open!"],
      aus: ["Im Passiv bekommt make ein to: We **were made to** wait. let gibt es im Passiv kaum, dafür nimmt man **be allowed to**."],
      ex: [["**Let** me **think** for a minute.", "Lass mich kurz nachdenken."], ["Loud music **makes** me **feel** nervous.", "Laute Musik macht mich nervös."], ["She **had** her son **carry** the bags.", "Sie ließ ihren Sohn die Taschen tragen."]],
      tasks: [
        P("My parents are relaxed. They ___ me stay up late on Saturdays.", ["let", "make", "leave"], "erlauben: let."),
        P("I didn't want to go to the party, but Mum ___ me go.", ["made", "let", "left"], "Ich wollte nicht, also gezwungen: make."),
        P("Sad films always ___ me cry.", ["make", "let", "leave"], "dazu bringen: make."),
        P("I ___ my jacket on the bus yesterday.", ["left", "let", "made"], "liegen lassen: leave, left."),
        P("Our teacher made us ___ the text again.", ["read", "to read", "reading"], "make + Person + Grundform ohne to."),
        P("Dad had the mechanic ___ the car.", ["check", "to check", "checks"], "have + Person + Grundform ohne to."),
        P("She doesn't ___ anyone read her diary.", ["let", "leave", "allow"], "erlauben, danach ohne to: let. Nach allow bräuchte man to read."),
        P("„Lass die Tür offen!“", ["Leave the door open!", "Let the door open!", "Make the door open!"], "So lassen, wie es ist: leave."),
        P("We were made ___ for an hour.", ["to wait", "wait", "waiting"], "Im Passiv kommt das to zurück."),
        O("Please let me finish my homework first.", "let + me + Grundform.")
      ] },
    { id: "havedone", band: "ct9-5", part: "B", t: "have something done", de: "etwas machen lassen",
      anim: [{ a: "I cut my hair.", b: "I had my hair cut.", hint: "Jemand anderes macht es: **had + Sache + 3. Form**." }],
      vgl: ["Ich **lasse** mein Rad **reparieren**. → I **have** my bike **repaired**. Die Sache steht in der **Mitte**, die 3. Form am Ende.",
        "Die Reihenfolge entscheidet! I **had my bike repaired** = Ich habe es reparieren **lassen**. I **had repaired my bike** = Ich hatte es **selbst** repariert.",
        "Falscher Freund: nicht let. Falsch ist ~~I let repair my bike.~~"],
      vglEx: [["We **had** our house **painted**.", "Wir **haben** unser Haus **streichen lassen**."], ["I must **have** my eyes **tested**.", "Ich muss meine Augen **testen lassen**."]],
      explain: ["Du machst etwas nicht selbst, sondern lässt es von jemand anderem machen, oft gegen Geld.",
        "Bauplan: **have + Sache + 3. Form**.",
        "Nur **have** ändert die Zeit: I **have** / **had** / **will have** / **am having** my bike **repaired**.",
        "Frage und Verneinung mit do: **Do** you **have** your hair **cut** here? I **didn't have** it **cut**.",
        "Wer es macht, steht mit **by** am Ende: … **by** a friend."],
      aus: ["In der Umgangssprache geht auch **get**: I **got** my hair **cut**.", "Manchmal geht es um etwas Schlimmes, das einem passiert: She **had** her phone **stolen**. = Ihr wurde das Handy gestohlen."],
      ex: [["I **had** my hair **cut** yesterday.", "Ich war gestern beim Friseur."], ["They **are having** a pool **built**.", "Sie lassen gerade einen Pool bauen."], ["Where did you **have** this photo **taken**?", "Wo hast du dieses Foto machen lassen?"]],
      tasks: [
        P("I went to the hairdresser's and ___.", ["had my hair cut", "had cut my hair", "let cut my hair"], "have + Sache + 3. Form. Der Friseur schneidet."),
        P("We must have the computer ___.", ["repaired", "repair", "repairing"], "Nach der Sache steht die 3. Form."),
        P("She is having her eyes ___ tomorrow.", ["tested", "test", "to test"], "Nach der Sache steht die 3. Form."),
        P("Where do you ___ your photos printed?", ["have", "let", "make"], "machen lassen: have + Sache + 3. Form."),
        P("Did you ___ your room painted?", ["have", "had", "let"], "Nach did steht die Grundform have."),
        P("I haven't ___ my bike checked yet.", ["had", "have", "let"], "present perfect von have: haven't had."),
        P("My grandparents have their shopping ___ every Friday.", ["delivered", "deliver", "to deliver"], "Nach der Sache steht die 3. Form."),
        P("„Er hat sein Rad reparieren lassen.“", ["He had his bike repaired.", "He had repaired his bike.", "He let his bike repair."], "had + Sache + 3. Form."),
        P("Wer hat gestrichen? They had their house painted.", ["jemand anderes", "sie selbst", "niemand"], "have + Sache + 3. Form: jemand anderes."),
        P("Wer hat gestrichen? They had painted their house.", ["sie selbst", "jemand anderes", "niemand"], "had painted ist past perfect: Sie taten es selbst."),
        O("We are having our kitchen painted this week.", "are having + Sache + 3. Form, dann die Zeit.")
      ] },

    // ---------- Theme 6 ----------
    { id: "relprep", band: "ct9-6", part: "B", t: "Relative clauses: prepositions and which", de: "the girl I danced with, …, which was great",
      vgl: ["Im Deutschen steht das Verhältniswort **vorn**: das Mädchen, **mit** dem ich tanzte. Im Englischen rutscht es ans **Ende**: the girl I danced **with**.",
        "Bezieht sich der Relativsatz auf den **ganzen Satz**, sagen wir **was**: Er kam zu spät, **was** mich ärgerte. Im Englischen steht hier **which**, nie what: He was late, **which** annoyed me."],
      vglEx: [["the friend I'm waiting **for**", "der Freund, **auf** den ich warte"], ["She won, **which** surprised us.", "Sie gewann, **was** uns überraschte."]],
      explain: ["Das Verhältniswort bleibt beim Verb am Ende: the bus (which) I was waiting **for**.",
        "Du sagst die Person oder Sache nicht noch einmal: ~~the girl I danced with her~~.",
        "**, which** mit Komma kann den ganzen Satz davor meinen: It rained all day, **which** was a pity.",
        "Nach **everything, something, all, nothing** steht **that** oder gar nichts: everything (**that**) he said. Nie what.",
        "**whose** heißt „dessen, deren“: the man **whose** car was stolen."],
      aus: ["Sehr förmlich steht das Verhältniswort vorn. Dann brauchst du **whom** oder **which**: the people **with whom** we work."],
      ex: [["Is this the book you were looking **for**?", "Ist das das Buch, das du gesucht hast?"], ["He forgot my birthday, **which** made me sad.", "Er vergaß meinen Geburtstag, was mich traurig machte."], ["That's all I know.", "Das ist alles, was ich weiß."]],
      tasks: [
        P("That's the boy I told you ___.", ["about", "about him", "about who"], "Das Verhältniswort steht am Ende, ohne him."),
        P("The chair I was sitting ___ suddenly broke.", ["on", "on it", "on which"], "Nur das Verhältniswort bleibt am Ende."),
        P("She failed the test, ___ surprised everyone.", ["which", "what", "that"], "Bezug auf den ganzen Satz: which."),
        P("He's never on time, ___ is really annoying.", ["which", "what", "who"], "Bezug auf den ganzen Satz: which."),
        P("Everything ___ he said was true.", ["that", "what", "who"], "Nach everything steht that, nie what."),
        P("The man ___ car was stolen called the police.", ["whose", "who's", "which"], "dessen Auto: whose."),
        P("My uncle, ___ lives in Wales, is a farmer.", ["who", "that", "which"], "Zusatzinfo mit Komma: who, nie that."),
        P("„das Mädchen, mit dem ich tanzte“", ["the girl I danced with", "the girl with that I danced", "the girl I danced with her"], "with ans Ende, ohne her."),
        P("Sehr förmlich: the people with ___ we work", ["whom", "who", "that"], "Direkt nach dem Verhältniswort: whom."),
        O("The people we stayed with were very friendly.", "with bleibt beim Verb stay, dann kommt der Rest des Hauptsatzes.")
      ] },
    { id: "gerundinf", band: "ct9-6", part: "C", t: "Gerund or infinitive?", de: "enjoy doing, decide to do",
      vgl: ["Im Deutschen steht fast immer „zu“: Ich genieße es **zu** schwimmen. Ich beschließe **zu** bleiben. Im Englischen entscheidet das **erste Verb**: enjoy **swimming**, decide **to stay**.",
        "Merkhilfe: **to** zeigt nach vorn wie ein Pfeil. Pläne und Wünsche (want, hope, decide, promise) nehmen **to**. **-ing** steht oft bei dem, was man schon tut oder kennt (enjoy, finish, stop)."],
      vglEx: [["I **enjoy reading**.", "Ich lese gern."], ["I **hope to win**.", "Ich hoffe **zu** gewinnen."]],
      explain: ["**Mit -ing:** enjoy, finish, avoid, mind, suggest, practise, keep, give up, can't stand, imagine.",
        "**Mit to:** want, decide, hope, plan, promise, refuse, agree, learn, offer, manage, can't afford, would like.",
        "**Nach Verhältniswörtern immer -ing:** interested **in learning**, before **going**, be used **to getting** up early.",
        "**Nach Adjektiven meist to:** It's difficult **to find** a job. I'm happy **to help**.",
        "**Beides ohne großen Unterschied:** like, love, hate, start, begin."],
      aus: ["would like, would love, would prefer nehmen immer **to**: I'd love **to come**. Aber: I love **dancing**."],
      ex: [["They **suggested going** by train.", "Sie schlugen vor, mit dem Zug zu fahren."], ["He **refused to say** sorry.", "Er weigerte sich, sich zu entschuldigen."], ["Would you **mind closing** the door?", "Würde es dir etwas ausmachen, die Tür zu schließen?"]],
      tasks: [
        P("I really enjoy ___ in the sea.", ["swimming", "to swim", "swim"], "enjoy + -ing."),
        P("We decided ___ at home.", ["to stay", "staying", "stay"], "decide + to."),
        P("She avoided ___ at me.", ["looking", "to look", "look"], "avoid + -ing."),
        P("He refused ___ sorry.", ["to say", "saying", "say"], "refuse + to."),
        P("Do you mind ___ the window?", ["closing", "to close", "close"], "mind + -ing."),
        P("I can't afford ___ a new phone.", ["to buy", "buying", "buy"], "can't afford + to."),
        P("They suggested ___ by train.", ["going", "to go", "goes"], "suggest + -ing, nie to."),
        P("She hopes ___ a doctor one day.", ["to become", "becoming", "become"], "hope + to."),
        P("I'm used to ___ up early.", ["getting", "get", "got"], "be used to: to ist hier ein Verhältniswort, also -ing."),
        P("Have you finished ___ your room?", ["tidying", "to tidy", "tidy"], "finish + -ing."),
        P("I'd love ___ to your party.", ["to come", "coming", "come"], "would love + to."),
        O("He promised to help me with my homework.", "promise + to + Grundform.")
      ] },
    { id: "gerundmean", band: "ct9-6", part: "C", t: "stop, remember, forget, try", de: "Mit -ing oder to? Der Sinn ändert sich",
      anim: [{ a: "He stopped to smoke.", b: "He stopped smoking.", hint: "**to**: Er hielt an, **um zu** rauchen. **-ing**: Er **hörte** damit **auf**." }],
      vgl: ["Im Deutschen hörst du den Unterschied an anderen Wörtern: anhalten, **um zu** … (to) oder **aufhören mit** … (-ing).",
        "Denk an den Pfeil: **to** zeigt nach vorn auf etwas, das noch kommt. **-ing** zeigt auf etwas, das schon war oder schon läuft."],
      vglEx: [["**Remember to call** her!", "**Denk daran**, sie anzurufen (kommt noch)."], ["I **remember calling** her.", "Ich **erinnere mich**, dass ich sie angerufen habe (war schon)."]],
      explain: ["**stop doing** = aufhören. **stop to do** = anhalten, um etwas zu tun.",
        "**remember to do** = daran denken, es zu tun. **remember doing** = sich erinnern, dass man es getan hat.",
        "**forget to do** = vergessen, es zu tun. **never forget doing** = nie vergessen, wie es war.",
        "**try to do** = versuchen, sich anstrengen. **try doing** = ausprobieren, ob es hilft."],
      ex: [["We **stopped to buy** some water.", "Wir hielten an, um Wasser zu kaufen."], ["Don't **forget to feed** the cat!", "Vergiss nicht, die Katze zu füttern!"], ["I'll never **forget meeting** her.", "Ich werde nie vergessen, wie ich sie kennenlernte."]],
      tasks: [
        P("We were hungry, so we stopped ___ something at a café.", ["to eat", "eating", "eat"], "anhalten, um zu essen: to."),
        P("Please stop ___! I can't hear the teacher.", ["talking", "to talk", "talk"], "aufhören mit: -ing."),
        P("Remember ___ your keys when you go out!", ["to take", "taking", "take"], "Es kommt noch: to."),
        P("I remember ___ her at a party last year.", ["meeting", "to meet", "meet"], "Es war schon: -ing."),
        P("Don't forget ___ the door tonight.", ["to lock", "locking", "lock"], "Es kommt noch: to."),
        P("I'll never forget ___ the sea for the first time.", ["seeing", "to see", "see"], "Es war schon, eine Erinnerung: -ing."),
        P("Was heißt: He stopped smoking?", ["Er hörte mit dem Rauchen auf.", "Er hielt an, um zu rauchen.", "Er versuchte zu rauchen."], "stop + -ing = aufhören."),
        P("Was heißt: I tried to open the window, but I couldn't?", ["Ich versuchte es, schaffte es aber nicht.", "Ich machte es zum Ausprobieren auf.", "Ich hörte auf, es zu öffnen."], "try + to = versuchen, sich anstrengen."),
        P("„Ich habe vergessen, dich anzurufen.“", ["I forgot to call you.", "I forgot calling you.", "I forgot call you."], "vergessen, es zu tun: forget + to."),
        O("We stopped to take some photos.", "anhalten, um zu: stopped + to + Grundform.")
      ] }
  ];

  // Bänder und Themen direkt hinter Klasse 8 einsetzen. passive2 stand in grammar.js schon als „kommt noch“ und bekommt hier Inhalt.
  const hinter = (liste, test) => liste.length - [...liste].reverse().findIndex(test);
  E.bands.splice(hinter(E.bands, b => /^ct8-/.test(b.id)), 0, ...bands);
  const neu = topics.map(t => Object.assign(E.topics.find(x => x.id === t.id) || {}, t));
  const rest = E.topics.filter(t => !neu.includes(t));
  rest.splice(hinter(rest, t => /^ct8-/.test(t.band)), 0, ...neu);
  E.topics = rest;

  // Grundwörter zum Antippen, die in den Sätzen oben vorkommen
  const g = { "afford": "sich leisten", "announce": "bekannt geben", "announced": "bekannt gegeben (announce)", "annoying": "ärgerlich, nervig", "avoided": "vermied (avoid)", "belonged": "gehörte (belong)", "broke": "ging kaputt (break)",
    "deliver": "liefern", "delivered": "geliefert (deliver)", "diary": "Tagebuch", "failed": "fiel durch, scheiterte (fail)", "felt": "fühlte (feel)", "forgot": "vergaß (forget)", "found": "fand, gefunden (find)", "gave": "gab (give)",
    "given": "gegeben (give)", "hairdresser's": "Friseursalon", "heavy": "schwer", "laptop": "Laptop", "less": "weniger", "lock": "abschließen", "locked": "schloss ab (lock)", "lost": "verlor, verloren (lose)", "mechanic": "Mechaniker/in",
    "mind": "etwas dagegen haben", "offered": "bot an, angeboten (offer)", "pounds": "Pfund (britisches Geld)", "practise": "üben", "printed": "gedruckt (print)", "promised": "versprach (promise)", "rang": "klingelte (ring)", "refused": "weigerte sich (refuse)",
    "relaxed": "entspannt, locker", "repaired": "repariert (repair)", "results": "Ergebnisse", "rubbish": "Müll", "scotland": "Schottland", "sent": "geschickt (send)", "shown": "gezeigt (show)", "solve": "lösen", "solved": "gelöst (solve)", "stayed": "blieb, geblieben (stay)",
    "suddenly": "plötzlich", "suggested": "schlug vor (suggest)", "surprised": "überraschte, überrascht (surprise)", "taken": "genommen, gemacht (take)", "tidying": "aufräumen (tidy)", "tried": "versuchte (try)", "twice": "zweimal, doppelt", "used": "benutzt; be used to = gewohnt sein", "wales": "Wales", "whose": "dessen, deren",
    "won": "gewann, gewonnen (win)", "worn": "getragen (wear)" };
  Object.entries(g).forEach(([k, v]) => { if (!E.gloss[k]) E.gloss[k] = v; });
})();
