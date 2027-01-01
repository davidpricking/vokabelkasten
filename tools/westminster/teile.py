# Baukörper aus den building:part-Umrissen von OpenStreetMap: sichtbare Wandstücke (ohne Strebepfeiler, die baut das Programm) und Dächer.
# Aufruf: python3 tools/westminster/teile.py <osm.json> <ziel.json> x0 x1 z0 z1 [ohne-id,…]   (Meter im Viertel; Mitte über MITTE=lat,lon, sonst Westminster)
import json,math,os,sys
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
LA,LO=map(float,os.environ.get('MITTE','51.5012,-.1232').split(','));KX=math.cos(math.radians(LA))*111320
q,ziel=sys.argv[1:3];x0,x1,z0,z1=map(float,sys.argv[3:7]);ohne={int(i) for i in (sys.argv[7].split(',') if len(sys.argv)>7 else []) if i}
PF=[];SB=[];T=[];zahl=lambda s,d:float(str(s).split()[0]) if s else d
for e in json.load(open(q))['elements']:
    t=e.get('tags',{})
    if 'building:part' not in t or t['building:part']=='no' or e['id'] in ohne or not e.get('geometry'): continue
    P=Polygon([((g['lon']-LO)*KX,-(g['lat']-LA)*110540) for g in e['geometry']]).buffer(0)
    c=P.centroid
    if not(x0<c.x<x1 and z0<c.y<z1): continue
    h=zahl(t.get('height'),12);rh=zahl(t.get('roof:height'),0) if t.get('roof:shape') not in(None,'flat') else 0
    R=P.minimum_rotated_rectangle;k=list(R.exterior.coords);l1,l2=math.dist(k[0],k[1]),math.dist(k[1],k[2])
    if zahl(t.get('min_height'),0)>=20 and h<40 and min(l1,l2)<1.7 and max(l1,l2)>4 and t.get('roof:shape')=='gabled':   # Strebebogen: Mittellinie, unten, oben (Richtung klärt das Programm)
        M=[((k[i][0]+k[i+1][0])/2,(k[i][1]+k[i+1][1])/2) for i in range(4)];A,B=(M[0],M[2]) if l1<l2 else (M[1],M[3]);SB.append([round(v,2) for v in(*A,*B,zahl(t.get('min_height'),0),h,min(l1,l2))]);continue
    if P.area<2.7 and h>=17:      # Strebepfeiler mit Fiale: Mitte, Halbmesser, unten, oben
        PF.append([round(c.x,2),round(c.y,2),round(math.sqrt(P.area/math.pi),2),zahl(t.get('min_height'),0),h]);continue
    o=1.45 if P.area>150 else .8;g=P.buffer(-o,join_style=2).buffer(o,join_style=2)   # Strebepfeiler abschneiden
    if g.geom_type!='Polygon': g=max(g.geoms,key=lambda p:p.area) if not g.is_empty else P
    if g.is_empty or P.area<5: g=P
    g=g.simplify(.35)
    T.append(dict(id=e['id'],P=g,roh=P,h=h,m=zahl(t.get('min_height'),0),e=h-rh,rh=rh,s=t.get('roof:shape','flat')))
# Dachflächen: ebene Vielecke mit y = a·x + b·z + c; Giebelwände dort, wo die Dachkante über der Traufe liegt
D=[];G=[]
def flaeche(P,a,b,c,art):
    for q in ([P] if P.geom_type=='Polygon' else [g for g in getattr(P,'geoms',[]) if g.geom_type=='Polygon']):
        if q.area<.4: continue
        q=q.simplify(.1);k=list(q.exterior.coords)[:-1]
        if q.exterior.is_ccw: k=k[::-1]
        D.append([art,round(a,4),round(b,4),round(c,2)]+[round(v,1) for p in k for v in p])
def giebel(P,e,f):
    k=list(P.exterior.coords)
    if P.exterior.is_ccw: k=k[::-1]
    for a,b in zip(k,k[1:]):
        if max(f(*a),f(*b))>e+.15 and math.dist(a,b)>.3: G.append([round(v,1) for v in(*a,*b,e,f(*a),f(*b))])
def dach(t):
    P,e,h,rh,s=t['P'],t['e'],t['h'],t['rh'],t['s'];art=0 if rh<.3 else 1
    if s in('flat',) or rh<.3: return flaeche(P,0,0,h,0)
    R=P.minimum_rotated_rectangle;c=list(R.exterior.coords);l1,l2=math.dist(c[0],c[1]),math.dist(c[1],c[2])
    u=((c[1][0]-c[0][0])/l1,(c[1][1]-c[0][1])/l1) if l1>=l2 else ((c[2][0]-c[1][0])/l2,(c[2][1]-c[1][1])/l2);v=(-u[1],u[0]);b=min(l1,l2);m=R.centroid
    if s in('gabled','round'):
        from shapely.ops import split
        f=lambda x,z:h-rh*min(1,abs((x-m.x)*v[0]+(z-m.y)*v[1])*2/b);L=LineString([(m.x-u[0]*200,m.y-u[1]*200),(m.x+u[0]*200,m.y+u[1]*200)])
        for q in split(P,L).geoms:
            o=q.representative_point();k=-1 if (o.x-m.x)*v[0]+(o.y-m.y)*v[1]>0 else 1;a=k*rh*2/b
            flaeche(q,a*v[0],a*v[1],h-a*(m.x*v[0]+m.y*v[1]),art);giebel(q,e,lambda x,z:min(h,h+a*((x-m.x)*v[0]+(z-m.y)*v[1])))
        return
    if s=='skillion':
        l=max(l1,l2)
        def nb(k): return sum(alle.contains(Point(m.x+u[0]*i*l/12+v[0]*k*(b/2+r),m.y+u[1]*i*l/12+v[1]*k*(b/2+r))) for i in range(-5,6) for r in(1.2,3,5))
        k=1 if nb(1)>=nb(-1) else -1;a=k*rh/b;f=lambda x,z:e+rh*.5+a*((x-m.x)*v[0]+(z-m.y)*v[1]);flaeche(P,a*v[0],a*v[1],e+rh*.5-a*(m.x*v[0]+m.y*v[1]),art);return giebel(P,e,f)
    if s in('pyramidal','hipped','mansard'):
        d=.45*rh if s=='mansard' else 0;I=P.buffer(-d,join_style=2) if d else None;o=P.centroid;k=list(P.exterior.coords)
        if I is not None and I.geom_type=='Polygon' and len(I.exterior.coords)==len(k):
            flaeche(I,0,0,h,1);I=list(I.exterior.coords)
            i0=min(range(len(I)-1),key=lambda i:math.dist(I[i],k[0]));I=I[:-1];I=I[i0:]+I[:i0]+[I[i0]]
        else: I=None
        for i in range(len(k)-1):
            A,B=k[i],k[i+1]
            Q=[(*A,e),(*B,e)]+([(*I[i+1],h),(*I[i],h)] if I else [(o.x,o.y,h)])
            n=Polygon([q[:2] for q in Q])
            if n.area<.3 or not n.is_valid: continue
            (x1,z1,y1),(x2,z2,y2),(x3,z3,y3)=Q[:3];det=(x2-x1)*(z3-z1)-(x3-x1)*(z2-z1)
            if abs(det)<.05: continue
            a=((y2-y1)*(z3-z1)-(y3-y1)*(z2-z1))/det;b_=((x2-x1)*(y3-y1)-(x3-x1)*(y2-y1))/det;flaeche(n,a,b_,y1-a*x1-b_*z1,1)
        return
    flaeche(P,0,0,h,0)
alle=unary_union([t['roh'] for t in T]);W=[]
for t in T:
    p=list(t['P'].exterior.coords);ccw=t['P'].exterior.is_ccw
    nb=[u for u in T if u is not t and u['P'].distance(t['P'])<1.5]
    for a,b in zip(p,p[1:]):
        if ccw: a,b=b,a
        L=math.dist(a,b)
        if L<.6: continue
        # außen liegt so, dass a→b die Wand von außen gesehen nach rechts läuft
        nx,nz=-(b[1]-a[1])/L,(b[0]-a[0])/L
        if t['P'].contains(Point((a[0]+b[0])/2+nx*.2,(a[1]+b[1])/2+nz*.2)): nx,nz=-nx,-nz
        n=max(1,int(L/.5));y=[]
        for i in range(n):
            s=(i+.5)/n;pt=Point(a[0]+(b[0]-a[0])*s+nx*1.1,a[1]+(b[1]-a[1])*s+nz*1.1)
            y.append(max([t['m']]+[u['h'] if u['s']=='flat' else u['e'] for u in nb if u['roh'].contains(pt) and u['m']<=t['m']+.5]))
        i=0
        while i<n:
            j=i
            while j<n and abs(y[j]-y[i])<.6: j+=1
            if t['e']-y[i]>.9 and (j-i)*L/n>.7:
                # an den Strebepfeilern teilen, damit jede Fensterachse genau dazwischen liegt
                A=L*i/n;B=L*j/n;S=[A]+sorted(q for q,d in((((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/L,(p[0]-a[0])*nx+(p[1]-a[1])*nz) for p in PF if p[4]>t['e']-1) if A+1.6<q<B-1.6 and abs(d)<1.6)+[B]
                S=[v for k,v in enumerate(S) if k in(0,len(S)-1) or v-S[k-1]>1.2]
                for q0,q1 in zip(S,S[1:]):
                    C=[a[k]+(b[k]-a[k])*q0/L for k in(0,1)];E=[a[k]+(b[k]-a[k])*q1/L for k in(0,1)]
                    m=((C[0]+E[0])/2,(C[1]+E[1])/2);X=LineString([(m[0]+nx*2,m[1]+nz*2),(m[0]+nx*55,m[1]+nz*55)])
                    W.append([round(v,2) for v in(*C,*E,y[i],t['e'])]+[1 if X.intersects(alle) else 0,t['id']])
            i=j
    dach(t)
json.dump(dict(w=W,d=D,g=G,p=PF,s=SB),open(ziel,'w'),separators=(',',':'));print(len(T),'Teile',len(W),'Wände außen %.0f m, Hof %.0f m'%(sum(math.dist(w[:2],w[2:4]) for w in W if not w[6]),sum(math.dist(w[:2],w[2:4]) for w in W if w[6])))
