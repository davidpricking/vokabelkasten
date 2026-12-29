# Regeln für Arbeit an diesem Repo (für Menschen und KI-Helfer)

Vokabelkasten: PWA ohne Build-Schritt, ohne Server, ohne Konten. Läuft über GitHub Pages direkt aus `main`.
Alles, was auf `main` landet, ist sofort live auf den Handys der Kinder. Darum gelten diese Regeln.

## Sprache
- Alles, was Nutzer oder der Projektinhaber lesen (Oberfläche, PR-Texte, Doku), auf Deutsch, in einfachen, ganzen Sätzen.
- Bestehender Code wird nicht übersetzt. Neue Kommentare auf Deutsch, wie im Rest des Codes.

## Pflicht bei jeder Änderung
1. In `sw.js` `VERSION` erhöhen (sonst holen installierte Apps die neue Fassung nicht).
2. Änderung an Programm-Dateien unter `welt/` (`*.js`, `stadt.json`) oder an three.js in `vendor/`: zusätzlich `WELT` in `sw.js` erhöhen. Andere Dateien unter `welt/` (Viertel-Daten, Bäume, Autos, Figuren, Modelle, Reliefs, Fotos): `DATEN`. Paris-Kacheln und Bodenbilder: `KACHELN`, London: `KACHELN_L`.
3. Neue Datei, die offline gebraucht wird: in `FILES` in `sw.js` eintragen. Große Dateien (3D, Bilder) nicht dort, sondern lazy.
4. Spielstand-Format geändert: `SCHEMA` in `speicher.js` erhöhen und einen Schritt in `migrate()` (app.js) ergänzen; `checkBackup` in `speicher.js` anpassen. Alte Spielstände müssen immer weiter laden.
5. Tests müssen grün sein: `node tests/einheit.mjs` (Lernlogik, ohne Browser) und `node tests/rauchtest.mjs` (Browser, braucht `npm i --no-save playwright`). Beide laufen als GitHub Action bei jedem PR.
6. Neue Startabläufe oder Knöpfe im Hauptweg: den Rauchtest anpassen.

## Aufbau
- `speicher.js`: Schema-Nummer des Spielstands (`SCHEMA`) und Prüfen/Reparieren von Sicherungen (`checkBackup`). Reine Funktionen, keine Oberfläche.
- `lernlogik.js`: FSRS, Fächer, Fälligkeit. Reine Funktionen ohne Uhr, Zufall und DOM (Zeit wird übergeben). Unit-Tests in `tests/einheit.mjs`.
- `app.js`: Oberfläche und alles andere (eine große IIFE). Mehrere Arbeitsstränge ändern sie: vor dem Start `main` holen, nur die nötigen Stellen anfassen.
- `grammar.js`, `grammatik-78.js` (Englisch Klasse 7/8), `grammatik-9.js` (Englisch Klasse 9), `grammatik-tippen.js` (englische Aufgaben, die ab Stufe 2 getippt werden, mit Grundform; Spanisch: `grammatik-tippen-es.js`), `grammatik-fr.js`, `grammatik-es.js` (Spanisch, für mehrere Schulbücher), `grammatik-es2.js` (Spanisch 2. Lernjahr, ergänzt die Datei davor), `verbs.js`, `verbes-fr.js`, `verbes-es.js`, `sprachen.js`, `klassenarbeit.js`, `wortangaben.js`: Inhalte und Zusatzmodule.
- `welt/`: 3D-Welten (London, Paris, Barcelona), werden erst beim Öffnen geladen.
- Entscheidungen mit Grund: `ENTSCHEIDUNGEN.md` (nummeriert, Nummern bleiben stabil).

## Was nie ins Repo darf
- Keine Buchinhalte: keine Wortlisten aus Schulbüchern, keine Buchsätze, keine Buchtexte, keine Bilder aus Büchern. Das Repo ist öffentlich.
- Keine fertigen Eselsbrücken-Filme als MP4.
- Keine Namen, Fotos oder Daten der Kinder, keine Schlüssel oder Passwörter.
- Keine Funktionen, die Daten vom Gerät an einen Server schicken. Keine KI-Chatbot-Funktion in der App (Kinder unter 13).

## Pull Requests
- Ein Thema je PR, gern klein.
- Gliederung: **Problem**, **Änderung**, **Geprüft**, **Nicht geprüft**, **Zu beachten**. Ehrlich sagen, was nicht getestet wurde.
- Lernstand der Kinder ist das Wertvollste: Jede Änderung an Speichern, Laden, Sicherung oder Migration braucht einen Test mit einem alten Spielstand.
