# Nach stadt-osm.mjs: Brunnen, Bänke, Laternen, Bäume, Wege und Zäune aus OSM entfernen, wo das Modell selbst steht, rund um den Palau de la Música.
# python3 tools/palau/aufraeumen.py   (Maße in Metern in Weltkoordinaten des Viertels, Grundriss aus OSM)
import json
F='welt/barcelona/born.json';d=json.load(open(F));OX,OZ=0,0
HAUS=[[[-543.2, 11.5], [-531.6, 0.5], [-531.2, -3.7], [-569.9, -44.7], [-585.0, -30.4], [-583.4, -28.2], [-578.0, -22.0], [-576.2, -17.5], [-560.3, 3.0], [-550.1, 3.4]],[[-602.6, -21.5], [-595.4, -13.9], [-595.9, -9.3], [-591.5, -9.0], [-582.0, -17.5], [-570.9, -0.5], [-580.4, 8.4], [-562.2, 27.7], [-543.4, 9.9], [-586.9, -36.3]],[[-589.1, -0.3], [-586.5, 2.3], [-585.5, 1.4], [-588.0, -1.3]]]
HOF=[[-593.1, -6.4], [-582.2, -16.7], [-570.6, -1.5], [-580.1, 7.4]]  # Café-Platz vor der Glaswand
def drin(Q,x,z):
  c=False
  for i in range(len(Q)):
    a,b=Q[i],Q[i-1]
    if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:c=not c
  return c
def haus(x,z,r=0):return any(drin(q,x+a,z+b) for q in HAUS for a,b in((0,0),(r,0),(-r,0),(0,r),(0,-r)))
def punkte(k,n,f):
  v=d[k];o=[]
  for i in range(0,len(v)-n+1,n):
    if not f(v[i]/10-OX,v[i+1]/10-OZ):o+=v[i:i+n]
  print(k,(len(v)-len(o))//n,'entfernt');d[k]=o
hof=lambda x,z:drin(HOF,x,z)
punkte('fountains',3,lambda x,z:haus(x,z,1) or hof(x,z))
for k in('benches','lamps'):punkte(k,2,lambda x,z:haus(x,z,1.5) or hof(x,z))
punkte('trees',2,lambda x,z:haus(x,z,4) or hof(x,z));punkte('street',3,lambda x,z:haus(x,z,2) or hof(x,z))
v=len(d['walls']);d['walls']=[w for w in d['walls'] if not any(haus(x/10-OX,z/10-OZ,.3) or hof(x/10-OX,z/10-OZ) for x,z in zip(w[2::2],w[3::2]))];print('walls',v-len(d['walls']))
# Wege, die durch ein Haus oder über die Stufen führen, in die freien Stücke teilen
neu=[];br=set(d['bridges']);nb=[]
sperr=lambda x,z:haus(x,z,.8) or hof(x,z)
for k,w in enumerate(d['roads']):
  P=list(zip(w[2::2],w[3::2]));T=[];st=[]
  for a,b in zip(P,P[1:]):
    l=max(abs(a[0]-b[0]),abs(a[1]-b[1]));n=max(1,int(l/10))
    if not st:st=[a]
    frei=[not sperr((a[0]+(b[0]-a[0])*i/n)/10-OX,(a[1]+(b[1]-a[1])*i/n)/10-OZ) for i in range(n+1)]
    if all(frei):st.append(b);continue
    i0=frei.index(False);i1=n-frei[::-1].index(False);q=lambda i:(round(a[0]+(b[0]-a[0])*i/n),round(a[1]+(b[1]-a[1])*i/n))
    if i0>0:st.append(q(i0-1))
    if len(st)>1:T.append(st)
    st=[q(i1+1),b] if i1<n else []
  if len(st)>1:T.append(st)
  if not any(sperr(x/10-OX,z/10-OZ) for x,z in P) and len(T)==1:T=[P]
  for t in T:
    if k in br:nb.append(len(neu))
    neu.append(w[:2]+[c for q in t for c in q])
print('roads',len(d['roads']),'->',len(neu));d['roads']=neu;d['bridges']=nb
# Der Platz ist laut Laserscan eben; das grobe Höhenmodell hebt ihn nach hinten um bis zu 0,7 m. PLATZ: links, rechts, hinten, vorn im Achsenkreuz des Baus
D=d['dem'];PLATZ=(-38,-11,-54,2);c,s=.727,.686;ein=0
for j in range(D['n']):
  for i in range(D['n']):
    x=D['x0']+i*D['step']+537.57;z=D['z0']+j*D['step']-4.4;lx,lz=c*x-s*z,s*x+c*z
    if PLATZ[0]<lx<PLATZ[1] and PLATZ[2]<lz<PLATZ[3]:D['h'][j*D['n']+i]=100;ein+=1
print('dem',ein,'Punkte eingeebnet')
json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':'))
