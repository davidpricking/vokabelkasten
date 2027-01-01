// „La France victorieuse“ (Antoine-François Gérard, 1809): geflügelte Kriegerin auf einem hohen Steinsockel mit Tür neben dem Arc du Carrousel. Ganz aus einem freien 3D-Scan (Dystopia, CC BY 4.0, Quelle in stadt.json; tools/scan-netz/bau.py, Eintrag victorieuse).
// z = Blickrichtung (zum Louvre; am Schatten im IGN-Luftbild bestimmt). Ihr Gegenstück „L'Histoire“ im Süden gibt es nicht als freien Scan, darum fehlt es, statt eine fremde Figur hinzustellen.
import { scanbau } from "./scanbau.js";
export const siegerin = W => { const { THREE, L } = W; return { victorieuse() { const g = new THREE.Group(), o = new THREE.Group(), schlicht = new THREE.Group(), st = L("#B4A893"); let nachts = 0; W.glowing.push([st, 0]);
    const kasten = (b, h, t, y, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(b, h, t).translate(0, y + h / 2, z), st); q.castShadow = q.receiveShadow = true; q.userData.netz = q.userData.wand = 1; schlicht.add(q); };
    kasten(2.46, .75, 3.42, -.1); kasten(2, 2.9, 3, .65); kasten(2.44, .4, 3.42, 3.5); kasten(1.6, .35, 2.5, 3.9); kasten(1.3, 1.5, 1.6, 4.25, .1); kasten(.8, 1.7, .7, 5.75, -.2); g.add(o); o.add(schlicht);
    Object.defineProperty(o.userData, "site", { get: () => g.userData.site, enumerable: true }); const nah = scanbau(W)(o, "victorieuse", { schlicht, licht: () => nachts, nacht: .34, nah: 11, weit: 70, hell: [1.3, 1.29, 1.26] });
    g.userData = { ...g.userData, top: 9, crowd: { rects: [[-7, 3, 7, 11, 0]], ok: (x, z) => Math.abs(x) > 2.6 }, tick: (t, nacht, std, kamera) => { nachts = st.emissiveIntensity / .34; if (kamera) nah(kamera); } };
    return g; } }; };
