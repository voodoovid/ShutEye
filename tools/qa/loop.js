const { newPage, begin } = require('./run.js'); const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const { page, errs } = await newPage(b); await begin(page);
  await page.addStyleTag({ content: '#hint,#said,#caption,#reticle{display:none!important}' });
  const views = []; [4.2, 1.5, -1.5].forEach(z => views.push([0, z, 0])); [-4, 0, 3].forEach(z => views.push([0, z, Math.PI])); [3.4, 1.4, -.5, -2.4, -3.6].forEach(z => { views.push([0, z, Math.PI / 2]); views.push([0, z, -Math.PI / 2]); });
  for (let an = -1; an < 18; an++) {
    await page.evaluate(async an => { await QA.start(19, { loop: { n: 1, an, used: [], told: true, a: true } }); }, an); await page.waitForTimeout(700);
    for (let v = 0; v < views.length; v++) { await page.evaluate(async q => { QA.G.x = q[0]; QA.G.z = q[1]; QA.G.yaw = q[2]; QA.G.pitch = 0; await QA.frames(3); }, views[v]); await page.screenshot({ path: `loop/a${an}_v${v}.png`, clip: { x: 0, y: 0, width: 390, height: 700 } }); }
  }
  // twelve doors: open every door, take the moth
  const t = await page.evaluate(async () => { await QA.start(20); const o = []; QA.G.moths = {}; for (let k = 1; k <= 12; k++) { await QA.use('d' + k); await QA.sleep(250); const c1 = document.getElementById('caption').textContent; await QA.use('d' + k); await QA.sleep(150); o.push(k + ': ' + c1.slice(0, 34) + ' | ' + document.getElementById('caption').textContent.slice(0, 34)); } o.push('moth ' + JSON.stringify(QA.G.moths) + ' opened ' + QA.S.room.opened + ' log ' + QA.log.join(';')); return o; });
  console.log(t.join('\n')); console.log(errs.length ? 'ERRORS ' + errs.join('|') : 'no errors'); await b.close();
})();
