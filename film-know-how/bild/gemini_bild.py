#!/usr/bin/env python3
"""KI-Bild mit Gemini (Kulisse, Zielbild, Stilvorlage, Textur). Vorbild: Geo- und Bio-Filme in diagnostic-questions.

Aufruf:
  python3 gemini_bild.py "Prompt" ziel.png [--format 16:9] [--ref bild1.jpg --ref bild2.png] [--modell gemini-3-pro-image]

--ref: Vorlagenbilder (z. B. eigenes Standbild aus dem Film, das KI „schöner machen“ oder fortsetzen soll, oder dieselbe
       Figur für mehrere Bilder). Bis zu 3 sind sinnvoll. Nur Bilder mit freier Lizenz oder eigene Standbilder.
--format: 1:1, 3:4, 4:3, 9:16, 16:9, 21:9 …
Der Prompt nennt immer: was genau zu sehen ist, Blickwinkel, Licht, Stil, und was NICHT vorkommen darf
(z. B. „keine Schrift, keine Buchstaben, keine Wasserzeichen, keine Menschen“). Text im Bild immer selbst setzen,
nie von der KI malen lassen (Buchstaben werden falsch).
Ausgabe: PNG + ziel.png.json (Prompt, Modell, Datum) als Nachweis „KI-generiert, Google Gemini“ für die Quellenliste.
Schlüssel: im Cloud-Container setzt der Proxy ihn ein; sonst Umgebungsvariable GEMINI_API_KEY.
"""
import sys, os, json, base64, subprocess, argparse, datetime, mimetypes
ap = argparse.ArgumentParser(); ap.add_argument('prompt'); ap.add_argument('ziel')
ap.add_argument('--format', default='16:9'); ap.add_argument('--ref', action='append', default=[])
ap.add_argument('--modell', default='gemini-3-pro-image')     # schnell/billig: gemini-3.1-flash-image
o = ap.parse_args()
teile = [{'inlineData': {'mimeType': mimetypes.guess_type(r)[0] or 'image/png', 'data': base64.b64encode(open(r, 'rb').read()).decode()}} for r in o.ref]
teile.append({'text': o.prompt})
body = {'contents': [{'parts': teile}],
        'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': o.format}}}
key = os.environ.get('GEMINI_API_KEY', 'platzhalter')
r = subprocess.run(['curl', '-sS', '-X', 'POST', f'https://generativelanguage.googleapis.com/v1beta/models/{o.modell}:generateContent',
                    '-H', 'Content-Type: application/json', '-H', f'x-goog-api-key: {key}', '--data-binary', '@-'],
                   input=json.dumps(body).encode(), capture_output=True, timeout=300)
j = json.loads(r.stdout)
if 'error' in j: sys.exit('Fehler: ' + j['error'].get('message', '')[:300])
bild = [p for p in j['candidates'][0]['content']['parts'] if 'inlineData' in p]
if not bild: sys.exit('kein Bild: ' + json.dumps(j['candidates'][0])[:300])
roh = base64.b64decode(bild[0]['inlineData']['data'])
tmp = o.ziel + '.roh'; open(tmp, 'wb').write(roh)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, o.ziel], check=True); os.remove(tmp)     # immer echtes PNG
json.dump({'quelle': 'KI-generiert, Google Gemini', 'modell': o.modell, 'prompt': o.prompt, 'refs': o.ref,
           'datum': datetime.date.today().isoformat()}, open(o.ziel + '.json', 'w'), ensure_ascii=False, indent=1)
print(o.ziel)
