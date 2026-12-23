const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const live = new Map();
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...live.values()].map(([x, y, id]) => ({ x, y, id, radiusX: 1, radiusY: 1 })) });
  const down = async (x, y, id) => { live.set(id, [x, y, id]); await send('touchStart'); };
  const move = async (x, y, id) => { live.set(id, [x, y, id]); await send('touchMove'); };
  const up = async id => { const p = live.get(id); live.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: p[0], y: p[1], id, radiusX: 1, radiusY: 1 }] }); };
  const wait = ms => page.waitForTimeout(ms);
  await page.goto('http://localhost:8765/'); await wait(400);
  await down(400, 200, 1); await up(1); await wait(100);
  const hand = (cx, cy) => [[cx - 105, cy + 8], [cx - 35, cy - 14], [cx + 35, cy - 10], [cx + 100, cy + 10]];
  for (const [i, [x, y]] of hand(440, 292).entries()) live.set(20 + i, [x, y, 20 + i]); await send('touchStart'); await wait(1300); live.clear(); await send('touchEnd'); await wait(150);
  for (const [i, [x, y]] of hand(450, 97).entries()) live.set(30 + i, [x, y, 30 + i]); await send('touchStart'); await wait(1300); live.clear(); await send('touchEnd'); await wait(2600);
  console.log('phase', await page.evaluate(() => App.state().phase), 'strip', JSON.stringify(await page.evaluate(() => App.state().octStrip)));
  await page.evaluate(() => {
    App.setRaga('shankarabharanam');
    window.__p = [];
    for (const k of ['noteOn', 'glide', 'shift']) { const f = AudioEngine[k]; AudioEngine[k] = (key, midi, ...a) => { window.__p.push((window.__tag ? (window.__t0 = window.__t0 || performance.now(), Math.round(performance.now() - window.__t0) + (k === 'noteOn' ? 'on:' : k === 'glide' ? '~' : 'sh:')) : '') + Music.labelOf(CONFIG.music.raga, Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave)))); return f(key, midi, ...a); }; }
  });
  const Z = await page.evaluate(() => { const m = App.state().model; const o = {}; for (const h of ['lower', 'upper']) o[h] = Inference.FINGERS.map(f => m.halves[h].zones[f]); return o; });
  const got = async label => { console.log(label.padEnd(50), await page.evaluate(() => window.__p.join(' '))); await page.evaluate(() => { window.__p = []; }); };
  const tap = async (h, i, id) => { await down(Z[h][i].x, Z[h][i].y, id); await wait(60); await up(id); await wait(80); };
  // ---- feature 1: the strip moves only the far half
  await tap('lower', 0, 100); await tap('upper', 2, 101); await got('no strip: Sa Ni');
  await down(45, 330, 5); await wait(40);
  await tap('lower', 0, 102); await tap('upper', 2, 103); await tap('upper', 1, 104); await tap('upper', 0, 105); await got('LOW held: S N D P  -> want Sa N. D. P.');
  await tap('upper', 2, 106); await tap('lower', 0, 107); await tap('lower', 1, 108); await tap('lower', 2, 109); await got('LOW held: N S R G  -> want N. Sa Ri Ga');
  await tap('upper', 3, 110); await got("LOW held: top little -> want Sa");
  await up(5); await wait(40);
  await down(45, 60, 6); await wait(40);
  await tap('upper', 3, 111); await tap('lower', 1, 112); await tap('lower', 2, 113); await tap('lower', 3, 114); await got("HIGH held: S' R G M -> want Sa' R' G' M'");
  await tap('lower', 0, 115); await tap('upper', 2, 116); await got("HIGH held: S N -> want Sa' Ni");
  await up(6); await wait(40);
  // slide with the strip: the run keeps the octave of the note it began on
  await down(45, 330, 7); await wait(40);
  await down(Z.upper[2].x, Z.upper[2].y, 117);
  const path = async (id, pts, n = 10, dt = 8) => { const T0 = Date.now(); let cnt = 0; const done = () => console.log('   avg move ms', ((Date.now() - T0) / cnt).toFixed(1)); let [x, y] = live.get(id); for (const [tx, ty] of pts) { const x0 = x, y0 = y; for (let k = 1; k <= n; k++) { x = x0 + (tx - x0) * k / n; y = y0 + (ty - y0) * k / n; await move(x, y, id); cnt++; await wait(dt); } } done(); };
  await path(117, [[Z.upper[0].x, Z.upper[0].y]]); await up(117); await up(7); await wait(150); await got('LOW held, slide N D P -> want N. D. P.');
  await page.evaluate(async () => { CONFIG.audio.instrument = 'violin'; App.applySetting('audio.instrument'); });
  await wait(2500);
  await page.evaluate(() => {
    window.__vs = [];   // [t, voiceId, semitone pitch]
    let vid = 0;
    const base = () => Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave);
    const fOn = AudioEngine.noteOn;
    AudioEngine.noteOn = (key, midi, ...a) => {
      const v = fOn(key, midi, ...a);
      if (v && key.startsWith('f:')) {
        const id = ++vid, r0 = v.src.playbackRate.value, m0 = midi;
        window.__log.push([Math.round(performance.now()), `BOW ${Music.labelOf(CONFIG.music.raga, Math.round(midi - base()))} (${(midi - base()).toFixed(2)})`]);
        const iv = setInterval(() => {
          if (v.released) { clearInterval(iv); return; }
          window.__vs.push([performance.now(), id, m0 - base() + 12 * Math.log2(v.src.playbackRate.value / r0)]);
        }, 4);
      }
      return v;
    };
    window.__log = [];
    window.__swish = (pts, segMs, restMs, idn) => new Promise(res => {
      const el = document.elementFromPoint(pts[0][0], pts[0][1]);
      const mk = (x, y) => new Touch({ identifier: idn, target: el, clientX: x, clientY: y, radiusX: 1, radiusY: 1 });
      const fire = (type, x, y) => { const t = mk(x, y); el.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], targetTouches: [], changedTouches: [t], bubbles: true, cancelable: true })); };
      window.__log = []; window.__vs = [];
      const t0 = performance.now();
      fire('touchstart', pts[0][0], pts[0][1]);
      // one smooth stroke through the waypoints (minimum-jerk along the whole path)
      const segs = []; let L = 0;
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push([L, d, pts[i - 1], pts[i]]); L += d; }
      const T = segMs * (pts.length - 1);
      let lastX = pts[0][0], lastY = pts[0][1];
      const tick = () => {
        const el2 = performance.now() - t0 - 200;
        if (el2 < 0) return setTimeout(tick, 16);
        const u = Math.min(1, el2 / T), e = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5, at = e * L;
        const sg = segs.find(q => at <= q[0] + q[1] + 1e-9) || segs[segs.length - 1];
        const f = sg[1] ? (at - sg[0]) / sg[1] : 1;
        lastX = sg[2][0] + (sg[3][0] - sg[2][0]) * f; lastY = sg[2][1] + (sg[3][1] - sg[2][1]) * f;
        fire('touchmove', lastX, lastY);
        if (u < 1) return setTimeout(tick, 16);
        window.__log.push([Math.round(performance.now()), '(finger stopped)']);
        setTimeout(() => {
          fire('touchend', lastX, lastY);
          const b0 = window.__log[0][0];
          // pitch trace: largest jump between 4 ms samples of the same voice
          let maxJ = 0, prev = null;
          const big = [];
          for (const q of window.__vs) { if (prev && prev[1] === q[1]) { const j = Math.abs(q[2] - prev[2]); if (j > 0.25 || !isFinite(j)) big.push(Math.round(prev[0] - b0) + '>' + Math.round(q[0] - b0) + ':' + prev[2].toFixed(2) + '->' + q[2].toFixed(2)); if (isFinite(j)) maxJ = Math.max(maxJ, j); } prev = q; }
          window.__log.push([b0, 'big ' + big.join(' ')]);
          const trace = [];
          let lastShown = -9;
          for (const q of window.__vs) if (q[0] - lastShown >= 40) { trace.push(Math.round(q[0] - b0) + ':' + q[2].toFixed(1)); lastShown = q[0]; }
          res(window.__log.map(([t, s]) => (t - b0) + 'ms ' + s).join(' | ') + `\n    largest pitch change in 4 ms: ${maxJ.toFixed(2)} semitones\n    pitch (ms:semitones): ${trace.join(' ')}`);
        }, restMs);
      };
      setTimeout(tick, 16);
    });
  });
  const P = (h, i) => [Z[h][i].x, Z[h][i].y];
  const sp = Z.lower[1].x - Z.lower[0].x;
  await page.evaluate(() => { const L = Log.log; Log.log = (t, d) => { if (t === 'settle' || t === 'jaru' || t === 'land') window.__log.push([Math.round(performance.now()), t + ' ' + (d.swara || '') + (d.predicted ? ' predicted' : '')]); return L(t, d); }; });
  const show = (l, r) => console.log(l + '\n    ' + r);
  await page.evaluate(() => App.setRaga('shankarabharanam'));
  show('S N. D. P. swish (left past Sa) in 450 ms, rest on P', await page.evaluate(a => window.__swish(a, 150, 400, 41), [P('lower', 0), [Z.lower[0].x - sp, Z.lower[0].y], [Z.lower[0].x - 2 * sp, Z.lower[0].y], [Z.lower[0].x - 3 * sp, Z.lower[0].y]]));
  await wait(300);
  show('P M G R in 500 ms, rest on R', await page.evaluate(a => window.__swish(a, 170, 400, 42), [P('upper', 0), P('lower', 3), P('lower', 2), P('lower', 1)]));
  await wait(300);
  show('slow glide Ri -> Ga in 900 ms, rest', await page.evaluate(a => window.__swish(a, 900, 400, 43), [P('lower', 1), P('lower', 2)]));
  await wait(300);
  show('Ri, stop a third of the way to Ga (settles back on Ri)', await page.evaluate(a => window.__swish(a, 400, 400, 44), [P('lower', 1), [Z.lower[1].x + sp / 3, Z.lower[1].y]]));
  console.log('errors', errs);
  await browser.close();
})();
