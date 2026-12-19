const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
const [f,a,t,o]=process.argv.slice(2);await p.goto(`http://localhost:8770/fig.html?f=${f}&a=${encodeURIComponent(a)}&t=${t}`);await p.waitForFunction('window.OK',null,{timeout:60000});
require('fs').writeFileSync(o,JSON.stringify(await p.evaluate('window.OUT')));await b.close();})();
