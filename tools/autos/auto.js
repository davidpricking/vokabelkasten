const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
const [f,o]=process.argv.slice(2);await p.goto(`http://localhost:8770/auto.html?f=${f}`);await p.waitForFunction('window.OK',null,{timeout:60000});
require('fs').writeFileSync(o,JSON.stringify(await p.evaluate('window.OUT')));await b.close();})();
