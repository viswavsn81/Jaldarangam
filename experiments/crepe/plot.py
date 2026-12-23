import numpy as np, sys, json, matplotlib
import os as _os; WORK = _os.environ.get('JDG_WORK', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'work')) + '/'
matplotlib.use('Agg'); import matplotlib.pyplot as plt
O = WORK + 'crepe-out/'
AU = WORK + 'clips/'
SEMI = dict(S=0, R1=1, R2=2, R3=3, G1=2, G2=3, G3=4, M1=5, M2=6, P=7, D1=8, D2=9, D3=10, N1=9, N2=10, N3=11)
name, t0, t1, caps = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4].split(',')
sa = float(sys.argv[5]) if len(sys.argv) > 5 else 197.0
key = name.split('-')[0]
o = next(x for x in json.load(open(AU + 'set.json')) if x['key'] == key)
toks = set(o['aro'].split() + o['avaro'].split())
fig, ax = plt.subplots(2, 1, figsize=(16, 7), sharex=True, gridspec_kw=dict(height_ratios=[4, 1]))
for t in toks:
    s = SEMI[t]
    for oc in (-12, 0, 12):
        ax[0].axhline(100 * (s + oc), color='#ccc', lw=0.8); ax[0].text(t0, 100 * (s + oc) + 8, t + ("'" if oc > 0 else '.' if oc < 0 else ''), fontsize=7, color='#888')
y = np.fromfile(O + name + '.yin.bin', dtype=np.float32); T = len(y) // 2
f0, rms = y[:T], y[T:]
tt = np.arange(T) * 0.01 + 0.023
with np.errstate(divide='ignore'):
    c = np.where(f0 > 0, 1200 * np.log2(np.maximum(f0, 1) / sa), np.nan)
m = (tt >= t0) & (tt <= t1)
ax[0].plot(tt[m], c[m], '.', ms=2, color='tab:orange', label='YIN (current)')
cols = dict(tiny='tab:blue', small='tab:green', full='tab:purple')
for cap in caps:
    try: d = np.fromfile(f'{O}{name}.{cap}.bin', dtype=np.float32)
    except FileNotFoundError: continue
    T2 = len(d) // 3; conf, vc = d[:T2], d[2 * T2:]
    t2 = np.arange(T2) * 0.01
    cc = 1200 * np.log2(10 * 2 ** (vc / 1200) / sa)
    m2 = (t2 >= t0) & (t2 <= t1) & (conf > 0.5)
    ax[0].plot(t2[m2], cc[m2], '.', ms=2, color=cols[cap], label=f'CREPE {cap} (conf>0.5)')
    ax[1].plot(t2[(t2 >= t0) & (t2 <= t1)], conf[(t2 >= t0) & (t2 <= t1)], color=cols[cap], lw=0.8, label=f'conf {cap}')
ax[1].plot(tt[m], rms[m] / rms.max(), color='tab:orange', lw=0.8, label='loudness (rel)')
ax[0].set_ylim(-800, 1700); ax[0].legend(loc='upper right', fontsize=8); ax[1].legend(loc='upper right', fontsize=7)
ax[0].set_title(f'{name}  {t0}-{t1}s   cents above Sa {sa} Hz   aro: {o["aro"]}  avaro: {o["avaro"]}')
plt.tight_layout(); plt.savefig(f'{WORK}{name}_{int(t0)}.png', dpi=80)
