// Nimmt einen live gerechneten Film (z. B. beispiele/eselsbruecke.html) bildgenau als MP4 auf, mit der gewählten Stimme.
// Prinzip (aus diagnostic-questions/werkzeuge/szenen/aufnehmen.js): Die Seite zeichnet auf Befehl genau die Zeit t
// (window.FILM.zeichne(t)), Playwright macht ein Bildschirmfoto, das Bild geht per Pipe direkt an ffmpeg. Feste Uhr →
// jede Aufnahme sieht gleich aus, auch wenn der Rechner langsam ist (im Container ohne Grafikkarte ≈ 0,1–0,3 s je Bild).
// Die Stimme wird danach aus den Ansage-Dateien und dem Zeitplan (window.FILM.plan()) mit ffmpeg dazugemischt.
//
//   python3 -m http.server 8777            (im Repo-Ordner, damit three.js, Schriften und Ton geladen werden)
//   node mp4_aufnehmen.js "http://127.0.0.1:8777/film-know-how/beispiele/eselsbruecke.html" ziel.mp4 [--stimme=w] [--fps=30] [--breite=1920] [--dsf=1]
//
// MP4-Dateien NIE ins öffentliche Repo und nie auf GitHub Pages (Davids Regel). Ausgabe nach film-know-how/ausgabe/ (git-ignoriert).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), https = require('https'), http = require('http');
const args = process.argv.slice(2);
const opt = (n, d) => { const a = args.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const [url, ziel] = args.filter(a => !a.startsWith('--'));
if (!url || !ziel) { console.error('Aufruf: node mp4_aufnehmen.js <url> <ziel.mp4> [--stimme=w] [--fps=30] [--breite=1920] [--dsf=1]'); process.exit(2); }
const FPS = +opt('fps', 30), B = +opt('breite', 1920), H = Math.round(B * 9 / 16), DSF = +opt('dsf', 1), STIMME = opt('stimme', '');

function holen(u, datei) {
  return new Promise((ok, nein) => (u.startsWith('https') ? https : http).get(u, r => {
    if (r.statusCode !== 200) return nein(new Error(u + ' ' + r.statusCode));
    r.pipe(fs.createWriteStream(datei)).on('finish', ok);
  }).on('error', nein));
}
function ffmpeg(a) { return new Promise((ok, nein) => spawn('ffmpeg', a, { stdio: 'inherit' }).on('exit', c => c === 0 ? ok() : nein(new Error('ffmpeg ' + c)))); }

(async () => {
  // WebGL ohne Grafikkarte (Container): SwiftShader. Auf einem PC mit Grafikkarte kann man die Argumente weglassen.
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({ viewport: { width: B, height: H }, deviceScaleFactor: DSF });
  p.on('pageerror', e => console.error('Seitenfehler:', e));
  await p.goto(url + (STIMME ? (url.includes('?') ? '&' : '?') + 'stimme=' + STIMME : ''));
  await p.waitForFunction(() => window.FILM && window.FILM.bereit, null, { timeout: 120000 });
  await p.addStyleTag({ content: '#bedienung{display:none!important}' });          // Bedienleiste nicht ins Video
  const dauer = await p.evaluate(() => window.FILM.dauer), plan = await p.evaluate(() => window.FILM.plan());
  const n = Math.ceil(dauer * FPS) + 1, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), bild = path.join(tmp, 'bild.mp4');
  console.log(`Dauer ${dauer.toFixed(2)} s, ${n} Bilder, ${B}×${H}`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-vf', `scale=${B}:${H}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-r', String(FPS), bild], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fertig = new Promise((ok, nein) => ff.on('exit', c => c === 0 ? ok() : nein(new Error('ffmpeg ' + c))));
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await p.evaluate(t => window.FILM.zeichne(t), Math.min(dauer, i / FPS));
    const png = await p.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % FPS === 0) process.stdout.write(`\r${i}/${n} Bilder, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  ff.stdin.end(); await fertig; await browser.close(); console.log();
  // Stimme: jede Ansage an ihre Startzeit verschieben (adelay) und mischen
  const ton = plan.filter(x => x.datei);
  if (!ton.length) { fs.copyFileSync(bild, ziel); console.log('ohne Ton:', ziel); return; }
  const ein = [], filter = [];
  for (let k = 0; k < ton.length; k++) {
    const d = path.join(tmp, `a${k}.mp3`); await holen(ton[k].datei, d); ein.push('-i', d);
    const ms = Math.round(ton[k].ab * 1000); filter.push(`[${k + 1}:a]adelay=${ms}|${ms}[a${k}]`);
  }
  filter.push(ton.map((_, k) => `[a${k}]`).join('') + `amix=inputs=${ton.length}:normalize=0,apad[ton]`);
  await ffmpeg(['-y', '-loglevel', 'error', '-i', bild, ...ein, '-filter_complex', filter.join(';'), '-map', '0:v', '-map', '[ton]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-shortest', '-movflags', '+faststart', ziel]);
  console.log('fertig:', ziel, (fs.statSync(ziel).size / 1e6).toFixed(1), 'MB');
})();
