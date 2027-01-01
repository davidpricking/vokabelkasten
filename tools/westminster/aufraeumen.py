"""Nacharbeit an welt/london/westminster.json (nach tools/staedte/…): schwimmende Stege am Westminster Pier weg (sie würden als breite Betonbrücken über dem Wasser stehen), Kaimauer am Brückenkopf ergänzen.
Aufruf: python3 tools/westminster/aufraeumen.py (darf mehrfach laufen)"""
import json
P = 'welt/london/westminster.json'
d = json.load(open(P))
im_wasser = lambda x, z: -310 < x < 60 and -740 < z < 0
n = 0
for i in list(d['bridges']):
    r = d['roads'][i]
    if r[0] <= 30 and all(im_wasser(r[k], r[k + 1]) for k in range(2, len(r) - 1, 2)) or i in (488, 491):
        d['bridges'].remove(i); d['roads'][i] = [25, 0, -380, -600, -380, -606]; n += 1
for i, r in enumerate(d['roads']):      # die Verbindungsstücke der Stege
    if r[0] <= 30 and len(r) < 16 and all(-300 < r[k] < 60 and -740 < r[k + 1] < -240 for k in range(2, len(r) - 1, 2)):
        d['roads'][i] = [25, 0, -380, -600, -380, -606]; n += 1
K = [1, 0, -262, 205, -256, 60, -262, 12, -316, 12, -345, -50, -333, -268, -318, -498, -298, -722, -262, -766]
if K not in d['walls']: d['walls'].append(K)
json.dump(d, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'Stege entfernt')
