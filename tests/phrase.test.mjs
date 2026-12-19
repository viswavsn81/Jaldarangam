import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Phrase = loadModule('phrase', 'Phrase');

// A synthetic singer: notes (semitones above Sa) with vibrato, glides between them,
// pauses between phrases, over a quiet drone on lower Sa and Pa.
function sing(saHz, phrases, sr = 22050) {
  const parts = [];
  const drone = t => 0.04 * (Math.sin(2 * Math.PI * saHz / 2 * t) + 0.6 * Math.sin(2 * Math.PI * saHz * 0.75 * t));
  let t = 0, ph = 0;
  const push = (dur, semiAt, amp) => {
    const n = Math.round(dur * sr), buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const tt = t + i / sr, s = semiAt(i / n);
      if (s != null) {
        const f = saHz * Math.pow(2, (s + 0.12 * Math.sin(2 * Math.PI * 5.5 * tt)) / 12);
        ph += 2 * Math.PI * f / sr;
        buf[i] = amp * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph));
      }
      buf[i] += drone(tt);
    }
    parts.push(buf); t += dur;
  };
  for (const notes of phrases) {
    notes.forEach((s, i) => {
      push(0.32, () => s, 0.4);
      if (i + 1 < notes.length) push(0.09, x => s + (notes[i + 1] - s) * x, 0.4);   // glide to the next
    });
    push(0.6, () => null, 0);                                                     // pause
  }
  const all = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
  let k = 0; for (const p of parts) { all.set(p, k); k += p.length; }
  return { samples: all, sr };
}

const DESH = [{ semi: 0, letter: 'S' }, { semi: 2, letter: 'R' }, { semi: 4, letter: 'G' }, { semi: 5, letter: 'M' },
  { semi: 7, letter: 'P' }, { semi: 9, letter: 'D' }, { semi: 10, letter: 'N' }, { semi: 11, letter: 'N' }];

test('a sung phrase: the singer\'s Sa, the held swaras in order, phrases split at pauses, the drone left out', () => {
  const sa = 196;
  const { samples, sr } = sing(sa, [[7, 9, 5, 4, 2, 0], [2, 5, 7, 11, 12], [12, 10, 9, 7, -1, 0]]);
  const tr = Phrase.track(samples, sr);
  const found = Phrase.tonic(tr, DESH.map(a => a.semi));
  assert.ok(Math.abs(1200 * Math.log2(found / sa)) < 20, `Sa ${found.toFixed(1)} Hz`);
  const ps = Phrase.transcribe(tr, found, DESH);
  assert.equal(ps.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(ps.map(p => p.notes.map(n => n.semi)))), [[7, 9, 5, 4, 2, 0], [2, 5, 7, 11, 12], [12, 10, 9, 7, -1, 0]]);
  assert.equal(Phrase.notation(ps[2]), "S' N D P .N S");
  // the pitch line keeps the glides and the vibrato
  const c = ps[0].contour.filter(x => x != null);
  assert.ok(Math.max(...c) > 880 && Math.min(...c) < 20);
});

test('an octave higher singer: same swaras, Sa found an octave up', () => {
  const { samples, sr } = sing(392, [[0, 2, 4, 5, 7]]);
  const tr = Phrase.track(samples, sr);
  const found = Phrase.tonic(tr, DESH.map(a => a.semi));
  assert.ok(Math.abs(1200 * Math.log2(found / 392)) < 20, `Sa ${found.toFixed(1)} Hz`);
  assert.deepEqual(JSON.parse(JSON.stringify(Phrase.transcribe(tr, found, DESH)[0].notes.map(n => n.semi))), [0, 2, 4, 5, 7]);
});

test('decoded phrases make a lesson: the notation compiles in the raga, both forms of Desh Ni count', () => {
  const Songs = loadModule('songs', 'Songs'), Music = loadModule('music', 'Music');
  const { samples, sr } = sing(196, [[12, 10, 9, 7, -1, 0]]);
  const tr = Phrase.track(samples, sr);
  const ps = Phrase.transcribe(tr, Phrase.tonic(tr, DESH.map(a => a.semi)), DESH);
  const c = Songs.compile({ raga: 'desh', sections: [{ name: 'Signature', lines: [{ sw: Phrase.notation(ps[0]), lyr: '' }] }] }, Music.RAGAS);
  assert.equal(c.missing, 0);
  const notes = c.flat.map(f => f.n);
  // N is written once; the lesson takes either form (N2 sung coming down)
  assert.ok(notes.every((n, i) => Songs.matches(ps[0].notes[i].semi, n, true)), notes.map(n => [n.semi, n.altSemi]).join(' '));
  assert.equal(Music.RAGAS.desh.surabhi, 'Desh');
  assert.equal(Music.RAGAS.kharaharapriya.surabhi, 'Kharaharapriya');
});
