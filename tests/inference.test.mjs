// Finger inference + gesture tests. Run: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Inference = loadModule('inference', 'Inference');
const Gestures = loadModule('gestures', 'Gestures');

// Real right hand from an iPad (CSS px, contact radius): thumb reported 42, fingers 21.
const IPAD_HAND = [
  { id: 't1', x: 323, y: 582, rx: 42, ry: 42 }, // thumb
  { id: 't2', x: 448, y: 264, rx: 21, ry: 21 }, // index
  { id: 't3', x: 624, y: 188, rx: 21, ry: 21 }, // middle
  { id: 't4', x: 763, y: 202, rx: 21, ry: 21 }, // ring
  { id: 't5', x: 921, y: 295, rx: 21, ry: 21 }, // little
];
// A relaxed, narrower phone-sized right hand, no contact sizes (thumb found by position).
const PHONE_HAND = [
  { id: 'a', x: 160, y: 250 }, { id: 'b', x: 230, y: 228 }, { id: 'c', x: 300, y: 232 },
  { id: 'd', x: 365, y: 252 }, { id: 'e', x: 95, y: 345 },
];
const PHONE = { w: 844, h: 390 };
const mirror = (pts, W) => pts.map(p => ({ ...p, x: W - p.x }));
const shuffle = pts => [pts[3], pts[0], pts[4], pts[2], pts[1]];
const t = (id, x, y, extra = {}) => ({ id, x, y, t: 0, ...extra });

function calibrated(points = PHONE_HAND, screen = PHONE, opts = {}) {
  const r = Inference.calibrate(points, opts);
  assert.ok(r.ok, `calibration failed: ${r.reason}`);
  return { shape: r.shape, model: Inference.createModel(r.shape, screen, opts) };
}
const zone = (m, half, f) => m.halves[half].zones[f];

// ---------------------------------------------------------------- calibration
test('calibration labels a right hand (thumb by size, iPad data)', () => {
  const r = Inference.calibrate(shuffle(IPAD_HAND), {});
  assert.ok(r.ok);
  const s = r.shape;
  assert.equal(s.handedness, 'right');
  assert.equal(s.thumbBy, 'size');
  assert.equal(s.fingerRadius, 21);
  // index is leftmost, little rightmost
  assert.ok(s.offsets.index.x < s.offsets.middle.x && s.offsets.middle.x < s.offsets.ring.x && s.offsets.ring.x < s.offsets.little.x);
  assert.equal(Math.round(s.thumbOffset.x), 323 - 689); // relative to finger centroid
});

test('calibration labels a left hand (mirrored), thumb by position', () => {
  const r = Inference.calibrate(shuffle(mirror(PHONE_HAND, PHONE.w)), {});
  assert.ok(r.ok);
  assert.equal(r.shape.handedness, 'left');
  assert.equal(r.shape.thumbBy, 'position');
  // left hand: index is the rightmost finger
  const o = r.shape.offsets;
  assert.ok(o.index.x > o.middle.x && o.middle.x > o.ring.x && o.ring.x > o.little.x);
});

test('calibration fails with too few / too many / too-wide hands', () => {
  assert.equal(Inference.calibrate(PHONE_HAND.slice(0, 4), {}).reason, 'too-few');
  assert.equal(Inference.calibrate([...PHONE_HAND, t('z', 500, 200)], {}).reason, 'too-many');
  // The iPad hand's fingers span 473px: fine on a 1000px-wide iPad (half = 500px),
  // too wide for an 844px-wide phone (half = 422px).
  assert.ok(Inference.calibrate(IPAD_HAND, { maxSpanPx: 0.95 * 1000 / 2 }).ok);
  assert.equal(Inference.calibrate(IPAD_HAND, { maxSpanPx: 0.95 * 844 / 2 }).reason, 'too-wide');
  const bunched = [t('a', 100, 200), t('b', 105, 200), t('c', 110, 200), t('d', 115, 200), t('e', 60, 300)];
  assert.equal(Inference.calibrate(bunched, {}).reason, 'too-close');
});

test('model places the hand in both halves, fingers inside their half', () => {
  const { model } = calibrated();
  for (const f of Inference.FINGERS) {
    assert.ok(zone(model, 'lower', f).x < PHONE.w / 2, `lower ${f}`);
    assert.ok(zone(model, 'upper', f).x > PHONE.w / 2, `upper ${f}`);
  }
});

// ---------------------------------------------------------------- classification
test('nearest-zone classification of single taps', () => {
  let { model } = calibrated();
  for (const half of ['lower', 'upper']) {
    for (const f of Inference.FINGERS) {
      const z = zone(model, half, f);
      const res = Inference.classify(model, [t('x', z.x + 6, z.y - 4)], [], {});
      model = res.model;
      assert.equal(res.results[0].kind, 'finger');
      assert.equal(res.results[0].finger, f, `${half} ${f}`);
      assert.equal(res.half, half);
    }
  }
});

test('thumb is recognised (by position) and plays no note; it pins the half', () => {
  let { model } = calibrated();
  const th = zone(model, 'lower', 'thumb');
  const r1 = Inference.classify(model, [t('th', th.x + 3, th.y)], [], {});
  assert.equal(r1.results[0].kind, 'thumb');
  // With the thumb resting in the lower half, a finger tap is classified in the lower half.
  const held = [{ kind: 'thumb', half: 'lower', finger: 'thumb' }];
  const z = zone(r1.model, 'lower', 'ring');
  const r2 = Inference.classify(r1.model, [t('f', z.x, z.y)], held, {});
  assert.equal(r2.half, 'lower');
  assert.equal(r2.results[0].finger, 'ring');
});

test('thumb is recognised by contact size (iPad data)', () => {
  const { model } = calibrated(IPAD_HAND, { w: 2000, h: 750 });
  const res = Inference.classify(model, [t('th', 330, 570, { rx: 42, ry: 42 })], [], {});
  assert.equal(res.results[0].kind, 'thumb');
});

test('touches far from every zone are rejected as unknown', () => {
  const { model } = calibrated();
  const z = zone(model, 'lower', 'little');
  const res = Inference.classify(model, [t('x', z.x + 2.2 * model.spacing, 20)], [{ kind: 'finger', half: 'lower', finger: 'index' }], {});
  assert.equal(res.results[0].kind, 'unknown');
  assert.equal(res.results[0].confidence, 0);
});

test('simultaneous touches claiming the same finger are split left-to-right', () => {
  const { model } = calibrated();
  const z = zone(model, 'lower', 'middle');
  // Both touches are nearest to "middle".
  const res = Inference.classify(model, [t('right', z.x + 12, z.y), t('left', z.x - 12, z.y)], [], {});
  const byId = Object.fromEntries(res.results.map(r => [r.id, r.finger]));
  const order = Inference.FINGERS;
  assert.ok(order.indexOf(byId.left) < order.indexOf(byId.right), JSON.stringify(byId));
  assert.ok([byId.left, byId.right].includes('middle'));
});

test('a held finger cannot be claimed again', () => {
  const { model } = calibrated();
  const z = zone(model, 'lower', 'middle');
  const res = Inference.classify(model, [t('x', z.x + 5, z.y)], [{ kind: 'finger', half: 'lower', finger: 'middle' }], {});
  assert.notEqual(res.results[0].finger, 'middle');
});

test('a whole hand landing shifted snaps the layout (chord)', () => {
  const { model } = calibrated();
  const dx = 40, dy = -25;
  const pts = Inference.FINGERS.map((f, i) => { const z = zone(model, 'lower', f); return t('c' + i, z.x + dx, z.y + dy); });
  const res = Inference.classify(model, pts, [], {});
  assert.ok(res.snapped);
  assert.deepEqual([...res.results.map(r => r.finger)], [...Inference.FINGERS]);
});

test('drift adaptation: zones follow a hand drifting 3px per tap over 50 taps', () => {
  let { model } = calibrated();
  const start = { ...zone(model, 'lower', 'ring') };
  const base = Object.fromEntries(Inference.FINGERS.map(f => [f, { ...zone(model, 'lower', f) }]));
  let wrong = 0, drift = 0;
  for (let k = 0; k < 50; k++) {
    drift += 3;
    const f = Inference.FINGERS[k % 4];
    const p = t('d' + k, base[f].x + drift, base[f].y + drift / 3);
    const res = Inference.classify(model, [p], [], {});
    model = res.model;
    if (res.results[0].finger !== f) wrong++;
  }
  assert.equal(wrong, 0);
  const end = zone(model, 'lower', 'ring');
  // The hand moved 150px; the model must have followed most of the way.
  assert.ok(end.x - start.x > 110, `followed only ${(end.x - start.x).toFixed(1)}px`);
  // Without adaptation, the final touches would be beyond reach:
  const res = Inference.classify(model, [t('z', base.ring.x + drift, base.ring.y + drift / 3)], [], { alpha: 0, anchorAlpha: 0 });
  assert.equal(res.results[0].finger, 'ring');
});

test('half switching needs a clearly better fit (hysteresis)', () => {
  let { model } = calibrated();
  const zl = zone(model, 'lower', 'little');
  model = Inference.classify(model, [t('a', zl.x, zl.y)], [], {}).model;
  assert.equal(model.currentHalf, 'lower');
  const zu = zone(model, 'upper', 'index');
  const mid = { x: (zl.x + zu.x) / 2 + 3, y: zl.y };
  // Barely closer to the upper half: stay in the lower half.
  assert.equal(Inference.classify(model, [t('b', mid.x, mid.y)], [], {}).half, 'lower');
  // Clearly in the upper half: switch, and report it.
  const r = Inference.classify(model, [t('c', zu.x, zu.y)], [], {});
  assert.equal(r.half, 'upper');
  assert.equal(r.halfChanged, true);
});

test('left-handed model puts the lower half on the right side', () => {
  const { model } = calibrated(mirror(PHONE_HAND, PHONE.w));
  assert.ok(zone(model, 'lower', 'index').x > PHONE.w / 2);
  assert.ok(zone(model, 'upper', 'index').x < PHONE.w / 2);
});

test('classify is pure: the input model is not mutated', () => {
  const { model } = calibrated();
  const before = JSON.stringify(model);
  const z = zone(model, 'lower', 'index');
  Inference.classify(model, [t('x', z.x + 10, z.y + 10)], [], {});
  assert.equal(JSON.stringify(model), before);
});

// ---------------------------------------------------------------- gestures
const swipe = (dy, ms, dx = 0) => {
  const tr = Gestures.start({ id: 's', x: 100, y: 200, t: 1000 });
  return Gestures.update(tr, { id: 's', x: 100 + dx, y: 200 - dy, t: 1000 + ms }, {});
};

test('swipe up past threshold within window -> octave up', () => {
  const r = swipe(30, 120);
  assert.deepEqual([...r.events.map(e => e.type)], ['octave']);
  assert.equal(r.events[0].octave, 1);
});
test('swipe down -> octave down', () => { assert.equal(swipe(-30, 120).events[0].octave, -1); });
test('below threshold -> no octave', () => { assert.equal(swipe(20, 120).events.length, 0); });
test('exactly at threshold counts', () => { assert.equal(swipe(25, 100).events[0].octave, 1); });
test('too late (after window) -> settle, not octave', () => {
  assert.deepEqual([...swipe(40, 300).events.map(e => e.type)], ['settle']);
});
test('mostly horizontal movement is not a swipe', () => { assert.equal(swipe(30, 100, 50).events.length, 0); });

test('after a swipe, the tracker waits for the window to end before gamakam starts', () => {
  let tr = Gestures.start({ id: 's', x: 0, y: 200, t: 0 });
  let r = Gestures.update(tr, { id: 's', x: 0, y: 170, t: 80 }, { gamakam: true });
  assert.equal(r.tracker.state, 'shifted');
  r = Gestures.update(r.tracker, { id: 's', x: 0, y: 150, t: 150 }, { gamakam: true });
  assert.equal(r.events.length, 0);
  r = Gestures.update(r.tracker, { id: 's', x: 0, y: 150, t: 300 }, { gamakam: true });
  assert.deepEqual([...r.events.map(e => e.type)], ['settle']);
});

test('gamakam: slow upward slide bends up, clamped to the range', () => {
  const o = { gamakam: true, gamakamPxPerSemitone: 28, gamakamRange: 2 };
  let tr = Gestures.start({ id: 'g', x: 0, y: 300, t: 0 });
  tr = Gestures.update(tr, { id: 'g', x: 0, y: 300, t: 300 }, o).tracker; // settle
  let last = 0;
  for (let k = 1; k <= 60; k++) {
    const r = Gestures.update(tr, { id: 'g', x: 0, y: 300 - k * 3, t: 300 + k * 16 }, o);
    tr = r.tracker;
    for (const e of r.events) if (e.type === 'bend') last = e.semitones;
  }
  assert.ok(last > 1.5 && last <= 2.0001, `bend ${last}`);
});

test('gamakam off: no bend events', () => {
  let tr = Gestures.start({ id: 'g', x: 0, y: 300, t: 0 });
  tr = Gestures.update(tr, { id: 'g', x: 0, y: 300, t: 300 }, {}).tracker;
  assert.equal(Gestures.update(tr, { id: 'g', x: 0, y: 250, t: 400 }, {}).events.length, 0);
});
