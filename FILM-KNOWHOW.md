# FILM-KNOWHOW: Wie die Erklärfilme gebaut werden

Stand 19.12.2026. Diese Anleitung fasst zusammen, wie in **Diagnostische Fragen** (DQ) die Erklärfilme entstehen, und überträgt es auf die Eselsbrücken- und Grammatikfilme des Vokabelkastens. Der Code liegt in `film-know-how/`, alles ist in einem Container (Linux, Python 3, Node, ffmpeg, Blender 4.0) getestet.

> **Datenschutz zuerst.** Dieses Repo ist **öffentlich** (GitHub zeigt es jedem, GitHub Pages ist an). Darum gehören hier nur Code und Anleitung hinein. Fertige Videos, Tonspuren, Gemini-Rohbilder und alles unter `film-know-how/ausgabe/` bleiben draußen (`.gitignore` sorgt dafür). Achtung: `videos/simple-past.mp4` liegt schon auf `main` und ist damit öffentlich erreichbar. Das widerspricht Davids Regel und sollte entfernt werden (nicht in diesem Zweig erledigt, weil nichts an der App geändert werden sollte).

Inhalt

1. Gesamtbild
2. Blender
3. Codex
4. Gemini-Stimmen
5. Bausteine
6. Datenquellen
7. Gelernte Regeln
8. Beispiele
9. Grenzen und Kosten

Anhang A: Davids feste Regeln für Eselsbrückenfilme · Anhang B: Schnellstart

---

## 1. Gesamtbild

### Wer macht was

| Werkzeug | Aufgabe | Wo es läuft |
|---|---|---|
| **three.js** (r170, liegt schon in `vendor/`) | Die eigentliche Filmszene im Browser: Licht, Kamera, 3D-Modelle, Teilchen, Verwandlung | Browser (Handy, Tablet, PC) |
| **Canvas 2D / DOM + CSS** | Schrift, Wortkärtchen, Untertitel, Grammatik-Bausteine, 2D-Filme | Browser |
| **Blender** | Modelle bauen oder umbauen, Stoff-/Baum-Simulation, Texturen backen, GLB für three.js exportieren, fotoreale Standbilder und Bildfolgen (Cycles) | Container (Blender 4.0, nur CPU) oder Davids PC (Blender 5.3) |
| **Gemini Bild** (`gemini-3-pro-image`) | Kulissen (Hintergrund, Himmel, Raum), Zielbilder („so soll es aussehen“), nie Text im Bild | Container über Proxy, oder PC mit Schlüssel |
| **Gemini Stimme** (`gemini-3.8-flash-tts`) | Sprecher, männlich und weiblich, Deutsch mit englischen/französischen Wörtern | Container über Proxy, oder PC mit Schlüssel |
| **Gemini Hören** (`gemini-3.8-flash`) | Hörprüfung jeder Ansage gegen den Solltext | wie oben |
| **Codex** (OpenAI, auf Davids PC) | Größere 3D-/Blender-Aufträge, die lange rechnen (Flüge, fotoreale Bildfolgen, Modellbibliothek) | Nur Davids PC, ohne Netz |
| **Datenbanken** (Sketchfab, Poly Haven, Smithsonian, OSM …) | Echte Modelle, HDRIs, Texturen, Geodaten, Geräusche | über Proxy im Container |
| **Headless Chromium + ffmpeg** | Film Bild für Bild aufnehmen, Ton darunterlegen → MP4 (nur für private Ablage) | Container oder PC |

### Ablauf vom Drehbuch zum Film

1. **Drehbuch in zwei Sätzen** (Eselsbrücke) bzw. wenigen Sätzen (Grammatik). Kernbild und Gefühl festlegen. Siehe Anhang A.
2. **Zielbild**: 1–3 Standbilder, wie der Höhepunkt aussehen soll (Gemini-Bild oder Blender-Render). Erst wenn das Zielbild überzeugt, wird gebaut.
3. **Ansagen schreiben** → `*.ansagen.json` (Text pro Satz, Fremdwörter als `{en:…}` / `{fr:…}`).
4. **Stimmen erzeugen** → `stimme/tts.py` (Mann + Frau), dann **Hörprüfung** → `stimme/hoerpruefung.py`. Erst wenn alles `OK` ist, weiter.
5. **Modelle besorgen**: erst echte Modelle suchen (Sketchfab CC BY, Poly Haven CC0, Smithsonian CC0), sonst in Blender bauen → GLB.
6. **Kulisse**: Foto (CC0/CC BY) oder Gemini-Bild → klein als WebP.
7. **Film-Datei** `*.film.json`: welches Modell, welche Kulisse, Ablauf (welcher Satz, welche Aktion).
8. **Szene** im Browser: `spieler.js` (Zeitleiste, Stimme, Abspielen) + eine Szenen-Datei, die nur `zeichne(t)` kennt.
9. **Prüfen**: Standbilder bei allen wichtigen Zeitpunkten ansehen (Playwright), beide Stimmen, Handygröße.
10. **Ausgabe**: Die HTML-Fassung ist der eigentliche Film (scrubbar, Stimmwahl). MP4 nur bei Bedarf mit `aufnahme/mp4_aufnehmen.js`, und dann **nur privat** ablegen.

**Grundprinzip „alles ist eine Funktion der Zeit“.** Die Szene hat keinen eigenen Zustand, der sich mit der Zeit aufbaut. Jedes Bild entsteht aus `zeichne(t)`. Darum kann man an jede Stelle springen, beim Stimmwechsel an derselben Stelle weiterspielen und Bild für Bild eine MP4 aufnehmen, die genau wie die Live-Fassung aussieht.

---

## 2. Blender

### Versionen und wo

- **Container** (Claude in der Cloud): `/usr/bin/blender` 4.0.2. Kein GPU, kein EGL. Darum: **nur Cycles auf CPU** funktioniert, Eevee und Workbench nicht. Der Build hat **keinen OpenImageDenoiser** (Entrauschen schlägt fehl → `rendern.py` entrauscht nur mit `--entrauschen`).
- **Davids PC**: Blender 5.3 mit Python 3.13, keine NVIDIA-Karte (also auch dort CPU oder integrierte Grafik). Lange Renderings (Bildfolgen, Flüge) besser dort über Codex.
- Immer im Hintergrund starten: `blender -b --factory-startup -P skript.py -- argumente`.

### Was Blender hier tut

1. **Modelle bauen** (Beispiel `film-know-how/blender/leder_leiter_glb.py`): Lederstück mit unregelmäßigem Rand, Wellen, Dicke und Fase; Leiter aus Holmen und Sprossen. Texturen werden mit numpy erzeugt (Rauschen für Ledernarbe, Holzmaserung) und als **Bild** eingepackt.
2. **Simulationen**: Stoff (Mantel Ludwig XIII., `tools/ludwig13` im Zweig `claude/paris-probe`), Bäume mit dem Sapling-Addon (`tools/baeume`), Haare/Flüssigkeit, wenn nötig.
3. **Export als GLB** für three.js: `+Y` oben, Texturen als JPEG im GLB, Modifikatoren angewendet.
4. **Fotoreale Standbilder / Bildfolgen** mit Cycles (`film-know-how/blender/rendern.py`): Zielbilder, Vorschaubilder, oder eine Bildfolge, die im Film als Daumenkino abgespielt wird (so wurde in DQ der „Flug in die Eiche“ gebaut: 60 WebP-Bilder 1680×960, zusammen < 3 MB).

### Befehle

```bash
cd film-know-how/blender
# Modell bauen und als GLB speichern (≈ 5 s)
blender -b --factory-startup -P leder_leiter_glb.py -- ../beispiele/leder-leiter.glb
# Standbild rendern (960×540, 48 Samples ≈ 14 s im Container)
blender -b --factory-startup -P rendern.py -- ../beispiele/leder-leiter.glb ../ausgabe/bilder/test.png --breite 960 --hoehe 540 --samples 48
# Drehteller: 24 Bilder rundherum
blender -b --factory-startup -P rendern.py -- modell.glb ../ausgabe/bilder/dreh.png --drehen 24
# mit HDRI-Licht von Poly Haven
blender -b --factory-startup -P rendern.py -- modell.glb aus.png --hdri studio.hdr
```

### Wichtige Fallen

- **Prozedurale Knoten (Noise, Musgrave …) gehen beim GLB-Export verloren.** Immer vorher in ein Bild backen oder (wie im Beispiel) die Textur gleich als Bild erzeugen.
- Principled BSDF: In Blender 4 heißt der Glanz-Eingang `Specular IOR Level`, in 3.x `Specular`. Das Beispiel prüft beides.
- Zu helle Renderings: Himmel schwach (Nishita 0,15), Sonne 2,5, Belichtung −1, AgX/Filmic. Kamera-Brennweite 35 mm, Abstand ≈ 2 × Objektgröße.
- Ein Objekt nicht aus Versehen drehen: Das Lederstück liegt flach (−90° um X), die Leiter steht. Nach jedem Bau ein Standbild ansehen.
- Dreiecke zählen: Leder 10.944, Leiter 1.756, Datei 395 KB. Für das Handy gilt: ganze Szene ≤ 30.000 sichtbare Dreiecke (siehe Teil 9). Große Scans in Blender mit **Decimate** reduzieren.
- Stoffsimulation mit Selbstkollision ist sehr langsam (Ludwig-Mantel 90×110 Gitter > 18 min); ohne Selbstkollision und 50×60 Gitter ≈ 1 min.
- Lange Renderings auf Davids PC über `Start-Process` starten (Codex hat sonst ein Zeitlimit von 25–30 min pro Auftrag).

---

## 3. Codex

Codex (OpenAI Codex CLI 0.172) läuft auf **Davids PC** im Projektordner `CHAT-GPT` (unter „Dokumente\Projekte“) und übernimmt Aufträge, die viel rechnen oder lange dauern: fotoreale Blender-Bildfolgen, Modellbibliothek, Flüge, Tierbilder. **Codex hat dort kein Netz.** Daten, Fotos und Modelle liefert vorher Claude (aus der Cloud) als Zip in den Ordner.

### Ordner

```
CHAT-GPT/
  AGENTS.md, PROJEKTVERTRAG.md, README.md   Regeln für Codex
  ÜBERGABE/CLAUDE-AN-CODEX-NNN.md           Aufträge (Kopf mit Status)
  ÜBERGABE/CLAUDE-AN-CODEX-NNN-eingang/     Daten zum Auftrag
  ÜBERGABE/VORLAGE-FILM-AUFTRAG.md          Vorlage für Filmaufträge
  BERICHTE/<id>/                            Ergebnisse + Nachweise
  MODELLE/<id>/  (_grob/_fein/_ultra.glb)   Modelle in 3 Stufen
  modellbibliothek/, daten/, quellen/, lizenzen/
  skripte/blender | python | wache
  FILM-SKILL/                               Kopie der Filmregeln
```

### Auftrag (Kopf)

```yaml
---
id: CLAUDE-AN-CODEX-062
von: Claude
an: Codex
status: offen          # offen | in_arbeit | erledigt | rueckfrage
runde: 1
antwort_in: BERICHTE/062/
---
```

Danach die Abschnitte aus der Vorlage:

1. **Davids Satz wörtlich** + Zielbild + Fehlerbild (was es nicht sein darf).
2. **Messbare Abnahme am gerenderten Bild** (nicht am Modell): z. B. „Leiter füllt 40–55 % der Bildhöhe“, „kein Pixel reinweiß“.
3. **Bildurteil vor Messung**: „Würde ein Kind in 1 s dasselbe erkennen?“
4. Fachaussage je Bewegung, Bildregeln (Teil 7).
5. **Nachweise**: `messung.json`, Standbilder, Kontaktbogen, Vergleich mit Vorfassung, Nebenwirkungen, Selbstkritik.
6. Grenzen: höchstens 25 min Rechenzeit pro Lauf, nichts löschen, nichts installieren, nicht committen, nur CC0/CC BY.

**Lehren**: höchstens 2–3 Punkte pro Auftrag; immer Ziel- und Fehlerbild mitgeben; am gerenderten Bild messen; mit der vorigen Fassung vergleichen.

### Der Wächter

`skripte/wache/wache.ps1` läuft über die Windows-Aufgabenplanung („DF-Wache“, alle 5 Minuten). Er sucht Aufträge mit `status: offen`, startet `codex exec --sandbox workspace-write "<Auftrag>"` mit 30-Minuten-Grenze, erhöht die Runde (nach 3 Runden → `rueckfrage`), macht bei Nutzungsgrenze 40 Minuten Pause und hält eine Sperre (`.tmp/wache.sperre`, 2 h), damit nie zwei Läufe gleichzeitig arbeiten. Er löscht, installiert und committet nie.

### Wie Ergebnisse ins Repo kommen

Codex legt alles in `BERICHTE/<id>/` und `MODELLE/<id>/` ab. Claude (mit Ordnerzugriff auf Davids PC) holt die Dateien in den Container, prüft sie (Standbilder ansehen, Lizenzen, Größe) und committet nur Code, Modelle und kleine Bilder in einen Zweig. Große Bildfolgen und Videos bleiben auf dem PC oder in privaten Projektdateien. Dateiübertragung PC ↔ Cloud: höchstens 50 Dateien pro Schritt, darum Bildfolgen als Zip.

---

## 4. Gemini-Stimmen

Werkzeuge: `film-know-how/stimme/tts.py` (erzeugen) und `film-know-how/stimme/hoerpruefung.py` (prüfen).

### Modell, Stimmen, Format

- Modell: **`gemini-3.8-flash-tts`**. Bei Kontingent-Fehler weicht `tts.py` auf `gemini-3.1-flash-tts-preview`, dann `gemini-2.5-pro-preview-tts` aus.
- Stimmen: **Mann = `Algieba`** (DQ-Standardstimme, warm, ruhig), **Frau = `Kore`** (klar, freundlich; 19.12. getestet). Weitere Kandidaten für Abwechslung: `Puck`, `Charon` (m), `Aoede`, `Leda` (w); vorher Hörprobe machen.
- Rückgabe: rohes PCM 24 kHz, 16 bit, mono, **ohne WAV-Kopf**. `tts.py` säubert, normalisiert auf −4 dBFS und speichert MP3 56 kbit/s (klingt so gut wie AAC 40 kbit/s; ffmpegs eigener AAC-Encoder klingt dagegen schlecht).
- Sprachcode **pro Stück**: Deutsch `de-DE`, Englisch `en-GB`, Französisch `fr-FR`.

### Aufruf

```bash
cd film-know-how/stimme
python3 tts.py ../beispiele/leder-leiter.ansagen.json            # beide Stimmen, alle Ansagen
python3 tts.py ../beispiele/leder-leiter.ansagen.json --nur merk1 --stimme w --neu   # eine neu
python3 hoerpruefung.py ../beispiele/leder-leiter.ansagen.json  # Exit 1, wenn etwas FEHL ist
```

Ergebnis: `film-know-how/ausgabe/ton/<m|w>/<id>.mp3` und `manifest.json` (Dauer jeder Ansage und wann jedes Sprachstück beginnt; der Spieler nutzt das, um z. B. die Verwandlung genau beim englischen Wort zu starten).

### Prompt-Aufbau (getestet 19.12.)

```json
{
  "sprache": "de-DE",
  "stimmen": { "m": "Algieba", "w": "Kore" },
  "ansagen": {
    "satz1": "Das englische Wort {en:ladder} klingt fast wie Leder.",
    "merk2": "Jetzt sprich mit: {en:Ladder}, das Leder wird zur Leiter."
  }
}
```

- **Fremdwörter immer als eigenes Stück** (`{en:…}`), sonst spricht Gemini „ladder“ deutsch aus. `tts.py` schneidet den Satz an diesen Stellen, schickt jedes Stück mit eigenem Sprachcode und setzt sie mit 90 ms Pause zusammen.
- **Keine Regieanweisung als Text.** „Sprich warm und begeistert: …“ oder „Say in a warm tone: …“ wird **mitgesprochen**. Ein `systemInstruction` wird vom TTS-Modell abgelehnt („Developer instruction is not enabled“). `tts.py` bricht deshalb ab, wenn in der Datei ein Schlüssel `stil` steht.
- **Gefühl über Klammer-Tags**, sparsam: `[amazed]`, `[excited]`, `[whispering]` am Anfang eines **deutschen** Stücks werden nicht gesprochen und ändern den Ton hörbar. Aber:
  - Ein Tag gilt bis zum nächsten Tag (nach `[whispering]` flüstert der ganze Rest).
  - `[curious]` erzeugte ein „Hm.“ und schnitt das letzte Wort ab.
  - Ein Tag vor einem englischen Stück wurde einmal mitgesprochen („Excited!“). Ein Stück, das nur aus einem Tag besteht, wird als „Ho ho ho“ gesprochen. `tts.py` hängt deshalb Tags an das nächste Stück und lose Satzzeichen an das vorige.
  - Darum: Tags nur in deutschen Sätzen, höchstens zwei pro Film, und **immer Hörprüfung**.
- **Tempo**: Kl. 5–7 etwa 110–130 Wörter/min, Kl. 8–10 130–150. Gemini spricht ohne Anweisung etwa 140–160. Langsamer wird es durch **kurze Sätze und Satzzeichen** („Sieh hin: Das Leder streckt sich, Sprosse für Sprosse …“). Feiner geht es im Spieler (Abspielrate der Stimme) oder mit Pausen im Ablauf (`pause` in `film.json`).
- **Pausen**: zwischen Ansagen im Ablauf (`{"pause": 0.6}`), nicht durch „…“-Ketten (die werden manchmal als Zögern gesprochen).

### Aussprache- und Tonfehler und was hilft

| Problem | Lösung |
|---|---|
| Englisches Wort deutsch ausgesprochen | `{en:…}` als eigenes Stück |
| Sehr kurzer deutscher Text (≤ 2 Wörter) → `PROHIBITED_CONTENT` | Satz länger machen |
| Abkürzung am Satzende falsch („PGS“ → „PGA“) | Abkürzung nicht ans Satzende stellen |
| **Knall/Rauschen am Ende** (fast jede Ansage: 1–2 Blöcke voller Lautstärke direkt nach dem letzten Wort) | `putzen()` in `tts.py` schneidet den Endblock ab, behält aber bis 30 ms Ausklang. Die Hörprüfung misst das zusätzlich am Signal (`endknall`), weil das Hörmodell es **nicht zuverlässig hört**. |
| Wort abgeschnitten („Leit…“) | `--nur ID --neu` neu erzeugen |
| Hörmodell meldet Fehler, der keiner ist („Ladder“ als „Lade“ gehört) | Hörprüfung für diese Datei noch einmal laufen lassen; bei zweimal FEHL neu sprechen |

### Kosten und Grenzen

- Bezahlstufe 1: **10 Anfragen/Minute, etwa 100 Anfragen/Tag** pro Modell (Stufe 2 deutlich mehr). Jedes Sprachstück ist eine Anfrage: „Das englische Wort {en:ladder} klingt fast wie Leder.“ = 3 Anfragen. Ein Eselsbrückenfilm mit 4 Ansagen × 2 Stimmen ≈ 20 Anfragen. Das Tageskontingent teilen sich alle Projekte mit demselben Schlüssel.
- `tts.py` speichert jedes Stück im Cache (`ausgabe/ton/cache/`). Neu erzeugt wird nur, was sich geändert hat.
- Geld ist laut David bei Gemini kein Engpass; das Tageslimit schon.
- Schlüssel: In der Cloud setzt der Proxy ihn ein. Auf dem PC als Umgebungsvariable `GEMINI_API_KEY`. **Nie einen Schlüssel ins Repo schreiben.**

---

## 5. Bausteine

### Im Zweig `film-know-how`

| Baustein | Datei | Aufruf / Einsatz |
|---|---|---|
| Spieler: Zeitleiste, Abspielen, Scrubben, Stimme Mann/Frau, Tastatur, Plan aus Ansagen | `film-know-how/beispiele/spieler.js` | `const S = await ladeFilm('x.film.json'); starteSpieler(S, { zeichne, groesse });` |
| Buchstaben-Verwandlung (Ersatzwort → Bedeutung) | `ausrichten(a, b)` in `spieler.js` | `ausrichten('Leder','Leiter')` → Paare `[alt, neu]` je Buchstabe |
| Teilchen-Verwandlung Objekt → Objekt (3D) | `eselsbruecke.js` (`punkte`, `verwandlung`, `zeichne`) | 7.000 Punkte auf der Oberfläche beider Modelle, nach Höhe gepaart, mit Farben aus der Textur |
| Funken + Lichtblitz am Höhepunkt | `eselsbruecke.js` | bei Fortschritt ≈ 0,93 |
| Kamerafahrt (sanftes Schwanken, Heranfahren am Höhepunkt) | `eselsbruecke.js` | Funktion der Zeit, kein Zustand |
| Licht-Set: Himmelslicht + warmes Hauptlicht mit Schatten + kühles Kantenlicht | `eselsbruecke.js` | Kopiervorlage für jede Objektszene |
| Grammatik-Kärtchen, Signalwort, Verbwechsel | `grammatik.js` + `grammatik.html` | DOM + CSS, Größen in `cqw` (passt sich an) |
| Stimme erzeugen / prüfen | `stimme/tts.py`, `stimme/hoerpruefung.py` | Teil 4 |
| Kulisse / Zielbild | `bild/gemini_bild.py` | `python3 gemini_bild.py "Prompt" ziel.png --format 16:9` |
| Modell bauen | `blender/leder_leiter_glb.py` | Vorlage für eigene Objekte |
| Standbild / Drehteller | `blender/rendern.py` | Teil 2 |
| MP4 aufnehmen | `aufnahme/mp4_aufnehmen.js` | `node mp4_aufnehmen.js <url> ausgabe/video/x.mp4 --stimme=w` |

### Schon im Vokabelkasten (Zweig `claude/paris-probe`, siehe `PARIS-UEBERGABE.md`)

| Baustein | Ort | Was |
|---|---|---|
| Menschen, die gehen | `tools/figuren` → `welt/figuren.json` | Sketchfab CC BY (razvansavescu, Low-poly Man/Woman), Beine und Arme schwingen im Shader |
| Autos, Taxis | `tools/autos` → `welt/autos.json` | Sketchfab CC BY (tselikov.viktor Toon Cars, scailman car pack), Lack getönt |
| Bäume (6 Arten, Wind, Winter kahl) | `tools/baeume` | Blender Sapling: `blender -b -P baeume.py -- ziel.json`, dann `post.py`; Detailstufen 150/450 m |
| Stoff (Mantel) | `tools/ludwig13` | Blender-Stoffsimulation über einen Kollider |
| Foto → Relief | `tools/foto-relief` | Depth Anything V2 small (ONNX, Apache 2.0) |
| Tag/Nacht, Strahler, Höhennebel, „Gips“-Look | `welt/stadt.js` (`stilApi`) | Gebäude angestrahlt, Nebel in den Straßen, Farbe kommt nach und nach |
| Flacker-Prüfung | `tools/flacker-pruefung` | findet deckungsgleiche Flächen (Z-Fighting) |
| Gelände, Gebäude | `lidar-hoehe.py`, `lidar-oberflaeche.py`, `osm-welt.mjs` | IGN LiDAR HD, OpenStreetMap |

### Aus DQ (zum Nachbauen, Code dort: `df/assets/js/szenen/welt.js`)

DQ hat einen 3D-Baustein `welt.js`, der Szenen aus JSON baut. Nützliche Ideen daraus:

- **Wetter**: Regen/Schnee als Punktwolke, die mit `t` fällt (`y = oben − (t·v + versatz) mod höhe`); Wolkenbank als weiche Sprites; Nebel als `scene.fog` + Höhennebel im Shader.
- **Tag/Nacht**: Sonnenrichtung und Lichtfarbe als Funktion der Uhrzeit, Himmel per `Sky` oder HDRI, nachts Fenster als Emission und Strahler (SpotLight ohne Abfall).
- **Wasser**: leichte Durchsicht am Rand, deckend zum Ufer, Kräuseln über eine bewegte Normalenkarte.
- **Übergänge**: Überblenden (Deckkraft), Teilchen-Verwandlung, „Wachsen“ (Skalierung von unten), Kamerafahrt; höchstens 1,5 s, damit Bild und Stimme zusammenbleiben.
- **Schilder am Objekt**: 3D-Punkt projizieren, Beschriftung daran heften (so steht auch das Wort im Beispiel neben dem Objekt).
- **Bildfolge abspielen** (Daumenkino aus Blender-Bildern): Bild `n = floor(t·fps)` als Hintergrund.

### Kleine Code-Bausteine

Kamera, sanft und deterministisch:

```js
const weich = x => x * x * (3 - 2 * x);
function kamera(t, h) {
  const nah = weich(klemme((t - tHoehepunkt) / 1.2, 0, 1));      // Heranfahren am Höhepunkt
  const d = (h * 2.7 + 1.0) * (1 - 0.18 * nah);
  cam.position.set(Math.sin(t * 0.15) * 0.25, h * 0.75, d);       // leichtes Schwanken
  cam.lookAt(0, h * 0.62, 0);
}
```

Regen als Funktion der Zeit:

```js
const N = 3000, pos = new Float32Array(N * 3), start = [];
for (let i = 0; i < N; i++) start.push([rnd() * 20 - 10, rnd() * 10, rnd() * 20 - 10, 6 + rnd() * 3]);
function regen(t) {
  for (let i = 0; i < N; i++) {
    const [x, y0, z, v] = start[i];
    pos[i * 3] = x; pos[i * 3 + 1] = 10 - ((10 - y0) + t * v) % 10; pos[i * 3 + 2] = z;
  }
  geo.attributes.position.needsUpdate = true;
}
```

Licht nach Uhrzeit (0 = Mitternacht, 0,5 = Mittag):

```js
function tageslicht(u) {
  const w = (u - 0.25) * Math.PI * 2;                // Sonne steigt ab 6 Uhr
  sonne.position.set(Math.cos(w) * 50, Math.sin(w) * 50, 20);
  const tag = klemme(Math.sin(w) * 3, 0, 1);
  sonne.intensity = 2.5 * tag;
  sonne.color.setHSL(0.08 + 0.05 * tag, 0.8, 0.6 + 0.3 * tag);   // morgens/abends warm
  himmel.intensity = 0.15 + 0.6 * tag;
  fenster.emissiveIntensity = 1 - tag;                // nachts leuchten Fenster
}
```

---

## 6. Datenquellen

Erlaubt sind nur **CC0, CC BY, CC BY-SA, ODbL** (und deutsche Open-Data-Lizenzen dl-de/zero, dl-de/by-2.0). **Nicht** erlaubt: NC (nicht kommerziell), ND (keine Bearbeitung), unklare Lizenzen, GrabCAD, TurboSquid, CGTrader. Davids eigene Fotos nur als Vorlage zum Nachbauen, nie ins Repo.

| Quelle | Was | Lizenz | Nennung | Erreichbar |
|---|---|---|---|---|
| [Sketchfab](https://sketchfab.com) | 3D-Modelle, Scans | je Modell; nur CC BY / CC0 nehmen | CC BY: Name + Modelltitel + Lizenz | Cloud über Proxy (`api.sketchfab.com/v3/models/<uid>/download`); Vorschaubilder gesperrt |
| [Poly Haven](https://polyhaven.com) | HDRIs, Texturen, Modelle | CC0 | freiwillig | Cloud + PC |
| [Smithsonian Open Access](https://www.si.edu/openaccess) | Scans, Fotos | CC0 | freiwillig | Cloud über Proxy (`api.si.edu`) |
| [MorphoSource](https://www.morphosource.org) | Tier-/Knochen-Scans | je Datensatz | je nach Lizenz | Cloud über Proxy |
| [Kenney](https://kenney.nl) | einfache Modelle, Sounds | CC0 | freiwillig | Cloud + PC |
| [Freesound](https://freesound.org) | Geräusche | je Sound; nur CC0/CC BY | CC BY: Name + Titel | Cloud über Proxy |
| [Wikimedia Commons](https://commons.wikimedia.org) | Fotos | je Bild | Urheber + Lizenz | Cloud (bei Fehler 429 langsamer, Standardbreiten nutzen) |
| [Openverse](https://openverse.org) | Suche über freie Bilder | je Bild | Urheber + Lizenz | Cloud |
| [OpenStreetMap](https://www.openstreetmap.org) | Straßen, Gebäude | ODbL | „© OpenStreetMap-Mitwirkende“ sichtbar | Cloud |
| [IGN LiDAR HD](https://geoservices.ign.fr/lidarhd) | Höhen Frankreich 1 m | Licence Ouverte 2.0 | „IGN“ | Cloud |
| [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Höhen weltweit | frei mit Nennung | Datenquellen laut Seite | Cloud |
| [NASA](https://images.nasa.gov) | Erde, Raumfahrt | meist gemeinfrei | „NASA“ | Cloud |
| Gemini Bild | Kulissen, Zielbilder | KI-generiert | „KI-generiert, Google Gemini“ | Cloud über Proxy, PC mit Schlüssel |
| Google Fonts / OFL | Schriften | OFL | Lizenzdatei mitliefern (`fonts/OFL-*.txt`) | — |

Regeln:

- **Quelle sofort notieren**, beim Herunterladen: Titel, Urheber, Link, Lizenz. Im Vokabelkasten gibt es dafür `welt/fotos/credits.json`; für Filme ein `quellen`-Feld in `*.film.json` und eine sichtbare Zeile im Film (im Beispiel unten rechts).
- **KI-Bilder** nur als Kulisse oder Sachbild, nach Prüfung, und gekennzeichnet. Nie Text von der KI malen lassen. `gemini_bild.py` schreibt dafür eine `.json` mit Prompt, Modell und Datum neben jedes Bild.
- **Davids PC** hat für Codex kein Netz. Was Codex braucht, holt Claude in der Cloud und legt es als Zip in den Eingang des Auftrags.

---

## 7. Gelernte Regeln

### Was gut aussieht

- **Echt vor gebastelt.** Ein echter Scan oder ein gutes freies Modell schlägt fast immer ein selbst gebautes Modell. Erst suchen (Sketchfab, Poly Haven, Smithsonian), dann bauen.
- **Werkzeuge zuerst.** Für Stoff, Haare, Bäume, Wasser: Blender-Simulation. Für Kulissen: Gemini. Für lange Renderings: Codex. Nach **einem** misslungenen Versuch von Hand sofort aufs Werkzeug wechseln.
- **Fotorealistisch, nicht Plastik.** Hauptmotiv mit echter Textur (Narbe, Maserung, Kratzer), weiches Licht von schräg oben, Kantenlicht von hinten, echte Schatten, ACES-Tonemapping. Dunkle Vignette lenkt den Blick.
- **Ein Kernbild, ein Gefühl.** Das Bild zeigt genau das, was die Stimme gerade sagt (Sprech-Bild-Regel). Neues erscheint, wenn es zum ersten Mal genannt wird.
- **Visuell zuerst**: Der Film muss auch ohne Ton verständlich sein.
- **Beschriftung am Objekt**, nicht in einer Ecke. Nichts überlappt, Rahmen gehen nie über Text.
- **Tragende Wörter gleichfarbig**: Fremdwort, Ersatzwort und Bedeutung haben jeweils eine feste Farbe, die überall gleich bleibt.
- **Weich statt hart**: Hervorhebungen „atmen“ (sanft heller/dunkler), sie blinken nie in Schleife.
- **Übergänge ≤ 1,5 s**, damit Bild und Stimme zusammenbleiben.

### Was schlecht aussieht (Fehler, die schon passiert sind)

- Comic-Figuren, bunte Klötzchen, Kinderzimmer-Farben → wirkt für Elf- bis Fünfzehnjährige kindisch. Bunt ja, aber in **echten** Farben mit Licht und Schatten.
- **Schwebende Gegenstände**: Alles steht auf etwas. Im Beispiel 1 steht die Leiter auf einem unsichtbaren Schattenboden, der nicht genau zur Werkbank im Hintergrundbild passt; sie wirkt dadurch leicht schwebend. Besser: echter 3D-Boden oder 3D-Tisch.
- **Flackern** (zwei Flächen genau übereinander) → immer Flacker-Prüfung.
- **Rückwärts-Bewegung**: Beim Wiederholen nie die Verwandlung rückwärts abspielen; lieber neu einblenden.
- **Regieanweisung in der Stimme** („Sprich begeistert …“ wurde mitgesprochen).
- **Dopplungen**: Die Stimme sagt nicht zweimal dasselbe mit anderen Worten.
- **Störgeräusche** am Ende jeder Ansage (Gemini-Endknall), siehe Teil 4.
- Zu kleine Teilchen, zu nah herangefahrene Kamera, Objekt verdeckt Überschrift → nach jeder Änderung Standbilder bei 5–8 Zeitpunkten ansehen.
- Tiere immer in der typischen Ansicht (Fisch von der Seite, Vogel mit gespreizten Flügeln).
- Zwischenzustände prüfen: Die erste Buchstabenzuordnung machte aus „go“ kurz „wgo“; jetzt hängt `ausrichten()` neue Buchstaben hinten an (g→w, o→e, +n, +t).

### Für Kinder ab 11

- Ernst nehmen: echte Orte (London, Paris), echte Dinge, schöne Licht-Stimmungen (Abendlicht, Gegenlicht).
- Emotion durch **Licht, Kamera und Musik der Stimme**, nicht durch Smileys: ein Lichtblitz, Funken, die Kamera fährt heran, die Stimme staunt.
- Kurz. Eselsbrücke ≈ 15–25 s, Grammatikfilm ≈ 15–60 s.
- Selbst mitmachen: „Jetzt sprich mit!“ als deutliches Zeichen im Bild.

---

## 8. Beispiele

Beide Beispiele laufen direkt im Browser. Start aus dem Repo-Hauptordner:

```bash
python3 film-know-how/stimme/tts.py film-know-how/beispiele/leder-leiter.ansagen.json
python3 film-know-how/stimme/tts.py film-know-how/beispiele/simple-past.ansagen.json
python3 -m http.server 8000
# http://localhost:8000/film-know-how/beispiele/eselsbruecke.html
# http://localhost:8000/film-know-how/beispiele/eselsbruecke.html?stimme=m
# http://localhost:8000/film-know-how/beispiele/grammatik.html
```

Ohne erzeugte Stimmen läuft der Film trotzdem (stumm, mit geschätzter Dauer pro Satz).

### Beispiel 1: Eselsbrücke „ladder → Leder → Leiter“ (3D)

> Die Dateien dieses Beispiels (`eselsbruecke.*`, `leder-leiter.*`, `kulisse-werkstatt.webp`) liegen nicht mehr im öffentlichen Repo, sondern privat in den Projektdateien unter `eselsbruecken-kino/film-know-how-beispiel/` (Eselsbrücken bleiben privat).

Dateien: `eselsbruecke.html`, `eselsbruecke.js`, `spieler.js`, `leder-leiter.film.json`, `leder-leiter.ansagen.json`, `leder-leiter.glb`, `kulisse-werkstatt.webp`.

Drehbuch (zwei Sätze + Merksatz zweimal):

| Ansage | Text | Bild |
|---|---|---|
| satz1 | „Das englische Wort *ladder* klingt fast wie Leder.“ | Lederstück auf der Werkbank, groß darüber „ladder“, daneben das Wort „Leder“ |
| satz2 | „[amazed] Sieh hin: Das Leder streckt sich, Sprosse für Sprosse … [excited] bis eine Leiter vor dir steht!“ | Leder zerfällt in Teilchen, die von unten nach oben zur Leiter werden; gleichzeitig wird „Leder“ Buchstabe für Buchstabe zu „Leiter“; Funken + Lichtblitz |
| merk1 | „*Ladder*: Das Leder wird zur Leiter.“ | kurze Verwandlung genau ab dem gesprochenen „Leder“ |
| merk2 | „Jetzt sprich mit: *Ladder*, das Leder wird zur Leiter.“ | grünes Schild „🗣 Sprich mit!“, kurze Verwandlung, Ende am Höhepunkt |

Ablauf (`leder-leiter.film.json`):

```json
"ablauf": [
  { "pause": 0.6 },
  { "ansage": "satz1", "aktion": "zeigen" },
  { "pause": 0.3 },
  { "ansage": "satz2", "aktion": "verwandeln" },
  { "pause": 0.9 },
  { "ansage": "merk1", "aktion": "verwandeln_kurz", "ab_stueck": 1 },
  { "pause": 1.0, "sprichMit": true },
  { "ansage": "merk2", "aktion": "verwandeln_kurz", "ab_stueck": 2, "sprichMit": true },
  { "pause": 1.2, "aktion": "hoehepunkt" }
]
```

So entsteht ein neuer Eselsbrückenfilm aus dieser Vorlage:

1. `blender/leder_leiter_glb.py` kopieren, zwei Objekte bauen (oder zwei Sketchfab-Modelle in Blender laden), Namen `von`/`zu` vergeben, als GLB exportieren. Oder zwei fertige GLBs nehmen und in `film.json` angeben.
2. `leder-leiter.ansagen.json` und `leder-leiter.film.json` kopieren, Wörter und Texte ändern.
3. Kulisse mit `bild/gemini_bild.py` erzeugen (Prompt ohne Text im Bild), mit `ffmpeg -i x.png -q:v 70 x.webp` verkleinern.
4. Stimmen erzeugen + Hörprüfung, dann `eselsbruecke.html?film=neu.film.json` öffnen.

Kern der Verwandlung (aus `eselsbruecke.js`, gekürzt):

```js
// Punkte nach Fläche verteilt auf beiden Modellen, nach Höhe sortiert und gepaart
const A = punkte(leder, N), B = punkte(leiter, N);
A.sort((p, q) => p.y - q.y); B.sort((p, q) => p.y - q.y);
// je Punkt: Start, Ziel, Verzögerung nach Zielhöhe (unten zuerst), Wirbel über eine Bezierkurve
function verwandlung(p) {
  for (let i = 0; i < N; i++) {
    const v = klemme((p - 0.5 * B[i].y / hoehe) / 0.5, 0, 1), w = weich(v);
    // Position = Bezier(A[i], A[i]+Wirbel, B[i]+Wirbel, B[i])(w); Farbe = mix(A[i].farbe, B[i].farbe, w)
  }
}
```

Die Buchstaben (aus `spieler.js` + `eselsbruecke.js`):

```js
const paare = ausrichten('Leder', 'Leiter');   // [["L","L"],["e","e"],["d","i"],[null,"t"],["e","e"],["r","r"]]
// jedes Paar ist ein <span>; zur Zeit des Partikelfortschritts p dreht sich der Buchstabe (scaleY 1→0→1)
// und zeigt danach den neuen; gleiche Buchstaben bleiben stehen
```

Getestet: Frau 22,3 s, Mann 20,9 s; MP4 960×540 mit Ton 2,2 MB.

### Beispiel 2: Grammatik „Yesterday I go → went“ (2D)

Dateien: `grammatik.html`, `grammatik.js`, `spieler.js`, `simple-past.film.json`, `simple-past.ansagen.json`, `kulisse-park.webp`.

| Ansage | Text | Bild |
|---|---|---|
| g1 | „*Yesterday I go to the park.* Klingt das richtig?“ | Wortkärtchen fliegen ein; „go“ wackelt und wird rot |
| g2 | „Hör genau hin: *yesterday* heißt, es ist schon vorbei.“ | „Yesterday“ leuchtet sanft, Schild „⟲ schon vorbei“ |
| g3 | „Darum wird aus *go* in der Vergangenheit *went*.“ | genau beim gesprochenen „went“ verwandelt sich „go“ Buchstabe für Buchstabe in „went“ und wird grün |
| g4 | „*Yesterday I went to the park!*“ | alle Kärtchen grün umrandet, Regel-Schild erscheint |

Das Muster passt für fast jede Grammatikregel: Satz mit Fehler zeigen → Signal finden → Regel → Satz richtig. Die Kärtchen sind DOM-Elemente mit Größen in `cqw` (Breite des Filmrahmens), damit es auf Handy und PC gleich aussieht.

### MP4 aufnehmen (nur privat!)

```bash
cd film-know-how/aufnahme
node mp4_aufnehmen.js "http://localhost:8000/film-know-how/beispiele/eselsbruecke.html" ../ausgabe/video/ladder-w.mp4 --stimme=w --fps=30 --breite=1920
```

Ablauf: Chromium (SwiftShader, ohne GPU) ruft für jedes Bild `FILM.zeichne(i/fps)` auf, macht einen Screenshot und schickt ihn an ffmpeg (H.264, crf 18). Danach werden die Ansagen an ihren Zeiten gemischt (AAC 128 kbit/s). 960×540 bei 24 fps: 538 Bilder in ~45 s. Das Ergebnis landet in `film-know-how/ausgabe/` und wird nicht committet. Videos nie ins Repo, nie auf GitHub Pages.

---

## 9. Grenzen und Kosten

### Was das Handy schafft (Richtwerte aus DQ, Ziel iPad 7 / Android-Mittelklasse)

- **≤ 30.000 sichtbare Dreiecke**, **1 Licht mit Schatten**, Pixelverhältnis ≤ 1,5, Ziel ≥ 30 Bilder/s.
- Teilchen: 7.000 Punkte für die Verwandlung laufen flüssig; 50.000 nicht mehr auf alten Geräten.
- Texturen ≤ 1024 px, JPEG/WebP im GLB. Modelle mit Meshopt komprimieren (`gltfpack`), der Decoder liegt schon in `vendor/`.
- Ton als MP3 (geht überall, auch Safari 15). Opus in WebM geht auch, Opus in OGG nicht auf älteren iPads.
- Ein Spar-Modus (weniger Teilchen, kein Schatten) für schwache Geräte lohnt sich.

### Dateigrößen

| Teil | Richtwert |
|---|---|
| GLB pro Film | ≤ 1–2 MB (Beispiel: 395 KB) |
| Kulisse WebP 1376×768 | 40–120 KB |
| Stimme pro Ansage (MP3 56 kbit/s) | 20–50 KB |
| ganzer HTML-Film mit allem | ≤ 5 MB ohne, ≤ 7 MB mit Stimme |
| Blender-Bildfolge (60 WebP 1680×960) | < 3 MB |
| MP4 1080p, 20 s | ≈ 4–8 MB (nur privat) |

### Zeit und Kosten

| Schritt | Dauer / Kosten |
|---|---|
| Gemini-Stimme | ≈ 3–6 s pro Stück; Tageslimit ≈ 100 Anfragen (Stufe 1) |
| Gemini-Bild | ≈ 15–30 s pro Bild; zählt extra |
| Hörprüfung | 1 Anfrage pro Ansage |
| Blender Cycles im Container | 960×540, 48 Samples ≈ 14 s; 1080p fotoreal 1–3 min pro Bild |
| Bildfolge 60 Bilder fotoreal | 1–3 h → auf Davids PC über Codex |
| MP4-Aufnahme im Container | ≈ 0,1 s pro Bild bei 960×540, ≈ 0,3 s bei 1080p |
| Stoffsimulation | 1 min (grob) bis > 20 min (fein mit Selbstkollision) |

### Vermeiden

- Stimme mit Stil-Anweisung, Gefühls-Tags vor Fremdwörtern (Teil 4).
- Große Scans ungekürzt ins Handy laden (Ludwig-Scan hatte 586.000 Dreiecke).
- Prozedurale Blender-Materialien im GLB (gehen verloren).
- Zwei Flächen genau übereinander (Flackern).
- Videos, Tonspuren, Schulbuchinhalte, Wortlisten, Schlüssel im öffentlichen Repo.
- KI in der veröffentlichten App (kein Chat, keine Live-Erzeugung): Stimmen und Bilder werden vorher erzeugt, geprüft und als fertige Dateien ausgeliefert.

---

## Anhang A: Davids feste Regeln für Eselsbrückenfilme

1. **Das Ersatzwort verwandelt sich in die Bedeutung** (Leder → Leiter). Das ist der ganze Film.
2. **Zwei Sätze, ein Kernbild, ein Gefühl**, genau in diesem Moment. Der Film endet am Höhepunkt, ohne Füllstoff.
3. **Das geschriebene Ersatzwort steht neben dem Objekt** und verwandelt sich **Buchstabe für Buchstabe gleichzeitig** mit dem Bild.
4. **Der Merksatz wird wiederholt**, beim zweiten Mal mit **„Sprich mit“**.
5. **Jedes Video mit Männer- und Frauenstimme**, wählbar, mit **Zeitleiste zum Hin- und Herschieben**.
6. **Videos dürfen nie öffentlich erreichbar sein** (nicht ins öffentliche Repo, nicht auf GitHub Pages).
7. **Die App ist für Kinder unter 13**: kein KI-Chat, keine Buchinhalte in der veröffentlichten App.

Beispiel 1 erfüllt 1–5 und zeigt, wie es gebaut wird; 6 und 7 regeln die Ablage (`ausgabe/` ist ausgeschlossen, Stimmen werden vorher erzeugt).

## Anhang B: Schnellstart

```bash
# Voraussetzungen: Python 3 (numpy), Node 18+, ffmpeg (mit libmp3lame, libx264), Blender ≥ 4.0, Playwright (Chromium)
cd vokabelkasten
python3 film-know-how/stimme/tts.py film-know-how/beispiele/leder-leiter.ansagen.json        # GEMINI_API_KEY auf dem PC
python3 film-know-how/stimme/hoerpruefung.py film-know-how/beispiele/leder-leiter.ansagen.json
python3 -m http.server 8000 &
# Browser: http://localhost:8000/film-know-how/beispiele/eselsbruecke.html
node film-know-how/aufnahme/mp4_aufnehmen.js "http://localhost:8000/film-know-how/beispiele/eselsbruecke.html" film-know-how/ausgabe/video/test.mp4 --stimme=m
```

Quellen dieses Wissens: DQ `dokumentation/SKILL-szenen-film-verbessern-AKTUELL.md`, `dokumentation/FILM-SKILL-ANHANG.md`, `werkzeuge/szenen/`, der Codex-Ordner auf Davids PC und `PARIS-UEBERGABE.md` im Zweig `claude/paris-probe`. Die Stimmen-Erkenntnisse in Teil 4 sind am 19.12.2026 neu getestet.

Quellen der Beispiel-Dateien: `leder-leiter.glb` selbst gebaut (Blender-Skript im Zweig); `kulisse-werkstatt.webp` und `kulisse-park.webp` KI-generiert, Google Gemini (`gemini-3-pro-image`, 19.12.2026); Schrift Bricolage Grotesque (OFL).
