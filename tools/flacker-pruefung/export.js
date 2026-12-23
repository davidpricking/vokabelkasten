// Exportiert die Dreiecke aller Wahrzeichen (lokale Koordinaten) für die Flacker-Prüfung
// Ecken auf 6 Stellen: bei 1 mm Rundung kippt die Ebene schmaler Teile (Fensterholme) weit vom Ursprung um viele cm und die Prüfung meldet falsche Stellen
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('pageerror', e => console.log('PERR', e.message.slice(0, 300)));
  await p.addInitScript(() => { if (location.search.includes('nm=1')) window.__noMerge = true; });
  await p.goto('http://localhost:8765/test-welt.html?stadt=' + (process.env.STADT || 'paris') + '&n=' + (process.env.N || 600) + (process.env.TEIL ? '&teil=' + process.env.TEIL : '') + '&u=10' + (process.env.NM ? '&nm=1' : '') + (process.env.FREI ? '&frei=' + process.env.FREI : ''));
  await p.waitForSelector('.s-skip', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); await p.click('.s-skip', { force: true }).catch(() => {});
  await p.waitForTimeout(25000);
  const out = await p.evaluate(() => {
    const sc = __w._probe.scene, res = {}; const THREE_ = sc.constructor; 
    sc.children.filter(o => o.userData && o.userData.top && o.isGroup !== false && o.children.length).forEach((g, gi) => {
      g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); const tris = []; let src = 0; const info = {};
      const M4 = g.matrixWorld.constructor, V3 = g.position.constructor;
      g.traverse(m => { if (!m.isMesh || !m.geometry?.attributes?.position) return;
        const pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count;
        const base = new M4().multiplyMatrices(inv, m.matrixWorld), cnt = m.isInstancedMesh ? m.count : 1, im = new M4(), mm = new M4(), v = new V3();
        const lv = m.userData.lv ?? m.parent?.userData?.lv ?? 0, mat = (Array.isArray(m.material) ? m.material[0] : m.material).uuid;
        for (let k = 0; k < cnt; k++) { if (m.isInstancedMesh) { m.getMatrixAt(k, im); mm.multiplyMatrices(base, im); } else mm.copy(base); src++; { const bb = (m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox)).clone().applyMatrix4(mm); const c = (Array.isArray(m.material) ? m.material[0] : m.material).color; info[src] = [bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z].map(x => +x.toFixed(2)).concat(c ? '#' + c.getHexString() : ''); }
          for (let t = 0; t < n; t += 3) { const tri = [];
            for (let q = 0; q < 3; q++) { const i = idx ? idx.getX(t + q) : t + q; v.fromBufferAttribute(pos, i).applyMatrix4(mm); tri.push(+v.x.toFixed(6), +v.y.toFixed(6), +v.z.toFixed(6)); }
            tri.push(src, lv); tris.push(tri); } } });
      res['info_top' + g.userData.top + '@' + Math.round(g.position.x) + ',' + Math.round(g.position.z)] = info; res['top' + g.userData.top + '@' + Math.round(g.position.x) + ',' + Math.round(g.position.z)] = tris; });
    return res; });
  for (const [k, v] of Object.entries(out)) console.log(k, v.length);
  fs.writeFileSync(process.argv[2] || 'audit/tris.json', JSON.stringify(out)); await b.close();
})();
