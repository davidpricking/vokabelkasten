"""Baukörper des Tower of London: nimmt Gebäude und Gebäudeteile aus OpenStreetMap, ergänzt fehlende Höhen aus den Laserdaten der Environment Agency (DSM/DTM 1 m) und
macht daraus mit tools/westminster/teile.py Wandstücke und Dächer (welt/london/burg-daten.js). Höhen sind auf den Boden am White Tower bezogen.
Aufruf: python3 tools/tower/burg.py <osm.json> <ordner mit dsm/ und dtm/>   (numpy, Pillow, shapely, pyproj)"""
import json,math,os,subprocess,sys,numpy as np
from PIL import Image
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
from pyproj import Transformer
LA,LO=51.5072,-.0772;KX=math.cos(math.radians(LA))*111320;MK=(78.3,-100.6);B=(-60,180,-215,20)
W=lambda p:((p['lon']-LO)*KX,-(p['lat']-LA)*110540)
TR=Transformer.from_crs(4326,27700,always_xy=True)
def raster(k): return {(e,n):np.array(Image.open(f'{sys.argv[2]}/{k}/{k}_{e}_{n}.tif'),float) for e in(533000,533500) for n in(180000,180500)}
S,T=raster('dsm'),raster('dtm')
def hol(R,x,z):
    e,n=TR.transform(x/KX+LO,LA-z/110540);e0,n0=int(e//500*500),int(n//500*500);a=R[e0,n0];k=a.shape[0]/500
    return a[min(a.shape[0]-1,int((n0+500-n)*k)),min(a.shape[1]-1,int((e-e0)*k))]
def werte(R,P,s=.7):
    x0,z0,x1,z1=P.bounds;L=[hol(R,x,z) for x in np.arange(x0,x1+s,s) for z in np.arange(z0,z1+s,s) if P.contains(Point(x,z))]
    return np.array(L or [hol(R,P.centroid.x,P.centroid.y)])
G0=float(np.median(werte(T,Point(MK).buffer(30))))
# Art: 0 Burgmauer und Wehrturm, 1 White Tower, 2 Fachwerk, 3 Ziegel, 4 Waterloo Block, 5 Kapelle, 6 Offiziershaus der Füsiliere, 7 Glas und Holz (niedrige Anbauten)
ART={369135772:1,369136185:4,369136658:5,369137116:3,193463784:6};NAME={'Hospital':3}
E=[e for e in json.load(open(sys.argv[1]))['elements'] if e.get('geometry') and all(e['geometry']) and len(e['geometry'])>3]
def poly(e):
    try: P=Polygon([W(p) for p in e['geometry']]).buffer(0);return P if P.geom_type=='Polygon' and not P.is_empty else None
    except Exception: return None
HAUS=[];TEIL=[]
for e in E:
    t=e['tags'];P=poly(e)
    if P is None or not(B[0]<P.centroid.x<B[1] and B[2]<P.centroid.y<B[3]): continue
    if 'building:part' in t and t['building:part']!='no': TEIL.append((e,P))
    elif 'building' in t and t['building']!='no': HAUS.append((e,P))
WEG={516711299,193601879,55306498,55306608,800503671,435776117}      # Käfig der Raben, Kioske, Läden außerhalb
HAUS=[h for h in HAUS if h[0]['id'] not in WEG and h[1].centroid.y<22]
# Gesamtfläche der Burg: alles innerhalb der äußeren Mauer
burg=unary_union([P for _,P in HAUS+TEIL if True]).buffer(14).buffer(-10);burg=max(getattr(burg,'geoms',[burg]),key=lambda p:p.area);burg=Polygon(burg.exterior)
aus=[];klasse={};ersetzt=[]
def art(e,P):
    if e['id'] in ART: return ART[e['id']]
    for h,Q in HAUS:
        if h['id'] in ART and Q.buffer(.5).contains(P.centroid): return ART[h['id']]
    c=P.centroid;hoch=(c.x,c.y)
    if 128<hoch[0]<152 and -95<hoch[1]<-62: return 3                                                      # Hospital Block
    if -24<hoch[0]<20 and -72<hoch[1]<-52 and P.area<260 and not(e['tags'].get('name')): return 2                # Queen's House und Nachbarn im Winkel der Mauer
    if -20<hoch[0]<2 and -150<hoch[1]<-64 and not e['tags'].get('name') and e['tags'].get('roof:shape')=='gabled': return 2
    return 0
TU=unary_union([P for _,P in TEIL])
def rein(e,P,boden,h,m,tags):
    g=dict(e);g['tags']={'building:part':'yes',**{k:v for k,v in tags.items() if k.startswith('roof:')},'height':str(round(h,2)),'min_height':str(round(m,2))};aus.append(g);klasse[e['id']]=art(e,P)
for liste,teil in((TEIL,1),(HAUS,0)):
    for e,P in liste:
        if not burg.contains(P.centroid): continue
        if not teil and P.intersection(TU).area>P.area*.55: continue
        t=e['tags'];ring=P.buffer(3).difference(P.buffer(.8));gr=werte(T,ring,1.2);boden=float(np.percentile(gr,15))-G0;drum=float(np.median(gr))-G0;d=werte(S,P.buffer(-.4) if P.buffer(-.4).area>3 else P)
        h=float(str(t['height']).split()[0]) if t.get('height') else None;m=float(t.get('min_height',0) or 0);flach=t.get('roof:shape','flat')=='flat'
        oben=float(np.percentile(d,70))-G0
        if h is None or flach and m==0 and P.area>25: top=oben if oben-drum>1 else drum+(h or 3)
        else: top=drum+h
        rein(e,P,boden,top,drum+m if m else min(boden,drum)-1.5,t)
json.dump({'elements':aus},open('/tmp/burg-osm.json','w'))
print(len(aus),'Teile, Boden am White Tower %.1f m'%G0,{k:sum(v==k for v in klasse.values()) for k in range(8)})
subprocess.run([sys.executable,os.path.dirname(os.path.abspath(__file__))+'/../westminster/teile.py','/tmp/burg-osm.json','/tmp/burg.json',*map(str,B)],check=True,env={**os.environ,'MITTE':f'{LA},{LO}'})
d=json.load(open('/tmp/burg.json'))
for w in d['w']: w[:]=[round(v,1) for v in w[:6]]+[w[6],klasse.get(w[7],0)]
open('welt/london/burg-daten.js','w').write('// Erzeugt von tools/tower/burg.py aus OpenStreetMap (ODbL) und Laserhöhen der Environment Agency (OGL v3.0): w = Wandstücke [x0, z0, x1, z1, unten, oben, Hof, Art], d = Dachflächen, g = Giebel, p = Pfeiler, s = leer\nexport default '+json.dumps(d,separators=(',',':'))+';\n')
# Nummern der einfachen Häuser im Viertel, an deren Stelle die Burg steht
q=json.load(open('welt/london/tower.json'));nr=[]
for i,r in enumerate(q['b']):
    P=[v/10 for v in r[5:]];x=sum(P[0::2])/len(P[0::2]);z=sum(P[1::2])/len(P[1::2])
    if burg.contains(Point(x,z)): nr.append(i)
print('ersetzt',nr,'Burgfläche',burg.area,[round(v) for v in burg.bounds])
