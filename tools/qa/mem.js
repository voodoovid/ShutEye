const { newPage, begin } = require('./run.js'); const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const { page } = await newPage(b); await begin(page);
  const r = await page.evaluate(async () => { const o = [], I = QA.S.renderer.info; const snap = l => o.push(l + ': textures ' + I.memory.textures + ' geometries ' + I.memory.geometries + ' programs ' + (I.programs ? I.programs.length : '?'));
    await QA.start(0); await QA.sleep(400); snap('room 1');
    for (let ix = 1; ix < 49; ix++) { await QA.start(ix); await QA.sleep(250); if (ix % 5 === 4) snap('after room ' + (ix + 1)); }
    for (let k = 0; k < 10; k++) { await QA.start(19); await QA.sleep(200); } snap('after 10 more Passage loads');
    return o; });
  console.log(r.join('\n')); await b.close(); })();
