const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext()).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/'); await page.mouse.click(400, 200); await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    CONFIG.audio.instrument = 'violin'; await AudioEngine.ensureSamples('violin', [61, 63]);
    CONFIG.audio.tempo = 90; CONFIG.audio.notesPerBeat = 2;
    const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    CONFIG.audio.bowing = 'auto'; await wait(800);
    out.auto = [AudioEngine.noteOn('f:a', 61).bow]; await wait(200); out.auto.push(AudioEngine.noteOn('f:b', 63).bow); await wait(900); out.auto.push(AudioEngine.noteOn('f:a', 61).bow);
    CONFIG.audio.bowing = 'touch'; await wait(800);
    out.touch = [1.5, 1.0, 0.7, null].map(w => AudioEngine.noteOn('f:c', 61, 1, { weight: w }).bow);
    CONFIG.audio.bowing = 'frog';
    out.landingWithFrog = AudioEngine.noteOn('f:d', 61, 0.9, { crisp: true, handoverMs: 60 }).bow;
    CONFIG.audio.instrument = 'mandolin';
    out.mandolin = AudioEngine.noteOn('f:e', 61).bow;
    return out;
  });
  console.log(JSON.stringify(r), 'errors', errs);
  await browser.close();
})();
