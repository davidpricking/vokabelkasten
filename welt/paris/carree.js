// Louvre, Cour Carrée: die vier Hofseiten aus einem freien 3D-Scan (HoangHiepVu, CC BY 4.0, Quelle in stadt.json; tools/scan-netz/bau.py, Eintrag carree). Flügel, Dächer und Außenseiten baut louvre.js.
// Solange der Scan nicht da ist, stehen dort die gebauten Hofseiten; danach blendet louvre.js sie aus (HOF.scan). x nach Osten, z nach Süden, 0 = Hofmitte, Höhe 0 = Vorplatz der Pyramide.
import { scanbau } from "./scanbau.js";
import { HOF } from "./louvre.js";
export const carree = W => { const { THREE, L, C, glowing, hAt } = W; return { carree(mk) { const g = new THREE.Group(), o = new THREE.Group(); HOF.scan = false; g.add(o); o.position.y = hAt(mk.x - 74 - (mk.ox ?? mk.x), mk.z + 23.2 - (mk.oz ?? mk.z)) - hAt(mk.x, mk.z);
    const st = L("#6A6458"), blei = L("#8C9096"); st.emissive = C("#B09468"); st.emissiveIntensity = 0; glowing.push([st, .12]); st.side = THREE.DoubleSide;
    const M = (geo, m = st, wohin = o) => { const q = new THREE.Mesh(geo, m); q.receiveShadow = true; wohin.add(q); return q; }, K = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const eins = list => { const p = [], n = []; for (const q0 of list) { const q = q0.toNonIndexed(); p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); q0.dispose(); q.dispose(); } return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); };
    // Rohbau hinter dem Scan: schließt Türen und Ritzen; in der Mitte jeder Seite bleibt der Durchgang offen. Seite als Kasten [längs, hoch, tief], tief = Abstand von der Hofmitte
    const mauer = [], dach = [], einfach = [];
    for (const [f, t, oben, m, w] of [[(a, b, c, d, e, h) => K(a, b, c, d, -h, -e), 0, 28.2, -.3, 1.43], [(a, b, c, d, e, h) => K(a, b, c, d, e, h), 0, 28.2, 0, 1.33], [(a, b, c, d, e, h) => K(-h, -e, c, d, a, b), 1, 25, -.65, 1.6], [(a, b, c, d, e, h) => K(e, h, c, d, a, b), 0, 28.2, 1, 1.78]]) {
      mauer.push(f(-63, -11, .3, oben, 62.9, 63.1), f(11, 63, .3, oben, 62.9, 63.1), f(-11, m - w, .3, oben, 61.4, 61.6), f(m + w, 11, .3, oben, 61.4, 61.6), f(m - w, m + w, 7, oben, 61.4, 61.6), f(-11.1, -11, .3, oben, 61.4, 63), f(11, 11.1, .3, oben, 61.4, 63)); if (t) mauer.push(f(-9.6, 9.6, oben, 35.6, 61.8, 62));
      dach.push(f(-63, -11, oben, oben + .1, 61.4, 63.6), f(11, 63, oben, oben + .1, 61.4, 63.6), f(-11, 11, oben, oben + .1, 59.6, 63.6));
      einfach.push(f(-62, -11, .8, oben, 61, 62.6), f(11, 62, .8, oben, 61, 62.6), f(-11, -2.2, .8, oben + 2, 59, 61), f(2.2, 11, .8, oben + 2, 59, 61), f(-2.2, 2.2, 7.2, oben + 3, 59, 61)); if (t) einfach.push(f(-9.5, 9.5, oben, 36, 59.3, 61)); }
    M(eins(mauer)); M(eins(dach), blei);
    const schlicht = new THREE.Group(); M(eins(einfach), L("#CFC2A8"), schlicht); schlicht.traverse(q => { if (q.isMesh) q.userData.netz = q.userData.wand = 1; }); o.add(schlicht);
    // Wasserbecken in der Mitte (Radius 9,4 m nach Luftbild und IGN-Laser), der Rand steht kaum über dem Pflaster
    const grund = hAt(mk.x, mk.z) - (hAt(mk.x - 74 - (mk.ox ?? mk.x), mk.z + 23.2 - (mk.oz ?? mk.z))), rand = L("#CFC6B2"), B = (r, y) => new THREE.Vector2(r, grund + y), becken = new THREE.LatheGeometry([B(8.9, .1), B(8.9, .34), B(9, .4), B(9.5, .4), B(9.6, .33), B(9.6, -.4)], 72);
    M(becken, rand).castShadow = true; M(new THREE.CircleGeometry(8.95, 64).rotateX(-Math.PI / 2).translate(0, grund + .2, 0), new THREE.MeshPhongMaterial({ color: "#A8C6CC", specular: "#DDE9EE", shininess: 90 }));
    Object.defineProperty(o.userData, "site", { get: () => g.userData.site, enumerable: true });
    const nah = scanbau(W)(o, "carree", { schlicht, licht: () => st.emissiveIntensity / .12, nah: 20, weit: 175, hell: [1.27, 1.25, 1.22] });
    g.userData = { ...g.userData, top: 40, tick: (t, nacht, std, kamera) => { HOF.scan = !schlicht.visible; if (kamera) nah(kamera); } };
    return g; } }; };
