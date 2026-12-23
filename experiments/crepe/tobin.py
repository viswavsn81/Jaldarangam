import numpy as np, glob, os
import os as _os; WORK = _os.environ.get('JDG_WORK', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'work')) + '/'
for f in glob.glob(WORK + 'crepe-out/*.npz'):
    b = f[:-4] + '.bin'
    if os.path.exists(b): continue
    d = np.load(f)
    np.concatenate([d['conf'], d['cents'], d['vcents']]).astype(np.float32).tofile(b)
