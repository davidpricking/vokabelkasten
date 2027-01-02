# Nach stadt-osm.mjs: Brunnen, Bänke, Laternen, Bäume, Wege und Zäune aus OSM entfernen, wo das Modell selbst steht, auch auf den Stufen.
# python3 tools/maria/aufraeumen.py   (Maße in Metern ab 41,3838 / 2,1820, Grundrisse aus OSM)
import json
F='welt/barcelona/born.json';d=json.load(open(F));OX,OZ=0,409
HAUS=[[[-2.1,40.7],[-0.7,40.4],[30.7,-15.4],[32.6,-22.4],[31.4,-30.3],[26.9,-36.5],[20.5,-40.2],[12.3,-41.1],[4.5,-37.9],[0.0,-32.8],[-31.5,22.9],[-31.0,24.3]]]
HOF=[[-22.7,30.2],[-11.4,36.6],[-13.0,39.4],[-24.3,32.9]]      # Stufen vor dem Portal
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
json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':'))
