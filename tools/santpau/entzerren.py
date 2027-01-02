# Hospital de Sant Pau: Flächen aus freien Fotos gerade ziehen (tools/staedte/fotos-sant-pau-quellen.tsv). Ausgabe nach /tmp/sp
import cv2,numpy as np,os,sys
D='/tmp/cb/tmp-fotos-barcelona/sant-pau/';os.makedirs('/tmp/sp',exist_ok=True);L=lambda n:cv2.imread(D+n+'.jpg')
def H(src,dst):return cv2.findHomography(np.float32(src),np.float32(dst))[0]
# Mittelbau: Foto 01 (Ansicht 1350 breit = Faktor 1,5644); Breite 16,1 m, 48 Bildpunkte je Meter, Boden = 0 m
f=2112/1350;S=48;A=L('01-hauptfassade-01');y=lambda h:(30-h)*S
q=[((456*f,740*f),(0,y(23.4))),((978*f,740*f),(16.1*S,y(23.4))),((434*f,1235*f),(0,y(9.2))),((1006*f,1235*f),(16.1*S,y(9.2)))]
M=H([a for a,_ in q],[b for _,b in q]);V=np.float32([[1,0,8*S],[0,1,0],[0,0,1]])@M
cv2.imwrite('/tmp/sp/mitte.png',cv2.warpPerspective(A,V,(int(32.1*S),int(31*S)),flags=cv2.INTER_AREA))
m=cv2.imread('/tmp/sp/mitte.png');P=lambda a,w,h:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA if a.shape[1]>w else cv2.INTER_CUBIC)
# Mittelbau säubern: Statue und Brunnen vor dem Tor weg, Laternen weg
mi=m[85:1390,356:1180].copy();ox,oy=356,85
def setz(Z,x0,y0,x1,y1,q):Z[y0-oy:y1-oy,x0-ox:x1-ox]=P(q,x1-x0,y1-y0)
tuer=m[1262:1390,478:566]                     # linke Glastür ohne Brunnen davor
setz(mi,690,1262,884,1390,np.hstack([tuer,tuer[:,::-1]]));sp=mi[1205-oy:1262-oy,690-ox:884-ox];halb=sp[:,:97]*0+np.array([62,54,52],np.uint8);setz(mi,706,1215,870,1264,halb)
# Sockel der Pfeiler neben dem Tor: links verdeckt, rechts frei, darum gespiegelt
setz(mi,570,1235,690,1390,m[1235:1390,884:1004][:,::-1])
cv2.imwrite('/tmp/sp/a_mitte.png',mi)
# Feld der Flügel: rechts neben dem Mittelbau, die Laterne durch den gespiegelten Bogen ersetzt
bx0,bx1=1185,1399;b=m[520:1390,bx0:bx1].copy();mx=1292-bx0;r=b[530:,mx:];w=min(mx,r.shape[1]);b[530:,mx-w:mx]=r[:,:w][:,::-1]
cv2.imwrite('/tmp/sp/a_feld.png',b)
# Giebel der Eckbauten: Foto 02-schraeg-03, 10,6 m breit
G=L('02-schraeg-03');k=1/.7477;g=lambda x,y:(1700+x*k,900+y*k);S2=36;yy=lambda h:(22.5-h)*S2
M=H([g(868,498),g(1527,480),g(1030,1240),g(1694,1240)],[(0,yy(17.6)),(10.6*S2,yy(17.6)),(0,yy(5.7)),(10.6*S2,yy(5.7))]);cv2.imwrite('/tmp/sp/a_giebel.png',cv2.warpPerspective(G,M,(int(10.6*S2),int(20.5*S2)),flags=cv2.INTER_AREA))
# Pavillon: ein Feld der Kuppelrunde (Foto 03-pavillons-04, 1900 breit = Faktor 1,482), Dachschuppen, Rundfenster
C=L('03-pavillons-04');f=2816/1900;q=lambda *p:[(x*f,y*f) for x,y in p]
def zieh(I,p,w,h):return cv2.warpPerspective(I,H(p,[(0,0),(w,0),(w,h),(0,h)]),(w,h),flags=cv2.INTER_AREA)
cv2.imwrite('/tmp/sp/a_runde.png',zieh(C,q((1165,497),(1462,497),(1502,1330),(1180,1330)),256,640))
cv2.imwrite('/tmp/sp/a_schuppe.png',zieh(C,q((1215,235),(1390,232),(1395,345),(1215,345)),256,256));cv2.imwrite('/tmp/sp/a_rund.png',zieh(C,q((1215,325),(1385,325),(1385,482),(1215,482)),256,256))
# Pavillon: Eingangsseite (Foto 03-pavillons-05), ohne Laterne
E=L('03-pavillons-05');f=2768/1900;e=zieh(E,q((45,590),(930,590),(930,1330),(45,1330)),768,640);cv2.imwrite('/tmp/sp/a_eingang.png',e)
cv2.imwrite('/tmp/sp/a_kuppel2.png',zieh(E,q((1190,215),(1430,215),(1430,300),(1190,300)),256,96));cv2.imwrite('/tmp/sp/a_ziegel.png',zieh(E,q((880,710),(930,710),(930,860),(880,860)),128,384))
cv2.imwrite('/tmp/sp/a_turm.png',L('01-hauptfassade-01')[0:int(620*1.5644),int(560*1.5644):int(840*1.5644)])
