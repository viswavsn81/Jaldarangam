import sys, numpy as np
sys.path.insert(0, '..')
from decode import *
for raga, notes in [('desh', 'S R2 G3 M1 P D2 N2 N3'), ('mohanam', 'S R2 G3 P D2'), ('bhairavi', 'S R2 G2 M1 P D1 D2 N2')]:
    ref = f'raga-{raga}-arohanam_avarohanam.wav'
    import os
    if not os.path.exists(ref): ref = f'raga-{raga}-signature.wav'
    t, f0, v = f0_of(ref); sa = tonic(f0, notes.split())
    for kind in ['arohanam_avarohanam', 'signature']:
        p = f'raga-{raga}-{kind}.wav'
        if not os.path.exists(p): continue
        t, f0, v = f0_of(p)
        seq = clean(transcribe(t, f0, sa, notes.split()))
        voiced = np.sum(~np.isnan(f0)) * (t[1]-t[0])
        held = sum(s['ms'] for s in seq) / 1000
        print(f'{raga} {kind}: {len(seq)} notes, held notes cover {int(100*held/voiced)}% of the singing, median {int(np.median([s["err"] for s in seq]))} cents off')
        print('   ', ' '.join(s['sw'] for s in seq))
