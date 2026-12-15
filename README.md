# Jaladarangam

**Jaladarangam is an eyes-free raga instrument where your fingers are the swaras,
built to study whether playing music, even without skill, calms the mind.**

The phone lies flat on a table in landscape. One hand rests on it, and the notes
follow the hand: each finger is a swara, wherever it lands.

> **Status: step 1 of 5 (audio + touch-to-sound + latency check).**
> Finger mapping, gestures, eyes-free feedback and logging come in later steps.
> In this build, a touch on the **left half plays Sa** and on the **right half plays Pa**.

## Try it

### On your phone (GitHub Pages, easiest)
1. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
2. Choose the branch with this build (`claude/charming-dirac-0sr1zv` for now, `main`
   once merged) and folder **/ (root)**, then **Save**.
3. After about a minute, open `https://viswavsn81.github.io/Jaldarangam/` on the phone.

### On your phone over your home Wi-Fi
On a computer on the same Wi-Fi as the phone:
```sh
git clone https://github.com/viswavsn81/Jaldarangam.git
cd Jaldarangam && git checkout claude/charming-dirac-0sr1zv
python3 -m http.server 8000
```
Find the computer's LAN IP (macOS: `ipconfig getifaddr en0`; Linux: `hostname -I`;
Windows: `ipconfig`, then the IPv4 address) and open `http://<that-ip>:8000/` on the phone.
Plain `http://` is fine for audio and touch. Later features (wake lock, install)
need HTTPS, so GitHub Pages is the better long-term test.

### On a desktop
Open the same URL. Click the left or right half, or use the keys:
`A S D F` = Sa Ri Ga Ma, `J K L ;` = Pa Da Ni Sa'. Hold **Shift** for one octave up and
**Ctrl** for one octave down.

## Step-1 test checklist
- Tap "begin", then tap with one finger at a steady pulse. Does the sound feel *attached*
  to the finger, or does it trail?
- Check the overlay at top left: `base lat`, `output lat`, `handler`. Please send me those
  numbers from each phone. Touchscreen scan delay (often 10–30 ms) can't be measured
  from a web page, so it isn't included.
- Drum several fingers fast: every strike should ring independently.
- Gear → *Play arohanam*: is the pluck tone calm enough? Gear → raga and tonic change it.
- **iPhone:** if you hear nothing, flip the ring/silent switch to ring.

## Tests
```sh
node --test tests/*.test.mjs
```
The pure modules (music now; finger inference and gestures in step 2/3) live inside
`index.html` between `/*@module name*/` markers. The tests pull them out and run them in
Node, so the app stays a single file with no build step.

## Samples (optional)
The instrument uses a built-in synthesized pluck (Karplus-Strong, two detuned strings like
a mandolin course). To use real recordings instead, put WAV files in `samples/mandolin/`
and list them in `samples/mandolin/manifest.json`:
```json
{ "files": [ { "file": "Cs4.wav", "midi": 61 }, { "file": "Cs5.wav", "midi": 73 } ] }
```
Each note is pitch-shifted from the nearest recorded sample.
