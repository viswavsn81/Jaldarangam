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

  const gear = () => page.evaluate(() => { const r = document.getElementById('gear').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  console.log('gear rect', await gear());
  const g = await gear();
  // touch near the edge of the target (not the glyph), with a small slide before lifting
  for (const [dx, dy] of [[8, 8], [56, 56], [32, 32]]) {
    await down(g[0] + dx, g[1] + dy, 900); await move(g[0] + dx + 6, g[1] + dy + 5, 900); await wait(60); await up(900); await wait(150);
    console.log('touch gear at', dx, dy, '-> menu open:', await page.evaluate(() => !document.getElementById('menu').hidden));
    if (await page.evaluate(() => !document.getElementById('menu').hidden)) { await page.evaluate(() => document.getElementById('btnClose').click()); await wait(100); }
  }
  await down(g[0] + 32, g[1] + 32, 901); await up(901); await wait(200);
  await page.click('[data-mode="advanced"]');
  await page.click('[data-category="Practice"]');
  await page.click('[data-group="Tempo"]');
  console.log('tempo info:', await page.evaluate(() => document.getElementById('tempoInfo').textContent));
  // tap tempo at 120 bpm
  const tb = await page.evaluate(() => { const r = document.getElementById('btnTap').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.evaluate(() => document.getElementById('btnTap').scrollIntoView());
  const tb2 = await page.evaluate(() => { const r = document.getElementById('btnTap').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.evaluate(() => { window.__tt = []; document.getElementById('btnTap').addEventListener('touchstart', () => window.__tt.push(performance.now())); }); for (let i = 0; i < 5; i++) { await down(tb2[0], tb2[1], 910 + i); await up(910 + i); await wait(500); } console.log('real gaps', await page.evaluate(() => window.__tt.slice(1).map((x, i) => Math.round(x - window.__tt[i]))));
  console.log('after tapping every 500 ms: tempo', await page.evaluate(() => [CONFIG.audio.tempo, document.getElementById('tempoIn').value, document.getElementById('btnTap').textContent]));
  await page.evaluate(() => { const i = document.getElementById('tempoIn'); i.value = '150'; i.onchange(); });
  console.log('typed 150:', await page.evaluate(() => [CONFIG.audio.tempo, JSON.parse(localStorage.getItem('jdg.settings.v1') || localStorage.getItem(Object.keys(localStorage).find(k => /setting/.test(k))) || '{}')]));
  await page.selectOption('#tempoSpeed', '4');
  console.log('speed 4: noteMs', await page.evaluate(() => AudioEngine.noteMs()));
  await page.evaluate(() => document.getElementById('btnClose').click());
  // violin attack: time for a tapped note to reach half level, at several tempi
  await page.evaluate(async () => { CONFIG.audio.instrument = 'violin'; App.applySetting ? 0 : 0; });
  await page.evaluate(() => { document.querySelector('[data-key="audio.instrument"]').value = 'violin'; document.querySelector('[data-key="audio.instrument"]').onchange(); });
  await wait(4000);
  const res = await page.evaluate(async () => {
    const out = [];
    for (const [bpm, k] of [[90, 2], [60, 1], [120, 4]]) {
      CONFIG.audio.tempo = bpm; CONFIG.audio.notesPerBeat = k;
      const row = [];
      for (const midi of [62, 67, 74]) {
        const s = AudioEngine.bufferFor(midi);
        const lim = Math.max(0.01, CONFIG.audio.attackFrac * AudioEngine.noteMs() / 1000);
        row.push([Math.round(s.swell * 1000), Math.round(Math.min(s.swell, lim) * 1000)]);
      }
      out.push([bpm, k, Math.round(AudioEngine.noteMs()), JSON.stringify(row)]);
    }
    return out;
  });
  console.log('[bpm, per beat, note ms, [[recorded swell ms, now ms] for D4 G4 D5]]'); for (const r of res) console.log(' ', r.join('  '));
  await page.screenshot({ path: 'gear.png' });
  await down(g[0] + 32, g[1] + 32, 950); await up(950); await wait(300);
  await page.evaluate(() => document.getElementById('menu').scrollTop = 0); await wait(100); await page.screenshot({ path: 'menu.png' });
  console.log('errors', errs);
  await browser.close();
})();
