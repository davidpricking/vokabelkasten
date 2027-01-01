# Vorplatz der Opéra Garnier in welt/paris/opera.json: Die Freitreppe ist ein Teil des Baus (opera.js). Darum liegt der Boden dort auf Höhe des Pflasters, und die einzelnen Treppenstücke der Karte fallen weg.
# python3 vorplatz.py <welt/paris/opera.json>   (nach jedem neuen Erzeugen der Viertel-Datei einmal)
import json,math,sys
p=sys.argv[1];q=json.load(open(p));d=q['dem'];c,s=math.cos(.27437),math.sin(.27437)
L=lambda X,Z:((X+78.5)*c-(Z+131.6)*s,(X+78.5)*s+(Z+131.6)*c);n=m=0
for j in range(d['n']):
    for i in range(d['n']):
        x,z=L(d['x0']+i*d['step'],d['z0']+j*d['step']);k=j*d['n']+i
        if abs(x)<36 and 52<z<84 and d['h'][k]>178: d['h'][k]=178;n+=1
for r in q['roads']:
    if r[1]!=4: continue
    P=[L(r[k]/10,r[k+1]/10) for k in range(2,len(r),2)]
    if all(abs(x)<35 and 57<z<80 for x,z in P): r[2:]=[-785,-1316,-784,-1316];m+=1
for w in q['walls']:                                                    # die Mauer um den hinteren Hof baut opera.js
    P=[L(w[k]/10,w[k+1]/10) for k in range(2,len(w)-1,2)]
    if len(P)>60 and abs(P[0][0])<16 and P[0][1]<-79:
        k=next(i for i,(x,z) in enumerate(P) if abs(x)>16);del w[2:2+2*k]
json.dump(q,open(p,'w'),separators=(',',':'),ensure_ascii=False);print(n,'Höhenpunkte,',m,'Treppenstücke')
