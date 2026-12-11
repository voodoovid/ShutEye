// Edge cases, driven with real touch events where it matters.
const { newPage, begin, OUT } = require('./run.js'); const { chromium } = require('playwright');
const out = []; const say = (ok, name, d) => { out.push((ok ? 'PASS ' : 'FAIL ') + name + (d ? ' : ' + d : '')); console.log(out[out.length - 1]); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let { page, errs, ctx } = await newPage(b);
  const st = () => page.evaluate(() => ({ mode: QA.G.mode, phase: QA.B.phase, ix: QA.G.ix, x: QA.G.x, z: QA.G.z, yaw: QA.G.yaw, shut: document.body.classList.contains('shut'), n: QA.S.room.n, blinks: QA.G.blinks, ver: document.getElementById('ver').textContent }));
  // --- title, version, arrays
  let s = await st(); say(/^v\d/.test(s.ver), 'version on title', s.ver);
  const lens = await page.evaluate(() => [QA.S.ROOMS.length, QA.S.ROOM_NAMES.length, QA.S.PHASES.length, QA.S.BETWEEN.length]); say(lens[0] === lens[1] && lens[1] === lens[2] && lens[3] === lens[0] - 1, 'room tables agree', lens.join('/'));
  await page.screenshot({ path: OUT + '/e-title.png' });
  await begin(page); s = await st(); say(s.mode === 'play', 'begin + clock in', s.mode);
  // --- eye button with a real finger: press and hold, then release
  const eye = await page.$eval('#eye', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, vis: getComputedStyle(e).display !== 'none' }; });
  say(eye.vis && eye.w >= 44 && eye.h >= 44, 'eye button present and finger-sized', JSON.stringify(eye));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id == null ? i : p.id })) });
  await touch('touchStart', [eye]); await page.waitForTimeout(1500); s = await st(); say(s.phase === 'shut' && s.shut, 'holding the eye shuts the eyes', s.phase);
  await page.screenshot({ path: OUT + '/e-shut.png' });
  // finger drifts off the button while held: eyes should stay shut
  await touch('touchMove', [{ x: eye.x - 120, y: eye.y - 200 }]); await page.waitForTimeout(500); s = await st(); say(s.phase === 'shut', 'eyes stay shut when the held finger slides off the eye', s.phase);
  await touch('touchEnd', []); await page.waitForTimeout(900); s = await st(); say(s.phase === 'open' && s.n === 1, 'release opens, one blink counted', s.phase + ' n=' + s.n);
  // --- drag to look, hold to walk, with a real finger on the canvas
  let a = await st(); await touch('touchStart', [{ x: 195, y: 400 }]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: 195 + i * 12, y: 400 }]); await page.waitForTimeout(16); } await touch('touchEnd', []); await page.waitForTimeout(200);
  let c = await st(); say(Math.abs(c.yaw - a.yaw) > .3 && Math.abs(c.x - a.x) < .01, 'drag looks, does not walk', 'yaw ' + (c.yaw - a.yaw).toFixed(2));
  a = await st(); await touch('touchStart', [{ x: 195, y: 400 }]); await page.waitForTimeout(1500); await touch('touchEnd', []); await page.waitForTimeout(200); c = await st();
  say(Math.hypot(c.x - a.x, c.z - a.z) > .8, 'hold walks', Math.hypot(c.x - a.x, c.z - a.z).toFixed(2) + ' m');
  // walk held, second finger holds the eye: should blink, and not keep walking afterwards unasked
  await touch('touchStart', [{ x: 195, y: 400, id: 0 }]); await page.waitForTimeout(500); await touch('touchStart', [{ x: 195, y: 400, id: 0 }, { x: eye.x, y: eye.y, id: 1 }]); await page.waitForTimeout(1500); s = await st(); say(s.phase === 'shut', 'eye works while another finger is walking', s.phase);
  await touch('touchEnd', [{ x: 195, y: 400, id: 0 }]); await page.waitForTimeout(300); await touch('touchEnd', []); await page.waitForTimeout(800); s = await st(); say(s.phase === 'open', 'both released: open', s.phase);
  // palm: three fingers on the screen
  await touch('touchStart', [{ x: 100, y: 300, id: 0 }, { x: 200, y: 350, id: 1 }, { x: 300, y: 300, id: 2 }]); await page.waitForTimeout(1500); s = await st(); say(s.phase === 'shut', 'three fingers (palm) shuts the eyes', s.phase); await touch('touchEnd', []); await page.waitForTimeout(900);
  s = await st(); say(s.phase === 'open', 'palm lifted: open', s.phase);
  // --- menu buttons in the dark / while moving
  const hud = await page.evaluate(() => ['btnMenu', 'btnLedger', 'eye'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { id, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }));
  console.log('hud', JSON.stringify(hud));
  await touch('touchStart', [eye]); await page.waitForTimeout(1300); const top = await page.evaluate(h => h.map(q => { const e = document.elementFromPoint(q.x, q.y); return q.id + ':' + (e ? e.id || e.tagName : 'none') + ':' + getComputedStyle(document.getElementById(q.id)).opacity + ':' + getComputedStyle(document.getElementById(q.id)).pointerEvents; }), hud); console.log('in the dark', top.join(' ')); await touch('touchEnd', []); await page.waitForTimeout(900);
  // --- pause menu: open, each option, close
  await page.tap('#btnMenu'); await page.waitForTimeout(200); s = await st(); say(s.mode === 'pause', 'menu pauses', s.mode); await page.screenshot({ path: OUT + '/e-menu.png' });
  const fits = await page.evaluate(() => { const p = document.querySelector('#menu .paper').getBoundingClientRect(), b = document.querySelector('#menu [data-close]').getBoundingClientRect(); return { top: p.top, bottom: p.bottom, btnBottom: b.bottom, h: innerHeight, scroll: document.querySelector('#menu').scrollHeight > document.querySelector('#menu').clientHeight, ov: getComputedStyle(document.querySelector('#menu')).overflowY }; }); say(fits.btnBottom <= fits.h || fits.ov === 'auto' || fits.ov === 'scroll', 'menu fits or scrolls', JSON.stringify(fits));
  // blink must not work while paused
  await page.evaluate(() => { QA.S.src.btn = true; }); await page.waitForTimeout(600); s = await st(); say(s.phase === 'open', 'no blink while paused', s.phase); await page.evaluate(() => { QA.S.src.btn = false; });
  await page.tap('#optSound'); await page.tap('#optSound'); await page.tap('#optSub'); await page.tap('#optSub'); await page.tap('#optVoice');
  await page.tap('#optRooms'); await page.waitForTimeout(200); await page.screenshot({ path: OUT + '/e-rooms.png' });
  const rl = await page.evaluate(() => { const L = document.getElementById('roomList'); return { n: L.children.length, scrolls: L.scrollHeight > L.clientHeight, here: [...L.querySelectorAll('button')].filter(b => b.textContent === 'Here').length }; }); say(rl.n === 30 && rl.here === 1, 'room chooser lists 30, one Here', JSON.stringify(rl));
  await page.evaluate(() => { document.getElementById('roomList').children[27].querySelector('button').scrollIntoView(); }); await page.evaluate(() => document.getElementById('roomList').children[27].querySelector('button').click());
  await page.waitForTimeout(3500); s = await st(); say(s.ix === 27 && s.mode === 'play' && s.phase === 'open', 'chooser goes to room 28', JSON.stringify([s.ix, s.mode, s.phase]));
  // --- save / reload mid-room
  await page.evaluate(() => { QA.G.x = 0; QA.G.z = 3; }); await page.reload(); await page.waitForFunction(() => window.__shuteye);
  s = await page.evaluate(() => ({ ix: __shuteye.G.ix, mode: __shuteye.G.mode, begin: document.getElementById('begin').textContent, title: document.getElementById('title').classList.contains('on') })); say(s.ix === 27 && s.title && /back on shift/i.test(s.begin), 'reload mid-room returns to the same room via the title', JSON.stringify(s));
  await page.close(); await ctx.close();
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no console errors');
  await b.close();
})();
