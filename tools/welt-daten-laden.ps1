# Lädt die Daten für eine Welt auf dem eigenen PC (der Bau-Server darf Overpass und IGN nicht erreichen).
# Aufruf in PowerShell im Ordner, in dem das Skript liegt:  powershell -ExecutionPolicy Bypass -File .\welt-daten-laden.ps1
# Ergebnis: osm-montmartre.json (OSM, ODbL) und hoehe-montmartre.json (IGN RGE ALTI, Licence Ouverte Etalab 2.0)
$ErrorActionPreference = "Stop"
$ua = "Vokabelkasten-Welt/1.0"
# 1) OSM über Overpass
$q = @"
[out:json][timeout:240];
(
  way["building"](48.8790,2.3300,48.8930,2.3560);
  relation["building"](48.8790,2.3300,48.8930,2.3560);
  way["building:part"](48.8790,2.3300,48.8930,2.3560);
  relation["building:part"](48.8790,2.3300,48.8930,2.3560);
  way["highway"](48.8790,2.3300,48.8930,2.3560);
  way["area:highway"](48.8790,2.3300,48.8930,2.3560);
  way["leisure"~"park|garden|playground|pitch"](48.8790,2.3300,48.8930,2.3560);
  way["landuse"~"grass|recreation_ground|village_green|cemetery|allotments|vineyard"](48.8790,2.3300,48.8930,2.3560);
  relation["landuse"~"cemetery"](48.8790,2.3300,48.8930,2.3560);
  way["natural"~"tree_row|scrub|wood"](48.8790,2.3300,48.8930,2.3560);
  way["barrier"](48.8790,2.3300,48.8930,2.3560);
  way["man_made"~"embankment|bridge"](48.8790,2.3300,48.8930,2.3560);
  way["railway"~"funicular|rail|light_rail"](48.8790,2.3300,48.8930,2.3560);
  way["amenity"="fountain"](48.8790,2.3300,48.8930,2.3560);
  node["natural"="tree"](48.8790,2.3300,48.8930,2.3560);
  node["highway"="street_lamp"](48.8790,2.3300,48.8930,2.3560);
  node["amenity"~"cafe|restaurant|bar|bench|fountain|drinking_water"](48.8790,2.3300,48.8930,2.3560);
  node["shop"~"bakery|pastry|butcher|cheese|greengrocer|books|florist|art|confectionery"](48.8790,2.3300,48.8930,2.3560);
);
out geom;
"@
Write-Host "Lade OSM-Daten ..."
try { Invoke-WebRequest -UseBasicParsing -UserAgent $ua -Method Post -Uri "https://overpass-api.de/api/interpreter" -Body @{ data = $q } -OutFile "osm-montmartre.json" }
catch { Write-Host "Zweiter Server ..."; Invoke-WebRequest -UseBasicParsing -UserAgent $ua -Method Post -Uri "https://overpass.kumi.systems/api/interpreter" -Body @{ data = $q } -OutFile "osm-montmartre.json" }
Write-Host ("OSM: {0:N1} MB" -f ((Get-Item "osm-montmartre.json").Length / 1MB))
# 2) Höhen von IGN, Raster 4 m im gleichen Ausschnitt
$s = 48.8790; $n = 48.8930; $w = 2.3300; $e = 2.3560; $step = 4.0
$dLat = $step / 110540; $dLon = $step / (111320 * [Math]::Cos(($s + $n) / 2 * [Math]::PI / 180))
$rows = [int][Math]::Floor(($n - $s) / $dLat) + 1; $cols = [int][Math]::Floor(($e - $w) / $dLon) + 1
Write-Host "Lade Höhen: $rows x $cols Punkte ..."
$z = New-Object System.Collections.Generic.List[double]
$lons = New-Object System.Collections.Generic.List[double]; $lats = New-Object System.Collections.Generic.List[double]
for ($r = 0; $r -lt $rows; $r++) { for ($c = 0; $c -lt $cols; $c++) { $lats.Add([Math]::Round($n - $r * $dLat, 7)); $lons.Add([Math]::Round($w + $c * $dLon, 7)) } }
$inv = [Globalization.CultureInfo]::InvariantCulture
for ($i = 0; $i -lt $lats.Count; $i += 4000) {
  $j = [Math]::Min($i + 3999, $lats.Count - 1)
  $body = @{ lon = (($lons.GetRange($i, $j - $i + 1) | ForEach-Object { $_.ToString($inv) }) -join "|"); lat = (($lats.GetRange($i, $j - $i + 1) | ForEach-Object { $_.ToString($inv) }) -join "|"); resource = "ign_rge_alti_wld"; zonly = "true" } | ConvertTo-Json
  for ($try = 0; $try -lt 4; $try++) { try { $res = Invoke-RestMethod -UserAgent $ua -Method Post -ContentType "application/json" -Uri "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json" -Body $body; break } catch { Start-Sleep -Seconds 3 } }
  $res.elevations | ForEach-Object { $z.Add([double]$_) }
  Write-Host ("  {0} von {1}" -f ($j + 1), $lats.Count)
}
$out = @{ quelle = "IGN RGE ALTI, Licence Ouverte Etalab 2.0"; nord = $n; west = $w; dLat = $dLat; dLon = $dLon; zeilen = $rows; spalten = $cols; z = $z } | ConvertTo-Json -Compress -Depth 3
Set-Content -Path "hoehe-montmartre.json" -Value $out -Encoding UTF8
Write-Host ("Fertig. Bitte osm-montmartre.json und hoehe-montmartre.json in den Chat ziehen.")
