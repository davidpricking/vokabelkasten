#!/usr/bin/env python3
"""Gemini-Stimmen für Eselsbrücken- und Grammatikfilme (Vorbild: Erzählerstimmen in diagnostic-questions).

Aufruf:
  python3 tts.py ansagen.json [--nur ID,ID] [--stimme m|w] [--neu]

ansagen.json (Beispiel: ../beispiele/leder-leiter.ansagen.json):
  {
    "sprache": "de-DE",                        # Sprache der Erzählerin / des Erzählers
    "stimmen": {"m": "Algieba", "w": "Kore"},  # zwei Stimmen zur Auswahl im Film
    "ansagen": {"satz1": "Das englische Wort {en:ladder} klingt wie Leder.",
                "satz2": "[amazed] Sieh hin: Das Leder streckt sich … [excited] bis eine Leiter vor dir steht!"}
  }

GEFÜHL: Eine Regieanweisung als Text („Sprich warm …“, „Say cheerfully: …“) LIEST gemini-3.8-flash-tts MIT VOR
(getestet 19.12.2026), und systemInstruction ist für das Modell gesperrt. Was wirkt: englische Gefühls-Marken in
eckigen Klammern direkt im Text, z. B. [amazed], [excited], [whispering], [laughing], [sad]. Sie werden nicht
gesprochen und gelten bis zur nächsten Marke (ein [whispering] flüstert den ganzen Rest!). Sparsam einsetzen und
immer mit hoerpruefung.py abnehmen. Dazu: Satzzeichen (… ! ?) und kurze Sätze steuern Pausen und Betonung.

Fremdwörter stehen als {en:...}, {fr:...} im Text. Das Skript zerlegt die Ansage in deutsche und fremdsprachige Stücke,
lässt jedes Stück mit eigener languageCode sprechen und setzt sie wieder zusammen (sonst spricht die deutsche Stimme
„ladder“ deutsch aus). Stücke mit nur 1–2 deutschen Wörtern blockt Gemini manchmal (PROHIBITED_CONTENT) → längere Stücke.

Ausgabe (gehört NIE ins öffentliche Repo, siehe .gitignore):
  ausgabe/ton/<m|w>/<id>.mp3     geputzt (Gemini-Rauschen/Knacks weg), Spitze −4 dBFS, MP3 56 kbit/s mono 24 kHz
  ausgabe/ton/manifest.json      Dauer je Ansage und Stimme, Stückgrenzen (für die Zeitleiste im Film)
Cache: ausgabe/ton/cache/<hash>.pcm (Hash aus Modell, Stimme, Sprache, Text) → gleiche Stücke werden nie neu bezahlt.

Schlüssel: Im Cloud-Container setzt der Proxy den Gemini-Schlüssel selbst ein (Header ist nur ein Platzhalter).
Auf einem eigenen PC: Umgebungsvariable GEMINI_API_KEY setzen. Schlüssel nie in Dateien schreiben.
"""
import sys, os, re, json, base64, hashlib, subprocess, time, argparse
from concurrent.futures import ThreadPoolExecutor
import numpy as np

MODELLE = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-pro-preview-tts']   # Hauptmodell zuerst
SR = 24000                       # Gemini liefert 24 kHz, 16 bit, mono (roher PCM ohne WAV-Kopf)
SPRACHCODE = {'de': 'de-DE', 'en': 'en-GB', 'fr': 'fr-FR', 'es': 'es-ES', 'it': 'it-IT'}
HIER = os.path.dirname(os.path.abspath(__file__))


def zerlegen(text, grund):
    """'Das Wort {en:ladder} klingt …' → [('de-DE','Das Wort'), ('en-GB','ladder'), ('de-DE','klingt …')]"""
    teile, pos = [], 0
    for m in re.finditer(r'\{(\w\w):([^}]*)\}', text):
        if text[pos:m.start()].strip(): teile.append((grund, text[pos:m.start()].strip()))
        teile.append((SPRACHCODE.get(m.group(1), m.group(1)), m.group(2).strip()))
        pos = m.end()
    if text[pos:].strip(): teile.append((grund, text[pos:].strip()))
    # Stücke nur aus Marken ([excited]) gehören zum NÄCHSTEN Stück, sonst spricht Gemini sie aus („Excited!“, „Ho ho ho“).
    # Stücke nur aus Satzzeichen hängen am vorigen Stück (ein einzelnes „.“ wäre eine eigene, leere Anfrage).
    out, marken = [], ''
    for sp, tx in teile:
        if re.fullmatch(r'(\s*\[[^\]]*\]\s*)+', tx): marken += tx.strip() + ' '; continue
        if re.fullmatch(r'[\s.,;:!?…–-]+', tx) and out: out[-1] = (out[-1][0], out[-1][1] + tx.strip()); continue
        out.append((sp, marken + tx)); marken = ''
    return out


def gemini(text, stimme, sprache, modell):
    body = {'contents': [{'parts': [{'text': text}]}],
            'generationConfig': {'responseModalities': ['AUDIO'],
                                 'speechConfig': {'languageCode': sprache,
                                                  'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': stimme}}}}}
    key = os.environ.get('GEMINI_API_KEY', 'platzhalter')
    r = subprocess.run(['curl', '-sS', '-X', 'POST',
                        f'https://generativelanguage.googleapis.com/v1beta/models/{modell}:generateContent',
                        '-H', 'Content-Type: application/json', '-H', f'x-goog-api-key: {key}', '--data-binary', '@-'],
                       input=json.dumps(body).encode(), capture_output=True, timeout=180)
    j = json.loads(r.stdout)
    if 'error' in j: raise RuntimeError(j['error'].get('status', '') + ' ' + j['error'].get('message', '')[:200])
    teil = j['candidates'][0]['content']['parts'][0]
    if 'inlineData' not in teil: raise RuntimeError('keine Audiodaten: ' + str(j['candidates'][0].get('finishReason')))
    return np.frombuffer(base64.b64decode(teil['inlineData']['data']), dtype=np.int16).astype(np.float64)


def putzen(a):
    """Gemini hängt oft ~0,2 s Vollausschlag-Rauschen ans Ende, manchmal einen Knacks an den Anfang, und manchmal
    einen kurzen lauten Block nach einer winzigen Lücke hinter dem letzten Wort. Alles weg, weich ein-/ausblenden."""
    w = int(.01 * SR)
    m = np.array([np.abs(a[i:i + w]).max() for i in range(0, len(a) - w + 1, w)])
    laut, st, z = m >= 300, [], None
    for i, l in enumerate(laut):                       # zusammenhängende laute Strecken (Lücken bis 80 ms überbrückt)
        if l:
            if z is not None and i - z[1] <= 8: z[1] = i
            else:
                if z: st.append(z)
                z = [i, i]
    if z: st.append(z)
    if not st: return a.astype(np.int16)
    rausch = lambda z: np.mean(m[z[0]:z[1] + 1] > 29000) >= 0.5
    while len(st) > 1 and st[-1][1] - st[-1][0] < 40 and rausch(st[-1]): st.pop()      # Rauschblock am Ende
    while len(st) > 1 and st[0][1] - st[0][0] < 15 and rausch(st[0]): st.pop(0)        # Knacks am Anfang
    e = st[-1][1] + 1
    while e > st[-1][0] and m[e - 1] > 30000: e -= 1
    weiter = True                                       # Block, der mit kleiner Lücke am letzten Wort klebt
    while weiter:
        weiter = False
        for d in range(e - 1, max(st[-1][0], e - 41), -1):
            if m[d] < 400 and e - d - 1 >= 3 and m[d + 1:e].max() > 1.4 * np.percentile(m[st[0][0]:d], 99):
                e = d; weiter = True; break
        while weiter and e > st[0][0] and m[e - 1] < 400: e -= 1
    # Gemini-Endblock (19.12.2026 gemessen): ein bis zwei Höcker mit Vollausschlag (≥ 32000), durch Stille getrennt,
    # dicht hinter dem letzten Wort. Von hinten alles abschneiden, was nur Stille oder Vollausschlag ist.
    k = e
    while k > e - 2 and k >= 2 and m[k - 1] < 29000 and m[k - 2] >= 29000: k -= 1   # ausgeblendeter Rest des Blocks
    while k > st[0][0] and (m[k - 1] < 400 or m[k - 1] >= 29000): k -= 1
    if (m[k:e] >= 32000).any(): e = k
    rand = 0                                            # bis 30 ms Ausklang behalten, aber nie in den Endblock hinein
    while rand < 3 and e + rand < len(m) and m[e + rand] < 1000: rand += 1
    x = a[max(0, st[0][0] * w - 2 * w):min(len(a), (e + rand) * w)].copy()
    k = int(.015 * SR); r = np.linspace(0, 1, k); x[:k] *= r; x[-k:] *= r[::-1]
    return x


def stueck(text, stimme, sprache, cache, neu=False):
    for modell in MODELLE:                       # Ausweichmodell nur bei Fehler (klingt leicht anders!)
        h = hashlib.sha1('|'.join([modell, stimme, sprache, text]).encode()).hexdigest()[:16]
        p = os.path.join(cache, h + '.pcm')
        if os.path.exists(p) and not neu: return np.fromfile(p, dtype=np.float64), modell
        for versuch in range(4):
            try:
                a = putzen(gemini(text, stimme, sprache, modell)); a.tofile(p); return a, modell
            except Exception as e:
                msg = str(e); print('  Fehler', modell, stimme, repr(text[:40]), msg[:120], file=sys.stderr)
                if 'RESOURCE_EXHAUSTED' in msg or 'quota' in msg.lower(): break      # Tageslimit → nächstes Modell
                time.sleep(7)                                                        # 10 Anfragen/min
    raise RuntimeError('aufgegeben: ' + text[:60])


def schreiben(x, ziel):
    x = x * ((32767 * 10 ** (-4 / 20)) / max(1.0, np.abs(x).max()))                 # Spitze −4 dBFS (kein Übersteuern)
    pcm = np.concatenate([np.zeros(int(.08 * SR)), x, np.zeros(int(.12 * SR))]).astype(np.int16)
    # MP3 56k (lame) klingt so gut wie AAC 40k mit fdkaac (gemessen). ffmpegs eigener AAC-Kodierer klingt deutlich schlechter.
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', '56k', ziel], input=pcm.tobytes(), check=True)
    return len(pcm) / SR


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('datei'); ap.add_argument('--nur'); ap.add_argument('--stimme')
    ap.add_argument('--neu', action='store_true'); ap.add_argument('--aus', default=os.path.join(HIER, '..', 'ausgabe', 'ton'))
    o = ap.parse_args()
    cfg = json.load(open(o.datei)); grund = cfg.get('sprache', 'de-DE')
    if cfg.get('stil'): sys.exit('„stil“ wird vorgelesen – Gefühl stattdessen mit [amazed], [excited] … im Text (siehe oben).')
    aus = os.path.abspath(o.aus); cache = os.path.join(aus, 'cache'); os.makedirs(cache, exist_ok=True)
    mpath = os.path.join(aus, 'manifest.json'); manifest = json.load(open(mpath)) if os.path.exists(mpath) else {}
    nur = set(o.nur.split(',')) if o.nur else None
    jobs = [(k, sid, sname, t) for sid, sname in cfg['stimmen'].items() if not o.stimme or o.stimme == sid
            for k, t in cfg['ansagen'].items() if not nur or k in nur]

    def eins(job):
        k, sid, sname, t = job
        teile = zerlegen(t, grund); stuecke, grenzen, pos, modelle = [], [], 0.08, set()
        for sprache, txt in teile:
            if sprache == grund and len(re.sub(r'\[[^]]*\]', '', txt).split()) < 3 and len(teile) > 1:
                print('  Hinweis: kurzes deutsches Stück', repr(txt), '(Gemini blockt das manchmal)', file=sys.stderr)
            a, mod = stueck(txt, sname, sprache, cache, o.neu); modelle.add(mod)
            if stuecke: stuecke.append(np.zeros(int(.09 * SR))); pos += .09        # kleine Atempause zwischen Sprachen
            grenzen.append({'text': txt, 'sprache': sprache, 'ab': round(pos, 3)}); pos += len(a) / SR; stuecke.append(a)
        os.makedirs(os.path.join(aus, sid), exist_ok=True)
        d = schreiben(np.concatenate(stuecke), os.path.join(aus, sid, k + '.mp3'))
        return k, sid, {'datei': f'{sid}/{k}.mp3', 'dauer': round(d, 3), 'stuecke': grenzen, 'modelle': sorted(modelle)}

    with ThreadPoolExecutor(3) as ex:          # Gemini-TTS: 10 Anfragen/min, Tageslimit je nach Preisstufe
        for k, sid, info in ex.map(eins, jobs):
            manifest.setdefault(sid, {})[k] = info; print(sid, k, info['dauer'], 's', info['modelle'])
    json.dump(manifest, open(mpath, 'w'), ensure_ascii=False, indent=1)
    print('Manifest:', mpath)


if __name__ == '__main__':
    main()
