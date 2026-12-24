// From the repo root with Playwright. Use local assets and a silent stand-in
// for the tutor clock. No signature recording or network access required.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function run() {
  const browser = await chromium.launch({ channel: process.env.JDG_BROWSER, args: ['--mute-audio'] });
  try {
    const page = await browser.newPage({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname.slice(1);
      if (!path) return route.fulfill({ path: 'index.html', contentType: 'text/html' });
      if (path.startsWith('samples/')) return route.fulfill({ path });
      return route.abort();
    });
    await page.addInitScript(() => {
      window.JDG_NATIVE = { platform: 'ios', personalBuild: true };
      window.webkit = { messageHandlers: { jdg: { postMessage() {} } } };
    });
    await page.goto('http://localhost/?liveTrace=1');
    await page.tap('#playNow');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    for (const y of [290, 100]) {
      await touch('touchStart', [310, 380, 450, 520].map((x, id) => ({ x, y: y + [8, -14, -10, 10][id], id })));
      await page.waitForFunction(y => y > 200 ? App.state().calibStage === 1 : App.state().phase === 'play', y, { timeout: 4000 });
      await touch('touchEnd', []);
    }
    const pairs = await page.evaluate(() => Object.entries(Music.RAGAS).flatMap(([key, r]) =>
      Music.SLOTS.flatMap((slot, k) => {
        const e = r.swaras[slot], alt = e?.down || e?.anya;
        return alt ? [{ key, k, forms: [e.semi, alt.semi].sort((a, b) => a - b), base:e.semi, anya:e.anya?.semi }] : [];
      })));
    assert.equal(pairs.filter(p => p.anya == null).length, 14);
    assert.equal(pairs.filter(p => p.anya != null).length, 7);
    for (const {key, k, forms} of pairs) {
      await page.evaluate(key => App.setRaga(key), key);
      for (const sign of [-1, 1]) {
        const { x, y, offset } = await page.evaluate(k => {
          const row = App.state().model.halves[k < 4 ? 'lower' : 'upper'].zones;
          const {x, y} = row[Inference.FINGERS[k % 4 - 1]];
          return { x, y, offset: JDG_trace().length };
        }, k);
        await touch('touchStart', [{x, y, id: 1}]);
        for (const d of [12, 26, 46, 58, 70]) await touch('touchMove', [{x: x + d, y: y - sign * d, id: 1}]);
        await touch('touchEnd', []);
        const actual = await page.evaluate(i => JDG_trace().slice(i).filter(e => e.event === 'zone').map(e => e.midi - 61), offset);
        assert.deepEqual(actual, [forms[sign > 0 ? 1 : 0]], key + ' form ' + sign);
      }
    }
    console.log('Both diagonal pitches passed for all 21 two-form positions.');
    for (const key of ['kapi','sindhubhairavi']) {
      await page.evaluate(key => App.setRaga(key),key);
      if (process.env.JDG_SHOTS) {
        await page.waitForFunction(() => document.getElementById('ragaTag').textContent.startsWith(Music.RAGAS[CONFIG.music.raga].name));
        await page.screenshot({path: process.env.JDG_SHOTS + '/' + key + '.png'});
      }
      for (const [x,y,dir,expected] of [
        [310,298,1,key === 'kapi' ? [2,5] : [1,3,5]],
        [520,300,-1,key === 'kapi' ? [3,2,0] : [3,1,0]],
        [310,108,1,key === 'kapi' ? [10,12] : [8,10,12]],
        [520,110,-1,key === 'kapi' ? [10,9,7] : [10,8,7]],
      ]) {
        const offset = await page.evaluate(() => JDG_trace().length);
        await touch('touchStart', [{x,y,id:1}]);
        for (let d = 70; d <= 210; d += 70) await touch('touchMove', [{x:x+dir*d, y, id:1}]);
        await touch('touchEnd', []);
        const actual = await page.evaluate(i => JDG_trace().slice(i).filter(e => e.event === 'zone').map(e => e.midi - 61), offset);
        assert.deepEqual(actual, expected, key + ' straight run from ' + x + ',' + y);
      }
    }
    console.log('Both rows in both directions preserved the usual scale and skips.');
    for (const {key, k, base, anya} of pairs.filter(p => p.anya != null)) {
      await page.evaluate(key => App.setRaga(key), key);
      const x = 310 + 70 * (k % 4), y = (k < 4 ? 290 : 100) + [8,-14,-10,10][k % 4];
      for (const note of [base, anya, base]) {
        const start = await page.evaluate(() => JDG_trace().length);
        await touch('touchStart', [{x, y:y - 19 * Math.sign(note - base), id:1}]);
        await touch('touchEnd', []);
        const midi = await page.evaluate(i => JDG_trace().slice(i).find(e => e.event === 'start' && e.voiceKey.startsWith('f:'))?.midi, start);
        assert.equal(midi, 61 + note, key + ' tap ' + note);
      }
    }
    console.log('Centre, anya and return taps passed.');
    // Add a note to a raga with no preset, then use it through the regular touch path.
    await page.tap('#gear');
    await page.tap('[data-mode="advanced"]');
    await page.tap('[data-group="Anya swaras"]');
    const selectRaga = key => page.selectOption('[data-key="music.raga"]', key);
    await selectRaga('kapi');
    if (process.env.JDG_SHOTS) await page.screenshot({path: process.env.JDG_SHOTS + '/anya-settings.png'});
    await selectRaga('desh');
    await page.selectOption('[aria-label="Ga extra note"]','G2');
    await page.tap('[data-mode="beginner"]');
    await page.tap('#btnClose');
    const offset = await page.evaluate(() => JDG_trace().length);
    await touch('touchStart', [{x:380,y:276,id:1}]);
    for (const d of [16,35,55,70]) await touch('touchMove', [{x:380+d,y:276+d,id:1}]);
    await touch('touchEnd', []);
    assert.deepEqual(await page.evaluate(i => JDG_trace().slice(i).filter(e => e.event === 'zone').map(e => e.midi - 61),offset),[3]);
    console.log('Player-selected extra worked after switching to Beginner.');
    await page.evaluate(() => {
      App.setRaga('dwijavanti');
      localStorage.setItem('jdg.songs.v1', JSON.stringify([{ id:'fixture', title:'Dwijavanti', raga:'dwijavanti',
        sections:[{ name:'Practice', lines:[{ sw:'R G R G', pitch:{ semis:[2,3,2,4] } }] }] }]));
      Learn.start('fixture');
    });
    const move = (dx,dy) => touch('touchMove', [{x:380+dx, y:276+dy, id:1}]);
    await touch('touchStart', [{x:380, y:276, id:1}]);
    assert.match(await page.innerText('#lessonNext'), /G2.*45° down/);
    if (process.env.JDG_SHOTS) await page.screenshot({path: process.env.JDG_SHOTS + '/down.png'});
    await move(35,35); await move(70,70);
    assert.match(await page.innerText('#lessonNext'), /Ri.*Slide back/);
    if (process.env.JDG_SHOTS) await page.screenshot({path: process.env.JDG_SHOTS + '/back.png'});
    await move(35,35); await move(0,0);
    assert.match(await page.innerText('#lessonNext'), /G3.*45° up/);
    if (process.env.JDG_SHOTS) await page.screenshot({path: process.env.JDG_SHOTS + '/up.png'});
    await move(35,-35); await move(70,-70);
    await touch('touchEnd', []);
    assert.match(await page.innerText('#lessonNext'), /Song complete/);
    assert.deepEqual(errors, []);
    console.log('Practice finger cues passed.');
  } finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
