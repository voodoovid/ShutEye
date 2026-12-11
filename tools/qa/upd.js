const { chromium } = require('playwright'); const { execSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const say = (ok, name, d) => console.log((ok ? 'PASS ' : 'FAIL ') + name + (d ? ' : ' + d : ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  let loads = 0; page.on('load', () => loads++);
  const inject = async () => { await page.waitForFunction(() => window.__shuteye); await page.addScriptTag({ path: path.join(__dirname, 'lib.js') }); await page.addScriptTag({ path: path.join(__dirname, 'solvers.js') }); };
  await page.goto('http://localhost:8766/index.html'); await inject(); await page.waitForTimeout(1500);
  const v0 = await page.evaluate(() => ShutEyeUpdate.current); say(!!v0, 'first run records the build', v0);
  // 1. a new build arrives while on the title: reloads by itself
  const bump = () => { fs.appendFileSync('/tmp/site/art.js', '\n// bump ' + Date.now() + '\n'); execSync('node tools/stamp.js', { cwd: '/tmp/site' }); };
  bump(); const l0 = loads; await page.waitForTimeout(19000); say(loads > l0, 'on the title: new build reloads within about 15 s', 'loads ' + l0 + ' -> ' + loads); await inject();
  const v1 = await page.evaluate(() => ShutEyeUpdate.current); say(v1 && v1 !== v0, 'running build id moved on', v0 + ' -> ' + v1);
  // 2. mid-room: waits, shows the menu row, reloads in the dark between rooms, lands on the next room
  await page.tap('#begin'); await page.waitForTimeout(300); await page.tap('#clockin'); await page.waitForTimeout(300);
  await page.evaluate(async () => { await QA.start(5); QA.G.blinks = 42; }); bump(); const l1 = loads; await page.waitForTimeout(19000);
  let s = await page.evaluate(() => { document.getElementById('btnMenu').click(); const o = { ready: ShutEyeUpdate.ready, row: document.getElementById('rowUpdate').style.display, mode: QA.G.mode }; document.querySelector('#menu [data-close]').click(); return o; });
  say(loads === l1 && !!s.ready && s.row !== 'none', 'mid-room: no reload, update row offered in the menu', JSON.stringify(s) + ' loads ' + loads);
  await page.evaluate(async () => { await SOLVE.landing(); }); await page.waitForTimeout(14000); say(loads === l1 + 1, 'reloaded in the dark between rooms', 'loads ' + loads); await inject();
  s = await page.evaluate(() => ({ ix: __shuteye.G.ix, blinks: __shuteye.G.blinks, begin: document.getElementById('begin').textContent, cur: ShutEyeUpdate.current, title: document.getElementById('title').classList.contains('on') }));
  say(s.ix === 6 && s.blinks >= 42 && s.title, 'after the reload: next room, shift totals kept', JSON.stringify(s));
  // 3. back from the background: check runs on return
  bump(); const l2 = loads; await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await page.waitForTimeout(6000); say(loads > l2, 'on return to the app: checks at once and reloads', 'loads ' + l2 + ' -> ' + loads);
  // 4. no reload loop
  const l3 = loads; await page.waitForTimeout(20000); say(loads === l3, 'no reload loop on an unchanged build', 'loads ' + loads);
  console.log(errs.length ? 'ERRORS ' + errs.join('|') : 'no page errors'); await b.close();
})();
