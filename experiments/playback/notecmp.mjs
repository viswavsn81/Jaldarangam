const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
import vm from 'node:vm';
const src = readFileSync(WORK + 'v0.14/index.html', 'utf8');
const m = src.match(/\/\*@module phrase\*\/([\s\S]*?)\/\*@end phrase\*\//);
const OldPhrase = vm.runInNewContext(m[1] + '\nPhrase;', { Math, Float32Array, Float64Array, Uint8Array, Object, Array, Set });
const NewPhrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
const AU = WORK + 'clips/';
for (const [clip, key] of [['desh', 'desh'], ['thodi', 'thodi'], ['shankarabaranam', 'shankarabharanam']]) {
  const b = readFileSync(AU + clip + '-sig.f32'), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const r = Music.RAGAS[key], allowed = [];
  for (const sl of Music.SLOTS.slice(0, 7)) { const e = r.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
  const out = {};
  for (const [nm, P] of [['old', OldPhrase], ['new', NewPhrase]]) {
    const tr = P.track(x, 16000), sa = P.tonic(tr, allowed.map(a => a.semi)), ps = P.transcribe(tr, sa, allowed);
    out[nm] = { sa, lines: ps.length, notes: ps.map(p => P.notation(p)).join(' ').split(' ') };
  }
  const a = out.old.notes, bb = out.new.notes, D = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(bb.length).fill(0)]);
  for (let j = 1; j <= bb.length; j++) D[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= bb.length; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === bb[j - 1] ? 0 : 1));
  const n = Math.max(a.length, bb.length), same = n - D[a.length][bb.length];
  console.log(clip, `Sa ${out.old.sa.toFixed(1)} -> ${out.new.sa.toFixed(1)} Hz, lines ${out.old.lines} -> ${out.new.lines}, notes ${out.old.notes.length} -> ${out.new.notes.length}, differences ${n - same}`);
}
