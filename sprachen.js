// Was je Sprache anders ist: Sticker-Album, Welt und Texte. Der Lern-Code in app.js ist für alle Sprachen gleich.
// Neue Sprache: einen Eintrag ergänzen und in app.js bei profileFor() zuordnen.
(() => {
// Album-Seite: { name, key, kind, bg, st: [[id, Fremdsprache, deutsch, Bild, Seltenheit: 0 normal, 1 selten, 2 legendär]] }
// kind: ohne = immer offen, "season" = nur in den Monaten months, "unit" = öffnet sich nach einer geschafften Unit
const ALBUM_EN = [
  { name: "London", bg: "#E8574A,#B3261E", st: [
    ["bus", "double-decker bus", "Doppeldeckerbus", "🚌", 0], ["cab", "black cab", "Londoner Taxi", "🚕", 0], ["phone", "phone box", "Telefonzelle", "☎️", 0],
    ["tube", "the Tube", "die Londoner U-Bahn", "🚇", 0], ["brolly", "umbrella", "Regenschirm", "☂️", 0], ["post", "postbox", "Briefkasten", "📮", 0],
    ["ben", "Big Ben", "Big Ben", "🕰️", 1], ["bridge", "Tower Bridge", "Tower Bridge", "🌉", 1], ["eye", "London Eye", "Riesenrad London Eye", "🎡", 1],
    ["crown", "the Crown Jewels", "die Kronjuwelen", "👑", 2]] },
  { name: "Camden", bg: "#9B5DE5,#5B2A86", st: [
    ["market", "market stall", "Marktstand", "🛍️", 0], ["guitar", "guitar", "Gitarre", "🎸", 0], ["record", "record", "Schallplatte", "💿", 0],
    ["boat", "canal boat", "Kanalboot", "🛶", 0], ["art", "street art", "Straßenkunst", "🎨", 0], ["shades", "sunglasses", "Sonnenbrille", "🕶️", 0],
    ["punk", "punk", "Punk", "🧑‍🎤", 1], ["skate", "skateboard", "Skateboard", "🛹", 1], ["drum", "drum", "Trommel", "🥁", 1],
    ["mic", "golden microphone", "goldenes Mikrofon", "🎤", 2]] },
  { name: "Food", bg: "#F08A24,#B85A0E", st: [
    ["chips", "fish and chips", "Fisch mit Pommes", "🍟", 0], ["tea", "a cup of tea", "eine Tasse Tee", "🫖", 0], ["toast", "toast", "Toast", "🍞", 0],
    ["beans", "baked beans", "weiße Bohnen in Tomatensoße", "🫘", 0], ["biscuit", "biscuit", "Keks", "🍪", 0], ["cupcake", "cupcake", "kleiner Kuchen", "🧁", 0],
    ["breakfast", "full English breakfast", "englisches Frühstück", "🍳", 1], ["pudding", "pudding", "Pudding, Nachtisch", "🍮", 1], ["straw", "strawberries and cream", "Erdbeeren mit Sahne", "🍓", 1],
    ["cake", "wedding cake", "Hochzeitstorte", "🎂", 2]] },
  { name: "Animals", bg: "#3FA34D,#1E6B2B", st: [
    ["fox", "fox", "Fuchs", "🦊", 0], ["squirrel", "squirrel", "Eichhörnchen", "🐿️", 0], ["pigeon", "pigeon", "Taube", "🐦", 0],
    ["hedgehog", "hedgehog", "Igel", "🦔", 0], ["duck", "duck", "Ente", "🦆", 0], ["swan", "swan", "Schwan", "🦢", 0],
    ["corgi", "corgi", "Corgi", "🐕", 1], ["owl", "owl", "Eule", "🦉", 1], ["badger", "badger", "Dachs", "🦡", 1],
    ["unicorn", "unicorn", "Einhorn (Schottlands Wappentier)", "🦄", 2]] },
  { name: "School", bg: "#3C8DDE,#1F4E8F", st: [
    ["bag", "school bag", "Schultasche", "🎒", 0], ["pencil", "pencil", "Bleistift", "✏️", 0], ["book", "exercise book", "Schulheft", "📓", 0],
    ["lunch", "lunchbox", "Brotdose", "🍱", 0], ["bell", "school bell", "Schulglocke", "🔔", 0], ["ruler", "ruler", "Lineal", "📏", 0],
    ["trophy", "trophy", "Pokal", "🏆", 1], ["micro", "microscope", "Mikroskop", "🔬", 1], ["globe", "globe", "Globus", "🌍", 1],
    ["cap", "graduation cap", "Doktorhut", "🎓", 2]] },
  { name: "Adventures", bg: "#1F4E5F,#0E2A33", st: [
    ["ball", "football", "Fußball", "⚽", 0], ["cricket", "cricket bat", "Kricketschläger", "🏏", 0], ["kite", "kite", "Drachen (Spielzeug)", "🪁", 0],
    ["tennis", "tennis ball", "Tennisball", "🎾", 0], ["bike", "bike", "Fahrrad", "🚲", 0], ["tent", "tent", "Zelt", "⛺", 0],
    ["guard", "Queen's Guard", "königlicher Wachsoldat", "💂", 1], ["castle", "castle", "Burg, Schloss", "🏰", 1], ["dragon", "dragon", "Drache (Wappentier von Wales)", "🐉", 1],
    ["nessie", "Loch Ness Monster", "Ungeheuer von Loch Ness", "🦕", 2]] }
  ,
  // Jahreszeiten-Seite: nur im Winter in den Päckchen, kommt jedes Jahr wieder
  { name: "Winter in London", key: "winter", kind: "season", months: [11, 0, 1], bg: "#5AA9E6,#1D4E89", st: [
    ["w_snowman", "snowman", "Schneemann", "⛄", 0], ["w_robin", "robin", "Rotkehlchen", "🐦", 0], ["w_cracker", "Christmas cracker", "Knallbonbon", "🎉", 0],
    ["w_mince", "mince pie", "weihnachtliches Törtchen", "🥧", 0], ["w_scarf", "hat and scarf", "Mütze und Schal", "🧣", 0], ["w_cocoa", "hot chocolate", "heiße Schokolade", "☕", 0],
    ["w_skates", "ice skates", "Schlittschuhe", "⛸️", 1], ["w_tree", "Christmas tree", "Weihnachtsbaum", "🎄", 1], ["w_stocking", "Christmas stocking", "Weihnachtsstrumpf", "🧦", 1],
    ["w_santa", "Father Christmas", "der Weihnachtsmann", "🎅", 2]] },
  // Unit-Seiten: eine neue Seite für jede Unit, in der 10 Wörter sitzen (höchstens alle 2 Tage eine)
  { name: "At Home", key: "home", kind: "unit", bg: "#E07A5F,#9C3D2B", st: [
    ["h_sofa", "sofa", "Sofa", "🛋️", 0], ["h_bed", "bed", "Bett", "🛏️", 0], ["h_key", "key", "Schlüssel", "🔑", 0],
    ["h_lamp", "lamp", "Lampe", "💡", 0], ["h_mirror", "mirror", "Spiegel", "🪞", 0], ["h_plant", "plant", "Pflanze", "🪴", 0],
    ["h_door", "front door", "Haustür", "🚪", 1], ["h_cat", "cat", "Katze", "🐈", 1], ["h_garden", "garden", "Garten", "🌷", 1],
    ["h_dream", "dream house", "Traumhaus", "🏡", 2]] },
  { name: "Hobbies", key: "hobbies", kind: "unit", bg: "#F15BB5,#9B1D6B", st: [
    ["b_brush", "paintbrush", "Pinsel", "🖌️", 0], ["b_books", "books", "Bücher", "📚", 0], ["b_camera", "camera", "Kamera", "📷", 0],
    ["b_game", "video game", "Videospiel", "🎮", 0], ["b_puzzle", "puzzle", "Puzzle", "🧩", 0], ["b_yoyo", "yo-yo", "Jo-Jo", "🪀", 0],
    ["b_magic", "magic trick", "Zaubertrick", "🎩", 1], ["b_chess", "chess", "Schach", "♟️", 1], ["b_skates", "roller skates", "Rollschuhe", "🛼", 1],
    ["b_star", "talent show star", "Star der Talentshow", "🌟", 2]] },
  { name: "Seaside", key: "seaside", kind: "unit", bg: "#00B4D8,#0A6E8A", st: [
    ["s_shell", "shell", "Muschel", "🐚", 0], ["s_crab", "crab", "Krebs", "🦀", 0], ["s_icecream", "ice cream", "Eis", "🍦", 0],
    ["s_flip", "flip-flops", "Flipflops", "🩴", 0], ["s_bucket", "bucket and spade", "Eimer und Schaufel", "🪣", 0], ["s_hat", "sun hat", "Sonnenhut", "👒", 0],
    ["s_dolphin", "dolphin", "Delfin", "🐬", 1], ["s_boat", "sailing boat", "Segelboot", "⛵", 1], ["s_seal", "seal", "Robbe", "🦭", 1],
    ["s_treasure", "pirate treasure", "Piratenschatz", "💎", 2]] },
  { name: "Weather", key: "weather", kind: "unit", bg: "#8E9AAF,#46536B", st: [
    ["e_sun", "sun", "Sonne", "☀️", 0], ["e_cloud", "cloud", "Wolke", "☁️", 0], ["e_rain", "rain", "Regen", "🌧️", 0],
    ["e_wind", "wind", "Wind", "🌬️", 0], ["e_snow", "snowflake", "Schneeflocke", "❄️", 0], ["e_fog", "fog", "Nebel", "🌫️", 0],
    ["e_rainbow", "rainbow", "Regenbogen", "🌈", 1], ["e_storm", "thunderstorm", "Gewitter", "⛈️", 1], ["e_tornado", "tornado", "Wirbelsturm", "🌪️", 1],
    ["e_lights", "northern lights", "Polarlicht", "🌌", 2]] },
  { name: "Sports Day", key: "sports", kind: "unit", bg: "#80B918,#3F6212", st: [
    ["o_medal", "medal", "Medaille", "🥇", 0], ["o_trainers", "trainers", "Turnschuhe", "👟", 0], ["o_badminton", "badminton", "Federball", "🏸", 0],
    ["o_basket", "basketball", "Basketball", "🏀", 0], ["o_swim", "swimming", "Schwimmen", "🏊", 0], ["o_watch", "stopwatch", "Stoppuhr", "⏱️", 0],
    ["o_rugby", "rugby ball", "Rugbyball", "🏉", 1], ["o_horse", "horse riding", "Reiten", "🏇", 1], ["o_row", "rowing", "Rudern", "🚣", 1],
    ["o_torch", "Olympic torch", "olympische Fackel", "🔥", 2]] },
  { name: "Mysteries", key: "mystery", kind: "unit", bg: "#5E548E,#231942", st: [
    ["m_ghost", "ghost", "Geist", "👻", 0], ["m_torch", "torch", "Taschenlampe", "🔦", 0], ["m_glass", "magnifying glass", "Lupe", "🔍", 0],
    ["m_steps", "footprints", "Fußspuren", "👣", 0], ["m_map", "map", "Landkarte", "🗺️", 0], ["m_letter", "secret letter", "geheimer Brief", "✉️", 0],
    ["m_detective", "detective", "Detektivin", "🕵️", 1], ["m_blackcat", "black cat", "schwarze Katze", "🐈‍⬛", 1], ["m_bat", "bat", "Fledermaus", "🦇", 1],
    ["m_crystal", "crystal ball", "Kristallkugel", "🔮", 2]] },
  { name: "Music & Stage", key: "stage", kind: "unit", bg: "#FF9F1C,#B4540A", st: [
    ["t_violin", "violin", "Geige", "🎻", 0], ["t_trumpet", "trumpet", "Trompete", "🎺", 0], ["t_piano", "piano", "Klavier", "🎹", 0],
    ["t_phones", "headphones", "Kopfhörer", "🎧", 0], ["t_ticket", "ticket", "Eintrittskarte", "🎫", 0], ["t_notes", "music notes", "Noten", "🎶", 0],
    ["t_masks", "theatre masks", "Theatermasken", "🎭", 1], ["t_ballet", "ballet shoes", "Ballettschuhe", "🩰", 1], ["t_sax", "saxophone", "Saxofon", "🎷", 1],
    ["t_fireworks", "fireworks", "Feuerwerk", "🎆", 2]] },
  { name: "Space", key: "space", kind: "unit", bg: "#3A0CA3,#10002B", st: [
    ["x_rocket", "rocket", "Rakete", "🚀", 0], ["x_planet", "planet", "Planet", "🪐", 0], ["x_moon", "moon", "Mond", "🌙", 0],
    ["x_star", "star", "Stern", "⭐", 0], ["x_scope", "telescope", "Fernrohr", "🔭", 0], ["x_sat", "satellite", "Satellit", "🛰️", 0],
    ["x_astro", "astronaut", "Astronautin", "🧑‍🚀", 1], ["x_alien", "alien", "Außerirdischer", "👽", 1], ["x_ufo", "UFO", "Ufo", "🛸", 1],
    ["x_comet", "comet", "Komet", "☄️", 2]] }
];
const MEILEN = {
  10: "Die ersten zehn sitzen. So fängt jeder Wortschatz an!", 25: "25 Wörter! Das ist schon eine ganze Buchseite.",
  50: "50 Wörter! Damit kannst du dich schon vorstellen und von dir erzählen.", 100: "100 Wörter! Jetzt verstehst du schon viele Sätze im Buch.",
  150: "150 Wörter! Du wirst richtig schnell.", 200: "200 Wörter! Das ist so viel wie ein halbes Schuljahr.",
  300: "300 Wörter! Damit kommst du in London durch einen ganzen Tag.", 400: "400 Wörter! Englische Lieder ergeben langsam Sinn.",
  500: "500 Wörter! Das ist ungefähr ein ganzes Schuljahr.", 750: "750 Wörter! Du kannst dich schon über fast alles unterhalten.",
  1000: "1000 Wörter! Mit so vielen versteht man die meisten Alltagsgespräche.", 1500: "1500 Wörter! Jetzt kannst du einfache Bücher lesen.",
  2000: "2000 Wörter! Damit verstehst du schon die meisten Wörter in einem Film.", 3000: "3000 Wörter! Das ist ein riesiger Wortschatz.",
  4000: "4000 Wörter! Kaum jemand in deinem Alter kann so viele.", 5000: "5000 Wörter! Unglaublich."
};
// Bild-Sticker liegen in stickers/<id>.webp (aus den ChatGPT-Bögen ausgeschnitten); Seiten ohne img zeigen Emojis
ALBUM_EN.forEach(p => p.img = true);
window.SPRACHEN = {
  en: { id: "en", farbe: "#1F4E5F", album: ALBUM_EN, welt: "london", weltName: "London-Welt", weltOrt: "in Greenwich", weltViertel: 6, weltSay: "en-GB", meilen: MEILEN },
  fr: { id: "fr", farbe: "#2338A0", tasten: ["é", "è", "ê", "à", "â", "ç", "ù", "û", "î", "ô", "ë", "ï", "œ"],
    album: [
    { name: "Paris", key: "paris", say: "fr-FR", img: true, bg: "#3A6FD8,#C8102E", st: [
      ["p_baguette", "la baguette", "das Baguette", "🥖", 0], ["p_croissant", "le croissant", "das Croissant", "🥐", 0], ["p_fromage", "le fromage", "der Käse", "🧀", 0],
      ["p_crepe", "la crêpe", "der Pfannkuchen", "🥞", 0], ["p_cafe", "le café", "der Kaffee, das Café", "☕", 0], ["p_metro", "le métro", "die U-Bahn", "🚇", 0],
      ["p_eiffel", "la tour Eiffel", "der Eiffelturm", "🗼", 1], ["p_sacre", "le Sacré-Cœur", "die Kirche Sacré-Cœur", "⛪", 1], ["p_arc", "l'Arc de Triomphe", "der Triumphbogen", "🏛️", 1],
      ["p_joconde", "la Joconde", "die Mona Lisa", "🖼️", 2]] },
    { name: "La cuisine", say: "fr-FR", img: true, bg: "#E76F51,#9D2F1C", st: [
      ["f_pomme", "la pomme", "der Apfel", "🍎", 0], ["f_fraise", "la fraise", "die Erdbeere", "🍓", 0], ["f_lait", "le lait", "die Milch", "🥛", 0],
      ["f_oeuf", "l'œuf", "das Ei", "🥚", 0], ["f_carotte", "la carotte", "die Karotte", "🥕", 0], ["f_glace", "la glace", "das Eis", "🍦", 0],
      ["f_chocolat", "le chocolat", "die Schokolade", "🍫", 1], ["f_gateau", "le gâteau", "der Kuchen", "🍰", 1], ["f_raisin", "le raisin", "die Weintraube", "🍇", 1],
      ["f_escargot", "l'escargot", "die Schnecke (als Essen)", "🐌", 2]] },
    { name: "Les animaux", say: "fr-FR", img: true, bg: "#52B788,#1B6B47", st: [
      ["f_chat", "le chat", "die Katze", "🐈", 0], ["f_chien", "le chien", "der Hund", "🐕", 0], ["f_lapin", "le lapin", "das Kaninchen", "🐇", 0],
      ["f_souris", "la souris", "die Maus", "🐭", 0], ["f_cheval", "le cheval", "das Pferd", "🐴", 0], ["f_vache", "la vache", "die Kuh", "🐄", 0],
      ["f_coq", "le coq", "der Hahn (Wappentier Frankreichs)", "🐓", 1], ["f_papillon", "le papillon", "der Schmetterling", "🦋", 1], ["f_grenouille", "la grenouille", "der Frosch", "🐸", 1],
      ["f_loup", "le loup", "der Wolf", "🐺", 2]] },
    // Diese Seiten öffnen sich nacheinander, je eine für jede Unit, in der 10 Wörter sitzen
    { name: "L'école", key: "fr_ecole", kind: "unit", say: "fr-FR", img: true, bg: "#4361EE,#1D2E8C", st: [
      ["f_cahier", "le cahier", "das Heft", "📓", 0], ["f_crayon", "le crayon", "der Bleistift", "✏️", 0], ["f_livre", "le livre", "das Buch", "📕", 0],
      ["f_regle", "la règle", "das Lineal", "📏", 0], ["f_sac", "le sac", "die Tasche", "🎒", 0], ["f_ciseaux", "les ciseaux", "die Schere", "✂️", 0],
      ["f_ordi", "l'ordinateur", "der Computer", "💻", 1], ["f_cantine", "la cantine", "die Schulkantine", "🍽️", 1], ["f_cloche", "la cloche", "die Glocke", "🔔", 1],
      ["f_diplome", "le diplôme", "das Abschlusszeugnis", "🎓", 2]] },
    { name: "Les loisirs", key: "fr_loisirs", kind: "unit", say: "fr-FR", img: true, bg: "#F72585,#8E0E4E", st: [
      ["f_velo", "le vélo", "das Fahrrad", "🚲", 0], ["f_ballon", "le ballon", "der Ball", "⚽", 0], ["f_musique", "la musique", "die Musik", "🎵", 0],
      ["f_guitare", "la guitare", "die Gitarre", "🎸", 0], ["f_jeu", "le jeu vidéo", "das Videospiel", "🎮", 0], ["f_bd", "la BD", "der Comic", "📚", 0],
      ["f_piscine", "la piscine", "das Schwimmbad", "🏊", 1], ["f_cinema", "le cinéma", "das Kino", "🎬", 1], ["f_skate", "le skate", "das Skateboard", "🛹", 1],
      ["f_tour", "le Tour de France", "die Tour de France (Radrennen)", "🚴", 2]] },
    { name: "La France", key: "fr_france", kind: "unit", say: "fr-FR", img: true, bg: "#3A6FD8,#0B2A6F", st: [
      ["f_plage", "la plage", "der Strand", "🏖️", 0], ["f_montagne", "la montagne", "der Berg", "⛰️", 0], ["f_chateau", "le château", "das Schloss", "🏰", 0],
      ["f_bateau", "le bateau", "das Boot, das Schiff", "⛵", 0], ["f_train", "le train", "der Zug", "🚄", 0], ["f_marche", "le marché", "der Markt", "🧺", 0],
      ["f_drapeau", "le drapeau", "die Flagge", "🇫🇷", 1], ["f_feu", "le feu d'artifice", "das Feuerwerk (am 14. Juli)", "🎆", 1], ["f_lavande", "la lavande", "der Lavendel", "🪻", 1],
      ["f_montblanc", "le mont Blanc", "der Mont Blanc (höchster Berg der Alpen)", "🏔️", 2]] }
    ],
    welt: "paris", weltName: "Paris-Welt", weltOrt: "in Montmartre", weltViertel: 6, weltSay: "fr-FR",   // Paris-Welt: zuerst Montmartre (welt/paris.js)
    meilen: { ...MEILEN, 300: "300 Wörter! Damit kommst du in Paris durch einen ganzen Tag.", 400: "400 Wörter! Französische Lieder ergeben langsam Sinn." }
  },
  es: { id: "es", farbe: "#B5121B", tasten: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
    album: [
    { name: "Madrid", key: "madrid", say: "es-ES", bg: "#C60B1E,#7A0610", st: [
      ["e_tapas", "las tapas", "kleine Häppchen", "🍢", 0], ["e_churros", "los churros", "Spritzgebäck", "🥨", 0], ["e_metro", "el metro", "die U-Bahn", "🚇", 0],
      ["e_plaza", "la plaza", "der Platz", "⛲", 0], ["e_parque", "el parque", "der Park", "🌳", 0], ["e_museo", "el museo", "das Museum", "🖼️", 0],
      ["e_palacio", "el palacio", "der Palast", "🏰", 1], ["e_futbol", "el fútbol", "der Fußball", "⚽", 1], ["e_oso", "el oso y el madroño", "der Bär mit dem Erdbeerbaum (Wahrzeichen Madrids)", "🐻", 1],
      ["e_flamenco", "el flamenco", "der Flamenco", "💃", 2]] },
    { name: "La comida", say: "es-ES", bg: "#F4A300,#A35A00", st: [
      ["e_manzana", "la manzana", "der Apfel", "🍎", 0], ["e_naranja", "la naranja", "die Orange", "🍊", 0], ["e_pan", "el pan", "das Brot", "🍞", 0],
      ["e_leche", "la leche", "die Milch", "🥛", 0], ["e_queso", "el queso", "der Käse", "🧀", 0], ["e_helado", "el helado", "das Eis", "🍨", 0],
      ["e_tortilla", "la tortilla", "das Kartoffelomelett", "🍳", 1], ["e_aceitunas", "las aceitunas", "die Oliven", "🫒", 1], ["e_sandia", "la sandía", "die Wassermelone", "🍉", 1],
      ["e_paella", "la paella", "die Paella (Reispfanne)", "🥘", 2]] },
    { name: "Los animales", say: "es-ES", bg: "#2A9D8F,#135C54", st: [
      ["e_gato", "el gato", "die Katze", "🐈", 0], ["e_perro", "el perro", "der Hund", "🐕", 0], ["e_pajaro", "el pájaro", "der Vogel", "🐦", 0],
      ["e_pez", "el pez", "der Fisch", "🐟", 0], ["e_caballo", "el caballo", "das Pferd", "🐴", 0], ["e_burro", "el burro", "der Esel", "🫏", 0],
      ["e_toro", "el toro", "der Stier", "🐂", 1], ["e_tortuga", "la tortuga", "die Schildkröte", "🐢", 1], ["e_delfin", "el delfín", "der Delfin", "🐬", 1],
      ["e_lince", "el lince ibérico", "der Pardelluchs (nur in Spanien)", "🐆", 2]] }
    ],
    welt: "barcelona", weltName: "Barcelona-Welt", weltOrt: "rund um die Sagrada Família", weltViertel: 5, weltSay: "es-ES",   // Barcelona-Welt: zuerst Sagrada Família (welt/barcelona.js)
    meilen: { ...MEILEN, 300: "300 Wörter! Damit kommst du in Madrid durch einen ganzen Tag.", 400: "400 Wörter! Spanische Lieder ergeben langsam Sinn." }
  },
  // Andere Sprachen: neutrale Texte, Album wie bisher
  andere: { id: "andere", farbe: "#1F4E5F", album: ALBUM_EN, welt: null, meilen: { ...MEILEN, 300: "300 Wörter! Damit kommst du im Urlaub durch einen ganzen Tag.", 400: "400 Wörter! Lieder ergeben langsam Sinn." } }
};
})();
