const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 852, height: 393 } })).newPage();
  await page.goto('http://localhost:8765/'); await page.waitForTimeout(500);
  const r = await page.evaluate(async () => {
    const out = {};
    for (const water of [true, false]) {
      CONFIG.ui.water = water; CONFIG.ui.breathing = !water ? false : false;
      // time 120 rAF frames with the simulation forced busy
      let busy = 0, n = 0;
      const t0 = performance.now();
      await new Promise(res => {
        function f() { const a = performance.now(); if (water && n % 10 === 0) Surface.drop(300 + n, 200, 7, 2.6); busy += performance.now() - a; if (++n < 120) requestAnimationFrame(f); else res(); }
        requestAnimationFrame(f);
      });
      out[water ? 'on' : 'off'] = { wallMsPerFrame: +((performance.now() - t0) / 120).toFixed(2) };
    }
    // direct cost of one simulation+paint frame
    CONFIG.ui.water = true; Surface.drop(400, 200, 7, 2.6);
    return out;
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const a = await m();
  await page.evaluate(async () => { for (let i = 0; i < 20; i++) { Surface.drop(200 + i * 20, 150, 7, 2.6); await new Promise(r => setTimeout(r, 50)); } });
  const b = await m();
  console.log(JSON.stringify(r), '| script ms per second of ripples:', ((b.ScriptDuration - a.ScriptDuration) * 1000 / ((b.Timestamp - a.Timestamp))).toFixed(1), '| task ms/s:', ((b.TaskDuration - a.TaskDuration) * 1000 / (b.Timestamp - a.Timestamp)).toFixed(1));
  await browser.close();
})();
