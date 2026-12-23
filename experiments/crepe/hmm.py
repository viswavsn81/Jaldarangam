import numpy as np, json, sys
import os as _os; WORK = _os.environ.get('JDG_WORK', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'work')) + '/'
O = WORK + 'crepe-out/'
AU = WORK + 'clips/'
SET = json.load(open(AU + 'set.json'))
SEMI = dict(S=0, R1=1, R2=2, R3=3, G1=2, G2=3, G3=4, M1=5, M2=6, P=7, D1=8, D2=9, D3=10, N1=9, N2=10, N3=11)

def expected(o):
    a, d = o['aro'].split(), o['avaro'].split()
    up = [SEMI[t] + (12 if t == 'S' and i == len(a) - 1 else 0) for i, t in enumerate(a)]
    dn = [SEMI[t] + (12 if t == 'S' and i == 0 else 0) for i, t in enumerate(d)]
    s = up + dn
    return [x for i, x in enumerate(s) if i == 0 or x != s[i - 1]]
def allowed(o): return sorted({SEMI[t] for t in o['aro'].split() + o['avaro'].split()})

def lev(a, b):
    d = np.arange(len(b) + 1)
    for i in range(1, len(a) + 1):
        p, d[0] = d.copy(), i
        for j in range(1, len(b) + 1):
            d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1]))
    return d[-1]
def score(dec, exp):
    best = None
    for r in (1, 2, 3):
        e = list(exp)
        for k in range(1, r): e += exp[1:]
        er = lev(dec, e) / len(e)
        if best is None or er < best[0]: best = (er, r)
    return best

def load(name, src, conf_thr=0.5):
    """-> cents above 55 Hz per 10 ms frame (nan = no voice), loudness (rms) per frame"""
    y = np.fromfile(O + name + '.yin.bin', dtype=np.float32); T = len(y) // 2
    f0, rms = y[:T], y[T:]
    # YIN frame f covers [f*10ms, f*10ms+46ms]: centre +23 ms; CREPE frame f is centred at f*10 ms
    rms_c = np.concatenate([np.full(2, rms[0]), rms])
    if src == 'yin':
        c = np.where(f0 > 0, 1200 * np.log2(np.maximum(f0, 1e-3) / 55), np.nan)
        c = np.concatenate([np.full(2, np.nan), c]); loud = rms_c
    else:
        d = np.fromfile(f'{O}{name}.{src}.bin', dtype=np.float32); T2 = len(d) // 3
        conf, vc = d[:T2], d[2 * T2:]
        hz = 10 * 2 ** (vc / 1200)
        c = np.where(conf >= conf_thr, 1200 * np.log2(hz / 55), np.nan)
        n = min(len(c), len(rms_c)); c, loud = c[:n], rms_c[:n]
    # loudness gate: the voice, not the tanpura (-22 dB below the loud singing)
    ref = np.nanpercentile(np.where(np.isnan(c), np.nan, loud), 90)
    c = np.where(loud >= ref * 10 ** (-22 / 20), c, np.nan)
    return c, loud

def tonic(c, semis):
    v = c[~np.isnan(c)]
    hist = np.bincount((np.round(v / 5).astype(int)) % 240, minlength=240).astype(float)
    sm = sum(np.roll(hist, k) for k in range(-2, 3)) / 5
    pcs = sorted({s % 12 for s in semis})
    sc = 2 * sm + np.roll(sm, -140) + sum(np.roll(sm, -20 * p) for p in pcs)
    sa = int(np.argmax(sc)) * 5
    mid = np.median(v)
    sa += 1200 * np.floor((mid - sa + 200) / 1200)
    return sa  # cents above 55 Hz

def phrases(c, gap=35):
    v = ~np.isnan(c); out = []; start = -1; last = -1
    for i in range(len(c) + 1):
        if i < len(c) and v[i]:
            if start < 0: start = i
            last = i
        elif start >= 0 and (i == len(c) or i - last >= gap):
            out.append((start, last + 1)); start = -1
    return out

def decode_hmm(cr, semis, sigma=70, eps=0.02, minf=8, lo=-8, hi=19, jump=None, prof=None):
    """cr: cents above Sa (nan = unvoiced) for one phrase. States: each raga swara in range,
    each a chain of `minf` frames (minimum duration). -> list of (semi, start, end)"""
    states = sorted({s + 12 * o for s in semis for o in (-1, 0, 1, 2) if lo <= s + 12 * o <= hi})
    S = len(states); K = minf; T = len(cr)
    idx = {s: i for i, s in enumerate(states)}
    # emission log-lik per state
    mu = np.array([100.0 * s for s in states])
    if prof is not None:
        E = prof(cr, states)
    else:
        z = (cr[:, None] - mu[None, :]) / sigma
        E = np.log((1 - eps) * np.exp(-0.5 * z * z) / (sigma * np.sqrt(2 * np.pi)) + eps / 2400)
        E[np.isnan(cr)] = 0.0
    # transitions between swaras (leaving a chain end): by distance in raga steps
    pos = np.arange(S)
    dist = np.abs(pos[:, None] - pos[None, :])
    jump = jump or {1: 1.0, 2: 0.4, 3: 0.15}
    A = np.array([[0 if i == j else jump.get(int(dist[i, j]), 0.05) for j in range(S)] for i in range(S)])
    A = A / A.sum(1, keepdims=True)
    pstay = 0.9
    lA = np.log(A * (1 - pstay) + 1e-12); lstay = np.log(pstay)
    # Viterbi over S*K states: (s, k): k < K-1 -> (s, k+1) with prob 1; k == K-1 -> stay or jump to (s', 0)
    NEG = -1e18
    V = np.full((S, K), NEG); V[:, 0] = E[0]
    bp_jump = np.zeros((T, S), np.int32)      # for (s,0) at t: previous state index s' (from its chain end), or -1 = ...
    bp_end = np.zeros((T, S), np.int8)        # for (s,K-1) at t: 1 = came from (s,K-1) stay, 0 = from (s,K-2)
    for t in range(1, T):
        nv = np.full((S, K), NEG)
        endv = V[:, K - 1]
        cand = endv[:, None] + lA                   # from s' end to s start
        bp_jump[t] = cand.argmax(0)
        nv[:, 0] = cand.max(0)
        if K > 1:
            nv[:, 1:K - 1] = V[:, 0:K - 2] if K > 2 else nv[:, 1:K - 1]
            stay = endv + lstay; adv = V[:, K - 2]
            bp_end[t] = stay > adv
            nv[:, K - 1] = np.maximum(stay, adv)
        else:
            stay = endv + lstay
            bp_end[t] = stay > nv[:, 0]
            nv[:, 0] = np.maximum(stay, nv[:, 0])
        V = nv + E[t][:, None]
    # backtrack (only chain ends are valid finals)
    s = int(np.argmax(V[:, K - 1])); k = K - 1
    lab = np.zeros(T, int)
    for t in range(T - 1, -1, -1):
        lab[t] = s
        if t == 0: break
        if k == K - 1:
            if bp_end[t, s] and K > 1: k = K - 1
            elif K > 1: k = K - 2
            else:
                if not bp_end[t, s]: s = int(bp_jump[t, s])
        elif k == 0:
            s = int(bp_jump[t, s]); k = K - 1
        else:
            k -= 1
    segs = []
    for t in range(T):
        if segs and segs[-1][0] == states[lab[t]]: segs[-1][2] = t + 1
        else: segs.append([states[lab[t]], t, t + 1])
    return segs

def passing(cr, segs, keep_ms=200, flat=5, flat_frames=5, turn=25, turn_frames=12):
    """Drop a short segment the voice only passes through on a glide: no flat stretch
    (|slope| < flat cents per 10 ms for flat_frames) and no turn (a local extremum with a
    swing of turn cents) inside it. Then merge neighbours that became the same swara."""
    x = cr.copy()
    good = ~np.isnan(x)
    if good.sum() < 3: return segs
    x[~good] = np.interp(np.flatnonzero(~good), np.flatnonzero(good), x[good])
    sm = np.convolve(np.pad(x, 1, mode='edge'), np.ones(3) / 3, mode='valid')
    d = np.diff(sm, prepend=sm[0])
    out = []
    for i, (s, a, b_) in enumerate(segs):
        dur = b_ - a
        keep = dur * 10 >= keep_ms or len(segs) == 1
        if not keep:
            run = best = 0
            for t in range(a, b_):
                run = run + 1 if abs(d[t]) < flat else 0; best = max(best, run)
            seg = sm[a:b_]
            lo, hi = seg.min(), seg.max()
            k_max, k_min = int(np.argmax(seg)), int(np.argmin(seg))
            interior = lambda k: 0 < k < len(seg) - 1
            turned = (interior(k_max) and hi - max(seg[0], seg[-1]) > turn) or (interior(k_min) and min(seg[0], seg[-1]) - lo > turn)
            keep = best >= flat_frames or (turned and dur >= turn_frames)
        if keep:
            if out and out[-1][0] == s: out[-1][2] = b_
            else: out.append([s, a, b_])
        elif out: out[-1][2] = b_
        else: pend = (a, b_)
    if out and segs and out[0][1] > segs[0][1]: out[0][1] = segs[0][1]
    return out

def run(o, name, src, **kw):
    pk = {k: kw.pop(k) for k in list(kw) if k in ('keep_ms', 'flat', 'flat_frames', 'turn', 'turn_frames')}
    nopass = kw.pop('nopass', False)
    c, _ = load(name, src, kw.pop('conf_thr', 0.5))
    semis = allowed(o)
    sa = tonic(c, semis)
    seq = []; allsegs = []
    for a, b in phrases(c):
        if b - a < 10: continue
        cr = c[a:b] - sa
        segs = decode_hmm(cr, semis, **kw)
        if not nopass: segs = passing(cr, [[s, x - 0, y] for s, x, y in segs], **pk)
        allsegs.append([(s, a + x, a + y) for s, x, y in segs])
        seq += [s for s, x, y in segs]
    seq = [x for i, x in enumerate(seq) if i == 0 or x != seq[i - 1]]
    return seq, 55 * 2 ** (sa / 1200), allsegs

if __name__ == '__main__':
    srcs = sys.argv[1].split(',')
    kw = eval('dict(' + (sys.argv[2] if len(sys.argv) > 2 else '') + ')')
    tot = {s: [] for s in srcs}
    for o in SET:
        row = [o['key'].ljust(16)]
        for src in srcs:
            try: seq, sa, _ = run(o, o['key'] + '-aro', src, **dict(kw))
            except FileNotFoundError: row.append(src + ' -'); continue
            er, r = score(seq, expected(o)); tot[src].append(er)
            row.append(f'{src} {100 * er:3.0f}% x{r} Sa {sa:.0f}')
        print(' | '.join(row))
    for s, v in tot.items(): print(s, 'mean error', f'{100 * np.mean(v):.1f}%', 'n', len(v))
