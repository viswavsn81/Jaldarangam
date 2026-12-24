# Jaladarangam

**Jaladarangam is an eyes-free raga instrument where your fingers are the swaras,
built to study whether playing music, even without skill, calms the mind.**

Lay a phone or tablet flat on a table in landscape, sit at the long bottom edge, and rest one
hand on it. Each finger is a swara, wherever it lands. The instrument learns the shape of your
hand and follows it as it drifts, so you never look for a note.

Open it: **https://viswavsn81.github.io/Jaldarangam/**, or install the **iPhone app**
(real vibration, full screen, plays with the silent switch on). See
[ios/README.md](ios/README.md).

## The layout

The screen is split **top / bottom**:

| | index | middle | ring | little |
|---|---|---|---|---|
| **bottom half** (near you) | Sa | Ri | Ga | Ma |
| **top half** (far) | Pa | Da | Ni | Sa' |

The thumb can be a jaru key (*Advanced → Playing → Jaru*), but that is **off by default** for now,
until it is debugged.

**Where a finger lands decides the half**: above the middle line is Pa Da Ni Sa', below is
Sa Ri Ga Ma. This holds even while a finger of the other half is still lifting, so fast moves
between the halves are safe. A faint gliding cue tells you the half changed.

## How to play (eyes-free)

1. Choose **How to play** to pick your hand, see the two positions and try the eight
   notes. Choose **Set up hand** to go straight to calibration. With a saved hand,
   **Start playing** goes straight to the instrument. In Safari, turn up the volume
   and switch off silent mode if you hear nothing.
2. **Hand print, two steps (first time only).** Rest your **four fingers** (index, middle,
   ring, little), relaxed and slightly curved, and hold still for about a second.
   - **Step 1:** on the **bottom** half. Each finger you put down plays a soft rising tone. A
     soft two-note chime means the bottom half is learned. Lift your hand.
   - **Step 2:** on the **top** half. The tones are an octave higher, and a fuller chord means
     you're done.
   - A **soft falling tone** means try again: lift your hand and rest it again. The message on
     screen says why (too few fingers, palm touching, wrong half, fingers bunched).
   - With *Use thumb for jaru* on, the thumb rests too (five touches).
3. **Play.** Tap with any finger. Mandolin notes ring on after you lift; flute and violin notes
   sound while your finger stays down.
4. **Octave: the edge strip, for your other thumb.** A strip runs along the left edge of the
   screen (the right edge if you play with your left hand), marked faintly **↑ 8va** and
   **↓ 8va**.
   - Hold your left thumb on its **lower part** → the **top half drops an octave**: Pa. Da.
     Ni. Sa. The bottom half stays Sa Ri Ga Ma. So S N. D. P. is bottom Sa, then top Ni Da
     Pa, and N. S R G needs no lift.
   - Hold it on its **upper part** → the **bottom half rises an octave**: Sa' Ri' Ga' Ma'.
     The top half stays Pa Da Ni Sa', so top Sa' is never pushed up to the Sa above it, and
     Sa' R' G' M' or N Sa' R' needs no lift.
   - Sa always joins the two octaves, so a phrase that crosses Sa doesn't need the thumb
     to move. (Lower Ri Ga Ma and upper Pa Da Ni can only be reached by sliding.)
   - Lift it → the middle octave again. Slide the thumb across the middle line to switch.
   - You feel a firm tick as the thumb lands on a part. The part held glows faintly.
   - The octave applies to notes that start while the thumb is down. A slide keeps the
     octave of the note it began on (top Ni with the thumb low, slid along the top: N. D.
     P.). A note already ringing keeps its octave.
   - Fingers never need to flick up or down, so they don't stray into the other half by
     accident. The strip keeps clear of where your hand rests.
   - Flicking a finger up/down is in *Advanced → Playing → Octave & bend → Octave*. Choose *Flick a
     finger up / down*, or *Both*.
5. **Sliding a finger: jaru and fast phrases.** A sliding finger plays **every raga swara it
   passes**, over both halves. Think of the two halves as two rows of keys: bottom Sa Ri Ga
   Ma, top Pa Da Ni Sa'.
   - **Along a row:** slide from Ri to the Ga finger's place → Ga. Past the end of a row it
     carries on: left of Sa is lower Ni, Da…; right of Sa' is upper Ri, Ga…
   - **Up into the other half:** slide from Sa straight up to Pa → **Sa Ri Ga Ma Pa**. Sa up
     and across to Da → **Sa Ri Ga Ma Pa Da**. Down works the same way (Pa → Pa Ma Ga Ri Sa).
   - **Swish phrases across both halves, like a swipe keyboard:** sweep over the places, for
     example Ni → Da → Pa along the top, then diagonally down to Ma and on to Ga → **Ni Da Pa
     Ma Ga**. Or Pa → Da → Pa, down to Ma → Ga → Ri → **P D P M G R**. Go straight
     (diagonally) from one place to the next; a diagonal from Pa down to Ma passes nothing
     in between.
   - **The raga is the dictionary:** going up, a passed swara sounds only if it is in the
     arohanam; going down, only if it is in the avarohanam. Malahari: Sa up to Pa plays S R M
     P (no Ga on the way up), Pa down to Sa plays P M G R S. Swaras the raga leaves out
     (Mohanam's Ma, Ni) never sound. To play a swara the raga skips that way, turn back on
     it, or rest there for a moment.
   - **Violin and flute glide like a fretless string.** Between swaras the pitch follows
     your finger, with no steps. It lingers a little near each swara's place, so a swish
     still says each swara. Where you stop, it lands exactly on a raga swara: stop part way
     between Ri and Ga and it settles back on Ri. In *Advanced → Playing → Slides*, set
     *Pull toward swaras* to 0 for a pure fretless slide. *Slide pitch → Steps from
     swara to swara* brings back the v0.8 sound.
   - **Where a slide comes to rest is a new note.** On the violin, P M G R as one slide is
     one bow for Pa, Ma and Ga gliding on, then a **new bow** on Ri. The app sees your
     finger braking and bows Ri as you arrive, before the finger has quite stopped. On the
     flute it's a new breath. Lifting while still moving is not a landing.
     - A fast turn (the Da in P D P) brakes like a stop, so it gets a bow change too. To bow
       only where the finger really stops (a little later), turn off *New bow as the finger
       arrives*.
     - *Where a slide comes to rest*: new bow/breath on violin and flute (default), a new
       note on every instrument (mandolin too), or keep gliding.
   - **Hold, then slide = jaru:** hold Ri, then slide right → it glides into Ga.
   - **Touch and keep sliding = a phrase (mandolin):** each swara is plucked. The rule: a swara reached
     within 0.4 s of the previous note is part of a run (plucked); after a longer hold, it's
     a jaru (glide). Settings can make it always pluck or always glide.
   - **Octave flick or climb?** (Only with *Octave → Flick* or *Both*.) A quick short flick
     toward the other half that stops (or lifts) is an octave flick. Keep going past about
     halfway to the other half and it's a climb. With the strip (default), a move toward the
     other half is always a climb.
   - *Advanced → Playing → Slides → A slide plays → Fixed steps sideways* brings back the v0.5 slide: sideways
     only, a fixed distance per swara from where the finger landed.
   - On the mandolin, a slide still plucks or glides swara by swara (it is fretted).
   - **Thumb jaru** is a second way to glide, below.
   - **Thumb jaru (optional, off by default; like the hardware's gamakam key):** while a note rings, put your **thumb** down
     and press another finger. The ringing note glides (200 ms) to that finger's swara, in
     whichever octave is nearest. Keep the thumb **off** the glass for normal plucks.
6. **Virtual frets.** As a slide passes each note you feel a tiny tick, like a finger
   crossing a fret. There is a stronger tick on **Sa and Pa**, like the marker dots on a
   fretboard. Slide jaru ticks at every raga swara; pitch bend ticks at every semitone.
   - **Android:** vibration.
   - **iPhone:** the system haptic, only if iOS allows it for web pages (see limitations).
     Press **Advanced → Feedback → Vibration → Test vibration** to find out.
   - **Click sound** (optional, off by default): an audible tick at each fret, for devices
     with no vibration (iPad). Choose *Advanced → Feedback → Audio cues → Click at frets*.
7. **Pitch bend** (optional, off by default). Hold a finger, then slowly slide it up or down
   to bend the note by up to 2 semitones.

A very soft low tick means a touch wasn't recognised as a finger. Nothing bad happened; just
keep playing.

## Instruments
- **Mandolin:** built-in plucked-string synth (two detuned strings, like a mandolin course).
  It rings and decays naturally.
- **Flute (alto):** the recorded alto-flute samples from the Jaladarangam hardware prototype
  (University of Iowa MIS, free to use; see `samples/flute/PROVENANCE.md`).
  - The note sustains while your finger is down and fades in 50 ms when you lift, as on the
    hardware.
- **Violin:** bowed (arco, mf) recordings from the same University of Iowa library, G3–B6
  (see `samples/violin/PROVENANCE.md`).
  - Each note has a sustain loop, so it plays for as long as your finger is down, and fades
    in 120 ms when you lift.
  - Each note is retuned by its measured intonation (the player was up to half a semitone
    off on a few notes).
- For flute and violin, only the ~20 notes the current raga and tonic need are downloaded.
  The gear menu shows progress.

## Learn a song
Choose **Beginner → Songs** or **Advanced → Practice → Songs**, pick a song and tap
**Start lesson**. Editing and importing songs are available in Advanced.
- The song's swaras run along the top, with the sahitya under them. The current note glows
  gold, and the swaras you have played turn green.
- Under them, the next note and how to play it, for example **Ga · bottom · ring finger**,
  or **Ri (upper) · bottom · middle finger · ↑ left thumb high**. Its finger's place on the
  glass glows, and so does the strip part to hold (it says *held* once your thumb is there).
  A dashed ring shows the note after it.
- The lesson moves on when you play that swara, by tap, slide or jaru. A wrong note flashes
  the ring orange and the lesson waits.
- Buttons on the edge away from the octave strip (the right, for a right hand): ✕ end, ◀ ▶ previous / next line, ♪ listen to the line (it ripples the
  water where each finger goes), ? play the next note.
- A lesson plays in the song's raga. When it ends (or on the next launch, if the app was
  closed mid-lesson) the raga you had before comes back.
- When you start playing, after calibration and when the raga changes, a label shows the raga
  for a few seconds and any swaras it leaves out, for example *Malahari · no Ni: the Ni
  finger plays Sa'*.
- Fingers: bottom half Sa Ri Ga Ma, top half Pa Da Ni Sa', index → little. Upper Sa is the
  top little finger. Other upper notes are the same finger with the thumb on the strip's upper
  part; lower notes (such as lower Da) with the thumb on its lower part.
- Advanced → Practice → Lessons includes *Octave must match* (off: a note in the wrong octave still counts, so the
  octaves can come later), *Listen speed* (counts per minute).
- Songs included (public-domain compositions; notation sources in
  [docs/SONGS.md](docs/SONGS.md)):
  - **Sri Gananatha (Lambodara)**: Malahari geetham, Purandara Dasa.
  - **Ninnukori**: Mohanam Adi tala varnam, Ramnad Srinivasa Iyengar.
- **Add a song…**: paste notation, for example copied from a shivkumar.org page. Swara lines
  are read, the sahitya under them is matched, and meanings are skipped. Saved on this device
  only. This is how to add **Tatvamariya Tarama** (see docs/SONGS.md for why it is not
  built in).
- **Edit a copy**: opens a song as text with its octave marks (`S'` upper, `.D` lower) so you
  can correct it.

### How a raga goes (personal trial, iPhone app built in Xcode only)
- Advanced → Practice → Songs → **How this raga goes (Raga Surabhi)**, for the raga you are in.
- The iPhone app downloads that raga's *Signature* clip from its ragasurabhi.com page, as Safari
  would when you open the page. The phone reads the sung swaras and saves them as a lesson, one
  line per phrase: **★ Desh: signature (Raga Surabhi)**. Nothing is uploaded, and the clip is
  not kept.
- In the lesson, ♪ plays the phrase as it was sung, in your sruti: her pitch line with its
  gamakas, and her rise and fall in loudness. The whole phrase is handed to the phone's audio
  system in advance, so it plays exactly on time. The swaras light up and the water ripples on
  their finger places as they come. Then play it yourself, as with any song.
- **Use the violin or the simple tone to hear the gamakas.** They hold one bow through the
  phrase. The mandolin plucks each swara and dies away, so most of a gamaka is lost.
- A lesson saved by version 0.14 still plays, but without her loudness and with a coarser pitch
  line. Tap **How this raga goes** again to decode it afresh; the new lesson replaces it.
- The written swaras are only a rough guide: the held notes, about half of the singing. On the
  site's Arohanam/Avarohanam clips, where the right answer is known, about a quarter of them
  come out wrong, because gamakas blur where one swara ends and the next begins. ♪ is the
  reliable part.
- **Locked to personal use.** Raga Surabhi's recordings are for personal use only. Until the
  project has their permission, this works only in the iPhone app installed from Xcode with a
  free Apple ID (see [ios/README.md](ios/README.md)). It is hidden on the website, and in any
  build signed with a paid developer account, TestFlight or the App Store. Decoded lessons are
  hidden there too. No Raga Surabhi audio or decoded phrases are in this repository.

## Settings

Tap the gear in the upper corner. **How to play** reopens the illustrated guide.
New players start in **Beginner** with mandolin, the octave strip, finger guides,
lower-resolution water and the half-change sound off. Choose **Sound** for instrument,
volume and raga, **Hand** for guides and calibration, or **Songs** for a lesson.

Players with settings saved by a previous version start in **Advanced**. Choose a
category, then a group. For example, **Playing → Slides → Articulation** changes how
a run sounds. Tap the category name to go back. The two modes share your instrument,
volume, raga, hand, song and log preference. Advanced keeps its own gesture, tuning,
feedback, practice and display choices while you try Beginner.

### Advanced

- **Practice → Tempo** sets the beat and notes per beat. Use the − and + buttons,
  enter a number or tap the beat. Faster tempos shorten attacks and glides.
  Violin and flute notes speak within 15% of a note's length instead
  of the recording's slow swell (up to a quarter second on the violin), and slides glide and
  lifted notes fade within the note. The gear opens as soon as you touch it.
- **Instrument → Simple tone (instant: for speed practice):** a plain tone that speaks in 3 ms
  and lasts while the finger is held, with nothing from a recording in the way.
- **Display → Playing surface → Show notes per second:** while you play, a label shows your notes a second, the gap
  between notes, and what tempo that is, with your best. The app itself plays every tap up to
  at least 40 notes a second (tested), so this shows how fast your hand is going.
- **Bowing (violin, flute):** where on the bow each note is played.
  - **Tip:** light and quick. The note starts from the steady middle of the recording, at
    full voice, for fast passages and janta.
  - **Frog:** heavy and thick, with a bite at each stroke.
  - **Whole bow:** the recording's own slower start.
  - **Auto** (default): tip for quick notes, whole bow otherwise.
  - **By touch:** a fingertip plays at the tip, a flat finger at the frog (if your screen
    reports touch size).
- **Practice → Songs and Lessons** hold the song picker and lesson settings above.
- **Sound:** instrument, raga, tonic (default C#), volume, drone on/off, drone sound and its volume.
  - **Raga:** the 133 ragas listed on [ragasurabhi.com](https://ragasurabhi.com/carnatic-music/ragas.html),
    from its arohanam and avarohanam, alphabetically. Type part of a name in *Search ragas* to
    narrow the list (spellings like Thodi / Todi, Hamsadhwani / Hamsadwani both work).
  - A swara the raga leaves out: its finger plays the next swara up (Hamsadwani's Ma finger
    plays Pa).
  - A swara sung in two forms (Desh: Ni3 and Ni2; Bhairavi: Da2 and Da1; also Kapi, Behag,
    Mukhari and 9 more): its finger's place is split. Touch the **upper part** for the higher
    form and the **lower part** for the lower form, by tap or by sliding onto it. A slide past
    the end of a row works the same way: a short S N S swish below Sa plays N3 if the finger
    goes above Sa's height and N2 if it goes below (Desh). Ragas with one Ni are unchanged. The line is
    the middle of where that finger was calibrated, and it moves with your hand, so repeated
    high taps don't drag it up. *Sound → Raga & tuning → Two forms* can also pick the form
    by direction (higher going up, lower coming down).
  - The label when the raga changes says which swaras it leaves out, or has two forms.
  - **Tanpura** (default): a recording of a real tanpura, re-tuned to your Sa.
  - **Soft synth Sa–Pa**: the earlier drone.
- **Playing:**
  - *Jaru* controls the thumb key and glide time.
  - *A slide plays*: the swaras it passes, over both halves (default), or fixed steps
    sideways (v0.5).
  - Sliding a finger: run = each note, hold then slide = jaru (default) / always pluck /
    always glide; slide distance per swara (fixed steps only).
  - *Octave*: other thumb on the edge strip (default), flick a finger up / down, or both.
  - *Where a slide comes to rest*: a new bow / breath on violin and flute (default), a new
    note on every instrument, or keep gliding.
  - *Between swaras, a slide*: glides continuously on violin and flute (default), on every
    instrument, or steps from swara to swara. *Continuous glide: pull toward each swara*
    (default 60%). *New bow as the finger arrives* (on).
  - Octave flick mode (flicks only): *Play, then shift* sounds at once and re-tunes on a
    flick. *Wait for flick* waits up to 250 ms for the gesture.
  - Pitch bend, hand, and Mohanam gaps (the Ma/Ni fingers play the next swara, or stay
    silent).
- **Feedback:** vibration on each note (Android), virtual frets (vibration / click sound), half-change cue, unrecognised-touch tick, cue volume.
- **Display → Water and Breathing**
  - *Water surface* (on): the screen is dark water; every touch makes ripples, and slides
    leave a wake.
  - *Breathing guide* (off): the whole screen's colour comes in, a warm amber, as you
    breathe in, and goes out as you breathe out.
  - *Breathing speed*: 3–12 breaths per minute (default 6).
  - *Breathing colour strength*: 20–100% (default 70%).
  - *Show "breathe in / out"* (on): the words in the middle of the screen.
  - *Full resolution* (on in Advanced): the water is drawn at the screen's full sharpness. Turn it off for
    the lighter, softer surface (see DESIGN.md for the cost of each).
- **Display:**
  - *Eyes-free* (default): dark, a faint line between the halves.
  - *Visual*: soft ripples labelled with the swara; ⌒ marks a jaru.
  - *Show finger guides* marks the lower notes in gold and upper notes in teal.
  - *Dim*: only a faint gear.
- **Playing → Hand setup** lets you recalibrate. **Display → Playing surface** has
  fullscreen for supported browsers. On iPhone use Share → Add to Home Screen.
- **Data → Diagnostics** shows touches, inferred finger, zones, gestures and latency.
- **Data → Play log** controls session export (JSON), clearing data and keeping logs between visits.

## Play data
Every touch is logged **only on this device**: time, position, contact size, inferred
finger, confidence, half, swara, octave, gesture (tap / flick / slide-jaru / thumb-jaru),
bend, raga, instrument, mode and a random session id. Nothing personal is recorded, and
nothing is sent anywhere. Use *Export session* to save it as a JSON file for research.

## Running it

### iPhone app (recommended on iPhone)
See [ios/README.md](ios/README.md): build from a Mac with Xcode and a free Apple ID.

### GitHub Pages (recommended; needed for wake lock and installing)
Settings → Pages → *Deploy from a branch* → pick the branch, folder `/ (root)` → Save.

### Over your home Wi-Fi
```sh
git clone https://github.com/viswavsn81/Jaldarangam.git && cd Jaldarangam
python3 -m http.server 8000
```
Open `http://<your computer's LAN IP>:8000/` on the phone (macOS: `ipconfig getifaddr en0`;
Linux: `hostname -I`; Windows: `ipconfig`).

### Desktop simulation
No calibration is needed (a default hand is used).
- Click = a touch. After clicking, drag up/down = octave flick; drag sideways = slide jaru.
- `A S D F` = Sa Ri Ga Ma (bottom half), `J K L ;` = Pa Da Ni Sa' (top half).
- Hold **Space** = thumb down (jaru key). **Shift** = octave up, **Ctrl** = octave down.

### Tests
```sh
node --test tests/*.test.mjs
```
These cover two-step calibration (left/right hands, thumb by size and by position, 4-finger
mode, wrong half and other failures), classification in both halves, drift adaptation over
50 taps, simultaneous-touch conflicts, rejection, half switching, octave flicks, jaru slide
steps and hysteresis, zone slides, slide landings, the octave strip and lesson fingering, pitch
bend, the raga stepping used by jaru, and the phrase decoder (on a synthetic singer). The logic lives inside
`index.html` between `/*@module …*/` markers, and the tests pull it out.

### Samples
- `samples/flute/`: the hardware prototype's alto-flute files, copied unchanged.
  `tools/prepare_flute.py <path to jaladarangam_hw_proto>` regenerates
  `samples/flute/manifest.json`, which holds each note's pitch, onset and a loudness match.
  The source levels vary by more than 10×, so this is applied at playback.
- `samples/violin/`: made by `tools/prepare_violin.py <folder with the Iowa .aif files>`
  (split, pitch check, sustain loop, loudness match; see its PROVENANCE.md).
- `samples/mandolin/manifest.json`: empty, so the synth is used. List real recordings there
  (`{ "file": "Cs4.wav", "midi": 61 }`) to replace it; each note is pitch-shifted from the
  nearest sample.

## Known limitations
- **Finger inference is position-based.** Browsers don't say which finger touched. The
  instrument guesses from where the touch lands relative to your learned hand. Drift
  correction absorbs slow movement.
- **Thumb jaru key is off by default:** it didn't behave reliably in testing and will be
  debugged. When on, "thumb on the glass" = jaru: if your thumb rests while a note rings, the
  next finger glides instead of plucking.
- **Tanpura re-tuning** uses playback speed, so tonics far from C change the pluck tempo
  slightly (about 6% per semitone; at most 6 semitones away).
- **Tight space on phones.** In landscape each half is short (about 190 px on a phone), and
  the thumb has to fit below the fingers in the bottom half. A tablet is more comfortable.
- **Flute range is G3–G6** (the recorded range). Notes below G3 (the lower octave with Sa =
  C#) are pitch-shifted from G3 and sound thinner.
- **Flute notes last about 3–4 s** even when held; the recordings aren't looped, as on the
  hardware.
- **One hand.** A two-hand tablet mode is a v1 idea.
- **Haptics on Apple devices:** Safari has no Vibration API. On iPhone, virtual frets try
  the haptic iOS 18+ plays when a switch control toggles.
  - **In the first iPhone test it did not fire.** iOS seems to give that haptic only for a
    real tap, not in the middle of a slide.
  - *Test vibration* in the menu checks whether this phone gives it at all.
  - If web haptics are not available, real fret feel on iPhone would need a small native
    app wrapper.
  - iPads have no haptic motor, so the click sound is the only option.
  - Calibration and note vibrations are Android only.
- **Swiping up from the bottom edge (iPhone app).** iOS keeps one system gesture. From v0.6
  (after rebuilding the app in Xcode), the first swipe from an edge goes to the instrument (the home bar then shows faintly), but a
  second swipe right after it opens the app switcher. To lock it completely while playing,
  use **Guided Access** (Settings → Accessibility → Guided Access, then triple-click the side
  button in the app). In Safari (not the app) the first swipe already goes to iOS.
- **iPhone silent switch** can mute web audio. Newer iOS versions may allow playback anyway
  (to verify).
- **Latency readout:** Safari's touch timestamps can't be compared with the page clock, so the
  overlay shows only the audio output latency there.

See [DESIGN.md](DESIGN.md) for the algorithm, parameters, prior art and roadmap.
