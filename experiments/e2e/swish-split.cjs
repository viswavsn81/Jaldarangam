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

  await page.evaluate(() => { const vs = []; window.__sp = vs; const sp = AudioEngine.setPitch; AudioEngine.setPitch = (k, m, ...a) => { vs.push(+(m - Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave)).toFixed(2)); return sp(k, m, ...a); }; });
  const nm = x => ({ '-1': 'N3', '-2': 'N2', 0: 'S', 11: 'N3', 10: 'N2', 9: 'D2', '-3': 'D2' }[x] || x);
  const swish = async (dy, label) => {
    const [sx, sy] = await zone('lower', 0), [rx, ry] = await zone('lower', 1);
    const nx = sx + 1.1 * (sx - rx), ny = sy;
    await page.evaluate(() => { window.__p = []; window.__g = []; window.__sp.length = 0; });
    id++; await down(sx, sy, id);
    const path = [];
    for (let t = 1; t <= 10; t++) path.push([sx + (nx - sx) * t / 10, sy + (ny - sy) * t / 10 + dy * Math.min(1, t / 4)]);
    for (let t = 1; t <= 10; t++) path.push([nx + (sx - nx) * t / 10, ny + (sy - ny) * t / 10 + dy * Math.min(1, (10 - t) / 4)]);
    for (const [x, y] of path) { await move(x, y, id); await wait(16); }
    await wait(200); await up(id); await wait(150);
    const r = await page.evaluate(() => [window.__p, window.__g, window.__sp]);
    const low = r[2].length ? Math.min(...r[2]) : null;
    console.log(label.padEnd(44), 'notes', r[0].map(nm).join(' '), '| glides', r[1].map(nm).join(' '), low != null ? `| continuous pitch goes down to ${low}` : '');
  };
  for (const [inst, raga] of [['mandolin', 'desh'], ['violin', 'desh'], ['mandolin', 'mayamalavagowla']]) {
    await page.evaluate(i => { const f = document.querySelector('[data-key="audio.instrument"]'); f.value = i; f.onchange(); }, inst); await wait(inst === 'violin' ? 4000 : 300);
    await setR(raga);
    for (const dy of [-22, 22]) await swish(dy, `${inst} ${raga}: S N S, finger ${dy < 0 ? 'above' : 'below'} the row`);
  }
  console.log('errors', errs);
  await browser.close();
})();
