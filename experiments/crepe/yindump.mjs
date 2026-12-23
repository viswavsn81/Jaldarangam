const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { writeFileSync, readdirSync } from 'node:fs';
import { yinTrack } from './eval.mjs';
for (const f of readdirSync(WORK + 'clips').filter(f => f.endsWith('.f32'))) {
  const tr = yinTrack(f.slice(0, -4)), T = tr.f0.length, out = new Float32Array(2 * T);
  out.set(tr.f0, 0); out.set(tr.rms, T);
  writeFileSync(`out/${f.slice(0, -4)}.yin.bin`, Buffer.from(out.buffer));
}
