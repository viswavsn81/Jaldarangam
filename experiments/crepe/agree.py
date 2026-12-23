import sys, glob, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hmm import *
ref = sys.argv[1] if len(sys.argv) > 1 else 'full'
for f in sorted(glob.glob(O + f'*.{ref}.bin')):
    name = os.path.basename(f).split('.')[0]
    cy, loud = load(name, 'yin'); cf, _ = load(name, ref, 0.0)
    ct, _ = load(name, 'tiny', 0.0)
    d2 = np.fromfile(f, dtype=np.float32); conf = d2[:len(d2) // 3][:len(cy)]
    n = min(len(cy), len(cf), len(ct)); cy, cf, ct, conf = cy[:n], cf[:n], ct[:n], conf[:n]
    both = ~np.isnan(cy) & ~np.isnan(cf)
    d = np.abs(cy[both] - cf[both]); dt = np.abs(ct[both] - cf[both])
    print(f'{name:22s} voiced {both.sum():5d}  YIN vs full: same {100*np.mean(d<50):5.1f}%  octave {100*np.mean(np.abs(d-1200)<100):4.1f}%  other {100*np.mean((d>=50)&(np.abs(d-1200)>=100)):4.1f}% | tiny vs full: same {100*np.mean(dt<50):5.1f}% | full conf<0.5 {100*np.mean(conf[both]<0.5):4.1f}%')
