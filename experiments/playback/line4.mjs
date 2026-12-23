const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
import { loadModule } from '../../tests/load-module.mjs';
const Phrase = loadModule('phrase', 'Phrase'), Music = loadModule('music', 'Music');
const b = readFileSync(WORK + 'clips/thodi-sig.f32'), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const r = Music.RAGAS.thodi, allowed = [];
for (const sl of Music.SLOTS.slice(0, 7)) { const e = r.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
const tr = Phrase.track(x, 16000), sa = Phrase.tonic(tr, allowed.map(a => a.semi)), ps = Phrase.transcribe(tr, sa, allowed);
for (const p of ps) if (p.t0 > 25000 && p.t0 < 29000) console.log(p.t0, p.t1, Phrase.notation(p), '| contour every 5th:', p.contour.filter((v, i) => i % 5 === 0).join(' '), '| level', p.level.filter((v, i) => i % 5 === 0).join(' '));
