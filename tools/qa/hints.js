const { newPage, begin, IDS } = require('./run.js'); const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = IDS.map((id, ix) => ({ id, ix }));
  async function worker() { const { page } = await newPage(browser); await begin(page);
    for (let j; (j = jobs.shift());) { try {
      const r = await page.evaluate(async ix => { await QA.start(ix); await QA.sleep(1900); const rc = id => { const e = document.getElementById(id); if (!e) return null; const on = e.classList.contains('on') || getComputedStyle(e).opacity > .5; const b = e.getBoundingClientRect(); return on && b.height ? [Math.round(b.top), Math.round(b.bottom)] : null; };
        const h0 = rc('hint'), txt = document.getElementById('hint').textContent.slice(0, 30); await QA.blink(3.5); await QA.sleep(500); const h = rc('hint'), s = rc('said'), c = rc('caption'), eye = document.getElementById('eye') ? document.getElementById('eye').getBoundingClientRect().top : null;
        return { h0, txt, h, s, c, eye, mode: QA.G.mode }; }, j.ix);
      const ov = (a, b) => a && b && a[0] < b[1] - 2 && b[0] < a[1] - 2; let p = [];
      if (!r.h0) p.push('no hint/aim shown at 1.9 s'); if (ov(r.h, r.s)) p.push('hint over said'); if (ov(r.s, r.c)) p.push('said over caption'); if (ov(r.h, r.c)) p.push('hint over caption'); if (r.s && r.s[1] > 600) p.push('said reaches ' + r.s[1]); if (r.h0 && r.h0[1] - r.h0[0] > 170) p.push('hint tall ' + (r.h0[1] - r.h0[0]));
      console.log((p.length ? 'CHECK ' : 'ok    ') + j.id.padEnd(10) + JSON.stringify(r) + ' ' + p.join('; '));
    } catch (e) { console.log('ERR ' + j.id + ' ' + e.message.split('\n')[0]); } }
    await page.close(); }
  await Promise.all([0, 1, 2].map(worker)); await browser.close();
})();
