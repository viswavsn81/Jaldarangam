"""Her pitch line (the reference): full CREPE, voiced where confident and loud enough."""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crepe_np import activation, local_avg_cents, viterbi_path
import os as _os; WORK = _os.environ.get('JDG_WORK', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'work')) + '/'
AU = WORK + 'clips/'
for name in sys.argv[1:]:
    x = np.fromfile(AU + name + '.f32', dtype=np.float32)
    act = activation(x, 'full')
    conf = act.max(1); vc = local_avg_cents(act, viterbi_path(act))
    hop, W = 160, 736                                   # 10 ms, 46 ms window, centred like CREPE
    xp = np.pad(x, W // 2)
    n = len(conf)
    rms = np.array([np.sqrt(np.mean(xp[i * hop:i * hop + W] ** 2)) for i in range(n)])
    np.concatenate([conf, vc, rms]).astype(np.float32).tofile(AU + name + '.truth.bin')
    print(name, n, flush=True)
