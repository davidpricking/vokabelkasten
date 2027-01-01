"""Buckingham Palace, Ostfront: rechnet aus von Hand abgelesenen Bildpunkten die Kameras von vier freien Fotos und die Höhen der Fassade aus.
Achsen: x nach rechts (vor dem Palast stehend), y über dem Hof, z zum Betrachter; 0/0 = Mitte der Schauseite. Breite und Gesamthöhe aus OpenStreetMap und Laserhöhen.
Aufruf: python3 kameras.py <ziel.json>   (numpy, scipy)"""
import json,sys,numpy as np
from scipy.optimize import least_squares
HB=9.25;HW=53.55;S1=2161/844;S2=3840/1900
LV=['gb','gt','mb','mt','ab','at','bb','bt','cb','ct','top']            # Fensterkanten: g Erdgeschoss, m Zwischengeschoss, a erster, b zweiter, c dritter Stock; top = Brüstung
L0=[1.7,4.1,5.3,6.0,8.0,10.6,13.7,16.2,18.3,18.9,23.6]
B=[];add=lambda k,u,v,x,y,z:B.append((k,u,v,x,y,z))                       # u/v None = nicht abgelesen
def fen(k,i,u,t,b,g,s=(1,1,0,0)):
    u=u*s[0]+s[2]
    add(k,u,t*s[1]+s[3],i,g+'t',None);add(k,u,b*s[1]+s[3],i,g+'b',None)
s=(S1,S1,0,0)
for i,u in((1,674),(2,795)):
    for g,t,b in(('a',522,598),('b',363,433),('c',284,300),('m',667,684),('g',723,782)):fen(0,i,u,t,b,g,s)
for i,u in((-10,263),(-11,367),(-12,470)):
    for g,t,b in(('b',354,428),('c',274,289)):fen(0,i,u,t,b,g,s)
for u,x in((76,-HB),(652,HB)):add(0,u*S1,828*S1,('x',x),0,0)
add(0,None,150*S1,1,'top',None)
s=(S2,S2,0,0)
for g,t,b,U in(('a',878,988,(688,862,1036,1210,1380)),('b',668,755,(692,859,1027,1196,1365)),('c',563,580,(693,857,1023,1190,1356)),('g',1170,1262,(686,863,1041)),('m',1087,1114,(687,862,1038))):
    for i,u in enumerate(U):fen(1,i+1,u,t,b,g,s)
add(1,None,385*S2,1,'top',None);add(1,None,1326*S2,2,0,None)
s=(2,2,0,380)
for i,u in enumerate((1145,1219,1295,1371,1448,1526,1603)):
    for g,t,b in(('a',307,355),('b',207,249),('c',157,167)):fen(2,i+1,u,t,b,g,s)
for i,u in enumerate((766,690,615,539,462,384,306)):
    for g,t,b in(('a',305,352),('b',204,247)):fen(2,-i-1,u,t,b,g,s)
for i,u in((20,1711),(21,1771),(22,1828)):fen(2,i,u,307,355,'a',s)
add(2,None,72*2+380,3,'top',None)
for k,u,x in((2,64,-HW),(2,3810,HW),(3,3500,HW)):add(k,u,None,('e',x),2.5,0)
for i,(u,t,b) in enumerate(((1330,1610,1740),(1468,1580,1715),(1617,1545,1690),(1785,1515,1675),(1972,1485,1650),(2180,1445,1615),(2413,1400,1585))):fen(3,i+1,u,t,b,'a')
for i,(u,t,b) in enumerate(((1332,1330,1455),(1468,1295,1420),(1613,1245,1385),(1780,1210,1345),(1963,1155,1300),(2163,1095,1250),(2387,1030,1195))):fen(3,i+1,u,t,b,'b')
for i,u,t,b in((20,2695,1320,1515),(21,2915,1275,1475),(22,3160,1230,1445)):fen(3,i,u,t,b,'a')
for i,u,t,b in((20,2660,925,1105),(21,2868,865,1045),(22,3107,800,995)):fen(3,i,u,t,b,'b')
for i,u,t,b in((1,1330,1970,2075),(2,1472,1960,2070),(5,1995,1930,2055),(6,2207,1910,2045),(7,2440,1890,2035)):fen(3,i,u,t,b,'g')
CP=[(2161/2,3840/2),(2880/2,3840/2),(3840/2,2161/2),(3840/2,2551/2)]
def Rm(a,b,c):
    ca,sa,cb,sb,cc,sc=np.cos(a),np.sin(a),np.cos(b),np.sin(b),np.cos(c),np.sin(c)
    return np.array([[cc,sc,0],[-sc,cc,0],[0,0,1]])@np.array([[1,0,0],[0,cb,sb],[0,-sb,cb]])@np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]])      # Gieren, Nicken, Rollen
def proj(c,k,P):
    f,X,Y,Z,a,b,r=c;q=Rm(a,b,r)@(np.asarray(P,float)-np.array([X,Y,Z])[:,None] if np.ndim(P)>1 else np.asarray(P,float)-[X,Y,Z]);return CP[k][0]-f*q[0]/q[2],CP[k][1]+f*q[1]/q[2]
def welt(p):
    zw,zr,zp,a,b,cw,pm,pw=p[:8];return zw,zr,zp,a,b,cw,pm,pw,dict(zip(LV,p[8:8+len(LV)]))
def punkt(p,i,y):
    zw,zr,zp,a,b,cw,pm,pw,L=welt(p);h=L[y] if isinstance(y,str) else y
    if isinstance(i,tuple):return i[1],h,0 if i[0]=='x' else zp+.7
    if i<=-10:return (i+11)*-cw,h,zr
    if i>=20:return pm+(i-21)*pw,h,zp
    return np.sign(i)*(a+b*(abs(i)-1)),h,zw
def rest(p):
    n=8+len(LV);R=[]
    for k,u,v,i,y,_ in B:
        U,V=proj(p[n+7*k:n+7*k+7],k,punkt(p,i,y));g=2.5 if k!=3 else 4
        if u is not None:R.append((U-u)/g)
        if v is not None:R.append((V-v)/g)
    L=welt(p)[8];R+=[(L['top']-23.6)*20,(p[0]+2.4)*4,(p[1]+1.6)*3,(p[2]+2.2)*3,(p[6]-46.2)*.5,(p[3]-10.8)*2,(p[n+7]-3050)/60,(p[n]-2600)/60,(p[n+21+1]>80)*9.]
    return np.array(R)
if __name__=='__main__':
    p0=[-2.4,-1.6,-2.2,10.8,4.36,3.35,46.6,3.4]+L0+[2600,1.8,2.4,33,0,0,0, 3050,13,2,35,0,.1,0, 3000,0,3,85,0,0,0, 2800,8,1.7,34,-.5,.15,0]
    r=least_squares(rest,p0,loss='soft_l1',max_nfev=3000);p=r.x;n=8+len(LV)
    print('Kosten',r.cost,'Punkte',len(B));print('z Flügel/Nische/Eckbau, a, b, cw, pm, pw',p[:8].round(2));print({k:round(v,2) for k,v in welt(p)[8].items()})
    for k in range(4):
        c=p[n+7*k:n+7*k+7];e=[max(abs(a) for a in((proj(c,k,punkt(p,i,y))[0]-u) if u is not None else 0,(proj(c,k,punkt(p,i,y))[1]-v) if v is not None else 0)) for kk,u,v,i,y,_ in B if kk==k];print(k,c.round(3),'Fehler Mittel/Max px',round(np.mean(e),1),round(max(e),1))
    json.dump({'welt':[float(v) for v in p[:8]],'hoehen':{k:float(v) for k,v in welt(p)[8].items()},'kameras':[[float(v) for v in p[n+7*k:n+7*k+7]] for k in range(4)]},open(sys.argv[1],'w'))
