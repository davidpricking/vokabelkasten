// Prüft per Strahl, ob eine deckungsgleiche Stelle von außen sichtbar ist (dann flackert sie wirklich)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const hits = JSON.parse(fs.readFileSync(process.argv[2]));
  // Vorab aussortieren (sonst dauert ein großer Bau über zehn Minuten): gleiche Farbe auf gleicher Ebene flackert nicht sichtbar, Unterseiten sieht der Strahl von oben nie
  for (const k in hits) hits[k] = hits[k].filter(h => h[4] > -.95 && (!h[7] || !h[8] || h[7][6] !== h[8][6]));
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('pageerror', e => console.log('PERR', e.message.slice(0, 300)));
  await p.goto('http://localhost:8765/test-welt.html?stadt=' + (process.env.STADT || 'paris') + '&n=' + (process.env.N || 600) + (process.env.TEIL ? '&teil=' + process.env.TEIL : '') + '&u=10' + (process.env.FREI ? '&frei=' + process.env.FREI : ''));
  await p.waitForSelector('.s-skip', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('.s-skip', { force: true }).catch(() => {});
  await p.waitForTimeout(25000);
  const res = await p.evaluate(async (hits) => {
    const THREE = await import('/vendor/three.module.min.js');
    const sc = __w._probe.scene, out = {};
    for (const [name, list] of Object.entries(hits)) {
      const g = sc.children.find(o => o.userData && o.userData.top && 'top' + o.userData.top + '@' + Math.round(o.position.x) + ',' + Math.round(o.position.z) === name); if (!g) continue;
      g.updateMatrixWorld(true); const rc = new THREE.Raycaster(), vis = [];
      for (const h of list) { const P = new THREE.Vector3(h[0], h[1], h[2]).applyMatrix4(g.matrixWorld), N = new THREE.Vector3(h[3], h[4], h[5]).transformDirection(g.matrixWorld);
        let seen = false;
        for (const tilt of [[0, 0, 0], [.4, .3, 0], [-.4, .3, 0], [0, .3, .4], [0, .3, -.4], [0, .6, 0]]) {
          const dir = N.clone().add(new THREE.Vector3(...tilt)).normalize(); if (dir.dot(N) < .3 || dir.y < -.1) continue;
          rc.set(P.clone().addScaledVector(dir, 80), dir.clone().negate()); rc.far = 81; const it = rc.intersectObject(g, true)[0];
          if (it && Math.abs(it.distance - 80) < .03) { seen = true; break; } }
        if (seen) vis.push(h); }
      out[name] = vis; }
    return out; }, hits);
  for (const [k, v0] of Object.entries(res)) { const v = v0.filter(h => !h[7] || !h[8] || h[7][6] !== h[8][6]);   // gleiche Farbe auf gleicher Ebene sieht gleich aus: kein sichtbares Flackern
 const tot = v.reduce((a, h) => a + h[6], 0); console.log(`${k}: ${v.length} sichtbare Flackerstellen, ${tot.toFixed(1)} m²`);
    const seen = new Set(); v.sort((a, b2) => b2[6] - a[6]).forEach(h => { const key = h.slice(0, 3).map(Math.round).join(','); if (seen.has(key) || seen.size > 30) return; seen.add(key); console.log('   ', h[6], 'm² bei', h.slice(0, 3).map(x => x.toFixed(2)).join(' '), 'Normale', h.slice(3, 6).map(x => x.toFixed(2)).join(' '), '\n       A', JSON.stringify(h[7]), '\n       B', JSON.stringify(h[8])); }); }
  fs.writeFileSync(process.argv[2].replace('-hits', '-sicht'), JSON.stringify(res)); await b.close();
})();
