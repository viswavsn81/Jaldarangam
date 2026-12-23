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
  await page.evaluate(() => { window.__p = []; const f = AudioEngine.noteOn; AudioEngine.noteOn = (key, midi, ...a) => { if (key.startsWith('f:')) window.__p.push(Math.round(midi - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave))); return f(key, midi, ...a); };
    window.__g = []; const g = AudioEngine.glide; AudioEngine.glide = (k, m, ...a) => { window.__g.push(Math.round(m - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave))); return g(k, m, ...a); }; });
  const zone = (h, i) => page.evaluate(([h, i]) => { const z = App.state().model.halves[h].zones[Inference.FINGERS[i]]; return [z.x, z.y]; }, [h, i]);
  let id = 900;
  const tap = async (x, y) => { id++; await down(x, y, id); await wait(50); await up(id); await wait(70); };
  const setR = async k => { await page.evaluate(k => { const f = document.querySelector('[data-key="music.raga"]'); f.value = k; f.onchange(); }, k); await wait(150); };
  await setR('desh'); console.log('tag:', await tag());
  const name = { 11: 'N3', 10: 'N2', 9: 'D2', 8: 'D1' };
  const run = async (label, fn) => { await page.evaluate(() => { window.__p = []; window.__g = []; }); await fn(); console.log(label.padEnd(52), (await page.evaluate(() => window.__p)).map(x => name[x] || x).join(' '), '| glides', (await page.evaluate(() => window.__g)).map(x => name[x] || x).join(' ')); };
  let [nx, ny] = await zone('upper', 2);
  await run('Desh Ni: 14 px above, 14 px below, above, below', async () => { for (const dy of [-14, 14, -14, 14]) { [nx, ny] = await zone('upper', 2); await tap(nx, ny + dy); } });
  await run('Desh: 8 taps high in a row, then one low', async () => { for (let i = 0; i < 8; i++) { [nx, ny] = await zone('upper', 2); await tap(nx, ny - 14); } [nx, ny] = await zone('upper', 2); await tap(nx, ny + 14); });
  await run('Desh: S\' then Ni high (coming down, still N3)', async () => { const [sx, sy] = await zone('upper', 3); await tap(sx, sy); [nx, ny] = await zone('upper', 2); await tap(nx, ny - 14); });
  // slide from Pa to Ni across the top half, high and low
  for (const dy of [-14, 14]) await run(`Desh slide Pa -> Ni, ${dy < 0 ? 'high' : 'low'}`, async () => {
    const [px, py] = await zone('upper', 0); const [qx, qy] = await zone('upper', 2); id++;
    await down(px, py + dy, id); for (let t = 1; t <= 20; t++) { await move(px + (qx - px) * t / 20, py + dy + (qy - py) * t / 20, id); await wait(16); } await wait(250); await up(id); await wait(100); });
  await setR('bhairavi'); console.log('tag:', await tag());
  let [dx, dyy] = await zone('upper', 1);
  await run('Bhairavi Da: above, below', async () => { for (const d of [-14, 14]) { [dx, dyy] = await zone('upper', 1); await tap(dx, dyy + d); } });
  await page.evaluate(() => { const f = document.querySelector('[data-key="music.twoForms"]'); f.value = 'direction'; f.onchange(); }); await wait(100);
  await setR('desh'); console.log('direction mode tag:', await tag());
  await run('direction mode: P then Ni (up: N3); S\' then Ni (down: N2)', async () => { const [px, py] = await zone('upper', 0); const [sx, sy] = await zone('upper', 3); [nx, ny] = await zone('upper', 2); await tap(px, py); await tap(nx, ny - 14); await tap(sx, sy); await tap(nx, ny - 14); });
  console.log('errors', errs);
  await browser.close();
})();
