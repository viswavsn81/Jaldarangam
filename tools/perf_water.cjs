// Water-surface cost check (v0.5). Serve the repo (python3 -m http.server 8765), then:
//   node tools/perf_water.cjs http://localhost:8765/index.html [cpuSlowdown]
// Needs Playwright with Chromium. Reports, per scenario (ripples, breathing, idle water):
// renderer script ms per second, fps, and the Surface module's own JS ms per frame.
// Headless Chromium draws WebGL in software (SwiftShader), so fps here is far below a
// phone's; the JS numbers are the meaningful ones. On the phone, see Debug overlay → water.
const { chromium } = require('playwright');
const url = process.argv[2], throttle = +(process.argv[3] || 1);
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  const errs = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); }); page.on('pageerror', e => errs.push(String(e)));
  await page.goto(url); await page.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const info = await page.evaluate(() => ({ renderer: Surface.renderer || 'canvas2d(old)', grid: Surface.grid || null }));
  const out = { url, throttle, ...info };
  for (const sc of ['ripples', 'breathOnly', 'idle']) {
    await page.evaluate(sc => { CONFIG.ui.water = true; CONFIG.ui.breathing = sc !== 'idle'; if (Surface.stats) Object.assign(Surface.stats, { frames: 0, simMs: 0, paintMs: 0, steps: 0 }); Surface.wake(); }, sc);
    await page.waitForTimeout(sc === 'breathOnly' ? 4000 : 300);   // let earlier ripples die for breathOnly
    await page.evaluate(() => Surface.stats && Object.assign(Surface.stats, { frames: 0, simMs: 0, paintMs: 0, steps: 0 }));
    const a = await m();
    const fr = await page.evaluate(async sc => {
      let n = 0, on = true; const f = () => { n++; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f);
      for (let i = 0; i < 60; i++) { if (sc === 'ripples') Surface.drop(100 + (i * 37) % 650, 80 + (i * 53) % 230, 7, 12); await new Promise(r => setTimeout(r, 50)); }
      on = false; return { rafFrames: n, st: Surface.stats ? { ...Surface.stats } : null };
    }, sc);
    const b = await m(), secs = b.Timestamp - a.Timestamp;
    const r = { scriptMsPerSec: +((b.ScriptDuration - a.ScriptDuration) * 1000 / secs).toFixed(1), taskMsPerSec: +((b.TaskDuration - a.TaskDuration) * 1000 / secs).toFixed(1), fps: +(fr.rafFrames / secs).toFixed(0) };
    if (fr.st && fr.st.frames) Object.assign(r, { surfaceJsMsPerPaint: +((fr.st.simMs + fr.st.paintMs) / fr.st.frames).toFixed(3), simMsPerPaint: +(fr.st.simMs / fr.st.frames).toFixed(3), paints: fr.st.frames, stepsPerSec: +(fr.st.steps / secs).toFixed(0) });
    out[sc] = r;
  }
  if (throttle === 1) out.gpu = await page.evaluate(() => {
    const c = document.getElementById('water'); const gl = c.getContext('webgl2'); if (!gl || !Surface.stats) return null;
    gl.finish(); const t0 = performance.now(); for (let i = 0; i < 30; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    return { canvas: [c.width, c.height], swiftshaderMsPerDraw: +((performance.now() - t0) / 30).toFixed(2), vendor: gl.getParameter(gl.RENDERER) };
  });
  out.errors = errs;
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
