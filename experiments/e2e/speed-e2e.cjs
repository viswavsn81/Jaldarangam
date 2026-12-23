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

  const Z = await page.evaluate(() => { const m = App.state().model; const o = {}; for (const h of ['lower', 'upper']) o[h] = Inference.FINGERS.map(f => m.halves[h].zones[f]); return o; });
  await page.evaluate(() => {
    window.__n = [];
    const f = AudioEngine.noteOn; AudioEngine.noteOn = (key, midi, ...a) => { if (key.startsWith('f:')) window.__n.push([performance.now(), Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave))]); return f(key, midi, ...a); };
    // taps: [[x, y, atMs, holdMs]], fired in the page at exact times
    window.__taps = taps => new Promise(res => {
      window.__n = []; let id = 7000; const t0 = performance.now();
      for (const [x, y, at, hold] of taps) {
        const k = ++id;
        setTimeout(() => {
          const el = document.elementFromPoint(x, y);
          const t = new Touch({ identifier: k, target: el, clientX: x, clientY: y, radiusX: 1, radiusY: 1 });
          el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
          setTimeout(() => el.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: [t], bubbles: true, cancelable: true })), hold);
        }, at);
      }
      const end = Math.max(...taps.map(t => t[1 + 1] + t[3])) + 300;
      setTimeout(() => res(window.__n.map(([t, s]) => [Math.round(t - t0), s])), end);
    });
  });
  const L = Z.lower, U = Z.upper;
  for (const inst of ['tone', 'violin', 'mandolin']) {
    await page.evaluate(i => { const f = document.querySelector('[data-key="audio.instrument"]'); f.value = i; f.onchange(); }, inst);
    await wait(inst === 'violin' ? 4000 : 400);
    for (const gap of [100, 60, 40, 25]) {
      // alternating fingers: S R G M S R G M ... 16 taps, each held 70% of the gap
      const alt = Array.from({ length: 16 }, (_, i) => [L[i % 4].x, L[i % 4].y, 50 + i * gap, Math.max(15, 0.7 * gap)]);
      const r1 = await page.evaluate(t => window.__taps(t), alt);
      // janta: same finger twice: S S R R G G M M ... 16 taps
      const jan = Array.from({ length: 16 }, (_, i) => [L[(i >> 1) % 4].x, L[(i >> 1) % 4].y, 50 + i * gap, Math.max(15, 0.6 * gap)]);
      const r2 = await page.evaluate(t => window.__taps(t), jan);
      const gaps = r => { const g = r.slice(1).map((x, i) => x[0] - r[i][0]); return g.length ? `${Math.min(...g)}-${Math.max(...g)} ms` : '-'; };
      console.log(`${inst.padEnd(8)} ${String(1000 / gap).padStart(4)} notes/s: alternating ${r1.length}/16 sounded (${gaps(r1)}) ${r1.map(x => x[1]).join(' ')} | janta ${r2.length}/16 (${gaps(r2)}) ${r2.map(x => x[1]).join(' ')}`);
    }
  }
  console.log('errors', errs);
  await browser.close();
})();
