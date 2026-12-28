// Wahrzeichen der Barcelona-Welt. Wird von welt/barcelona.js an makeWorld übergeben: stadt.js ruft bauten(helfer) auf und hängt die Bauarten an BUILD an.
// Achsen wie überall: x nach Osten, z nach Süden, y nach oben; mk.rot dreht das Ganze. Quellen in stadt.json.
export function bauten({ THREE, C, glowing, netz }) {
  const stein = () => { const m = new THREE.MeshLambertMaterial({ color: "#FFFFFF", vertexColors: true, emissive: C("#FFDFA8"), emissiveIntensity: 0 }); glowing.push([m, .5]);
    // nachts wie von Scheinwerfern angestrahlt: Leuchten mal Steinfarbe und Neigung, sonst wäre der Bau eine einfarbige Fläche
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * (.18 + .82 * pow(abs(normalize(vNormal).z), 1.6));"); };
    return m; };
  return {
    // ---------- Sagrada Família (Gaudí, ab 1882): fertiges Netz aus einem freien CAD-Modell, gefärbt mit tools/modelle/sagrada.py ----------
    // lokal: +x Geburtsfassade (Carrer de la Marina, Nordosten), −x Passionsfassade, −z Apsis, +z Glorienfassade; mk.rot = 45° wegen des schrägen Straßenrasters
    sagrada() {
      const g = new THREE.Group(), geo = netz("sagrada"); g.userData.top = 172; if (!geo) return g;
      const o = new THREE.Mesh(geo, stein()); o.castShadow = o.receiveShadow = true; o.userData.netz = true; g.add(o); return g;
    }
  };
}
