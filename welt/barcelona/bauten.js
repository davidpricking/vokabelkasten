// Wahrzeichen der Barcelona-Welt. Wird von welt/barcelona.js an makeWorld übergeben: stadt.js ruft bauten(helfer) auf und hängt die Bauarten an BUILD an.
// Achsen wie überall: x nach Osten, z nach Süden, y nach oben; mk.rot dreht das Ganze. Quellen in stadt.json.
export function bauten({ THREE, C, glowing, netz }) {
  const stein = () => { const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(1.25, 1.25, 1.25), vertexColors: true, emissive: C("#FFDFA8"), emissiveIntensity: 0 }); glowing.push([m, .5]);
    // nachts wie von Scheinwerfern angestrahlt: Leuchten mal Steinfarbe und Neigung, sonst wäre der Bau eine einfarbige Fläche
    // Quader: Lagen von 55 cm mit versetzten Stoßfugen, nur auf glattem Stein (Glas, Mosaik und runde Figuren bleiben frei) und nur, solange man sie sehen kann
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOrt, vRicht;").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vOrt = position; vRicht = normal;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOrt, vRicht;").replace("#include <color_fragment>", `#include <color_fragment>
  { vec3 r = normalize(vRicht); float px = max(length(fwidth(vOrt)), 1e-4), steil = 1. - smoothstep(.45, .75, abs(r.y)), glatt = 1. - smoothstep(.7, 1.6, length(fwidth(r)) / px);
    vec2 fa = vColor.gb / max(vColor.r, .01); float st = step(.68, fa.x) * step(fa.x, .97) * step(.34, fa.y) * step(fa.y, .82);
    float lage = floor(vOrt.y / .55), quer = (abs(r.x) > abs(r.z) ? vOrt.z : vOrt.x) / 1.15 + .5 * mod(lage, 2.) + .17 * sin(lage * 7.), block = floor(quer);
    float fy = abs(fract(vOrt.y / .55 + .5) - .5) * .55, fq = abs(fract(quer + .5) - .5) * 1.15, b = max(.016, px * .7), fuge = 1. - smoothstep(b * .5, b, min(fy, fq));
    float w = st * steil * glatt; diffuseColor.rgb *= 1. - w * (.34 * fuge * clamp(.03 / px, 0., 1.) + (.14 * fract(sin(dot(vec2(lage, block), vec2(12.9898, 78.233))) * 43758.5453) - .05) * clamp(.16 / px, 0., 1.)); }`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * (.18 + .82 * pow(abs(normalize(vNormal).z), 1.6));"); };
    m.userData.eigen = "strahler"; return m; };
  const stoff = ({ farbe, form }) => { const m = new THREE.MeshLambertMaterial({ map: farbe, normalMap: form, normalMapType: THREE.ObjectSpaceNormalMap, color: new THREE.Color(1.25, 1.25, 1.25), emissive: C("#FFDFA8"), emissiveIntensity: 0, emissiveMap: farbe }); glowing.push([m, .5]);
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= .18 + .82 * pow(abs(normal.z), 1.6);"); };
    return m; };
  return {
    // ---------- Sagrada Família (Gaudí, ab 1882): Netz aus tools/modelle/sagrada_bau.py, Figuren am Geburtsportal aus einem freien 3D-Scan ----------
    // lokal: +x Geburtsfassade (Carrer de la Marina, Nordosten), −x Passionsfassade, −z Apsis, +z Glorienfassade; mk.rot = 45° wegen des schrägen Straßenrasters
    sagrada() {
      const g = new THREE.Group(), geo = netz("sagrada"); g.userData.top = 172; if (!geo) return g;
      const o = new THREE.Mesh(geo, stein()); o.castShadow = o.receiveShadow = true; o.userData.netz = true; g.add(o);
      // aus der Nähe: Fassadenteile mit Farb- und Formbild statt der groben Dreiecke
      g.userData.fein = { teile: ["portal", "seiten", "gruppen", "passion"], r: 230, netz: o, rumpf: netz.rumpf("sagrada"), stoff };
      return g;
    }
  };
}
