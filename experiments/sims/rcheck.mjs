import { loadModule } from '../../tests/load-module.mjs';
const Music = loadModule('music', 'Music'), Songs = loadModule('songs', 'Songs');
const R = Music.RAGAS, keys = Object.keys(R);
console.log('ragas', keys.length);
const show = k => { const r = R[k]; return `${r.name}: ` + Music.SLOTS.map(s => r.swaras[s] ? r.swaras[s].variant + (r.swaras[s].down ? '/' + r.swaras[s].down.variant : '') : '-').join(' ') + ` up ${Music.directionSlots(k).up} down ${Music.directionSlots(k).down}`; };
for (const k of ['bhairavi', 'hamsadwani', 'kapi', 'abheri', 'sindhubhairavi', 'nattai', 'malahari', 'ritigowla']) console.log(show(k));
console.log('Bhairavi Da up/down', Music.resolveSlot('bhairavi', 'Da', 'repeat', 1).semi, Music.resolveSlot('bhairavi', 'Da', 'repeat', -1).semi);
console.log('step Ni -1 in Bhairavi ->', JSON.stringify(Music.stepSwara('bhairavi', 10, -1)), 'Pa +1 ->', JSON.stringify(Music.stepSwara('bhairavi', 7, 1)));
for (const t of ['Ragam: Sindhu Bhairavi', 'Raga: Mohana Kalyani', 'Ragam: Mohanam', 'Ragam: Hamsadhwani (29)', 'Ragam: Reethigowlai', 'Ragam: Kalyani', 'Ragam: Yamuna Kalyani', 'Raga: Thodi', 'Ragam: Karaharapriya', 'Ragam: Shanmukhapriya'])
  console.log(t.padEnd(28), '->', Songs.guessRaga(t, R));
// sanity: every raga ascending in both directions
for (const k of keys) for (const d of [1, -1]) { const v = Music.SLOTS.map(s => Music.resolveSlot(k, s, 'repeat', d).semi); for (let i = 1; i < 8; i++) if (v[i] < v[i - 1]) console.log('NOT ASCENDING', k, d, v); }
