// Compare pitch trackers + transcription on Raga Surabhi Arohanam/Avarohanam clips (ground truth = the site's scale).
const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync, existsSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
const AU = WORK + 'clips/', OUT = WORK + 'crepe-out/';
const set = JSON.parse(readFileSync(AU + 'set.json'));
const SEMI = { S: 0, R1: 1, R2: 2, R3: 3, G1: 2, G2: 3, G3: 4, M1: 5, M2: 6, P: 7, D1: 8, D2: 9, D3: 10, N1: 9, N2: 10, N3: 11 };
export function expected(o) {
  const a = o.aro.trim().split(/\s+/), d = o.avaro.trim().split(/\s+/);
  const up = a.map((t, i) => SEMI[t] + (t === 'S' && i === a.length - 1 ? 12 : 0));
  const dn = d.map((t, i) => SEMI[t] + (t === 'S' && i === 0 ? 12 : 0));
  const seq = [...up, ...dn];
  return seq.filter((s, i) => i === 0 || s !== seq[i - 1]);
}
export function allowedOf(o) {
  const set = new Map();
  for (const t of [...o.aro.split(/\s+/), ...o.avaro.split(/\s+/)]) if (SEMI[t] != null) set.set(SEMI[t], t[0]);
  return [...set].map(([semi, letter]) => ({ semi, letter }));
}
export function f32(p) { const b = readFileSync(p); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); }
export function yinTrack(name) { return Phrase.track(f32(AU + name + '.f32'), 16000); }
export function crepeTrack(name, cap, thr = 0.5, vit = true) {
  const p = `${OUT}${name}.${cap}.bin`;
  if (!existsSync(p)) return null;
  const d = f32(p), T = d.length / 3, conf = d.subarray(0, T), cents = d.subarray(vit ? 2 * T : T, vit ? 3 * T : 2 * T);
  const f0 = new Float32Array(T), rms = new Float32Array(T);
  // loudness from the audio (as DDSP pairs CREPE with loudness): YIN's frame f is centred 2 frames later
  const y = yinTrack(name);
  for (let i = 0; i < T; i++) { rms[i] = y.rms[Math.max(0, Math.min(y.rms.length - 1, i - 2))]; f0[i] = conf[i] >= thr ? 10 * Math.pow(2, cents[i] / 1200) : 0; }
  return { step: 0.01, f0, rms, conf };
}
export function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
/** error rate vs the expected scale sung 1..3 times (best fit) */
export function score(dec, exp) {
  let best = null;
  for (let r = 1; r <= 3; r++) {
    let e = []; for (let k = 0; k < r; k++) e = e.concat(k ? exp.slice(1) : exp);   // repeats share the joining Sa
    const er = lev(dec, e) / e.length;
    if (!best || er < best.er) best = { er, r };
  }
  return best;
}
export function decode(tr, o, opts) {
  const allowed = allowedOf(o);
  const sa = Phrase.tonic(tr, allowed.map(a => a.semi), opts);
  const ps = Phrase.transcribe(tr, sa, allowed, opts);
  const seq = ps.flatMap(p => p.notes.map(n => n.semi));
  return { sa, ps, seq: seq.filter((s, i) => i === 0 || s !== seq[i - 1]) };
}
if (process.argv[1].endsWith('eval.mjs')) {
  const caps = (process.argv[2] || 'yin,tiny').split(','), thr = +(process.argv[3] || 0.5);
  const tot = {};
  for (const o of set) {
    const name = o.key + '-aro', exp = expected(o);
    const row = [o.key.padEnd(16)];
    for (const cap of caps) {
      const tr = cap === 'yin' ? yinTrack(name) : crepeTrack(name, cap, thr);
      if (!tr) { row.push(cap + ' -'); continue; }
      const r = decode(tr, o), s = score(r.seq, exp);
      (tot[cap] = tot[cap] || []).push(s.er);
      row.push(`${cap} ${(100 * s.er).toFixed(0).padStart(3)}% x${s.r} Sa ${r.sa.toFixed(0)}`);
    }
    console.log(row.join(' | '));
  }
  for (const [k, v] of Object.entries(tot)) console.log(k, 'mean error', (100 * v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) + '%', 'n', v.length);
}
