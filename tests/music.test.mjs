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

test('playableMidis covers three octaves without duplicates', () => {
  const m = Music.playableMidis('mayamalavagowla', 61, [-1, 0, 1]);
  assert.equal(m[0], 49); assert.equal(m[m.length - 1], 85);
  assert.equal(new Set(m).size, m.length);
});
