const WORK = (process.env.JDG_WORK || require('path').join(__dirname, '..', 'work')) + '/', ROOT = require('path').join(__dirname, '..', '..') + '/';
const { chromium } = require('playwright');
const fs = require('fs');
const SP = WORK + '';
const CLIPS = Object.fromEntries(['desh', 'thodi', 'shankarabaranam'].map(r => [`https://ragasurabhi.com/carnatic-music-mp3/raga-${r}-signature.mp3`, r]));
const fake = personal => () => {};
async function showSongs(page) {
  await page.click('#gear');
  await page.click('[data-mode="advanced"]');
  await page.click('[data-category="Practice"]');
  await page.click('[data-group="Songs"]');
}
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  async function open(mode) {
    const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    if (mode !== 'web') await ctx.addInitScript(personal => {
      const orig = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...r) {
        const out = orig.call(this, dest, ...r);
        if (dest instanceof AudioDestinationNode && !this.__m) {
          this.__m = true; const c = this.context;
          if (!c.__an) { c.__an = c.createAnalyser(); c.__an.fftSize = 2048; window.__level = () => { const a = new Float32Array(2048); c.__an.getFloatTimeDomainData(a); let s = 0; for (const x of a) s += x * x; return Math.round(1000 * Math.sqrt(s / a.length)) / 1000; }; }
          orig.call(this, c.__an);
        }
        return out;
      };
      window.JDG_NATIVE = { platform: 'ios', version: 'test', personalBuild: personal };
      window.__msgs = [];
      window.webkit = { messageHandlers: { jdg: { postMessage(m) {
        window.__msgs.push(m.kind === 'clip' ? m : m.kind);
        if (m.kind !== 'clip') return;
        fetch('/__clip?u=' + encodeURIComponent(m.url))
          .then(r => (r.ok ? r.blob() : Promise.reject(new Error('Download failed (' + r.status + ').'))))
          .then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(b); }))
          .then(b64 => window.JDG_onClip(m.id, b64, null), e => window.JDG_onClip(m.id, null, e.message));
      } } } };
    }, mode === 'personal');
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
    await page.route('**/__clip*', route => {
      const u = new URL(route.request().url()).searchParams.get('u');
      const f = CLIPS[u];
      if (!f) return route.fulfill({ status: 404, body: 'no' });
      route.fulfill({ status: 200, contentType: 'audio/mpeg', body: fs.readFileSync(SP + 'clips/' + f + '-sig.mp3') });
    });
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 1, radiusY: 1 })) });
    const wait = ms => page.waitForTimeout(ms);
    await page.goto('http://localhost:8765/'); await wait(400);
    await touch('touchStart', [[400, 200, 1]]); await touch('touchEnd', []); await wait(100);
    const hand = (cx, cy) => [[cx - 105, cy + 8], [cx - 35, cy - 14], [cx + 35, cy - 10], [cx + 100, cy + 10]];
    await touch('touchStart', hand(420, 292).map(([x, y], i) => [x, y, 20 + i])); await wait(1300); await touch('touchEnd', []); await wait(150);
    await touch('touchStart', hand(430, 97).map(([x, y], i) => [x, y, 30 + i])); await wait(1300); await touch('touchEnd', []); await wait(2600);
    return { ctx, page, errs, wait, touch };
  }
  for (const mode of ['web', 'app']) {
    const { ctx, page, errs, wait } = await open(mode);
    await showSongs(page);
    console.log(mode, 'phase', await page.evaluate(() => App.state().phase), 'sigBox hidden:', await page.evaluate(() => sigBox.hidden), 'onClip defined:', await page.evaluate(() => typeof window.JDG_onClip));
    console.log(mode, 'errors', errs);
    await ctx.close();
  }
  const { ctx, page, errs, wait } = await open('personal');
  for (const raga of ['desh', 'thodi', 'shankarabharanam']) {
    await page.evaluate(k => App.setRaga(k), raga);
    if (await page.evaluate(() => document.getElementById('menu').hidden)) await showSongs(page);
    console.log(raga, 'sigBox hidden:', await page.evaluate(() => sigBox.hidden));
    await page.click('#btnSig');
    const t0 = Date.now();
    await page.waitForFunction(() => !btnSig.disabled, null, { timeout: 60000 });
    console.log(raga, 'took', Date.now() - t0, 'ms:', await page.evaluate(() => sigInfo.textContent));
    console.log(raga, 'picker', await page.evaluate(() => songSel.options[songSel.selectedIndex].text), '| info', await page.evaluate(() => songInfo.textContent));
    const song = await page.evaluate(k => JSON.parse(localStorage.getItem('jdg.songs.v1')).find(s => s.id === 'rs-' + k), raga);
    console.log(raga, 'Sa', song.saHz, 'lines', song.sections[0].lines.length, 'first:', song.sections[0].lines.slice(0, 3).map(l => l.sw).join(' / '));
  }
  console.log('clip messages', await page.evaluate(() => __msgs.filter(m => m.kind === 'clip').map(m => m.url)));
  await page.screenshot({ path: SP + 'S-menu.png' });
  // lesson on Desh: listen to the first phrase
  await page.selectOption('#songSel', 'rs-desh');
  await page.click('#btnLearn'); await wait(400);
  console.log('lesson', await page.evaluate(() => ({ raga: CONFIG.music.raga, meta: lessonMeta.textContent, next: lessonNext.textContent })));
  await page.evaluate(() => { CONFIG.drone.enabled = false; App.applySetting('drone.enabled'); }); await wait(500);
  console.log('quiet before listen', await page.evaluate(() => window.__level && __level()));
  await page.click('#lsListen');
  const lv = [], marks = [];
  for (let i = 0; i < 70; i++) {
    await wait(50);
    const s = await page.evaluate(() => ({ l: window.__level(), cur: (document.querySelector('#lessonTrack .c.cur b') || {}).textContent }));
    lv.push(s.l);
    if (marks[marks.length - 1] !== s.cur) marks.push(s.cur);
    if (i === 30) await page.screenshot({ path: SP + 'S-listen.png' });
  }
  console.log('output level', lv.join(' '));
  console.log('marked', marks.join(' '));
  await wait(8000);
  console.log('after listen', await page.evaluate(() => ({ level: __level(), meta: lessonMeta.textContent })));
  for (const inst of ['mandolin', 'violin', 'tone']) {
    await page.evaluate(i => { CONFIG.audio.instrument = i; App.applySetting('audio.instrument'); }, inst); await wait(1500);
    await page.click('#lsListen'); await wait(900);
    const playing = await page.evaluate(() => __level());
    await page.click('#lsListen'); await wait(150);
    console.log(inst, 'playing level', playing, '-> stopped level', await page.evaluate(() => __level()));
  }
  await page.click('#lsExit');
  // a raga with no clip on the stub
  await page.evaluate(() => App.setRaga('abheri'));
  await showSongs(page);
  await page.click('#btnSig');
  await page.waitForFunction(() => !btnSig.disabled, null, { timeout: 60000 });
  console.log('abheri:', await page.evaluate(() => sigInfo.textContent), await page.evaluate(() => __msgs.filter(m => m.kind === 'clip').pop().url));
  console.log('errors', errs);
  await browser.close();
})();
