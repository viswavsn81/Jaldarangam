const WORK = (process.env.JDG_WORK || new URL('../work', import.meta.url).pathname) + '/', ROOT = new URL('../../', import.meta.url).pathname;
import { readFileSync } from 'node:fs';
const html0 = readFileSync(ROOT + 'index.html', 'utf8');
import vm from 'node:vm';
const grab = (html, name, exp) => { const m = html.match(new RegExp(`/\\*@module ${name}\\*/([\\s\\S]*?)/\\*@end ${name}\\*/`)); return vm.runInContext(`${m[1]}\n;${exp}`, vm.createContext({})); };
const Music = grab(html0, 'music', 'Music');
const clips = ['desh', 'mohanam', 'bhairavi'].map(r => { const b = readFileSync(`${WORK}clips/${r}.f32`); return [r, new Float32Array(b.buffer, b.byteOffset, b.length / 4)]; });
const variants = { off: null, 'abs<0.15': 'd[hm] < 0.15', 'abs<0.2': 'd[hm] < 0.2', 'min(.25,f+.1)': 'd[hm] < Math.min(0.25, d[found] + 0.1)', 'f+.05': 'd[hm] < d[found] + 0.05', 'current': 'd[hm] < Math.max(0.3, d[found] + 0.12)' };
for (const [name, cond] of Object.entries(variants)) {
  let html = html0;
  if (cond === null) html = html.replace('if (h - 2 >= tMin) {', 'if (false) {');
  else html = html.replace('d[hm] < Math.max(0.3, d[found] + 0.12)', cond);
  const Phrase = grab(html, 'phrase', 'Phrase');
  let jumps = 0, notes = 0, out = [];
  for (const [r, x] of clips) {
    const tr = Phrase.track(x, 44100), R = Music.RAGAS[r], allowed = [];
    for (const sl of Music.SLOTS.slice(0, 7)) { const e = R.swaras[sl]; if (!e) continue; allowed.push({ semi: e.semi, letter: sl[0] }); if (e.down) allowed.push({ semi: e.down.semi, letter: sl[0] }); }
    const ps = Phrase.transcribe(tr, Phrase.tonic(tr, allowed.map(a => a.semi)), allowed);
    for (const p of ps) { notes += p.notes.length; for (let i = 1; i < p.notes.length; i++) if (Math.abs(p.notes[i].semi - p.notes[i - 1].semi) >= 10) jumps++; }
    if (r === 'bhairavi') out = ps.slice(2, 4).map(p => Phrase.notation(p));
  }
  console.log(name.padEnd(16), 'octave-size jumps', jumps, 'of', notes, 'notes |', out.join(' / '));
}
