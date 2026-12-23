# Experiments

These are the scripts behind the design decisions in [DESIGN.md](../DESIGN.md): measurements,
simulations and browser tests. None of them is part of the app.

**No Raga Surabhi audio, and nothing decoded from it, is in this repository.** Their recordings
are for personal use only. To re-run the experiments that need them, fetch the clips onto your
own machine with `fetch-clips.mjs`. It saves them in `experiments/work/`, which git ignores.
Delete them when you're done.

## Setup

- Node 18+, and Playwright with Chromium for the browser scripts (`npm i playwright`).
- For the clips: `curl` and `ffmpeg`.
- For CREPE: Python 3 with `numpy` and `h5py` (and `matplotlib` for `plot.py`).
- The browser scripts open the app at `http://localhost:8765/`. Serve the repository root first:
  `python3 -m http.server 8765`.
- Everything reads and writes in `experiments/work/`. Set `JDG_WORK` to use another folder.

```
node experiments/fetch-clips.mjs              # 16 ragas: Arohanam Avarohanam + Signature (personal use)
node experiments/fetch-clips.mjs Desh,Thodi   # or just some
```

This also puts v0.14's `index.html` in `work/v0.14/`, for the before/after comparisons.

## 1. Does ♪ follow her singing? (`playback/`)

**Question.** In a Raga Surabhi signature lesson, how close is what ♪ plays to what she sang:
in pitch, in loudness, and in time? Did v0.15 improve on v0.14?

**Method.**
1. `measure.cjs` opens the app in Chromium with a stand-in for the personal iPhone build, and
   decodes the Signature clips into lessons.
2. It plays each line with ♪. An AudioWorklet records everything going to the speakers, on the
   audio thread.
3. It tracks the recording's pitch with the app's own YIN.
4. `analyze.mjs` compares that pitch, frame by frame, with hers from full CREPE (see 2), and
   finds the best lag for each line.

```
python3 experiments/crepe/truth.py desh-sig thodi-sig shankarabaranam-sig   # her pitch (needs CREPE weights)
node experiments/playback/measure.cjs after violin 1        # label, instrument, CPU slow-down
node experiments/playback/analyze.mjs experiments/work/measure-*.json
node experiments/playback/slope.mjs experiments/work/measure-after-violin-x1.json  # accuracy by how fast she moves
```

To measure v0.14, serve `work/v0.14/` on port 8766 (with the repository's `samples/` folder
linked inside it), then run `PORT=8766 node experiments/playback/measure.cjs before violin 1`.

**Results** (Desh, Thodi, Shankarabharanam; full table in DESIGN.md, v0.15):

| | v0.14 | v0.15 |
|---|---|---|
| Within 50 cents of her pitch (violin / tone) | 91% | 95% |
| During fast gamakas | 68–70% | 89–90% |
| Loudness follows hers (correlation) | 0.14–0.20 | 0.97 |
| Line timing | 10 ms early to 190 ms late | on time to 10 ms late |

Slowing the CPU 4× did not make either version worse.

**The other scripts** were for working out the causes:

| Script | What it checks |
|---|---|
| `gaps.mjs`, `gapwhy.mjs` | where the pitch line has gaps, and why (YIN not sure, too quiet) |
| `weakcheck.mjs` | how often YIN's weak guesses agree with CREPE |
| `cover.mjs` | how much of her singing each gate keeps |
| `segdbg.mjs` | the bows and gains ♪ makes from a line |
| `peaks.mjs`, `line4.mjs` | each line's loudness peak, which showed the tanpura lines |
| `notecmp.mjs`, `lines-thodi.mjs` | the written swaras and lines, v0.14 vs now |
| `realdecode.mjs`, `tune.mjs` | decoding real clips, and tuning the decoder's settings |

## 2. Would a better pitch tracker fix the swaras? (`crepe/`)

**Question.** The decoded swaras were often wrong. Would CREPE, the pitch tracker DDSP uses,
do better than the app's YIN?

**Method.**
- `crepe_np.py` is CREPE's network in plain numpy. It needs the original weights from marl/crepe
  (MIT): `model-tiny.h5` … `model-full.h5` in `work/crepe-weights/`, from
  `https://raw.githubusercontent.com/marl/crepe/models/` or the crepe 0.0.16 package on PyPI.
- The test clips are the 16 Arohanam Avarohanam clips, where the right swaras are known (the
  raga's scale, in `set.json`).

```
python3 experiments/crepe/run_all.py tiny,full      # CREPE on every clip -> work/crepe-out/
python3 experiments/crepe/tobin.py
node experiments/crepe/eval.mjs yin,tiny,full       # % of swaras wrong, per raga and on average
python3 experiments/crepe/hmm.py yin,tiny,full      # decoding with a hidden Markov model over swaras
python3 experiments/crepe/learn.py full              # swara pitches learned from the singer
python3 experiments/crepe/grid.py full               # search the HMM's settings
python3 experiments/crepe/agree.py full              # how often the trackers agree with full CREPE
python3 experiments/crepe/plot.py thodi-aro 20 30 tiny,full   # plot 20-30 s of pitch
```

**Results.**

| Tracker / decoder | Swaras wrong |
|---|---|
| YIN (the app) | 27.7% |
| CREPE tiny | 26.2% |
| CREPE full | 25.4% |
| HMM, learned swara pitches | about 28% |

YIN and full CREPE agree on 98–99% of her voiced frames. The trackers hear the same pitch.
The swaras come out wrong because of the gamakas: the voice swings through and past a swara,
so where it rests is often not the swara's own pitch. The app keeps YIN.

`pyin/` is an earlier first try with librosa's pYIN.

## 3. Browser tests (`e2e/`)

These drive the app in Chromium with simulated multi-touch, and fail on any page error. Run
them after a change, with the repository served on port 8765.

| Script | What it tests |
|---|---|
| `sig-e2e.cjs` | the Raga Surabhi signature: hidden on the website, decoding, ♪, stopping (needs the clips) |
| `learn-e2e.cjs` | Learn a song: lessons, notation editor, pasted songs |
| `split-e2e.cjs`, `swish-split.cjs` | two-form swaras (Desh N2/N3) by finger height, and in swish phrases |
| `swipe-e2e.cjs` | slides and swish phrases |
| `bow-e2e.cjs` | violin bowing: each note's attack |
| `speed-e2e.cjs` | fast taps, alternating fingers and the same finger twice (janta), timed exactly |
| `tempo-e2e.cjs` | the tempo and settings panel |
| `raga-e2e.cjs`, `ragas-e2e.cjs` | changing raga, and every Raga Surabhi raga loading |
| `strip-e2e.cjs` | the octave strip, climbs, and lessons naming the thumb |
| `v8-e2e.cjs`, `v8b-e2e.cjs`, `v8c-e2e.cjs`, `v9-e2e.cjs` | slide landing and fretless glide |

## 4. Simulations (`sims/`)

These run the app's modules in Node, without a browser.

| Script | Question |
|---|---|
| `scale-sim.mjs` | how far a tap can stray before it plays the wrong finger |
| `corner.mjs`, `corner2.mjs`, `turns.mjs`, `lead.mjs`, `dbg-land.mjs` | slides: turning a corner, landing on the right swara, playing ahead of the finger |
| `range.mjs`, `rcheck.mjs` | whether every built-in song fits the instrument, and checks of the raga table |
| `perf.cjs`, `perf2.cjs`, `gpu.cjs` | frame time and GPU cost of the water surface, with the CPU slowed |
