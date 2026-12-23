import { loadModule } from '../../tests/load-module.mjs';
const G = loadModule('gestures', 'Gestures'), M = loadModule('music', 'Music');
const XS = [200, 260, 320, 380];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };
const d = M.directionSlots('shankarabharanam');
const o = { slideMap: 'zones', geom, startSlot: 0, startRow: 'lower', aro: d.up, avaro: d.down, octaveFlick: false };
for (const dt of [8, 16]) for (const T of [200, 300, 450, 700]) {
  let tr = G.start({ id: 'f', x: 200, y: 300, t: 0 }); let enterP = null, land = null;
  for (let t = dt; t <= T + 200; t += dt) {
    const u = Math.min(1, t / T), e = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
    const r = G.update(tr, { id: 'f', x: 200 - 180 * e, y: 300, t }, o); tr = r.tracker;
    for (const ev of r.events) { if (ev.type === 'zone' && ev.slot === -3) enterP = t; if (ev.type === 'land' && land == null) land = { t, p: !!ev.predicted }; }
  }
  console.log(`swish S->P. in ${T} ms, events every ${dt} ms: reach Pa's place at ${enterP} ms, bow at ${land.t} ms (${land.p ? 'predicted' : 'after stop'}), finger stops at ${T} ms -> ${T - land.t} ms early`);
}
