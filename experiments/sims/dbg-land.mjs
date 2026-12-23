import { loadModule } from '../../tests/load-module.mjs';
const G = loadModule('gestures', 'Gestures'), M = loadModule('music', 'Music');
const XS = [200, 260, 320, 380];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };
const at = (half, i) => ({ x: XS[i], y: half === 'lower' ? 300 : 100 });
const d = M.directionSlots('shankarabharanam');
const o = { slideMap: 'zones', geom, startSlot: 4, startRow: 'upper', aro: d.up, avaro: d.down, octaveFlick: false };
let tr = G.start({ id: 'f', x: 200, y: 100, t: 0 }); let x = 200, y = 100, t = 0;
for (const w of [at('lower', 3), at('lower', 1)]) {
  const dd = Math.hypot(w.x - x, w.y - y), n = Math.ceil(dd / 8); const x0 = x, y0 = y;
  for (let i = 1; i <= n; i++) { x = x0 + (w.x - x0) * i / n; y = y0 + (w.y - y0) * i / n; t += dd / n / 1.5;
    const r = G.update(tr, { id: 'f', x, y, t }, o); tr = r.tracker;
    for (const e of r.events) console.log(t.toFixed(0), x.toFixed(0), y.toFixed(0), 's=' + tr.s.toFixed(2), JSON.stringify(e), 'vPeak', tr.vPeak && tr.vPeak.toFixed(4));
  }
}
