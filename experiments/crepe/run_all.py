import numpy as np, sys, time, os, glob
import os as _os; WORK = _os.environ.get('JDG_WORK', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'work')) + '/'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crepe_np import activation, local_avg_cents, viterbi_path
AU = WORK + 'clips/'
OUT = WORK + 'crepe-out/'
os.makedirs(OUT, exist_ok=True)
caps = sys.argv[1].split(',')
files = sorted(glob.glob(AU + '*.f32'))
if len(sys.argv) > 2: files = [f for f in files if any(k in f for k in sys.argv[2].split(','))]
for cap in caps:
    for f in files:
        name = os.path.basename(f)[:-4]
        dst = f'{OUT}{name}.{cap}.npz'
        if os.path.exists(dst): continue
        x = np.fromfile(f, dtype=np.float32)
        t0 = time.time()
        act = activation(x, cap)
        conf = act.max(1)
        cents = local_avg_cents(act)
        vp = viterbi_path(act)
        vc = local_avg_cents(act, vp)
        np.savez_compressed(dst, conf=conf.astype(np.float32), cents=cents.astype(np.float32), vcents=vc.astype(np.float32))
        print(cap, name, len(act), 'frames', f'{time.time() - t0:.1f}s', flush=True)
