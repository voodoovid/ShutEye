const { newPage, begin, IDS } = require('./run.js'); const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const { page } = await newPage(browser); await begin(page);
  for (const id of ['kitchen', 'safe', 'prints', 'sizes']) for (const mode of ['wait', 'blink']) {
    const r = await page.evaluate(async ([ix, mode]) => { const $ = i => document.getElementById(i); await QA.start(ix); if (mode === 'wait') $('said').classList.remove('on'); const t0 = performance.now(); if (mode === 'blink') { await QA.sleep(500); await QA.blink(5); }
      const tb = performance.now(); const ok = await QA.until(() => $('hint').classList.contains('on') && /^Aim/.test($('hint').textContent), 40000); const b = $('hint').getBoundingClientRect(), s = $('said').getBoundingClientRect();
      return { aimAfter: ok ? ((performance.now() - tb) / 1000).toFixed(1) : 'never in 40 s', hint: [b.top | 0, b.bottom | 0], saidOn: $('said').classList.contains('on'), said: [s.top | 0, s.bottom | 0] }; }, [IDS.indexOf(id), mode]);
    console.log(id, mode, JSON.stringify(r)); if (mode === 'blink') await page.screenshot({ path: 'out/aim-' + id + '.png' });
  }
  await browser.close();
})();
