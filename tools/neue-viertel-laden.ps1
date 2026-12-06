# Lädt die Daten für neue Paris-Viertel (Louvre, Marais, Quartier Latin) auf dem eigenen PC
# (der Bau-Server darf Overpass und IGN nicht erreichen).
# Aufruf in PowerShell im Ordner, in dem das Skript liegt:  powershell -ExecutionPolicy Bypass -File .\neue-viertel-laden.ps1
# Ergebnis: Ordner neue-viertel mit osm-<viertel>.json (OSM, ODbL) und hoehe-<viertel>.json (IGN RGE ALTI, Licence Ouverte Etalab 2.0),
# dazu neue-viertel.zip. Das ZIP bitte in den Chat ziehen. Bricht etwas ab: einfach neu starten, fertige Viertel werden übersprungen.
$ErrorActionPreference = "Stop"
$ua = "Vokabelkasten-Welt/1.0"
$inv = [Globalization.CultureInfo]::InvariantCulture
New-Item -ItemType Directory -Force -Path "neue-viertel" | Out-Null
$viertel = @(
  @{ n = "louvre";  s = 48.8535; w = 2.3240; nn = 48.8690; e = 2.3480 },
  @{ n = "marais";  s = 48.8500; w = 2.3500; nn = 48.8655; e = 2.3740 },
  @{ n = "latin";   s = 48.8380; w = 2.3300; nn = 48.8535; e = 2.3540 }
)
$server = @("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter")
foreach ($v in $viertel) {
  $bb = "{0},{1},{2},{3}" -f $v.s.ToString($inv), $v.w.ToString($inv), $v.nn.ToString($inv), $v.e.ToString($inv)
  $osm = "neue-viertel\osm-$($v.n).json"; $hoe = "neue-viertel\hoehe-$($v.n).json"
  if (-not ((Test-Path $osm) -and (Get-Item $osm).Length -gt 100000)) {
    $q = @"

[out:json][timeout:240];
(
  way["building"]({BB});
  relation["building"]({BB});
  way["building:part"]({BB});
  relation["building:part"]({BB});
  way["highway"]({BB});
  way["area:highway"]({BB});
  way["leisure"~"park|garden|playground|pitch"]({BB});
  way["landuse"~"grass|recreation_ground|village_green|cemetery|allotments|vineyard"]({BB});
  relation["landuse"~"cemetery"]({BB});
  way["natural"~"tree_row|scrub|wood"]({BB});
  way["barrier"]({BB});
  way["man_made"~"embankment|bridge"]({BB});
  way["railway"~"funicular|rail|light_rail"]({BB});
  way["amenity"="fountain"]({BB});
  node["natural"="tree"]({BB});
  node["highway"="street_lamp"]({BB});
  node["amenity"~"cafe|restaurant|bar|bench|fountain|drinking_water"]({BB});
  node["shop"~"bakery|pastry|butcher|cheese|greengrocer|books|florist|art|confectionery"]({BB});
);
out geom;

"@
    $q = $q.Replace("{BB}", $bb)
    $ok = $false
    for ($try = 0; $try -lt 6 -and -not $ok; $try++) {
      $u = $server[$try % $server.Count]
      Write-Host "OSM $($v.n): Versuch $($try + 1) ($u) ..."
      try { Invoke-WebRequest -UseBasicParsing -UserAgent $ua -Method Post -Uri $u -Body @{ data = $q } -TimeoutSec 400 -OutFile $osm; if ((Get-Item $osm).Length -gt 100000) { $ok = $true } } catch { Write-Host "  Fehler, warte 60 s"; Start-Sleep -Seconds 60 }
    }
    if (-not $ok) { Write-Host "OSM $($v.n) ging nicht. Bitte später neu starten."; continue }
    Write-Host ("  OSM $($v.n): {0:N1} MB" -f ((Get-Item $osm).Length / 1MB))
  }
  if (-not (Test-Path $hoe)) {
    $s = $v.s; $n = $v.nn; $w = $v.w; $e = $v.e; $step = 4.0
    $dLat = $step / 110540; $dLon = $step / (111320 * [Math]::Cos(($s + $n) / 2 * [Math]::PI / 180))
    $rows = [int][Math]::Floor(($n - $s) / $dLat) + 1; $cols = [int][Math]::Floor(($e - $w) / $dLon) + 1
    Write-Host "Höhen $($v.n): $rows x $cols Punkte ..."
    $z = New-Object System.Collections.Generic.List[double]
    $lons = New-Object System.Collections.Generic.List[double]; $lats = New-Object System.Collections.Generic.List[double]
    for ($r = 0; $r -lt $rows; $r++) { for ($c = 0; $c -lt $cols; $c++) { $lats.Add([Math]::Round($n - $r * $dLat, 7)); $lons.Add([Math]::Round($w + $c * $dLon, 7)) } }
    for ($i = 0; $i -lt $lats.Count; $i += 4000) {
      $j = [Math]::Min($i + 3999, $lats.Count - 1)
      $body = @{ lon = (($lons.GetRange($i, $j - $i + 1) | ForEach-Object { $_.ToString($inv) }) -join "|"); lat = (($lats.GetRange($i, $j - $i + 1) | ForEach-Object { $_.ToString($inv) }) -join "|"); resource = "ign_rge_alti_wld"; zonly = "true" } | ConvertTo-Json
      $res = $null
      for ($try = 0; $try -lt 6; $try++) { try { $res = Invoke-RestMethod -UserAgent $ua -Method Post -ContentType "application/json" -Uri "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json" -Body $body; break } catch { Start-Sleep -Seconds 5 } }
      if (-not $res) { throw "IGN antwortet nicht. Bitte später neu starten." }
      $res.elevations | ForEach-Object { $z.Add([double]$_) }
      Write-Host ("  {0} von {1}" -f ($j + 1), $lats.Count)
    }
    $out = @{ quelle = "IGN RGE ALTI, Licence Ouverte Etalab 2.0"; nord = $n; west = $w; dLat = $dLat; dLon = $dLon; zeilen = $rows; spalten = $cols; z = $z } | ConvertTo-Json -Compress -Depth 3
    Set-Content -Path $hoe -Value $out -Encoding UTF8
  }
}
if (Test-Path "neue-viertel.zip") { Remove-Item "neue-viertel.zip" }
Compress-Archive -Path "neue-viertel\*" -DestinationPath "neue-viertel.zip"
Write-Host ("Fertig: neue-viertel.zip ({0:N1} MB). Bitte in den Chat ziehen." -f ((Get-Item "neue-viertel.zip").Length / 1MB))
