// Octave strip (v0.7): the other hand's thumb holds a strip along the screen
// edge; its lower part = lower octave, upper part = upper octave. No vertical
// flicks, so a finger never strays into the other half by accident.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Gestures = loadModule('gestures', 'Gestures');
const Songs = loadModule('songs', 'Songs');
const plain = v => JSON.parse(JSON.stringify(v));

const screen = { w: 852, h: 393 };
const XS = [320, 380, 440, 500];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };

test('right hand: the strip is on the left edge, ~12% wide, split at the middle line', () => {
  const S = Gestures.octaveStrip(screen, geom, 'right');
  assert.deepEqual(plain(S), { side: 'left', x0: 0, x1: 0.12 * 852, yMid: 196.5 });
  assert.equal(Gestures.octaveAt(S, { x: 40, y: 60 }), 1);      // upper part: upper octave
  assert.equal(Gestures.octaveAt(S, { x: 40, y: 330 }), -1);    // lower part: lower octave
  assert.equal(Gestures.octaveAt(S, { x: 200, y: 330 }), null); // not on the strip
});

test('left hand: the strip is on the right edge', () => {
  const L = { lower: [...XS].reverse().map(x => ({ x: x + 100, y: 300 })), upper: [...XS].reverse().map(x => ({ x: x + 100, y: 100 })) };
  const S = Gestures.octaveStrip(screen, L, 'left');
  assert.equal(S.side, 'right');
  assert.equal(S.x1, 852);
  assert.equal(Gestures.octaveAt(S, { x: 840, y: 50 }), 1);
  assert.equal(Gestures.octaveAt(S, { x: 20, y: 50 }), null);
});

test('the strip keeps clear of a hand resting near the edge (down to a minimum width)', () => {
  const near = { lower: [90, 150, 210, 270].map(x => ({ x, y: 300 })), upper: [90, 150, 210, 270].map(x => ({ x, y: 100 })) };
  const S = Gestures.octaveStrip(screen, near, 'right');
  assert.equal(S.x1, 90 - 0.7 * 60);                             // 48 px: clear of the index finger
  const nearer = { lower: [60, 120, 180, 240].map(x => ({ x, y: 300 })), upper: [60, 120, 180, 240].map(x => ({ x, y: 100 })) };
  assert.equal(Gestures.octaveStrip(screen, nearer, 'right').x1, 44);
});

test('with the strip, a vertical move is never an octave flick', () => {
  const o = { octaveFlick: false };
  const tr = Gestures.start({ id: 's', x: 100, y: 200, t: 1000 });
  assert.deepEqual(plain(Gestures.update(tr, { id: 's', x: 100, y: 160, t: 1080 }, o).events), []);
  // zone slides: straight up from Sa is a climb at once (nothing to wait for)
  const z = { octaveFlick: false, slideMap: 'zones', geom, startSlot: 0, startRow: 'lower' };
  let t2 = Gestures.start({ id: 'z', x: 320, y: 300, t: 0 }), slots = [];
  for (let y = 290; y >= 100; y -= 10) {
    const r = Gestures.update(t2, { id: 'z', x: 320, y, t: (300 - y) / 1.5 }, z);
    t2 = r.tracker; slots.push(...r.events.filter(e => e.type === 'zone').map(e => e.slot));
    assert.ok(!r.events.some(e => e.type === 'octave'));
    assert.notEqual(t2.state, 'pending');
  }
  assert.deepEqual(plain(slots), [1, 2, 3, 4]);
});

test('lesson directions name the thumb when octaves come from the strip', () => {
  const up = { finger: { half: 'lower', finger: 'middle', flick: 1 } };
  const down = { finger: { half: 'upper', finger: 'index', flick: -1 } };
  assert.equal(Songs.direction(up), 'bottom · middle finger · flick up');
  assert.equal(Songs.direction(up, 'left'), 'bottom · middle finger · left thumb high');
  assert.equal(Songs.direction(down, 'right'), 'top · index finger · right thumb low');
  assert.equal(Songs.direction({ finger: { half: 'lower', finger: 'ring', flick: 0 } }, 'left'), 'bottom · ring finger');
});
