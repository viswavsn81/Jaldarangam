import { loadModule } from '../../tests/load-module.mjs';
const I = loadModule('inference', 'Inference');
const screen = { w: 852, h: 393 };
const hand = (cx, cy) => [[cx - 105, cy + 8], [cx - 35, cy - 14], [cx + 35, cy - 10], [cx + 100, cy + 10]];
const pts = (cx, cy) => hand(cx, cy).map(([x, y], i) => ({ id: i, x, y, rx: 0, ry: 0 }));
const lo = I.calibrate(pts(440, 292), { expectThumb: false, half: 'lower', screen });
const up = I.calibrate(pts(450, 97), { expectThumb: false, half: 'upper', screen });
let rng = 7; const rnd = () => { rng = (rng * 1103515245 + 12345) % 2147483648; return rng / 2147483648; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const names = ['S', 'R', 'G', 'M', 'P', 'D', 'N', "S'"];
for (const sigma of [10, 18, 25]) {
  const err = {}; let model = I.createModel({ lower: lo.shape, upper: up.shape }, screen);
  for (let rep = 0; rep < 400; rep++) {
    const drift = { x: (+process.env.DRIFT || 0) * gauss(), y: 0 };          // the hand sits a bit differently each time
    for (let k = 0; k < 8; k++) {
      const h = k < 4 ? 'lower' : 'upper', f = I.FINGERS[k % 4];
      const z = (k < 4 ? hand(440, 292) : hand(450, 97))[k % 4];
      const p = { id: 1000 + k, x: z[0] + drift.x + sigma * gauss(), y: z[1] + drift.y + sigma * gauss(), rx: 0, ry: 0 };
      const r = I.classify(model, [p], [], {});
      model = r.model;
      const got = r.results[0];
      const ok = got.kind === 'finger' && got.half === h && got.finger === f;
      if (!ok) { const w = got.kind !== 'finger' ? got.kind : names[(got.half === 'lower' ? 0 : 4) + I.FINGERS.indexOf(got.finger)]; err[names[k]] = err[names[k]] || {}; err[names[k]][w] = (err[names[k]][w] || 0) + 1; }
    }
  }
  console.log(`tap scatter ${sigma}px: wrong (out of 400 each):`, JSON.stringify(err));
}
