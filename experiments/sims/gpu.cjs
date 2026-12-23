const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 3 });
  const page = await ctx.newPage(); await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(800);
  for (const hi of [true, false]) {
    console.log(JSON.stringify(await page.evaluate(async hi => {
      CONFIG.ui.hiRes = hi; Surface.wake(); await new Promise(r => setTimeout(r, 300));
      const c = document.getElementById('water'), gl = c.getContext('webgl2'), px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now(); for (let i = 0; i < 20; i++) { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return { hiRes: hi, canvas: [c.width, c.height], grid: Surface.grid, softwareGpuMsPerFrame: +((performance.now() - t0) / 20).toFixed(2) };
    }, hi)));
  }
  console.log(require('os').cpus().length, 'cpus', require('os').cpus()[0].model);
  await browser.close();
})();
