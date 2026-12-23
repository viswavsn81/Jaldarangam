const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase');
const AU = WORK + 'clips/';
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
for (const raga of ['desh', 'thodi', 'shankarabaranam']) {
  const b = readFileSync(AU + raga + '-sig.f32'), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const strict = Phrase.track(x, 16000, { yinWeak: 0 }), loose = Phrase.track(x, 16000);
  const t = readFileSync(AU + raga + '-sig.truth.bin'), d = new Float32Array(t.buffer, t.byteOffset, t.length / 4), T = d.length / 3;
  const conf = d.subarray(0, T), vc = d.subarray(T, 2 * T), rms = d.subarray(2 * T), tref = pct([...rms].filter((r, i) => conf[i] >= 0.5), 0.9);
  const ref = pct([...loose.rms].filter((r, i) => loose.f0[i] > 0), 0.9);
  let newOk = 0, newN = 0; const fake = { 22: 0, 25: 0, 28: 0 }, real = { 22: 0, 25: 0, 28: 0 };
  for (let f = 0; f < loose.f0.length; f++) {
    const j = f + 2; if (j >= T) break;
    const herVoiced = conf[j] >= 0.5 && rms[j] >= tref * Math.pow(10, -25 / 20);
    if (loose.f0[f] > 0 && !(strict.f0[f] > 0) && herVoiced && loose.rms[f] >= ref * Math.pow(10, -22 / 20)) {
      newN++; const her = 10 * Math.pow(2, vc[j] / 1200); if (Math.abs(1200 * Math.log2(loose.f0[f] / her)) < 50) newOk++;
    }
    if (loose.f0[f] > 0) for (const g of [22, 25, 28]) if (loose.rms[f] >= ref * Math.pow(10, -g / 20)) { if (herVoiced || conf[j] >= 0.3 && rms[j] >= tref * Math.pow(10, -35 / 20)) real[g]++; else fake[g]++; }
  }
  console.log(raga, `new guesses kept: ${newN}, ${(100 * newOk / newN).toFixed(0)}% match CREPE within 50c | frames passing the gate that are NOT her voice: -22 dB ${fake[22]}, -25 dB ${fake[25]}, -28 dB ${fake[28]}  (her voice: ${real[22]}, ${real[25]}, ${real[28]})`);
}
