[out:json][timeout:180];
(
  way["building"](48.8790,2.3300,48.8930,2.3560);
  relation["building"](48.8790,2.3300,48.8930,2.3560);
  way["highway"](48.8790,2.3300,48.8930,2.3560);
  way["leisure"~"park|garden|playground|pitch"](48.8790,2.3300,48.8930,2.3560);
  way["landuse"~"grass|recreation_ground|village_green|cemetery|allotments|vineyard"](48.8790,2.3300,48.8930,2.3560);
  relation["landuse"~"cemetery"](48.8790,2.3300,48.8930,2.3560);
  way["railway"~"funicular|rail|light_rail"](48.8790,2.3300,48.8930,2.3560);
  node["natural"="tree"](48.8790,2.3300,48.8930,2.3560);
  node["highway"="street_lamp"](48.8790,2.3300,48.8930,2.3560);
  node["amenity"~"cafe|restaurant|bar"](48.8790,2.3300,48.8930,2.3560);
  node["shop"~"bakery|pastry|butcher|cheese|greengrocer|books|florist|art|confectionery"](48.8790,2.3300,48.8930,2.3560);
);
out geom;
