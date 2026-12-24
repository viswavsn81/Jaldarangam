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
  const tag = () => page.evaluate(() => [document.getElementById('ragaTag').textContent, document.getElementById('ragaTag').classList.contains('on'), CONFIG.music.raga]);
  console.log('after calibration, tag:', JSON.stringify(await tag()));
  await page.evaluate(() => {
    window.__p = [];
    const f = AudioEngine.noteOn; AudioEngine.noteOn = (key, midi, ...a) => { if (key.startsWith('f:')) window.__p.push(Music.labelOf(CONFIG.music.raga, Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave)))); return f(key, midi, ...a); };
  });
  const Z = await page.evaluate(() => { const m = App.state().model; const o = {}; for (const h of ['lower', 'upper']) o[h] = Inference.FINGERS.map(f => m.halves[h].zones[f]); return o; });
  let id = 500;
  const scale = async label => {
    await page.evaluate(() => { window.__p = []; });
    for (const h of ['lower', 'upper']) for (let i = 0; i < 4; i++) { id++; await down(Z[h][i].x, Z[h][i].y, id); await wait(60); await up(id); await wait(60); }
    console.log(label.padEnd(44), await page.evaluate(() => window.__p.join(' ')), ' | raga', await page.evaluate(() => CONFIG.music.raga));
  };
  await scale('scale, fresh');
  await page.click('#gear'); await wait(200);
  await page.click('[data-category="Songs"]');
  await page.selectOption('#songSel', 'sri-gananatha');
  await page.click('#btnLearn'); await wait(400);
  console.log('lesson started: raga', await page.evaluate(() => [CONFIG.music.raga, CONFIG.learn.returnRaga]));
  await page.click('#lsExit'); await wait(300);
  console.log('lesson ended: raga', await page.evaluate(() => [CONFIG.music.raga, CONFIG.learn.returnRaga]), 'tag:', JSON.stringify(await tag()));
  await scale('scale after the lesson');
  // the old bug: raga left on Malahari (as v0.9 did)
  await page.evaluate(() => App.setRaga('malahari', true)); await wait(100);
  await scale('scale in Malahari');
  console.log('tag in Malahari:', JSON.stringify(await tag()));
  await page.evaluate(() => App.setRaga('mohanam')); await wait(100);
  console.log('tag in Mohanam:', JSON.stringify(await tag()));
  // closed during a lesson: handed back at the next launch
  await page.evaluate(() => App.setRaga('mayamalavagowla'));
  await page.click('#gear'); await wait(200);
  await page.click('[data-category="Songs"]');
  await page.selectOption('#songSel', 'ninnukori-mohanam'); await page.click('#btnLearn'); await wait(300);
  console.log('Ninnukori lesson: raga', await page.evaluate(() => [CONFIG.music.raga, CONFIG.learn.returnRaga]));
  await page.reload(); await wait(600);
  console.log('after reload mid-lesson: raga', await page.evaluate(() => [CONFIG.music.raga, CONFIG.learn.returnRaga]));
  console.log('errors', errs);
  await browser.close();
})();
