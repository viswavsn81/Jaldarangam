# Jaladarangam: design notes

*Living document. Sections marked (step N) will be filled in as that step lands.*

## Identity
An eyes-free raga instrument where your fingers are the swaras, built to study whether
playing music, even without skill, calms the mind. Notes belong to **fingers**, not to
places on the screen.

## Build plan
1. Audio engine + touch-to-sound + latency check **(done, awaiting phone test)**
2. Calibration ("hand print") + finger inference with audio cues
3. Gestures: swipe octave (two modes), gamakam bend
4. Eyes-free feedback: edge tick, half-change cue, haptics, wake lock, dim mode
5. Settings UI, PWA manifest, play-data logging, full docs

## Code structure
`index.html` holds every section in order: CONFIG → MUSIC → (INFERENCE) → (GESTURES) →
AUDIO → (FEEDBACK) → INPUT → UI → (LOGGING) → APP. Pure sections are fenced by
`/*@module name*/ … /*@end name*/` and loaded into Node by `tests/load-module.mjs`.

## Assumptions and simple choices made
| Topic | Choice | Why |
|---|---|---|
| Default Sa | C#4 (MIDI 61). Octave −1/0/+1 spans C#3 to C#6 | Mid mandolin range |
| Touch API | Touch Events for touch, Pointer Events for mouse/pen | Simultaneous touches arrive together in `changedTouches`, which rule 5 (conflict resolution) needs |
| Pluck synth | Karplus-Strong **pre-rendered** per playable pitch at load (~60–90 ms for 22 notes), two strings ±1.5 cents (mandolin course), soft low-passed excitation, T60 ≈ 3.2 s·√(277 Hz/f) | No DSP in the trigger path. Pre-rendered buffers keep `start()` cheap. Tuning error measured < 2 cents |
| Pitch bend (later) | `playbackRate` on the buffer source | Supported everywhere, including older Safari |
| Samples | Found through `samples/mandolin/manifest.json`; nearest root + `playbackRate` | A static host can't list folders. An empty manifest ships, so there's no 404 console error |
| Missing slots (Mohanam) | Default `repeat`: the slot plays the next raga note up (Ma slot → Pa, Ni slot → Sa'). `disable` also available | "No wrong notes", and every finger always sounds |
| Left-handed mode | Mirrors both the finger order and the halves, so pitch always rises index → little | Keeps one mental model for both hands |
| iOS silent switch | Sets `navigator.audioSession.type = 'playback'` where present (iOS 17+, **to verify**), and the UI mentions the switch | May let audio bypass the switch on newer iOS |
| Output wake | Near-silent (−100 dBFS) looping buffer keeps the audio output from idling | Avoids a late first note after a pause on some devices (**to verify** whether needed) |
| Voices | Re-strike of the same finger fades its old voice over 12 ms. Cap of 24 voices, oldest is stolen | Spec: re-striking replaces only that finger's voice |
| Step-1 mapping | Left half = Sa, right half = Pa (one note per half, no grid) | Gives a fixed pitch for judging latency. Replaced in step 2 |

## Latency notes (step 1)
The overlay reports:
- **handler**: `performance.now() − event.timeStamp` when `start(0)` is called (input
  dispatch + our code),
- **base lat / output lat**: `AudioContext.baseLatency` / `outputLatency` (Safari may
  report n/a for `outputLatency`),
- **est. total**: their sum. Touch digitizer scan time isn't visible to the page.

## Finger-inference algorithm (step 2)
## Gestures (step 3)
## Raga-aware gamaka: `gamakaProfile` data shape and roadmap (step 5)
Every swara entry already carries `gamakaProfile: null`.
## Prior art and differentiation (step 5)
## Ideas for v1 (step 5)
