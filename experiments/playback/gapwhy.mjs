const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase');
const AU = WORK + 'clips/';
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
for (const raga of ['desh', 'thodi', 'shankarabaranam']) {
  const b = readFileSync(AU + raga + '-sig.f32'), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const tr = Phrase.track(x, 16000);
  const loud = [...tr.rms].filter((r, i) => tr.f0[i] > 0), ref = pct(loud, 0.9);
  const t = readFileSync(AU + raga + '-sig.truth.bin'), d = new Float32Array(t.buffer, t.byteOffset, t.length / 4), T = d.length / 3;
  const conf = d.subarray(0, T), rms = d.subarray(2 * T), tref = pct([...rms].filter((r, i) => conf[i] >= 0.5), 0.9);
  const cat = { yinNoPitch: 0, below22: [], ok: 0 };
  for (let j = 0; j < T; j++) {
    if (!(conf[j] >= 0.5 && rms[j] >= tref * Math.pow(10, -25 / 20))) continue;
    const f = j - 2; if (f < 0 || f >= tr.f0.length) continue;    // YIN frame f is centred 2 frames later
    if (!(tr.f0[f] > 0)) cat.yinNoPitch++;
    else if (tr.rms[f] < ref * Math.pow(10, -22 / 20)) cat.below22.push(20 * Math.log10(tr.rms[f] / ref));
    else cat.ok++;
  }
  console.log(raga, 'her voiced frames:', 'kept', cat.ok, '| YIN found no pitch', cat.yinNoPitch, '| below the -22 dB gate', cat.below22.length, cat.below22.length ? `(median ${pct(cat.below22, 0.5).toFixed(1)} dB, 90% above ${pct(cat.below22, 0.1).toFixed(1)} dB)` : '');
}
