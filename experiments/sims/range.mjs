import { loadModule } from '../../tests/load-module.mjs';
const Songs = loadModule('songs','Songs');
for (const s of Songs.BUILT_IN) {
  const c = Songs.compile(s, loadModule('music','Music').RAGAS);
  const cnt = {};
  for (const {n} of c.flat) { const k = n.letter + (n.octave>0?"'":n.octave<0?'.':''); cnt[k]=(cnt[k]||0)+1; }
  console.log(s.title, JSON.stringify(cnt));
}
