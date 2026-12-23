// Compare what ♪ played with her pitch line (full CREPE). node analyze.mjs measure-*.json ...
const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
const AU = WORK + 'clips/';
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
function truth(raga, saHz) {
  const b = readFileSync(AU + raga + '-sig.truth.bin'), d = new Float32Array(b.buffer, b.byteOffset, b.length / 4), T = d.length / 3;
  const conf = d.subarray(0, T), vc = d.subarray(T, 2 * T), rms = d.subarray(2 * T);
  const ref = pct([...rms].filter((r, i) => conf[i] >= 0.5), 0.9), gate = ref * Math.pow(10, -25 / 20);
  const c = new Float64Array(T);
  c.rms = rms;
  for (let i = 0; i < T; i++) c[i] = conf[i] >= 0.5 && rms[i] >= gate ? 1200 * Math.log2(10 * Math.pow(2, vc[i] / 1200) / saHz) : NaN;
  return c;
}
for (const file of process.argv.slice(2)) {
  const R = JSON.parse(readFileSync(file));
  const all = { err: [], lags: [], covered: 0, voiced: 0, lineCover: [], pdb: [], hdb: [], extra: 0, extraLoud: 0, playedN: 0 };
  const per = [];
  for (const [raga, X] of Object.entries(R.ragas)) {
    const her = truth(raga, X.saHz), hit = new Uint8Array(her.length);
    const errR = [];
    for (const L of X.lines) {
      const { f0, rms, step } = L.rec, centre = 0.023;
      const ref = pct(rms.filter((r, i) => f0[i] > 0), 0.9), gate = ref * Math.pow(10, -30 / 20);
      const played = f0.map((f, i) => (f > 0 && rms[i] >= gate ? 1200 * Math.log2(f / X.base) : NaN));
      const tOf = i => L.rec.t + centre + i * step - (L.click + 0.12) + L.span.t0 / 1000;   // clip time if no lag
      let best = null;
      for (let lag = -0.15; lag <= 0.4001; lag += 0.01) {
        let s = 0, n = 0;
        for (let i = 0; i < played.length; i++) {
          if (isNaN(played[i])) continue;
          const j = Math.round((tOf(i) - lag) * 100);
          if (j < 0 || j >= her.length || isNaN(her[j])) continue;
          s += Math.min(300, Math.abs(played[i] - her[j])); n++;
        }
        if (n >= 30 && (!best || s / n < best.m)) best = { m: s / n, lag, n };
      }
      if (!best) continue;
      all.lags.push(best.lag * 1000); if (process.env.LAGS) console.log(raga, X.lines.indexOf(L), Math.round(best.lag * 1000), 'ms', best.n, 'frames', best.m.toFixed(1));
      for (let i = 0; i < played.length; i++) {
        if (isNaN(played[i])) continue;
        const j = Math.round((tOf(i) - best.lag) * 100);
        all.playedN++;
        if (j >= 0 && j < her.length && isNaN(her[j])) { all.extra++; if (rms[i] >= ref * Math.pow(10, -12 / 20)) all.extraLoud++; }
        if (j < 0 || j >= her.length || isNaN(her[j])) continue;
        if (false) {}
        const e = Math.abs(played[i] - her[j]); all.err.push(e); errR.push(e); hit[j] = 1;
        all.pdb.push(20 * Math.log10(rms[i])); all.hdb.push(20 * Math.log10(her.rms[j]));
      }
    }
    let v = 0, h = 0;
    for (let j = 0; j < her.length; j++) if (!isNaN(her[j])) { v++; if (hit[j]) h++; }
    all.voiced += v; all.covered += h;
    per.push(`${raga}: ${(100 * errR.filter(e => e < 50).length / errR.length).toFixed(0)}% within 50c, covers ${(100 * h / v).toFixed(0)}%`);
  }
  const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); };
  const e = all.err, w = x => (100 * e.filter(v => v < x).length / e.length).toFixed(1);
  console.log(`${R.label.padEnd(6)} ${R.instrument.padEnd(7)} cpu/${R.throttle}: within 25c ${w(25)}%  within 50c ${w(50)}%  median ${pct(e, 0.5).toFixed(0)}c  | covers ${(100 * all.covered / all.voiced).toFixed(0)}% of her singing | loudness r ${corr(all.pdb, all.hdb).toFixed(2)} | sounds while she is silent ${(all.extra * 0.01).toFixed(1)} s (${(all.extraLoud * 0.01).toFixed(1)} s within 12 dB of its loud) of ${(all.playedN * 0.01).toFixed(0)} s | delay ${pct(all.lags, 0.5).toFixed(0)} ms (lines ${pct(all.lags, 0).toFixed(0)}..${pct(all.lags, 0.999).toFixed(0)})   [${per.join('; ')}]`);
}
