import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Music = loadModule('music', 'Music');

test('tonic C#4 is MIDI 61, A4 is 440 Hz', () => {
  assert.equal(Music.tonicMidi('C#', 4), 61);
  assert.equal(Music.midiToHz(69), 440);
});

test('Mayamalavagowla semitones', () => {
  const semis = [...Music.SLOTS].map(s => Music.resolveSlot('mayamalavagowla', s).semi);
  assert.deepEqual(semis, [0, 1, 4, 5, 7, 8, 11, 12]);
});

test('all shipped ragas resolve every slot (repeat mode) in ascending order', () => {
  for (const k of Object.keys(Music.RAGAS)) {
    const semis = Music.SLOTS.map(s => Music.resolveSlot(k, s, 'repeat').semi);
    for (let i = 1; i < semis.length; i++) assert.ok(semis[i] >= semis[i - 1], `${k} not ascending`);
    assert.equal(semis[0], 0); assert.equal(semis[7], 12);
  }
});

test('Mohanam: missing Ma/Ni repeat the next note, or are disabled', () => {
  assert.equal(Music.resolveSlot('mohanam', 'Ma', 'repeat').swara, 'Pa');
  assert.equal(Music.resolveSlot('mohanam', 'Ni', 'repeat').swara, "Sa'");
  assert.equal(Music.resolveSlot('mohanam', 'Ma', 'disable'), null);
});

test('every swara entry carries a gamakaProfile hook (null in v0)', () => {
  for (const r of Object.values(Music.RAGAS))
    for (const e of Object.values(r.swaras)) if (e) assert.ok('gamakaProfile' in e);
});

test('playableMidis covers three octaves (plus jaru margin) without duplicates', () => {
  const m = Music.playableMidis('mayamalavagowla', 61, [-1, 0, 1]);
  for (const x of [49, 61, 73, 85]) assert.ok(m.includes(x), x);
  assert.ok(m[0] >= 46 && m[m.length - 1] <= 88);
  assert.equal(new Set(m).size, m.length);
});

test('stepSwara: jaru steps along the raga', () => {
  const s = (semi, steps, raga = 'mayamalavagowla') => Music.stepSwara(raga, semi, steps);
  assert.equal(s(1, 1).swara, 'Ga');   // Ri -> Ga (arohanam jaru)
  assert.equal(s(1, 1).semi, 4);
  assert.equal(s(11, -1).swara, 'Da'); // Ni -> Da (avarohanam jaru)
  assert.equal(s(11, -1).semi, 8);
  assert.equal(s(11, 1).semi, 12);     // Ni -> upper Sa
  assert.equal(s(0, -1).semi, -1);     // Sa -> lower Ni
  assert.equal(s(12, 1).semi, 13);     // upper Sa -> upper Ri
  assert.equal(s(4, 1, 'mohanam').swara, 'Pa'); // Mohanam skips Ma
  assert.equal(s(7, 0).semi, 7);
});

test('nearestOctave picks the octave closest to the ringing note (hardware jaru rule)', () => {
  assert.equal(Music.nearestOctave(61 + 11, 61), 61 - 1);   // Sa -> Ni lands just below Sa
  assert.equal(Music.nearestOctave(61 + 2, 73), 73 + 2);    // upper Sa -> Ri lands on upper Ri
  assert.equal(Music.nearestOctave(61 + 4, 61), 61 + 4);
});

test('labelOf names pitches with octave marks', () => {
  assert.equal(Music.labelOf('mayamalavagowla', 4), 'Ga');
  assert.equal(Music.labelOf('mayamalavagowla', 12), "Sa'");
  assert.equal(Music.labelOf('mayamalavagowla', 16), 'Ga↑');
  assert.equal(Music.labelOf('mayamalavagowla', -1), 'Ni↓');
});
