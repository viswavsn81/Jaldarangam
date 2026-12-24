const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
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
    for (const k of ['noteOn', 'glide', 'shift']) { const f = AudioEngine[k]; AudioEngine[k] = (key, midi, ...a) => { window.__p.push(Music.labelOf(CONFIG.music.raga, Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave)))); return f(key, midi, ...a); }; }
  });
  const Z = await page.evaluate(() => { const m = App.state().model; const o = {}; for (const h of ['lower', 'upper']) o[h] = Inference.FINGERS.map(f => m.halves[h].zones[f]); return o; });
  const got = async label => { console.log(label.padEnd(44), await page.evaluate(() => window.__p.join(' '))); await page.evaluate(() => { window.__p = []; }); };
  const tap = async (h, i, id) => { await down(Z[h][i].x, Z[h][i].y, id); await wait(60); await up(id); await wait(80); };
  await tap('lower', 0, 100); await tap('upper', 0, 101); await got('no strip: Sa, Pa');
  await down(45, 330, 5); await wait(40);
  await tap('lower', 0, 102); await tap('lower', 2, 103); await tap('upper', 1, 104); await got('strip LOW held: Sa Ga Da');
  await page.screenshot({ path: 'strip-low.png' });
  await move(45, 60, 5); await wait(40);
  console.log('after slide', await page.evaluate(() => [App.state().octave, App.state().last]));
  await down(Z.lower[0].x, Z.lower[0].y, 105); await wait(30);
  console.log('tap info', await page.evaluate(() => [App.state().last, JSON.stringify([...App.state().held.values()].map(e => [e.kind, e.finger, e.half, e.octave, e.slot]))]));
  await wait(30); await up(105); await wait(80);
  await tap('upper', 3, 106); await got('thumb slid to HIGH: Sa Sa\'');
  await up(5); await wait(40);
  await tap('lower', 1, 107); await got('strip released: Ri');
  // a finger moving up from the bottom: no flick any more, a climb
  await down(Z.lower[0].x, Z.lower[0].y, 108);
  for (let k = 1; k <= 4; k++) { await move(Z.lower[0].x, Z.lower[0].y - 12 * k, 108); await wait(15); }
  await wait(120); await up(108); await wait(80); await got('finger up 48px (was a flick): Sa only');
  // strip low held + climb Sa -> Pa gives the lower octave run
  await down(45, 330, 6); await wait(40);
  await down(Z.lower[0].x, Z.lower[0].y, 109);
  const n = 20; for (let k = 1; k <= n; k++) { await move(Z.lower[0].x + (Z.upper[0].x - Z.lower[0].x) * k / n, Z.lower[0].y + (Z.upper[0].y - Z.lower[0].y) * k / n, 109); await wait(8); }
  await up(109); await up(6); await wait(150); await got('strip LOW + climb Sa->Pa: lower S R G M P');
  // lesson: words name the thumb
  await page.click('#gear'); await wait(200);
  await page.click('[data-category="Songs"]');
  await page.selectOption('#songSel', 'ninnukori-mohanam');
  await page.click('#btnLearn'); await wait(400);
  let found = '';
  for (let k = 0; k < 40 && !found; k++) {
    const t = await page.evaluate(() => lessonNext.textContent);
    if (/thumb/.test(t)) { found = t; break; }
    const tgt = await page.evaluate(() => { const m = lessonNext.textContent.match(/(bottom|top) · (\w+) finger/); const st = App.state(); return st.model.halves[m[1] === 'bottom' ? 'lower' : 'upper'].zones[m[2]]; });
    await down(tgt.x, tgt.y, 300 + k); await wait(40); await up(300 + k); await wait(80);
  }
  console.log('lesson asks:', found);
  await page.screenshot({ path: 'strip-lesson.png' });
  console.log('errors', errs);
  await browser.close();
})();
