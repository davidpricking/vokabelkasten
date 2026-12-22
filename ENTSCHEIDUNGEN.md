# Entscheidungen

Nummeriert, mit Datum und Grund. Nummern bleiben stabil; eine geänderte Entscheidung wird ergänzt, nicht neu nummeriert.
„Gilt“ heißt: heutiger Stand, mit Grund. Wer entschieden hat: der Projektinhaber (David), außer anders vermerkt.

1. **Keine Server, keine Konten, Lernstand nur auf dem Gerät** (2026-10). Grund: Kinder unter 13, Datenschutz, keine Betriebskosten. Folge: Sicherung als Datei ist der einzige Weg zum Gerätewechsel.
2. **PWA ohne Build-Schritt, GitHub Pages aus `main`** (2026-10). Grund: so einfach wie möglich, ein Familienprojekt. Kein Framework.
3. **Karteikasten bleibt sichtbar, FSRS rechnet im Hintergrund** (2026-10-23). Grund: Das Kastengefühl motiviert, FSRS plant genauer. Richtig = mindestens ein Fach weiter, falsch = zwei zurück.
4. **Tagesbudget**: höchstens 30 Wiederholungen am Tag sichtbar, neue Wörter nur bei weniger als 20 offenen und unter 15 Minuten Übungszeit (2026-10-23). Grund: kein Berg, der Kinder abschreckt.
5. **„Wir sind bei“**: Abgefragt wird nur, was in der Schule schon dran war; das Kind schaltet selbst frei (2026-10-23).
6. **Keine Buchinhalte in der App oder im Repo** (2026-11-28). Grund: Urheberrecht. Wörter kommen über Import (Einfügen, Foto + eigene KI, Teilen-Link). Grammatik nutzt Satzvorlagen mit freigeschalteten Wörtern.
7. **Englisch und Französisch sind getrennte Kästen**, nur die Didaktik ist gemeinsam (2026-11-28). Eigener Speicher je Sprache (`vokabelkasten.sprache.<id>`), Startkacheln zur Wahl.
8. **Keine KI-Chatbot-Funktion in der App** (2026-10). Grund: Kinder unter 13. KI nur außerhalb der App, z. B. per kopiertem Prompt im Eltern-Bereich.
9. **Abnehmende Hilfe**: Auswahl, dann Buchstabenkacheln, ab Fach 4 Tippen; Hilfe zählt als „fast“ (2026-11-28, Thread APP-DIDAKTIK).
10. **Alle Videos mit Männer- und Frauenstimme**, das Kind wählt (2026-10-28).
11. **Eselsbrücken-Filme nicht als MP4**, sondern als Drehbuch + Modell + Kulisse + Ton, abgespielt in der App; Filmdaten dürfen mit der App öffentlich sein, wenn Urheber genannt sind (2026-12-19).
12. **Neue Fassung übernimmt erst auf der Startseite**, nie mitten in einer Runde (2026-12-19, PR #80).
13. **3D-Welten werden erst beim Öffnen geladen** und liegen in einem eigenen Offline-Speicher (`WELT`) (2026-12-19, PR #80).
14. **Speicherfehler werden sofort gezeigt**, mit Knopf zum Sichern (2026-12-19, PR #80).
15. **Spielstand hat eine Schema-Nummer**; Sicherungen werden vor dem Einspielen streng geprüft und nie über einen neueren Stand gelegt, ohne zu fragen (2026-12-19).
16. **Fehlerprotokoll bleibt auf dem Gerät**, ohne Namen und ohne Wortlisten, nur zum Kopieren im Eltern-Bereich (2026-12-19). Grund: Datenschutz.
17. **Tests**: Rauchtest im Browser und Unit-Tests der Lernlogik laufen bei jedem PR; rot wird nicht gemergt (2026-12-19).
18. **Bewusst nicht**: eigener Server, Datenbank, Konten, Framework-Umbau, Rollout-Skript (2026-12-19). Grund: teuer, bringt bei wenigen Nutzern ohne Server nichts.
19. **Paris-Aussehen „Modell + Licht“ ist ein Schalter (🎨), Standard aus**; gespeichert nur auf dem Gerät, nicht im Spielstand. Bauen bei richtigen Wörtern bleibt wie bisher (2026-12-19). Grund: David will beide Looks ausprobieren und jederzeit zurück können.
20. **Paris-Welt wird für Französisch-Lernende im Hintergrund vorgeladen** (nur WLAN, nicht im Datensparmodus, einmal je Start, nur Dateien des eigenen Viertels), ergänzt Nr. 13 (2026-12-19). Grund: David fand das erste Öffnen zu langsam; wer Englisch lernt, lädt weiter nichts.
21. **Englisch bekommt eine London-Welt auf dem Paris-Baukasten** (`welt/stadt.js`), Viertel 1 Greenwich (Schauplatz von Green Line), Viertel 2 Camden, später Westminster, Buckingham und Trafalgar, Tower und City, South Bank, West End, Kensington. Der alte Camden-Stand lädt weiter, die Häuser werden einmal neu verteilt, gelernte Wörter bleiben. Englisch wird wie Französisch im Hintergrund vorgeladen (wie Nr. 20). Eigene Londoner Wahrzeichen stehen in `welt/london/bauten.js` (2026-12-21). Grund: David will für Englisch alles, was Paris hat.
22. **Große Welt-Daten haben einen eigenen Offline-Speicher (`DATEN` in `sw.js`)**, getrennt von den Programm-Dateien (`WELT`). Nach einem Update bleiben unveränderte Daten auf dem Gerät, und ohne Internet nimmt die Welt die Dateien der vorigen Fassung. Die Shader der Welt werden vor dem ersten Bild im Hintergrund übersetzt (2026-12-22). Grund: David fand das Öffnen von Paris weiter zu langsam; bisher lud jedes Welt-Update alle Daten neu, und offline ging die Welt nach einem Update gar nicht auf.
23. **Spazieren in der Welt (🚶)**: Auf Augenhöhe (1,6 m) die echten Straßen entlang gehen, Gehen-Knopf gedrückt halten, an Kreuzungen geht es in die Straße, in die man schaut. Dazu bleibt die Kamera immer mindestens 1 m über dem Boden (2026-12-22). Grund: David will nicht unter die Straße kommen und die Stadt wie ein Fußgänger erleben, in Paris und London.
24. **Dächer in London haben einen echten First.** In Greenwich und Camden kommen Dachform und Gebäudehöhe aus LiDAR (`tools/dachformen.py` → `welt/london/daecher-<viertel>.json`); wo das 1-m-Raster zu grob ist, steht ein übliches Satteldach längs der Straße auf der gemessenen Höhe. Die Häuser ringsum bekommen ein übliches Satteldach ohne Messung (`welt/dach.js`) (2026-12-22). Grund: David fand die flachen Dächer nicht schön. Paris bleibt bei Mansarddächern.
25. **Doppelt tippen bringt an die Stelle** (Paris und London, von oben und beim Spazieren), ergänzt Nr. 23: Es geht zur nächsten Straße an der getippten Stelle und dort zu Fuß weiter. Einfaches Tippen auf Häuser wartet dafür 0,3 Sekunden (2026-12-22). Grund: David will schnell an eine Stelle kommen und dort weiterlaufen.
