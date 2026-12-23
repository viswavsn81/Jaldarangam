import { readFileSync } from 'node:fs';
const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
for (const [clip, key] of [['desh', 'desh'], ['thodi', 'thodi'], ['shankarabaranam', 'shankarabharanam']]) {
  const b = readFileSync(`${WORK}clips/${clip}-sig.f32`), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const r = Music.RAGAS[key], allowed = [];
  for (const sl of Music.SLOTS.slice(0, 7)) { const e = r.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
  const tr = Phrase.track(x, 16000), ps = Phrase.transcribe(tr, Phrase.tonic(tr, allowed.map(a => a.semi)), allowed);
  console.log(clip, ps.map(p => `${(p.t0 / 1000).toFixed(1)}s:${Math.max(...p.level.filter(v => v != null))}dB(${p.notes.length})`).join('  '));
}
