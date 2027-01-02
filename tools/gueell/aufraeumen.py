# Nach stadt-osm.mjs: Brunnen, Mauern, Bänke, Laternen und Bäume aus OSM entfernen, wo die Drachentreppe, die Halle und die Häuser selbst gebaut sind; Vorplatz pflastern.
# python3 tools/gueell/aufraeumen.py   (Maße in Metern ab 41,4137 / 2,1528)
import json
F='welt/barcelona/gueell.json';d=json.load(open(F));OX,OZ=25.05,33.16
HOF=[(1.5,-3),(5,-3),(10.5,-1.2),(13.6,1.6),(17.5,3.9),(24,3.3),(32,2.3),(41,1),(44,8),(40.6,13),(31,21.8),(27,20.9),(22,27),(21.8,29.2),(12,36.2),(6,41),(0,41.5),(-2.5,36),(-4.6,31),(-2.1,25.4),(2.2,21.5),(4.8,17.7),(5.6,14.6),(4.4,11),(1.2,6.5),(-2.6,.6)]
HALLE=[(-47,-24),(-30,-5),(-5,-2.5),(3,-10),(4,-34),(-16,-52)]
def drin(Q,x,z):
  c=False
  for i in range(len(Q)):
    a,b=Q[i],Q[i-1]
    if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:c=not c
  return c
im=lambda x,z:drin(HOF,x-OX,z-OZ) or 9<x-OX<23 and 23<z-OZ<37 or 26<x-OX<42 and 8<z-OZ<23 or drin(HALLE,x-OX,z-OZ) or 2<x-OX<50 and -6<z-OZ<4 and z-OZ>2.2-(x-OX)*.0-4
def punkte(k,n):
  v=d[k];o=[]
  for i in range(0,len(v)-n+1,n):
    if not im(v[i]/10,v[i+1]/10):o+=v[i:i+n]
  print(k,(len(v)-len(o))//n,'entfernt');d[k]=o
punkte('fountains',3);punkte('benches',2);punkte('trees',2);punkte('lamps',2)
v=len(d['walls']);d['walls']=[w for w in d['walls'] if not all(im(x/10,z/10) or abs(x/10-OX)<60 and abs(z/10-OZ)<12 for x,z in zip(w[2::2],w[3::2]))];print('walls',v-len(d['walls']))
# eigene Treppe statt der Treppenwege aus OSM
A=(-.656,-.755);Q=(.755,-.656)
def auf(x,z):
  x-=OX+14.1;z-=OZ+12.6;t=x*A[0]+z*A[1];c=x*Q[0]+z*Q[1];return -1.5<t<24 and abs(c)<6.5
neu=[];br=set(d['bridges']);nb=[]
for k,w in enumerate(d['roads']):
  P=list(zip(w[2::2],w[3::2]))
  if all(auf(x/10,z/10) for x,z in P):continue
  while len(P)>2 and sum(auf(x/10,z/10) for x,z in P)>1 and (auf(P[1][0]/10,P[1][1]/10) or auf(P[0][0]/10,P[0][1]/10)):P=P[1:]        # Weg, der quer durch die Treppe liefe, beginnt erst dahinter
  if k in br:nb.append(len(neu))
  neu.append(w[:2]+[c for q in P for c in q])
print('roads',len(d['roads'])-len(neu));d['roads']=neu;d['bridges']=nb
punkte('street',3)
p=[round(c*10) for x,z in HOF for c in (x+OX,z+OZ)]
if p not in d['plazas']:d['plazas'].append(p)
json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':'))
