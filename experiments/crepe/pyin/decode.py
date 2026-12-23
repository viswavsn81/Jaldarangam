import sys, json, numpy as np, librosa
VAR = dict(S=0,R1=1,R2=2,R3=3,G1=2,G2=3,G3=4,M1=5,M2=6,P=7,D1=8,D2=9,D3=10,N1=9,N2=10,N3=11)
def f0_of(path):
    y, sr = librosa.load(path, sr=22050, mono=True)
    f0, vflag, vprob = librosa.pyin(y, fmin=80, fmax=1100, sr=sr, frame_length=2048, hop_length=220)
    t = librosa.times_like(f0, sr=sr, hop_length=220)
    return t, f0, vflag
def tonic(f0, notes):
    c = 1200*np.log2(f0[~np.isnan(f0)]/55.0)
    hist = np.zeros(240)                      # 5-cent bins over one octave
    for x in c: hist[int(round((x % 1200)/5)) % 240] += 1
    hist = np.convolve(np.r_[hist, hist, hist], np.ones(5)/5, 'same')[240:480]
    tmpl = sorted(set(VAR[n]*100 for n in notes))
    best = max(range(240), key=lambda b: sum(hist[(b + s//5) % 240] for s in tmpl) + 2*hist[b] + hist[(b+140) % 240])
    return best*5   # Sa in cents above A1 (55 Hz), folded
def transcribe(t, f0, sa, notes, min_ms=70, slope=6.0):
    cents = 1200*np.log2(f0/55.0) - sa        # relative to Sa (any octave)
    allowed = sorted(set(VAR[n] for n in notes))
    names = {VAR[n]: n for n in notes}
    out = []; i = 0; n = len(cents); dt = t[1]-t[0]
    while i < n:
        if np.isnan(cents[i]): i += 1; continue
        j = i
        while j+1 < n and not np.isnan(cents[j+1]) and abs(cents[j+1]-cents[j]) < slope: j += 1
        dur = (j-i+1)*dt*1000
        if dur >= min_ms:
            c = np.median(cents[i:j+1]); oct_ = int(np.floor((c+50)/1200)); w = c - 1200*oct_
            cand = [(abs(w - 100*a), a) for a in allowed] + [(abs(w-1200), 0)]
            err, a = min(cand)
            if abs(w-1200) == err and a == 0: oct_ += 1
            out.append(dict(t=round(float(t[i]),2), ms=int(dur), sw=names[a] + ("'" * oct_ if oct_>0 else '.' * -oct_), err=int(err)))
        i = j+1
    # merge repeats separated by short gaps
    m = []
    for o in out:
        if m and m[-1]['sw'] == o['sw'] and o['t'] - (m[-1]['t'] + m[-1]['ms']/1000) < 0.15: m[-1]['ms'] = int((o['t']-m[-1]['t'])*1000 + o['ms'])
        else: m.append(dict(o))
    return m
if __name__ == '__main__':
    ref, sig, notes = sys.argv[1], sys.argv[2], sys.argv[3].split()
    t, f0, v = f0_of(ref)
    sa = tonic(f0, notes)
    print('Sa =', round(55*2**(sa/1200), 1), 'Hz (folded)', 'voiced', int(np.mean(v)*100), '%')
    for path in [ref, sig]:
        t, f0, v = f0_of(path)
        seq = transcribe(t, f0, sa, notes)
        print(path, len(seq), 'held notes; median mistune', int(np.median([s['err'] for s in seq])) if seq else '-', 'cents')
        print('  ', ' '.join(s['sw'] for s in seq))

def clean(seq):
    # the singer's notes: drop the drone (far below the median register) and put the singer's Sa at octave 0
    octs = [s['sw'].count("'") - s['sw'].count('.') for s in seq]
    med = int(np.median(octs))
    out = []
    for s, o in zip(seq, octs):
        if o < med - 1 or o > med + 1: continue
        base = s['sw'].rstrip("'.")
        k = o - med
        out.append(dict(s, sw=base + ("'" * k if k > 0 else '.' * -k)))
    return out
