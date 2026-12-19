#!/usr/bin/env python3
"""Hörprüfung: Gemini hört jede fertige Ansage und vergleicht mit dem Solltext.

Aufruf:  python3 hoerpruefung.py ansagen.json [--ton ../ausgabe/ton]
Meldet je Ansage und Stimme: Wortlaut weicht ab (fehlende/zusätzliche Wörter, z. B. mitgelesene Regieanweisung),
Fremdwort falsch ausgesprochen (z. B. „ladder“ deutsch statt englisch), Störgeräusch (Knacks, Rauschen am Ende).
Ergebnis: <ton>/hoerpruefung.json. Exit 1, wenn etwas auffällt → nicht liefern, Ansage mit --neu neu sprechen.
In diagnostic-questions fand diese Prüfung echte Fehler (Abkürzung am Satzende falsch, „Hurrikan“ englisch, Rauschen).
"""
import sys, os, re, json, base64, subprocess, argparse
from concurrent.futures import ThreadPoolExecutor
MODELL = 'gemini-3.8-flash'      # Hörmodell (nicht das TTS-Modell)
PROMPT = ('Du hörst eine Ansage für ein Lernvideo. Solltext: «{soll}». Fremdwörter darin (müssen in ihrer Sprache '
          'muttersprachlich klingen): {fremd}. Prüfe genau: 1) Was wird wörtlich gesagt? 2) Fehlen Wörter oder kommen '
          'zusätzliche dazu (z. B. eine vorgelesene Anweisung)? 3) Klingt jedes Fremdwort richtig ausgesprochen? '
          '4) Gibt es Knacken, Rauschen oder abgeschnittene Wörter? Antworte nur als JSON: {{"gesagt": "...", '
          '"wortlaut_ok": true/false, "aussprache_ok": true/false, "stoerung": true/false, "befund": "kurz"}}')

def frage(mp3, soll, fremd):
    body = {'contents': [{'parts': [{'inlineData': {'mimeType': 'audio/mpeg', 'data': base64.b64encode(open(mp3, 'rb').read()).decode()}},
                                    {'text': PROMPT.format(soll=soll, fremd=fremd or 'keine')}]}],
            'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0}}
    key = os.environ.get('GEMINI_API_KEY', 'platzhalter')
    for _ in range(3):
        r = subprocess.run(['curl', '-sS', '-X', 'POST', f'https://generativelanguage.googleapis.com/v1beta/models/{MODELL}:generateContent',
                            '-H', 'Content-Type: application/json', '-H', f'x-goog-api-key: {key}', '--data-binary', '@-'],
                           input=json.dumps(body), capture_output=True, text=True).stdout
        try: return json.loads(json.loads(r)['candidates'][0]['content']['parts'][0]['text'])
        except Exception: pass
    return {'befund': 'keine Antwort', 'wortlaut_ok': False}

def endknall(mp3):
    """Signalprüfung (das Hörmodell überhört Rauschblöcke am Ende!): lautestes 10-ms-Fenster in den letzten 0,3 s
    nach einer fast stillen Stelle = Rauschblock oder Knacks."""
    import numpy as np
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-f', 's16le', '-ac', '1', '-ar', '24000', '-'],
                                     capture_output=True).stdout, dtype=np.int16).astype(float)
    w = 240; m = np.array([np.abs(a[i:i + w]).max() for i in range(0, len(a) - w, w)])
    if len(m) < 40: return False
    ende = m[-30:]; spitze = m.max()
    return bool(ende.max() >= 0.9 * spitze and m[-45:-30].min() < 0.05 * spitze)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('datei'); ap.add_argument('--ton', default=os.path.join(os.path.dirname(__file__), '..', 'ausgabe', 'ton'))
    o = ap.parse_args(); cfg = json.load(open(o.datei)); ton = os.path.abspath(o.ton)
    jobs = []
    for sid in cfg['stimmen']:
        for k, t in cfg['ansagen'].items():
            p = os.path.join(ton, sid, k + '.mp3')
            if os.path.exists(p):
                fremd = ', '.join(f'„{w}“ ({l})' for l, w in re.findall(r'\{(\w\w):([^}]*)\}', t))
                jobs.append((sid, k, p, re.sub(r'\s*\[[^]]*\]\s*', ' ', re.sub(r'\{\w\w:([^}]*)\}', r'\1', t)).strip(), fremd))
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(lambda j: (j[0], j[1], frage(j[2], j[3], j[4])), jobs))
    schlecht = 0
    for sid, k, r in res:
        knall = endknall(os.path.join(ton, sid, k + '.mp3'))
        if knall: r['befund'] = 'Signal: lauter Block am Ende (Rauschen/Knacks). ' + r.get('befund', '')
        ok = r.get('wortlaut_ok') and r.get('aussprache_ok', True) and not r.get('stoerung') and not knall
        schlecht += not ok
        print('OK  ' if ok else 'FEHL', sid, k, '|', r.get('gesagt', '')[:90], '|', '' if ok else r.get('befund', ''))
    json.dump([{'stimme': s, 'id': k, **r} for s, k, r in res], open(os.path.join(ton, 'hoerpruefung.json'), 'w'), ensure_ascii=False, indent=1)
    sys.exit(1 if schlecht else 0)

if __name__ == '__main__':
    main()
