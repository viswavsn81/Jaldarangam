// Run with Playwright from the repo root. Set JDG_HTML to measure an older page.
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');

// Use the real input listeners, inference, gesture timers, and audio engine. Pause the offline
// renderer at each event. JS time is exact, audio time quantized to 128-frame blocks.
async function replay(instrument) {
  const ctx = AudioEngine.ctx;
  const stage = document.getElementById('stage');
  const settings = { ...CONFIG.gestures };
  CONFIG.audio.instrument = instrument;
  CONFIG.feedback.haptics = CONFIG.feedback.fretHaptic = CONFIG.feedback.halfCue = false;
  CONFIG.ui.water = false;
  const midis = [61, 62, 65, 66, 68, 69, 72, 73]; // C# Mayamalavagowla
  const bank = await AudioEngine.ensureSamples(instrument, midis);
  if (instrument === 'violin' && bank.loaded !== midis.length) throw Error('Violin samples missing');
  let seed = 12;
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  let now = 0, nextId = 0, start = 0;
  const timers = new Map();
  performance.now = () => now;
  window.setTimeout = (fn, ms = 0) => {
    timers.set(++nextId, { fn, at: now + ms });
    return nextId;
  };
  window.clearTimeout = id => timers.delete(id);
  const active = new Map();
  const rows = [];
  let trace = [];
  function record(kind, fields) {
    trace.push({ ms: now - start, kind, ...fields });
  }
  function touch(type, slot, id = 1) {
    const [x, y] = Array.isArray(slot) ? slot : [300 + (slot % 4) * 70, slot >= 4 ? 100 : 300];
    const point = new Touch({ identifier: id, target: stage, clientX: x, clientY: y });
    if (type === 'start' || type === 'move') active.set(id, point);
    else active.delete(id);
    const event = new TouchEvent('touch' + type, { changedTouches: [point], touches: [...active.values()], cancelable: true });
    // Deliberately offset the input clock. Only differences within a clock are meaningful.
    Object.defineProperty(event, 'timeStamp', { value: now + 205 });
    record(type, { id, slot, x, y });
    stage.dispatchEvent(event);
    if (type === 'start') {
      const e = App.state().held.get('t' + id);
      record('assigned', { id, finger: e?.finger, slot: e?.startSlot, result: e?.kind });
    }
  }
  document.getElementById('begin').click();
  // Calibrate with equally spaced zones as in tests/zones.test.mjs.
  for (const row of [0, 4]) {
    for (let i = 0; i < 4; i++) touch('start', row + i, i);
    const hold = [...timers.entries()].find(([, t]) => t.at === CONFIG.inference.calibrationHoldMs);
    timers.delete(hold[0]);
    hold[1].fn();
    for (let i = 0; i < 4; i++) touch('end', row + i, i);
  }
  if (App.state().phase !== 'play') throw Error('Calibration failed');

  for (const key of ['update', 'resolve', 'lift']) {
    const run = Gestures[key];
    Gestures[key] = (...args) => {
      const result = run(...args);
      for (const e of result.events) record('gesture', e);
      return result;
    };
  }
  for (const key of ['noteOn', 'noteOff', 'shift', 'glide', 'setPitch']) {
    const run = AudioEngine[key];
    AudioEngine[key] = (voice, midi, ...args) => {
      const result = run(voice, midi, ...args);
      record(key, { voice, midi, audioMs: ctx.currentTime * 1000 - start, bow: result?.bow });
      return result;
    };
  }
  const render = ctx.startRendering.bind(ctx);
  const resume = ctx.resume.bind(ctx);
  ctx.resume = () => {}; // only the replay clock can resume an offline render
  let finished;
  async function advance(at) {
    if (at >= ctx.length / 48) throw Error('Replay exceeds context duration');
    if (at * 48 > Math.round(ctx.currentTime * 48000)) {
      const suspended = ctx.suspend(at / 1000);
      if (finished) await resume();
      else finished = render();
      await suspended;
    }
    now = at;
  }
  async function phrase(name, gap, events, options = {}) {
    Object.assign(CONFIG.gestures, settings, options);
    start = now + 240;
    trace = [];
    for (const [ms, type, slot, id] of events.sort((a, b) => a[0] - b[0])) {
      const at = start + ms;
      for (;;) {
        const first = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
        if (!first || first[1].at > at) break;
        timers.delete(first[0]);
        await advance(first[1].at);
        first[1].fn();
      }
      await advance(at);
      if (type === 'pause') { active.clear(); window.JDG_onPause(); }
      else if (type !== 'wait') touch(type, slot, id);
    }
    if (active.size || App.state().held.size) throw Error('Unreleased touch');
    const live = window.JDG_trace?.().filter(e => e.jsMs >= start);
    rows.push({ name, gap, start, trace, live });
  }

  await advance(2500); // let calibration sounds finish
  for (const gap of [150, 100, 75, 50, 40, 30, 25, 22, 21, 20, 19, 18, 16, 15, 14, 12, 8]) {
    for (const name of ['repeat', 'alternate', 'overlap', 'cross-row']) {
      const taps = [];
      for (let i = 0; i < 8; i++) {
        const slot = name === 'repeat' ? 0 : (i % 2) * (name === 'cross-row' ? 4 : 1);
        const hold = Math.round(gap * (name === 'overlap' || name === 'cross-row' ? 1.3 : 0.65));
        taps.push([i * gap, 'start', slot, i], [i * gap + hold, 'end', slot, i]);
      }
      await phrase(name, gap, taps);
    }
    await phrase('slide', gap, [[0, 'start', 0], [gap, 'move', 1], [2 * gap, 'move', 2],
      [3 * gap, 'move', 3], [4 * gap, 'end', 3], [4 * gap + 100, 'wait']]);
  }
  for (const hold of [100, 67, 66, 65, 50, 48, 47, 46, 45, 44, 43, 25, 22, 21, 16, 8, 0]) {
    await phrase('swish', hold, [[0, 'start', 0], [50, 'move', 4], [50 + hold, 'end', 4], [200, 'wait']]);
  }
  // Linear stroke. Shift its start relative to a 16 ms sampling clock to expose phase effects.
  for (const duration of [600, 400, 300, 200, 150, 125, 110, 109, 108, 107, 106, 105, 100, 98, 96, 90, 88, 84, 81, 80, 79, 78, 77, 76, 75, 70, 64, 60, 50]) {
    const phases = instrument === 'mandolin' && duration < 200 ? 16 : 1;
    for (let offset = 0; offset < phases; offset++) {
      const moves = [[0, 'start', 0]];
      for (let ms = 16 - offset; ms < duration; ms += 16) moves.push([ms, 'move', [300, 300 - 200 * ms / duration]]);
      moves.push([duration, 'end', 4], [duration + 120, 'wait']);
      await phrase('climb', duration, moves);
      rows.at(-1).offset = offset;
    }
  }
  await phrase('last-on-lift', 50, [[0, 'start', 0], [50, 'move', 1], [100, 'move', 2], [150, 'end', 3]]);
  await phrase('cancel', 8, [[0, 'start', 0], [50, 'move', 4], [58, 'cancel', 4], [200, 'wait']]);
  await phrase('pause', 8, [[0, 'start', 0], [50, 'move', 4], [58, 'pause'], [200, 'wait']]);
  await phrase('takeover', 8, [[0, 'start', 0], [50, 'move', 4], [58, 'start', 4, 2],
    [60, 'end', 4], [120, 'end', 4, 2], [200, 'wait']]);
  await phrase('jitter', 30, [[0, 'start', 0], [30, 'end', [315, 299]]]);
  await phrase('tap', 30, [[0, 'start', 0], [30, 'end', 0]]);
  const flick = { octaveInput: 'flick', octaveMode: 'wait-for-gesture' };
  await phrase('deferred', 30, [[0, 'start', 0], [30, 'end', 0]], flick);
  await phrase('flick', 45, [[0, 'start', 0], [20, 'move', [300, 260]], [45, 'end', [300, 260]]], flick);
  await phrase('flick-cancel', 45, [[0, 'start', 0], [20, 'move', [300, 260]], [45, 'cancel', [300, 260]]], flick);
  await phrase('flick-hold', 150, [[0, 'start', 0], [20, 'move', [300, 260]], [150, 'end', [300, 260]]], flick);
  await phrase('slow', 500, [[0, 'start', 0], [500, 'move', 1], [850, 'end', 1]]);
  CONFIG.music.raga = 'malahari';
  await phrase('dwell', 200, [[0, 'start', 1], [50, 'move', 2], [250, 'end', 2]]);
  CONFIG.music.raga = 'mayamalavagowla';
  // A second contact deliberately claims the same held zone. Keep this last since it moves the model.
  await phrase('occupied', 50, [[0, 'start', [290, 300]], [50, 'start', [310, 300], 2],
    [60, 'end', [290, 300]], [90, 'end', [310, 300], 2]]);
  await resume();
  const pcm = (await finished).getChannelData(0);
  for (const row of rows) {
    if (row.name === 'swish' && row.gap === 100 && instrument === 'tone') {
      // Estimate the glide pitch from the simple-tone mix before the landing bow.
      const crossings = [];
      for (let i = (row.start + 90) * 48; i < (row.start + 115) * 48; i++) {
        if (pcm[i] >= 0 && pcm[i - 1] < 0) crossings.push(i);
      }
      row.toneHz = 48000 * (crossings.length - 1) / (crossings.at(-1) - crossings[0]);
    }
    for (const e of row.trace.filter(e => e.kind === 'noteOn')) {
      const i = Math.round((row.start + e.audioMs) * 48);
      const block = pcm.subarray(i + 6 * 48, i + 26 * 48);
      e.mixDb = Math.round(10 * Math.log10(block.reduce((s, x) => s + x * x, 0) / block.length + 1e-12));
    }
  }
  return rows;
}

function attacks(row) {
  return row.trace.filter(e => e.kind === 'noteOn');
}

function verify(instrument, rows) {
  const mandolin = instrument === 'mandolin';
  const find = (name, gap) => rows.find(r => r.name === name && (gap == null || gap === r.gap));
  const starts = row => attacks(row).map(e => [e.ms, e.midi]);
  for (const row of rows) {
    const { name, gap } = row;
    const label = instrument + ' ' + name + ' ' + gap;
    if (['repeat', 'alternate', 'overlap', 'cross-row'].includes(name)) {
      const other = { repeat: 61, alternate: 62, overlap: 62, 'cross-row': 68 }[name];
      const expected = Array.from({ length: 8 }, (_, i) => [i * gap, i % 2 ? other : 61]);
      assert.deepEqual(starts(row), expected, label);
      assert.equal(row.live.filter(e => e.event === 'start').length, 8, label);
      assert.equal(new Set(attacks(row).map(e => e.audioMs)).size, 8, label);
    }
    if (mandolin && name === 'slide') {
      assert.deepEqual(starts(row), [[0, 61], [gap, 62], [gap * 2, 65], [gap * 3, 66]], label);
    }
    if (mandolin && name === 'climb') {
      const notes = attacks(row);
      assert.equal(notes.at(-1).midi, 68, label);
      assert.ok(notes.every(e => e.ms <= gap), label);
      if (gap >= 80) {
        assert.deepEqual(notes.map(e => e.midi), [61, 62, 65, 66, 68], label);
        assert.equal(new Set(notes.map(e => e.audioMs)).size, 5, label);
      }
    }
    if (name === 'swish' && !mandolin) {
      const target = row.trace.find(e => e.kind === 'setPitch');
      assert.deepEqual([target.ms, target.midi], [50, 68], label);
    }
  }
  assert.deepEqual(starts(find('jitter')), [[0, 61]]);
  assert.deepEqual(starts(find('deferred')), [[30, 61]]);
  assert.deepEqual(starts(find('flick')), [[45, 73]]);
  assert.deepEqual(starts(find('flick-hold')), [[85, 73]]);
  assert.deepEqual(starts(find('flick-cancel')), []);
  assert.deepEqual(starts(find('occupied')), [[0, 61], [50, 62]]); // held finger stays reserved
  const end = find('last-on-lift').trace.filter(e => e.kind === 'noteOn' || e.kind === 'setPitch');
  assert.deepEqual(end.map(e => e.midi), [61, 62, 65, 66]);
  assert.equal(end.at(-1).ms, 150);
  if (mandolin) {
    assert.deepEqual(starts(find('swish', 100)), [[0, 61], [50, 62], [72, 65], [94, 66], [116, 68]]);
    assert.deepEqual(starts(find('swish', 16)), [[0, 61], [50, 62], [66, 68]]);
    assert.deepEqual(starts(find('cancel')), [[0, 61], [50, 62]]);
    assert.deepEqual(starts(find('pause')), [[0, 61], [50, 62]]);
    assert.deepEqual(starts(find('takeover')), [[0, 61], [50, 62], [58, 68]]);
    assert.deepEqual(starts(find('dwell')), [[0, 62], [195, 65]]);
    assert.equal(find('slow').trace.find(e => e.kind === 'glide').midi, 62);
  } else {
    assert.deepEqual(starts(find('slow')), [[0, 61], [565, 62]]);
    assert.deepEqual(starts(find('swish', 100)), [[0, 61], [115, 68]]);
    assert.deepEqual(find('takeover').trace.filter(e => e.kind === 'noteOff').map(e => e.ms), [120]);
  }
  if (instrument === 'tone') assert.ok(Math.abs(find('swish', 100).toneHz - 415.3) < 15);
}

async function main() {
  const browser = await chromium.launch({ channel: process.env.JDG_BROWSER });
  const errors = [];
  try {
    for (const instrument of ['mandolin', 'tone', 'violin']) {
      const page = await browser.newPage({ hasTouch: true, viewport: { width: 852, height: 393 } });
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const path = new URL(route.request().url()).pathname.slice(1);
        if (!path) return route.fulfill({ path: process.env.JDG_HTML || 'index.html', contentType: 'text/html' });
        if (/^(samples|icons)\//.test(path)) return route.fulfill({ path });
        return route.abort();
      });
      await page.addInitScript(() => {
        window.AudioContext = class extends OfflineAudioContext {
          constructor() { super(1, 300 * 48000, 48000); }
          get state() { return 'running'; }
        };
      });
      await page.goto('http://localhost/?liveTrace=1');
      const rows = await page.evaluate(replay, instrument);
      await page.close();
      fs.mkdirSync('experiments/work', { recursive: true });
      const prefix = process.env.JDG_HTML ? 'baseline-' : '';
      fs.writeFileSync('experiments/work/' + prefix + instrument + '.json', JSON.stringify(rows, null, 2));
      if (!prefix) verify(instrument, rows);
      console.log(instrument, rows.length, 'phrases recorded');
      if (instrument === 'mandolin') {
        const climbs = rows.filter(r => r.name === 'climb');
        for (const duration of new Set(climbs.map(r => r.gap))) {
          const group = climbs.filter(r => r.gap === duration);
          const full = group.filter(r => attacks(r).map(e => e.midi).join() === '61,62,65,66,68');
          const separate = full.filter(r => new Set(attacks(r).map(e => e.audioMs)).size === 5);
          console.log(duration, 'ms climb:', full.length, 'of', group.length, 'complete,', separate.length, 'in distinct blocks');
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
