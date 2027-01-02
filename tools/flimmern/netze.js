// Alle Wahrzeichen einer Stadt bauen und als Dreiecke ausgeben, für tools/flimmern/versatz.py.
// Im Projektordner: python3 -m http.server 8818, dann: node tools/flimmern/netze.js <stadt> <viertel> <ausordner> [port]   (braucht playwright)
// ROH=1: ohne die Verschiebungen aus welt/<stadt>/versatz.js   NUR=a,b: nur diese Bauten   WART=ms: Zeit für nachgeladene Reliefs
const { chromium } = require("playwright"), fs = require("fs");
(async () => {
  const [, , ST, TE, AUS, PO = "8818"] = process.argv; fs.mkdirSync(AUS, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 300, height: 300 } }); p.setDefaultTimeout(170000);
  await p.route("**/welt/stadt.js*", async r => { const a = await r.fetch(), q = "  const markLeer = mk =>"; let t = await a.text(); if (!t.includes(q)) throw Error("Stelle in stadt.js nicht gefunden"); t = t.replace(q, "window.__B = { BUILD, THREE, trenne, mergeStatic };" + q); await r.fulfill({ response: a, body: t }); });
  await p.goto(`http://localhost:${PO}/test-welt.html?stadt=${ST}&teil=${TE}&n=10&u=10&frei=3&jahr=1`); await p.waitForFunction(() => window.__B && window.__w, null, { timeout: 150000 });
  const nur = process.env.NUR?.split(",");
  // nur Bauarten, die in den Vierteln dieser Stadt vorkommen
  const stadt = JSON.parse(fs.readFileSync(`welt/${ST}/stadt.json`)), da = new Set(); for (const f of stadt.teile) for (const l of JSON.parse(fs.readFileSync(`welt/${ST}/${f}`)).landmarks || []) da.add(l.type); JSON.stringify(stadt.marken || {}, (k, v) => (k === "type" && da.add(v), v));
  for (const k of await p.evaluate(() => Object.keys(__B.BUILD))) {
    if (!da.has(k) || nur && !nur.includes(k)) continue;
    const o = await p.evaluate(async ([k, W, roh]) => {
      const T = __B.THREE; let g; try { g = __B.BUILD[k]({ x: 0, z: 0 }); } catch (e) { return "Fehler: " + e.message; } if (!g?.traverse) return "kein Netz";
      if (k !== "funicular") __B.mergeStatic(g); if (!roh) __B.trenne(k, g); const fest = new Map(); g.traverse(o => { if (o.isMesh) fest.set(o, fest.size); });
      await new Promise(f => setTimeout(f, W)); g.updateMatrixWorld(true); const c = new T.PerspectiveCamera(); c.position.set(900, 300, 900); c.updateMatrixWorld(); try { g.userData.tick?.(1e3, 0, 13, c); } catch {} g.updateMatrixWorld(true);
      const M = []; let z = 0; const wurzel = g.matrixWorld.clone().invert();
      g.traverseVisible(o => { if (!o.isMesh || o.userData.nurbild || o.isInstancedMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material, q = o.geometry, P = q?.attributes.position; if (!P || m.transparent && m.opacity < .05 || m.polygonOffset || m.visible === false) return;
        const L = wurzel.clone().multiply(o.matrixWorld), v = new T.Vector3(), X = [], F = [], C = q.attributes.color; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(L); X.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); if (C) F.push(+C.getX(i).toFixed(2), +C.getY(i).toFixed(2), +C.getZ(i).toFixed(2)); else F.push(m.color?.r ?? 1, m.color?.g ?? 1, m.color?.b ?? 1); }
        const I = q.index ? Array.from(q.index.array) : [...Array(P.count).keys()]; z += I.length / 3; M.push({ P: X, C: F, I, nr: fest.get(o) ?? -1, m: m.uuid, L: L.elements.map(x => +x.toFixed(6)), da: o.matrixAutoUpdate && o.parent === g ? 1 : 0 }); });
      return [z, JSON.stringify(M)];
    }, [k, +process.env.WART || 900, !!process.env.ROH]).catch(e => "zu groß: " + e.message.slice(0, 80));
    if (typeof o === "string") { console.log(k, o); continue; } if (!o[0]) continue;
    fs.writeFileSync(`${AUS}/${k}.json`, o[1]); console.log(k, o[0]);
  }
  await b.close();
})().catch(e => { console.log("Abbruch", e.message.slice(0, 300)); process.exit(1); });
