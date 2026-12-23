const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
import vm from 'node:vm';
const src = readFileSync(WORK + 'v0.14/index.html', 'utf8');
const m = src.match(/\/\*@module phrase\*\/([\s\S]*?)\/\*@end phrase\*\//);
const OldPhrase = vm.runInNewContext(m[1] + '\nPhrase;', { Math, Float32Array, Float64Array, Uint8Array, Object, Array, Set });
const NewPhrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
const b = readFileSync(WORK + 'clips/thodi-sig.f32'), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const r = Music.RAGAS.thodi, allowed = [];
for (const sl of Music.SLOTS.slice(0, 7)) { const e = r.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
for (const [nm, P] of [['old', OldPhrase], ['new', NewPhrase]]) {
  const tr = P.track(x, 16000), sa = P.tonic(tr, allowed.map(a => a.semi)), ps = P.transcribe(tr, sa, allowed);
  console.log(nm); for (const p of ps) console.log('  ', p.t0.toFixed(2), '-', p.t1.toFixed(2), P.notation(p));
}
