// Measure how well Learn ♪ follows her singing: record the app's audio (AudioWorklet tap), track its
// pitch, compare with her pitch line (full CREPE) frame by frame.
// node measure.cjs <label> <instrument> <cpuThrottle> [ragas]
const WORK = (process.env.JDG_WORK || require('path').join(__dirname, '..', 'work')) + '/', ROOT = require('path').join(__dirname, '..', '..') + '/';
const { chromium } = require('playwright');
const fs = require('fs');
const SP = WORK + '', AU = SP + 'clips/';
const [label, instrument, throttle, ragaArg] = process.argv.slice(2);
const RAGAS = (ragaArg || 'desh,thodi,shankarabaranam').split(',');
const CLIPS = Object.fromEntries(RAGAS.map(r => [`https://ragasurabhi.com/carnatic-music-mp3/raga-${r}-signature.mp3`, r]));
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    window.JDG_NATIVE = { platform: 'ios', version: 'test', personalBuild: true };
    window.webkit = { messageHandlers: { jdg: { postMessage(m) {
      if (m.kind !== 'clip') return;
      fetch('/__clip?u=' + encodeURIComponent(m.url)).then(r => r.blob())
        .then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(b); }))
        .then(b64 => window.JDG_onClip(m.id, b64, null));
    } } } };
    // tap everything that goes to the speakers, on the audio thread
    const WK = `class Rec extends AudioWorkletProcessor { constructor(){super(); this.on=false; this.b=[]; this.t=0; this.port.onmessage=e=>{this.on=e.data; if(!e.data) this.flush();}; }
      flush(){ if(this.b.length){ const a=new Float32Array(this.b.length*128); this.b.forEach((x,i)=>a.set(x,i*128)); this.port.postMessage({t:this.t,a},[a.buffer]); this.b=[]; } }
      process(inp){ const ch=inp[0]&&inp[0][0]; if(this.on){ if(!this.b.length) this.t=currentTime; this.b.push(ch?new Float32Array(ch):new Float32Array(128)); if(this.b.length>=256) this.flush(); } return true; } }
      registerProcessor('rec', Rec);`;
    const url = URL.createObjectURL(new Blob([WK], { type: 'application/javascript' }));
    const orig = AudioNode.prototype.connect, recs = new Map();
    window.__rec = { chunks: [], node: null };
    AudioNode.prototype.connect = function (dest, ...r) {
      const out = orig.call(this, dest, ...r);
      if (typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode && !this.__teed) {
        this.__teed = true;
        const c = this.context, src = this;
        if (!recs.has(c)) recs.set(c, c.audioWorklet.addModule(url).then(() => {
          const n = new AudioWorkletNode(c, 'rec', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' });
          n.port.onmessage = e => window.__rec.chunks.push(e.data);
          orig.call(n, c.destination);
          window.__rec.node = n;
          return n;
        }));
        recs.get(c).then(n => orig.call(src, n));
      }
      return out;
    };
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  await page.route('**/__clip*', route => {
    const f = CLIPS[new URL(route.request().url()).searchParams.get('u')];
    if (!f) return route.fulfill({ status: 404, body: 'no' });
    route.fulfill({ status: 200, contentType: 'audio/mpeg', body: fs.readFileSync(AU + f + '-sig.mp3') });
  });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 1, radiusY: 1 })) });
  const wait = ms => page.waitForTimeout(ms);
  await page.goto('http://localhost:' + (process.env.PORT || 8765) + '/'); await wait(400);
  await touch('touchStart', [[400, 200, 1]]); await touch('touchEnd', []); await wait(100);
  const hand = (cx, cy) => [[cx - 105, cy + 8], [cx - 35, cy - 14], [cx + 35, cy - 10], [cx + 100, cy + 10]];
  await touch('touchStart', hand(420, 292).map(([x, y], i) => [x, y, 20 + i])); await wait(1300); await touch('touchEnd', []); await wait(150);
  await touch('touchStart', hand(430, 97).map(([x, y], i) => [x, y, 30 + i])); await wait(1300); await touch('touchEnd', []); await wait(2600);
  await page.evaluate(inst => { CONFIG.drone.enabled = false; App.applySetting('drone.enabled'); CONFIG.audio.instrument = inst; App.applySetting('audio.instrument'); }, instrument);
  await wait(2500);
  const result = { label, instrument, throttle: +throttle, ragas: {} };
  const KEY = { shankarabaranam: 'shankarabharanam' };   // the app's key for the site's spelling
  for (const raga of RAGAS) {
    const key = KEY[raga] || raga;
    await page.evaluate(k => App.setRaga(k), key);
    if (await page.evaluate(() => document.getElementById('menu').hidden)) { await page.click('#gear'); await wait(200); }
    await page.click('#btnSig');
    await page.waitForFunction(() => !btnSig.disabled, null, { timeout: 60000 });
    const info = await page.evaluate(async ([k, slug]) => {
      const song = JSON.parse(localStorage.getItem('jdg.songs.v1')).find(s => s.id === 'rs-' + k);
      const lines = song.sections[0].lines;
      let spans = lines.map(l => l.pitch && l.pitch.t != null ? { t0: l.pitch.t, ms: l.pitch.c.length * l.pitch.step } : null);
      if (spans.some(s => !s)) {     // older lessons don't keep where each line was in the clip: decode again (same code, same result)
        const url = `https://ragasurabhi.com/carnatic-music-mp3/raga-${slug}-signature.mp3`;
        const bytes = await (await fetch('/__clip?u=' + encodeURIComponent(url))).arrayBuffer();
        const buf = await AudioEngine.ctx.decodeAudioData(bytes);
        const r = Music.RAGAS[k], allowed = [];
        for (const sl of Music.SLOTS.slice(0, 7)) { const e = r.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
        const tr = Phrase.track(buf.getChannelData(0), buf.sampleRate);
        const ps = Phrase.transcribe(tr, Phrase.tonic(tr, allowed.map(a => a.semi)), allowed);
        spans = ps.map(p => ({ t0: p.t0, ms: p.contour.length * p.step }));
      }
      const base = Music.midiToHz(Music.tonicMidi(CONFIG.music.tonic, CONFIG.music.tonicOctave));
      return { saHz: song.saHz, base, spans, n: lines.length };
    }, [key, raga]);
    await page.selectOption('#songSel', 'rs-' + key);
    await page.click('#btnLearn'); await wait(500);
    const lines = [];
    for (let li = 0; li < info.n; li++) {
      if (+throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +throttle });
      const t = await page.evaluate(() => { window.__rec.chunks = []; window.__rec.node.port.postMessage(true); return AudioEngine.ctx.currentTime; });
      await page.evaluate(() => document.getElementById('lsListen').click());
      await wait(info.spans[li].ms + 900);
      await page.evaluate(() => window.__rec.node.port.postMessage(false));
      await wait(300);
      if (+throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const rec = await page.evaluate(() => {
        const ch = window.__rec.chunks, n = ch.reduce((a, c) => a + c.a.length, 0), all = new Float32Array(n);
        let o = 0; for (const c of ch) { all.set(c.a, o); o += c.a.length; }
        const sr = AudioEngine.ctx.sampleRate, tr = Phrase.track(all, sr);
        return { t: ch.length ? ch[0].t : 0, f0: Array.from(tr.f0), rms: Array.from(tr.rms), step: tr.step, sr };
      });
      lines.push({ click: t, span: info.spans[li], rec });
      await page.evaluate(() => document.getElementById('lsNext').click()); await wait(150);
    }
    await page.click('#lsExit');
    result.ragas[raga] = { saHz: info.saHz, base: info.base, lines };
  }
  result.errors = errs;
  fs.writeFileSync(`${SP}measure-${label}-${instrument}-x${throttle}.json`, JSON.stringify(result));
  console.log('done', label, instrument, throttle, errs);
  await browser.close();
})();
