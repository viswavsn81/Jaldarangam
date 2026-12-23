const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { expected, yinTrack, crepeTrack, decode } from './eval.mjs';
import { readFileSync } from 'node:fs';
const set = JSON.parse(readFileSync(WORK + 'clips/set.json'));
for (const k of process.argv[2].split(',')) {
  const o = set.find(x => x.key === k);
  console.log(k, 'expected', expected(o).join(' '));
  for (const cap of ['yin', 'tiny']) {
    const tr = cap === 'yin' ? yinTrack(k + '-aro') : crepeTrack(k + '-aro', cap, 0.5);
    const r = decode(tr, o);
    console.log('  ', cap.padEnd(5), r.ps.map(p => p.notes.map(n => n.semi + (n.ms < 150 ? '·' : '')).join(' ')).join(' | '));
  }
}
