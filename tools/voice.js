#!/usr/bin/env node
/* Renders every line the House speaks into loud, pre-processed audio, so the game does not depend on the phone's own (quiet) speech voice.
   Needs ffmpeg built with libflite and libmp3lame. Run by hand after changing any spoken line:  node tools/voice.js
   Writes voice/<group>.<hash>.mp3 (one file per room, plus "common") and voice/lines.js (text -> [group, start, seconds]).
   Lines are found in game.js: everything inside a room's R.line, Voice.say('..') literals, BETWEEN, IDLE, forceDark lines, and the calm/dawn word tables.
   A line with no recording falls back to the device voice, so a miss here is quiet, not broken.
   To change the voice, change SYNTH (text file in, wav out) and CHAIN; nothing else knows how the audio was made. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process'), os = require('os');
const root = path.join(__dirname, '..'), src = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const SYNTH = (txt, wav) => ['-f', 'lavfi', '-i', 'flite=textfile=' + txt + ':voice=awb', wav];
const CHAIN = 'asetrate=16000*0.9,aresample=22050,highpass=f=70,equalizer=f=180:t=q:w=1:g=3,equalizer=f=3200:t=q:w=1.5:g=-3,aecho=0.85:0.5:55|110|190:0.28|0.2|0.12,acompressor=threshold=-22dB:ratio=5:attack=5:release=120:makeup=6,loudnorm=I=-12:TP=-1.5:LRA=7,alimiter=limit=0.89';
const RATE = 22050, GAP = .3;

const LIT = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g;
const lits = code => (code.match(LIT) || []).map(l => Function('return ' + l)()).filter(t => t.length > 3 && /[ .?!]/.test(t));
const table = name => { const m = new RegExp('const ' + name + ' = (\\{[\\s\\S]*?\\n  \\});').exec(src); return m ? Function('return ' + m[1])() : {}; };
const CALM = table('CALM_WORDS'), DAWN = table('DAWN_WORDS'), GENTLE = table('DAWN_GENTLE');
const PHASES = Function('return ' + /const PHASES = (\[[^\]]*\])/.exec(src)[1])();
const ROOMS = /const ROOMS = \[([^\]]*)\]/.exec(src)[1].split(',').map(s => s.trim());
// what is actually said for a line, in a given phase (mirrors tr() in game.js)
const said = (t, p) => p === 'night' ? [t] : p === 'dawn' ? [GENTLE[t], DAWN[t] || CALM[t] || t].filter(Boolean) : [CALM[t] || t];
const groups = {};   // group -> ordered unique texts
const add = (g, t) => { (groups[g] || (groups[g] = [])); if (!Object.values(groups).some(L => L.includes(t))) groups[g].push(t); };

const perRoom = [];
ROOMS.forEach((fn, i) => {
  const a = src.indexOf('function ' + fn + '()'), b = src.indexOf('\n  }\n', a), body = src.slice(a, b);
  let found = [];
  const m = /R\.line = [\s\S]*?\n    \};/.exec(body); if (m) found = found.concat(lits(m[0]));
  body.replace(/Voice\.say\(('(?:[^'\\]|\\.)*')\)/g, (_, l) => { found.push(Function('return ' + l)()); });
  perRoom.push([fn, [].concat(...found.map(t => said(t, PHASES[i])))]);
});
const common = [];
// a line spoken in more than one room lives in "common", which is always loaded
perRoom.forEach(([fn, L]) => L.forEach(t => { if (perRoom.filter(q => q[1].includes(t)).length > 1) common.push(t); }));
[/const BETWEEN = \[[\s\S]*?\];/, /const IDLE = \[[^\]]*\];/].forEach(re => { const m = re.exec(src); if (m) common.push(...lits(m[0].replace(/^const \w+ = /, ''))); });
src.replace(/forceDark\([^\n]*?,\s*('(?:[^'\\]|\\.)*')\)/g, (_, l) => { common.push(Function('return ' + l)()); });
common.push('I am the house.');
common.forEach(t => ['day', 'night', 'dawn'].forEach(p => said(t, p).forEach(x => add('common', x))));
perRoom.forEach(([fn, L]) => L.forEach(t => add(fn, t)));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shuteye-voice-')), ff = a => cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(a));
const outDir = path.join(root, 'voice'); fs.mkdirSync(outDir, { recursive: true });
fs.readdirSync(outDir).forEach(f => fs.unlinkSync(path.join(outDir, f)));
const index = { files: {}, lines: {} }; let n = 0, total = 0;
for (const g of Object.keys(groups)) {
  const parts = []; let at = 0;
  groups[g].forEach(text => {
    const txt = path.join(tmp, 'l.txt'), raw = path.join(tmp, 'raw.wav'), wav = path.join(tmp, 'p' + (n++) + '.wav');
    fs.writeFileSync(txt, text.replace(/’/g, "'") + '\n'); ff(SYNTH(txt, raw)); ff(['-i', raw, '-af', CHAIN, '-ar', String(RATE), '-ac', '1', '-c:a', 'pcm_s16le', wav]);
    const dur = (fs.statSync(wav).size - 44) / 2 / RATE; index.lines[text] = [g, +at.toFixed(3), +dur.toFixed(3)]; at += dur + GAP; parts.push(wav);
  });
  const list = path.join(tmp, 'list.txt'), sil = path.join(tmp, 'sil.wav'), all = path.join(tmp, 'all.mp3');
  ff(['-f', 'lavfi', '-i', 'anullsrc=r=' + RATE + ':cl=mono', '-t', String(GAP), '-c:a', 'pcm_s16le', sil]);
  fs.writeFileSync(list, parts.map(p => "file '" + p + "'\nfile '" + sil + "'").join('\n') + '\n');
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-q:a', '6', '-ar', String(RATE), '-ac', '1', all]);
  const buf = fs.readFileSync(all), name = g + '.' + crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8) + '.mp3';
  fs.writeFileSync(path.join(outDir, name), buf); index.files[g] = 'voice/' + name; total += buf.length;
  console.log(g.padEnd(14), String(groups[g].length).padStart(3), 'lines', at.toFixed(0).padStart(4) + ' s', (buf.length / 1024).toFixed(0).padStart(5) + ' KB');
}
fs.writeFileSync(path.join(outDir, 'lines.js'), '/* Written by tools/voice.js. Do not edit by hand. */\nwindow.ShutEyeVoice = ' + JSON.stringify(index) + ';\n');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(n + ' lines, ' + (total / 1048576).toFixed(1) + ' MB');
