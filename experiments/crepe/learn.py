"""Learn this singer's swaras for a raga from its Arohanam/Avarohanam clip (known order),
then decode with those. Evaluation: learn from one sung repetition, decode the other blind."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hmm import *

def align(cr, seq, sigma=150, minf=5):
    """Forced alignment: cr (cents above Sa, nan = no voice) to the swara sequence seq, in order.
    -> state index per frame."""
    T, J = len(cr), len(seq)
    mu = 100.0 * np.array(seq)
    z = (cr[:, None] - mu[None, :]) / sigma
    E = np.log(np.exp(-0.5 * z * z) + 0.01)
    E[np.isnan(cr)] = 0
    NEG = -1e18
    V = np.full(J, NEG); V[0] = E[0, 0]
    bp = np.zeros((T, J), np.int8)
    for t in range(1, T):
        stay = V; adv = np.concatenate([[NEG], V[:-1]])
        bp[t] = adv > stay
        V = np.maximum(stay, adv) + E[t]
    j = J - 1; lab = np.zeros(T, int)
    for t in range(T - 1, -1, -1):
        lab[t] = j
        if t and bp[t, j]: j -= 1
    return lab

def profiles(cr, lab, seq, span=600, bw=25):
    """per pitch class (0..11): smoothed histogram of (cents - nominal) when that swara sounds."""
    bins = np.arange(-span, span + 1, 5)
    prof = {}
    for pc in sorted({s % 12 for s in seq}):
        v = np.concatenate([cr[(lab == j) & ~np.isnan(cr)] - 100 * seq[j] for j in range(len(seq)) if seq[j] % 12 == pc]) if any(s % 12 == pc for s in seq) else np.array([])
        h = np.zeros(len(bins))
        if len(v):
            idx = np.clip(np.round((v + span) / 5).astype(int), 0, len(bins) - 1)
            np.add.at(h, idx, 1)
        k = np.exp(-0.5 * (np.arange(-60, 61, 5) / bw) ** 2)
        h = np.convolve(h, k, mode='same')
        h = h / max(h.sum(), 1e-9)
        prior = np.exp(-0.5 * (bins / 80) ** 2); prior /= prior.sum()
        w = min(1, len(v) / 300)                        # little data -> lean on the nominal pitch
        prof[pc] = (w * h + (1 - w) * prior) * 0.98 + 0.02 / len(bins)
    return bins, prof

def prof_fn(bins, prof):
    def f(cr, states):
        E = np.zeros((len(cr), len(states)))
        for i, s in enumerate(states):
            p = prof.get(s % 12)
            dv = cr - 100 * s
            idx = np.round((dv - bins[0]) / 5).astype(float)
            ok = ~np.isnan(idx) & (idx >= 0) & (idx < len(bins))
            col = np.full(len(cr), np.log(0.02 / len(bins) / 50))
            col[ok] = np.log(p[idx[ok].astype(int)])
            col[np.isnan(cr)] = 0
            E[:, i] = col
        return E
    return f

def reps(o, n):
    exp = expected(o); s = list(exp)
    for k in range(1, n): s += exp[1:]
    return s

def cross(o, src, kw, n=2):
    c, _ = load(o['key'] + '-aro', src)
    semis = allowed(o)
    sa = tonic(c, semis)
    cr = c - sa
    seq = reps(o, n)
    lab = align(cr, seq)
    L = len(expected(o))
    cut = int(np.median(np.flatnonzero(lab == L - 1)))       # end of the first repetition (its last Sa)
    halves = [(0, cut), (cut, len(cr))]
    ers = []
    for train, test in ((0, 1), (1, 0)):
        a, b = halves[train]
        mask = np.zeros(len(cr), bool); mask[a:b] = True
        lab_tr = np.where(mask, lab, -1)
        bins, prof = profiles(cr, lab_tr, seq)
        f = prof_fn(bins, prof)
        a2, b2 = halves[test]
        ctest = np.full(len(cr), np.nan); ctest[a2:b2] = cr[a2:b2]
        dec = []
        for p0, p1 in phrases(ctest):
            if p1 - p0 < 10: continue
            kk = dict(kw); pk = {k: kk.pop(k) for k in list(kk) if k in ('keep_ms', 'flat', 'flat_frames', 'turn', 'turn_frames')}
            segs = decode_hmm(cr[p0:p1], semis, prof=f if kk.pop('learned', True) else None, **kk)
            segs = passing(cr[p0:p1], [[s, x, y] for s, x, y in segs], **pk)
            dec += [s for s, x, y in segs]
        dec = [x for i, x in enumerate(dec) if i == 0 or x != dec[i - 1]]
        ers.append(lev(dec, expected(o)) / len(expected(o)))
    return np.mean(ers), dec

if __name__ == '__main__':
    src = sys.argv[1]
    kw = eval('dict(' + (sys.argv[2] if len(sys.argv) > 2 else '') + ')')
    tot = []
    for o in SET:
        er, dec = cross(o, src, kw)
        tot.append(er); print(o['key'].ljust(16), f'{100 * er:3.0f}%', dec, flush=True)
    print('mean', f'{100 * np.mean(tot):.1f}%')
