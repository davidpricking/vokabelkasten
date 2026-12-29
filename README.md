# Vokabelkasten

Eine Vokabelkasten-App für Englisch ab Klasse 5 und weitere Sprachen. Vokabeln lassen sich hineinladen, die ein KI-Chatbot aus dem Foto einer Buchseite erstellt hat.

Die App läuft im Handy-Browser, lässt sich auf den Startbildschirm legen und funktioniert danach offline. Sie braucht keine Anmeldung und keinen API-Schlüssel. Name, Vokabeln und Lernstand bleiben im Browser auf dem Gerät.

## Was die App kann

- **Persönlich:** Beim ersten Start fragt die App nach dem Namen und der ersten Sprache. Jede Sprache hat ihren eigenen Kasten und erscheint oben als Fahne. Weitere Sprachen kommen über das + dazu.
- **Motivation:** Wortzähler mit Meilensteinen, ein Pausentag pro Woche schützt die Serie, Wortmonster für Wörter, die oft danebengehen, ein Wochen-Duell zu zweit am selben Handy und in der Camden-Welt Häuser, die mit dem Fach strahlender werden, Viertel im Nebel und ein täglicher Schatz.
- **Übungskalender:** Tage am Stück, Übungszeit heute und diese Woche, ein Monatskalender (Tag antippen zeigt Übungszeit, abgefragte Wörter, Trefferquote und neue Wörter) und die letzten Wochen im Vergleich.
- **Karteikasten mit 7 Fächern.** Ein Wort kommt nach 1, 2, 4, 8 und 16 Tagen, nach einem Monat und nach einem halben Jahr wieder dran. Richtig heißt ein Fach weiter, falsch heißt zwei Fächer zurück.
- **Kurze Runden** mit 10 Wörtern. Neue Wörter kommen zuerst als Auswahl aus vier Antworten, danach zum Eintippen. Falsche Wörter kommen in derselben Runde noch einmal. Bei kleinen Tippfehlern zeigt die App die richtige Schreibweise.
- **Grammatik** für Englisch nach dem Bildungsplan Baden-Württemberg (G9): Jedes Thema wird erst erklärt, mit Beispielen zum Anhören, danach kommen 8 Aufgaben (Lücke füllen, auswählen, Satz ordnen). Klasse 5 folgt Camden Town 5 (Theme 1 bis 6), Klasse 6 ist fertig, die höheren Klassen und Französisch stehen als Themenliste drin.
- **Freies Üben** jederzeit und **Testtraining** für eine einzelne Unit. Beides ändert die Fächer nicht.
- **Spracheingabe:** Wort sagen oder buchstabieren, wo der Browser Spracherkennung anbietet (Chrome, Safari). Englische Wörter werden vorgelesen.
- **Vokabeln aus einem Foto:** Foto aufnehmen, über das Teilen-Menü an ChatGPT, Claude oder Gemini schicken, die Antwort einfügen und in der Liste korrigieren.
- **Units teilen** per Link oder QR-Code. Der Link enthält nur die Wortliste.
- **KI-Hilfe pro Wort** (in den Einstellungen, anfangs aus): öffnet den eigenen KI-Chat mit einer Frage zum Wort.
- **Lernstand sichern** als Datei und wieder laden.

## Format für Vokabellisten

Eine Vokabel pro Zeile, Felder durch Semikolon getrennt. Der Beispielsatz ist freiwillig, eine Zeile mit `#` setzt den Namen der Unit.

```
# Unit 2 – My family
mother ; Mutter ; My mother is a doctor.
brother ; Bruder
to be late ; zu spät sein
```

## Veröffentlichen mit GitHub Pages

1. Im Repository auf **Settings → Pages** gehen.
2. Bei **Source** „Deploy from a branch“ wählen, Branch `main`, Ordner `/ (root)`, **Save**.
3. Nach ein bis zwei Minuten läuft die App unter `https://davidpricking.github.io/vokabelkasten/`.

Nach jeder Änderung an den Dateien in `sw.js` die `VERSION` erhöhen, damit installierte Apps die neue Fassung laden.

## Aufbau

Reines HTML, CSS und JavaScript ohne Build-Schritt:

- `index.html`, `style.css`, `app.js`: die App
- `lernlogik.js`: FSRS, Fächer, Fälligkeit (reine Funktionen), `speicher.js`: Schema-Nummer und Prüfung von Sicherungen
- `tests/`: `einheit.mjs` (Unit-Tests, `node tests/einheit.mjs`) und `rauchtest.mjs` (Browser-Test); laufen bei jedem PR
- Regeln für die Arbeit am Repo: `CLAUDE.md`, Entscheidungen: `ENTSCHEIDUNGEN.md`
- `grammar.js`: Grammatik-Themen mit Erklärungen und Aufgaben, aufgeteilt nach Klassenstufen
- `grammatik-78.js`: Grammatik-Themen für Klasse 7 und 8 in der Reihenfolge von Camden Town 7 und 8 (alle Sätze selbst geschrieben)
- `grammatik-9.js`: dasselbe für Klasse 9 und Camden Town 9
- `grammatik-es.js`: Spanisch, 1. Lernjahr. Kleine Grammatikteile ohne Buchbezug, dazu je Schulbuch nur die Reihenfolge (alle Sätze selbst geschrieben)
- `grammatik-es2.js`: Spanisch, 2. Lernjahr. Ergänzt `grammatik-es.js` um 41 Themen
- `sw.js`, `manifest.webmanifest`, `icons/`: Offline-Betrieb und Installation
- `fonts/`: Bricolage Grotesque, Kalam und Atkinson Hyperlegible (SIL Open Font License), lokal eingebunden
- `vendor/qrcode.js`: QR-Code-Generator von Kazuhiko Arase (MIT-Lizenz)
- `welt/welt.js`, `welt/camden.json`: die Camden-Welt in 3D. Jedes Wort, das sitzt (ab Fach 3), baut ein echtes Haus in Camden Town. three.js wird erst beim Öffnen geladen.
- `vendor/three.module.min.js`, `vendor/OrbitControls.js`, `vendor/MapControls.js`: three.js 0.170 (MIT-Lizenz, `vendor/LICENSE-three.txt`)
- `tools/osm-welt.mjs`, `tools/camden.overpassql`: bauen `welt/camden.json` aus einer Overpass-Abfrage (`node tools/osm-welt.mjs osm-camden.json`)

Kartendaten der Camden-Welt: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende, verfügbar unter der Open Database License (ODbL 1.0). `welt/camden.json` ist eine aus diesen Daten abgeleitete Datenbank und steht ebenfalls unter der ODbL.

Fotos der Wahrzeichen in `welt/fotos/`: von Wikimedia Commons unter freien Lizenzen (CC0, CC BY, CC BY-SA). Fotograf, Lizenz und Quelle stehen je Bild in `welt/fotos/credits.json` und werden in der App unter dem Foto angezeigt. Die Bilder wurden nur verkleinert.

Zum lokalen Testen reicht ein einfacher Webserver, zum Beispiel `python3 -m http.server` im Projektordner.
