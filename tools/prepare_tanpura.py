#!/usr/bin/env python3
"""Cut a seamless tanpura loop from a long recording.

    python3 tools/prepare_tanpura.py TanpuraCplain.mp3 samples/drone/tanpura_C.wav

A 15-minute recording decoded in a browser would need ~350 MB of memory, so we keep
a short loop whose length is a whole number of tanpura cycles (6 cycles, ~27 s):
  1. estimate the pluck cycle from the onset envelope (autocorrelation),
  2. search start/length so the audio around the loop point matches (normalised
     cross-correlation, 0.5 s window),
  3. bake a 1 s crossfade into the start, so the file loops with no seam,
  4. write 32 kHz 16-bit stereo WAV (exact length; MP3 padding would click).
Needs ffmpeg and numpy.
"""
import subprocess, sys, wave
import numpy as np

def decode(path, start, dur, sr, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(dur), '-i', path,
                          '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, ch)

def main(src, dst, offset=120.0, cycles=6):
    x = decode(src, offset, 120, 8000, 1)[:, 0]; sr = 8000
    hop = 80
    env = np.sqrt(np.convolve(x * x, np.ones(hop) / hop, 'valid')[::hop])
    d = np.maximum(0, np.diff(env)); d -= d.mean()
    ac = np.correlate(d, d, 'full')[len(d) - 1:]
    lags = np.arange(len(ac)) * hop / sr
    m = (lags > 2.5) & (lags < 7)                       # one cycle of the four strings
    cycle = lags[m][np.argmax(ac[m])]
    L0 = cycles * cycle
    W = int(0.5 * sr); best = (-2, 0, 0)
    for s_i in np.arange(2.0, 80.0, 0.125):
        s = int(s_i * sr); a = x[s - W // 2:s + W // 2]; a = a - a.mean(); na = np.linalg.norm(a)
        lo, hi = int((L0 - 0.6) * sr), int((L0 + 0.6) * sr)
        seg = x[s + lo - W // 2:s + hi + W // 2]
        n = len(seg) + len(a)
        c = np.fft.irfft(np.fft.rfft(seg, n) * np.conj(np.fft.rfft(a, n)), n)[:len(seg) - len(a) + 1]
        cs = np.concatenate([[0], np.cumsum(seg ** 2)]); ms = np.concatenate([[0], np.cumsum(seg)])
        e = cs[W:] - cs[:-W] - (ms[W:] - ms[:-W]) ** 2 / W
        r = c / (na * np.sqrt(np.maximum(e, 1e-12)))
        k = int(np.argmax(r))
        if r[k] > best[0]: best = (r[k], s_i, (lo + k) / sr)
    r, start, length = best
    print(f'cycle {cycle:.3f}s, loop {length:.3f}s at {offset + start:.3f}s, match r={r:.4f}')
    sr = 32000
    y = decode(src, offset, start + length + 3, sr, 2)
    S, L, X = int(round(start * sr)), int(round(length * sr)), sr
    out = y[S:S + L].copy()
    f = np.linspace(0, 1, X)[:, None]
    out[:X] = y[S:S + X] * f + y[S + L:S + L + X] * (1 - f)
    out = out / np.abs(out).max() * 0.7
    with wave.open(dst, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
    print('wrote', dst)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
