"""CREPE (Kim et al. 2018; the f0 tracker DDSP uses) forward pass in numpy, from the
original Keras weights (marl/crepe, MIT). Input: 16 kHz mono float32."""
import os as _os; WORK = _os.environ.get('JDG_WORK', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'work')) + '/'
import numpy as np, h5py, sys, time
from numpy.lib.stride_tricks import as_strided

CAP = {'tiny': 4, 'small': 8, 'medium': 16, 'large': 24, 'full': 32}
CENTS = np.linspace(0, 7180, 360) + 1997.3794084376191

def load(cap, d=WORK + 'crepe-weights'):
    f = h5py.File(f'{d}/model-{cap}.h5', 'r')
    g = lambda name: next(np.array(v) for k, v in _walk(f[name]))
    L = []
    for l in range(1, 7):
        L.append(dict(W=g(f'conv{l}'), b=_get(f, f'conv{l}', 'bias'),
                      gamma=_get(f, f'conv{l}-BN', 'gamma'), beta=_get(f, f'conv{l}-BN', 'beta'),
                      mean=_get(f, f'conv{l}-BN', 'moving_mean'), var=_get(f, f'conv{l}-BN', 'moving_variance'),
                      W4=_get(f, f'conv{l}', 'kernel')))
    return L, _get(f, 'classifier', 'kernel'), _get(f, 'classifier', 'bias')

def _walk(g):
    for k, v in g.items():
        if isinstance(v, h5py.Dataset): yield k, v
        else: yield from _walk(v)
def _get(f, layer, name):
    for k, v in _walk(f[layer]):
        if k.startswith(name): return np.array(v, dtype=np.float32)
    raise KeyError(layer + '/' + name)

def conv_same(x, W, b, stride):
    k, _, cin, cout = W.shape
    N, L, _ = x.shape
    out = -(-L // stride)
    pt = max((out - 1) * stride + k - L, 0); pb = pt // 2
    xp = np.pad(x, ((0, 0), (pb, pt - pb), (0, 0)))
    xp = np.ascontiguousarray(xp)
    st = xp.strides
    win = as_strided(xp, shape=(N, out, k, cin), strides=(st[0], st[1] * stride, st[1], st[2]))
    y = win.reshape(N * out, k * cin) @ W.reshape(k * cin, cout)     # im2col: one big matmul
    return (y + b).reshape(N, out, cout)

def activation(audio16k, cap='tiny', step_ms=10, batch=None):
    L, Wd, bd = load(cap)
    a = np.pad(audio16k.astype(np.float32), 512)
    hop = int(16000 * step_ms / 1000)
    n = 1 + (len(a) - 1024) // hop
    fr = as_strided(a, shape=(n, 1024), strides=(a.itemsize * hop, a.itemsize)).copy()
    fr -= fr.mean(1, keepdims=True)
    fr /= np.clip(fr.std(1, keepdims=True), 1e-8, None)
    batch = batch or (512 if cap == 'tiny' else 128 if cap in ('small', 'medium') else 32)
    out = np.zeros((n, 360), np.float32)
    for s in range(0, n, batch):
        y = fr[s:s + batch][:, :, None]
        for i, l in enumerate(L):
            y = np.maximum(conv_same(y, l['W4'], l['b'], 4 if i == 0 else 1), 0)
            y = l['gamma'] * (y - l['mean']) / np.sqrt(l['var'] + 1e-3) + l['beta']
            y = y.reshape(y.shape[0], y.shape[1] // 2, 2, y.shape[2]).max(2)
        y = y.reshape(y.shape[0], -1) @ Wd + bd
        out[s:s + batch] = 1 / (1 + np.exp(-y))
    return out

def local_avg_cents(act, center=None):
    c = act.argmax(1) if center is None else center
    res = np.empty(len(act))
    for i in range(len(act)):
        s, e = max(0, c[i] - 4), min(360, c[i] + 5)
        w = act[i, s:e]; res[i] = (w * CENTS[s:e]).sum() / w.sum()
    return res

def viterbi_path(act):
    """CREPE's Viterbi (transition: triangle of width 12 bins; emission: 0.1 self + uniform),
    on the argmax observations, as crepe.core.to_viterbi_cents."""
    T = len(act); obs = act.argmax(1)
    d = np.abs(np.arange(360)[:, None] - np.arange(360)[None, :])
    tr = np.maximum(12 - d, 0).astype(np.float64); tr /= tr.sum(1, keepdims=True)
    ltr = np.log(tr + 1e-300)
    em = np.full((360, 360), 0.9 / 360) + np.eye(360) * 0.1
    lem = np.log(em)
    v = np.log(np.ones(360) / 360) + lem[:, obs[0]]
    back = np.zeros((T, 360), np.int16)
    for t in range(1, T):
        m = v[:, None] + ltr
        back[t] = m.argmax(0)
        v = m.max(0) + lem[:, obs[t]]
    p = np.zeros(T, int); p[-1] = v.argmax()
    for t in range(T - 1, 0, -1): p[t - 1] = back[t, p[t]]
    return p

def hz(cents): return 10 * 2 ** (cents / 1200)

if __name__ == '__main__':
    sr = 16000; t = np.arange(sr) / sr
    for f in (110, 196, 220, 440, 523.25):
        x = 0.5 * np.sin(2 * np.pi * f * t) + 0.2 * np.sin(4 * np.pi * f * t)
        for cap in sys.argv[1:] or ['tiny']:
            t0 = time.time(); act = activation(x, cap)
            c = local_avg_cents(act)
            print(cap, f, 'Hz ->', round(float(np.median(hz(c[5:-5]))), 2), 'conf', round(float(np.median(act.max(1)[5:-5])), 3), f'{time.time() - t0:.2f}s/{len(act)} frames')
