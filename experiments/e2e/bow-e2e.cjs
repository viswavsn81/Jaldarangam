const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 852, height: 393 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    const orig = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dst, ...a) {
      if (dst instanceof AudioDestinationNode && !window.__rec) {
        const sp = this.context.createScriptProcessor(1024, 1, 1); window.__rec = { sp, on: false, data: [] };
        sp.onaudioprocess = e => { if (window.__rec.on) window.__rec.data.push(Float32Array.from(e.inputBuffer.getChannelData(0))); };
        orig.call(this, sp); orig.call(sp, dst);
      }
      return orig.call(this, dst, ...a);
    };
  });
  await page.goto('http://localhost:8765/'); await page.waitForTimeout(300);
  await page.mouse.click(400, 200); await page.waitForTimeout(300);
  await page.evaluate(async () => { CONFIG.audio.instrument = 'violin'; await AudioEngine.ensureSamples('violin', [61, 63, 65, 66, 68, 70, 72, 73]); });
  const sr = await page.evaluate(() => AudioEngine.ctx.sampleRate);
  for (const [bpm, k] of [[120, 4], [90, 2]]) for (const bow of ['whole', 'tip', 'frog', 'auto']) {
    const env = await page.evaluate(async ([bow, bpm, k]) => {
      CONFIG.audio.bowing = bow; CONFIG.audio.tempo = bpm; CONFIG.audio.notesPerBeat = k;
      await new Promise(r => setTimeout(r, 600));
      window.__rec.data = []; window.__rec.on = true;
      const t0 = AudioEngine.ctx.currentTime;
      const seq = [61, 61, 63, 63, 65, 65, 66, 66];   // S S R R G G M M on C#
      const fing = ['index', 'index', 'middle', 'middle', 'ring', 'ring', 'little', 'little'];
      for (let i = 0; i < seq.length; i++) {
        AudioEngine.noteOn('f:' + fing[i], seq[i]);
        await new Promise(r => setTimeout(r, 100)); AudioEngine.noteOff('f:' + fing[i]);
        await new Promise(r => setTimeout(r, 25));
      }
      await new Promise(r => setTimeout(r, 300));
      window.__rec.on = false;
      const all = []; for (const b of window.__rec.data) for (const x of b) all.push(x);
      return all;
    }, [bow, bpm, k]);
    // 5 ms RMS envelope
    const w = Math.round(sr * 0.005), rms = [];
    for (let i = 0; i + w < env.length; i += w) { let a = 0; for (let k = i; k < i + w; k++) a += env[k] * env[k]; rms.push(Math.sqrt(a / w)); }
    // find onsets: first window above 0.01 after a quiet one, then per 125 ms segments
    const first = rms.findIndex(x => x > 0.005);
    const seg = [], per = 25;  // 125 ms = 25 windows
    for (let n = 0; n < 8; n++) {
      const a = rms.slice(first + n * per, first + (n + 1) * per);
      const pk = Math.max(...a), t85 = a.findIndex(x => x >= 0.85 * pk) * 5, mean = a.reduce((x, y) => x + y, 0) / a.length;
      const dip = Math.min(...a.slice(0, 4)) / pk;
      seg.push(`${(20 * Math.log10(mean)).toFixed(1)}dB/${t85}ms`);
    }
    const db = x => (20 * Math.log10(x + 1e-9)).toFixed(0);
    console.log(bpm + 'x' + k, bow.padEnd(6), 'per note [mean level / time to 85% of peak]:', seg.join(' '));
    if (bow !== 'auto') console.log('       envelope first 4 notes (dB, 5 ms):', rms.slice(first, first + 100).filter((x, i) => i % 2 === 0).map(db).join(' '));
  }
  console.log('errors', errs);
  await browser.close();
})();
