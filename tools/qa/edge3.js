const { newPage, begin, OUT } = require('./run.js'); const { chromium } = require('playwright');
const say = (ok, name, d) => console.log((ok ? 'PASS ' : 'FAIL ') + name + (d ? ' : ' + d : ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const { page, errs, ctx } = await newPage(b); await begin(page);
  const P = { width: 390, height: 844 }, L = { width: 844, height: 390 };
  const st = () => page.evaluate(() => ({ mode: QA.G.mode, phase: QA.B.phase, turn: getComputedStyle(document.getElementById('turn')).display, tipOn: document.getElementById('tip').classList.contains('on') && getComputedStyle(document.getElementById('tip')).opacity, pours: QA.S.room.pours || 0, x: QA.G.x, z: QA.G.z }));
  await page.evaluate(() => QA.start(8)); await page.waitForTimeout(500);
  // 1. turned while looking about
  await page.setViewportSize(L); await page.waitForTimeout(400); let s = await st(); say(s.turn === 'flex' && s.mode === 'pause', 'landscape while playing: cover up, play waits', JSON.stringify(s)); await page.screenshot({ path: OUT + '/e-land.png' });
  await page.setViewportSize(P); await page.waitForTimeout(400); s = await st(); say(s.turn === 'none' && s.mode === 'play', 'upright again: cover gone, play resumes', JSON.stringify(s));
  // 2. the screen turns while the eye is held shut and the phone is being leaned (what happened to Thomas)
  const cdp = await ctx.newCDPSession(page); const eye = await page.$eval('#eye', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  await touch('touchStart', [eye]); await page.waitForTimeout(1300); await page.setViewportSize(L); await page.waitForTimeout(500); s = await st();
  say(s.phase === 'shut', 'eye still held after the screen turns', s.phase); say(s.turn === 'none', 'no "turn the phone" cover over the dark while the eye is held', JSON.stringify(s)); await page.screenshot({ path: OUT + '/e-land-shut.png' });
  // finger slides in landscape: still pours
  const e2 = await page.$eval('#eye', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await touch('touchMove', [{ x: eye.x + 30, y: eye.y }]); await touch('touchMove', [{ x: eye.x + 90, y: eye.y }]); await page.waitForTimeout(600); s = await st(); say(s.pours >= 1, 'slide still tips the room after the screen has turned', 'pours ' + s.pours);
  await touch('touchEnd', []); await page.waitForTimeout(900); s = await st(); say(s.phase === 'open' && s.turn === 'flex' && s.mode === 'pause', 'eye released in landscape: cover shows and play waits', JSON.stringify(s));
  await page.setViewportSize(P); await page.waitForTimeout(500); s = await st(); say(s.turn === 'none' && s.mode === 'play', 'upright again after that: play resumes', JSON.stringify(s));
  // 3. menu open, turned, turned back: still paused with the menu
  await page.tap('#btnMenu'); await page.waitForTimeout(200); await page.setViewportSize(L); await page.waitForTimeout(300); await page.setViewportSize(P); await page.waitForTimeout(300); s = await st(); const menuOn = await page.evaluate(() => document.getElementById('menu').classList.contains('on')); say(menuOn && s.mode === 'pause', 'menu survives a turn', JSON.stringify(s)); await page.evaluate(() => document.querySelector('#menu [data-close]').click());
  // 4. iPad-size landscape is allowed (no cover)
  await page.setViewportSize({ width: 1180, height: 820 }); await page.waitForTimeout(400); s = await st(); say(s.turn === 'none' && s.mode === 'play', 'iPad landscape: no cover', JSON.stringify(s)); await page.screenshot({ path: OUT + '/e-ipad-land.png' });
  await page.setViewportSize({ width: 820, height: 1180 }); await page.waitForTimeout(400); await page.screenshot({ path: OUT + '/e-ipad-port.png' });
  await page.setViewportSize({ width: 320, height: 568 }); await page.waitForTimeout(400); await page.screenshot({ path: OUT + '/e-se.png' }); await page.tap('#btnMenu'); await page.waitForTimeout(300); await page.screenshot({ path: OUT + '/e-se-menu.png' });
  const fit = await page.evaluate(() => { const m = document.getElementById('menu'), b = m.querySelector('[data-close]').getBoundingClientRect(); return { btnBottom: b.bottom, h: innerHeight, canScroll: m.scrollHeight > m.clientHeight, ov: getComputedStyle(m).overflowY, paperOv: getComputedStyle(m.querySelector('.paper')).overflowY, paperScroll: m.querySelector('.paper').scrollHeight > m.querySelector('.paper').clientHeight }; }); say(fit.btnBottom <= fit.h || fit.canScroll || fit.paperScroll, 'small phone (320x568): menu close button reachable', JSON.stringify(fit));
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no console errors');
  await b.close();
})();
