const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
const AU = WORK + 'clips/';
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const R = JSON.parse(readFileSync(process.argv[2]));
const buckets = [[0, 3], [3, 8], [8, 20], [20, 1e9]], acc = buckets.map(() => ({ n: 0, ok: 0 }));
for (const [raga, X] of Object.entries(R.ragas)) {
  const b = readFileSync(AU + raga + '-sig.truth.bin'), d = new Float32Array(b.buffer, b.byteOffset, b.length / 4), T = d.length / 3;
  const conf = d.subarray(0, T), vc = d.subarray(T, 2 * T), rms = d.subarray(2 * T);
  const ref = pct([...rms].filter((r, i) => conf[i] >= 0.5), 0.9), gate = ref * Math.pow(10, -25 / 20);
  const her = Array.from(vc, (v, i) => (conf[i] >= 0.5 && rms[i] >= gate ? 1200 * Math.log2(10 * Math.pow(2, v / 1200) / X.saHz) : NaN));
  for (const L of X.lines) {
    const { f0, rms: r2, step } = L.rec;
    const ref2 = pct(r2.filter((r, i) => f0[i] > 0), 0.9), g2 = ref2 * Math.pow(10, -30 / 20);
    const played = f0.map((f, i) => (f > 0 && r2[i] >= g2 ? 1200 * Math.log2(f / X.base) : NaN));
    const tOf = i => L.rec.t + 0.023 + i * step - (L.click + 0.12) + L.span.t0 / 1000;
    let best = null;
    for (let lag = -0.15; lag <= 0.4001; lag += 0.01) { let s = 0, n = 0; for (let i = 0; i < played.length; i++) { if (isNaN(played[i])) continue; const j = Math.round((tOf(i) - lag) * 100); if (j < 1 || j >= T - 1 || isNaN(her[j])) continue; s += Math.min(300, Math.abs(played[i] - her[j])); n++; } if (n >= 30 && (!best || s / n < best.m)) best = { m: s / n, lag }; }
    if (!best) continue;
    for (let i = 0; i < played.length; i++) {
      if (isNaN(played[i])) continue; const j = Math.round((tOf(i) - best.lag) * 100);
      if (j < 1 || j >= T - 1 || isNaN(her[j]) || isNaN(her[j - 1]) || isNaN(her[j + 1])) continue;
      const sl = Math.abs(her[j + 1] - her[j - 1]) / 2, k = buckets.findIndex(([a, b]) => sl >= a && sl < b);
      acc[k].n++; if (Math.abs(played[i] - her[j]) < 50) acc[k].ok++;
    }
  }
}
const tot = acc.reduce((a, b) => a + b.n, 0);
console.log(R.label, R.instrument, buckets.map(([a, b], k) => `her pitch moving ${a}-${b === 1e9 ? '∞' : b} c/10ms: ${(100 * acc[k].n / tot).toFixed(0)}% of time, ${(100 * acc[k].ok / acc[k].n).toFixed(0)}% within 50c`).join(' | '));
