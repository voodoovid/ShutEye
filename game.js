/* ShutEye: Chapter 1, the ground floor. One law: while your eyes are open, nothing moves. */
(function () {
  'use strict';
  const T = THREE, A = window.Art, $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => performance.now() / 1000;
  const VERSION = 'v1.7';   // shown in the game; bump on every release
  const TOUCH = window.matchMedia && matchMedia('(pointer:coarse)').matches;

  // ------------------------------------------------------------------ state
  const G = { ix: 0, wrong: 0, ledger: 0, blinks: 0, caught: 0, elapsed: 0, mode: 'title', hasKey: false,
    yaw: 0, pitch: 0, x: 0, z: 0, walk: null, pending: null, bob: 0, stepAcc: 0, last: null, gaze: null, gazeT: 0,
    opts: { sound: true, sub: true, voice: 'airy', gentle: false }, sensor: false, heard: [] };
  // One shift, three phases: day (calm), night (eerie), dawn (calm again, but not quite right). One entry per room.
  const PHASES = ['day', 'day', 'night', 'night', 'dawn'];
  const phase = () => PHASES[G.ix] || 'day';
  const gentle = () => !!G.opts.gentle;                                   // the Gentle setting softens the frights
  const light = () => phase() !== 'night';                                // daylight look and sound
  const fright = () => phase() !== 'day' && !gentle();                    // stings, creeping, wrong details
  const torn = () => phase() === 'night' || (phase() === 'dawn' && !gentle()); // the tall figure is the Tenant, not the Lodger
  const lookKey = () => phase() + (phase() === 'dawn' && gentle() ? '-gentle' : '');
  const src = { key: false, btn: false, palm: false, face: false };
  const B = { phase: 'open', t: 0, shutT: 0, target: null, stepped: false, spoke: false, creepAt: 7, forced: 0, onDark: null, line: null, caught: false, lineId: null, lineT: 0, heard: null };
  const keys = {};
  let room = null;

  function save() { try { localStorage.setItem('shuteye.v1', JSON.stringify({ v: 2, ix: G.ix, wrong: G.wrong, ledger: G.ledger, blinks: G.blinks, caught: G.caught, elapsed: Math.round(G.elapsed), opts: G.opts })); } catch (e) { } }
  function load() { try { return JSON.parse(localStorage.getItem('shuteye.v1') || 'null'); } catch (e) { return null; } }

  // ------------------------------------------------------------------ how each phase is lit, and what the House says in it
  const DAY = { clear: 0xf3ead8, theme: '#f3ead8', hemi: [0xfff6e6, 0xd9c7ae, .34, 1], spot: [0xfff1d2, .5], pt: .45, glow: 0xfff0c0, glow2: 0xfff0c0, glowK: .5, beyond: 0xfff3d0 };
  const DAWN = Object.assign({}, DAY, { clear: 0xf4e4d8, theme: '#f4e4d8', hemi: [0xffe9de, 0xd2bcae, .27, 1], spot: [0xffe4cc, .5] });
  const SKIN = {
    day: DAY,
    night: { clear: 0x0a0806, theme: '#0e0b09', hemi: [0x8d7c68, 0x2a1c12, 0, 1], spot: [0xffe0ad, 1], pt: 1, glow: 0xb7cc66, glow2: 0x9bb34a, glowK: 1, beyond: 0x000000 },
    dawn: Object.assign({}, DAWN, { glow: 0xb7cc66, glow2: 0x9bb34a, glowK: .8, beyond: 0x0a0806 }), // what is behind the door has not caught up with the morning
    'dawn-gentle': DAWN
  };
  const sk = () => SKIN[lookKey()];
  // The calm House says the same things at the same moments, in a kinder voice. Keyed by the night line.
  const CALM_WORDS = {
    'There you are. Keep them shut a moment. I can only stretch when nobody is watching.': 'Good morning. Keep them closed a moment, and breathe. I like to stretch while you rest.',
    'Take your key and walk your floor. I have bills to send.': 'There is your key. Take your time. Though the afternoons here are short.',
    'Something came closer. Things in this house are fond of attention.': 'Something came closer. Things here lean toward whoever looked at them last.',
    'You are the new caretaker. The last one never learned to blink properly.': 'You are the new caretaker. There is nothing to hurry for. Look, then rest.',
    'Nothing in here ignores a good long look.': 'Choose one thing. Look at it kindly, then close your eyes.',
    'Whatever you saw last misses you the most.': 'Whatever you saw last will come a little nearer.',
    'The House speaks only in the dark. Stay shut to listen.': 'The House speaks only while your eyes are closed. Rest, and listen.',
    'That was the Lodger. After dark it is the Tenant, and it does not nestle.': 'That is the Lodger. It folded itself, years ago, and stayed.',
    'Closer. You asked for that, you know.': 'It came closer. It likes being looked at.',
    'It will want that back.': 'It does not mind. It was keeping the key warm for you.',
    'It cannot move while you stare at it. Nor can I. We have that in common.': 'It only moves while your eyes are closed. So do I. We are both a little shy.',
    'I do not want it to reach you. I only want your rounds done by morning.': 'Leave it a little room. It nestles, and then I have to tidy up.',
    'Closer. It cannot move while you watch it.': 'A little closer. It holds still while you watch.',
    'The key, off its neck. It did not move.': 'The key, from around its neck. It held still for you.',
    'It is standing in the doorway.': 'The Lodger is standing in the doorway.',
    'Locked. The key hangs around its neck.': "Locked. The key hangs around the Lodger's neck.",
    'The Long Hall. The way out is at the far end. It has always been at the far end.': 'The Long Hall. The door is far away. Let it come to you.',
    'Oh. It came along. Those two were glued together once.': 'Oh, the Lodger came along. It wanted to see you off.',
    'You have moved it before. It comes when it is looked at.': 'You know how to move it. Look, then rest.',
    'It is here. Open your eyes. Open the door.': 'It is here. Open your eyes when you are ready.',
    'There. Doors are loyal to whoever looked at them last.': 'There. The door heard you. Each breath brings it closer.',
    'Do you hear a second sheet of paper? No. Neither do I.': 'In. And out. The hall is folding itself shorter.',
    'I want nothing from you but your rounds. Believe that.': 'Almost. You are doing nothing, and doing it well.',
    'You cannot walk to it. So do not walk.': 'You cannot walk to it. So stop walking, and rest.',
    'The floor is torn away. The door is a long way off.': 'The floor stops here. The door is a long way off.',
    'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.': 'Ground floor, walked. The guest rooms are upstairs, whenever you are ready.',
    'Too close. Let me fold that back for you. I have kept one small thing for my trouble.': 'It has nestled right up to you. Let me set the room back. One of the portraits has dozed off, I see.',
    'Again.': 'Breathe in.', 'I am still here.': 'And out.', 'Go on.': 'No hurry.', 'I am the house.': 'Good morning. I am the house.'
  };
  // Dawn: the House is kind again, and slightly off. Gentle takes the edge off the door.
  const DAWN_WORDS = {
    'The Long Hall. The way out is at the far end. It has always been at the far end.': 'Morning again. See, nothing happened. The door is at the far end. Let it come to you.',
    'There. Doors are loyal to whoever looked at them last.': 'There. Each breath brings it closer. Just like yesterday.',
    'Do you hear a second sheet of paper? No. Neither do I.': 'In. And out. That rustling is only the Lodger. It is only ever the Lodger.',
    'I want nothing from you but your rounds. Believe that.': 'Almost. You are doing so well. You hardly need your eyes at all.',
    'It is here. Open your eyes. Open the door.': 'It is here. Open your eyes when you are ready. Open the door.',
    'Oh. It came along. Those two were glued together once.': 'Oh. It has not folded itself back yet. Give it a moment. Give it a blink.',
    'Do not doze. It takes naps as invitations.': 'Do not rest too long. It has not finished being the Tenant.',
    'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.': 'Ground floor, walked. A lovely morning. The guest rooms are upstairs. They have not had their morning yet.',
    'Too close. Let me fold that back for you. I have kept one small thing for my trouble.': 'It only wanted to nestle. It has forgotten how. Let me set the room back.',
    'I am still here.': 'I am still here.'
  };
  const DAWN_GENTLE = {
    'Oh. It came along. Those two were glued together once.': 'Oh, the Lodger came along. It is itself again. It wanted to see you off.',
    'Too close. Let me fold that back for you. I have kept one small thing for my trouble.': 'It has nestled right up to you. Let me set the room back.',
    'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.': 'Ground floor, walked. A lovely morning. The guest rooms are upstairs, whenever you are ready.'
  };
  const tr = text => { const p = phase(); if (p === 'night') return text; return (p === 'dawn' && ((gentle() && DAWN_GENTLE[text]) || DAWN_WORDS[text])) || CALM_WORDS[text] || text; };

  // ------------------------------------------------------------------ sound (all synthesised)
  const Snd = (function () {
    let ac = null, master, duckG, noise, ambGain, busE, busC, padGain, duckT = 0;
    const bedE = () => !light() ? 1 : fright() ? .3 : 0; // at dawn the night's hum has not quite left
    function init() {
      if (ac) { if (ac.state !== 'running') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); master = ac.createGain(); master.gain.value = G.opts.sound ? .9 : 0;
      const comp = ac.createDynamicsCompressor(); duckG = ac.createGain(); master.connect(duckG); duckG.connect(comp); comp.connect(ac.destination);
      const len = ac.sampleRate * 2; noise = ac.createBuffer(1, len, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170;
      busE = ac.createGain(); busE.gain.value = bedE(); busE.connect(master); busC = ac.createGain(); busC.gain.value = light() ? 1 : 0; busC.connect(master);
      ambGain = ac.createGain(); ambGain.gain.value = .22; s.connect(lp); lp.connect(ambGain); ambGain.connect(busE); s.start();
      const o = ac.createOscillator(); o.frequency.value = 51; const og = ac.createGain(); og.gain.value = .018; o.connect(og); og.connect(busE); o.start();
      // calm bed: soft air and a slow open chord that swells while your eyes are closed
      const s2 = ac.createBufferSource(); s2.buffer = noise; s2.loop = true; const lp2 = ac.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 520; const ag = ac.createGain(); ag.gain.value = .035; s2.connect(lp2); lp2.connect(ag); ag.connect(busC); s2.start();
      padGain = ac.createGain(); padGain.gain.value = .55; const plp = ac.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.value = 1400; padGain.connect(plp); plp.connect(busC);
      [[146.83, .05, .07], [220, .04, .11], [293.66, .032, .05], [369.99, .02, .09], [440, .014, .13]].forEach((v, i) => {
        const po = ac.createOscillator(); po.type = i < 2 ? 'triangle' : 'sine'; po.frequency.value = v[0]; po.detune.value = (i % 2 ? 4 : -4);
        const pg = ac.createGain(); pg.gain.value = v[1]; const lfo = ac.createOscillator(); lfo.frequency.value = v[2]; const lg = ac.createGain(); lg.gain.value = v[1] * .6; lfo.connect(lg); lg.connect(pg.gain);
        po.connect(pg); pg.connect(padGain); po.start(); lfo.start();
      });
    }
    function out(pan) { const g = ac.createGain(); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); p.connect(master); } else g.connect(master); return g; }
    function rough(n) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.sin(Math.PI * i / (n - 1)) * (.35 + Math.random() * .65); a[0] = 0; a[n - 1] = 0; return a; }
    function nz(o) {
      if (!ac) return; const t = ac.currentTime + (o.t || 0) + .01, s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur); f.Q.value = o.q || 1;
      const g = out(o.pan);
      if (o.rough) { const c = rough(o.rough); for (let i = 0; i < c.length; i++) c[i] *= o.gain; g.gain.setValueCurveAtTime(c, t, o.dur); }
      else { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.att || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur); }
      s.connect(f); f.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + o.dur + .06);
    }
    function tone(o) {
      if (!ac) return; const t = ac.currentTime + (o.t || 0) + .01, s = ac.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
      const g = out(o.pan); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.att || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      let dest = g; if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.connect(g); dest = f; }
      s.connect(dest); s.start(t); s.stop(t + o.dur + .06);
    }
    const near = d => clamp(1.5 / (1 + d * .3), .22, 1);
    const E5 = 659.26, F5 = 698.46, G5 = 783.99, A5 = 880, B5 = 987.77, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51;
    const TUNE = [E5, A5, C6, B5, A5, E5, G5, F5, E5, A5, C6, E6, D6, B5, A5];
    const D5 = 587.33, Fs5 = 739.99, TUNE_C = [D5, Fs5, A5, B5, A5, Fs5, E5, D5, Fs5, A5, D6, B5, A5, Fs5, D5];
    return {
      init,
      // while the House is speaking, everything else drops well back so the voice carries. secs is a backstop in case the device never says it has finished.
      duck(v, secs) { clearTimeout(duckT); if (!ac) return; duckG.gain.setTargetAtTime(v ? .16 : 1, ac.currentTime, v ? .06 : .35); if (v) duckT = setTimeout(() => this.duck(false), (secs || 6) * 1000); },
      flick(pan) { nz({ dur: .14, f0: 2100, f1: 900, q: 1.2, gain: .06, pan }); },
      setOn(v) { if (ac) master.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .05); },
      setSkin() { if (!ac) return; busE.gain.setTargetAtTime(bedE(), ac.currentTime, .4); busC.gain.setTargetAtTime(light() ? 1 : 0, ac.currentTime, .4); },
      dark(v) { if (ac) { ambGain.gain.setTargetAtTime(v ? .6 : .22, ac.currentTime, .25); padGain.gain.setTargetAtTime(v ? 1 : .55, ac.currentTime, .9); } },
      slide(pan, d) { const g = near(d) * (light() ? .32 : .55); nz({ dur: .78, f0: 650, f1: 2700, q: .9, gain: g, pan, rough: 26 }); for (let k = 0; k < 5; k++) nz({ t: .45 + Math.random() * .45, dur: .03, type: 'highpass', f0: 3400, gain: g * .5, pan }); },
      strain(pan) { nz({ dur: .22, f0: 500, f1: 800, q: 2, gain: .12, pan }); },
      drag(pan, d) { const g = near(d);
        if (!torn()) { nz({ dur: .9, f0: 900, f1: 1900, q: .8, gain: g * .3, pan, rough: 22 }); [0, .16, .3].forEach(t => nz({ t: .25 + t, dur: .09, f0: 1500, q: 1.2, gain: g * .16, pan })); return; }
        nz({ dur: 1.25, type: 'lowpass', f0: 520, f1: 240, q: 2, gain: g * .8, pan, rough: 34 }); tone({ f: 60, f1: 41, dur: 1.0, gain: g * .4, pan }); for (let k = 0; k < 7; k++) nz({ t: .1 + Math.random() * 1, dur: .04, type: 'bandpass', f0: 1500, q: 3, gain: g * .35, pan }); },
      haul(pan, d) { const g = near(d * .5) * (light() ? .55 : 1); nz({ dur: 1.7, type: 'lowpass', f0: 150, f1: 90, q: 1, gain: g * 1.1, pan, rough: 30 }); nz({ dur: 1.3, f0: 500, f1: 1800, q: .8, gain: g * .35, pan, rough: 30 }); nz({ t: .3, dur: 1.1, type: 'lowpass', f0: 380, q: 3, gain: g * .28, pan: -pan * .5, rough: 22 }); },
      step() { nz({ dur: .07, type: 'lowpass', f0: 280, gain: .13 }); },
      ping() { tone({ f: 2093, dur: .7, gain: .12 }); tone({ t: .09, f: 3136, dur: .9, gain: .1 }); },
      rattle() { [0, .09, .2].forEach(t => nz({ t, dur: .06, type: 'lowpass', f0: 520, gain: .3 })); },
      creak() { if (light()) { tone({ type: 'triangle', f: 110, f1: 150, dur: .6, gain: .04, lp: 700 }); nz({ dur: .5, f0: 700, f1: 1000, q: 5, gain: .035 }); return; } tone({ type: 'sawtooth', f: 88, f1: 172, dur: .75, gain: .09, lp: 900 }); nz({ dur: .7, f0: 700, f1: 1200, q: 6, gain: .08 }); },
      sting() { if (!fright()) { [D5, Fs5, A5, D6].forEach((f, i) => { tone({ t: i * .11, f, dur: 2.4, gain: .07, att: .01, pan: i % 2 ? .3 : -.3 }); tone({ t: i * .11, f: f * 2, dur: .8, gain: .012, att: .01 }); }); return; } [110, 116.5, 233.1, 659, 698].forEach((f, i) => tone({ type: 'sawtooth', f, f1: f * .97, dur: 1.7, gain: .13, att: .004, lp: 2400, pan: i % 2 ? .4 : -.4 })); nz({ dur: .55, f0: 1400, f1: 300, q: .6, gain: .9, rough: 16 }); tone({ f: 46, dur: 1.4, gain: .5 }); },
      latch(up) { nz({ dur: .08, type: 'lowpass', f0: 420, gain: .4 }); tone({ t: .07, f: up ? 520 : 310, f1: up ? 790 : 200, dur: .3, gain: .1 }); nz({ t: .1, dur: .05, type: 'highpass', f0: 2600, gain: .08 }); },
      // the House has finished speaking: for anyone lying face-down, who cannot see that it has
      done() { tone({ t: .25, f: 1318.5, dur: .5, gain: .05, att: .01 }); tone({ t: .37, f: 987.8, dur: .7, gain: .04, att: .01 }); },
      tick() { tone({ f: 1900, dur: .05, gain: .07, att: .002 }); nz({ dur: .03, type: 'highpass', f0: 3000, gain: .08 }); },
      // something made of paper, breathing: only ever in one ear
      breath(pan, vol) { nz({ dur: .95, f0: 480, f1: 900, q: 1.3, gain: .13 * vol, pan, rough: 18 }); nz({ t: 1.15, dur: 1.05, f0: 820, f1: 420, q: 1.3, gain: .09 * vol, pan, rough: 18 }); },
      snip(at) { const pan = at == null ? Math.random() * 1.6 - .8 : at;
        if (light() && !(fright() && Math.random() < .3)) { const f = 2300 + Math.random() * 900, n = 2 + (Math.random() * 3 | 0); for (let k = 0; k < n; k++) tone({ t: k * .13, f: f * (k % 2 ? 1.12 : 1), f1: f * 1.3, dur: .09, gain: .022, att: .01, pan }); return; }
        nz({ dur: .05, f0: 4200, q: 9, gain: .07, pan }); nz({ t: .13, dur: .05, f0: 3700, q: 9, gain: .06, pan }); },
      scratch() { nz({ dur: .4, f0: 2500, q: 1.5, gain: .2, rough: 14 }); },
      box(vol, missing) { const c = light(); (c ? TUNE_C : TUNE).forEach((f, i) => { if (i === missing && fright()) return; const t = c ? i * .52 : i * .43 + (i % 2) * .03; tone({ t, f, dur: 1.2, gain: vol, att: .003 }); tone({ t, f: f * 3, dur: .35, gain: vol * .14, att: .002 }); }); }
    };
  })();
  function buzz(p) { try { navigator.vibrate && navigator.vibrate(fright() ? p : 15); } catch (e) { } }

  // ------------------------------------------------------------------ the House's voice: heard only in the dark
  const Voice = (function () {
    // Hosted outside Claude, the House speaks with the device's own speech voice. Inside a Claude artifact it still uses Claude's.
    let tts = null, waiting = false, cur = null, unlocked = false; const sub = $('sub');
    const SS = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
    try { if (window.claude && window.claude.use) { waiting = true; window.claude.use('tts').then(t => { tts = t; waiting = false; }).catch(() => { waiting = false; }); } } catch (e) { waiting = false; }
    const LIKED = ['Daniel', 'Arthur', 'Malcolm', 'Oliver', 'Google UK English Male', 'Moira', 'Karen', 'Samantha'];
    function list() {
      if (!SS) return [];
      let v = []; try { v = SS.getVoices().filter(x => /^en/i.test(x.lang)); } catch (e) { }
      const rank = x => { const k = LIKED.findIndex(n => x.name.indexOf(n) === 0); return (k < 0 ? 50 : k) + (/GB/i.test(x.lang) ? 0 : 10) + (/compact|eloquence/i.test(x.voiceURI || '') ? 100 : 0); };
      return v.sort((a, b) => rank(a) - rank(b)).slice(0, 8);
    }
    function chosen() { const v = list(); return v.find(x => x.name === G.opts.sysVoice) || v[0] || null; }
    if (SS) { try { SS.getVoices(); SS.addEventListener && SS.addEventListener('voiceschanged', () => { if (window.__syncVoice) window.__syncVoice(); }); } catch (e) { } }
    function speak(text, vol) {
      try {
        if (SS.speaking || SS.pending) SS.cancel();
        const u = new SpeechSynthesisUtterance(text), v = chosen();
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
        u.rate = light() ? .8 : .82; u.pitch = !light() ? .6 : fright() ? .86 : 1; u.volume = vol == null ? 1 : vol; cur = u; // keep a reference: Safari drops utterances that get collected
        if (u.volume > 0) { Snd.duck(true, 2.5 + text.length * .11); u.onend = u.onerror = () => { if (cur === u) { Snd.duck(false); if (B.phase === 'shut') Snd.done(); } }; }
        SS.speak(u);
      } catch (e) { }
    }
    return {
      get system() { return !tts && !waiting && !!SS; },
      get claude() { return !!tts || waiting; },
      list, chosen,
      unlock() { if (unlocked || !this.system) return; unlocked = true; speak(' ', 0); }, // iOS only lets a page speak after a tap has started it once
      sample() { if (this.system && G.opts.sound) speak(tr('I am the house.')); },
      say(text) {
        text = tr(text); sub.textContent = text; sub.classList.add('on');
        if (!G.opts.sound) return;
        if (tts) { Snd.duck(true, 2 + text.length * .09); try { const p = tts.speak(text, { voice: G.opts.voice, rate: light() ? .85 : .9, language: 'en' }); p && p.catch && p.catch(() => { }); } catch (e) { } }
        else if (!waiting && SS) speak(text);
      },
      stop() {
        sub.classList.remove('on'); cur = null; Snd.duck(false);
        try { if (tts) { const p = tts.stop(); p && p.catch && p.catch(() => { }); } } catch (e) { }
        try { SS && SS.cancel(); } catch (e) { }
      }
    };
  })();

  // ------------------------------------------------------------------ renderer
  const canvas = $('view');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; 
  const scene = new T.Scene(); scene.fog = new T.Fog(0x000000, 7, 24);
  const cam = new T.PerspectiveCamera(66, 1, .05, 60); cam.rotation.order = 'YXZ';
  const ray = new T.Raycaster();
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 80 : 62; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ------------------------------------------------------------------ shared textures and builders
  let Tex = null; const mkTex = () => ({ wall: A.wall(3), wall2: A.wall(8, '#b9b08e', 'rgba(111,127,58,.24)'), wall3: A.wall(12, '#c2ae8e', 'rgba(110,44,24,.22)'), wall4: A.wall(15, '#b9b08e', 'rgba(162,71,42,.20)'), wall5: A.wall(18, '#c2ae8e', 'rgba(111,127,58,.24)'), glow: A.glow(), floor: A.floor(5), ceil: A.card('#2a2019', 2), bone: A.card('#d8ccae', 4), wood: A.card('#7a5334', 6), panel: A.panel(), torn: A.tornEdge(), crease: A.crease() });
  let artCache = {};
  // put the chosen skin on everything that is drawn or lit. The room itself is rebuilt by whoever calls this.
  let curLook = null;
  function applySkin() {
    const k = light() ? 'calm' : 'eerie', S = sk(); curLook = lookKey();
    if (Tex) { Object.keys(Tex).forEach(n => Tex[n].dispose()); Object.keys(artCache).forEach(n => artCache[n].tex.dispose()); }
    A.setSkin(k, { fig: torn() ? 'torn' : 'lodger', wrong: phase() === 'night' || fright() ? 'holes' : 'asleep', open: phase() === 'dawn' && fright() }); Tex = mkTex(); artCache = {};
    renderer.setClearColor(S.clear); scene.fog.color.set(S.clear).convertSRGBToLinear();
    document.body.classList.toggle('calm', k === 'calm'); $('themeColor').setAttribute('content', S.theme);
    $('begin').textContent = G.ix > 0 ? 'Go back on shift' : 'Begin the day shift';
    Snd.setSkin();
  }
  function art(name, arg) { const k = name + (arg == null ? '' : ':' + arg); return artCache[k] || (artCache[k] = A[name](arg)); }
  function rep(t, rx, ry) { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = T.RepeatWrapping; c.repeat.set(rx, ry || 1); return c; }
  function mat(map, o) { return new T.MeshPhongMaterial(Object.assign({ map, specular: 0x000000, shininess: 0, side: T.DoubleSide }, o || {})); }
  function cutMesh(a, shadow) {
    const geo = new T.PlaneGeometry(a.W, a.H); geo.translate(0, a.H / 2 - a.pad, 0);
    const m = new T.Mesh(geo, mat(a.tex, { alphaTest: .5 }));
    if (shadow !== false) { m.castShadow = true; m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: a.tex, alphaTest: .5 }); }
    return m;
  }
  function addWall(g, x1, z1, x2, z2, tex, h) {
    h = h || 3; const len = Math.hypot(x2 - x1, z2 - z1), m = new T.Mesh(new T.PlaneGeometry(len, h), mat(rep(tex, len / 3, 1)));
    m.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); m.receiveShadow = true; g.add(m); return m;
  }
  function flat(g, w, d, x, y, z, map, up) { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat(map)); m.rotation.x = up ? Math.PI / 2 : -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = !up; g.add(m); return m; }
  function shell(g, x0, x1, z0, z1, tex) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    flat(g, w, d, cx, 0, cz, rep(Tex.floor, w / 2, d / 2)); flat(g, w, d, cx, 3, cz, rep(Tex.ceil, w, d), true);
    addWall(g, x0, z0, x1, z0, tex); addWall(g, x1, z0, x1, z1, tex); addWall(g, x1, z1, x0, z1, tex); addWall(g, x0, z1, x0, z0, tex);
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(p => { const s = new T.Mesh(new T.BoxGeometry(.05, 3, .05), mat(Tex.bone)); s.position.set(p[0], 1.5, p[1]); g.add(s); });
  }
  function deco(g, a, x, y, z, rot, shadow) { const m = cutMesh(a, !!shadow); m.position.set(x, y, z); m.rotation.y = rot || 0; m.userData.h = a.H - a.pad * 2; g.add(m); return m; }
  function standing(a, rot) {
    const n = new T.Group(), m = cutMesh(a); m.rotation.y = rot || 0; n.add(m);
    const b = new T.Mesh(new T.CircleGeometry(Math.min(.28, a.W * .4), 18), mat(Tex.bone)); b.rotation.x = -Math.PI / 2; b.position.y = .006; b.scale.y = .6; b.rotation.z = rot || 0; b.receiveShadow = true; n.add(b);
    return n;
  }
  function hanging(a, y) {
    const n = new T.Group(), m = cutMesh(a); m.position.y = y; n.add(m);
    const len = 3 - (y + a.H - a.pad * 2), th = new T.Mesh(new T.BoxGeometry(.012, len, .012), new T.MeshBasicMaterial({ color: 0x1d1712 })); th.position.y = 3 - len / 2; n.add(th);
    return n;
  }
  function lights(g, o) {
    const S = sk();
    g.add(new T.HemisphereLight(S.hemi[0], S.hemi[1], (o.amb == null ? .5 : o.amb) * S.hemi[3] + S.hemi[2]));
    const s = new T.SpotLight(S.spot[0], (o.spot[6] || 1.1) * S.spot[1], 16, o.spot[7] || 1.05, .65, 1.1); s.position.set(o.spot[0], o.spot[1], o.spot[2]); s.target.position.set(o.spot[3], o.spot[4], o.spot[5]);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0015; s.shadow.camera.near = .5; s.shadow.camera.far = 16; g.add(s); g.add(s.target);
    (o.points || []).forEach(p => { const l = new T.PointLight(light() && p[3] === 0x9bb34a ? S.glow : p[3], p[4] * S.pt, p[5], 1.6); l.position.set(p[0], p[1], p[2]); g.add(l); });
  }
  // ---- dressing helpers
  const H2 = Math.PI / 2;
  // things hung flat on the four walls of a box room: n/s take x, e/w take z, then the height of the bottom edge
  function walls(g, x0, x1, z0, z1) {
    return { n: (a, x, y) => deco(g, a, x, y, z0 + .03, 0), s: (a, x, y) => deco(g, a, x, y, z1 - .03, Math.PI), e: (a, z, y) => deco(g, a, x1 - .03, y, z, -H2), w: (a, z, y) => deco(g, a, x0 + .03, y, z, H2) };
  }
  function glow(g, x, y, z, size, k) {
    const m = new T.Sprite(new T.SpriteMaterial({ map: Tex.glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: (light() ? .2 : .7) * (k || 1), fog: false }));
    m.scale.set(size, size, 1); m.position.set(x, y, z); g.add(m); return m;
  }
  function table(g, x, z, w, d, h) {
    const top = new T.Mesh(new T.BoxGeometry(w, .06, d), mat(Tex.wood)); top.position.set(x, h, z); top.castShadow = top.receiveShadow = true; g.add(top);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(c => { const l = new T.Mesh(new T.BoxGeometry(.08, h, .08), mat(Tex.wood)); l.position.set(x + c[0] * (w / 2 - .08), h / 2, z + c[1] * (d / 2 - .08)); l.castShadow = true; g.add(l); });
  }
  function lay(g, a, x, y, z, rot) { const m = new T.Mesh(new T.PlaneGeometry(a.W, a.H), mat(a.tex, { alphaTest: .5 })); m.rotation.set(-H2, 0, rot || 0); m.position.set(x, y, z); m.receiveShadow = true; m.userData.flat = true; g.add(m); return m; }
  function blocker(R, x, z, r) { return thing(R, { id: 'block', node: new T.Group(), x, z, r, lookable: false }); }
  // A loose board wired to a door latch: the door (in the north wall) stands open only while something heavy is on the board.
  function boardPuzzle(R, o) {
    const g = R.group, a = art('door', o.num), hw = a.W / 2 - a.pad; lay(g, art('board'), o.x, .012, o.z, o.rot || 0);
    const back = new T.Mesh(new T.PlaneGeometry(a.W - a.pad * 2 - .06, a.H - a.pad * 2 - .04), new T.MeshBasicMaterial({ color: sk().beyond })); back.position.set(o.dx, (a.H - a.pad * 2) / 2, o.dz + .012); g.add(back);
    const hinge = new T.Group(), leaf = cutMesh(a, false); leaf.position.x = hw; hinge.add(leaf); hinge.position.set(o.dx - hw, 0, o.dz + .035); g.add(hinge);
    const d = { id: 'door', lookable: false, x: o.dx, z: o.dz, reach: 2.0, solid: false, far: 'The door at the far end.',
      use() { if (!R.weighted) { Snd.rattle(); caption(o.latched, 4200); return; } Snd.creak(); if (R.id === 'kitchen') G.ledger = Math.max(G.ledger, 1); nextRoom(); } };
    [leaf, back].forEach(m => { m.userData.thing = d; R.hits.push(m); });
    const on = p => Math.hypot(p.x - o.x, p.z - o.z) < .62; let ang = 0, cap = null, wasLight = false;
    R.tick = () => {
      const me = on(G), it = o.heavy.some(t => !t.gone && on(t)), w = me || it, lt = !w && o.light.some(on);
      if (w !== !!R.weighted) { R.weighted = w; Snd.latch(w); cap = w ? (it ? o.sayIt : o.sayMe) : o.sayOff; }
      if (lt && !wasLight) cap = o.tooLight; wasLight = lt;
      R.itOn = it; if (it) R.wasOn = true; if (me && !it) R.meOn = true;
      if (cap && B.phase === 'open' && G.mode === 'play') { caption(cap, 4200); cap = null; }
      ang += ((R.weighted ? -1.5 : 0) - ang) * .14; hinge.rotation.y = ang;
    };
  }
  function newRoom(id) { return { id, group: new T.Group(), things: [], hits: [], walk: [], n: 0, said: {}, tenant: null, idle: 0 }; }
  function thing(R, o) {
    const t = Object.assign({ lookable: true, step: 1.3, min: .95, reach: 1.7, moved: 0, hang: false, r: .3, solid: true }, o);
    t.node.position.x = t.x; t.node.position.z = t.z; if (!t.node.parent) R.group.add(t.node);
    (t.hitNodes || [t.node]).forEach(n => n.traverse(m => { if (m.isMesh && !m.userData.thing) { m.userData.thing = t; R.hits.push(m); } }));
    R.things.push(t); return t;
  }
  function trail(R, x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), m = new T.Mesh(new T.PlaneGeometry(.42, L), new T.MeshBasicMaterial({ map: rep(Tex.crease, 1, L / .9), transparent: true, depthWrite: false, opacity: light() ? .5 : .75, color: 0xb4a48c }));
    m.rotation.x = -Math.PI / 2; const p = new T.Group(); p.add(m); p.position.set((x0 + x1) / 2, .012 + R.things.length * .0001, (z0 + z1) / 2); p.rotation.y = Math.atan2(x1 - x0, z1 - z0); R.group.add(p);
  }
  const posOf = t => t.host || t;
  const distTo = t => { const p = posOf(t); return Math.hypot(p.x - G.x, p.z - G.z); };
  const panOf = t => { const p = posOf(t), dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz) || 1; return (dx * Math.cos(G.yaw) - dz * Math.sin(G.yaw)) / d; };
  function faceMe(t) { t.node.rotation.y = Math.atan2(G.x - t.x, G.z - t.z); }
  function makeTenant(R, x, z, parent) {
    const n = new T.Group(); n.add(cutMesh(art('tenant')));
    if (parent) parent.add(n);
    const t = { id: 'tenant', isTenant: true, active: !parent, node: n, x, z, step: 1.5, min: .55, r: .5 };
    return t;
  }

  // ------------------------------------------------------------------ the one rule in this chapter: Approach
  function approach(t) {
    if (!t || t.gone || t.fixed) return 0;
    let nx = t.x, nz = t.z;
    if (t.rail) nz = Math.min(t.stopZ, t.z + t.step);
    else { const dx = G.x - t.x, dz = G.z - t.z, d = Math.hypot(dx, dz), mv = Math.min(t.step, d - t.min); if (mv < .05) return 0; nx += dx / d * mv; nz += dz / d * mv; }
    const moved = Math.hypot(nx - t.x, nz - t.z); if (moved < .05) return 0;
    if (!t.hang && !t.rail) trail(room, t.x, t.z, nx, nz);
    t.x = nx; t.z = nz; t.node.position.x = nx; t.node.position.z = nz; t.moved++;
    return moved;
  }

  // ------------------------------------------------------------------ the House fidgets
  // Things that are there one blink and gone the next: dressing only. Nothing here can be used, looked into moving, or bumped into,
  // and nothing a puzzle needs is ever on the list. o: spots [[x,y,z,rot]..] it may move between, flip (may hang upside down),
  // off (starts away), shy (only ever in the corner of your eye), fig (a figure: frights only).
  function odd(R, m, o) {
    const e = Object.assign({ m, at: 0, fl: false }, o || {}); if (!e.spots) e.spots = [[m.position.x, m.position.y, m.position.z, m.rotation.y]];
    if (e.off || e.shy) m.visible = false; if (e.roam) pose(e); (R.odds || (R.odds = [])).push(e); return e;
  }
  function pose(e) { const s = e.spots[e.at], m = e.m; m.position.set(s[0], s[1] + (e.fl ? m.userData.h || 0 : 0), s[2]); if (m.userData.flat) return; m.rotation.y = s[3] || 0; m.rotation.z = e.fl ? Math.PI : 0; }
  function fidget(R) {
    const L = R.odds; if (!L) return;
    L.forEach(e => { if (e.roam && R.n >= 1) { e.at = (e.at + 1 + (Math.random() * (e.spots.length - 1) | 0)) % e.spots.length; pose(e); } });   // the cat
    if (R.n < 2) return;   // the first blinks are left alone: the rule has to be learned in a room that holds still
    const p = phase(), n = p === 'day' ? 1 : p === 'night' ? 3 : 2;
    const pool = L.filter(e => !e.shy && !e.roam && e !== R.lastOdd);
    for (let i = 0; i < n && pool.length; i++) {
      const e = pool.splice(Math.random() * pool.length | 0, 1)[0], m = e.m, ways = ['vis'];
      if (m.visible && e.spots.length > 1) ways.push('move'); if (m.visible && e.flip) ways.push('flip');
      const w = ways[Math.random() * ways.length | 0];
      if (w === 'vis') m.visible = !m.visible; else if (w === 'flip') e.fl = !e.fl; else e.at = (e.at + 1 + (Math.random() * (e.spots.length - 1) | 0)) % e.spots.length;
      if (w !== 'vis') pose(e); R.lastOdd = e; R.fidgets = (R.fidgets || 0) + 1;
    }
    L.forEach(e => { if (!e.shy) return; e.at = Math.random() * e.spots.length | 0; pose(e); e.seenT = 0; e.m.visible = (!e.fig || fright()) && Math.random() < (p === 'day' ? .45 : .75); });
  }
  // the shy ones go the moment you look straight at them
  const v3 = new T.Vector3();
  function shyUpdate(dt) {
    const L = room.odds; if (!L) return;
    for (let i = 0; i < L.length; i++) {
      const e = L[i]; if (!e.shy || !e.m.visible) continue;
      v3.set(e.m.position.x, 1.2, e.m.position.z).project(cam);
      if (v3.z < 1 && Math.abs(v3.x) < .5 && Math.abs(v3.y) < .8) { e.seenT += dt; if (e.seenT > .09) { e.m.visible = false; const s = e.spots[e.at]; Snd.flick(panOf({ x: s[0], z: s[2] })); } }
    }
  }

  // ------------------------------------------------------------------ rooms
  function caption(text, ms) { const c = $('caption'); c.textContent = tr(text); c.classList.add('on'); clearTimeout(caption.t); caption.t = setTimeout(() => c.classList.remove('on'), ms || 3200); }
  function hint(text, ms) { const h = $('hint'); clearTimeout(hint.t); if (!text) { h.classList.remove('on'); return; } h.textContent = tr(text); h.classList.add('on'); if (ms) hint.t = setTimeout(() => h.classList.remove('on'), ms); }
  // What the House said in the dark, shown again once your eyes are open: face-down, nobody can read the dark.
  function replay(text) { const e = $('said'); clearTimeout(replay.t); if (!text) { e.classList.remove('on'); return; } e.textContent = '\u201C' + text + '\u201D'; e.classList.add('on'); replay.t = setTimeout(() => e.classList.remove('on'), 4000 + text.length * 75); }
  const IDLE = ['Mm.', 'Again.', 'I am still here.', 'Go on.'];

  // Room 1: the front desk. Teaches Approach.
  function roomDesk() {
    const R = newRoom('desk'), g = R.group;
    shell(g, -3, 3, -4, 3.4, Tex.wall);
    const top = new T.Mesh(new T.BoxGeometry(6, .07, .8), mat(Tex.wood)); top.position.set(0, 1.05, -1.62); top.castShadow = top.receiveShadow = true; g.add(top);
    const front = new T.Mesh(new T.PlaneGeometry(6, 1.02), mat(rep(Tex.panel, 6, 1))); front.position.set(0, .51, -1.27); front.receiveShadow = true; g.add(front);
    const H = Math.PI / 2;
    deco(g, art('deskLamp'), -1.75, 1.09, -1.6, 0, true); odd(R, deco(g, art('bell'), .6, 1.09, -1.45, 0, true), { spots: [[.6, 1.09, -1.45, 0], [-.9, 1.09, -1.5, 0]] }); odd(R, deco(g, art('bills'), 1.55, 1.09, -1.6, -.1, true));
    deco(g, art('keyBoard'), -.5, 1.5, -3.97);
    odd(R, deco(g, art('clock'), 1.75, 1.95, -3.97), { spots: [[1.75, 1.95, -3.97, 0], [2.97, 1.95, 1.2, -H]] });
    odd(R, deco(g, art('portrait', G.wrong ? 1 : 0), -2.25, 1.55, -3.97), { spots: [[-2.25, 1.55, -3.97, 0], [-2.97, 1.55, 1.3, H]] });
    odd(R, deco(g, art('portrait', G.wrong ? 1 : 0), 2.97, 1.55, 2.4, -H), { off: true });
    odd(R, deco(g, art('chair'), -1.7, 0, -2.7, .5, true), { off: true });        // behind the desk, where nobody can walk
    odd(R, deco(g, art('coatStand'), 2.3, 0, -3.1, -.2, true), { off: true });
    odd(R, deco(g, art('door', 1), 0, 0, 3.37, Math.PI), { shy: true, spots: [[-1.3, 0, 3.37, Math.PI], [1.4, 0, 3.37, Math.PI]] });   // a door in the wall behind you, when you are not looking
    const W = walls(g, -3, 3, -4, 3.4);
    W.n(art('pigeonholes'), .85, 1.2); deco(g, art('telephone'), -.45, 1.09, -1.5, .2, true); odd(R, deco(g, art('books'), 2.35, 1.09, -1.55, -.2, true)); odd(R, deco(g, art('vase'), -2.55, 1.09, -1.6, 0, true), { spots: [[-2.55, 1.09, -1.6, 0], [1.05, 1.09, -1.55, 0]] });
    W.w(art('bookshelf'), -2.9, 0); deco(g, art('longClock', 2), 2.55, 0, -3.93, 0, true); glow(g, -1.75, 1.42, -1.5, 1.5);
    odd(R, W.w(art('picture', 0), .55, 1.6), { flip: true }); W.w(art('mirror'), 2.3, 1.3); W.e(art('noticeboard'), .1, 1.25); odd(R, W.e(art('picture', 4), 1.2, 1.2), { flip: true }); W.e(art('sconce'), 3.05, 1.7); glow(g, 2.9, 2.0, 3.05, 1.0);
    W.s(art('windowMoon'), -2.38, .95); W.s(art('windowMoon'), 2.38, .95); W.s(art('coatHooks'), .05, 1.0); odd(R, W.s(art('picture', 1), -1.0, 1.5), { flip: true });
    deco(g, art('umbrellas'), -.75, 0, 3.28, 2.9, true); deco(g, art('plant'), .85, 0, 3.26, 3.3); deco(g, art('boots'), 2.78, 0, -.6, -.5); deco(g, art('plant', 1), -2.75, 0, -3.5, .3);
    lay(g, art('letters'), -.5, .012, 2.75, .5); const pl = hanging(art('pendant'), 2.4); pl.position.set(0, 0, .3); g.add(pl); glow(g, 0, 2.45, .3, 1.5);
    thing(R, { id: 'trunk', node: standing(art('trunk'), -2.6), x: -2.2, z: 2.6, r: .42 });
    const rug = deco(g, art('rug'), 0, .008, 1.9); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
    lights(g, { spot: [.9, 2.95, 2.0, -.3, 0, -1.3, 1.15], points: [[-1.75, 1.6, -1.3, 0xf1b765, .95, 6.5]], amb: .5 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -.85, z1: 3.1 }]; R.start = { x: 0, z: 2.4, yaw: 0 }; R.fog = [8, 26];

    const key = thing(R, { id: 'key', node: hanging(art('key'), 1.22), x: -.52, z: -3.6, hang: true, solid: false, step: 1.3, min: .8, reach: 1.5,
      far: 'Out of reach. The desk is in the way.',
      use() { key.gone = true; key.node.visible = false; G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption('The key to the ground floor.'); if (G.last === key) G.last = null; } });
    thing(R, { id: 'chair', node: standing(art('chair'), -.9), x: 2.2, z: 1.7 });
    thing(R, { id: 'coat', node: standing(art('coatStand'), -.35), x: 2.35, z: -.35 });
    const door = thing(R, { id: 'door', node: standing(art('door', 1), .5), x: -2.15, z: -.3, r: .4, reach: 1.8,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The keys hang behind the desk.'); return; } Snd.creak(); G.ledger = Math.max(G.ledger, 1); nextRoom(); } });
    const lod = thing(R, { id: 'lodger', node: standing(A.lodger(), -.25), x: 1.15, z: -.3, r: .32 });
    R.line = () => {
      const s = R.said;
      if (lod.moved && !s.lm) return ['lm', 'The Lodger came closer. It likes to be looked at. It is quite safe, by day.'];
      if (s.a && s.b && !s.l) return ['l', 'The tall one is the Lodger. It folded itself, years ago, and stayed.'];
      if (!s.a) return ['a', 'There you are. Keep them shut a moment. I can only stretch when nobody is watching.'];
      if (G.hasKey && !s.k2) return ['k2', 'Take your key and walk your floor. I have bills to send.'];
      if (key.moved && !s.k) return ['k', 'Something came closer. Things in this house are fond of attention.'];
      if (!s.b) return ['b', 'You are the new caretaker. The last one never learned to blink properly.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'I do tidy while you blink. If something has gone, I have only put it away.'];
      if (R.n >= 5 && !key.moved && !s.h1) return ['h1', 'Nothing in here ignores a good long look.'];
      if (R.n >= 8 && !key.moved && !s.h2) return ['h2', 'Whatever you saw last misses you the most.'];
      return null;
    };
    return R;
  }

  // Room 2: the parlour. The Tenant obeys the rule too, and it holds the key.
  function roomParlour() {
    const R = newRoom('parlour'), g = R.group;
    shell(g, -3.5, 3.5, -5.6, 4, Tex.wall2);
    addWall(g, -3.5, -3, -.62, -3, Tex.wall2); addWall(g, .62, -3, 3.5, -3, Tex.wall2);
    const lint = new T.Mesh(new T.PlaneGeometry(1.24, .75), mat(Tex.bone)); lint.position.set(0, 2.625, -3); g.add(lint);
    [-.62, .62].forEach(x => { const s = new T.Mesh(new T.BoxGeometry(.07, 2.25, .09), mat(Tex.wood)); s.position.set(x, 1.125, -3); s.castShadow = true; g.add(s); });
    const fp = deco(g, art('fireplace'), -3.47, 0, -.9, Math.PI / 2); fp.receiveShadow = true;
    const H = Math.PI / 2, pt = () => art('portrait', G.wrong ? 1 : 0);
    odd(R, deco(g, art('windowMoon'), 3.47, .95, 1.1, -H), { spots: [[3.47, .95, 1.1, -H], [-1.6, .95, 3.97, Math.PI], [-3.47, .95, 2.3, H]] });
    odd(R, deco(g, pt(), -2.1, 1.55, -2.97), { flip: true }); const clockM = deco(g, art('clock', 9), 2.2, 1.95, -2.97);
    // the pictures breed in the dark
    [[-3.47, 1.55, 2.2, H], [3.47, 1.55, -1.3, -H], [1.5, 1.55, 3.97, Math.PI], [0, 1.55, 3.97, Math.PI], [-1.9, 1.55, 3.97, Math.PI], [1.2, 1.55, -2.97, 0]].forEach(q => odd(R, deco(g, pt(), q[0], q[1], q[2], q[3]), { off: true, flip: true }));
    const side = deco(g, art('armchair'), 2.6, 1.9, 3.96, Math.PI); side.rotation.z = H; odd(R, side, { off: true });   // an armchair, sat on the wall
    odd(R, deco(g, art('door', 2), -3.47, 0, -1.9, H), { off: true, spots: [[-3.47, 0, -1.9, H], [3.47, 0, 2.6, -H], [.4, 0, 3.97, Math.PI]] });   // a door where there was wallpaper
    odd(R, deco(g, art('tenant'), 0, 0, 0, 0, true), { shy: true, fig: true, spots: [[-3.3, 0, 3.8, 2.4], [3.3, 0, 3.8, -2.4], [3.3, 0, -2.8, -.8], [-3.3, 0, -2.8, .8]] });   // a second one, in the corner of your eye
    const W = walls(g, -3.5, 3.5, -5.6, 4);
    W.e(art('bookshelf', 2), -.3, 0); deco(g, art('sofa'), -1.3, 0, 3.93, Math.PI, true); deco(g, art('sideboard'), 2.2, 0, -2.94, 0, true);
    deco(g, art('candles'), 1.72, .9, -2.86, 0, true); glow(g, 1.72, 1.4, -2.8, 1.4); odd(R, deco(g, art('radio'), 2.7, .9, -2.86, 0, true), { spots: [[2.7, .9, -2.86, 0], [-1.45, .52, 1.2, .4]] });
    W.w(art('candles', 0), -1.5, 1.46); odd(R, W.w(art('vase', 1), -.28, 1.46)); odd(R, W.w(art('mirror'), -.9, 1.85), { flip: true }); W.w(art('longClock', 11), 3.35, 0);
    odd(R, W.e(art('picture', 3), 2.35, 1.6), { flip: true }); W.s(art('picture', 5), 2.9, 1.5); odd(R, W.s(art('picture', 2), -2.9, 1.5), { flip: true });
    deco(g, art('plant'), 3.12, 0, 3.62, -.6); deco(g, art('stool'), -1.45, 0, 1.2, .3, true); blocker(R, -1.45, 1.2, .25); odd(R, deco(g, art('teaset'), -1.45, .52, 1.2, .3, true)); deco(g, art('books'), -2.75, 0, 1.6, .8);
    const pl = hanging(art('pendant'), 2.4); pl.position.set(0, 0, .8); g.add(pl); glow(g, 0, 2.45, .8, 1.5); glow(g, 2.5, 1.5, -1.5, 1.9);
    const web = W.s(art('cobweb'), 0, 2.2); web.position.x = 3.47 - .4; deco(g, art('cobweb'), -3.07, 2.2, -2.97);
    thing(R, { id: 'armchair2', node: standing(art('armchair'), -.7), x: 1.75, z: 1.7, r: .45 });
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.95, 0, 3.3, -.7], [-2.9, 0, -2.3, .8], [.95, 0, -2.3, 0], [-.6, 0, 3.5, 2.9], [-2.2, .62, .7, .7]] });
    const rug = deco(g, art('rug'), 0, .008, .6); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true; odd(R, rug);
    lights(g, { spot: [0, 2.95, 1.6, 0, 0, -1.6, 1.05, 1.1], points: [[2.5, 1.55, -1.5, 0xf1b765, .8, 6], [0, 2.3, -4.3, 0x9bb34a, .75, 5]], amb: .42 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -2.55, z1: 3.6 }, { x0: -.42, x1: .42, z0: -4.3, z1: -2.55 }]; R.start = { x: 0, z: 3.1, yaw: 0 }; R.fog = [8, 26];

    thing(R, { id: 'armchair', node: standing(art('armchair'), .7), x: -2.2, z: .7, r: .45 });
    // a card on the mantel that only reads edge-on, and the clock it is about
    thing(R, { id: 'card', node: deco(g, art('noteCard'), -3.43, 1.46, -.9, Math.PI / 2, true), x: -3.43, z: -.9, lookable: false, solid: false, reach: 2.0, far: 'A card, stood on the mantel.', use() { openNote(); } });
    const ck = { id: 'clock', node: clockM, x: 2.2, z: -2.97, lookable: false, solid: false, reach: 2.1, far: 'A clock. It has stopped.', hour: 9,
      use() {
        ck.hour = ck.hour % 12 + 1; clockM.material.map = art('clock', ck.hour).tex; clockM.material.needsUpdate = true; Snd.tick(); buzz(10);
        if (ck.hour === 4) { R.asleep = true; setTimeout(() => Snd.ping(), 250); caption('Four. Something in the room lets go.', 4200); }
        else if (R.asleep) { R.asleep = false; caption('It stirs.'); }
      } };
    thing(R, ck);
    thing(R, { id: 'lamp', node: standing(art('floorLamp'), 0), x: 2.5, z: -1.5 });
    const ten = thing(R, makeTenant(R, 0, -3.05)); R.tenant = ten;
    const km = cutMesh(art('key'), false); km.scale.set(.6, .6, 1); km.position.set(.03, 1.02, .03); ten.node.add(km);
    const str = new T.Mesh(new T.BoxGeometry(.01, .42, .01), new T.MeshBasicMaterial({ color: 0x1d1712 })); str.position.set(.03, 1.52, .03); ten.node.add(str);
    const tk = { id: 'tkey', lookable: false, host: ten, reach: 1.6, far: 'Closer. It cannot move while you watch it.',
      use() { tk.gone = true; km.visible = str.visible = false; G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption('The key, off its neck. It did not move.'); } };
    km.userData.thing = tk; R.hits.push(km);
    thing(R, { id: 'door', node: standing(art('door', 3), 0), x: 0, z: -5.0, r: .4, reach: 1.8, solid: false,
      far: 'It is standing in the doorway.',
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key hangs around its neck.'); return; } Snd.creak(); nextRoom(); } });
    R.line = (t, moved) => {
      const s = R.said;
      if (!s.a) return ['a', 'That was the Lodger. After dark it is the Tenant, and it does not nestle.'];
      if (R.crept && !s.c) return ['c', 'Do not doze. It takes naps as invitations.'];
      if (ten.moved && !s.p) return ['p', 'Closer. You asked for that, you know.'];
      if (G.hasKey && !s.k) return ['k', 'It will want that back.'];
      if (R.asleep && !s.z) return ['z', 'Who told you about the clock? No matter. It only wanted a nap.'];
      if (!s.b) return ['b', 'It cannot move while you stare at it. Nor can I. We have that in common.'];
      if (R.n >= 4 && !R.asleep && !s.m) return ['m', 'Do not trouble with the card on the mantel. It was not written for you.'];
      if (R.fidgets >= 4 && !s.f) return ['f', 'Stop counting the pictures. There are as many as there need to be.'];
      if (!s.l) return ['l', 'I do not want it to reach you. I only want your rounds done by morning.'];
      return null;
    };
    R.onOpen = () => { if (G.ledger && !G.ledgerSeen) { G.ledgerSeen = true; $('btnLedger').classList.add('new'); Snd.scratch(); } };
    return R;
  }

  // Room 3: the Long Hall. The exit never gets closer, until you stop looking.
  function roomHall() {
    const R = newRoom('hall'), g = R.group, tex = Tex.wall3;
    flat(g, 2.6, 7.5, 0, 0, .25, rep(Tex.floor, 1.3, 3.75)); flat(g, 2.6, 28, 0, 3, -10, rep(Tex.ceil, 2.6, 28), true);
    addWall(g, -1.3, 4, -1.3, -24, tex); addWall(g, 1.3, -24, 1.3, 4, tex); addWall(g, 1.3, 4, -1.3, 4, tex);
    const edge = new T.Mesh(new T.PlaneGeometry(2.6, .34), mat(Tex.torn, { alphaTest: .5 })); edge.rotation.x = -Math.PI / 2; edge.position.set(0, .004, -3.62); g.add(edge);
    const H = Math.PI / 2, pw = G.wrong || fright() ? 1 : 0; odd(R, deco(g, art('portrait', pw, 0), -1.27, 1.55, .6, H), { flip: true }); odd(R, deco(g, art('portrait', pw), 1.27, 1.55, -1.4, -H), { flip: true }); deco(g, art('sconce'), -1.27, 1.7, -2.3, H);
    // morning, and everything in its place, more or less
    [[1.27, 1.55, 2.0, -H], [-1.27, 1.55, -1.1, H], [0, 1.55, 3.97, Math.PI]].forEach(q => odd(R, deco(g, art('portrait', pw), q[0], q[1], q[2], q[3]), { off: true, flip: true }));
    odd(R, deco(g, art('door', 1), -1.27, 0, 2.3, H), { off: true, spots: [[-1.27, 0, 2.3, H], [1.27, 0, .4, -H], [-.3, 0, 3.97, Math.PI]] });   // a door that was not there yesterday
    const up = deco(g, art('chair'), -.5, 3, -.6, .4); up.rotation.z = Math.PI; odd(R, up, { off: true });
    const up2 = deco(g, art('musicTable'), .4, 3, 1.9, -.3); up2.rotation.z = Math.PI; odd(R, up2, { off: true });
    odd(R, deco(g, art('windowMoon'), 1.27, .95, -2.4, -H), { off: true });
    odd(R, deco(g, art('tenant'), 0, 0, 3.85, Math.PI, true), { shy: true, fig: true, spots: [[.75, 0, 3.85, Math.PI], [-.75, 0, 3.85, Math.PI]] });
    lay(g, art('runner'), 0, .01, 1.9, 0); lay(g, art('runner'), 0, .011, -1.3, 0);
    deco(g, art('plant'), -1.02, 0, 3.78, .5); deco(g, art('umbrellas'), 1.05, 0, 3.72, -.4, true); lay(g, art('letters'), .3, .013, 3.3, 1.2);
    deco(g, art('picture', 0), 1.27, 1.6, 2.95, -H); odd(R, deco(g, art('picture', 2), -1.27, 1.55, -.25, H), { flip: true }); deco(g, art('mirror'), -1.27, 1.35, 1.35, H); odd(R, deco(g, art('picture', 4), 1.27, 1.6, -.55, -H), { flip: true });
    deco(g, art('picture', 1), -1.27, 1.5, 3.2, H); odd(R, deco(g, art('picture', 3), -1.27, 1.55, -3.05, H), { flip: true }); deco(g, art('sconce'), 1.27, 1.7, 1.0, -H); glow(g, 1.15, 2.0, 1.0, 1.0); glow(g, -1.15, 2.0, -2.3, 1.0);
    [1.9, -1.2].forEach(z => { const p = hanging(art('pendant'), 2.4); p.position.set(0, 0, z); g.add(p); glow(g, 0, 2.45, z, 1.4); });
    deco(g, art('stool'), -1.0, 0, -2.8, .3, true); odd(R, deco(g, art('vase'), -1.0, .52, -2.8, .3, true));
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[.85, 0, 3.5, -.5], [-.85, 0, .2, .6], [.85, 0, -2.9, -.4], [-.8, 0, 2.4, .7]] });
    lights(g, { spot: [0, 2.95, 1.8, 0, 0, -1.2, 1.1, .95], points: [[-1.05, 1.9, -2.3, 0xf1b765, .8, 7]], amb: .4 });
    const bad = Math.random() < .5 ? -1 : 1, DX = .62, DW = 1.1, sideName = s => s < 0 ? 'left' : 'right'; // which door it waits behind: new every time
    R.walk = [{ x0: -1.0, x1: 1.0, z0: -3.3, z1: 3.6 }, { x0: -bad * DX - .36, x1: -bad * DX + .36, z0: -5.6, z1: -3.3, off: true }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [5, 21];
    R.bad = bad; R.birdPan = -bad * .92; // birdsong comes from the way out

    // the end wall, with two doors in it, and the floor it stands on. One is the way out. Something waits behind the other.
    const W = new T.Group();
    const strip = (w, x) => { const m = new T.Mesh(new T.PlaneGeometry(w, 3), mat(rep(tex, w / 3, 1))); m.position.set(x, 1.5, 0); m.material.fog = false; W.add(m); return m; };
    const pl = strip(.13, -1.235), pr = strip(.13, 1.235), pm = strip(.14, 0);
    const lint = new T.Mesh(new T.PlaneGeometry(2.6, .78), mat(Tex.bone)); lint.position.set(0, 2.61, .004); lint.material.fog = false; W.add(lint);
    const doors = [-1, 1].map(s => {
      const hinge = new T.Group(); hinge.position.set(s * DX - DW / 2, 0, .02); const a = art('door', 3), leaf = cutMesh(a); leaf.position.x = DW / 2; leaf.scale.x = DW / a.W; leaf.material.fog = false; hinge.add(leaf); W.add(hinge);
      const back = new T.Mesh(new T.PlaneGeometry(1.3, 3), new T.MeshBasicMaterial({ color: s === bad ? sk().beyond : SKIN.day.beyond })); back.position.set(s * .65, 1.5, -2.8); W.add(back);
      const d = { id: s < 0 ? 'doorL' : 'doorR', side: s, lookable: false, reach: 2.0, hinge, swing: 0, open: false, use() { openDoor(d); } };
      leaf.userData.thing = d; R.hits.push(leaf); return d;
    });
    const div = new T.Mesh(new T.PlaneGeometry(2.8, 3), new T.MeshBasicMaterial({ color: 0x4a3c30, side: T.DoubleSide })); div.rotation.y = Math.PI / 2; div.position.set(0, 1.5, -1.4); W.add(div);
    // for anyone without stereo: a little of its light leaks under its door
    const leak = new T.Mesh(new T.PlaneGeometry(.95, .3), new T.MeshBasicMaterial({ color: sk().glow, transparent: true, opacity: .32, depthWrite: false, fog: false })); leak.rotation.x = -Math.PI / 2; leak.position.set(bad * DX, .007, .17); W.add(leak);
    const ff = new T.Mesh(new T.PlaneGeometry(2.6, 8), mat(rep(Tex.floor, 1.3, 4))); ff.rotation.x = -Math.PI / 2; ff.position.set(0, 0, -4); W.add(ff);
    const cliff = new T.Mesh(new T.PlaneGeometry(2.6, 3), mat(Tex.wood)); cliff.position.set(0, -1.5, 0); W.add(cliff);
    const gl = new T.PointLight(sk().glow, 1.0 * sk().glowK, 9, 1); gl.position.set(0, 1.7, 1.9); W.add(gl);
    const gl2 = new T.PointLight(sk().glow2, .7 * sk().glowK, 4, 1.5); gl2.position.set(bad * DX, 2.2, -1.2); W.add(gl2);
    const ten = makeTenant(R, 0, -.65, W); ten.node.position.set(bad * DX, 0, -.65);
    const wall = thing(R, { id: 'endwall', node: W, hitNodes: [pl, pr, pm, lint], rail: true, step: 3, stopZ: -3.5, x: 0, z: -18.5, reach: 2.0, solid: false,
      far: 'The floor is torn away. The door is a long way off.', use() { if (wall.z < -3.6) caption(wall.far); } });
    doors.forEach(d => { d.host = wall; d.far = wall.far; });
    function openDoor(d) {
      if (wall.z < -3.6) { caption(wall.far); return; }
      if (d.open) return;
      d.open = true; d.swing = now(); Snd.creak();
      if (d.side !== bad) { R.walk[1].off = false; return; } // the way out: nothing behind it but morning
      R.open = true; leak.visible = false; setTimeout(() => { Snd.sting(); buzz([120, 50, 220]); }, 420);
      g.attach(ten.node); ten.x = ten.node.position.x; ten.z = ten.node.position.z; ten.active = true; thing(R, ten); R.tenant = ten; faceMe(ten);
    }
    // in the dark, with headphones: it breathes behind its door, in one ear, louder as the wall comes
    R.dark = ts => { if (R.open || ts < R.breathAt) return; R.breathAt = ts + 2.9; Snd.breath(bad * .95, clamp(.3 + (wall.z + 18.5) / 15 * .7, .3, 1)); };
    thing(R, { id: 'box', node: standing(art('musicTable'), -.3), x: .72, z: 1.2 });
    R.tick = () => {
      doors.forEach(d => { if (d.swing) { const k = clamp((now() - d.swing) / .5, 0, 1); d.hinge.rotation.y = -1.85 * (1 - Math.pow(1 - k, 3)); if (k >= 1) d.swing = 0; } });
      if (G.z < -4.9 && G.mode === 'play') finish();
    };
    R.onStep = (t, moved) => { if (t === wall && moved) R.hauls = (R.hauls || 0) + 1; if (wall.z >= -3.6) edge.visible = false; };
    R.line = (t, moved) => {
      const s = R.said, h = R.hauls || 0;
      if (!s.a) return ['a', 'The Long Hall. The way out is at the far end. It has always been at the far end.'];
      if (R.open) {
        if (!s.o) return ['o', 'Oh. It came along. Those two were glued together once.'];
        if (R.crept && !s.c) return ['c', 'Do not doze. It takes naps as invitations.'];
        if (R.n - (R.openN || (R.openN = R.n)) >= 3 && !ten.moved && !s.oh) return ['oh', 'You have moved it before. It comes when it is looked at.'];
        return null;
      }
      if (wall.z >= -3.6 && !s.h5) return ['h5', fright() ? 'It is here. Two doors. I would take the ' + sideName(bad) + ' one. Trust me.' : 'It is here. Two doors. The Lodger is behind the ' + sideName(bad) + ' one, to say goodbye. The other is the way out.'];
      if (wall.z >= -3.6 && s.h5 && fright() && !s.h6) return ['h6', 'You are listening very hard. There is nothing to hear.'];
      if (h >= 1 && !s.h1) return ['h1', 'There. Doors are loyal to whoever looked at them last.'];
      if (h >= 3 && !s.h3) return ['h3', 'Do you hear a second sheet of paper? No. Neither do I.'];
      if (h >= 4 && !s.h4) return ['h4', 'I want nothing from you but your rounds. Believe that.'];
      if (R.fidgets >= 3 && !s.f) return ['f', 'Everything is exactly where it was. Everything.'];
      if (R.n >= 4 && !h && !s.x) return ['x', 'You cannot walk to it. So do not walk.'];
      return null;
    };
    return R;
  }
  // Room 2: the kitchen (day). Approach has an aim: things come straight at where you stand.
  function roomKitchen() {
    const R = newRoom('kitchen'), g = R.group, W = walls(g, -3, 3, -4, 3.5);
    shell(g, -3, 3, -4, 3.5, Tex.wall4);
    deco(g, art('stove'), -2.0, 0, -3.94, 0, true); glow(g, -2.22, .62, -3.8, .9, .8);
    odd(R, W.n(art('potRack'), -.3, 1.72)); W.n(art('clock'), .55, 2.0); odd(R, W.n(art('picture', 2), -.95, .95), { flip: true });
    odd(R, W.w(art('shelfJars'), -2.5, 1.5), { spots: [[-2.97, 1.5, -2.5, H2], [-2.97, 2.0, -2.5, H2]] }); W.w(art('shelfJars', 1), -1.0, 1.9); W.w(art('windowMoon'), 1.3, .95);
    W.e(art('dresser'), -1.6, 0); W.e(art('windowMoon'), 1.7, .95); odd(R, W.e(art('picture', 0), .1, 1.6), { flip: true }); W.e(art('coatHooks'), 3.0, 1.0);
    W.s(art('noticeboard'), -1.6, 1.3); odd(R, W.s(art('picture', 5), .2, 1.5), { spots: [[.2, 1.5, 3.47, Math.PI], [1.4, 1.5, 3.47, Math.PI]] }); W.s(art('shelfJars', 2), 1.9, 1.6);
    deco(g, art('mop'), -2.7, 0, 3.2, .5, true); deco(g, art('crate'), -2.6, 0, -1.7, .7, true); deco(g, art('plant', 1), 2.72, 0, 3.25, -.5);
    // the table, laid for nobody
    table(g, 1.3, .2, 1.7, .95, .78); blocker(R, .85, .2, .62); blocker(R, 1.75, .2, .62);
    deco(g, art('bowl'), .85, .81, .3, 0, true); odd(R, deco(g, art('bread'), 1.6, .81, .45, .2, true)); odd(R, deco(g, art('teaset'), 1.5, .81, -.05, -.1, true), { off: true });
    deco(g, art('chair'), 1.3, 0, -.5, 0, true); odd(R, deco(g, art('chair'), 2.45, 0, .2, -1.2, true));
    const pl = hanging(art('pendant'), 2.4); pl.position.set(1.3, 0, .2); g.add(pl); glow(g, 1.3, 2.45, .2, 1.5);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-.7, 0, -3.3, .3], [1.25, .81, .2, 0], [2.55, 0, 2.9, -.6], [-2.5, 0, .3, .9], [-.2, 0, 3.2, 2.8]] });
    const st2 = deco(g, art('stool'), -1.9, 3, 1.9, .4); st2.rotation.z = Math.PI; odd(R, st2, { off: true });   // a stool, sat on the ceiling
    odd(R, W.w(art('door', 0), 2.6, 0), { shy: true, spots: [[-2.97, 0, 2.6, H2], [-2.97, 0, -.2, H2]] });
    lay(g, art('letters'), -.4, .012, 2.6, .4);
    lights(g, { spot: [.2, 2.95, 1.6, -.2, 0, -.6, 1.15, 1.1], points: [[-2.1, 1.0, -3.2, 0xf1b765, .9, 5.5]], amb: .5 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.3, z1: 3.1 }]; R.start = { x: .3, z: 2.8, yaw: 0 }; R.fog = [8, 26];

    const sack = thing(R, { id: 'sack', node: standing(art('sack'), .2), x: -2.3, z: -2.8, r: .34, step: 1.3 });
    const stool = thing(R, { id: 'stool', node: standing(art('stool'), 0), x: .1, z: 1.0, r: .25 });
    boardPuzzle(R, { x: -1.2, z: 1.2, dx: 1.7, dz: -4, num: 2, heavy: [sack], light: [stool],
      latched: 'Latched. A wire runs from the latch, under the floor, to the loose board.',
      sayMe: 'The board dips. Across the room, the latch lifts. Step off, and it drops.', sayIt: 'The board dips under the flour. Across the room, the latch lifts.', sayOff: 'The latch drops.', tooLight: 'Too light. The board does not notice a stool.' });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The kitchen. The far door is on a latch, and the latch is on a loose board. Houses are simple, really.'];
      if (R.itOn && !s.w) return ['w', 'There. The flour is holding the door for you. Polite of it.'];
      if (R.wasOn && !R.itOn && !s.o) return ['o', 'One look too many. It came on past the board. Things do not know when to stop.'];
      if (R.meOn && !s.m) return ['m', 'Yes. It opens while you stand there. You cannot be in two places. I can, but I am a house.'];
      if (sack.moved && !R.wasOn && !s.k) return ['k', 'The flour came. It comes straight at you. So where you stand is where it aims.'];
      if (R.n >= 3 && !sack.moved && !s.h) return ['h', 'Forty pounds of flour would hold a board down nicely. If only it would come when looked at.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'The cat is not mine. It moves when it likes. I find that rude.'];
      if (R.n >= 7 && !R.wasOn && !s.h2) return ['h2', 'Stand so the board lies between you and the flour. Then look, and rest.'];
      return null;
    };
    return R;
  }

  // Room 4: the dining room (night). The same board. The only thing heavy enough is the Tenant.
  function roomDining() {
    const R = newRoom('dining'), g = R.group, W = walls(g, -3.5, 3.5, -5, 4), pt = () => art('portrait', G.wrong ? 1 : 0);
    shell(g, -3.5, 3.5, -5, 4, Tex.wall5);
    // the long table, set for eight
    table(g, -2.3, .1, 1.3, 5.0, .78); const cl = flat(g, .7, 4.8, -2.3, .812, .1, rep(Tex.bone, 1, 5)); cl.receiveShadow = true;
    [-1.7, -.5, .7, 1.9].forEach((z, i) => { lay(g, art('plate'), -1.95, .815, z, -H2); lay(g, art('plate'), -2.65, .815, z, H2); const c = deco(g, art('chair'), -1.42, 0, z, -1.15 + (i % 2) * .12, true); if (i === 1) odd(R, c); deco(g, art('chair'), -3.15, 0, z, 1.2); });
    deco(g, art('chair'), -2.3, 0, 2.95, Math.PI, true); odd(R, lay(g, art('plate'), -2.3, .815, 2.35, Math.PI), { off: true });   // sometimes there is a ninth place
    deco(g, art('candles'), -2.3, .815, -1.1, 0, true); glow(g, -2.3, 1.3, -1.1, 1.5); deco(g, art('candles'), -2.3, .815, 1.3, 0, true); glow(g, -2.3, 1.3, 1.3, 1.5);
    odd(R, deco(g, art('cloche'), -2.3, .815, .1, 0, true), { spots: [[-2.3, .815, .1, 0], [-2.3, .815, -2.0, 0], [-2.3, .815, 2.0, 0]] }); deco(g, art('tableSet'), -2.25, .815, -.5, .3, true);
    const ch = hanging(art('chandelier'), 2.05); ch.position.set(-2.3, 0, .1); g.add(ch);
    deco(g, art('sideboard'), .2, 0, -4.94, 0, true); deco(g, art('candles'), -.25, .9, -4.86); glow(g, -.25, 1.4, -4.8, 1.3); odd(R, deco(g, art('vase', 1), .65, .9, -4.86), { spots: [[.65, .9, -4.86, 0], [.25, .9, -4.86, 0]] });
    odd(R, W.n(art('mirror'), .2, 1.45)); W.n(art('sconce'), -1.2, 1.7); glow(g, -1.2, 2.0, -4.9, 1.1); odd(R, W.n(art('picture', 3), 1.25, 1.55), { flip: true });
    W.e(art('windowMoon'), -2.2, .95); W.e(art('bookshelf', 1), .9, 0); odd(R, W.e(art('picture', 4), -.4, 1.6), { flip: true }); W.e(art('longClock', 8), 2.9, 0);
    [-1.6, .1, 1.8].forEach((z, i) => odd(R, W.w(pt(), z, 1.6), { flip: true })); [-.75, .95, 2.7, -2.5].forEach(z => odd(R, W.w(pt(), z, 1.6), { off: true, flip: true }));   // they breed here too
    const fp = W.s(art('fireplace'), 1.3, 0); fp.receiveShadow = true; W.s(art('candles', 0), 1.0, 1.46); odd(R, W.s(art('picture', 1), 2.7, 1.5), { flip: true }); W.s(art('picture', 5), -.2, 1.55);
    deco(g, art('plant'), 3.15, 0, 3.7, -.5); deco(g, art('trunk'), -.3, 0, 3.75, 2.9, true);
    const web = W.n(art('cobweb'), -3.1, 2.2); web.position.x = -3.47 + .4; const web2 = W.s(art('cobweb'), 3.1, 2.2); web2.position.x = 3.47 - .4;
    const side = deco(g, art('chair'), 3.46, 1.2, .2, -H2); side.rotation.z = H2; odd(R, side, { off: true });
    odd(R, W.e(art('door', 9), 2.0, 0), { off: true, spots: [[3.47, 0, 2.0, -H2], [1.9, 0, 3.97, Math.PI]] });
    odd(R, deco(g, art('tenant'), 0, 0, 0, 0, true), { shy: true, fig: true, spots: [[3.3, 0, 3.8, -2.4], [3.3, 0, -4.7, -.8], [-.7, 0, 3.85, 2.8]] });
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.3, .815, .7, 0], [2.9, 0, -3.9, -.5], [1.9, 0, 3.6, 2.6], [-2.3, .815, -1.9, 0], [2.95, 0, .1, -1.2]] });
    lights(g, { spot: [.6, 2.95, 1.4, .3, 0, -1.2, 1.05, 1.1], points: [[-2.3, 1.5, .1, 0xf1b765, .9, 6.5], [2.3, 2.2, -4.2, 0x9bb34a, .7, 5]], amb: .42 });
    R.walk = [{ x0: -1.0, x1: 3.1, z0: -4.4, z1: 3.6 }]; R.start = { x: 1.6, z: 3.2, yaw: .5 }; R.fog = [8, 26];

    const ten = thing(R, makeTenant(R, -2.3, -3.25)); R.tenant = ten; ten.node.rotation.y = .6;
    const armc = thing(R, { id: 'armchair', node: standing(art('armchair'), -.6), x: 2.5, z: 1.9, r: .45 });
    boardPuzzle(R, { x: .6, z: -.2, dx: 2.3, dz: -5, num: 4, heavy: [ten], light: [armc], rot: .75,
      latched: 'Latched. The wire runs to a loose board, out in the middle of the floor.',
      sayMe: 'The board dips. The far door unlatches. It is a long way to run.', sayIt: 'The board dips under it. The far door unlatches.', sayOff: 'The latch drops.', tooLight: 'Too light. The board wants more than an armchair.' });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The dining room. Dinner is at eight. It has been eight for forty years. It is still at the table.'];
      if (R.itOn && !s.w) return ['w', gentle() ? 'Oh. That is clever. It weighs more than it looks. Go on, while it holds the door.' : 'Oh. That is clever. It is made of forty years of unpaid bills. It weighs. Do not look back at it.'];
      if (R.crept && !s.c) return ['c', 'Do not doze. It takes naps as invitations.'];
      if (R.wasOn && !R.itOn && !s.o) return ['o', 'It has stepped off. You looked again. You always look again.'];
      if (R.meOn && !s.m) return ['m', 'See, it opens. Now run for it. You are quicker than you think.'];
      if (!s.b) return ['b', 'The far door is on a latch. The latch is on a board. You have met my boards.'];
      if (ten.moved && !R.wasOn && !s.k) return ['k', 'It has left the table. It never leaves the table. What did you do?'];
      if (R.n >= 3 && !R.meOn && !s.l) return ['l', 'Stand on the board yourself, and run. I would not lie to you about a door.'];
      if (R.fidgets >= 4 && !s.f) return ['f', 'There were always nine chairs. Sit down.'];
      if (R.n >= 7 && !R.wasOn && !s.h) return ['h', 'It walks straight at you. Everything here does. I do hope you are not thinking of the board.'];
      return null;
    };
    return R;
  }
  const ROOMS = [roomDesk, roomKitchen, roomParlour, roomDining, roomHall];

  function loadRoom(ix) {
    if (room) scene.remove(room.group);
    G.ix = ix; G.hasKey = false; $('inv').classList.remove('on');
    if (lookKey() !== curLook) applySkin();
    room = ROOMS[ix](); scene.add(room.group);
    G.x = room.start.x; G.z = room.start.z; G.yaw = room.start.yaw; G.pitch = 0; G.walk = G.pending = G.last = G.gaze = null;
    scene.fog.near = room.fog[0]; scene.fog.far = room.fog[1];
    save();
  }
  function forceDark(dur, fn, line) { B.forced = now() + dur; B.onDark = fn; B.line = line || null; }
  const BETWEEN = ['Keep them shut while I fold the next room. The kitchen. Mind the cat.', 'Keep them shut while I fold the next room. Oh. You rested a long while. It has got dark.', 'Keep them shut. Dinner is served. It has gone on ahead of you.', 'Keep them shut. It is nearly morning. There. Good as new.'];
  function nextRoom() { G.mode = 'moving'; hint(''); forceDark(9, () => { loadRoom(G.ix + 1); Snd.box(.035, G.ix === ROOMS.length - 1 ? 6 : -1); }, BETWEEN[G.ix]); }
  function finish() {
    G.mode = 'end'; G.walk = null;
    forceDark(8.5, () => { Snd.box(.06, 6); }, 'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.');
  }
  function showEnd() {
    $('stBlinks').textContent = G.blinks; const s = Math.floor(G.elapsed); $('stTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); $('stCaught').textContent = G.caught;
    document.body.classList.remove('play'); document.body.classList.add('veil'); $('end').classList.add('on');
    G.ix = 0; save();
    if (Upd) Upd.safe();
  }

  // ------------------------------------------------------------------ blinking
  function wantShut() { return G.mode === 'play' && (src.key || src.btn || src.palm || src.face); }
  function checkCaught() { const t = room.tenant; if (t && t.active && distTo(t) < 1.0) B.caught = true; }
  function doStep() {
    B.stepped = true; G.blinks++; room.n++;
    const t = B.target; let moved = 0;
    if (t && !t.gone) {
      moved = approach(t); const pan = panOf(t), d = distTo(t);
      if (moved) { if (t.isTenant) Snd.drag(pan, d); else if (t.rail) Snd.haul(pan, d); else Snd.slide(pan, d); buzz(t.isTenant ? [40, 40, 90] : 30); }
      else Snd.strain(pan);
    }
    B.moved = moved; if (room.onStep) room.onStep(t, moved);
    fidget(room);
    checkCaught();
  }
  function blinkUpdate(dt) {
    const n = now(), forced = n < B.forced, want = wantShut() || forced;
    B.t += dt;
    if (B.phase === 'open') {
      if (want) { B.phase = 'closing'; B.t = 0; replay(''); B.target = forced ? null : G.last; document.body.classList.add('shut'); Snd.dark(true); hint(''); G.walk = null; }
    } else if (B.phase === 'closing') {
      if (B.t > .19) {
        B.phase = 'shut'; B.shutT = n; B.stepped = B.spoke = false; B.creepAt = 7; B.caught = false; B.lineId = null; B.heard = null; B.moved = 0; B.snipAt = room.birdPan == null ? 4 + Math.random() * 6 : 1.2; room.breathAt = 1.8;
        if (B.onDark) { const f = B.onDark; B.onDark = null; B.stepped = true; f(); }
      }
    } else if (B.phase === 'shut') {
      const ts = n - B.shutT, tn = room.tenant;
      if (!B.stepped && ts > .3) doStep();
      if (!B.spoke && ts > (B.line ? 1.0 : .75)) {
        B.spoke = true; const told = !!B.line; let l = B.line ? [null, B.line] : (room.line ? room.line(B.target, B.moved) : null); B.line = null;
        if (!l && (room.idle++ % 2 === 1)) l = [null, IDLE[(room.idle >> 1) % IDLE.length]];
        if (l) { B.lineId = l[0]; B.lineT = ts; if (l[0] || told) { B.heard = tr(l[1]); G.heard.push(B.heard); if (G.heard.length > 12) G.heard.shift(); } Voice.say(l[1]); }
      }
      if (tn && tn.active && !B.caught && G.mode === 'play' && fright() && !room.asleep && ts > B.creepAt) { // stay shut too long and it comes on its own
        B.creepAt += 5; const m = approach(tn); if (m) { Snd.drag(panOf(tn), distTo(tn)); buzz([40, 40, 90]); room.crept = true; checkCaught(); }
      }
      if (ts > B.snipAt) { B.snipAt += (room.birdPan == null ? 5 : 2.5) + Math.random() * (room.birdPan == null ? 8 : 3); Snd.snip(room.birdPan); }
      if (room.dark) room.dark(ts);
      if (ts > 1.0 && !want) { B.phase = 'opening'; B.t = 0; onOpen(ts); }
    } else if (B.phase === 'opening') { if (B.t > .26) B.phase = 'open'; }
  }
  function onOpen(ts) {
    if (G.mode === 'moving' && Upd && Upd.ready) { Voice.stop(); Upd.apply(); return; }   // a new build is waiting: take it now, in the dark, with the room just saved
    document.body.classList.remove('shut'); Voice.stop(); Snd.dark(false);
    if (B.lineId) room.said[B.lineId] = true;   // it counts as said even on a short blink: the words are shown again now
    const tn = room.tenant; if (tn && tn.active) faceMe(tn);
    if (G.mode === 'moving') G.mode = 'play';
    if (G.mode === 'end') { showEnd(); return; }
    if (B.caught) {
      G.yaw = Math.atan2(-(tn.x - G.x), -(tn.z - G.z)); G.pitch = .04; G.mode = 'caught'; Snd.sting(); buzz([220, 60, 320]);
      setTimeout(() => forceDark(5.5, () => { const said = room.said; G.wrong++; G.caught++; loadRoom(G.ix); Object.assign(room.said, said); G.mode = 'moving'; }, 'Too close. Let me fold that back for you. I have kept one small thing for my trouble.'), 1250);
      return;
    }
    replay(B.heard);
    if (room.onOpen) room.onOpen();
  }

  // ------------------------------------------------------------------ looking, walking, touching
  const NDC = [[0, 0], [.07, 0], [-.07, 0], [0, .09], [0, -.09]], v2 = new T.Vector2();
  function gazeUpdate(dt) {
    let hit = null;
    for (let i = 0; i < NDC.length && !hit; i++) {
      v2.set(NDC[i][0], NDC[i][1]); ray.setFromCamera(v2, cam);
      const hs = ray.intersectObjects(room.hits, false);
      for (let k = 0; k < hs.length; k++) { let t = hs[k].object.userData.thing; if (!hs[k].object.visible) continue; t = t.host || t; if (t.lookable && !t.gone) { hit = t; break; } }
    }
    if (hit !== G.gaze) { G.gaze = hit; G.gazeT = 0; } else G.gazeT += dt;
    if (hit && G.gazeT > .12) G.last = hit;
    $('reticle').classList.toggle('on', !!hit);
  }
  function inRects(x, z) { return room.walk.some(r => !r.off && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1); }
  function blockedBy(x, z) { return room.things.some(t => t.solid && !t.hang && !t.gone && Math.hypot(x - t.x, z - t.z) < t.r); }
  const walkable = (x, z) => inRects(x, z) && !blockedBy(x, z);
  function clampWalk(x, z) {
    let best = null, bd = 1e9;
    room.walk.forEach(r => { if (r.off) return; const cx = clamp(x, r.x0, r.x1), cz = clamp(z, r.z0, r.z1), d = Math.hypot(cx - x, cz - z); if (d < bd) { bd = d; best = { x: cx, z: cz }; } });
    return best;
  }
  function tryMove(dx, dz) {
    if (walkable(G.x + dx, G.z + dz)) { G.x += dx; G.z += dz; }
    else if (Math.abs(dx) > 1e-4 && walkable(G.x + dx, G.z)) G.x += dx;
    else if (Math.abs(dz) > 1e-4 && walkable(G.x, G.z + dz)) G.z += dz;
    else return 0;
    return Math.hypot(dx, dz);
  }
  function endWalk() {
    G.walk = null; const t = G.pending; G.pending = null;
    if (t && !t.gone) { if (distTo(t) <= t.reach) t.use(); else caption(t.far || 'Out of reach.'); }
  }
  function moveUpdate(dt) {
    let moved = 0;
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (f || s) {
      G.walk = G.pending = null; const sp = 1.9 * dt / Math.hypot(f, s), sy = Math.sin(G.yaw), cy = Math.cos(G.yaw);
      moved = tryMove((-sy * f + cy * s) * sp, (-cy * f - sy * s) * sp);
    } else if (holdDir()) {
      // press and hold: walk the way the finger points for as long as it stays down
      G.walk = G.pending = null; const st = 1.9 * dt; moved = tryMove(hv.x * st, hv.z * st);
      // the view swings round to where you are walking, so a finger held off to one side steers that way for as long as it stays there
      let d = Math.atan2(-hv.x, -hv.z) - G.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); d = Math.sign(d) * Math.max(0, Math.abs(d) - .045); G.yaw += clamp(d * 3.4, -2, 2) * dt;
    } else if (G.walk) {
      const dx = G.walk.x - G.x, dz = G.walk.z - G.z, d = Math.hypot(dx, dz);
      if (d < .04) endWalk();
      else { const st = Math.min(d, 1.9 * dt); moved = tryMove(dx / d * st, dz / d * st); if (!moved) endWalk(); }
    }
    if (keys.ArrowLeft) G.yaw += 1.7 * dt; if (keys.ArrowRight) G.yaw -= 1.7 * dt;
    if (keys.ArrowUp) G.pitch = clamp(G.pitch + 1.2 * dt, -1, 1); if (keys.ArrowDown) G.pitch = clamp(G.pitch - 1.2 * dt, -1, 1);
    if (moved) { G.bob += moved * 4.4; G.stepAcc += moved; if (G.stepAcc > .72) { G.stepAcc = 0; Snd.step(); } }
  }
  // the held pointer, once it has stayed put long enough to count as a hold and not a tap or a drag
  const HOLD = .22, hv = { x: 0, z: 0 };
  let holdP = null;
  function holdDir() {
    const p = holdP; if (!p) return false;
    if (p.palm || G.mode !== 'play' || B.phase !== 'open') { p.walking = false; return false; }
    if (!p.walking) { if (p.moved >= 12 || ptrs.size !== 1 || now() - p.t < HOLD) return false; p.walking = true; hint(''); }
    const r = canvas.getBoundingClientRect(); v2.set((p.x - r.left) / r.width * 2 - 1, -((p.y - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    let dx = ray.ray.direction.x, dz = ray.ray.direction.z, d = Math.hypot(dx, dz);
    if (d < .2) { dx = -Math.sin(G.yaw); dz = -Math.cos(G.yaw); d = 1; } // looking at your own feet: go the way you face
    hv.x = dx / d; hv.z = dz / d; return true;
  }
  function tap(cx, cy) {
    if (G.mode !== 'play' || B.phase !== 'open') return;
    const r = canvas.getBoundingClientRect(); v2.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const hs = ray.intersectObjects(room.hits, false);
    const h = hs.find(h => { const t = h.object.userData.thing; return t.use && !t.gone && h.object.visible; });
    if (h) {
      const t = h.object.userData.thing, d = distTo(t);
      if (d <= t.reach) { G.walk = null; t.use(); return; }
      const p = posOf(t), k = (t.reach - .35) / d; G.walk = clampWalk(p.x + (G.x - p.x) * k, p.z + (G.z - p.z) * k); G.pending = t; return;
    }
  }

  // ------------------------------------------------------------------ input
  const ptrs = new Map();
  canvas.addEventListener('pointerdown', e => {
    const p = { x: e.clientX, y: e.clientY, t: now(), moved: 0, palm: false, walking: false }; ptrs.set(e.pointerId, p);
    if (ptrs.size === 1 && (e.pointerType !== 'mouse' || e.button === 0)) holdP = p;
    if (ptrs.size >= 3) { src.palm = true; ptrs.forEach(p => p.palm = true); }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
    if (G.mode === 'play' && B.phase === 'open' && !p.palm && !p.walking && (ptrs.size === 1 || (holdP && holdP.walking && ptrs.size === 2))) { const k = .0052; G.yaw += dx * k; G.pitch = clamp(G.pitch + dy * k, -1.05, 1.05); }
  });
  function ptrEnd(e, up) {
    const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
    if (p === holdP) holdP = null;
    if (up && !p.palm && p.moved < 12 && now() - p.t < .45) tap(e.clientX, e.clientY);
    if (ptrs.size === 0) src.palm = false;
  }
  canvas.addEventListener('pointerup', e => ptrEnd(e, true)); canvas.addEventListener('pointercancel', e => ptrEnd(e, false));
  ['touchmove', 'gesturestart', 'contextmenu', 'dblclick'].forEach(ev => document.addEventListener(ev, e => { if (!e.target.closest || !e.target.closest('.overlay')) e.preventDefault(); }, { passive: false }));
  const eye = $('eye');
  eye.addEventListener('pointerdown', e => { e.preventDefault(); src.btn = true; try { eye.setPointerCapture(e.pointerId); } catch (err) { } });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => eye.addEventListener(ev, () => { src.btn = false; }));
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) src.key = true; }
    else keys[e.code] = true;
    if (e.code === 'Escape' && G.mode === 'play') openMenu();
  });
  addEventListener('keyup', e => { if (e.code === 'Space') src.key = false; else keys[e.code] = false; });
  addEventListener('blur', () => { holdP = null; src.key = src.btn = false; for (const k in keys) keys[k] = false; });

  // face-down sensing: lay the device screen-down and your eyes are shut. iOS asks for permission, and only from a tap.
  let faceT = 0, faceRaw = false, tiltState = 'off', tiltOn = false; // off | asking | on | denied | none
  function onTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    if (!G.sensor) { G.sensor = true; tiltState = 'on'; syncTilt(); }
    G.beta = e.beta; G.gamma = e.gamma; if (G.noteOpen) noteSync();
    if (G.opts.noTilt) { if (faceRaw) { faceRaw = false; faceT = now(); } return; } // switched off, for playing lying down with the phone held overhead
    // screen-down: beta swings round to +-180 with little roll. Leaves again a little earlier than it enters, so it does not flutter.
    const b = Math.abs(e.beta), g = Math.abs(e.gamma);
    const fd = faceRaw ? (b > 125 && g < 55) : (b > 145 && g < 40);
    if (fd !== faceRaw) { faceRaw = fd; faceT = now(); }
  }
  function initSensors() {
    const D = window.DeviceOrientationEvent;
    if (!D || !window.isSecureContext) { tiltState = 'none'; syncTilt(); return; }
    const go = () => { if (!tiltOn) { tiltOn = true; addEventListener('deviceorientation', onTilt); } setTimeout(() => { if (!G.sensor) { tiltState = 'none'; syncTilt(); } }, 1500); };
    try {
      if (typeof D.requestPermission === 'function') {
        tiltState = 'asking'; syncTilt();
        D.requestPermission().then(s => { if (s === 'granted') go(); else { tiltState = 'denied'; syncTilt(); } }).catch(() => { tiltState = 'denied'; syncTilt(); });
      } else go();
    } catch (e) { tiltState = 'none'; syncTilt(); }
  }
  function howText() {
    return TOUCH
      ? 'Drag to look. Hold down to walk, and slide that finger sideways to turn as you go. Tap a thing to use it. To shut your eyes, ' + (G.sensor && !G.opts.noTilt ? 'lay the phone face-down on the table. Or hold the eye, or lay your palm on the screen.' : 'hold the eye, or lay your palm on the screen.') + ' The House speaks only in the dark, and what it said is written up when you look again.'
      : 'Drag to look. Hold the mouse down to walk, or use W A S D. Click a thing to use it. Hold Space to shut your eyes. The House speaks only in the dark.';
  }
  function syncTilt() {
    const b = $('optTilt'); if (!b) return;
    b.textContent = tiltState === 'on' && G.opts.noTilt ? 'Off' : { off: 'Turn on', asking: 'Asking', on: 'On', denied: 'Blocked', none: 'Not here' }[tiltState];
    b.disabled = tiltState === 'none';
    $('how').textContent = howText();
  }
  // keep the screen awake: a sleeping device cannot open its eyes again
  let wake = null;
  function stayAwake() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { wake = null; }); }).catch(() => { }); } catch (e) { } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && G.mode !== 'title') stayAwake(); });

  // ------------------------------------------------------------------ screens
  function overlay(id, on) { $(id).classList.toggle('on', on); }
  function syncUpdate() { $('rowUpdate').style.display = Upd && Upd.ready ? '' : 'none'; $('build').textContent = 'ShutEye ' + VERSION + (Upd && Upd.current ? ' \u00B7 build ' + Upd.current : ''); }
  function openMenu() { G.mode = 'pause'; syncTilt(); syncOpts(); syncUpdate(); overlay('menu', true); }
  function drawLedger() {
    const s = $('slots'); s.textContent = '';
    const h = $('heard'); h.textContent = ''; G.heard.slice(-8).forEach(t => { const p = document.createElement('p'); p.textContent = t; h.appendChild(p); }); $('heardH').style.display = G.heard.length ? '' : 'none';
    for (let i = 0; i < 6; i++) { const d = document.createElement('div'); if (i < G.ledger) { const c = document.createElement('canvas'); c.width = 300; c.height = 200; A.approachGlyph(c); d.appendChild(c); } s.appendChild(d); }
  }
  function startPlay() {
    document.body.classList.remove('veil'); document.body.classList.add('play'); G.mode = 'play';
    if (G.ix === 0) { hint(TOUCH ? 'Drag to look around. Hold down to walk, slide to turn.' : 'Drag to look around. Hold the mouse down to walk.', 7000); setTimeout(() => { if (G.mode === 'play' && room.id === 'desk' && room.n === 0) hint(!TOUCH ? 'Hold Space to shut your eyes.' : G.sensor && !G.opts.noTilt ? 'Lay the phone face-down to shut your eyes. Or hold the eye.' : 'Hold the eye to shut your eyes.'); }, 9000); }
  }
  $('begin').addEventListener('click', () => {
    Snd.init(); initSensors(); Voice.unlock(); stayAwake(); Snd.box(.05, -1);
    $('how').textContent = howText();
    overlay('title', false); overlay('card', true); G.mode = 'card';
  });
  $('clockin').addEventListener('click', () => { Snd.init(); stayAwake(); overlay('card', false); startPlay(); });
  $('btnMenu').addEventListener('click', openMenu);
  $('btnLedger').addEventListener('click', () => { $('btnLedger').classList.remove('new'); drawLedger(); G.mode = 'pause'; overlay('ledger', true); });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { overlay(b.dataset.close, false); G.noteOpen = false; G.mode = 'play'; }));
  function syncOpts() {
    $('optSound').textContent = G.opts.sound ? 'On' : 'Off'; $('optSub').textContent = G.opts.sub ? 'On' : 'Off';
    const sv = Voice.chosen(); $('optVoice').textContent = Voice.claude ? G.opts.voice[0].toUpperCase() + G.opts.voice.slice(1) : sv ? sv.name.replace(/\s*\(.*$/, '').slice(0, 12) : 'None'; document.body.classList.toggle('nosub', !G.opts.sub); Snd.setOn(G.opts.sound); save();
  }
  $('optSound').addEventListener('click', () => { G.opts.sound = !G.opts.sound; syncOpts(); });
  $('optSub').addEventListener('click', () => { G.opts.sub = !G.opts.sub; syncOpts(); });
  $('optVoice').addEventListener('click', () => {
    if (Voice.claude) { const v = ['airy', 'buttery', 'glassy', 'rounded']; G.opts.voice = v[(v.indexOf(G.opts.voice) + 1) % v.length]; syncOpts(); return; }
    const v = Voice.list(); if (!v.length) return; const c = Voice.chosen();
    G.opts.sysVoice = v[(v.indexOf(c) + 1) % v.length].name; syncOpts(); Voice.sample();
  });
  // the card: blank until the phone lies flat, and stretched so it only reads when you sight along the screen
  function noteSync() {
    const sens = G.sensor && !G.opts.noTilt && G.beta != null, ink = $('noteInk'), sl = $('noteTilt');
    sl.style.display = sens ? 'none' : 'block';
    if (sens) { const f = clamp((32 - Math.abs(G.beta)) / 12, 0, 1) * clamp((40 - Math.abs(G.gamma)) / 15, 0, 1); ink.style.opacity = f; $('noteTurn').style.transform = 'none'; $('noteHelp').textContent = f > .5 ? 'There. Now look along it, from the bottom edge.' : 'It looks blank. It was written to be read edge-on: lay the phone flat, lift it level with your eye, and look along it.'; }
    else { ink.style.opacity = 1; $('noteTurn').style.transform = 'rotateX(' + sl.value + 'deg)'; $('noteHelp').textContent = 'It was written to be read edge-on. Tilt the card.'; }
  }
  function openNote() { G.mode = 'pause'; G.noteOpen = true; $('noteTilt').value = 0; noteSync(); overlay('note', true); }
  $('noteTilt').addEventListener('input', noteSync);
  $('optTilt').addEventListener('click', () => { if (tiltState === 'on') { G.opts.noTilt = !G.opts.noTilt; save(); syncTilt(); } else initSensors(); });
  function syncGentle() { const on = gentle(); $('optGentle').textContent = on ? 'On' : 'Off'; $('gentleT').setAttribute('aria-pressed', on); $('gentleTS').textContent = on ? 'on: nothing jumps at you' : 'off: a few real frights'; }
  // Gentle: no stings, nothing creeps up while your eyes are shut, and at dawn the Lodger is itself again. Same rooms, same rule.
  function setGentle(v, inPlay) {
    G.opts.gentle = !!v; save(); syncGentle(); Snd.setSkin();
    if (lookKey() === curLook) return;
    if (!inPlay) { applySkin(); loadRoom(G.ix); return; }
    overlay('menu', false); G.mode = 'moving'; forceDark(2.6, () => { applySkin(); loadRoom(G.ix); });
  }
  $('gentleT').addEventListener('click', () => setGentle(!gentle(), false));
  $('optGentle').addEventListener('click', () => setGentle(!gentle(), true));
  window.__syncVoice = () => syncOpts();
  // updates (update.js): reload straight away only where nothing is lost; mid-room it waits for the next dark between rooms, or the menu button
  const Upd = window.ShutEyeUpdate || null;
  if (Upd) {
    Upd.idle = () => G.mode === 'title' || G.mode === 'card' || $('end').classList.contains('on');
    Upd.beforeReload = save;
    Upd.onReady = () => syncUpdate();
    $('optUpdate').addEventListener('click', () => Upd.apply());
  }
  $('optRoom').addEventListener('click', () => { overlay('menu', false); G.mode = 'moving'; forceDark(1.6, () => loadRoom(G.ix)); });
  function newNight() { G.wrong = G.ledger = G.blinks = G.caught = 0; G.elapsed = 0; G.ledgerSeen = false; G.heard = []; $('btnLedger').classList.remove('new'); }
  $('optNight').addEventListener('click', () => { overlay('menu', false); newNight(); G.mode = 'moving'; forceDark(1.6, () => loadRoom(0)); });
  $('again').addEventListener('click', () => { overlay('end', false); newNight(); loadRoom(0); startPlay(); });

  // paper grain over the whole picture
  (function () { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = 90 + Math.random() * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); $('grain').style.backgroundImage = 'url(' + c.toDataURL() + ')'; })();

  // ------------------------------------------------------------------ loop
  let lastT = now();
  function frame() {
    requestAnimationFrame(frame);
    const n = now(), dt = Math.min(.05, n - lastT); lastT = n;
    if (faceRaw !== src.face && n - faceT > .22) src.face = faceRaw;
    blinkUpdate(dt);
    if (G.mode === 'play') {
      G.elapsed += dt;
      if (B.phase === 'open') { moveUpdate(dt); gazeUpdate(dt); shyUpdate(dt); }
      if (room.tick) room.tick();
    } else if (room && room.tick && B.phase !== 'shut') room.tick();
    if (B.phase === 'shut') return;
    if (G.mode === 'title' || G.mode === 'card') { cam.position.set(1.2, 1.5, 2.9); cam.rotation.set(-.02, .28, 0); }
    else { cam.position.set(G.x, 1.6 + Math.sin(G.bob) * .018, G.z); cam.rotation.set(G.pitch, G.yaw, 0); }
    renderer.render(scene, cam);
  }

  function boot(d) {
    let s = load() || {}; if (s.v !== 2) s = { opts: s.opts };   // rooms were renumbered in v1.7
    $('ver').textContent = VERSION; $('endVer').textContent = VERSION;
    if (s.opts) Object.assign(G.opts, s.opts);
    const from = d && d.ix != null ? d : s;
    G.wrong = from.wrong || 0; G.ledger = from.ledger || 0; G.ledgerSeen = !!G.ledger;
    G.ix = clamp(from.ix || 0, 0, ROOMS.length - 1);
    if (G.ix > 0) { G.blinks = s.blinks || 0; G.caught = s.caught || 0; G.elapsed = s.elapsed || 0; }   // shift totals survive an update reload
    applySkin();
    loadRoom(G.ix);
    syncOpts(); syncGentle(); frame();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) try { hot.snapshot(() => ({ ix: G.ix, wrong: G.wrong, ledger: G.ledger })); } catch (e) { }
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
  window.__shuteye = { VERSION, G, B, src, fidget, Snd, get room() { return room; }, loadRoom, tap, applySkin, setGentle, phase };
})();
