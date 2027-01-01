// Feine Netze aus freien 3D-Scans (tools/scan-netz, Quellen in stadt.json): scans/<name>.glb mit den Stufen l0 (fein), l1, l2, dazu scans/<name>.webp als Farbe.
// Sie werden erst geladen, wenn man nah davorsteht, und lösen dann das leichte Relief ab (statt = Versprechen auf dessen LOD). Geht man weg, kommt das Relief zurück.
let lader; export const ladezeug = () => lader ??= Promise.all([import("../../vendor/GLTFLoader.js"), import("../../vendor/meshopt_decoder.module.js")]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)).catch(e => { lader = null; throw e; });
export const scannetz = W => (g, name, lege, o = {}) => { const { THREE, lite } = W, kopf = new THREE.Group(), u = e => new URL("./scans/" + name + e, import.meta.url).href, r = o.r || 26, ort = new THREE.Vector3(); lege(kopf); g.add(kopf);
  let netz = null, relief = null, laedt = false, zeit = 0; o.statt?.then(l => { relief = l; });
  const lade = () => Promise.all([ladezeug().then(l => l.loadAsync(u(".glb"))), new THREE.TextureLoader().loadAsync(u(".webp"))]).then(([gl, t]) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; W.dispose?.push(t);
    const N = {}; gl.scene.updateMatrixWorld(true); gl.scene.traverse(c => { if (c.isMesh) N[c.material.name] = c; });
    const om = N.l0.material.map; if (om) { t.offset.copy(om.offset); t.repeat.copy(om.repeat); om.dispose(); }     // gepackte Bildlage: Verschiebung und Maß stehen im Platzhalterbild
    const m = new THREE.MeshLambertMaterial({ map: t, emissive: W.C("#FFD9A0"), emissiveMap: t, side: THREE.DoubleSide, emissiveIntensity: relief?.levels[0]?.object.material.emissiveIntensity || 0 }); W.glowing.push([m, o.nacht ?? .34]);
    const mitte = new THREE.Box3().setFromObject(N.l0).getCenter(new THREE.Vector3()), L = new THREE.LOD(); L.position.copy(mitte);
    for (const [n, d] of lite ? [["l1", 0], ["l2", 14]] : [["l0", 0], ["l1", 16]]) { const q = new THREE.Mesh(N[n].geometry, m); q.applyMatrix4(N[n].matrixWorld); q.position.sub(mitte); q.receiveShadow = true; q.userData.netz = q.userData.nurbild = 1; L.addLevel(q, d); }
    kopf.add(L); netz = L; });
  return kamera => { const t = performance.now(); if (t - zeit < 250) return; zeit = t; kopf.getWorldPosition(ort); ort.y += o.hoehe || 0; const d = kamera.position.distanceTo(ort);
    if (d < r && relief && !laedt && !navigator.connection?.saveData) { laedt = true; lade().catch(e => console.warn("Scan " + name, e)); }
    if (netz) { const an = d < r * 1.25; netz.visible = an; if (relief) relief.visible = !an; } }; };
