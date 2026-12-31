// Arc de Triomphe: der ganze Bau aus einem freien 3D-Scan (HoangHiepVu, CC BY 4.0, Quelle in stadt.json; tools/scan-netz/bau.py), dazu selbst gebaut, was im Scan fehlt: Terrasse, Sockel, Dach, Gitter, Poller, Grab mit Flamme.
// Maße nach dem Scan, auf 44,8 × 22,2 × 49,5 m gebracht. x nach Norden, z zu den Champs-Élysées.
import { scanbau } from "./scanbau.js";
export const triumphbogen = W => { const { THREE, L, C, lvTag, glowing } = W; return { arc() { const g = new THREE.Group(), Y0 = .6, st = L("#D9D2C3"), st2 = L("#C9C2B3"), blei = L("#8F9192"), dark = L("#4B453E");
    for (const m of [st, st2]) { m.emissive = C("#B09468"); m.emissiveIntensity = 0; glowing.push([m, .34]); }          // nachts angestrahlt wie der Scan
    const M = (geo, m = st, wohin = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; wohin.add(o); return o; };
    const K = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), reihe = list => list.map(a => K(...a));
    const eins = list => { const p = [], n = []; for (const q0 of list) { const q = q0.index ? q0.toNonIndexed() : q0; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); q0.dispose(); q.dispose(); } return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); };
    M(K(56, Y0, 34, 0, Y0 / 2, 0), L("#B7AD99")); M(K(57.2, .3, 35.2, 0, .15, 0), L("#A89E8B"));      // Terrasse mit einer Stufe ringsum: So kommt man zu Fuß hinauf und unter den Bogen
    // Baukörper: k = um so viel kleiner als der Scan, damit er dahinter verschwindet. Quer der große Bogen (halbe Weite A), längs der kleine (B)
    const koerper = (wohin, m, X, Z, A, B, SP, SB, ZO = Z, AO = A) => { for (const s of [-1, 1]) { const q = new THREE.Shape(); q.moveTo(-Z, 0); q.lineTo(-B, 0); q.lineTo(-B, SB - Y0); q.absarc(0, SB - Y0, B, Math.PI, 0, true); q.lineTo(B, 0); q.lineTo(Z, 0); q.lineTo(Z, SP - Y0); q.lineTo(-Z, SP - Y0); q.lineTo(-Z, 0);
        M(new THREE.ExtrudeGeometry(q, { depth: X - A, bevelEnabled: false, curveSegments: 12 }).rotateY(Math.PI / 2).translate(s > 0 ? A : -X, Y0, 0), m, wohin); }
      const o = new THREE.Shape(); o.moveTo(-X, SP); o.lineTo(-AO, SP); o.absarc(0, SP, AO, Math.PI, 0, true); o.lineTo(X, SP); o.lineTo(X, 37); o.lineTo(-X, 37); o.lineTo(-X, SP); M(new THREE.ExtrudeGeometry(o, { depth: 2 * ZO, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -ZO), m, wohin); };
    /* dunkel: wo der Scan auf einem Sims eine Lücke hat, sieht man nur Schatten */ koerper(g, L("#6E6350"), 21.8, 10.6, 9.2, 5.45, 22.4, 15.1, 9.9, 8.6);
    M(K(47.6, 1.6, 25, 0, 37.9, 0), st2); M(K(43.6, 9, 21, 0, 41.9, 0), st2);
    M(K(43.8, .9, 21.4, 0, 46.2, 0), blei); M(K(20.6, 1.3, 14, 0, 47.3, 0), st2); M(K(18.4, 1.4, 11.6, 0, 48.6, 0), st);
    // Sockel unter dem Scan (dort standen beim Fotografieren Autos und Zäune): Umriss des Pfeilerfußes in 2 m Höhe
    const fuss = [[6.98, 4.7], [6.98, 10.8], [8.6, 10.8], [8.6, 11.46], [12.58, 11.46], [12.58, 13.17], [18.98, 13.17], [18.98, 11.46], [23.06, 11.46], [23.06, 4.56], [22.1, 4.56], [22.1, 4.02], [10, 4.02], [7.95, 4.02], [7.95, 4.7]], so = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = new THREE.Shape(fuss.map(([x, z]) => new THREE.Vector2(sx * x, -sz * z))); so.push(new THREE.ExtrudeGeometry(q, { depth: 1.38, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, Y0, 0)); }
    const sg = eins(so), sp = sg.attributes.position, sn = sg.attributes.normal, sf = new Float32Array(sp.count * 3); for (let i = 0; i < sp.count; i++) { const innen = Math.abs(sp.getZ(i)) < 5.3 && Math.abs(sn.getX(i)) < .9 && Math.abs(sp.getX(i)) < 22.2 ? .6 : 1; sf[i * 3] = .80 * innen; sf[i * 3 + 1] = .76 * innen; sf[i * 3 + 2] = .68 * innen; }      // im Durchgang dunkler, wie der Stein darüber
    sg.setAttribute("color", new THREE.BufferAttribute(sf, 3)); const sm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: C("#8A7452"), emissiveIntensity: 0 }); glowing.push([sm, .34]); M(sg, sm).userData.netz = 1;
    // einfache Form, bis der Scan geladen ist; Schritte und Wände richten sich nach ihr
    const schlicht = new THREE.Group(); koerper(schlicht, st, 22.4, 11.1, 7.3, 4.22, 22.5, 15); const rand = [];
    for (const s of [-1, 1]) { rand.push([16, 1.1, 23.1, s * 14.85, 21.2, 0], [6.6, 11, 1.8, s * 15.8, 13.5, 11.8], [6.6, 11, 1.8, s * 15.8, 13.5, -11.8]); }
    M(eins(reihe([...rand, [47.6, 1.4, 25, 0, 37.3, 0], [44.6, 8.2, 22, 0, 41.5, 0], [45.2, 1.4, 22.6, 0, 46, 0]])), st2, schlicht); schlicht.traverse(o => { if (o.isMesh) o.userData.netz = o.userData.wand = 1; }); g.add(schlicht);
    // Grab des Unbekannten Soldaten: Platte unter dem großen Bogen, davor die Flamme in ihrer runden Schale
    M(K(2.2, .1, 3.2, 0, Y0 + .05, 5.4), dark); M(K(1.3, .16, 2.2, 0, Y0 + .12, 5.2), L("#6A625A")); M(new THREE.CylinderGeometry(.55, .6, .14, 20).translate(0, Y0 + .16, 6.7), L("#8A6A3A"));
    const feuer = new THREE.MeshLambertMaterial({ color: "#FF9A3C", emissive: C("#FF7A20"), emissiveIntensity: .6 }); glowing.push([feuer, 1]); const fl = [0, 1, 2].map(k => { const f = new THREE.Mesh(new THREE.ConeGeometry(.2 - k * .04, .75 + k * .12, 7).translate(0, .4, 0), feuer); f.position.set((k - 1) * .13, Y0 + .2, 6.7 + (k % 2) * .1); f.userData.netz = f.userData.nurbild = 1; g.add(f); return f; });
    lvTag(g, 2, () => { const stab = []; for (let x = -21; x <= 21; x += .45) for (const z of [-10.5, 10.5]) stab.push([.03, 1.4, .03, x, 47.2, z]); for (let z = -10.5; z <= 10.5; z += .45) for (const x of [-21.2, 21.2]) stab.push([.03, 1.4, .03, x, 47.2, z]); M(eins(reihe(stab)), L("#8C9096"));
      const pol = []; /* vor den Durchgängen bleibt eine Lücke, damit man hindurchgehen kann */ for (let x = -26; x <= 26; x += 2.6) if (Math.abs(x) > 4) for (const s of [-1, 1]) pol.push([.35, 1, .35, x, Y0 + .5, s * 16]); for (let z = -13.4; z <= 13.4; z += 2.6) if (Math.abs(z) > 3) for (const s of [-1, 1]) pol.push([.35, 1, .35, s * 27, Y0 + .5, z]); M(eins(reihe(pol)), L("#E9E3D6")); });
    const nah = scanbau(W)(g, "arc", { schlicht, licht: () => feuer.emissiveIntensity });
    // Menschen: Terrasse und Durchgänge, nicht in den Pfeilern und nicht auf dem Grab
    g.userData = { ...g.userData, top: 50, crowd: { rects: [[-27.3, -16.3, 27.3, 16.3, Y0]], ok: (x, z) => !(Math.abs(x) < 2 && z > 2.8 && z < 8) && (!(Math.abs(x) < 23.6 && Math.abs(z) < 13.6) || Math.abs(x) < 6.4 || Math.abs(z) < 3.5) },
      tick: (t, nacht, std, kamera) => { fl.forEach((f, k) => { f.scale.y = 1 + .22 * Math.sin(t * (7 + k * 2.3) + k); }); if (kamera) nah(kamera); } };
    return g; } }; };
