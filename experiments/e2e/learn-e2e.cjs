const WORK = (process.env.JDG_WORK || require('path').join(__dirname, '..', 'work')) + '/', ROOT = require('path').join(__dirname, '..', '..') + '/';
const { chromium } = require('playwright');
const fs = require('fs');
const SP = WORK + '';
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 1, radiusY: 1 })) });
  const wait = ms => page.waitForTimeout(ms);
  await page.goto('http://localhost:8765/'); await wait(400);
  await touch('touchStart', [[400, 200, 1]]); await touch('touchEnd', []); await wait(100);
  const hand = (cx, cy) => [[cx - 105, cy + 8], [cx - 35, cy - 14], [cx + 35, cy - 10], [cx + 100, cy + 10]];
  await touch('touchStart', hand(420, 292).map(([x, y], i) => [x, y, 20 + i])); await wait(1300); await touch('touchEnd', []); await wait(150);
  await touch('touchStart', hand(430, 97).map(([x, y], i) => [x, y, 30 + i])); await wait(1300); await touch('touchEnd', []); await wait(2600);
  console.log('phase', await page.evaluate(() => App.state().phase));
  await page.click('#gear'); await wait(200);
  await page.click('[data-category="Songs"]');
  await page.screenshot({ path: SP + 'L-menu.png' });
  await page.selectOption('#songSel', 'sri-gananatha');
  await page.click('#btnLearn'); await wait(400);
  console.log('raga', await page.evaluate(() => CONFIG.music.raga));
  const txt = async () => page.evaluate(() => ({ meta: lessonMeta.textContent, next: lessonNext.textContent, done: document.querySelectorAll('#lessonTrack .c.done').length }));
  console.log(await txt());
  await page.screenshot({ path: SP + 'L-start.png' });
  // play the expected notes by touching each target's finger zone (flick when asked)
  let id = 100;
  const playTarget = async (wrong) => {
    const t = await page.evaluate(() => {
      const st = App.state(); const next = lessonNext.textContent;
      const m = next.match(/(bottom|top) · (\w+) finger/);
      const half = m[1] === 'bottom' ? 'lower' : 'upper'; const z = st.model.halves[half].zones[m[2]];
      return { x: z.x, y: z.y, up: /flick up/.test(next), down: /flick down/.test(next), half, finger: m[2] };
    });
    let x = t.x, y = t.y;
    if (wrong) { const z = await page.evaluate(h => App.state().model.halves[h].zones.index, t.half === 'lower' ? 'upper' : 'lower'); x = z.x; y = z.y; }
    id++;
    await touch('touchStart', [[x, y, id]]); await wait(30);
    if (!wrong && (t.up || t.down)) { for (let k = 1; k <= 4; k++) { await touch('touchMove', [[x, y + (t.up ? -12 : 12) * k, id]]); await wait(15); } }
    await wait(60); await touch('touchEnd', []); await wait(120);
  };
  for (let k = 0; k < 6; k++) await playTarget();
  console.log('after 6', await txt());
  await page.screenshot({ path: SP + 'L-mid.png' });
  await playTarget(true);
  console.log('after wrong', await txt());
  await wait(100); await page.screenshot({ path: SP + 'L-miss.png' });
  for (let k = 0; k < 6; k++) await playTarget();
  console.log('after line 1', await txt());
  // listen
  await page.click('#lsListen'); await wait(1500);
  await page.screenshot({ path: SP + 'L-listen.png' });
  await wait(9000);
  console.log('after listen', await txt());
  // editor with a pasted page (local test only)
  await page.click('#gear'); await wait(150);
  await page.click('[data-mode="advanced"]');
  await page.click('[data-category="Practice"]');
  await page.click('[data-group="Songs"]');
  await page.click('#btnSongAdd'); await wait(200);
  await page.fill('#edText', fs.readFileSync(SP + 'web/tatvamariya.paste.txt', 'utf8'));
  await wait(200);
  console.log('editor', await page.evaluate(() => ({ title: edTitle.value, raga: edRaga.value, status: edStatus.textContent })));
  await page.screenshot({ path: SP + 'L-editor.png' });
  await page.click('#edSave'); await wait(200);
  console.log('picker', await page.evaluate(() => [...songSel.options].map(o => o.text)));
  await page.click('#btnLearn'); await wait(400);
  console.log('pasted lesson', await txt());
  await page.screenshot({ path: SP + 'L-pasted.png' });
  // edit a copy of the varnam
  await page.click('#gear'); await wait(150);
  await page.click('[data-category="Practice"]');
  await page.click('[data-group="Songs"]');
  await page.selectOption('#songSel', 'ninnukori-mohanam');
  await page.click('#btnSongEdit'); await wait(200);
  console.log('copy text starts', (await page.inputValue('#edText')).slice(0, 160));
  await page.click('#edCancel'); await wait(100);
  await page.click('#btnLearn'); await wait(300);
  console.log('varnam', await txt());
  await page.screenshot({ path: SP + 'L-varnam.png' });
  await page.click('#lsExit');
  // breathing
  await page.evaluate(() => { CONFIG.ui.breathing = true; CONFIG.ui.breathsPerMin = 12; App.applySetting('ui.breathing'); });
  await wait(2500); await page.screenshot({ path: SP + 'B-peak.png' });
  await wait(2500); await page.screenshot({ path: SP + 'B-low.png' });
  console.log('errors', errs);
  await page.evaluate(() => localStorage.clear());
  await browser.close();
})();
