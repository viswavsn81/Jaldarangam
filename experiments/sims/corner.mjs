import { loadModule } from '../../tests/load-module.mjs';
const G = loadModule('gestures', 'Gestures'), M = loadModule('music', 'Music');
const XS = [200, 260, 320, 380];
const geom = { lower: XS.map(x => ({ x, y: 300 })), upper: XS.map(x => ({ x, y: 100 })) };
const d = M.directionSlots('shankarabharanam');
const o = { slideMap: 'zones', geom, startSlot: 4, startRow: 'upper', aro: d.up, avaro: d.down, octaveFlick: false, landAny: true, landStillPx: 1.5, landQuickMs: 50, landRadiusPx: 4, landMs: 120 };
const pts = [[200, 100], [380, 300], [320, 300], [260, 300]];
const segs = []; let L = 0;
for (let i = 1; i < pts.length; i++) { const dd = Math.hypot(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]); segs.push([L, dd, pts[i-1], pts[i]]); L += dd; }
for (const dt of [8, 16]) for (const T of [400, 510, 700]) {
  let tr = G.start({ id: 'f', x: 200, y: 100, t: 0 }); const out = [];
  for (let t = dt; t <= T + 100; t += dt) {
    const u = Math.min(1, t / T), e = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5, at = e * L;
    const sg = segs.find(q => at <= q[0] + q[1] + 1e-9) || segs[segs.length - 1];
    const f = (at - sg[0]) / sg[1];
    const r = G.update(tr, { id: 'f', x: sg[2][0] + (sg[3][0] - sg[2][0]) * f, y: sg[2][1] + (sg[3][1] - sg[2][1]) * f, t }, o); tr = r.tracker;
    for (const ev of r.events) if (ev.type === 'zone' || ev.type === 'land') out.push(`${ev.type === 'land' ? 'land' + (ev.predicted ? '*' : '') : ev.slot}@${t}`);
  }
  console.log(`dt ${dt} T ${T}: ${out.join(' ')}`);
}
