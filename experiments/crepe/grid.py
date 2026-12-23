import sys, os, itertools; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hmm import *
src = sys.argv[1]
grid = dict(minf=[6, 10], sigma=[50, 80], keep_ms=[150, 250], flat_frames=[4, 7], turn_frames=[10, 16])
res = []
for vals in itertools.product(*grid.values()):
    kw = dict(zip(grid.keys(), vals))
    ers = [score(run(o, o['key'] + '-aro', src, **dict(kw))[0], expected(o))[0] for o in SET]
    res.append((np.mean(ers), kw)); print(f'{100*np.mean(ers):.1f}', kw, flush=True)
res.sort(key=lambda r: r[0]); print('BEST', res[:3])
