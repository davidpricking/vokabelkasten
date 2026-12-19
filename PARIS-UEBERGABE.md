# Paris-Welt: Übergabe (Stand 19.12.2026)

Dieser Zweig (`claude/paris-probe`) ist ein **Probe-Stand**. Nichts davon ist in der App freigegeben, es gibt keinen PR. David entscheidet, was davon eingebaut wird.

Er baut auf `claude/project-thread-ou2v8p` (= PR 79) auf.

## 1. Schon als PR 79 bereit (wartet auf Davids Merge)
- **Nachbarviertel:** freigespielte Nachbarn zeigen echte Häuser und Straßen.
- **Sechs Lern-Ideen** (David 17.12.: „Bitte mache alles“):
  - Wortschilder (Fachfarbe + Fachnummer)
  - Fragen mit 🎤 (immer auch tippbar)
  - Sätze aus eigenen Wörtern
  - Wort-Aufträge („Trouve le café“)
  - Reparatur-Spaziergang
  - Satz bei Ankunft
- **Regel:** Eine Antwort in der Stadt zählt im Karteikasten wie „Haus antippen“.

## 2. Probe: Lernrunde in Paris (nur Anzeige, Lernlogik unverändert)
**Ablauf:**
- Die normale Runde aus `app.js` (`startRound`, `renderCard`, `grade`) läuft unverändert.
- Die Stadt fliegt nur mit und baut nach „Weiter“ das Haus des Wortes:
  - Flug 0,9 s
  - Bau 4,8 s stockwerkweise
  - Banner mit Wort und Übersetzung, fr. Vorlesen
  - 3 s Ansicht, dann der nächste Dialog
- Neue Wörter bauen auf einem eigenen leeren Bauplatz.
- „boulangerie“ baut auf einer echten Bäckerei (OSM shop).

**Eingriff in `app.js`:** nur vier passive Haken. Sie tun nichts, solange `window.PARIS_RUNDE` fehlt:
- `window.PARIS_RUNDE?.karte?.(card)`
- `window.PARIS_RUNDE?.antwort?.(card, result)`
- `window.PARIS_RUNDE?.grammatik?.()`
- `window.PARIS_RUNDE?.ende?.()`

**Gegenstück:** `rundeApi` in `welt/stadt.js`.

**Probe-Seite:** `paris-probe.html` (Handyrahmen, Ansicht „ganz“: App-Bildschirm durchsichtig über Paris).

**Wichtig für die Lernstrategie:** Ändert sich die Runde in `app.js`, müssen diese vier Aufrufe an den gleichen Stellen bleiben. Sonst baut die Stadt nicht mit.

## 3. Probe: Stadt-Look „Modell + Licht“ (David gewählt 17.12.)
- Am Anfang ist alles weiß (Gips-Shader). Jedes gelernte Wort bringt einen Farbfleck, der sich in der Umgebung ausbreitet.
- Das Fach bestimmt die Farbkraft (blass bis kräftig).
- Wahrzeichen sind nachts immer angestrahlt (4 Scheinwerfer).
- Höhennebel liegt in den Straßen und lichtet sich mit dem Lernen.
- Steuerung: `stilApi.set({...})` in `welt/stadt.js`, Testseite `stil.html`.
- **Offen:** genaue Regel „Wort → Farbe“ in der echten App.

## 4. Probe: echtere Menschen, Autos, Bäume
- **Menschen** (`welt/figuren.json`):
  - Quelle: Sketchfab CC BY, razvansavescu („Low-poly Man/Woman“). Werkzeug `tools/figuren/`.
  - Beine und Arme bewegen sich im Shader.
  - Nur die nächsten 40 je Figur, bis 110 m.
- **Autos** (`welt/autos.json`):
  - Quellen: Sketchfab CC BY, tselikov.viktor (Toon Cars) und scailman (Car pack). Werkzeug `tools/autos/`.
  - Taxis schwarz mit Dachschild.
  - Bis 300 m (Sparmodus 120 m).
- **Bäume** (`welt/baeume.json`, `welt/blaetter.js`):
  - 6 Arten: Platane, Rosskastanie, Linde, Spitzahorn, Schnurbaum, Zierkirsche.
  - Äste aus Blender Sapling (`tools/baeume/`). Die Blätter malt die App im Canvas.
  - Wind im Shader, im Winter kahl.
  - Stufen: voll bis 150 m, Zwischenstufe bis 450 m, dahinter Kugel. Sparmodus 90 m und 160 m.
- **Lizenzen:** nur CC0 oder CC BY. Die Urheber müssen in „Quellen“ genannt werden. Das ist vor dem Einbau noch nachzutragen.

## 5. Davids Regeln (gelten weiter)
- Nichts in die App einbauen ohne Davids „Ja“.
- Lernlogik, Speicher (`vokabelkasten.sprache.*`) und Album nicht ungefragt ändern.
- Offline-PWA: bei Änderungen an `welt/` VERSION und WELT-Cache in `sw.js` hochzählen.
- Mittelklasse-Android muss flüssig laufen. Vor jeder Lieferung die Flacker-Prüfung (`tools/flacker-pruefung/`).
- „© OpenStreetMap-Mitwirkende“ bleibt sichtbar. Keine KI in der App. Keine Wortlisten oder Schulbuchinhalte im Repo.

## 6. Offene Fragen an David
- Darf eine Liste mit etwa 40 Alltagsbegriffen und Gebäudeart (Bäckerei, Sportplatz …) ins Repo?
- Zwischenräume zwischen den Vierteln auf der Übersichtskarte markieren?
- Neuer Gesamt-Paris-Bau mit neuem Look?
