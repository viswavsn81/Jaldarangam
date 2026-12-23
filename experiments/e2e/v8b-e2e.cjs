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
  // ---- feature 2: landing on violin
  await page.evaluate(async () => { CONFIG.audio.instrument = 'violin'; App.applySetting('audio.instrument'); });
  await wait(2500);
  console.log('instrument', await page.evaluate(() => CONFIG.audio.instrument + ' ' + AudioEngine.envelopeOf('violin')));
  await page.evaluate(() => { CONFIG.ui.water = false; App.applySetting('ui.water'); }); await wait(300);
  await page.evaluate(() => { window.__tag = true; window.__p = []; const L = Log.log; Log.log = (t, d) => { if (t === 'land' || t === 'jaru') window.__p.push('[' + t + (d.gesture ? ':' + d.gesture : '') + (d.stepMs != null ? ' ' + d.stepMs : '') + ']'); return L(t, d); }; });
  // P (top index) -> M (bottom little) -> G -> R, then rest 250 ms
  await down(Z.upper[0].x, Z.upper[0].y, 120); await wait(120);
  await path(120, [[Z.lower[3].x, Z.lower[3].y], [Z.lower[1].x, Z.lower[1].y]], 10, 8);
  await wait(250); await got('violin P->M G R, rest: want on:P ~M ~G ~R on:R');
  console.log(await page.evaluate(() => CONFIG.gestures.slideNotes + ' ' + JSON.stringify(Log.entries ? Log.entries().slice(-6) : null)));
  await up(120); await wait(100);
  await page.evaluate(() => { window.__t0 = 0; window.__p = []; });
  await down(Z.lower[0].x, Z.lower[0].y, 130); await wait(150);
  { const sp = Z.lower[1].x - Z.lower[0].x, x0 = Z.lower[0].x, y0 = Z.lower[0].y, X = x0 - 3 * sp;
    const N = 14; for (let k = 1; k <= N; k++) { const u = k / N, e = 1 - (1 - u) * (1 - u); await move(x0 + (X - x0) * e, y0, 130); await wait(8); }
    await page.evaluate(() => window.__p.push('|stop@' + Math.round(performance.now() - window.__t0))); }
  await wait(250); await got('violin swish S N. D. P. (left past Sa), stop on P');
  await up(130); await wait(100);
  await page.evaluate(() => { window.__t0 = 0; });
  // swish P D P M G R and rest
  await down(Z.upper[0].x, Z.upper[0].y, 121); await wait(120);
  await path(121, [[Z.upper[1].x, Z.upper[1].y], [Z.upper[0].x, Z.upper[0].y], [Z.lower[3].x, Z.lower[3].y], [Z.lower[1].x, Z.lower[1].y]], 8, 8);
  await wait(250); await got('violin swish P D P M G R, rest: one landing at end');
  await up(121); await wait(100);
  // lift while still moving: no landing
  await down(Z.upper[0].x, Z.upper[0].y, 122); await wait(120);
  await path(122, [[Z.lower[3].x, Z.lower[3].y], [Z.lower[1].x, Z.lower[1].y]], 10, 8);
  await up(122); await wait(250); await got('violin slide then lift while moving: no landing');
  // landNote off
  await page.evaluate(() => { CONFIG.gestures.landNote = 'off'; });
  await down(Z.upper[0].x, Z.upper[0].y, 123); await wait(120);
  await path(123, [[Z.lower[3].x, Z.lower[3].y], [Z.lower[1].x, Z.lower[1].y]], 10, 8);
  await wait(250); await up(123); await wait(100); await got('landNote off: no new bow');
  await page.evaluate(() => { CONFIG.gestures.landNote = 'sustained'; CONFIG.audio.instrument = 'mandolin'; });
  await down(Z.upper[0].x, Z.upper[0].y, 124); await wait(500);
  await path(124, [[Z.lower[3].x, Z.lower[3].y]], 10, 8);
  await wait(250); await up(124); await wait(100); await got('mandolin held then slid (jaru): no re-pluck');
  console.log('errors', errs);
  await browser.close();
})();
