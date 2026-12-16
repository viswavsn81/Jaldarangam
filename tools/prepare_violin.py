#!/usr/bin/env python3
"""Make samples/violin/ from the University of Iowa MIS violin recordings
(2012 set, arco, mf, mono AIFF). Same source and licence as the flute.

Each source file is a chromatic run of bowed notes separated by silence.
For each note this script:
  1. cuts the file at its runs of digital silence (the note count is
     checked against the range in the file name),
  2. checks its pitch (autocorrelation in a +-2.5 semitone window around the
     expected note) and records the deviation in cents (the app retunes at
     playback; the audio is not resampled),
  3. trims it to the onset (5 ms pre-roll) and to at most MAX_S seconds,
  4. evens out the slow bow swells over the steady part, then
     bakes a loop into it: the end of the loop is
     crossfaded (equal power) with the audio just before the loop start, so
     a held finger sustains as long as it is held,
  5. measures a gain that brings every note's steady part to the same RMS.

Writes 16-bit mono WAV at the source rate, manifest.json (midi, start, gain,
loopStart, loopEnd, duration, cents) and prints a report.

Usage: python3 tools/prepare_violin.py <dir with the downloaded .aif files>
Source files (https://theremin.music.uiowa.edu/MISviolin2012.html):
  Violin.arco.mf.sulG.G3B3.mono.aif   G3-B3   (G string)
  Violin.arco.mf.sulG.C4B5.mono.aif   C4, C#4 (the file holds C4-B4 despite its name; the rest unused)
  Violin.arco.mf.sulD.D4B4.mono.aif   D4-B4   (D string)
  Violin.arco.mf.sulA.C5B5.mono.aif   C5-B5   (A string)
  Violin.arco.mf.sulE.C6B6.mono.aif   C6-B6   (E string)
"""
import json, math, struct, sys, wave
from pathlib import Path
import numpy as np

NOTE = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
SRC = [  # file, first midi, notes in file, notes to keep
    ('Violin.arco.mf.sulG.G3B3.mono.aif', 55, 5, 5),
    ('Violin.arco.mf.sulG.C4B5.mono.aif', 60, 12, 2),   # named C4B5, but holds C4-B4
    ('Violin.arco.mf.sulD.D4B4.mono.aif', 62, 10, 10),
    ('Violin.arco.mf.sulA.C5B5.mono.aif', 72, 12, 12),
    ('Violin.arco.mf.sulE.C6B6.mono.aif', 84, 12, 12),
]
MAX_S = 3.2          # longest note kept (the loop sustains it beyond this)
XFADE_S = 0.12       # loop crossfade
TARGET_RMS_DB = -20.0
PREROLL = 0.005


def read_aiff(path):
    """Minimal AIFF / AIFF-C (uncompressed) reader -> (float mono array, sample rate)."""
    data = Path(path).read_bytes()
    assert data[:4] == b'FORM' and data[8:12] in (b'AIFF', b'AIFC'), path
    pos, comm, ssnd = 12, None, None
    while pos + 8 <= len(data):
        cid, size = data[pos:pos + 4], struct.unpack('>I', data[pos + 4:pos + 8])[0]
        body = data[pos + 8:pos + 8 + size]
        if cid == b'COMM': comm = body
        elif cid == b'SSND': ssnd = body
        pos += 8 + size + (size & 1)
    ch, frames, bits = struct.unpack('>hIh', comm[:8])
    exp, mant = struct.unpack('>HQ', comm[8:18])                     # 80-bit extended float
    sr = mant * 2.0 ** ((exp & 0x7FFF) - 16383 - 63)
    offset = struct.unpack('>I', ssnd[:4])[0]
    raw = ssnd[8 + offset:]
    width = bits // 8
    n = frames * ch
    if width == 2:
        x = np.frombuffer(raw[:n * 2], dtype='>i2').astype(np.float64) / 32768.0
    elif width == 3:
        b = np.frombuffer(raw[:n * 3], dtype=np.uint8).reshape(-1, 3).astype(np.int32)
        v = (b[:, 0] << 16) | (b[:, 1] << 8) | b[:, 2]
        v = np.where(v >= 1 << 23, v - (1 << 24), v)
        x = v.astype(np.float64) / (1 << 23)
    else:
        raise ValueError(f'{path}: {bits}-bit not supported')
    x = x.reshape(-1, ch).mean(axis=1)
    return x, int(round(sr))


def envelope(x, sr, ms=10):
    hop = max(1, int(sr * ms / 1000))
    return np.sqrt(np.convolve(x * x, np.ones(hop) / hop, mode='same'))


def segments(x, sr, first, count, keep):
    """Split a chromatic run into notes. In these recordings the notes are
    separated by digital silence (exact zeros, edited between takes), so a
    note is a stretch between silent runs of 50 ms or more. The count must
    match the range in the file name; pitches are checked after.
    Each note starts where its level first reaches 10% of its median (the bow
    attack) and ends at the silence (its natural release and room tail)."""
    quiet = np.abs(x) < 1e-6
    min_gap = int(0.05 * sr)
    segs, i, n = [], 0, len(x)
    while i < n:
        while i < n and quiet[i]: i += 1
        if i >= n: break
        j = i
        while j < n:
            if quiet[j]:
                k = j
                while k < n and quiet[k]: k += 1
                if k - j >= min_gap: break
                j = k
            else:
                j += 1
        if j - i > 0.3 * sr: segs.append([i, j])
        i = j
    if len(segs) != count: raise RuntimeError(f'found {len(segs)} notes between silences, expected {count}')
    env = envelope(x, sr, 20)
    out = []
    for n_, (a, b) in enumerate(segs[:keep]):
        lvl = np.median(env[a:b][env[a:b] > 0.05 * env[a:b].max()])
        on = a + int(np.argmax(env[a:b] >= 0.1 * lvl))
        out.append([on, b])
        print(f'    midi {first + n_}: onset {on / sr:6.2f}s  length {(b - on) / sr:.2f}s')
    return out, 0


def pitch_cents(seg, sr, midi):
    """Fundamental by autocorrelation, searched only near the expected note."""
    f0 = 440 * 2 ** ((midi - 69) / 12)
    n = min(len(seg), int(0.5 * sr))
    y = seg[:n] - seg[:n].mean()
    ac = np.fft.irfft(np.abs(np.fft.rfft(y, 2 * n)) ** 2)[:n]
    lo, hi = int(sr / (f0 * 2 ** (2.5 / 12))), int(sr / (f0 * 2 ** (-2.5 / 12))) + 1
    lag = lo + int(np.argmax(ac[lo:hi]))
    if 0 < lag < n - 1:                                                # parabolic refinement
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        d = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) else 0
    else:
        d = 0
    f = sr / (lag + d)
    return 1200 * math.log2(f / f0)


def make_note(x, sr, a, b, midi):
    env = envelope(x[a:b], sr, 5)
    onset = a + int(np.argmax(env >= env.max() * 10 ** (-30 / 20)))
    start = max(a, onset - int(PREROLL * sr))
    end = min(b, start + int(MAX_S * sr))
    y = x[start:end].copy()
    # steady part: past the bow attack, before the note starts to end
    o = onset - start
    ls = o + int(0.45 * sr)
    le = min(len(y) - int(0.15 * sr), o + int(2.6 * sr))
    if le - ls < int(0.5 * sr):
        raise RuntimeError(f'midi {midi}: note too short to loop ({(len(y)) / sr:.2f}s)')
    # put the loop end where the waveform matches the loop start best (one period search)
    period = int(sr / (440 * 2 ** ((midi - 69) / 12)))
    win = int(0.01 * sr)
    ref = y[ls:ls + win]
    best, arg = -1e9, le
    for k in range(le - 2 * period, le):
        c = float(np.dot(ref, y[k:k + win]))
        if c > best: best, arg = c, k
    le = arg
    xf = int(XFADE_S * sr)
    # even out the bow's slow swells over the loop (150 ms envelope) so a held
    # note doesn't pump louder-softer at every pass; faster life is kept
    sm = int(0.15 * sr)
    e = np.sqrt(np.convolve(y ** 2, np.ones(sm) / sm, mode='same')) + 1e-9
    target = float(np.median(e[ls:le]))
    g = np.clip(target / e, 0.25, 4.0)
    r0, r1 = max(0, ls - xf - int(0.15 * sr)), ls - xf
    w = np.zeros(len(y)); w[r0:r1] = np.linspace(0, 1, r1 - r0); w[r1:] = 1
    y = y * (1 + w * (g - 1))
    t = np.linspace(0, math.pi / 2, xf)
    y[le - xf:le] = y[le - xf:le] * np.cos(t) + y[ls - xf:ls] * np.sin(t)   # equal-power crossfade into the loop start
    y = y[:le + int(0.01 * sr)]
    body = y[ls:le]
    rms = math.sqrt(float(np.mean(body ** 2)))
    gain = 10 ** (TARGET_RMS_DB / 20) / max(rms, 1e-6)
    peak = float(np.abs(y).max())
    y = y / max(peak, 1e-9) * 0.95                                      # store at full scale; gain undoes it
    gain *= peak / 0.95
    return y, {'start': 0.0, 'loopStart': round(ls / sr, 5), 'loopEnd': round(le / sr, 5),
               'gain': round(gain, 3), 'duration': round(len(y) / sr, 3)}


def write_wav(path, y, sr):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())


def main():
    src = Path(sys.argv[1])
    dst = Path(__file__).resolve().parent.parent / 'samples' / 'violin'
    dst.mkdir(parents=True, exist_ok=True)
    files = []
    for name, first, count, keep in SRC:
        x, sr = read_aiff(src / name)
        print(f'{name}: {sr} Hz')
        segs, _ = segments(x, sr, first, count, keep)
        for i, (a, b) in enumerate(segs[:keep]):
            midi = first + i
            cents = pitch_cents(x[a + int(0.4 * sr):b], sr, midi)
            y, meta = make_note(x, sr, a, b, midi)
            fname = f'{NOTE[midi % 12]}{midi // 12 - 1}_mf.wav'
            write_wav(dst / fname, y, sr)
            files.append(dict(file=fname, midi=midi, **meta, cents=round(cents, 1)))
            print(f'  {fname:10s} midi {midi}  {cents:+6.1f} cents  len {meta["duration"]:.2f}s  '
                  f'loop {meta["loopStart"]:.2f}-{meta["loopEnd"]:.2f}s  gain {meta["gain"]:.2f}')
    # A mis-split would be a semitone (100 cents) or more out. The player's own intonation is
    # within about +-50 cents; the app corrects each note by its 'cents' at playback.
    bad = [f for f in files if abs(f['cents']) > 70]
    if bad: raise SystemExit(f'pitch off by more than 70 cents (mis-split?): {[f["file"] for f in bad]}')
    manifest = {
        '_comment': 'Violin (arco, mf), University of Iowa MIS 2012 (see PROVENANCE.md). start = onset (s), '
                    'gain = loudness match, loopStart/loopEnd = baked sustain loop (s), cents = measured intonation '
                    '(the app retunes by -cents); all applied at playback. '
                    'Generated by tools/prepare_violin.py.',
        'envelope': 'sustained', 'releaseMs': 120,
        'files': files,
    }
    (dst / 'manifest.json').write_text(json.dumps(manifest, indent=1) + '\n')
    print(f'{len(files)} notes -> {dst}')


main()
