/* ShutEye: papercraft art, drawn at load time on 2D canvases. Everything here is original. */
window.Art = (function () {
  'use strict';
  const T = THREE;
  const INK = '#1d1712', BONE = '#e6dcc3', RUST = '#a2472a', GREEN = '#9bb34a', BRASS = '#c39a45', WOOD = '#8a5f3b', WOOD2 = '#6b4a2f';

  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // ---- skins. Every piece is drawn in the eerie (night) palette; the calm (morning) skin recolours it on the way to the paper.
  let SK = 'eerie', FIG = 'torn', WR = 'holes', OPEN = false; // palette, who the tall figure is, how a wrong portrait looks, whether the wallpaper is watching
  const CALM = {
    '#1d1712': '#5a4e48', '#e6dcc3': '#fbf5e6', '#a2472a': '#e09a7c', '#9bb34a': '#9fc4a8', '#c39a45': '#e6c06a', '#8a5f3b': '#d2b089', '#6b4a2f': '#b89470',
    '#cbbd99': '#f3ebd4', '#b9b08e': '#e3ecdd', '#c2ae8e': '#f3e4d8', '#5a3924': '#c3d5bd', '#3d2718': '#a3b99d', '#6a4329': '#d6bb96', '#6f4a2e': '#ecdcbc',
    '#2b221b': '#7d8c9c', '#7d3520': '#e3a48c', '#3b2a1d': '#c9aa84', '#8f3f26': '#9cc0cf', '#7c341e': '#8db4c4', '#4a3320': '#c9aa84', '#3a4032': '#cfe0d8',
    '#231b16': '#7d8c9c', '#cdb892': '#f3d9c0', '#d6caa9': '#f6eed8', '#7f9440': '#9fc4a8', '#6f7f3a': '#a9c8b0', '#7d8f42': '#b6d2bc', '#8a9c4a': '#c2dcc6', '#5d6a30': '#94b49c',
    '#e9bf78': '#f8e0a6', '#b9aa88': '#f1e8d4', '#120e0b': '#75635a', '#4a433c': '#b08d68', '#141a24': '#bfe0f0', '#e9e2c4': '#fff0b0', '#9a6c44': '#e2c7a0',
    '#2a2019': '#f8f2e2', '#d8ccae': '#fbf5e6', '#7a5334': '#d2b089'
  };
  const CALM_RGB = { '162,71,42': ['224,154,124', 1.4], '29,23,18': ['90,78,72', .6], '122,48,26': ['120,165,140', .8], '111,127,58': ['150,190,205', 1.3], '110,44,24': ['232,170,150', 1.4], '20,14,8': ['130,110,90', .7], '15,10,6': ['130,110,90', .6] };
  function C(c) {
    if (SK !== 'calm' || typeof c !== 'string') return c;
    if (c[0] === '#') return CALM[c] || c;
    const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(c); if (!m) return c;
    const k = CALM_RGB[m[1] + ',' + m[2] + ',' + m[3]]; return k ? 'rgba(' + k[0] + ',' + Math.min(1, m[4] * k[1]).toFixed(3) + ')' : c;
  }
  function cv(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), P = CanvasRenderingContext2D.prototype;
    ['fillStyle', 'strokeStyle'].forEach(k => { const d = Object.getOwnPropertyDescriptor(P, k); Object.defineProperty(g, k, { get() { return d.get.call(g); }, set(v) { d.set.call(g, C(v)); } }); });
    return c;
  }
  function tex(c) { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }

  function grain(g, w, h, r, k) {
    const n = Math.floor(w * h / 70 * (k || 1));
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < .5 ? 'rgba(20,14,8,' + (.03 + r() * .07) + ')' : 'rgba(255,246,222,' + (.03 + r() * .06) + ')';
      g.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6);
    }
    g.lineWidth = .7;
    for (let i = 0; i < n / 60; i++) {
      const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() * 12;
      g.strokeStyle = 'rgba(255,246,222,' + (.05 + r() * .08) + ')';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }

  // ---- drawing helpers (units: 100 = full width of the piece)
  function poly(g, pts, fill, lw, stroke) {
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (lw !== 0) { g.strokeStyle = stroke || INK; g.lineWidth = lw || 1.3; g.stroke(); }
  }
  function rect(g, x, y, w, h, fill, lw, stroke) { poly(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, lw, stroke); }
  function circ(g, x, y, r, fill, lw, stroke, ry) {
    g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, 6.2832);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (lw !== 0) { g.strokeStyle = stroke || INK; g.lineWidth = lw || 1.3; g.stroke(); }
  }
  function line(g, x1, y1, x2, y2, lw, stroke) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = stroke || INK; g.lineWidth = lw || 1; g.stroke(); }
  function hatch(g, x, y, w, h, n, r, a) {
    g.save(); g.globalAlpha = a || .3;
    for (let i = 0; i < n; i++) { const px = x + r() * w, py = y + r() * h; line(g, px, py, px + 2.5, py + 4.5, .6); }
    g.restore();
  }
  function hole(g, fn) { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); }
  function torn(pts, r, amp, seg) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), n = Math.max(1, Math.round(L / (seg || 3)));
      for (let k = 0; k < n; k++) {
        const t = k / n, j = (r() - .5) * 2 * amp;
        out.push([a[0] + dx * t - dy / L * j, a[1] + dy * t + dx / L * j]);
      }
    }
    return out;
  }

  // ---- a cut-out: art with a cut paper border, grain, alpha
  function cut(wM, hM, draw, o) {
    o = o || {};
    const pad = o.pad == null ? 5 : o.pad, U = 100, hU = U * hM / wM, cw = U + 2 * pad, ch = hU + 2 * pad;
    const pw = Math.min(512, Math.max(96, Math.round(wM * (o.den || 250) * cw / U))), s = pw / cw, ph = Math.round(ch * s);
    const A = cv(pw, ph), a = A.getContext('2d'); a.scale(s, s); a.translate(pad, pad); a.lineJoin = a.lineCap = 'round';
    const r = rng(o.seed || 7); draw(a, hU, r);
    const F = cv(pw, ph), f = F.getContext('2d');
    if (o.border !== false) {
      const rad = (o.bw || 2.2) * s;
      for (let k = 0; k < 24; k++) { const an = k / 24 * 6.2832; f.drawImage(A, Math.cos(an) * rad, Math.sin(an) * rad); }
      f.globalCompositeOperation = 'source-in'; f.fillStyle = o.borderCol || BONE; f.fillRect(0, 0, pw, ph); f.globalCompositeOperation = 'source-over';
    }
    f.drawImage(A, 0, 0); f.globalCompositeOperation = 'source-atop'; grain(f, pw, ph, r, .8);
    return { tex: tex(F), W: wM * cw / U, H: wM * ch / U, pad: wM * pad / U };
  }

  // ---- surfaces
  function wall(seed, base, stripe) {
    const S = 512, c = cv(S, S), g = c.getContext('2d'), r = rng(seed || 3);
    g.fillStyle = base || '#cbbd99'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 64) { g.fillStyle = stripe || 'rgba(162,71,42,.20)'; g.fillRect(x + 6, 0, 20, S); g.fillStyle = 'rgba(29,23,18,.10)'; g.fillRect(x + 4, 0, 1.5, S); g.fillRect(x + 27, 0, 1.5, S); }
    // motif: a small shut eye, stamped in rust
    g.strokeStyle = 'rgba(122,48,26,.55)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let y = 30, row = 0; y < 330; y += 58, row++) for (let x = 48 + (row % 2) * 32; x < S; x += 64) {
      if (OPEN && (row * 3 + Math.floor(x / 64)) % 7 === 2) { // at dawn a few of them have opened
        g.beginPath(); g.moveTo(x - 11, y + 3); g.quadraticCurveTo(x, y - 7, x + 11, y + 3); g.quadraticCurveTo(x, y + 12, x - 11, y + 3); g.stroke();
        g.fillStyle = 'rgba(122,48,26,.75)'; g.beginPath(); g.arc(x, y + 3, 3.2, 0, 7); g.fill(); continue;
      }
      g.beginPath(); g.moveTo(x - 11, y); g.quadraticCurveTo(x, y + 9, x + 11, y); g.stroke();
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 6, y + 5 - Math.abs(k)); g.lineTo(x + k * 8, y + 10 - Math.abs(k)); g.stroke(); }
    }
    // stains
    if (SK !== 'calm') for (let i = 0; i < 7; i++) { const x = r() * S, y = r() * 330, rr = 30 + r() * 80, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(70,45,20,.16)'); gr.addColorStop(.8, 'rgba(70,45,20,.07)'); gr.addColorStop(1, 'rgba(70,45,20,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // wainscot
    g.fillStyle = '#5a3924'; g.fillRect(0, 340, S, S - 340);
    g.fillStyle = BONE; g.fillRect(0, 334, S, 7); g.fillStyle = 'rgba(29,23,18,.6)'; g.fillRect(0, 341, S, 2);
    g.strokeStyle = 'rgba(29,23,18,.7)'; g.lineWidth = 2.5;
    for (let x = 0; x < S; x += 128) { g.strokeRect(x + 14, 360, 100, 122); g.strokeStyle = 'rgba(230,220,195,.18)'; g.strokeRect(x + 20, 366, 88, 110); g.strokeStyle = 'rgba(29,23,18,.7)'; }
    g.fillStyle = '#3d2718'; g.fillRect(0, S - 18, S, 18);
    // fold line
    g.fillStyle = 'rgba(255,246,222,.22)'; g.fillRect(0, 0, 2, S); g.fillStyle = 'rgba(29,23,18,.22)'; g.fillRect(2, 0, 2, S);
    // a strip of tape
    g.save(); g.translate(300, 8); g.rotate(-.06); g.fillStyle = 'rgba(222,200,130,.55)'; g.fillRect(0, 0, 54, 20); g.restore();
    grain(g, S, S, r, 1.2);
    const t = tex(c); t.wrapS = T.RepeatWrapping; return t;
  }
  function floor(seed) {
    const S = 512, c = cv(S, S), g = c.getContext('2d'), r = rng(seed || 5);
    for (let x = 0; x < S; x += 64) {
      const v = 96 + Math.floor(r() * 26); g.fillStyle = SK === 'calm' ? 'rgb(' + (v + 124) + ',' + (v + 104) + ',' + (v + 72) + ')' : 'rgb(' + (v + 22) + ',' + (v - 8) + ',' + (v - 42) + ')'; g.fillRect(x, 0, 64, S);
      g.fillStyle = 'rgba(29,23,18,.75)'; g.fillRect(x, 0, 2.5, S);
      const yo = r() * S; g.fillRect(x, yo, 64, 2.5); g.fillRect(x, (yo + 256) % S, 64, 2);
      g.fillStyle = 'rgba(29,23,18,.6)'; g.beginPath(); g.arc(x + 10, yo + 9, 2, 0, 7); g.arc(x + 54, yo + 9, 2, 0, 7); g.fill();
      g.strokeStyle = 'rgba(29,23,18,.13)'; g.lineWidth = 1;
      for (let k = 0; k < 9; k++) { const gx = x + 6 + r() * 52, gy = r() * S; g.beginPath(); g.moveTo(gx, gy); g.bezierCurveTo(gx + 4, gy + 30, gx - 4, gy + 60, gx + 2, gy + 90); g.stroke(); }
    }
    grain(g, S, S, r, 1.2);
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function card(col, seed) {
    const S = 128, c = cv(S, S), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, S, S); grain(g, S, S, rng(seed || 9), 1.3);
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function panel() {
    const S = 256, c = cv(S, S), g = c.getContext('2d'), r = rng(21);
    g.fillStyle = '#6a4329'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(29,23,18,.75)'; g.lineWidth = 3; g.strokeRect(18, 22, S - 36, S - 44);
    g.strokeStyle = 'rgba(230,220,195,.2)'; g.strokeRect(26, 30, S - 52, S - 60);
    g.fillStyle = BONE; g.fillRect(0, 0, S, 5); g.fillStyle = '#3d2718'; g.fillRect(0, S - 14, S, 14);
    grain(g, S, S, r, 1.3);
    const t = tex(c); t.wrapS = T.RepeatWrapping; return t;
  }
  // torn edge strip: bone paper with a ragged far side
  function tornEdge() {
    const c = cv(512, 64), g = c.getContext('2d'), r = rng(31);
    g.beginPath(); g.moveTo(0, 64);
    for (let x = 0; x <= 512; x += 6) g.lineTo(x, 8 + r() * 30);
    g.lineTo(512, 64); g.closePath(); g.fillStyle = BONE; g.fill();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(122,90,60,.85)'; g.fillRect(0, 44, 512, 20); grain(g, 512, 64, r, 1.5);
    return tex(c);
  }
  // crease trail left on the floor when something has moved
  function crease() {
    const c = cv(64, 256), g = c.getContext('2d');
    g.setLineDash([18, 9]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,246,222,.5)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(30, 256); g.stroke();
    g.strokeStyle = 'rgba(15,10,6,.6)'; g.beginPath(); g.moveTo(34, 0); g.lineTo(34, 256); g.stroke();
    return tex(c);
  }

  // ---- props
  const key = () => cut(.26, .54, (g) => {
    circ(g, 50, 40, 32, BRASS, 2.4);
    hole(g, () => circ(g, 50, 40, 15, '#000', 0)); circ(g, 50, 40, 15, null, 2);
    rect(g, 43, 70, 14, 124, BRASS, 2.4);
    poly(g, [[57, 150], [84, 150], [84, 164], [72, 164], [72, 172], [84, 172], [84, 190], [57, 190]], BRASS, 2.4);
    line(g, 47, 80, 47, 186, 1, 'rgba(255,246,222,.5)');
  }, { seed: 11, den: 520, bw: 3.5 });

  const chair = () => cut(.62, 1.15, (g, H, r) => {
    rect(g, 14, 2, 8, H - 4, WOOD2); rect(g, 78, 2, 8, H - 4, WOOD2);
    rect(g, 12, 6, 76, 16, WOOD); [32, 46, 60].forEach(x => rect(g, x, 22, 7, 72, WOOD));
    rect(g, 14, 150, 72, 6, WOOD2);
    poly(g, [[8, 95], [92, 95], [98, 113], [2, 113]], '#9a6c44');
    rect(g, 5, 113, 9, H - 115, WOOD); rect(g, 86, 113, 9, H - 115, WOOD);
    hatch(g, 10, 97, 80, 12, 16, r);
  }, { seed: 12 });

  const coatStand = () => cut(.8, 1.95, (g, H, r) => {
    rect(g, 47, 14, 6, H - 26, WOOD2);
    poly(g, [[20, H - 2], [50, H - 16], [80, H - 2], [70, H - 2], [50, H - 9], [30, H - 2]], WOOD2);
    line(g, 50, 34, 28, 26, 3, WOOD2); line(g, 50, 34, 74, 24, 3, WOOD2); line(g, 28, 26, 26, 20, 3, WOOD2); line(g, 74, 24, 77, 18, 3, WOOD2);
    // hat
    circ(g, 50, 13, 22, '#2b221b', 1.3, INK, 5); poly(g, [[36, 12], [38, -1], [62, -1], [64, 12]], '#2b221b'); rect(g, 37, 7, 26, 4, RUST, .8);
    // the coat, which stands a little too much like a person
    poly(g, [[30, 30], [42, 26], [48, 34], [56, 27], [66, 31], [76, 60], [80, 128], [72, 130], [70, 190], [28, 190], [26, 130], [18, 128], [20, 62]], '#7d3520');
    line(g, 48, 34, 47, 190, 1.2); [70, 100, 130].forEach(y => circ(g, 52, y, 1.8, BRASS, .7));
    line(g, 28, 70, 27, 128, 1); line(g, 71, 70, 72, 128, 1);
    hatch(g, 24, 60, 50, 125, 60, r, .25);
  }, { seed: 13 });

  const door = (num) => cut(1.12, 2.22, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#3b2a1d', 1.6);
    rect(g, 8, 8, 84, H - 8, '#8f3f26', 1.6);
    [[16, 18, 30, 62], [54, 18, 30, 62], [16, 92, 30, 86], [54, 92, 30, 86]].forEach(p => { rect(g, p[0], p[1], p[2], p[3], '#7c341e', 1.2); line(g, p[0] + 2, p[1] + 2, p[0] + p[2] - 2, p[1] + 2, .8, 'rgba(255,246,222,.25)'); });
    circ(g, 81, 106, 3.6, BRASS, 1); circ(g, 81, 116, 1.2, INK, 0);
    circ(g, 50, 13, 6, BONE, 1, INK, 4.4);
    g.fillStyle = INK; g.font = '6px Georgia,serif'; g.textAlign = 'center'; g.fillText(String(num || 1), 50, 15.2);
    hatch(g, 10, 10, 80, H - 12, 90, r, .2);
  }, { seed: 14 + (num || 0), pad: 3, bw: 1.6 });

  const portrait = (wrong, seed) => cut(.7, .9, (g, H) => {
    rect(g, 0, 0, 100, H, '#4a3320', 1.6); rect(g, 6, 6, 88, H - 12, BRASS, 1); rect(g, 12, 12, 76, H - 24, '#3a4032', 1.2);
    poly(g, [[18, H - 12], [26, 86], [42, 78], [58, 78], [74, 86], [82, H - 12]], '#231b16', 1.2);
    poly(g, [[44, 78], [50, 90], [56, 78]], BONE, 1);
    circ(g, 50, 56, 17, '#cdb892', 1.3, INK, 22);
    poly(g, [[32, 52], [35, 34], [50, 28], [65, 34], [68, 52], [62, 42], [50, 38], [38, 42]], '#231b16', 1);
    if (SK === 'calm') { g.beginPath(); g.moveTo(45, 69); g.quadraticCurveTo(50, 73, 55, 69); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); } else line(g, 46, 70, 54, 70, 1.2);
    if (wrong && WR === 'asleep') { [43, 57].forEach(x => { g.beginPath(); g.moveTo(x - 4, 55); g.quadraticCurveTo(x, 59, x + 4, 55); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); }); } // dozed off
    else if (wrong) hole(g, () => { circ(g, 43, 56, 4.6, '#000', 0); circ(g, 57, 56, 4.6, '#000', 0); });
    else { circ(g, 43, 56, 1.5, INK, 0); circ(g, 57, 56, 1.5, INK, 0); if (SK === 'calm') { line(g, 39, 50.5, 47, 50, 1); line(g, 53, 50, 61, 50.5, 1); } else { line(g, 39, 51, 47, 52, 1); line(g, 53, 52, 61, 51, 1); } }
  }, { seed: seed || 15, pad: 3, bw: 1.4 });

  // a card stood on the mantel: it looks blank from the front
  const noteCard = () => cut(.3, .2, (g, H) => {
    poly(g, [[4, H - 2], [10, 6], [96, 2], [92, H - 4]], BONE, 1.4);
    for (let y = 16; y < H - 12; y += 9) line(g, 16, y, 86, y - 2, .5, 'rgba(29,23,18,.12)');
    poly(g, [[80, 3], [96, 2], [93, 16]], '#d6caa9', .9);
  }, { seed: 41, den: 520, bw: 2.6 });

  const clock = (h) => cut(.5, .5, (g) => {
    if (h != null) { // a clock whose hour hand can be set
      circ(g, 50, 50, 48, '#4a3320', 1.6); circ(g, 50, 50, 40, BONE, 1.2);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; line(g, 50 + Math.cos(a) * 33, 50 + Math.sin(a) * 33, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, k % 3 ? 1 : 2.2); }
      const a = (h % 12) / 12 * 6.2832 - 1.5708; line(g, 50, 50, 50, 20, 1.8); line(g, 50, 50, 50 + Math.cos(a) * 21, 50 + Math.sin(a) * 21, 3); circ(g, 50, 50, 2.6, RUST, .8); return;
    }
    circ(g, 50, 50, 48, '#4a3320', 1.6); circ(g, 50, 50, 40, BONE, 1.2);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; line(g, 50 + Math.cos(a) * 33, 50 + Math.sin(a) * 33, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, k % 3 ? 1 : 2.2); }
    line(g, 50, 50, 44, 26, 2.6); line(g, 50, 50, 22, 44, 1.8); circ(g, 50, 50, 2.6, RUST, .8);
  }, { seed: 16, pad: 3 });

  const keyBoard = () => cut(1.05, .72, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#5a3924', 1.4); rect(g, 4, 4, 92, H - 8, '#6f4a2e', .9);
    g.fillStyle = BONE; g.font = '5.5px Georgia,serif'; g.textAlign = 'center'; g.fillText('K E Y S', 50, 11);
    let n = 0;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++, n++) {
      const x = 12 + i * 15.2, y = 20 + row * 24;
      circ(g, x, y, 1.6, BRASS, .7);
      if (n === 2) continue; // the empty hook: its key hangs in front, on a thread
      if (r() < .78) { circ(g, x, y + 5, 2.8, null, 1, BRASS); line(g, x, y + 8, x, y + 17, 1.6, BRASS); line(g, x, y + 15, x + 3, y + 15, 1.4, BRASS); }
    }
  }, { seed: 17, pad: 3, bw: 1.2 });

  const deskLamp = () => cut(.46, .56, (g, H) => {
    rect(g, 30, H - 8, 40, 8, BRASS); rect(g, 47, 38, 6, H - 46, BRASS);
    poly(g, [[10, 40], [18, 12], [82, 12], [90, 40]], '#7f9440', 1.5);
    line(g, 20, 18, 80, 18, 1, 'rgba(255,246,222,.5)');
    poly(g, [[14, 40], [86, 40], [82, 45], [18, 45]], '#f6d79a', 1);
  }, { seed: 18, den: 380 });

  const bell = () => cut(.2, .15, (g, H) => { rect(g, 6, H - 12, 88, 12, '#2b221b'); poly(g, [[14, H - 12], [22, 26], [50, 10], [78, 26], [86, H - 12]], BRASS, 2.5); circ(g, 50, 7, 6, BRASS, 2); }, { seed: 19, den: 520, bw: 4 });

  const bills = () => cut(.38, .3, (g, H) => {
    [[8, 16, -.08], [12, 10, .06], [6, 4, -.02]].forEach((p, i) => {
      g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); rect(g, 0, 0, 80, H - 22, i === 2 ? BONE : '#d6caa9', 1);
      if (i === 2) { g.fillStyle = RUST; g.font = 'bold 9px Georgia,serif'; g.fillText(SK === 'calm' ? 'WITH THANKS' : 'PAST DUE', 8, 14); for (let y = 22; y < H - 30; y += 6) line(g, 8, y, 60 + (y % 12), y, .7, 'rgba(29,23,18,.5)'); }
      g.restore();
    });
  }, { seed: 20, den: 420, bw: 1.6 });

  const armchair = () => cut(1.05, 1.2, (g, H, r) => {
    poly(g, [[16, 78], [14, 20], [24, 4], [76, 4], [86, 20], [84, 78]], '#6f7f3a', 1.5);
    for (let x = 24; x < 80; x += 8) line(g, x, 8, x, 74, .8, 'rgba(29,23,18,.28)');
    poly(g, [[2, 46], [18, 44], [20, 96], [2, 96]], '#7d8f42', 1.5); poly(g, [[98, 46], [82, 44], [80, 96], [98, 96]], '#7d8f42', 1.5);
    poly(g, [[18, 70], [82, 70], [84, 88], [16, 88]], '#8a9c4a', 1.4);
    rect(g, 4, 88, 92, 16, '#5d6a30', 1.5);
    rect(g, 8, 104, 8, H - 105, WOOD2); rect(g, 84, 104, 8, H - 105, WOOD2);
    circ(g, 50, 30, 3, RUST, .8); hatch(g, 6, 48, 88, 52, 50, r, .25);
  }, { seed: 22 });

  const floorLamp = () => cut(.56, 1.8, (g, H) => {
    rect(g, 47, 70, 6, H - 80, '#2b221b'); poly(g, [[24, H - 1], [34, H - 11], [66, H - 11], [76, H - 1]], '#2b221b');
    poly(g, [[8, 74], [26, 6], [74, 6], [92, 74]], '#e9bf78', 1.6);
    for (let x = 10; x < 92; x += 6) line(g, x, 74, x, 84, 1.4, RUST);
    line(g, 30, 12, 16, 70, .8, 'rgba(29,23,18,.3)'); line(g, 70, 12, 84, 70, .8, 'rgba(29,23,18,.3)');
  }, { seed: 23 });

  const fireplace = () => cut(1.7, 1.45, (g, H, r) => {
    rect(g, 0, 0, 100, 9, '#3b2a1d', 1.2); rect(g, 4, 9, 92, H - 9, '#b9aa88', 1.2);
    for (let y = 9; y < H; y += 9) { line(g, 4, y, 96, y, .7, 'rgba(29,23,18,.45)'); for (let x = 4 + ((y / 9) % 2) * 8; x < 96; x += 16) line(g, x, y, x, y + 9, .7, 'rgba(29,23,18,.45)'); }
    poly(g, [[24, H], [24, 40], [34, 28], [66, 28], [76, 40], [76, H]], '#120e0b', 1.4);
    poly(g, [[32, H], [38, H - 6], [50, H - 9], [63, H - 5], [68, H]], '#4a433c', .8);
    if (SK === 'calm') { poly(g, [[38, H - 6], [41, H - 20], [45, H - 13], [50, H - 30], [55, H - 14], [59, H - 22], [62, H - 6]], '#f2a25c', .8); poly(g, [[44, H - 7], [47, H - 15], [50, H - 21], [54, H - 13], [56, H - 7]], '#ffe08a', 0); }
    hatch(g, 6, 12, 88, H - 14, 60, r, .2);
  }, { seed: 24, pad: 2, bw: 1 });

  const windowMoon = () => cut(1.15, 1.6, (g, H) => {
    rect(g, 0, 0, 100, H, '#3b2a1d', 1.4); rect(g, 7, 7, 86, H - 14, '#141a24', 1);
    if (SK === 'calm') { circ(g, 64, 36, 13, '#fff0b0', 0); [[30, 60, 9], [39, 57, 11], [49, 61, 8], [66, 96, 8], [75, 93, 10], [84, 97, 7]].forEach(c => circ(g, c[0], c[1], c[2], '#ffffff', 0)); poly(g, [[7, H - 7], [7, 118], [30, 104], [52, 116], [74, 102], [93, 114], [93, H - 7]], '#b9d6b4', .8); }
    else { circ(g, 62, 42, 15, '#e9e2c4', 1); circ(g, 57, 38, 3, 'rgba(29,23,18,.15)', 0); circ(g, 66, 47, 2, 'rgba(29,23,18,.15)', 0); }
    line(g, 50, 7, 50, H - 7, 3, '#3b2a1d'); line(g, 7, H / 2, 93, H / 2, 3, '#3b2a1d');
    poly(g, [[7, 7], [30, 7], [22, 60], [16, H - 7], [7, H - 7]], '#7d3520', 1.2); poly(g, [[93, 7], [70, 7], [78, 60], [84, H - 7], [93, H - 7]], '#7d3520', 1.2);
  }, { seed: 25, pad: 2, bw: 1 });

  const musicTable = () => cut(.62, .98, (g, H) => {
    rect(g, 46, 62, 8, H - 70, WOOD2); poly(g, [[24, H - 1], [50, H - 12], [76, H - 1], [66, H - 1], [50, H - 6], [34, H - 1]], WOOD2);
    circ(g, 50, 60, 46, WOOD, 1.4, INK, 5);
    rect(g, 28, 30, 44, 26, RUST, 1.5); rect(g, 26, 24, 48, 7, '#7d3520', 1.3);
    circ(g, 50, 43, 6, BRASS, 1); line(g, 72, 42, 82, 42, 2, BRASS); line(g, 82, 42, 82, 34, 2, BRASS); circ(g, 82, 32, 2.4, BONE, .8);
  }, { seed: 26 });

  const sconce = () => cut(.3, .46, (g, H) => {
    poly(g, [[36, H - 2], [42, 70], [58, 70], [64, H - 2]], BRASS, 1.6); poly(g, [[14, 70], [28, 10], [72, 10], [86, 70]], '#e9bf78', 1.8);
  }, { seed: 27, den: 420, bw: 3 });

  const rug = () => cut(2.6, 1.7, (g, H) => {
    circ(g, 50, H / 2, 49, '#7d3520', 1, INK, H / 2 - 1); circ(g, 50, H / 2, 41, '#a2472a', .8, BONE, H / 2 - 8);
    circ(g, 50, H / 2, 30, '#6f7f3a', .8, INK, H / 2 - 16); circ(g, 50, H / 2, 16, '#a2472a', .8, BONE, H / 2 - 24);
  }, { seed: 28, pad: 2, bw: 1, den: 150 });

  // The Tenant: torn, not cut, from ruled green ledger paper. No ink outline. Two holes for eyes.
  // The Lodger (calm skin): a tall crane, folded, not torn, from pale patterned paper. One sleepy shut eye.
  const lodger = () => cut(.92, 2.12, (g, H) => {
    const PA = '#fdf9ee', PB = '#e8eef0', PC = '#d9e6ea', LN = '#8a8f9c';
    [[44, 150, 42, 224], [57, 150, 59, 224]].forEach(l => { poly(g, [[l[0] - 1.6, l[1]], [l[0] + 1.6, l[1]], [l[2] + 1.2, l[3]], [l[2] - 1.2, l[3]]], '#e6c06a', .8, LN); poly(g, [[l[2] - 8, l[3] + 4], [l[2], l[3] - 3], [l[2] + 8, l[3] + 4]], '#e6c06a', .8, LN); });
    poly(g, [[70, 118], [96, 150], [72, 152]], PC, 1.1, LN);                                         // tail
    poly(g, [[20, 122], [48, 98], [78, 112], [84, 146], [62, 160], [36, 158]], PA, 1.2, LN);          // body
    poly(g, [[34, 118], [72, 110], [88, 156], [52, 150]], PB, 1.1, LN);                               // folded wing
    line(g, 34, 118, 88, 156, .7, LN); line(g, 52, 150, 72, 110, .7, LN); line(g, 20, 122, 62, 160, .6, 'rgba(138,143,156,.6)');
    poly(g, [[36, 120], [50, 99], [57, 34], [48, 26], [45, 62]], PA, 1.2, LN);                        // neck
    line(g, 50, 99, 51, 30, .6, 'rgba(138,143,156,.7)');
    poly(g, [[48, 26], [52, 9], [62, 17], [57, 34]], PA, 1.2, LN);                                    // head
    poly(g, [[52, 9], [62, 17], [58, 8]], '#e09a7c', .9, LN);                                         // crown
    poly(g, [[49, 13], [26, 27], [50, 23]], '#7d8c9c', .9, LN);                                       // beak
    g.beginPath(); g.moveTo(52, 19); g.quadraticCurveTo(54.5, 22, 57, 19); g.strokeStyle = '#5a4e48'; g.lineWidth = 1; g.stroke();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(120,160,190,.5)';
    for (let y = 104; y < 160; y += 7) for (let x = 22 + (y % 14 ? 3.5 : 0); x < 96; x += 7) { g.beginPath(); g.arc(x, y, .9, 0, 7); g.fill(); }
    g.restore();
  }, { seed: 98, pad: 4, bw: 1.8 });

  const tenantTorn = () => cut(.92, 2.12, (g, H, r) => {
    const body = torn([[27, H], [29, 120], [31, 50], [41, 43], [46, 40], [54, 40], [60, 43], [70, 50], [72, 120], [75, H]], r, 1.3, 3);
    const armL = torn([[31, 50], [22, 56], [15, 124], [11, 158], [13, 178], [15, 160], [17, 181], [19, 160], [21, 178], [23, 156], [26, 120], [30, 70]], r, 1.0, 3);
    const armR = torn([[70, 50], [79, 56], [86, 128], [89, 160], [87, 181], [85, 162], [83, 184], [81, 162], [79, 180], [77, 158], [74, 122], [71, 70]], r, 1.0, 3);
    const head = []; for (let k = 0; k < 30; k++) { const a = k / 30 * 6.2832, j = 1 + (r() - .5) * .12; head.push([51 + Math.cos(a) * 11.5 * j + Math.sin(a) * 1.5, 23 + Math.sin(a) * 16 * j]); }
    const parts = [armL, armR, body, head];
    parts.forEach(p => poly(g, p, '#dfe8b4', 3.2, '#dfe8b4')); // pale torn fibre rim
    parts.forEach(p => poly(g, p, '#8ea343', 0));
    g.save(); g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,24,8,.45)'); g.fillStyle = gr; g.fillRect(0, 0, 100, H);
    for (let y = 6; y < H; y += 6.5) line(g, 0, y, 100, y, .5, 'rgba(60,70,120,.38)');
    line(g, 38, 0, 38, H, .7, 'rgba(162,71,42,.6)');
    g.strokeStyle = 'rgba(29,23,18,.42)'; g.lineWidth = .7;
    for (let y = 58; y < H - 8; y += 6.5) { if (r() < .25) continue; let x = 41; g.beginPath(); g.moveTo(x, y - 1); const end = 48 + r() * 22; while (x < end) { x += 1.5; g.lineTo(x, y - 1 - r() * 2.4); } g.stroke(); }
    g.restore();
    hole(g, () => { circ(g, 46, 21, 2.7, '#000', 0); circ(g, 57, 20, 3.2, '#000', 0, null, 2.6); });
  }, { seed: 99, border: false, pad: 4 });
  const tenant = () => FIG === 'lodger' ? lodger() : tenantTorn();

  // Ledger glyph for the Approach rule: a shut eye, and a thing that has come closer. No words.
  function approachGlyph(c) {
    const g = c.getContext('2d'), W = c.width, s = W / 100; g.scale(s, s); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(8, 30); g.quadraticCurveTo(26, 46, 44, 30); g.stroke();
    [[14, 38, 11, 45], [26, 41, 26, 49], [38, 38, 41, 45]].forEach(l => { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
    g.setLineDash([3, 4]); g.strokeRect(80, 22, 12, 16); g.setLineDash([]);
    g.strokeRect(54, 22, 12, 16);
    g.beginPath(); g.moveTo(78, 30); g.lineTo(69, 30); g.moveTo(73, 26); g.lineTo(69, 30); g.lineTo(73, 34); g.stroke();
  }

  return { setSkin(k, o) { o = o || {}; SK = k === 'calm' ? 'calm' : 'eerie'; FIG = o.fig || (SK === 'calm' ? 'lodger' : 'torn'); WR = o.wrong || (SK === 'calm' ? 'asleep' : 'holes'); OPEN = !!o.open; }, col: C, lodger, rng, wall, floor, card, panel, tornEdge, crease, key, chair, coatStand, door, portrait, clock, keyBoard, deskLamp, bell, bills, armchair, floorLamp, fireplace, windowMoon, musicTable, sconce, rug, tenant, noteCard, approachGlyph, BONE, INK, RUST, GREEN };
})();
