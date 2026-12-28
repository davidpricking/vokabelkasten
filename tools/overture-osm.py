#!/usr/bin/env python3
"""Lädt eine Stadt aus Overture Maps und schreibt sie in der Form einer Overpass-Antwort ("out geom"),
damit tools/stadt-osm.mjs und tools/london-gesamt-prep.py sie ohne Änderung lesen. Weg für Orte, für die Overpass nicht erreichbar ist.
  python3 tools/overture-osm.py <ordner> <ausgabe.json> <süd> <west> <nord> <ost> [ausgabe z. B. 2026-12-16.0]
Im <ordner> liegen danach die Rohdaten (*.parquet); was dort schon liegt, wird nicht neu geladen.
Quellen: Overture Maps Foundation. Häuser, Straßen, Bäume, Wasser: © OpenStreetMap-Mitwirkende, ODbL 1.0 (einzelne Häuser Microsoft ML Buildings, ODbL,
und Instituto Geográfico Nacional, CC BY 4.0). Läden und Cafés: nur die Art, keine Namen, CDLA-Permissive 2.0.
Braucht pyarrow, fsspec, aiohttp, requests, shapely (nur beim Bauen, nicht in der App)."""
import json, os, re, sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import fsspec, requests, shapely
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq
from shapely import wkb
from shapely.ops import unary_union

ORDNER, OUT = sys.argv[1:3]; S, W, N, E = map(float, sys.argv[3:7]); STAND = sys.argv[7] if len(sys.argv) > 7 else "2026-12-16.0"
BASIS = "https://overturemaps-us-west-2.s3.amazonaws.com/"; os.makedirs(ORDNER, exist_ok=True); web = fsspec.filesystem("https")

def dateien(prefix):
    liste, weiter = [], None
    while True:
        x = requests.get(BASIS, params={"list-type": 2, "prefix": prefix, **({"continuation-token": weiter} if weiter else {})}, timeout=60).text
        liste += [(k, int(g)) for k, g in re.findall(r"<Key>([^<]*parquet)</Key>.*?<Size>(\d+)", x)]
        m = re.search(r"<NextContinuationToken>([^<]*)", x)
        if not m: return liste
        weiter = m[1]

def ausschnitt(datei):
    """nur die Zeilenblöcke laden, deren Rahmen (Statistik im Dateikopf) den Ausschnitt berührt"""
    f = pq.ParquetFile(web.open(BASIS + datei[0], size=datei[1], block_size=2 ** 20, cache_type="readahead")); md = f.metadata
    sp = {md.schema.column(i).path: i for i in range(md.num_columns)}; bloecke = []
    for r in range(md.num_row_groups):
        st = lambda c: md.row_group(r).column(sp["bbox." + c]).statistics
        if st("xmin").min <= E and st("xmax").max >= W and st("ymin").min <= N and st("ymax").max >= S: bloecke.append(r)
    if not bloecke: return None
    t = f.read_row_groups(bloecke); c = lambda n: pc.struct_field(t["bbox"], n)
    return t.filter(pc.and_(pc.and_(pc.less_equal(c("xmin"), E), pc.greater_equal(c("xmax"), W)), pc.and_(pc.less_equal(c("ymin"), N), pc.greater_equal(c("ymax"), S))))

def lade(thema, art):
    ziel = os.path.join(ORDNER, art + ".parquet")
    if not os.path.exists(ziel):
        with ThreadPoolExecutor(16) as ex: teile = [t for t in ex.map(ausschnitt, dateien(f"release/{STAND}/theme={thema}/type={art}/")) if t is not None and len(t)]
        pq.write_table(pa.concat_tables(teile, promote_options="default"), ziel)
    return pq.read_table(ziel).to_pylist()

elemente = []; nr = 0
G = lambda ring: [{"lat": round(y, 7), "lon": round(x, 7)} for x, y, *_ in ring.coords]
def dazu(geom, tags):
    global nr
    tags = {k: v for k, v in tags.items() if v not in (None, "", False)}
    if geom.geom_type.startswith("Multi") or geom.geom_type == "GeometryCollection":
        for g in geom.geoms: dazu(g, tags)
        return
    nr += 1
    if geom.geom_type == "Point": elemente.append({"type": "node", "id": nr, "lat": geom.y, "lon": geom.x, "tags": tags})
    elif geom.geom_type == "LineString": elemente.append({"type": "way", "id": nr, "tags": tags, "geometry": G(geom)})
    elif geom.geom_type == "Polygon" and not geom.is_empty:
        if not geom.interiors: elemente.append({"type": "way", "id": nr, "tags": tags, "geometry": G(geom.exterior)})
        else: elemente.append({"type": "relation", "id": nr, "tags": tags, "members": [{"type": "way", "ref": 0, "role": "outer", "geometry": G(geom.exterior)}] + [{"type": "way", "ref": 0, "role": "inner", "geometry": G(r)} for r in geom.interiors]})
name = lambda x: (x["names"] or {}).get("primary")
geo = lambda x: wkb.loads(x["geometry"])

# ---------- Häuser: Der Umriss folgt dem hohen Teil (im Eixample sind die Höfe nur ein Geschoss hoch überbaut) ----------
teile = defaultdict(list)
for t in lade("buildings", "building_part"):
    h = t["height"] or (t["num_floors"] or 0) * 3.1
    if h > 0 and not t["is_underground"]: teile[t["building_id"]].append((h, t["num_floors"], geo(t)))
haeuser = []
for b in lade("buildings", "building"):
    if b["is_underground"]: continue
    g = geo(b); h, st = b["height"], b["num_floors"]; ps = teile.get(b["id"], [])
    if ps:
        gesamt = sum(p[2].area for p in ps); hoechst = 0
        for ph in sorted({p[0] for p in ps}, reverse=True):                       # höchste Höhe, die mindestens ein Viertel der Fläche erreicht (kleine Türme zählen nicht)
            if sum(p[2].area for p in ps if p[0] >= ph) >= .25 * gesamt: hoechst = ph; break
        hoch = [p for p in ps if p[0] >= .55 * hoechst]
        if hoechst and sum(p[2].area for p in hoch) < .92 * gesamt and gesamt > .7 * g.area:
            u = unary_union([p[2].buffer(2e-6, join_style="mitre") for p in hoch]).buffer(-2e-6, join_style="mitre")
            if u.geom_type == "MultiPolygon": u = max(u.geoms, key=lambda q: q.area)
            if u.geom_type == "Polygon" and u.area > .25 * g.area: g = u
        if hoechst: h, st = None, None; h = hoechst + .8
    haeuser.append([g, h if h else st * 3.1 + .8 if st else None, b])
bekannt = [x for x in haeuser if x[1] and x[1] > 5]; baum = shapely.STRtree([x[0].centroid for x in bekannt])
for x in haeuser:                                                                 # ohne Angabe: mittlere Höhe der Nachbarn (bis etwa 60 m), sonst schätzt die App
    if not x[1] and x[0].area > 6e-9:
        n = sorted(bekannt[i][1] for i in baum.query(x[0].centroid, "dwithin", 6e-4))
        if len(n) > 2: x[1] = n[len(n) // 2]
for g, h, b in haeuser:
    dazu(g, {"building": b["class"] or b["subtype"] or "yes", "height": h and str(round(h, 1)), "name": name(b), "roof:colour": b["roof_color"], "roof:material": b["roof_material"], "min_height": b["min_height"] and str(b["min_height"])})

# ---------- Straßen, Wege, Bahnen ----------
for x in lade("transportation", "segment"):
    g = geo(x); fl = {f for r in x["road_flags"] or [] for f in r["values"] or []} | {f for r in x["rail_flags"] or [] for f in r["values"] or []}
    ebene = [r["value"] for r in x["level_rules"] or []]
    tags = {"name": name(x), "tunnel": "yes" if "is_tunnel" in fl or min(ebene, default=0) < 0 else None, "bridge": "yes" if "is_bridge" in fl else None}
    if x["subtype"] == "road":
        if fl & {"is_abandoned", "is_under_construction", "is_indoor"} or x["class"] in ("unknown", None) or x["subclass"] in ("sidewalk", "crosswalk", "parking_aisle", "driveway", "cycle_crossing"): continue   # Gehwege baut die App selbst neben die Straße
        dazu(g, {**tags, "highway": x["class"] + ("_link" if x["subclass"] == "link" else ""), "width": str(x["width_rules"][0]["value"]) if x["width_rules"] else None})
    elif x["subtype"] == "rail" and x["class"] in ("standard_gauge", "narrow_gauge", "tram"):   # Standseilbahnen ausgelassen: die App kennt nur die vom Montmartre
        dazu(g, {**tags, "railway": "tram" if x["class"] == "tram" else "rail"})

# ---------- Grün, Plätze, Bäume ----------
GRUEN = {"park": ("leisure", "park"), "garden": ("leisure", "garden"), "playground": ("leisure", "playground"), "pitch": ("leisure", "pitch"), "dog_park": ("leisure", "park"), "flowerbed": ("landuse", "grass"),
         "grass": ("landuse", "grass"), "meadow": ("landuse", "meadow"), "village_green": ("landuse", "village_green"), "recreation_ground": ("landuse", "recreation_ground"), "cemetery": ("landuse", "cemetery"), "allotments": ("landuse", "allotments")}
for x in lade("base", "land_use"):
    if x["class"] in GRUEN: k, v = GRUEN[x["class"]]; dazu(geo(x), {k: v, "name": name(x)})
    elif x["class"] in ("pedestrian", "plaza", "traffic_island"): dazu(geo(x), {"area:highway": "pedestrian", "name": name(x)})
for x in lade("base", "land"):
    k = x["class"]
    if k in ("tree", "tree_row"): dazu(geo(x), {"natural": k, "species": dict(x["source_tags"] or []).get("species")})
    elif k in ("wood", "forest", "scrub", "grassland", "shrubbery"): dazu(geo(x), {"landuse": "grass", "natural": "wood"})
    elif k in ("beach", "sand"): dazu(geo(x), {"natural": "beach"})

# ---------- Wasser: Meer und Hafen als Fluss mit festem Wasserspiegel ----------
rahmen = shapely.box(W, S, E, N)
for x in lade("base", "water"):
    g = geo(x)
    if g.geom_type not in ("Polygon", "MultiPolygon") or x["class"] in ("swimming_pool", "drain"): continue
    meer = x["class"] in ("ocean", "sea", "dock")
    dazu(g.intersection(rahmen) if meer else g, {"natural": "water", "water": "dock" if meer else x["class"], "tidal": "yes" if meer else None, "name": name(x)})

# ---------- Straßenmöbel, Mauern, Läden ----------
MOEBEL = {"street_lamp": ("highway", "street_lamp"), "bus_stop": ("highway", "bus_stop"), "bench": ("amenity", "bench"), "drinking_water": ("amenity", "drinking_water"), "fountain": ("amenity", "fountain"),
          "post_box": ("amenity", "post_box"), "subway_station": ("railway", "subway_entrance"), "wall": ("barrier", "wall"), "fence": ("barrier", "fence"), "retaining_wall": ("barrier", "retaining_wall"), "hedge": ("barrier", "hedge"), "handrail": ("barrier", "handrail")}
for x in lade("base", "infrastructure"):
    if x["class"] not in MOEBEL or (x["level"] or 0) < 0 and x["class"] != "subway_station": continue
    g = geo(x); k, v = MOEBEL[x["class"]]
    if x["class"] in ("bench", "subway_station", "drinking_water", "bus_stop") and g.geom_type != "Point": g = g.centroid
    dazu(g, {k: v, "name": name(x), "height": x["height"] and str(x["height"])})
LADEN = {"restaurant": ("amenity", "restaurant"), "casual_eatery": ("amenity", "restaurant"), "bar": ("amenity", "bar"), "cafe": ("amenity", "cafe"), "coffee_shop": ("amenity", "cafe"), "art_gallery": ("shop", "art"),
         "bakery": ("shop", "bakery"), "food_and_beverage_store": ("shop", "food"), "fashion_and_apparel_store": ("shop", "clothes"), "books_music_and_video_store": ("shop", "books"), "flowers_and_gifts_store": ("shop", "florist"), "pharmacy_and_drug_store": ("shop", "chemist")}
for x in lade("places", "place"):
    genau = (x["taxonomy"] or {}).get("primary") or ""; art = "bakery" if "bakery" in genau or "patisserie" in genau else x["basic_category"]
    if art in LADEN and x["confidence"] > .85: k, v = LADEN[art]; dazu(geo(x), {k: v})
json.dump({"elements": elemente}, open(OUT, "w"), separators=(",", ":"))
print(len(haeuser), "Häuser,", sum(1 for x in haeuser if x[1]), "mit Höhe,", len(elemente), "Elemente →", OUT)
