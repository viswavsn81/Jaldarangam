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

  const tag = () => page.evaluate(() => document.getElementById('ragaTag').textContent);
  await page.evaluate(() => {
    window.__p = [];
    const f = AudioEngine.noteOn; AudioEngine.noteOn = (key, midi, ...a) => { if (key.startsWith('f:')) window.__p.push(Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave))); return f(key, midi, ...a); };
  });
  const Z = await page.evaluate(() => { const m = App.state().model; const o = {}; for (const h of ['lower', 'upper']) o[h] = Inference.FINGERS.map(f => m.halves[h].zones[f]); return o; });
  let id = 500;
  const tapSeq = async (label, seq) => {   // seq of [half, fingerIndex]
    await page.evaluate(() => { window.__p = []; });
    for (const [h, i] of seq) { id++; await down(Z[h][i].x, Z[h][i].y, id); await wait(60); await up(id); await wait(60); }
    console.log(label.padEnd(40), (await page.evaluate(() => window.__p)).join(' '), ' | ', await page.evaluate(() => CONFIG.music.raga));
  };
  // pick Bhairavi with the search box
  await page.click('#gear'); await wait(200);
  await page.fill('input.find', 'bhairav'); await wait(100);
  console.log('search "bhairav":', await page.evaluate(() => [...document.querySelector('[data-key="music.raga"]').options].map(o => o.text).join(', ')));
  await page.selectOption('[data-key="music.raga"]', 'bhairavi'); await wait(100);
  await page.fill('input.find', 'hamsadhvani'); await wait(150);
  console.log('search "hamsadhvani" (single hit selects it):', await page.evaluate(() => CONFIG.music.raga));
  await page.fill('input.find', 'bhairavi'); await wait(100);
  await page.selectOption('[data-key="music.raga"]', 'bhairavi'); await wait(100);
  console.log('raga count in list (search cleared):', await page.evaluate(() => { const f = document.querySelector('input.find'); f.value = ''; f.oninput(); return document.querySelector('[data-key="music.raga"]').options.length; }));
  await page.evaluate(() => document.getElementById('btnClose').click()); await wait(3600);
  const up8 = [['lower', 0], ['lower', 1], ['lower', 2], ['lower', 3], ['upper', 0], ['upper', 1], ['upper', 2], ['upper', 3]];
  await page.evaluate(() => { const f = document.querySelector('[data-key="music.raga"]'); f.value = 'bhairavi'; f.onchange(); }); await wait(200);
  console.log('tag:', await tag());
  await tapSeq('Bhairavi up (want D=9)', up8);
  await tapSeq('Bhairavi down (want D=8)', [...up8].reverse());
  await tapSeq('Bhairavi P D N (D up = 9)', [['upper', 0], ['upper', 1], ['upper', 2]]);
  // slide down in the top half: N D P -> D should be 8
  await page.evaluate(() => { window.__p = []; window.__g = []; const g = AudioEngine.glide; AudioEngine.glide = (k, m, ...a) => { window.__g.push(Math.round(m - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave))); return g(k, m, ...a); };
    const sp = AudioEngine.setPitch; window.__sp = []; AudioEngine.setPitch = (k, m, ...a) => { window.__sp.push(+(m - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave)).toFixed(2)); return sp(k, m, ...a); }; });
  const a = Z.upper[2], b = Z.upper[0]; id++;
  await down(a.x, a.y, id); for (let t = 1; t <= 24; t++) { await move(a.x + (b.x - a.x) * t / 24, a.y + (b.y - a.y) * t / 24, id); await wait(16); } await wait(300); await up(id);
  console.log('slide N -> P (violin? mandolin glides):', await page.evaluate(() => [window.__p.join(' '), window.__g.join(' ')]));
  for (const [k, want] of [['hamsadwani', 'S R G P N'], ['shanmukhapriya', 'all 7'], ['kapi', 'N3 up, N2 down']]) {
    await page.evaluate(k => { const f = document.querySelector('[data-key="music.raga"]'); f.value = k; f.onchange(); }, k); await wait(200);
    console.log(k, 'tag:', await tag());
    await tapSeq(`  ${k} up`, up8); await tapSeq(`  ${k} down`, [...up8].reverse());
  }
  console.log('errors', errs);
  await browser.close();
})();
