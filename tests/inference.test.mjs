// Finger inference + gesture tests. Run: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Inference = loadModule('inference', 'Inference');
const Gestures = loadModule('gestures', 'Gestures');
const arr = a => [...a]; // copy arrays out of the vm realm for deepEqual

// Real right hand from an iPad (CSS px, contact radius): thumb reported 42, fingers 21.
const IPAD = { w: 1000, h: 750 };
const IPAD_HAND = [
  { id: 't1', x: 323, y: 582, rx: 42, ry: 42 }, // thumb
  { id: 't2', x: 448, y: 264, rx: 21, ry: 21 }, // index
  { id: 't3', x: 624, y: 188, rx: 21, ry: 21 }, // middle
  { id: 't4', x: 763, y: 202, rx: 21, ry: 21 }, // ring
  { id: 't5', x: 921, y: 295, rx: 21, ry: 21 }, // little
];
// A relaxed phone-sized right hand (no contact sizes) placed at (cx, cy) = finger centroid.
const PHONE = { w: 844, h: 390 };
const SHAPE = [[-105, 8, 'index'], [-35, -14, 'middle'], [35, -10, 'ring'], [100, 10, 'little'], [-150, 75, 'thumb']];
const hand = (cx, cy, { thumb = true, mirror = false } = {}) =>
  SHAPE.filter(s => thumb || s[2] !== 'thumb').map(([dx, dy, f]) => ({ id: f, x: cx + (mirror ? -dx : dx), y: cy + dy }));
const LOWER_HAND = hand(420, 290), UPPER_HAND = hand(420, 95);
const shuffle = pts => [...pts].reverse();
const t = (id, x, y, extra = {}) => ({ id, x, y, t: 0, ...extra });

function calibrated({ lower = LOWER_HAND, upper = UPPER_HAND, screen = PHONE, opts = {} } = {}) {
  const L = Inference.calibrate(lower, { half: 'lower', screen, ...opts });
  const U = Inference.calibrate(upper, { half: 'upper', screen, ...opts });
  assert.ok(L.ok, `lower calibration failed: ${L.reason}`);
  assert.ok(U.ok, `upper calibration failed: ${U.reason}`);
  return Inference.createModel({ lower: L.shape, upper: U.shape }, screen, opts);
}
const zone = (m, half, f) => m.halves[half].zones[f];

// ---------------------------------------------------------------- calibration
test('calibration labels a right hand (thumb by size, iPad data)', () => {
  const r = Inference.calibrate(shuffle(IPAD_HAND), { half: 'upper', screen: IPAD });
  assert.ok(r.ok, r.reason);
  const s = r.shape;
  assert.equal(s.handedness, 'right');
  assert.equal(s.thumbBy, 'size');
  assert.equal(s.fingerRadius, 21);
  assert.ok(s.offsets.index.x < s.offsets.middle.x && s.offsets.middle.x < s.offsets.ring.x && s.offsets.ring.x < s.offsets.little.x);
  assert.equal(Math.round(s.thumbOffset.x), 323 - 689); // relative to the finger centroid
});

test('calibration labels a left hand (mirrored), thumb by position', () => {
  const r = Inference.calibrate(hand(420, 290, { mirror: true }), { half: 'lower', screen: PHONE });
  assert.ok(r.ok, r.reason);
  assert.equal(r.shape.handedness, 'left');
  assert.equal(r.shape.thumbBy, 'position');
  const o = r.shape.offsets; // left hand: index is the rightmost finger
  assert.ok(o.index.x > o.middle.x && o.middle.x > o.ring.x && o.ring.x > o.little.x);
});

test('four-finger calibration when the thumb is not used', () => {
  const r = Inference.calibrate(hand(420, 290, { thumb: false }), { expectThumb: false, half: 'lower', screen: PHONE });
  assert.ok(r.ok, r.reason);
  assert.equal(r.shape.thumbOffset, null);
  // ...but four fingers are not enough when the thumb is the jaru key
  assert.equal(Inference.calibrate(hand(420, 290, { thumb: false }), { expectThumb: true }).reason, 'too-few');
  // ...and a fifth touch is still recognised as the thumb when it isn't required
  const r5 = Inference.calibrate(LOWER_HAND, { expectThumb: false });
  assert.ok(r5.ok && r5.shape.thumbOffset);
});

test('each half must be calibrated in its own half of the screen', () => {
  assert.equal(Inference.calibrate(UPPER_HAND, { half: 'lower', screen: PHONE }).reason, 'wrong-half');
  assert.equal(Inference.calibrate(LOWER_HAND, { half: 'upper', screen: PHONE }).reason, 'wrong-half');
});

test('calibration fails with too few / too many / bunched / too-wide hands', () => {
  assert.equal(Inference.calibrate(LOWER_HAND.slice(0, 3), {}).reason, 'too-few');
  assert.equal(Inference.calibrate([...LOWER_HAND, t('z', 500, 200)], {}).reason, 'too-many');
  const bunched = [t('a', 100, 300), t('b', 105, 300), t('c', 110, 300), t('d', 115, 300), t('e', 60, 380)];
  assert.equal(Inference.calibrate(bunched, {}).reason, 'too-close');
  assert.equal(Inference.calibrate(IPAD_HAND, { maxSpanPx: 400 }).reason, 'too-wide');
});

test('model: bottom half = lower (Sa Ri Ga Ma), top half = upper (Pa Da Ni Sa\')', () => {
  const model = calibrated();
  for (const f of Inference.FINGERS) {
    assert.ok(zone(model, 'lower', f).y > PHONE.h / 2, `lower ${f}`);
    assert.ok(zone(model, 'upper', f).y < PHONE.h / 2, `upper ${f}`);
  }
  assert.equal(Inference.halfOfY(300, 390), 'lower');
  assert.equal(Inference.halfOfY(100, 390), 'upper');
});

test('both halves keep their own measured positions', () => {
  const model = calibrated({ upper: hand(560, 95) }); // top-half hand rested further right
  assert.equal(Math.round(zone(model, 'lower', 'index').x), 420 - 105);
  assert.equal(Math.round(zone(model, 'upper', 'index').x), 560 - 105);
});

// ---------------------------------------------------------------- classification
test('nearest-zone classification of single taps in both halves', () => {
  let model = calibrated();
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

test('thumb is recognised (by position), plays no note, and pins the half', () => {
  const model = calibrated();
  const th = zone(model, 'upper', 'thumb');
  const r1 = Inference.classify(model, [t('th', th.x + 3, th.y)], [], {});
  assert.equal(r1.results[0].kind, 'thumb');
  assert.equal(r1.half, 'upper');
  const held = [{ kind: 'thumb', half: 'upper', finger: 'thumb' }];
  const z = zone(r1.model, 'upper', 'ring');
  const r2 = Inference.classify(r1.model, [t('f', z.x, z.y)], held, {});
  assert.equal(r2.half, 'upper');
  assert.equal(r2.results[0].finger, 'ring');
});

test('thumb is recognised by contact size (iPad data)', () => {
  const L = Inference.calibrate(IPAD_HAND.map(p => ({ ...p, y: p.y + 120 })), {});
  const U = Inference.calibrate(IPAD_HAND, {});
  const model = Inference.createModel({ lower: L.shape, upper: U.shape }, { w: 2000, h: 900 }, {});
  const res = Inference.classify(model, [t('th', 330, 570, { rx: 42, ry: 42 })], [], {});
  assert.equal(res.results[0].kind, 'thumb');
});

test('without a calibrated thumb, there is no thumb zone', () => {
  const model = calibrated({ lower: hand(420, 290, { thumb: false }), upper: hand(420, 95, { thumb: false }), opts: { expectThumb: false } });
  assert.equal(zone(model, 'lower', 'thumb'), undefined);
  const z = zone(model, 'lower', 'index');
  assert.equal(Inference.classify(model, [t('x', z.x, z.y)], [], {}).results[0].finger, 'index');
});

test('touches far from every zone are rejected as unknown', () => {
  const model = calibrated();
  const res = Inference.classify(model, [t('x', 20, 200)], [{ kind: 'finger', half: 'lower', finger: 'index' }], {});
  assert.equal(res.results[0].kind, 'unknown');
  assert.equal(res.results[0].confidence, 0);
});

test('simultaneous touches claiming the same finger are split left-to-right', () => {
  const model = calibrated();
  const z = zone(model, 'lower', 'middle');
  const res = Inference.classify(model, [t('right', z.x + 12, z.y), t('left', z.x - 12, z.y)], [], {});
  const byId = Object.fromEntries(res.results.map(r => [r.id, r.finger]));
  const order = Inference.FINGERS;
  assert.ok(order.indexOf(byId.left) < order.indexOf(byId.right), JSON.stringify(byId));
  assert.ok([byId.left, byId.right].includes('middle'));
});

test('a held finger cannot be claimed again', () => {
  const model = calibrated();
  const z = zone(model, 'lower', 'middle');
  const res = Inference.classify(model, [t('x', z.x + 5, z.y)], [{ kind: 'finger', half: 'lower', finger: 'middle' }], {});
  assert.notEqual(res.results[0].finger, 'middle');
});

test('a whole hand landing shifted snaps the layout (chord)', () => {
  const model = calibrated();
  const pts = Inference.FINGERS.map((f, i) => { const z = zone(model, 'lower', f); return t('c' + i, z.x + 40, z.y - 15); });
  const res = Inference.classify(model, pts, [], {});
  assert.ok(res.snapped);
  assert.deepEqual(arr(res.results.map(r => r.finger)), arr(Inference.FINGERS));
});

test('drift adaptation: zones follow a hand drifting 3px per tap over 50 taps', () => {
  let model = calibrated();
  const start = { ...zone(model, 'lower', 'ring') };
  const base = Object.fromEntries(Inference.FINGERS.map(f => [f, { ...zone(model, 'lower', f) }]));
  let wrong = 0, drift = 0;
  for (let k = 0; k < 50; k++) {
    drift += 3;
    const f = Inference.FINGERS[k % 4];
    const res = Inference.classify(model, [t('d' + k, base[f].x + drift, base[f].y + drift / 6)], [], {});
    model = res.model;
    if (res.results[0].finger !== f) wrong++;
  }
  assert.equal(wrong, 0);
  const end = zone(model, 'lower', 'ring');
  assert.ok(end.x - start.x > 110, `followed only ${(end.x - start.x).toFixed(1)}px of 150`);
});

test('half switching needs a clearly better fit (hysteresis)', () => {
  let model = calibrated();
  const zl = zone(model, 'lower', 'middle');
  model = Inference.classify(model, [t('a', zl.x, zl.y)], [], {}).model;
  assert.equal(model.currentHalf, 'lower');
  const zu = zone(model, 'upper', 'middle');
  const mid = { x: zl.x, y: (zl.y + zu.y) / 2 - 3 };
  assert.equal(Inference.classify(model, [t('b', mid.x, mid.y)], [], {}).half, 'lower');
  const r = Inference.classify(model, [t('c', zu.x, zu.y)], [], {});
  assert.equal(r.half, 'upper');
  assert.equal(r.halfChanged, true);
});

test('classify is pure: the input model is not mutated', () => {
  const model = calibrated();
  const before = JSON.stringify(model);
  const z = zone(model, 'lower', 'index');
  Inference.classify(model, [t('x', z.x + 10, z.y + 10)], [], {});
  assert.equal(JSON.stringify(model), before);
});

// ---------------------------------------------------------------- octave flick
const move = (dx, dy, ms, opts = {}) => {
  const tr = Gestures.start({ id: 's', x: 100, y: 200, t: 1000 });
  return Gestures.update(tr, { id: 's', x: 100 + dx, y: 200 - dy, t: 1000 + ms }, opts);
};
const types = r => arr(r.events.map(e => e.type));

test('flick up past threshold within window -> octave up', () => {
  const r = move(0, 30, 120);
  assert.deepEqual(types(r), ['octave']);
  assert.equal(r.events[0].octave, 1);
});
test('flick down -> octave down', () => { assert.equal(move(0, -30, 120).events[0].octave, -1); });
test('below threshold -> no octave', () => { assert.equal(move(0, 20, 120).events.length, 0); });
test('exactly at threshold counts', () => { assert.equal(move(0, 25, 100).events[0].octave, 1); });
test('too late (after window) -> settle, not octave', () => { assert.deepEqual(types(move(0, 40, 300)), ['settle']); });
test('mostly horizontal movement is not an octave flick', () => {
  assert.ok(!types(move(50, 30, 100)).includes('octave'));
});

// ---------------------------------------------------------------- jaru slide
const J = { jaruStepPx: 40 };
test('jaru: slide right = one swara up (Ri -> Ga), left = one swara down (Ni -> Da)', () => {
  assert.deepEqual(arr(move(38, 0, 100, J).events.map(e => [e.type, e.steps])), [['jaru', 1]]);
  assert.deepEqual(arr(move(-38, 0, 400, J).events.filter(e => e.type === 'jaru').map(e => e.steps)), [-1]);
});
test('jaru: small sideways wobble does nothing', () => {
  assert.equal(move(20, 0, 100, J).events.length, 0);
});
test('jaru: left hand mirrors (toward the little finger = up = left)', () => {
  assert.equal(move(-38, 0, 100, { ...J, handedness: 'left' }).events[0].steps, 1);
});
test('jaru: sliding further steps again; sliding back returns', () => {
  let tr = Gestures.start({ id: 'j', x: 0, y: 0, t: 0 });
  const steps = [];
  for (const x of [20, 40, 60, 80, 90, 60, 30, 10]) {
    const r = Gestures.update(tr, { id: 'j', x, y: 0, t: 400 + x }, J);
    tr = r.tracker;
    for (const e of r.events) if (e.type === 'jaru') steps.push(e.steps);
  }
  assert.deepEqual(steps, [1, 2, 1, 0]);
});
test('jaru: hysteresis prevents flapping at a step boundary', () => {
  let tr = Gestures.start({ id: 'j', x: 0, y: 0, t: 0 });
  let n = 0;
  for (const x of [35, 33, 35, 32, 35, 34]) { const r = Gestures.update(tr, { id: 'j', x, y: 0, t: 400 }, J); tr = r.tracker; n += r.events.filter(e => e.type === 'jaru').length; }
  assert.equal(n, 1);
  assert.equal(tr.jaruSteps, 1);
});
test('jaru: capped at jaruMaxSteps', () => {
  assert.equal(move(500, 0, 400, { ...J, jaruMaxSteps: 3 }).events.find(e => e.type === 'jaru').steps, 3);
});
test('jaru: a vertical flick is not a jaru, and a slide blocks the octave flick', () => {
  assert.ok(!types(move(10, 40, 100, J)).includes('jaru'));
  let tr = Gestures.start({ id: 'j', x: 0, y: 200, t: 0 });
  tr = Gestures.update(tr, { id: 'j', x: 45, y: 200, t: 50 }, J).tracker;
  assert.ok(!types(Gestures.update(tr, { id: 'j', x: 45, y: 150, t: 120 }, J)).includes('octave'));
});

// ---------------------------------------------------------------- pitch bend
test('after a flick, the tracker waits for the window to end before bending', () => {
  let tr = Gestures.start({ id: 's', x: 0, y: 200, t: 0 });
  let r = Gestures.update(tr, { id: 's', x: 0, y: 170, t: 80 }, { gamakam: true });
  assert.equal(r.tracker.state, 'shifted');
  r = Gestures.update(r.tracker, { id: 's', x: 0, y: 150, t: 150 }, { gamakam: true });
  assert.equal(r.events.length, 0);
  r = Gestures.update(r.tracker, { id: 's', x: 0, y: 150, t: 300 }, { gamakam: true });
  assert.deepEqual(types(r), ['settle']);
});
test('pitch bend: slow upward slide bends up, clamped to the range', () => {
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
test('pitch bend off: no bend events', () => {
  let tr = Gestures.start({ id: 'g', x: 0, y: 300, t: 0 });
  tr = Gestures.update(tr, { id: 'g', x: 0, y: 300, t: 300 }, {}).tracker;
  assert.equal(Gestures.update(tr, { id: 'g', x: 0, y: 250, t: 400 }, {}).events.length, 0);
});

// ---- virtual frets ------------------------------------------------------------
test('frets: a bend passes whole-semitone frets, never the open position', () => {
  const f = (a, b) => [...Gestures.fretsCrossed(a, b)];
  assert.deepEqual(f(0, 0.4), []);          // small move: no fret yet
  assert.deepEqual(f(0, -0.3), []);         // jitter around the start never ticks
  assert.deepEqual(f(0.9, 1.1), [1]);       // up through fret 1
  assert.deepEqual(f(0.5, 2.2), [1, 2]);    // fast move passes two frets, in order
  assert.deepEqual(f(1.2, 0.8), [1]);       // back down through fret 1
  assert.deepEqual(f(-0.5, -1.5), [-1]);    // bending down
  assert.deepEqual(f(-1.5, -0.2), [-1]);
  assert.deepEqual(f(1.5, -1.5), [1, -1]);  // across the open position: 1 then -1, not 0
  assert.deepEqual(f(1.4, 1.9), []);
});

// ---- fast moves between halves (bug in v0.1.0) ------------------------------------
test('fast move bottom -> top: a top touch plays the top half while a bottom finger is still lifting', () => {
  let model = calibrated();
  const held = [{ kind: 'finger', half: 'lower', finger: 'little' }];   // Ma not yet lifted
  for (const [f, want] of [['index', 'index'], ['middle', 'middle'], ['ring', 'ring'], ['little', 'little']]) {
    const z = zone(model, 'upper', f);
    const r = Inference.classify(model, [t('u' + f, z.x + 4, z.y + 6)], held, {});
    assert.equal(r.results[0].half, 'upper', `${f} landed in the top half`);
    assert.equal(r.results[0].finger, want);
    model = r.model;
  }
});

test('fast move with the thumb resting on the bottom: top touches still play the top half', () => {
  const model = calibrated();
  const z = zone(model, 'upper', 'index');
  const r = Inference.classify(model, [t('pa', z.x, z.y)], [{ kind: 'thumb', half: 'lower', finger: 'thumb' }], {});
  assert.equal(r.results[0].half, 'upper');
  assert.equal(r.results[0].finger, 'index');
});

test('a finger of the other half being held does not block the same finger here', () => {
  const model = calibrated();
  const z = zone(model, 'upper', 'middle');
  const r = Inference.classify(model, [t('da', z.x, z.y)], [{ kind: 'finger', half: 'lower', finger: 'middle' }], {});
  assert.equal(r.results[0].finger, 'middle');
  assert.equal(r.results[0].half, 'upper');
});

test('one batch can hold touches of both halves', () => {
  const model = calibrated();
  const a = zone(model, 'lower', 'ring'), b = zone(model, 'upper', 'index');
  const r = Inference.classify(model, [t('ga', a.x, a.y), t('pa', b.x, b.y)], [], {});
  const by = Object.fromEntries(r.results.map(x => [x.id, x.half + ':' + x.finger]));
  assert.deepEqual({ ...by }, { ga: 'lower:ring', pa: 'upper:index' });
});

test('top-half thumb resting just below the line is still the top thumb', () => {
  const model = calibrated({ upper: hand(420, 140) });   // thumb at y = 215, below the middle (195)
  const th = zone(model, 'upper', 'thumb');
  assert.ok(th.y > PHONE.h / 2);
  const r = Inference.classify(model, [t('th', th.x + 2, th.y)], [{ kind: 'finger', half: 'upper', finger: 'ring' }], {});
  assert.equal(r.results[0].kind, 'thumb');
  assert.equal(r.results[0].half, 'upper');
});

test('drift never carries a half across the middle line', () => {
  let model = calibrated();
  const mid = PHONE.h / 2;
  // 40 bottom-half taps creeping up to the line
  for (let k = 0; k < 40; k++) {
    const z = zone(model, 'lower', 'middle');
    model = Inference.classify(model, [t('c' + k, z.x, Math.max(mid + 2, z.y - 8))], [], {}).model;
  }
  for (const f of Inference.FINGERS) assert.ok(zone(model, 'lower', f).y > mid, `${f} stayed below the line`);
  const u = zone(model, 'upper', 'ring');
  assert.equal(Inference.classify(model, [t('ni', u.x, u.y)], [], {}).results[0].half, 'upper');
});

// ---- slide phrases ----------------------------------------------------------------
// Drive a tracker through a list of [x, y, t] samples; collect the jaru events.
function slide(samples, o = J) {
  let tr = Gestures.start({ id: 'p', x: samples[0][0], y: samples[0][1], t: samples[0][2] });
  const ev = [];
  for (const [x, y, t] of samples.slice(1)) {
    const r = Gestures.update(tr, { id: 'p', x, y, t }, o); tr = r.tracker;
    ev.push(...r.events.filter(e => e.type === 'jaru'));
  }
  return { tr, ev };
}
test('phrase: one continuous slide plays P D P M G R from the Pa finger (steps +1 0 -1 -2 -3)', () => {
  // right one step, back, then left three steps: 8 ms samples, 4 px each (~0.5 px/ms, a fast run)
  const xs = [];
  for (let x = 0; x <= 44; x += 4) xs.push(x);
  for (let x = 40; x >= -128; x -= 4) xs.push(x);
  const { ev } = slide(xs.map((x, i) => [x, 0, i * 8]));
  assert.deepEqual(arr(ev.map(e => e.steps)), [1, 0, -1, -2, -3]);
  for (const e of ev) assert.ok(e.stepMs < 300, `step ${e.steps} reached in ${e.stepMs}ms: part of the run`);
});
test('phrase: once sliding, vertical wobble does not stop the run', () => {
  const pts = [[0, 0, 0]];
  for (let k = 1; k <= 30; k++) pts.push([k * 6, (k % 2 ? 1 : -1) * Math.min(60, k * 4), k * 10]); // big up/down wobble
  const { ev } = slide(pts);
  assert.deepEqual(arr(ev.map(e => e.steps)), [1, 2, 3, 4]);
});
test('phrase: a slide can run a whole octave', () => {
  const { tr } = slide([[0, 0, 0], ...Array.from({ length: 80 }, (_, k) => [(k + 1) * 5, 0, (k + 1) * 10])]);
  assert.equal(tr.jaruSteps, 7);
});
test('phrase: holding a note, then sliding, is a jaru; sliding straight on is a run', () => {
  // hold 1 s, then slide two steps quickly: the first step follows a held note (jaru), the second is part of a run
  const pts = [[0, 0, 0], [0, 0, 1000]];
  for (let k = 1; k <= 20; k++) pts.push([k * 5, 0, 1000 + k * 12]);
  const { ev } = slide(pts);
  assert.deepEqual(arr(ev.map(e => e.steps)), [1, 2]);
  assert.ok(ev[0].stepMs >= 400, `first step after a held note: ${ev[0].stepMs}ms`);
  assert.ok(ev[1].stepMs < 400, `second step in the run: ${ev[1].stepMs}ms`);
  // touch and slide straight away: a run from the first step
  assert.ok(slide([[0, 0, 0], [20, 0, 60], [40, 0, 120]]).ev[0].stepMs < 300);
});
test('slide articulation: run = pluck each note, after a held note = jaru glide; flute always glides', () => {
  const A = Gestures.slideArticulation;
  assert.equal(A(80, {}).mode, 'pluck');
  assert.equal(A(400, {}).mode, 'glide');
  assert.equal(A(400, {}).glideMs, 200);
  assert.equal(A(80, { sustained: true }).mode, 'glide');
  assert.equal(A(80, { sustained: true }).glideMs, 40);          // fast legato: the glide keeps up with the finger
  assert.equal(A(20, { sustained: true }).glideMs, 25);          // never shorter than minGlideMs
  assert.equal(A(Infinity, {}).glideMs, 200);
  assert.equal(A(400, { slideNotes: 'pluck' }).mode, 'pluck');
  assert.equal(A(80, { slideNotes: 'glide' }).mode, 'glide');
});
