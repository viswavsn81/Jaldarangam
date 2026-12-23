// PERSONAL USE ONLY. Raga Surabhi's recordings are "strictly for personal use". This fetches
// them into experiments/work/clips/ (git-ignored) so the experiments can be re-run on your
// own machine. Never commit them, or anything decoded from them, and delete them when done.
//
// node experiments/fetch-clips.mjs [Desh,Thodi,...]     (needs curl and ffmpeg)
// Writes <key>-aro.mp3/.f32 (Arohanam Avarohanam) and <key>-sig.mp3/.f32 (Signature), mono
// 16 kHz float32, plus set.json (each raga's scale from the app, the known answer for the
// Arohanam Avarohanam clips). Also puts v0.14's index.html in work/v0.14/ for the before/after
// comparisons.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { loadModule } from '../tests/load-module.mjs';
const WORK = (process.env.JDG_WORK || new URL('./work', import.meta.url).pathname) + '/';
const ROOT = new URL('../', import.meta.url).pathname;
const Music = loadModule('music', 'Music');
const PICK = (process.argv[2] || 'Desh,Mohanam,Bhairavi,Kalyani,Shankarabaranam,Kharaharapriya,Hamsadwani,Hindolam,Abhogi,Kambhoji,Saveri,Begada,Thodi,Madhyamavati,Shanmukhapriya,Keeravani').split(',');
mkdirSync(WORK + 'clips', { recursive: true });
mkdirSync(WORK + 'v0.14', { recursive: true });
writeFileSync(WORK + 'v0.14/index.html', execFileSync('git', ['-C', ROOT, 'show', '60e758a:index.html']));
const set = [];
for (const name of PICK) {
  const appKey = Object.keys(Music.RAGAS).find(k => Music.RAGAS[k].surabhi === name);
  if (!appKey) { console.log('not in the app:', name); continue; }
  const r = Music.RAGAS[appKey], key = name.toLowerCase().replace(/[^a-z]/g, '');
  const slug = name === 'Kharaharapriya' ? 'karaharapriya' : name.toLowerCase().replace(/ /g, '_');
  for (const [kind, file] of [['aro', 'arohanam_avarohanam'], ['sig', 'signature']]) {
    const base = `${WORK}clips/${key}-${kind}`, url = `https://ragasurabhi.com/carnatic-music-mp3/raga-${slug}-${file}.mp3`;
    try {
      if (!existsSync(base + '.mp3')) execFileSync('curl', ['-sfL', '-o', base + '.mp3', url]);
      execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', base + '.mp3', '-ac', '1', '-ar', '16000', '-f', 'f32le', base + '.f32']);
      console.log('ok', key, kind);
    } catch (e) { console.log('failed', key, kind, url); }
  }
  set.push({ name, key, appKey, aro: r.arohanam, avaro: r.avarohanam });
}
writeFileSync(WORK + 'clips/set.json', JSON.stringify(set, null, 1));
