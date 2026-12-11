#!/usr/bin/env node
/* Sound checks. Nobody here can hear, so this measures instead.
   1. levels: swaps the page's AudioContext for an offline one, plays one thing, renders it and reports RMS and peak in dBFS
      (after the master gain, the duck and the output compressor, so these are the levels the phone is asked to play).
   2. smoke: plays through the title, a day room and a night room in a phone-sized touch browser and checks what sound.js logged.
   Run: node tools/qa/sound.js [levels|smoke|all] [base url]   (serve the repo first: python3 -m http.server 8123) */
'use strict';
const { chromium } = require('playwright');
const what = process.argv[2] || 'all', BASE = process.argv[3] || 'http://localhost:8123/';
const SECS = 24;
const offline = `(() => { const O = window.OfflineAudioContext; window.AudioContext = window.webkitAudioContext = class extends O { constructor() { super(2, 44100 * ${SECS}, 44100); } resume() { return Promise.resolve(); } }; })();`;
const stub = `window.DeviceOrientationEvent = window.DeviceOrientationEvent || function () {}; window.DeviceOrientationEvent.requestPermission = () => Promise.resolve('granted');`;

async function open(browser, off) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(stub); if (off) await page.addInitScript(offline);
  await page.goto(BASE); await page.waitForFunction(() => window.__shuteye && window.__shuteye.room);
  return { page, ctx, errs };
}
// run fn in the page against the offline context, render, and measure [from, to] seconds
async function measure(browser, opts, fn, from, to) {
  const { page, ctx, errs } = await open(browser, true);
  const r = await page.evaluate(async ({ opts, fn, from, to, SECS }) => {
    const S = window.__shuteye; S.G.opts.gentle = !!opts.gentle; if (opts.ix != null) { S.G.ix = opts.ix; S.applySkin(); S.loadRoom(opts.ix); }
    if (opts.noX) window.BlinkSound = null;
    S.Snd.init(); const X = S.Snd.x; if (opts.solo) S.Snd.beds.forEach(b => { b.gain.value = 0; b.gain.setValueAtTime(0, 0); S.Snd.setSkin = () => {}; }); (new Function('S', 'X', fn))(S, X); if (X) X.pump(SECS);
    const buf = await S.Snd.ctx.startRendering(), a = buf.getChannelData(0), b = buf.getChannelData(1), sr = buf.sampleRate;
    let sum = 0, peak = 0, n = 0; for (let i = Math.floor(from * sr); i < Math.min(a.length, to * sr); i++) { const l = a[i], r = b[i]; sum += (l * l + r * r) / 2; peak = Math.max(peak, Math.abs(l), Math.abs(r)); n++; }
    // 'phone': the same after a 300 Hz high-pass, a rough stand-in for a phone speaker, which plays almost nothing below that
    const hp = x => { const w = 2 * Math.PI * 300 / sr, c = Math.cos(w), al = Math.sin(w) / 1.4142, b0 = (1 + c) / 2 / (1 + al), b1 = -(1 + c) / (1 + al), a1 = -2 * c / (1 + al), a2 = (1 - al) / (1 + al); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, s2 = 0, pk = 0, m = 0; for (let i = 0; i < x.length; i++) { const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; if (i >= from * sr && i < to * sr) { s2 += y * y; pk = Math.max(pk, Math.abs(y)); m++; } } return [s2 / m, pk]; };
    const hl = hp(a), hr = hp(b);
    const db = v => v > 0 ? Math.round(200 * Math.log10(v)) / 10 : -Infinity;
    return { rms: db(Math.sqrt(sum / n)), peak: db(peak), prms: db(Math.sqrt((hl[0] + hr[0]) / 2)), ppeak: db(Math.max(hl[1], hr[1])) };
  }, { opts, fn, from, to, SECS });
  await ctx.close(); if (errs.length) r.errs = errs; return r;
}
const row = (name, r) => console.log(name.padEnd(34) + ('rms ' + r.rms).padEnd(12) + ('peak ' + r.peak).padEnd(12) + ('phone rms ' + r.prms).padEnd(18) + 'phone peak ' + r.ppeak + (r.errs ? '  ERRORS ' + r.errs.join(' | ') : ''));

async function solo(browser) {
  const names = await (async () => { const { page, ctx } = await open(browser, false); const n = await page.evaluate(() => window.__shuteye.ROOMS.map((f, i) => [f.name, window.__shuteye.PHASES[i]])); await ctx.close(); return n; })();
  console.log('--- alone, with the old bed switched off (so one sound is not hidden under the bed)');
  const one = [['old slide', 'S.Snd.slide(0,2)', 0, 1], ['old creak', 'S.Snd.creak()', 0, 1], ['old ping', 'S.Snd.ping()', 0, 1], ['old tock', 'S.Snd.tock()', 0, .3], ['old step', 'S.Snd.step()', 0, .2, 1],
    ['fold shut', 'X.fold(true,{n:0})', 0, .3], ['fold open', 'X.fold(false,{n:0})', 0, .3], ['page', 'X.page()', 0, .4], ['step', 'X.step()', 0, .2], ['solved cue', 'X.solved()', 0, 1], ['locked cue', 'X.locked()', 0, .5], ['door shut', 'X.doorShut()', .9, 1.4],
    ['title music', 'X.title(true)', 2, SECS], ['phrase day', 'X.phrase(.035,-1,0)', 0, 8.5], ['end theme', 'X.theme()', 0, SECS]];
  row('old bed day', await measure(browser, { ix: 0, noX: 1 }, '', 4, SECS)); row('old bed night', await measure(browser, { ix: 2, noX: 1 }, '', 4, SECS)); row('old bed day, eyes shut', await measure(browser, { ix: 0, noX: 1 }, 'S.Snd.dark(true)', 4, SECS));
  for (const [n, c, a, b, noX] of one) row(n, await measure(browser, { ix: 0, solo: 1, noX }, c, a, b));
  row('old music box', await measure(browser, { ix: 0, solo: 1, noX: 1 }, 'S.Snd.box(.05,-1)', 0, 7));
  for (const [n, c, a, b] of [['old sting', 'S.Snd.sting()', 0, 1.5], ['slam', 'X.FR.slam(0.05)', 0, 1], ['behind', 'X.FR.behind(0.05)', 0, 1.2], ['heart', 'X.heart()', 1.3, 5]]) row(n + ' (night)', await measure(browser, { ix: 2, solo: 1 }, c, a, b));
  const pick = process.argv[4] ? process.argv[4].split(',').map(Number) : names.map((_, i) => i);
  for (const i of pick) row(String(i).padStart(2) + ' ' + names[i][0] + ' (' + names[i][1] + ') alone', await measure(browser, { ix: i, solo: 1 }, 'X.play(true)', 4, SECS));
}
async function levels(browser) {
  const names = await (async () => { const { page, ctx } = await open(browser, false); const n = await page.evaluate(() => window.__shuteye.ROOMS.map((f, i) => [f.name, window.__shuteye.PHASES[i]])); await ctx.close(); return n; })();
  console.log('--- what was already in the game (the mix Thomas has heard)');
  row('old bed, day (Front Desk)', await measure(browser, { ix: 0, noX: 1 }, '', 4, SECS));
  row('old bed, night (Parlour)', await measure(browser, { ix: 2, noX: 1 }, '', 4, SECS));
  row('old bed, day, eyes shut', await measure(browser, { ix: 0, noX: 1 }, 'S.Snd.dark(true)', 4, SECS));
  row('old music box between rooms', await measure(browser, { ix: 0, noX: 1 }, 'S.Snd.box(.05,-1)', 0, 7));
  for (const [n, c] of [['slide', 'S.Snd.slide(0,2)'], ['creak', 'S.Snd.creak()'], ['ping', 'S.Snd.ping()'], ['rattle', 'S.Snd.rattle()'], ['latch', 'S.Snd.latch(true)'], ['tock', 'S.Snd.tock()'], ['step', 'S.Snd.step()']]) row('old ' + n, await measure(browser, { ix: 0, noX: 1 }, c, 0, 2));
  row('old sting (night)', await measure(browser, { ix: 2, noX: 1 }, 'S.Snd.sting()', 0, 2));
  console.log('--- new: music');
  row('title music', await measure(browser, { ix: 0 }, 'X.title(true)', 2, SECS));
  row('phrase between rooms, day', await measure(browser, { ix: 0 }, 'S.Snd.box(.035,-1)', 0, 8.5));
  row('phrase between rooms, night', await measure(browser, { ix: 2 }, 'S.Snd.box(.035,-1)', 0, 8.5));
  row('end theme', await measure(browser, { ix: 0 }, 'X.theme()', 0, SECS));
  console.log('--- new: foley and cues (day room)');
  for (const [n, c] of [['fold shut', 'X.play(true);X.fold(true,{n:0})'], ['fold open', 'X.fold(false,{n:0})'], ['page', 'X.page()'], ['step', 'X.step()'], ['solved cue + latch', 'S.Snd.latch(true)'], ['locked cue + rattle', 'S.Snd.rattle()'], ['door shut', 'X.doorShut()']]) row(n, await measure(browser, { ix: 0, noX: 0 }, c, 0, 2.5));
  console.log('--- new: frights (night room)');
  for (const [n, c] of [['slam', 'X.FR.slam(0.05)'], ['behind', 'X.FR.behind(0.05)'], ['heart', 'X.heart()'], ['sting + held breath', 'X.play(true);S.Snd.sting()']]) row(n, await measure(browser, { ix: 2 }, c, 0, 6));
  console.log('--- new: room ambience with the old bed under it, eyes open, 4 s to ' + SECS + ' s');
  for (let i = 0; i < names.length; i++) row(String(i).padStart(2) + ' ' + names[i][0] + ' (' + names[i][1] + ')', await measure(browser, { ix: i }, 'X.play(true)', 4, SECS));
}

async function smoke(browser) {
  const { page, ctx, errs } = await open(browser, false); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  await page.locator('#title').tap({ position: { x: 30, y: 30 } }); await page.waitForTimeout(600);
  ok(await page.evaluate(() => !!window.__shuteye.Snd.x && window.__shuteye.Snd.x.log.some(l => l[0] === 'title' && l[1] === 1)), 'title music starts on the first touch of the title screen');
  await page.locator('#begin').tap(); await page.waitForTimeout(400); await page.locator('#clockin').tap(); await page.waitForTimeout(800);
  ok(await page.evaluate(() => window.__shuteye.Snd.x.log.some(l => l[0] === 'title' && l[1] === 0)), 'title music stops when the shift starts');
  ok(await page.evaluate(() => window.__shuteye.Snd.x.scene === 'roomDesk'), 'Front Desk ambience is running');
  ok(await page.evaluate(() => window.__shuteye.Snd.ctx.state === 'running'), 'audio context is running');
  const blink = async (ms) => { await page.evaluate(() => { window.__shuteye.src.key = true; }); await page.waitForTimeout(ms || 1500); await page.evaluate(() => { window.__shuteye.src.key = false; }); await page.waitForTimeout(700); };
  await blink();
  // a night room, frights on: exactly one fright, on its blink
  const night = async (gentle, ix) => { await page.evaluate(({ gentle, ix }) => { const S = window.__shuteye; S.setGentle(gentle, false); S.B.forced = 0; S.G.ix = ix; S.applySkin(); S.loadRoom(ix); S.G.mode = 'play'; S.Snd.x.log.length = 0; }, { gentle, ix }); await page.waitForTimeout(300); for (let i = 0; i < 7; i++) await blink(1300); return page.evaluate(() => window.__shuteye.Snd.x.log.filter(l => l[0] === 'fright').map(l => l[1])); };
  const f2 = await night(false, 2); ok(f2.length === 1 && f2[0] === 'behind', 'Parlour (night): one fright, the one planned (' + f2.join(',') + ')');
  const f8 = await night(false, 8); ok(f8.length === 1 && f8[0] === 'slam', 'Stairwell (night): one fright (' + f8.join(',') + ')');
  const f3 = await night(false, 3); ok(f3.length === 0, 'Dining Room (night): left alone (' + f3.join(',') + ')');
  const g2 = await night(true, 2); ok(g2.length === 0, 'Gentle on: no frights (' + g2.join(',') + ')');
  const d0 = await night(false, 0); ok(d0.length === 0, 'Day room: no frights');
  ok(await page.evaluate(() => window.__shuteye.Snd.ctx.state === 'running'), 'audio context still running');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close(); return bad;
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0;
  if (what === 'solo' || what === 'all') await solo(browser);
  if (what === 'levels' || what === 'all') await levels(browser);
  if (what === 'smoke' || what === 'all') bad = await smoke(browser);
  await browser.close(); process.exit(bad ? 1 : 0);
})();
