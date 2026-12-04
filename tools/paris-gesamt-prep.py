# Ganz Paris aus OpenStreetMap (Overpass-Teile von Davids PC: paris-gesamt.zip = paris-*.json, paris-nachtrag.zip = teil16-*.json)
# Aufruf: python3 tools/paris-gesamt-prep.py <ordner-paris-gesamt> <ordner-nachtrag> <ausgabe.json>
# Ergebnis: Häuser je 500-m-Kachel (25-cm-Raster, Deltas, Ringe mit Innenhöfen, Höhe 0,5 m + 1000·Dachfarbe), Straßen, Parks, Wasser.
import json, math, re, glob, sys
LAT0, LON0 = 48.8620, 2.3200
KX = math.cos(LAT0*math.pi/180)*111320; KZ = 110540
P = lambda lat, lon: ((lon-LON0)*KX, -(lat-LAT0)*KZ)
TILE=500
def num(s):
    m = re.match(r"\s*([0-9]+(?:[.,][0-9]+)?)", str(s or "")); return float(m[1].replace(",", ".")) if m else None
RW={'motorway':14,'trunk':12,'primary':12,'secondary':10,'tertiary':8,'residential':6,'unclassified':6,'living_street':5,'pedestrian':5}
def simplify(pts, eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1]; dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy) or 1e-9
    dm,im=0,0
    for i in range(1,len(pts)-1):
        d=abs((pts[i][0]-a[0])*dy-(pts[i][1]-a[1])*dx)/L
        if d>dm: dm,im=d,i
    if dm>eps: return simplify(pts[:im+1],eps)[:-1]+simplify(pts[im:],eps)
    return [a,b]
def simpring(pl,eps=.35):
    # ring split at farthest point
    i=max(range(len(pl)),key=lambda k:(pl[k][0]-pl[0][0])**2+(pl[k][1]-pl[0][1])**2)
    r=simplify(pl[:i+1]+[],eps)[:-1]+simplify(pl[i:]+[pl[0]],eps)[:-1]
    return r
PAL={'grey':1,'gray':1,'darkgrey':1,'darkgray':1,'slategray':1,'slategrey':1,'dimgray':1,'lightgrey':9,'lightgray':9,'silver':9,
 'red':2,'firebrick':2,'darksalmon':2,'indianred':2,'orange':2,'brown':3,'maroon':3,'rosybrown':3,'sienna':3,'tan':4,'beige':4,'antiquewhite':4,'white':4,'ivory':4,'green':5,'teal':5,'seagreen':5,'blue':6,'lightsteelblue':6,'lightblue':6,'black':7,'gold':8,'goldenrod':8}
PRGB={1:(0x6F,0x7A,0x85),2:(0xA8,0x55,0x3E),3:(0x7A,0x5A,0x44),4:(0xE8,0xE2,0xD2),5:(0x6F,0xA0,0x8A),6:(0x9F,0xB8,0xC8),7:(0x2E,0x32,0x38),8:(0xD4,0xAF,0x37),9:(0x8C,0x95,0x9E)}
MAT={'roof_tiles':2,'tiles':2,'slate':1,'zinc':9,'zink':9,'metal':9,'copper':5,'glass':6,'grass':0,'gold':8}
NAMED={'Église du Dôme':(1,30,'gold'),'Panthéon':(1,35,'grey'),'Basilique du Sacré-Cœur':(4,40,'white'),'Palais Garnier':(5,None,None),'Opéra Garnier':(5,None,None),'Grand Palais':(6,None,None)}
domes=[]
def stitch(ways):
    ways=[w[:] for w in ways if len(w)>=2]; rings=[]
    while ways:
        r=ways.pop(0)
        while r[0]!=r[-1]:
            for i,w in enumerate(ways):
                if w[0]==r[-1]: r+=w[1:]; break
                if w[-1]==r[-1]: r+=w[::-1][1:]; break
                if w[-1]==r[0]: r=w+r[1:]; break
                if w[0]==r[0]: r=w[::-1]+r[1:]; break
            else: break
            ways.pop(i)
        if r[0]==r[-1] and len(r)>=4: rings.append(r)
    return rings
def inpoly(pt,poly):
    x,y=pt; c=False; n=len(poly)
    for i in range(n):
        x1,y1=poly[i]; x2,y2=poly[(i+1)%n]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
def rcode(t):
    c=str(t.get('roof:colour','')).lower().strip()
    if c in PAL: return PAL[c]
    if re.match(r'^#[0-9a-f]{6}$',c):
        r,g,b=int(c[1:3],16),int(c[3:5],16),int(c[5:7],16)
        return min(PRGB,key=lambda k:sum((a-b2)**2 for a,b2 in zip(PRGB[k],(r,g,b))))
    return MAT.get(t.get('roof:material'),0)
seen=set(); tiles={}; roads_major=[]; parks=[]; water=[]; waterlines=[]
nb=0
def T(k):
    if k not in tiles: tiles[k]={'fp':[],'rd':[]}
    return tiles[k]
files=(sorted(glob.glob(sys.argv[2]+'/teil16-*.json')) if len(sys.argv)>2 else [])+sorted(glob.glob(sys.argv[1]+'/paris-*.json'))
for f in files:
    d=json.load(open(f))
    for e in d['elements']:
        key=(e['type'],e['id'])
        if e['type']=='relation' and not e.get('members'): continue
        if key in seen: continue
        seen.add(key); t=e.get('tags',{})
        inners=[]
        if e['type']=='way' and 'geometry' in e: polys=[[P(p['lat'],p['lon']) for p in e['geometry']]]
        elif e['type']=='relation':
            mem=lambda role:[[(p['lat'],p['lon']) for p in m['geometry']] for m in e.get('members',[]) if m.get('role')==role and 'geometry' in m]
            polys=[[P(*q) for q in r] for r in stitch(mem('outer'))]; inners=[[P(*q) for q in r] for r in stitch(mem('inner'))]
        else: continue
        b=t.get('building')
        if (t.get('natural')=='water' or t.get('waterway')=='riverbank') and not b:
            outs=[pl[:-1] if pl[0]==pl[-1] else pl for pl in polys if len(pl)>=4]
            for o in outs:
                o=simpring(o,1.0)
                if len(o)<3: continue
                hs=[]
                for hr in inners:
                    hr=hr[:-1] if hr[0]==hr[-1] else hr
                    if inpoly(hr[0],o): 
                        hr=simpring(hr,1.0)
                        if len(hr)>=3: hs.append([round(v) for p in hr for v in p])
                water.append([[round(v) for p in o for v in p]]+hs)
            continue
        if b and b not in ('no','roof','construction','ruins'):
            h = num(t.get('height')) or ((num(t.get('building:levels')) or 0)*3.1+2.5 if t.get('building:levels') else None) or (4 if b in ('garage','garages','shed','kiosk','hut') else 17)
            for pl in polys:
                if len(pl)<4: continue
                if pl[0]==pl[-1]: pl=pl[:-1]
                pl=simpring(pl)
                if len(pl)<3: continue
                holes=[]
                for hr in inners:
                    if hr[0]==hr[-1]: hr=hr[:-1]
                    hx=sum(p[0] for p in hr)/len(hr); hz=sum(p[1] for p in hr)/len(hr)
                    if min(p[0] for p in pl)<hx<max(p[0] for p in pl) and min(p[1] for p in pl)<hz<max(p[1] for p in pl):
                        hr=simpring(hr)
                        if len(hr)>=3: holes.append(hr)
                ar=0.5*abs(sum(pl[k][0]*pl[(k+1)%len(pl)][1]-pl[(k+1)%len(pl)][0]*pl[k][1] for k in range(len(pl))))
                if ar<12: continue
                cx=sum(p[0] for p in pl)/len(pl); cz=sum(p[1] for p in pl)/len(pl)
                k=(math.floor(cx/TILE),math.floor(cz/TILE)); ox,oz=k[0]*TILE,k[1]*TILE
                q=[(round((p[0]-ox)*4),round((p[1]-oz)*4)) for p in pl]   # 25 cm
                hq=[[(round((p[0]-ox)*4),round((p[1]-oz)*4)) for p in hr] for hr in holes]
                code=rcode(t); nm=t.get('name','')
                if nm in NAMED:
                    code,wh,dc=NAMED[nm]
                    if wh: h=wh; domes.append({'name':nm,'x':round(cx,1),'z':round(cz,1),'c':dc})
                fl=[round(min(h,210)*2)+1000*code]  # 0.5 m + Dachfarbe
                px,pz=0,0
                for ring in [q]+hq:
                    fl.append(len(ring))
                    for x,z in ring: fl+= [x-px,z-pz]; px,pz=x,z
                T(k)['fp'].append(fl); nb+=1
        elif t.get('highway') in RW and e['type']=='way':
            w=RW[t['highway']]; pl=simplify(polys[0],.8)
            if w>=10: roads_major.append([w]+[round(v) for p in pl for v in p])
            else:
                # split into tiles by midpoint of each segment run: assign whole way by midpoint
                cx=sum(p[0] for p in pl)/len(pl); cz=sum(p[1] for p in pl)/len(pl)
                T((math.floor(cx/TILE),math.floor(cz/TILE)))['rd'].append([w]+[round(v) for p in pl for v in p])
        elif (t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','cemetery','recreation_ground','village_green')):
            for pl in polys:
                if len(pl)>=4:
                    if pl[0]==pl[-1]: pl=pl[:-1]
                    pl=simpring(pl,1.0)
                    if len(pl)>=3: parks.append([round(v) for p in pl for v in p])
# delta-encode roads/parks
def dl(a,start):
    out=a[:start]; px=pz=0
    for i in range(start,len(a),2): out+=[a[i]-px,a[i+1]-pz]; px,pz=a[i],a[i+1]
    return out
out={'o':[LAT0,LON0],'tile':TILE,'tiles':[[k[0],k[1],v['fp'],[dl(r,1) for r in v['rd']]] for k,v in tiles.items()],
     'domes':domes,'water':water,'roads':[dl(r,1) for r in roads_major],'parks':[dl(p,0) for p in parks]}
json.dump(out,open(sys.argv[3] if len(sys.argv)>3 else 'daten.json','w'),separators=(',',':'))
print(domes);print(nb,'Häuser',len(tiles),'Kacheln',len(roads_major),'Hauptstraßen',sum(len(v['rd']) for v in tiles.values()),'Nebenstraßen',len(parks),'Parks',len(water),'Wasser')
