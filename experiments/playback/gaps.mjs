const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
const AU = WORK + 'clips/';
const R = JSON.parse(readFileSync(process.argv[2]));
for (const [raga, X] of Object.entries(R.ragas)) {
  const b = readFileSync(AU + raga + '-sig.truth.bin'), d = new Float32Array(b.buffer, b.byteOffset, b.length / 4), T = d.length / 3;
  const conf = d.subarray(0, T), rms = d.subarray(2 * T);
  const s = [...rms].filter((r, i) => conf[i] >= 0.5).sort((a, b) => a - b), ref = s[Math.floor(0.9 * s.length)], gate = ref * Math.pow(10, -25 / 20);
  let inSpan = 0, outSpan = 0, tot = 0;
  const outs = [];
  for (let j = 0; j < T; j++) {
    if (!(conf[j] >= 0.5 && rms[j] >= gate)) continue;
    tot++;
    const t = j * 10;
    const inside = X.lines.some(L => t >= L.span.t0 - 50 && t <= L.span.t0 + L.span.ms + 50);
    if (inside) inSpan++; else { outSpan++; outs.push(t); }
  }
  // group the outside frames into stretches
  const groups = []; for (const t of outs) { const g = groups[groups.length - 1]; if (g && t - g[1] <= 100) g[1] = t; else groups.push([t, t]); }
  console.log(raga, 'her voiced', tot, 'outside every line', outSpan, `(${(100 * outSpan / tot).toFixed(1)}%)`, groups.filter(g => g[1] - g[0] >= 100).map(g => `${(g[0] / 1000).toFixed(1)}-${(g[1] / 1000).toFixed(1)}s`).join(' '));
}
