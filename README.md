# Jaladarangam

**Jaladarangam is an eyes-free raga instrument where your fingers are the swaras,
built to study whether playing music, even without skill, calms the mind.**

Lay a phone or tablet flat on a table in landscape and rest one hand on it. Each finger is a
swara, wherever it lands. The instrument learns the shape of your hand and follows it as it
drifts, so you never look for a note.

Open it: **https://viswavsn81.github.io/Jaldarangam/** (once GitHub Pages is enabled; see below).

## How to play (eyes-free)

1. **Tap to begin.** If you hear nothing on an iPhone or iPad, flip the ring/silent switch to
   ring and turn up the volume.
2. **Hand print (first time only).** Rest all five fingers on the screen, relaxed and slightly
   curved, and hold still for about a second.
   - Each finger you put down plays a soft rising tone.
   - A gentle **Sa-Pa-Sa chord** means you're calibrated.
   - A **soft falling tone** means try again: lift your hand and rest it again. Common
     reasons are fewer than five fingers, the palm touching, or fingers spread wider than
     half the screen.
3. **Play.** Your hand works in one half of the screen at a time:

   | | index | middle | ring | little |
   |---|---|---|---|---|
   | **left half** (right hand) | Sa | Ri | Ga | Ma |
   | **right half** (right hand) | Pa | Da | Ni | Sa' |

   - The **thumb** is your anchor: rest it anywhere and it plays nothing. While it rests,
     your hand stays in that half.
   - To move between halves, lift your hand and put it down on the other side. A faint
     gliding cue tells you the half changed.
   - A very soft low tick means a touch wasn't recognised as a finger. Nothing bad
     happened; just keep playing.
4. **Octaves.** Right after a finger lands, flick it **up** (away from you) for one octave
   up, or **down** for one octave down.
5. **Gamakam** (turn on in settings). Hold a finger down, then slowly slide it up or down to
   bend the note up to 2 semitones either way.

Left-handed? Just calibrate with your left hand. It's detected from the side your thumb is
on, and everything mirrors (lower half on the right).

## Settings (gear, top right)
- **Sound:** raga (Mayamalavagowla, Shankarabharanam, Kharaharapriya, Kalyani, Mohanam),
  tonic (default C#), volume, Sa-Pa drone and its volume.
- **Playing:** hand, octave swipe mode, gamakam, Mohanam gaps.
  - Octave swipe mode: *Play, then shift* sounds at once and re-tunes on a swipe. *Wait
    for swipe* waits up to 250 ms for the gesture; compare by feel.
  - Mohanam gaps: the Ma/Ni fingers play the next swara, or stay silent.
- **Feedback:** vibration (Android only), half-change cue, unrecognised-touch tick, cue
  volume.
- **Display:**
  - *Eyes-free* (default): dark, a faint divider.
  - *Visual*: soft ripples labelled with the swara, e.g. `Ga↑`.
  - *Show finger zones*: where the instrument thinks your fingers are.
  - *Dim*: nothing but a faint gear.
  - *Debug overlay*: live touches, inferred finger and distance, zones, swipe state,
    latency.
- **Hand & screen:** Recalibrate, Fullscreen (Android/desktop; on iPhone use
  Share → Add to Home Screen), Play arohanam (sound check).
- **Play data:** Export session (JSON), Clear data, keep the log between visits.

## Play data
Every touch is logged **only on this device**: time, position, contact size, inferred
finger, confidence, half, swara, octave, gesture, bend, raga, mode and a random session id.
Nothing personal is recorded, and nothing is sent anywhere. The log lives in memory unless
you turn on *Keep play log between visits*. Use *Export session* to save it as a JSON file
for research.

## Running it

### GitHub Pages (recommended; needed for wake lock and installing)
Settings → Pages → *Deploy from a branch* → pick the branch, folder `/ (root)` → Save.
Open `https://viswavsn81.github.io/Jaldarangam/`.

### Over your home Wi-Fi
```sh
git clone https://github.com/viswavsn81/Jaldarangam.git && cd Jaldarangam
python3 -m http.server 8000
```
Open `http://<your computer's LAN IP>:8000/` on the phone (macOS: `ipconfig getifaddr en0`;
Linux: `hostname -I`; Windows: `ipconfig`). Sound and touch work over plain `http`, but the
screen wake lock needs HTTPS.

### Desktop simulation
Open the page in a desktop browser. No calibration is needed (a default hand is used).
- Click = a touch; dragging up/down after clicking = swipe / gamakam.
- Keys `A S D F` = index..little in the lower half (Sa Ri Ga Ma); `J K L ;` = upper half
  (Pa Da Ni Sa').
- Hold **Shift** for one octave up, **Ctrl** for one octave down.

### Tests
```sh
node --test tests/*.test.mjs
```
These cover calibration (left and right hands, thumb by size and by position, failure
cases), nearest-zone classification, drift adaptation over 50 taps, simultaneous-touch
conflicts, out-of-range rejection, half switching, swipe thresholds and gamakam. The logic
lives inside `index.html` between `/*@module …*/` markers. The tests pull it out, so the app
stays a single file with no build step.

### Real mandolin samples (optional)
Put WAV files in `samples/mandolin/` and list them with their pitch in
`samples/mandolin/manifest.json`:
```json
{ "files": [ { "file": "Cs4.wav", "midi": 61 }, { "file": "Cs5.wav", "midi": 73 } ] }
```
Each note is pitch-shifted from the nearest sample. With no samples, a built-in synthesized
pluck is used.

## Known limitations
- **Finger inference is position-based.** Browsers don't say which finger touched. The
  instrument guesses from where the touch lands relative to your learned hand shape.
  Fingers far out of their usual place can be misread; the drift correction is there to
  absorb slow movement.
- **One hand.** A two-hand tablet mode is a v1 idea.
- **Space is tight on phones.** A relaxed hand must fit in half the screen. On a phone, keep
  the fingers curled and close; a tablet is more comfortable.
- **No vibration on iPhone/iPad.** Safari doesn't support the Vibration API, so feedback
  there is audio only.
- **iPhone silent switch** can mute web audio. Newer iOS versions may allow playback anyway
  (to verify).
- **Fullscreen** isn't available on iPhone in the browser. Use Add to Home Screen.
- **Latency readout:** Safari's touch timestamps can't be compared with the page clock, so
  the overlay shows only the audio output latency there.

See [DESIGN.md](DESIGN.md) for the algorithm, parameters, prior art and roadmap.
