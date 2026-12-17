// v0.8: a slide that comes to rest has landed (its swara gets its own note:
// a new bow on the violin), and the octave strip moves only the half away
// from Sa, so the held octave meets the middle one at Sa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Gestures = loadModule('gestures', 'Gestures');
const Music = loadModule('music', 'Music');
const Songs = loadModule('songs', 'Songs');
const plain = v => JSON.parse(JSON.stringify(v));

// A right hand: lower row (Sa Ri Ga Ma) at y 300, upper row (Pa Da Ni Sa') at y 100.
const XS = [200, 260, 320, 380];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };
const at = (half, i) => ({ x: XS[i], y: half === 'lower' ? 300 : 100 });
const opts = (raga, startSlot, startRow, extra) => {
  const d = Music.directionSlots(raga);
  return Object.assign({ slideMap: 'zones', geom, startSlot, startRow, aro: d.up, avaro: d.down, octaveFlick: false }, extra);
};

/** Drive one finger through waypoints ({x, y, pause?: ms resting there}); sample every 8 px at 1.5 px/ms. */
function run(o, start, waypoints) {
  let tr = Gestures.start({ id: 'f', x: start.x, y: start.y, t: 0 });
  let x = start.x, y = start.y, t = 0;
  const log = [];
  const step = p => { const r = Gestures.update(tr, Object.assign({ id: 'f' }, p), o); tr = r.tracker; log.push(...r.events); };
  for (const w of waypoints) {
    const d = Math.hypot(w.x - x, w.y - y), n = Math.max(1, Math.ceil(d / 8));
    const x0 = x, y0 = y;
    for (let i = 1; i <= n; i++) { x = x0 + (w.x - x0) * i / n; y = y0 + (w.y - y0) * i / n; t += d / n / 1.5; step({ x, y, t }); }
    // resting: tiny jitter, a move event every 16 ms
    for (let k = 1; w.pause && k * 16 <= w.pause; k++) step({ x: x + (k % 2 ? 2 : -2), y, t: t + 16 * k });
    if (w.pause) t += w.pause;
  }
  return { log, tr, t };
}
const seq = log => log.filter(e => e.type === 'zone' || e.type === 'land').map(e => (e.type === 'land' ? 'land' : e.slot));

test('P M G R: the swaras passed glide on; resting on Ri lands there, once', () => {
  const o = opts('shankarabharanam', 4, 'upper');
  const r = run(o, at('upper', 0), [at('lower', 3), at('lower', 1), { x: XS[1], y: 300, pause: 200 }]);
  assert.deepEqual(plain(seq(r.log)), [3, 2, 1, 'land']);
  const land = r.log.find(e => e.type === 'land');
  assert.equal(land.slot, 1);
});

test('no movement events while resting: resolve() sees the landing', () => {
  const o = opts('shankarabharanam', 4, 'upper');
  const r = run(o, at('upper', 0), [at('lower', 3), at('lower', 1)]);
  assert.deepEqual(plain(seq(r.log)), [3, 2, 1]);
  assert.deepEqual(plain(Gestures.resolve(r.tr, r.t + 35, o).events), []);          // not yet: maybe just a late frame
  const ev = Gestures.resolve(r.tr, r.t + 50, o).events;                             // no moves for 45 ms: landed
  assert.deepEqual(plain(ev.map(e => [e.type, e.slot])), [['land', 1]]);
});

test('a turn is not a landing: P D P with the finger slowing, reversing and speeding up again', () => {
  // along the top row: Pa (200) onto Da (260), braking at 0.05 px/ms^2 to turn at 262, sampled every 8 ms
  const o = opts('shankarabharanam', 4, 'upper');
  let tr = Gestures.start({ id: 'f', x: 200, y: 100, t: 0 });
  const evs = [], a = 0.05, v = 1.2, xTurn = 200 + v * 40 + v * v / (2 * a);
  const tTurn = 40 + v / a;               // cruise 40 ms then brake
  const xAt = t => {
    if (t <= 40) return 200 + v * t;                                    // toward Da
    const tb = t - 40, x1 = 200 + v * 40;
    if (tb <= v / a) return x1 + v * tb - a * tb * tb / 2;              // braking
    const tr2 = t - tTurn; return xTurn - a * tr2 * tr2 / 2;            // back toward Pa, speeding up
  };
  for (let t = 4; xAt(t) > 200; t += 8) { const r = Gestures.update(tr, { id: 'f', x: xAt(t), y: 100, t }, o); tr = r.tracker; evs.push(...r.events); }
  assert.deepEqual(plain(seq(evs)), [5, 4]);
});

test('a quick turn (P D P M G) is not a landing; the end is', () => {
  const o = opts('shankarabharanam', 4, 'upper');
  const r = run(o, at('upper', 0), [{ x: XS[1], y: 100, pause: 30 }, at('upper', 0), at('lower', 3), { x: XS[2], y: 300, pause: 120 }]);
  assert.deepEqual(plain(seq(r.log)), [5, 4, 3, 2, 'land']);
});

test('a finger that never slid has nothing to land: tap and hold stays one note', () => {
  const o = opts('shankarabharanam', 0, 'lower');
  const r = run(o, at('lower', 0), [{ x: XS[0] + 3, y: 300, pause: 300 }]);
  assert.deepEqual(plain(seq(r.log)), []);
  assert.deepEqual(plain(Gestures.resolve(r.tr, r.t + 500, o).events), []);
});

test('a skipped swara that sounds by resting there is itself the landing (no second note)', () => {
  // Malahari skips Ga going up: Ri -> rest on Ga
  const o = opts('malahari', 1, 'lower');
  const r = run(o, at('lower', 1), [at('lower', 2)]);
  const ev = Gestures.resolve(r.tr, r.t + 200, o).events;
  assert.deepEqual(plain(ev.map(e => [e.type, e.slot, e.why, !!e.land])), [['zone', 2, 'dwell', true]]);
  const later = Gestures.resolve(Gestures.resolve(r.tr, r.t + 200, o).tracker, r.t + 400, o).events;
  assert.deepEqual(plain(later), []);
});

test('fixed-step slides land too', () => {
  const o = { slideMap: 'steps', jaruStepPx: 35, octaveFlick: false };
  let tr = Gestures.start({ id: 'f', x: 100, y: 200, t: 0 });
  const evs = [];
  for (let k = 1; k <= 10; k++) { const r = Gestures.update(tr, { id: 'f', x: 100 + 8 * k, y: 200, t: 6 * k }, o); tr = r.tracker; evs.push(...r.events); }
  assert.ok(evs.some(e => e.type === 'jaru'));
  assert.ok(!evs.some(e => e.type === 'land'));
  assert.deepEqual(plain(Gestures.resolve(tr, 60 + 75, o).events.map(e => e.type)), ['land']);
});

test('octave strip: only the half away from Sa moves', () => {
  // lower part held: top half drops (Pa. Da. Ni. Sa), bottom stays (Sa Ri Ga Ma)
  assert.equal(Gestures.stripOctave('upper', -1), -1);
  assert.equal(Gestures.stripOctave('lower', -1), 0);
  // upper part held: bottom half rises (Sa' Ri' Ga' Ma'), top stays (Pa Da Ni Sa')
  assert.equal(Gestures.stripOctave('lower', 1), 1);
  assert.equal(Gestures.stripOctave('upper', 1), 0);
  assert.equal(Gestures.stripOctave('lower', 0), 0);
  assert.equal(Gestures.stripOctave('upper', 0), 0);
});

test('lesson fingering with the strip: S N. D. P. and S\' R\' G\' M\'', () => {
  const f = (L, o) => plain(Songs.fingering(L, o, true));
  assert.deepEqual(f('S', 0), { half: 'lower', finger: 'index', flick: 0, playable: true });
  assert.deepEqual(f('N', -1), { half: 'upper', finger: 'ring', flick: -1, playable: true });
  assert.deepEqual(f('P', -1), { half: 'upper', finger: 'index', flick: -1, playable: true });
  assert.deepEqual(f('S', 1), { half: 'upper', finger: 'little', flick: 0, playable: true });
  assert.deepEqual(f('R', 1), { half: 'lower', finger: 'middle', flick: 1, playable: true });
  assert.deepEqual(f('M', 1), { half: 'lower', finger: 'little', flick: 1, playable: true });
  assert.equal(f('G', -1).playable, false);   // lower Ga: only a slide reaches it
  assert.equal(f('D', 1).playable, false);    // upper Da: likewise
  // the built-in songs: every note can be tapped with the strip
  for (const s of Songs.BUILT_IN) {
    const c = Songs.compile(s, Music.RAGAS);
    for (const { n } of c.flat) assert.ok(Songs.fingerFor(n, 'left').playable, `${s.id}: ${n.letter}${n.octave}`);
  }
  const g = Songs.compile(Songs.BUILT_IN.find(s => s.id === 'sri-gananatha'), Music.RAGAS);
  assert.equal(Songs.direction(g.flat[5].n, 'left'), 'bottom · middle finger · left thumb high');   // Ri'
  assert.equal(Songs.direction(g.flat[3].n, 'left'), 'top · little finger');                       // Sa'
  const nk = Songs.compile(Songs.BUILT_IN.find(s => s.id === 'ninnukori-mohanam'), Music.RAGAS);
  const lowDa = nk.sections[0].lines[1].notes[7];
  assert.equal(Songs.direction(lowDa, 'left'), 'top · middle finger · left thumb low');
});
