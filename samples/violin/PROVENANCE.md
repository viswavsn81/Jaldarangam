# Violin samples: provenance

Source: University of Iowa Electronic Music Studios, Musical Instrument Samples (MIS),
violin, 2012 recordings: https://theremin.music.uiowa.edu/MISviolin2012.html. This is the
same database as the flute (`samples/flute`) and the hardware prototype's guitar and double
bass samples.

License: per the MIS usage statement (https://theremin.music.uiowa.edu/MIS.html), the
recordings "may be downloaded and used for any projects, without restrictions."

Articulation: arco (bowed), mf, mono AIFF, 44.1 kHz.

| Notes | Source file | String |
|---|---|---|
| G3–B3 | `Violin.arco.mf.sulG.G3B3.mono.aif` | G |
| C4, C#4 | `Violin.arco.mf.sulG.C4B5.mono.aif` (named C4B5; it holds C4–B4) | G |
| D4–B4 | `Violin.arco.mf.sulD.D4B4.mono.aif` | D |
| C5–B5 | `Violin.arco.mf.sulA.C5B5.mono.aif` | A |
| C6–B6 | `Violin.arco.mf.sulE.C6B6.mono.aif` | E |

## Processing (`tools/prepare_violin.py`)
1. **Split:** the notes in each file are separated by digital silence, so each file is cut
   there. The note count must match the range in the file name.
2. **Onset:** each note starts at its bow attack, with 5 ms of pre-roll.
3. **Pitch:** checked by autocorrelation within ±2.5 semitones of the expected note. Every
   note is within ±51 cents (G#4 is played +51 cents sharp). The measured offset is stored as
   `cents`, and the app retunes each note by it at playback. The audio itself is not
   resampled.
4. **Length:** each note is kept to at most 3.2 s.
5. **Sustain loop:** a loop is baked into the steady bowed part, from 0.45 s to about
   2.6 s:
   - First the slow swells of the bow (150 ms envelope) are evened out over that part, so a
     held note doesn't get louder and softer at every pass. Faster movement (vibrato) is
     kept.
   - The loop end is placed where the waveform best matches the loop start.
   - The last 120 ms crossfade (equal power) into the audio just before the loop start.
   - A held finger therefore sustains indefinitely. The release is a 120 ms fade.
6. **Gain:** brings every note's steady part to the same RMS (−20 dBFS). The files are
   stored at full scale and `gain` undoes that.

Coverage: 41 notes, G3–B6, no gaps. Lower notes (for example the lower octave with Sa = C#)
use G3, shifted down.

Regenerate: download the five files above into a folder, then run
`python3 tools/prepare_violin.py <folder>`.
