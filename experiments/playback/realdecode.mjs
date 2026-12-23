import { readFileSync } from 'node:fs';
const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
for (const r of ['desh', 'mohanam', 'bhairavi']) {
  const b = readFileSync(`${WORK}clips/${r}.f32`);
  const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const t0 = performance.now();
  const tr = Phrase.track(x, 44100);
  const R = Music.RAGAS[r], allowed = [];
  for (const sl of Music.SLOTS.slice(0, 7)) { const e = R.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] === 'S' ? 'S' : sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
  const sa = Phrase.tonic(tr, allowed.map(a => a.semi));
  const ps = Phrase.transcribe(tr, sa, allowed);
  const ms = performance.now() - t0;
  console.log(`${r}: ${(x.length / 44100).toFixed(0)} s decoded in ${Math.round(ms)} ms, Sa ${sa.toFixed(1)} Hz, ${ps.length} phrases, ${ps.reduce((a, p) => a + p.notes.length, 0)} notes`);
  for (const p of ps) console.log('   ', (p.t0 / 1000).toFixed(1) + 's', Phrase.notation(p), ' |  off', Math.round(p.notes.reduce((a, n) => a + Math.abs(n.off), 0) / p.notes.length), 'c');
}
