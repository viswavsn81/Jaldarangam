// From the repo root with Playwright installed. No server or external requests.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function main() {
  const browser = await chromium.launch({ channel: process.env.JDG_BROWSER, args: ['--mute-audio'] });
  try {
    const page = await browser.newPage({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => new URL(route.request().url()).pathname === '/'
      ? route.fulfill({ path: 'index.html', contentType: 'text/html' }) : route.abort());
    await page.goto('http://localhost/');
    const tap = selector => page.tap(selector, { timeout: 4000 });
    const category = name => tap('[data-category="' + name + '"]');
    const group = name => tap('[data-group="' + name + '"]');
    const mode = name => tap('[data-mode="' + name + '"]');
    const keys = () => page.locator('#settings [data-key]:visible').evaluateAll(es => es.map(e => e.dataset.key));
    const state = () => page.evaluate(() => [App.mode, CONFIG.ui.showZones, CONFIG.gestures.octaveInput, CONFIG.audio.tempo]);
    const fitting = selector => page.locator(selector).evaluate(e => e.scrollWidth <= e.clientWidth + 1);

    assert.deepEqual(await page.evaluate(() => [App.mode, CONFIG.ui.showZones, CONFIG.ui.hiRes, CONFIG.audio.instrument]),
      ['beginner', true, false, 'mandolin']);
    await tap('#tourStart');
    const positions = () => page.locator('.swara').evaluateAll(es => es.map(e => e.offsetLeft));
    const right = await positions();
    await tap('[data-hand="left"]');
    const left = await positions();
    assert.ok(right[0] < right[3] && left[0] > left[3]);
    assert.deepEqual(await page.locator('.swara').allTextContents(), ['Sa', 'Ri', 'Ga', 'Ma']);
    await tap('[data-hand="right"]');
    await tap('#tourNext');
    assert.deepEqual(await page.locator('.swara').allTextContents(), ['Pa', 'Da', 'Ni', "Sa'"]);
    await tap('#tourNext');
    await page.evaluate(() => {
      const on = AudioEngine.noteOn;
      window.previews = [];
      AudioEngine.noteOn = (key, midi, ...rest) => {
        window.previews.push(midi);
        return on(key, midi, ...rest);
      };
    });
    for (const note of await page.locator('#guideNotes button').all()) await note.tap();
    assert.deepEqual(await page.evaluate(() => window.previews), [61, 62, 65, 66, 68, 69, 72, 73]);
    await tap('#tourNext');
    assert.equal(await page.evaluate(() => App.state().phase), 'calibrate');
    const cdp = await page.context().newCDPSession(page);
    for (const y of [290, 100]) {
      const touchPoints = [315, 385, 455, 525].map((x, id) => ({ x, y: y + [8, -14, -10, 10][id], id }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
      await page.waitForFunction(y => y > 200 ? App.state().calibStage === 1 : App.state().phase === 'play', y, { timeout: 4000 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await tap('#gear');
    assert.deepEqual((await keys()).sort(), ['audio.instrument', 'audio.masterVolume', 'music.raga']);
    await category('Songs');
    assert.ok(await page.isVisible('#btnLearn') && !await page.isVisible('#btnSongAdd'));
    await category('Hand');
    await tap('[data-key="ui.showZones"]');
    await mode('advanced');
    // The raga picker is shared by tuning and the per-raga anya swara editor.
    const all = await page.locator('#settings [data-key]').evaluateAll(es => es.map(e => e.dataset.key));
    const visited = [];
    for (const button of await page.locator('[data-category]').all()) {
      await button.tap();
      assert.deepEqual(await keys(), []);
      const names = await page.locator('[data-group]').evaluateAll(es => es.map(e => e.dataset.group));
      for (const name of names) {
        await group(name);
        assert.ok(await fitting('#detail'), name);
        visited.push(...await keys());
        await tap('#goBack');
      }
    }
    assert.deepEqual(visited.sort(), [...all, 'music.raga'].sort());
    await category('Sound');
    await group('Anya swaras');
    const raga = key => page.selectOption('[data-key="music.raga"]', key);
    const ga = '[aria-label="Ga extra note"]';
    await raga('desh');
    assert.equal(await page.inputValue(ga), '');
    await page.selectOption(ga, 'G2');
    assert.equal(await page.evaluate(() => Music.RAGAS.desh.swaras.Ga.anya.variant), 'G2');
    assert.ok(!await page.isVisible('[aria-label="Ni extra note"]'));
    await raga('kapi');
    assert.equal(await page.inputValue(ga), 'G3');
    await page.selectOption(ga, '');
    assert.equal(await page.inputValue(ga), '');
    await tap('#anyaReset');
    assert.equal(await page.inputValue(ga), 'G3');
    await raga('desh');
    assert.equal(await page.inputValue(ga), 'G2');
    await category('Playing');
    await group('Octave & bend');
    await page.selectOption('[data-key="gestures.octaveInput"]', 'flick');
    await mode('beginner');
    await page.reload();
    assert.deepEqual((await state()).slice(0, 3), ['beginner', false, 'strip']);
    assert.equal(await page.evaluate(() => Music.RAGAS.desh.swaras.Ga.anya.variant), 'G2');
    await tap('#playNow');
    assert.equal(await page.evaluate(() => App.state().phase), 'play');
    await tap('#gear');
    await mode('advanced');
    assert.equal((await state())[2], 'flick');
    await tap('#showGuide');
    await tap('#tourClose');
    await tap('#btnClose');
    // A v3 player keeps their configuration, including an eyes-free display.
    await page.evaluate(() => localStorage.setItem('jdg.settings.v1', JSON.stringify({
      _v: 3, 'gestures.octaveInput': 'both', 'audio.tempo': 137, 'ui.showZones': false,
    })));
    await page.setViewportSize({ width: 568, height: 320 });
    await page.reload();
    assert.deepEqual(await state(), ['advanced', false, 'both', 137]);
    await tap('#tourStart');
    assert.ok(await fitting('.guide'));
    await tap('#tourClose');
    await tap('#playNow');
    await tap('#gear');
    await mode('beginner');
    assert.deepEqual((await state()).slice(0, 3), ['beginner', true, 'strip']);
    await mode('advanced');
    assert.deepEqual(await state(), ['advanced', false, 'both', 137]);
    assert.deepEqual(errors, []);
    console.log('Tutorial, calibration, modes, per-raga anya swaras and all', all.length, 'settings passed.');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
