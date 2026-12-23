import { loadModule } from '../../tests/load-module.mjs';
const G = loadModule('gestures', 'Gestures'), M = loadModule('music', 'Music');
const XS = [200, 260, 320, 380];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };
const d = M.directionSlots('shankarabharanam');
const o = { slideMap: 'zones', geom, startSlot: 4, startRow: 'upper', aro: d.up, avaro: d.down, octaveFlick: false };
for (const a of [0.01, 0.02, 0.05, 0.1]) for (const dt of [8, 16]) {
  let lands = 0, runs = 0;
  for (let ph = 0; ph < dt; ph += 1) {
    const v = 1.0, tb0 = 40, xT = 200 + v * tb0 + v * v / (2 * a), tT = tb0 + v / a;
    const xAt = t => t <= tb0 ? 200 + v * t : t <= tT ? 200 + v * tb0 + v * (t - tb0) - a * (t - tb0) ** 2 / 2 : xT - a * (t - tT) ** 2 / 2;
    let tr = G.start({ id: 'f', x: 200, y: 100, t: 0 }); const ev = [];
    for (let t = ph + 1; t < tT + 200 && xAt(t) > 150; t += dt) { const r = G.update(tr, { id: 'f', x: Math.round(xAt(t) * 2) / 2, y: 100, t }, o); tr = r.tracker; ev.push(...r.events); }
    runs++; if (ev.some(e => e.type === 'land')) lands++;
  }
  const xT = 200 + 40 + 1 / (2 * a);
  console.log(`a=${a} (turn at x=${xT.toFixed(0)}, ${(2 / a).toFixed(0)} ms to stop and return 1 px/ms) dt=${dt}: landed ${lands}/${runs}`);
}
