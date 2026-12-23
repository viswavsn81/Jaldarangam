const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
const AU = WORK + 'clips/';
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const R = JSON.parse(readFileSync(process.argv[2])), raga = process.argv[3];
const X = R.ragas[raga];
const b = readFileSync(AU + raga + '-sig.truth.bin'), d = new Float32Array(b.buffer, b.byteOffset, b.length / 4), T = d.length / 3;
const conf = d.subarray(0, T), rms = d.subarray(2 * T);
const ref = pct([...rms].filter((r, i) => conf[i] >= 0.5), 0.9), gate = ref * Math.pow(10, -25 / 20);
let cats = { silentApp: 0, quietApp: 0, noPitch: 0, ok: 0 }, herDbMiss = [];
for (const [li, L] of X.lines.entries()) {
  const before = cats.silentApp, where = [];
  const { f0, rms: r2, step } = L.rec, ref2 = pct(r2.filter((r, i) => f0[i] > 0), 0.9), g2 = ref2 * Math.pow(10, -30 / 20);
  const t0 = L.span.t0 / 1000, t1 = t0 + L.span.ms / 1000;
  for (let j = Math.ceil(t0 * 100); j <= t1 * 100; j++) {
    if (!(conf[j] >= 0.5 && rms[j] >= gate)) continue;
    const i = Math.round(((j / 100 - t0) + (L.click + 0.12) - L.rec.t - 0.023) / step);
    if (i < 0 || i >= f0.length) { cats.silentApp++; where.push('out' + (i < 0 ? '<' : '>')); continue; }
    if (r2[i] < 1e-4) { cats.silentApp++; where.push(((j / 100 - t0) / (t1 - t0)).toFixed(2)); }
    else if (f0[i] <= 0) cats.noPitch++;
    else if (r2[i] < g2) { cats.quietApp++; herDbMiss.push(20 * Math.log10(rms[j] / ref)); }
    else cats.ok++;
  }
  if (cats.silentApp - before > 5) console.log('line', li, 'silent', cats.silentApp - before, 'of', Math.round(L.span.ms / 10), 'at', where.filter((w, k) => k % 8 === 0).join(' '));
}
console.log(R.label, R.instrument, raga, cats, 'her level where app too quiet (median dB):', herDbMiss.length ? pct(herDbMiss, 0.5).toFixed(1) : '-');
