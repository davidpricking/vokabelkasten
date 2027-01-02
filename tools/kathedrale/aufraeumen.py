# Nach stadt-osm.mjs: Brunnen, Bänke, Laternen, Bäume, Wege und Zäune aus OSM entfernen, wo das Modell selbst steht, auch auf der Vortreppe.
# python3 tools/kathedrale/aufraeumen.py   (Maße in Metern ab 41,3839 / 2,1762, Grundrisse aus OSM)
import json
F='welt/barcelona/gotic.json';d=json.load(open(F));OX,OZ=58.5,-154.8
HAUS=[[[-27.6,-14.0],[-16.9,-25.4],[-16.9,-26.4],[-14.5,-28.9],[-8.2,-35.3],[-8.5,-36.3],[-3.9,-41.1],[0.9,-46.0],[1.8,-45.9],[9.5,-54.1],[10.9,-54.1],[33.2,-34.6],[33.3,-34.5],[46.6,-22.6],[47.2,-23.4],[49.4,-21.4],[51.3,-19.7],[53.4,-17.8],[53.7,-17.6],[53.7,-17.6],[55.7,-15.8],[55.0,-15.1],[64.5,-6.5],[66.2,-2.9],[69.8,2.2],[70.5,7.3],[70.5,8.1],[69.4,9.9],[69.4,10.7],[70.2,13.3],[69.2,16.0],[68.7,16.7],[67.2,17.8],[66.8,18.6],[66.7,20.8],[66.2,21.4],[64.2,23.3],[62.0,23.7],[61.3,24.2],[61.0,25.3],[60.4,26.1],[54.6,28.3],[48.9,28.4],[46.9,26.6],[45.9,26.3],[44.1,26.7],[43.2,27.0],[43.1,25.6],[41.1,24.5],[39.8,22.1],[39.0,21.5],[37.3,21.5],[35.6,20.1],[35.0,20.5],[34.2,19.8],[32.7,21.4],[26.3,15.5],[24.9,17.0],[26.8,18.6],[25.9,19.7],[24.4,21.3],[8.3,38.4],[6.7,36.8],[1.8,32.2],[17.8,15.3],[14.9,12.6],[17.3,10.1],[18.4,11.2],[18.4,7.0],[18.9,6.5],[12.7,0.7],[7.0,6.9],[-7.4,-6.2],[-19.4,6.7],[-22.7,3.6],[-25.9,6.9],[-27.8,8.9],[-37.7,-2.9],[-27.6,-14.0]],[[-16.0,-25.0],[-37.1,-2.3],[1.4,33.4],[22.5,10.6]]]
HOF=[[11.8,-55.1],[-16.7,-24.3],[-24.4,-31.4],[4.1,-62.3]]      # Vortreppe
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
# Wege, die durch ein Haus oder über die Vortreppe führen, in die freien Stücke teilen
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
json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':'))
