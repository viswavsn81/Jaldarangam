// Zone slides (v0.6): a sliding finger plays the raga swaras of the places it
// passes, over both halves, with the arohanam going up and the avarohanam
// going down (like a swipe keyboard with the raga as its dictionary).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Gestures = loadModule('gestures', 'Gestures');
const Music = loadModule('music', 'Music');

// A right hand: index finger on the left. Lower row (Sa Ri Ga Ma) at y 300,
// upper row (Pa Da Ni Sa') at y 100, 60 px between fingers.
const XS = [200, 260, 320, 380];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };
const at = (half, i) => ({ x: XS[i], y: half === 'lower' ? 300 : 100 });

function opts(raga, startSlot, startRow, extra) {
  const d = Music.directionSlots(raga);
  return Object.assign({ slideMap: 'zones', geom, startSlot, startRow, aro: d.up, avaro: d.down,
    swipeThresholdPx: 25, swipeWindowMs: 250, jaruHysteresis: 0.15 }, extra);
}

/**
 * Drive one finger along a path of waypoints, sampling every `every` px at
 * `pxPerMs` speed. Returns all events and the tracker.
 */
function slide(raga, start, startSlot, startRow, waypoints, { pxPerMs = 1.5, every = 8, extra } = {}) {
  const o = opts(raga, startSlot, startRow, extra);
  let tr = Gestures.start({ id: 'f', x: start.x, y: start.y, t: 0 });
  let x = start.x, y = start.y, t = 0;
  const events = [];
  for (const w of waypoints) {
    const d = Math.hypot(w.x - x, w.y - y), n = Math.max(1, Math.ceil(d / every));
    const x0 = x, y0 = y;
    for (let i = 1; i <= n; i++) {
      x = x0 + (w.x - x0) * i / n; y = y0 + (w.y - y0) * i / n; t += d / n / pxPerMs;
      const r = Gestures.update(tr, { id: 'f', x, y, t }, o);
      tr = r.tracker; events.push(...r.events);
    }
  }
  return { events, tracker: tr, t, o };
}
const notes = evs => JSON.parse(JSON.stringify(evs.filter(e => e.type === 'zone').map(e => e.slot)));
const types = evs => evs.map(e => e.type);

test('a diagonal from Ri selects just one Dwijavanti Ga, even from an offset or mirrored hand', () => {
  for (const sign of [1, -1]) for (const handedness of ['right', 'left']) for (const every of [3, 200]) {
    const mirror = x => handedness === 'left' ? 580 - x : x;
    const row = h => geom[h].map(z => ({ ...z, x: mirror(z.x) }));
    const extra = { split: [2], geom: { lower: row('lower'), upper: row('upper') }, handedness };
    const y = 300 + sign * 15;
    const r = slide('dwijavanti', {x: mirror(260), y}, 1, 'lower',
      [{x: mirror(320), y: y - sign * 60}], { extra, every });
    assert.deepEqual(notes(r.events), [2]);
    assert.equal(r.events.find(e => e.type === 'zone').form, sign);
    assert.equal(r.tracker.s, 2);
    assert.ok(!types(r.events).includes('octave'));
  }
});

test('diagonal re-arms through Ri, reverses, and can continue sideways to Ma', () => {
  const ri = at('lower', 1);
  const path = [ri, { x:320, y:360 }, ri, { x:320, y:240 }, { x:380, y:240 }];
  for (const pxPerMs of [0.28, 2.2]) {
    const r = slide('dwijavanti', at('lower', 0), 0, 'lower', path, { pxPerMs, extra:{ split:[2] } });
    assert.deepEqual(notes(r.events), [1, 2, 1, 2, 3]);
    assert.deepEqual(r.events.filter(e => e.type === 'zone' && e.slot === 2).map(e => e.form), [-1, 1]);
  }
});

test('split gestures preserve horizontal runs, vertical flicks, and the legacy direction option', () => {
  const from = at('lower', 1), extra = { split:[2] };
  const run = slide('dwijavanti', from, 1, 'lower', [at('lower', 3)], {extra});
  assert.deepEqual(notes(run.events), [2, 3]);
  assert.ok(!run.events.some(e => e.form));
  const flick = slide('dwijavanti', from, 1, 'lower', [{x:260,y:345}], {extra});
  assert.ok(types(flick.events).includes('octave'));
  const legacy = slide('dwijavanti', from, 1, 'lower', [{x:320,y:240}]);
  assert.deepEqual(notes(legacy.events), [2,3]);
});
const plain = v => JSON.parse(JSON.stringify(v));   // values from the module's own realm

test('field: each zone centre is its slot; halfway up from Sa is Ga', () => {
  for (let i = 0; i < 4; i++) {
    assert.equal(Gestures.fieldAt(geom, XS[i], 300, Gestures.DEFAULTS).s, i);
    assert.equal(Gestures.fieldAt(geom, XS[i], 100, Gestures.DEFAULTS).s, 4 + i);
  }
  assert.equal(Gestures.fieldAt(geom, 200, 200, Gestures.DEFAULTS).s, 2);
  // past the end of a row it runs on at the finger spacing: left of Sa is lower Ni
  assert.equal(Gestures.fieldAt(geom, 140, 300, Gestures.DEFAULTS).s, -1);
});

test('Sa straight up to Pa plays Sa Ri Ga Ma Pa (no octave flick)', () => {
  const r = slide('shankarabharanam', at('lower', 0), 0, 'lower', [at('upper', 0)]);
  assert.deepEqual(notes(r.events), [1, 2, 3, 4]);
  assert.ok(!types(r.events).includes('octave'));
});

test('Sa up and across to Da plays Sa Ri Ga Ma Pa Da', () => {
  const r = slide('shankarabharanam', at('lower', 0), 0, 'lower', [at('upper', 1)]);
  assert.deepEqual(notes(r.events), [1, 2, 3, 4, 5]);
});

test('Pa down to Sa plays Pa Ma Ga Ri Sa', () => {
  const r = slide('shankarabharanam', at('upper', 0), 4, 'upper', [at('lower', 0)]);
  assert.deepEqual(notes(r.events), [3, 2, 1, 0]);
});

test('a slow steady climb (no time limit) still walks Sa to Pa', () => {
  const r = slide('shankarabharanam', at('lower', 0), 0, 'lower', [at('upper', 0)], { pxPerMs: 0.25 });
  assert.deepEqual(notes(r.events), [1, 2, 3, 4]);
  assert.ok(!types(r.events).includes('octave'));
});

test('Mohanam: Sa up to Pa plays Sa Ri Ga Pa (no Ma in the raga)', () => {
  const r = slide('mohanam', at('lower', 0), 0, 'lower', [at('upper', 0)]);
  assert.deepEqual(notes(r.events), [1, 2, 4]);
});

test('swish Ni Da Pa (top) down to Ma Ga (bottom) plays N D P M G', () => {
  const r = slide('shankarabharanam', at('upper', 2), 6, 'upper',
    [at('upper', 0), at('lower', 3), at('lower', 2)], { pxPerMs: 2.5 });
  assert.deepEqual(notes(r.events), [5, 4, 3, 2]);
});

test('Pa D P then diagonal down to M G R: the P D P M G R phrase over both halves', () => {
  const r = slide('shankarabharanam', at('upper', 0), 4, 'upper',
    [at('upper', 1), at('upper', 0), at('lower', 3), at('lower', 2), at('lower', 1)], { pxPerMs: 2 });
  assert.deepEqual(notes(r.events), [5, 4, 3, 2, 1]);
});

test('a quick short flick toward the other half that stops is still an octave flick', () => {
  const o = opts('shankarabharanam', 0, 'lower');
  let tr = Gestures.start({ id: 'f', x: 200, y: 300, t: 0 });
  let r = Gestures.update(tr, { id: 'f', x: 200, y: 285, t: 15 }, o); tr = r.tracker;
  r = Gestures.update(tr, { id: 'f', x: 200, y: 265, t: 30 }, o); tr = r.tracker;
  assert.equal(tr.state, 'pending');                 // undecided: could be a climb
  assert.deepEqual(plain(r.events), []);
  r = Gestures.update(tr, { id: 'f', x: 200, y: 262, t: 70 }, o);   // slowed to a stop
  assert.deepEqual(plain(r.events.map(e => [e.type, e.octave])), [['octave', 1]]);
  assert.deepEqual(notes(r.events), []);
});

test('a flick toward the other half is decided when the finger rests or lifts', () => {
  const o = opts('shankarabharanam', 0, 'lower');
  let tr = Gestures.start({ id: 'f', x: 200, y: 300, t: 0 });
  tr = Gestures.update(tr, { id: 'f', x: 200, y: 268, t: 30 }, o).tracker;
  assert.equal(tr.state, 'pending');
  assert.deepEqual(plain(Gestures.resolve(tr, 60, o).events), []);    // 30 ms since it last moved
  assert.equal(Gestures.resolve(tr, 100, o).events[0].octave, 1);     // 70 ms: it has stopped
  assert.equal(Gestures.lift(tr, 60, o).events[0].octave, 1);
});

test('a flick away from the other half is an octave flick at once', () => {
  const o = opts('shankarabharanam', 1, 'lower');
  const tr = Gestures.start({ id: 'f', x: 260, y: 300, t: 0 });
  assert.equal(Gestures.update(tr, { id: 'f', x: 260, y: 330, t: 30 }, o).events[0].octave, -1);
});

test('after an octave flick a slide carries on from where the flick ended', () => {
  const o = opts('shankarabharanam', 0, 'lower');
  let tr = Gestures.start({ id: 'f', x: 200, y: 300, t: 0 });
  tr = Gestures.update(tr, { id: 'f', x: 200, y: 262, t: 30 }, o).tracker;
  let r = Gestures.update(tr, { id: 'f', x: 200, y: 262, t: 80 }, o); tr = r.tracker;
  assert.equal(r.events[0].type, 'octave');
  r = Gestures.update(tr, { id: 'f', x: 205, y: 262, t: 400 }, o);   // a little wobble: still Sa'
  assert.deepEqual(notes(r.events), []);
  r = Gestures.update(r.tracker, { id: 'f', x: 260, y: 262, t: 500 }, o);
  assert.deepEqual(notes(r.events), [1]);
});

test('sideways along a row: one swara per finger place; up/down wobble near the row is ignored', () => {
  const r = slide('shankarabharanam', at('lower', 1), 1, 'lower', [
    { x: 290, y: 285 }, { x: 320, y: 312 }, { x: 350, y: 288 }, { x: 380, y: 300 }]);
  assert.deepEqual(notes(r.events), [2, 3]);
});

test('Malahari: Ga is in the avarohanam only, so a climb skips it and a descent plays it', () => {
  const up = slide('malahari', at('lower', 0), 0, 'lower', [at('upper', 0)]);
  assert.deepEqual(notes(up.events), [1, 3, 4]);
  assert.ok(up.events.some(e => e.type === 'zone-skip' && e.slot === 2));
  const down = slide('malahari', at('upper', 0), 4, 'upper', [at('lower', 0)]);
  assert.deepEqual(notes(down.events), [3, 2, 1, 0]);
});

test('Malahari: turning back on Ga (a corner) makes it sound: S R G R', () => {
  const r = slide('malahari', at('lower', 1), 1, 'lower', [at('lower', 2), { x: 300, y: 300 }, at('lower', 1)]);
  assert.deepEqual(r.events.filter(e => e.type === 'zone').map(e => [e.slot, e.why]), [[2, 'corner'], [1, 'pass']]);
});

test('Malahari: resting on Ga makes it sound (dwell); passing straight over it does not', () => {
  const r = slide('malahari', at('lower', 1), 1, 'lower', [at('lower', 2)]);
  assert.deepEqual(notes(r.events), []);
  assert.deepEqual(plain(Gestures.resolve(r.tracker, r.t + 60, r.o).events), []);
  assert.deepEqual(plain(Gestures.resolve(r.tracker, r.t + 200, r.o).events.map(e => [e.slot, e.why])), [[2, 'dwell']]);
  // still moving (slowly) over Ga: not a rest
  const slow = slide('malahari', at('lower', 1), 1, 'lower', [{ x: 318, y: 300 }], { pxPerMs: 0.1 });
  const mid = Object.assign({}, slow.tracker, { speed: 0.3 });           // last moved 30 ms ago, at walking pace
  assert.ok(slow.t + 30 - mid.skip.t >= 140);
  assert.deepEqual(plain(Gestures.resolve(mid, slow.t + 30, slow.o).events), []);
  const on = slide('malahari', at('lower', 1), 1, 'lower', [at('lower', 3)]);
  assert.deepEqual(notes(on.events), [3]);
});

test('going back over a skipped swara does not replay the note still sounding', () => {
  // Malahari R -> just onto G (skipped, not reached its centre) -> back to R: R is still ringing, nothing new sounds
  const r = slide('malahari', at('lower', 1), 1, 'lower', [{ x: 302, y: 300 }, at('lower', 1)]);
  assert.ok(r.events.some(e => e.type === 'zone-skip'));
  assert.deepEqual(notes(r.events).filter(k => k === 1), []);
});

test('a left hand mirrors the field (index finger on the right)', () => {
  const L = { lower: [...XS].reverse().map(x => ({ x, y: 300 })), upper: [...XS].reverse().map(x => ({ x, y: 100 })) };
  assert.equal(Gestures.fieldAt(L, 380, 300, Gestures.DEFAULTS).s, 0);
  assert.equal(Gestures.fieldAt(L, 200, 100, Gestures.DEFAULTS).s, 7);
});

test('with pitch bend on, vertical moves bend instead of climbing', () => {
  const r = slide('shankarabharanam', at('lower', 0), 0, 'lower', [{ x: 200, y: 240 }], { pxPerMs: 0.1, extra: { gamakam: true } });
  assert.deepEqual(notes(r.events), []);
});

test('raga directions: arohanam / avarohanam as straight-run sets', () => {
  assert.deepEqual(plain(Music.directionSlots('shankarabharanam')), { up: [0, 1, 2, 3, 4, 5, 6], down: [0, 1, 2, 3, 4, 5, 6] });
  assert.deepEqual(plain(Music.directionSlots('mohanam')), { up: [0, 1, 2, 4, 5], down: [0, 1, 2, 4, 5] });
  assert.deepEqual(plain(Music.directionSlots('malahari')), { up: [0, 1, 3, 4, 5], down: [0, 1, 2, 3, 4, 5] });
  assert.deepEqual(plain(Music.directionSlots('ritigowla')), { up: [0, 1, 2, 3, 5, 6], down: [0, 1, 2, 3, 5, 6] });
});

test('without zone geometry the old fixed-step slide is unchanged', () => {
  const tr = Gestures.start({ id: 'j', x: 0, y: 0, t: 0 });
  const r = Gestures.update(tr, { id: 'j', x: 40, y: 0, t: 500 }, { slideMap: 'zones', jaruStepPx: 35 });
  assert.equal(r.events.find(e => e.type === 'jaru').steps, 1);
});
