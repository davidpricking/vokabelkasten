# Angaben je farbigem Relief: Bezugsfoto mit vier Punkten (px) und ihren Metern (m), Fotos, Feld x0,x1,y0,y1 in Metern, Umriss, Türwand
import os, glob
from portal import spitz
F = os.environ.get('FOTOS', '/home/user/bdata/fp/tmp-fotos-paris'); foto = lambda d, t: sorted(glob.glob(f'{F}/{d}/{t}'))[0]; G = lambda t: foto('nd-gross', t)      # G = große Fassung
N = lambda t: foto('nd-nord', t); W = lambda t: foto('notre-dame-west', t)
rp = lambda x, y: ((x - 478.5) / 88.9, (1430 - y) / 88.9)                      # Paris_IMG_3528 steht genau davor: Türbreite 1,8 m
np_ = lambda x, y: ((x - 775) / 88, (1680 - y) / 95 + .13)                     # P1170435: Bogen 8,8 m breit, Scheitel 11,7 m
nv = lambda L: [np_(*p) for p in L]
# Westfront: das entzerrte Nachtfoto von Benh Lieu Song zeigt alles unverdeckt und gibt die Maße, Tagfotos liefern Bögen und Figuren
BENH = G('Notre_Dame_Paris_front*'); be = lambda x, y: ((x - 1022) / 46.6, (996 - y) / 43.7); ECK = [(100, 60), (1900, 60), (1900, 980), (100, 980)]
def west(cx, oben, tuer, tief, rahmen, paare=None, dazu=[]):                                       # Bezug in Metern um die Portalmitte cx; oben = Tagfoto, das außer Türen und Sockel alles zeigt
    d = dict(foto=BENH, px=[(x * 1.92, y * 1.92) for x, y in ECK], m=[(be(x, y)[0] - cx, be(x, y)[1]) for x, y in ECK]); (a, b, h), (x0, x1, y1) = tuer, rahmen
    q = dict(paare=paare) if paare else dict(an=BENH, bz=tuple(int(v) for v in ((cx + x0 - .5) * 89.5 + 1962, 1912 - y1 * 83.9, (cx + x1 + .5) * 89.5 + 1962, 1912)))
    return dict(px=d['px'], m=d['m'], fotos=[d, dict(foto=oben, naht=.08, wo=[[(x0, h), (x1, h), (x1, y1), (x0, y1)], [(x0, tief), (a, tief), (a, h), (x0, h)], [(b, tief), (x1, tief), (x1, h), (b, h)]] + dazu, **q)])
TUER = lambda a, b: [(a, b, 0, 1.9, (1, 0), (1, 1.9))]; TUER2 = lambda a, b: [(a, b, 0, 2.3, (1, 0), (1, 2.3))]; SOCKEL = lambda a, b, y: [(a, b, 0, y, (1, 0), (.05, y + .02))]      # Zaun im Foto: Türbeschläge wiederholen, Sockel nach unten verlängern
SU = [(1470, 540), (290, 2330), (2870, 2330), (2900, 3980), (280, 3980)]; SM = [(0, 11.7), (-4.4, 6.3), (4.4, 6.3), (4.4, .1), (-4.4, .1)]
BILDER = {
 'nd-rot': dict(feld=(-2.1, 2.1, 0, 6), pm=240, px=[(300, 900), (660, 900), (660, 1420), (300, 1420)], m=[rp(300, 900), rp(660, 900), rp(660, 1420), rp(300, 1420)],
   fotos=[dict(foto=G('Notre_Dame_puerta_roja_04*'), an=N('Paris_IMG_3528*'), bz=(260, 780, 700, 1450))],
   aussen=spitz(0, 3.84, 0, 3.55, .57), innen=[[(-.9, 0), (.9, 0), (.9, 3.4), (-.9, 3.4)], spitz(0, 1.75, 3.4, 3.5, .62)], tief=.95, amp=.13, netzweite=.04, rot=[.36, .035, .05],
   kopie=[(1.5, 2.1, .27, .82, (-1, 2.95), (1, 0)), (-2.1, -1.5, .27, .82, (-1, -2.95), (1, 0)), (-2.1, 2.1, 0, .3, (1, 0), (-1, .62))]),
 'nd-nord': dict(feld=(-4.6, 4.6, 0, 12), pm=110, px=[(400, 600), (1150, 600), (1150, 1680), (400, 1680)], m=nv([(400, 600), (1150, 600), (1150, 1680), (400, 1680)]),
   fotos=[dict(foto=G('P1170435*'), px=[(400, 600), (1150, 600), (1150, 1680), (400, 1680)], m=nv([(400, 600), (1150, 600), (1150, 1680), (400, 1680)])),
          dict(foto=G('P1240889*'), an=G('P1170435*'), bz=(480, 680, 1070, 1120), wo=[nv([(560, 1092), (560, 970), (630, 840), (775, 730), (920, 840), (990, 970), (990, 1092)])])],
   # unten verdeckt ein Zaun das Portal: Türband gespiegelt und wiederholt, Gewände nach unten verlängert
   kopie=[(-4.6, -2.36, 0, 3.2, (1, 0), (.03, 3.13)), (2.24, 4.6, 0, 3.2, (1, 0), (.03, 3.13)), (-2.32, -.3, 1.72, 3.13, (1, 0), (-1, 6.26)), (.3, 2.2, 1.72, 3.13, (1, 0), (-1, 6.26)), (-2.32, -.3, 0, 1.72, (1, 0), (1, 3.02)), (.3, 2.2, 0, 1.72, (1, 0), (1, 3.02)), (-.3, .3, 0, 2.0, (1, 0), (.1, 2.1))],
   aussen=spitz(0, 8.9, 0, 6.41, .613), innen=[[(-2.4, 0), (2.25, 0), (2.25, 6.3), (-2.4, 6.3)], spitz(-.05, 4.5, 6.2, 6.35, .66)], tief=2.5, stufen=3, amp=.2, sigma=.45, netzweite=.07,
   flach=[([(-.3, 0), (.32, 0), (.32, 6.2), (-.3, 6.2)], -2.2)], rot=[.33, .045, .06], tuer=[[(-2.36, 0), (-.34, 0), (-.34, 6.02), (-2.25, 6.02)], [(.36, 0), (2.24, 0), (2.12, 6.02), (.36, 6.02)]]),
 'nd-gericht': dict(feld=(-6.5, 6.5, 0, 17.2), pm=88, **west(0, G('*2025-03-01_-_4.jpg'), (-2.35, 2.45, 6.6), 2.05, (-6.5, 6.5, 17.2), [((1450, 395), (1962, 480)), ((10, 2600), (1398, 1354)), ((2890, 2600), (2531, 1354)), ((10, 3390), (1405, 1663)), ((2890, 3390), (2531, 1655)), ((790, 2600), (1722, 1354)), ((2060, 2600), (2212, 1354))], [[(-.43, 2.05), (.42, 2.05), (.42, 6.7), (-.43, 6.7)]]),
   kopie=TUER(-2.4, -.45) + TUER(.45, 2.5) + SOCKEL(-6.5, -2.4, 2.1) + SOCKEL(2.5, 6.5, 2.1) + SOCKEL(-.45, .45, 2.1),
   aussen=spitz(0, 12.66, 0, 6.66, .925), innen=[[(-2.4, 0), (2.5, 0), (2.5, 6.6), (-2.4, 6.6)], spitz(.05, 5.6, 6.5, 6.6, 1.2)], tief=3.6, stufen=6, amp=.24, sigma=.45, netzweite=.09, flach=[([(-.42, 0), (.42, 0), (.42, 6.5), (-.42, 6.5)], -3.1)]),
 'nd-maria': dict(feld=(-5, 5, 0, 14.8), pm=96, **west(-13.9, G('CF1612*'), (-1.6, 2.93, 5.75), 2.2, (-5, 5, 14.8), [((1440, 523), (710, 676)), ((1421, 98), (710, 513)), ((92, 1625), (221, 1087)), ((2722, 1625), (1188, 1080)), ((932, 2600), (579, 1428)), ((1975, 2600), (977, 1428)), ((298, 3169), (302, 1655)), ((2615, 3169), (1140, 1655)), ((231, 2430), (278, 1390)), ((2661, 2430), (1159, 1390))], [[(-1.7, 2.2), (3, 2.2), (3, 5.8), (-1.7, 5.8)]]),
   kopie=TUER2(-1.6, .2) + TUER2(1.05, 2.93) + SOCKEL(-5, -1.6, 2.25) + SOCKEL(2.93, 5, 2.25) + SOCKEL(.2, 1.05, 2.25),
   aussen=spitz(0, 9.83, 0, 5.74, 1.074), innen=[[(-1.65, 0), (2.95, 0), (2.95, 5.7), (-1.65, 5.7)], spitz(.6, 5, 5.7, 5.75, 1.0)], tief=2.9, stufen=4, amp=.24, sigma=.45, netzweite=.08, flach=[([(.13, 0), (1.05, 0), (1.05, 5.7), (.13, 5.7)], -2.45)]),
 'nd-anna': dict(feld=(-5, 5, 0, 16), pm=96, **west(13.73, G('Paris_Notre-Dame_Portail_Sainte_Anne_01*'), (-3.1, 1.5, 6.6), 2.45, (-5, 5, 16), [((845, 62), (3185, 580)), ((375, 1640), (2875, 1345)), ((1285, 1640), (3365, 1345)), ((400, 1290), (2885, 1150)), ((1250, 1290), (3360, 1145)), ((10, 2190), (2760, 1680)), ((1640, 2190), (3620, 1680)), ((0, 1650), (2745, 1360)), ((1660, 1640), (3600, 1345))], [[(-1.12, 2.75), (-.42, 2.75), (-.42, 6.7), (-1.12, 6.7)]]),
   kopie=TUER(-3.1, -1.15) + TUER(-.4, 1.5) + SOCKEL(-5, -3.1, 1.85) + SOCKEL(1.5, 5, 1.85) + SOCKEL(-1.15, -.4, 1.75),
   aussen=spitz(0, 9.76, 0, 6.43, 1.17), innen=[[(-3.1, 0), (1.5, 0), (1.5, 6.6), (-3.1, 6.6)], spitz(-.75, 5.4, 6.5, 6.6, .9)], tief=2.9, stufen=4, amp=.24, sigma=.45, netzweite=.08, flach=[([(-1.15, 0), (-.4, 0), (-.4, 6.5), (-1.15, 6.5)], -2.45)]),
 'nd-koenige': dict(feld=(-21.4, 21.4, 17.6, 22.2), pm=70, fotos=[dict(foto=BENH, px=[(x * 1.92, y * 1.92) for x, y in ECK], m=[be(*p) for p in ECK])],
   aussen=[(-21.4, 17.6), (21.4, 17.6), (21.4, 22.2), (-21.4, 22.2)], tief=0, z=(-.7, .7), amp=.4, sigma=.7, netz=336, licht=.6, ausgleich=.35, netzweite=.08),
 # Südportal: links oben verdeckt ein Baum die Bogenläufe, rechts steht ein Türflügel offen; dort die Gegenseite gespiegelt
 'nd-sued': dict(feld=(-4.6, 4.6, 0, 12), pm=110, px=SU, m=SM, fotos=[dict(foto=G('Fachada_S*'), px=SU, m=SM)],
   spiegel=[[(3.45, 0), (4.6, 0), (4.6, 7.2), (3.45, 7.2)], [(-4.6, 6.9), (-3.4, 6.9), (-1.5, 10), (-1.5, 12), (-4.6, 12)], [(.33, 0), (2.4, 0), (2.4, 6.05), (.33, 6.05)]],
   aussen=spitz(0, 8.9, 0, 6.3, .613), innen=[[(-2.15, 0), (2.15, 0), (2.15, 6.1), (-2.15, 6.1)], spitz(0, 4.5, 6.1, 6.25, .7)], tief=2.5, stufen=3, amp=.2, sigma=.45, netzweite=.07,
   flach=[([(-.3, 0), (.3, 0), (.3, 6.1), (-.3, 6.1)], -2.2)], rot=[.33, .045, .06], tuer=[[(-2.12, 0), (-.34, 0), (-.34, 6.02), (-1.99, 6.02)], [(.34, 0), (2.12, 0), (1.99, 6.02), (.34, 6.02)]]),
}
# Die vier Nischenfiguren an den Pfeilern der Westfront: Stephanus, Kirche, Synagoge, Dionysius
for i, x in enumerate([52, 673, 1377, 1950]):
    cx = be(x, 0)[0]; BILDER['nd-nische%d' % (i + 1)] = dict(feld=(-1.02, 1.02, 6.55, 11), pm=100, fotos=[dict(foto=BENH, px=[(a * 1.92, b * 1.92) for a, b in ECK], m=[(be(*p)[0] - cx, be(*p)[1]) for p in ECK])],
        aussen=[(-1.02, 6.55), (1.02, 6.55), (1.02, 11), (-1.02, 11)], tief=0, z=(-.7, .7), amp=.42, sigma=.6, licht=.5, ausgleich=.4, netz=700, netzweite=.055)

# Hauptportal aus dem freien 3D-Scan „Notre Dame Door 09/2016“ (qgautier, CC BY 4.0): echte Tiefe statt geschätzter. Der Zaun verdeckte unten 1,8 m; dort die untere Bildreihe wiederholt
WAND = [[.99995, 0, .01023], [.00039, .99926, -.03837], [-.01022, .03837, .99921]]
BILDER['nd-gericht'] = dict(feld=(-6.5, 6.5, 0, 17.2), pm=88, scan=dict(kennung='67107732', R=WAND, z0=.412, px=[(-.95, .15), (6.88, 6.0)], m=[(-6.45, 6.94), (6.45, 17.0)], tz=1.68),
   kopie=[(-6.5, 6.5, .5, 1.95, (1, 0), (1, 1.32)), (-6.5, 6.5, 0, .52, (1, 0), (.02, 3.14)), (-2.46, -.32, 0, 2.15, (1, 0), (1, 2.5)), (.54, 2.74, 0, 2.15, (1, 0), (1, 2.5)), (-.3, .52, 0, 2.05, (1, 0), (.1, 2.75))],
   aussen=spitz(0, 12.7, 0, 7.55, .8), tief=3.6, licht=1.1, ausgleich=.5, bunt=.5, netzweite=.075)

# Saint-Étienne-du-Mont, Fassade über dem Portal (das Portalgeschoss selbst ist ein 3D-Scan, tools/scan-netz). Meter: x von der Mitte, y über dem Pflaster, z = 0 an der Wand des Portals.
# Maße: Scan und IGN-Laserhöhen (Spitze des Giebels 35,2 m, Kreuz 37,5 m). „flach“ legt die Gesimse und Rücklagen Schicht für Schicht übereinander.
import math
E = lambda t: foto('saint-etienne-gross', t); gr = lambda k, L: [(x * k, y * k) for x, y in L]; kreis = lambda x, y, r, n=48, q=1: [(x + math.cos(2 * math.pi * i / n) * r * q, y + math.sin(2 * math.pi * i / n) * r) for i in range(n)]
R4 = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]; beid = lambda P, z: [(P, z), ([(-x, y) for x, y in P], z)]
nische = lambda x, w, y0, ys: [(x - w / 2, y0), (x + w / 2, y0)] + [(x + math.cos(math.pi * i / 16) * w / 2, ys + math.sin(math.pi * i / 16) * w / 2) for i in range(17)]
dreieck = lambda e: [(-7.02 + 2.35 * e, 12.2 + e * .3), (7.08 - 2.35 * e, 12.2 + e * .3), (7.08 - 2.35 * e, 12.44 + e * .02), (0, 15.72 - e * 1.02), (-7.02 + 2.35 * e, 12.44 + e * .02)]
segment = lambda e: [(-6.82 + e * 1.5, 20.95), (6.82 - e * 1.5, 20.95)] + [((9.05 - e) * math.sin(w), 15.1 + (9.05 - e) * math.cos(w) - .12 * math.sin(math.pi * min(1, abs(9.05 * math.sin(w)) / 6.82))) for i in range(41) for w in [(1 - i / 20) * math.acos(min(1, 5.85 / (9.05 - e)))]]
BILDER.update({
 'et-dreieck': dict(feld=(-7.4, 7.4, 11.7, 15.95), pm=130, px=gr(4387 / 1600, [(68, 398), (1590, 378), (803, 28), (830, 533)]), m=[(-7.25, 12.3), (7.25, 12.3), (0, 15.72), (0, 10.89)],
   fotos=[dict(foto=E('*Fassade_Giebel*'))], aussen=[(-6.6, 11.7), (6.6, 11.7), (6.6, 12.1), *dreieck(0)[1:4], dreieck(0)[4], dreieck(0)[0], (-6.6, 12.1)], tief=0, z=(-.1, 2), amp=.3, sigma=.5, netz=700, licht=.7, ausgleich=.4, netzweite=.05,
   flach=[(R4(-7.4, 7.4, 11.7, 16), .75), (R4(-6.9, 6.9, 11.95, 12.3), 1.15), (dreieck(0), 1.55), (dreieck(.38), 1.3), (dreieck(.6), .95), (dreieck(.8), .55)]),
 'et-rose': dict(feld=(-7.2, 7.2, 13.7, 24.4), pm=130, px=gr(4536 / 1600, [(212, 985), (1345, 960), (210, 522), (1350, 490)]), m=[(-6.0, 15.33), (5.62, 15.33), (-6.0, 20.11), (5.62, 20.11)],
   fotos=[dict(foto=E('*Fassade_Rosette*'))], aussen=[(-6.5, 13.7), (6.5, 13.7), (6.5, 20.4), *segment(0)[1:], segment(0)[0], (-6.5, 20.4)], tief=0, z=(-.9, 1.5), amp=.26, sigma=.45, netz=900, licht=.8, ausgleich=.4, netzweite=.055,
   flach=[(R4(-7.2, 7.2, 13.7, 24.4), -.25), *beid(R4(2.85, 6.05, 13.7, 20.6), .1), *beid(R4(2.6, 6.4, 13.7, 14.55), .3), *beid(nische(4.32, 1.75, 16.05, 18.6), -.28), (R4(-2.6, 2.6, 15.55, 16.1), .3), (segment(0), .95), (segment(.42), .6), (segment(.72), .0), *beid(R4(2.35, 6.5, 20.45, 20.75), .55), *beid(R4(2.2, 6.85, 20.72, 21.02), .95), (kreis(0, 18.9, 2.62), .02), (kreis(0, 18.9, 2.4), -.25), (kreis(0, 18.9, 2.13), -.5)]),
 'et-spitz': dict(feld=(-6.5, 6.5, 23.0, 35.6), pm=100, px=gr(3278 / 1145, [(250, 851), (927, 823), (599, 190), (593, 600)]), m=[(-5.82, 24.07), (5.82, 24.07), (0, 35.19), (0, 28.14)],
   fotos=[dict(foto=E('*Fassade_6*'))], aussen=[(-5.85, 23), (5.9, 23), (6.02, 25.9), (6.02, 26.55), (4.75, 26.6), (4.8, 26.85), (.35, 35.2), (-.35, 35.2), (-4.75, 26.85), (-4.7, 26.55), (-5.85, 26.45)], tief=0, z=(-1.3, .7), amp=.18, sigma=.4, netz=900, licht=.9, ausgleich=.4, netzweite=.06,
   flach=[(R4(-6.5, 6.5, 23, 35.6), -.35), *beid(R4(2.35, 6.1, 23, 25.55), 0), *beid(R4(2.15, 6.3, 25.5, 25.92), .35), (R4(-.8, .8, 24.6, 25.9), -.1), *beid([(4.45, 26.6), (4.95, 26.65), (.38, 35.2), (0, 35.2)], -.1), *beid(R4(1.4, 1.95, 26.2, 30), -.2), ([(-2, 29.95), (2, 29.95), (1.2, 30.75), (0, 31.0), (-1.2, 30.75)], 0), (kreis(0, 28.14, 1.3, 40, .82), -.2), (kreis(0, 28.14, 1.12, 40, .76), -.75)]),
})
