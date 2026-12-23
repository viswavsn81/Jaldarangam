const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
const AU = WORK + 'clips/';
const b = readFileSync(AU + 'thodi-sig.f32'), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const r = Music.RAGAS.thodi, allowed = [];
for (const sl of Music.SLOTS.slice(0, 7)) { const e = r.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
for (const cms of [25, 10]) {
  const tr = Phrase.track(x, 16000);
  const ps = Phrase.transcribe(tr, Phrase.tonic(tr, allowed.map(a => a.semi)), allowed, { contourMs: cms });
  let pts = 0, nulls = 0, segPts = 0, gaps = {};
  for (const p of ps) {
    pts += p.contour.length; nulls += p.contour.filter(v => v == null).length;
    const segs = Phrase.segments({ step: p.step, c: p.contour, v: p.level, on: [] }, false);
    segPts += segs.reduce((a, s) => a + s.semi.length, 0);
    // null runs
    let run = 0; for (const v of [...p.contour, 0]) { if (v == null) run++; else if (run) { const ms = run * p.step; const k = ms < 50 ? '<50' : ms < 100 ? '50-100' : ms < 200 ? '100-200' : '200+'; gaps[k] = (gaps[k] || 0) + ms; run = 0; } }
  }
  console.log(`contour ${cms} ms: line time ${(pts * cms / 1000).toFixed(1)} s, null ${(nulls * cms / 1000).toFixed(1)} s, played ${(segPts * cms / 1000).toFixed(1)} s, null time by gap length (ms):`, gaps);
}
