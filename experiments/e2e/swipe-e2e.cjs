const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 1, radiusY: 1 })) });
  const wait = ms => page.waitForTimeout(ms);
  await page.goto('http://localhost:8765/'); await wait(400);
  await touch('touchStart', [[400, 200, 1]]); await touch('touchEnd', []); await wait(100);
  const hand = (cx, cy) => [[cx - 105, cy + 8], [cx - 35, cy - 14], [cx + 35, cy - 10], [cx + 100, cy + 10]];
  await touch('touchStart', hand(420, 292).map(([x, y], i) => [x, y, 20 + i])); await wait(1300); await touch('touchEnd', []); await wait(150);
  await touch('touchStart', hand(430, 97).map(([x, y], i) => [x, y, 30 + i])); await wait(1300); await touch('touchEnd', []); await wait(2600);
  console.log('phase', await page.evaluate(() => App.state().phase));
  await page.evaluate(() => {
    window.__played = [];
    const rec = (kind) => (key, midi) => window.__played.push(kind + ':' + Music.labelOf(CONFIG.music.raga, Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave))));
    for (const k of ['noteOn', 'glide', 'shift']) { const f = AudioEngine[k], r = rec(k); AudioEngine[k] = (...a) => { r(...a); return f(...a); }; }
  });
  const Z = await page.evaluate(() => { const m = App.state().model; const o = {}; for (const h of ['lower', 'upper']) o[h] = Inference.FINGERS.map(f => m.halves[h].zones[f]); return o; });
  let id = 200;
  async function swipe(name, pts, { stepPx = 9, stepMs = 8, holdMs = 0, raga } = {}) {
    if (raga) await page.evaluate(r => App.setRaga(r), raga);
    await page.evaluate(() => { window.__played = []; });
    id++;
    let [x, y] = pts[0];
    await touch('touchStart', [[x, y, id]]);
    for (const [tx, ty] of pts.slice(1)) {
      const n = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / stepPx)), x0 = x, y0 = y;
      for (let i = 1; i <= n; i++) { x = x0 + (tx - x0) * i / n; y = y0 + (ty - y0) * i / n; await touch('touchMove', [[x, y, id]]); await wait(stepMs); }
    }
    if (holdMs) await wait(holdMs);
    await touch('touchEnd', []); await wait(250);
    const got = await page.evaluate(() => window.__played.map(s => s.split(':')[1]).join(' ')) + (name.startsWith('Malahari Sa') ? '  log: ' + await page.evaluate(() => Log.events ? JSON.stringify(Log.events.slice(-8).map(e => [e.type, e.swara, e.why, e.slot])) : JSON.stringify(Object.keys(Log))) : '');
    console.log(name.padEnd(46), got, '   [' + await page.evaluate(() => window.__played.map(s => s[0]).join('')) + ']');
  }
  const P = (h, i) => [Z[h][i].x, Z[h][i].y];
  await swipe('Shankarabharanam Sa -> Pa', [P('lower', 0), P('upper', 0)], { raga: 'shankarabharanam' });
  await swipe('Sa -> Da', [P('lower', 0), P('upper', 1)]);
  await swipe('Pa -> Sa (down)', [P('upper', 0), P('lower', 0)]);
  await swipe('swish Ni Da Pa -> Ma Ga', [P('upper', 2), P('upper', 1), P('upper', 0), P('lower', 3), P('lower', 2)], { stepPx: 12 });
  await swipe('P D P M G R', [P('upper', 0), P('upper', 1), P('upper', 0), P('lower', 3), P('lower', 2), P('lower', 1)], { stepPx: 12 });
  await swipe('Sa flick up (40px, hold)', [P('lower', 0), [P('lower', 0)[0], P('lower', 0)[1] - 40]], { stepPx: 10, holdMs: 300 });
  await swipe('Sa flick up and lift', [P('lower', 0), [P('lower', 0)[0], P('lower', 0)[1] - 40]], { stepPx: 10 });
  await swipe('Ri slide right to Ma (in the row)', [P('lower', 1), P('lower', 3)]);
  await swipe('Mohanam Sa -> Pa', [P('lower', 0), P('upper', 0)], { raga: 'mohanam' });
  await swipe('Malahari Sa -> Pa', [P('lower', 0), P('upper', 0)], { raga: 'malahari' });
  await swipe('Malahari Pa -> Sa', [P('upper', 0), P('lower', 0)]);
  await swipe('Malahari Ri -> Ga, rest there', [P('lower', 1), P('lower', 2)], { holdMs: 300 });
  // the app switcher took the touch: no touchend arrives, the page is hidden
  await page.evaluate(() => App.setRaga('shankarabharanam'));
  id++; await touch('touchStart', [[...P('lower', 0), id]]); await wait(50);
  const heldBefore = await page.evaluate(() => App.state().held.size);
  await page.evaluate(() => window.JDG_onPause());
  console.log('held before pause', heldBefore, 'after', await page.evaluate(() => App.state().held.size), 'live', await page.evaluate(() => Input.live.size));
  await touch('touchEnd', []);
  console.log('errors', errs);
  await browser.close();
})();
