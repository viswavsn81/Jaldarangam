# Jaladarangam: design notes

## Identity
**An eyes-free raga instrument where your fingers are the swaras, built to study whether
playing music, even without skill, calms the mind.**

Notes belong to **fingers**, not to places on the screen. The layout follows the hand; the
hand never searches the layout.

## Build history
1. Audio engine + touch-to-sound + latency check. Tested on iPad: base 2.7 ms + output
   11.1 ms; felt instantaneous.
2. Calibration ("hand print") + finger inference with audio cues.
3. Gestures: swipe octave (two modes), gamakam bend.
4. Eyes-free feedback: edge tick, half-change cue, haptics, wake lock, dim mode.
5. Settings UI, PWA manifest, play-data logging, docs.
6. After the first device test (v3):
   - Halves changed from left/right to **top/bottom** (bottom = Sa Ri Ga Ma).
   - **Two-step calibration** (one per half).
   - **Thumb = jaru key**, plus **slide jaru**; the free vertical "gamakam" bend was renamed
     *pitch bend*.
   - **Instruments**: mandolin synth, plus the alto-flute samples from the hardware
     prototype.
7. **v0.1.0** released (frozen copy in `releases/v0.1.0/`). Then v0.2:
   - Half chosen by where the touch lands (fixes Sa Ri Ga Ma on fast moves to the top).
   - Slide phrases (runs plucked, held-then-slid = jaru).
   - iPhone haptic changes and the *Test vibration* button.
8. v0.3:
   - **iPhone app** (`ios/`): WKWebView wrapper with a Taptic Engine bridge.
   - **Tanpura drone** from the player's recording.
   - **Water surface** and **breathing guide**.
   - **Animated opening guide**.
   - **Thumb jaru off by default** (4-finger calibration).
9. v0.4:
   - **Learn a song**: lessons with finger directions. Two songs are built in, and you can
     paste notation for more.
   - **Breathing guide** made clearly visible (warm amber light, rim, words).
10. v0.5:
   - **Sharp water**: WebGL2 shading at the screen's resolution, with a finer simulation
     grid. The cost is measured below.
   - **Breathing** is now a whole-screen colour that comes in and goes out (no disc).
   - **Violin** samples (University of Iowa MIS) with sustain loops.
11. v0.6:
   - **Zone slides:** a slide plays every raga swara it passes, over both halves (Sa up to
     Pa = S R G M P).
   - **Swish phrases** across the halves (N D P → M G), with the arohanam and avarohanam as
     the dictionary.
   - **iPhone app:** the first swipe up from the bottom edge should now go to the instrument,
     not the app switcher (native change; to verify on the phone). Held notes are released
     when the app is paused.
12. v0.7:
   - **Octave strip:** the other thumb holds the left edge (lower part = lower octave, upper
     part = upper octave) instead of flicking a finger, which made fingers stray across the
     middle line. Flicks are still a setting.
13. v0.8:
   - **The strip moves only the half away from Sa:** lower part held, the top half drops
     (P. D. N. S) and the bottom stays S R G M; upper part held, the bottom half rises
     (S' R' G' M') and the top stays P D N S'. So S N. D. P. starts on middle Sa, and S'
     never becomes the Sa above it.
   - **Slide landings:** where a slide comes to rest is a new note (a new bow on the
     violin): P M G R = Pa bowed, Ma Ga glided, Ri bowed again.
14. v0.9:
   - **Bow on arrival:** the new bow is predicted from the finger braking, so it comes as
     the finger reaches the swara, not after it stops, and it skips the recording's slow
     swell.
   - **Fretless glide** on violin and flute: between swaras the pitch follows the finger with
     no steps, and it lands exactly on a raga swara. Fixed a gap (the pitch dropped to
     nothing) in glides that were redirected mid-way.
15. v0.10:
   - **Tempo** (Settings → Tempo: a number, − / +, or tap the beat): the shortest note is one
     beat / notes-in-a-beat. The violin and flute recordings swell in slowly (violin 5–270 ms to
     half level, flute 0–100 ms), and every tap used to play that swell, which made playing feel
     slow. Now a note reaches half level within `attackFrac` (15%) of the shortest note: the
     engine starts the recording that far into its swell (`attackLimit` in `makeVoice`, 12 ms
     fade). Slide glides (`glideFrac` 50%) and the release of a lifted violin / flute note
     (`releaseFrac` 30%) fit inside it too. Default 90 / min, 2 a beat: 333 ms notes, attack
     ≤ 50 ms. At 120 / min, 4 a beat: attack ≤ 19 ms. The mandolin (synth pluck) was already
     instant.
   - **Gear:** a 64 px target (was 40 px) with a visible ring, opening on touch-down: a click
     needs the finger to lift without sliding, which often failed on a phone.
   - **Bowing** (`audio.bowing`, violin and flute). The start of a recording is the bow (or
     breath) starting, and its steady middle is the bow already moving. The violin takes
     150–300 ms to reach full voice, so with only the swell skipped to half level, fast notes
     and janta never reached full volume. Tip and frog notes start in the steady middle
     (`steadyAt`: from the 85% point or the loop start, at a random place within 0.4 s so
     repeats are not identical copies) and shape their own bow change:
     - **Tip:** rises from silence to full voice in about 15 ms, with a thinner tone (low shelf
       −3 dB at 300 Hz, high shelf −2 dB at 4.5 kHz).
     - **Frog:** a bite (×1.6, settling in 30 ms) plus a 2.4 kHz burst of bow-hair noise, then
       a thicker tone (+3 dB at 250 Hz, +2 dB above 3 kHz). About 3 dB louder than tip.
     - **Whole bow:** the recording's own start, its swell limited by the tempo (v0.10).
     - **Auto** (default): tip when the note comes within 2 shortest notes of the previous one,
       otherwise whole bow. **By touch:** contact size / the calibrated finger size ≥ 1.25 = frog,
       ≤ 0.85 = tip, else auto. It needs a screen that reports touch size, and falls back to auto.
     - Slide landings keep their own bow change (v0.9).
     - Measured in the browser (janta S S R R G G M M, 120 / min, 4 a beat): tip notes reach
       full voice in about 15 ms and play about 2 dB louder than the whole-bow start.

16. v0.11: **All 133 ragas listed on ragasurabhi.com.**
   - `Music.SURABHI` holds name, melakarta, parent, arohanam, avarohanam and other spellings,
     as listed on the site's raga pages (fetched December 2026). Five pages give no scale
     (Kurinji, Nadanamakriya, Punnagavarali, Senjurutti, Yamuna Kalyani are sung below Sa).
     Those carry the standard scale, marked `source: 'standard scale'`.
   - `fromScale` builds each raga:
     - A swara in neither line is null, and `missingSlot` decides what its finger plays.
     - A swara in only one line is skipped by straight runs the other way (`aroSkip` /
       `avaroSkip`).
     - A swara in two forms (14 ragas, e.g. Bhairavi D2 / D1) keeps the arohanam form, with
       `.down` holding the avarohanam form. `resolveSlot(…, dir)`, `scale(…, dir)` and
       `stepSwara` use it. Zone slides pass their direction, and the continuous glide's
       anchors follow the finger's direction. A tap uses the descending form when it is below
       the last note played.
     - Lessons accept either form (`n.altSemi`).
     - Vakra turns within a line are read as sets, as before. The seven hand-written ragas
       keep their keys (songs use them) and their vakra notes.
   - `guessRaga` matches any raga by its name or other spellings, longest first, so "Mohana
     Kalyani" is not taken for Mohanam.
   - The raga picker is sorted, with a *Find a raga* box (loose spelling; a single match is
     selected).

17. v0.12:
   - **Simple tone** instrument (`synth: 'tone'`): a sine with 35% 2nd and 15% 3rd harmonic, so
     a phone speaker plays it. One period is exactly 100 samples, looped, so the loop is
     seamless and its pitch is the playback rate (glides and the continuous slide work as on
     the violin). 3 ms attack, 25 ms release.
   - **Speed readout** (`ui.showSpeed`): taps less than 600 ms apart are one run. Over the
     last 8 taps of a run it shows notes a second, the gap and the matching tempo.
   - **Speed check** (browser, taps fired at exact times): tone, violin and mandolin played
     16 of 16 taps at 10, 16.7, 25 and 40 notes a second, both alternating fingers and janta
     on one finger, each on the right swara. That test counts note triggers for centered
     taps. The later [live replay](experiments/README.md#3i-fast-taps-slides-and-lifts)
     covers overlapping touches, slides and audio scheduling separately.

18. v0.13: **Two forms of one swara, by the upper / lower part of its finger's place**
    (`music.twoForms: 'split'`, default). The direction rule (v0.11) did not fit songs, e.g.
    Desh, where N3 and N2 do not follow arohanam / avarohanam.
   - `formAt(half, finger, y)`: above the line → the higher form, below → the lower.
   - The line is the mean height of the half's other three zones plus this finger's offset
     from them as calibrated (`splitRef`, set in `rebuildModel`). The finger's own zone adapts
     toward each touch, so its own centre would follow repeated high taps up; the other
     fingers move with the whole hand.
   - Slides (`slotFormDir`): arriving on that swara, the finger's height picks the form. On
     its own finger place (slots 0–7, in the row the finger is in) the split is as for a tap.
     Past the end of a row (the Ni below Sa, slot −1) or in the other row, it is above or below
     the nearest finger place of the row the finger is in. So in Desh, S N S played below Sa
     gives N2 and above gives N3. The continuous glide's anchors (violin, flute) use the same
     choice, so the glided pitch goes to N3 (−1) or N2 (−2). Tested on mandolin and violin;
     Mayamalavagowla (one Ni) is unchanged.
   - Tested in the browser: Desh Ni gives N3 / N2 above / below, and still N2 after 8 high taps
     in a row. A slide Pa → Ni ends on N3 high, N2 low. Bhairavi Da gives D2 / D1.

19. v0.14: **How a raga goes: a Raga Surabhi Signature clip, decoded on the phone**
    (personal trial; locked, see below).
   - Raga Surabhi has, per raga, *Arohanam Avarohanam*, *Signature*, a Carnatic song and a film
     song clip; there is no alapana. The Signature clip (about 65 s, a singer over a tanpura) is
     the closest to "how the raga goes". Its URL is
     `ragasurabhi.com/carnatic-music-mp3/raga-<name, lower case, spaces as _>-signature.mp3`
     (`Music.RAGAS[k].surabhi` is the page name). It holds for 132 of the 133 pages;
     Kharaharapriya's file is `karaharapriya`.
   - **Phrase** (pure module, `tests/phrase.test.mjs`):
     - `track`: YIN pitch (about 11 kHz, 46 ms window, 10 ms hop). A dip at half the period
       wins when it is clearly periodic (d < 0.2); on the real clips this gave the fewest
       octave slips.
     - `tonic`: Sa from a 5-cent histogram of all the pitch, scored 2·Sa + Pa + the raga's
       swaras. The octave is chosen so the singing sits from just below Sa to about Ni.
     - `transcribe`: phrases split at 350 ms of silence. Steady stretches (under 8 cents per
       10 ms, 70 ms or longer) snap to the nearest raga swara within 60 cents. Either form of
       a two-form swara is allowed. A brief octave jump that the voice around it does not
       follow is folded back. The pitch line is kept every 25 ms.
     - On Desh, Mohanam and Bhairavi: 10–12 phrases, about 65 held swaras, Sa 197 Hz, off by
       7–29 cents on average, in under a second in a browser.
   - The lesson stores, per line, the notation and the pitch line (`pitch: {step, c, on}`).
     In v0.14 ♪ played the pitch line on one voice: noteOn, then `setPitch` every point from a
     main-thread timer, stopping after 100 ms of silence. v0.15 replaced this (below).
   - **Lock.** Raga Surabhi's audio is for personal use. The app (`PlayerViewController`)
     sets `JDG_NATIVE.personalBuild` only when its embedded provisioning profile allows
     debugging (`get-task-allow`) and lasts at most 8 days. That is a free Apple ID's 7-day
     profile, installed from Xcode; the simulator also counts. Paid-account, TestFlight and
     App Store builds return false.
     - Only then does the app answer `{kind: 'clip', url}`, for https ragasurabhi.com
       `/carnatic-music-mp3/*.mp3` only. It downloads with an ephemeral session (no disk
       cache) and hands the bytes to `window.JDG_onClip`.
     - The page shows the button, and the decoded lessons (`signature: true`), only when
       `Feedback.personal` is set.
     - Nothing from Raga Surabhi is in the repository or on GitHub Pages.
   - Tested in the browser with a stand-in for the app: the button is hidden on the website and
     in a non-personal app. In the personal app, Desh, Mohanam and Bhairavi decode and save as
     lessons, ♪ follows the sung pitch, and stopping silences the violin. A raga whose clip
     fails says so.

20. v0.15: **♪ follows her pitch and her loudness** (the personal Raga Surabhi lessons only).
   - **The problem.** The user heard the v0.14 ♪ not following her movement well. It sent a new
     pitch from a main-thread timer every 25 ms (really 30 ms: 25 rounded to whole 10 ms
     frames), at one volume, and held each swara about 100 ms into her pauses.
   - **How ♪ plays now** (`Phrase.segments`, `AudioEngine.playCurve`):
     - The whole line is handed to the audio system before it starts (150 ms ahead), as
       `setValueCurveAtTime` curves on the sample's playbackRate and on a gain. Nothing on the
       page (drawing, timers, a slow phone) can delay or smear it.
     - Each bow is one curve. A gap in her pitch line shorter than 100 ms is drawn straight
       across (same bow); a longer one ends the bow, and the next starts where she starts again.
       Plucked instruments pluck again where each swara starts. A sustained sample starts in its
       steady middle, because her own swell is in the gain curve.
     - Gain follows her loudness. Each pitch point keeps her level (dB, relative to the
       90th percentile of her voiced frames); playback compresses it by 0.8 and clamps it to
       −30..+6 dB.
     - The track marks and ripples are timed from the audio clock (`h.at + k·step`).
   - **Decoder changes** (`Phrase`):
     - The pitch line is kept at every 10 ms frame (`contourMs: 10`), so fast gamakas stay sharp.
     - **Weak guesses** (`yinWeak: 0.4`, `weakCents: 120`). YIN often finds no clear dip in a
       fast gamaka or breathy note. It used to give no pitch there, so ♪ fell silent: on Thodi,
       12.9 s of her singing. Now the deepest dip counts if it is under 0.4 and carries on (within
       120 cents per 10 ms, spreading both ways) from a sure pitch next to it. That left 3.2 s of
       gaps. 83–89% of the guesses are within 50 cents of CREPE.
       - Weak frames feed the pitch line only. Sa, the octave fold, the phrase splits and the
         held swaras use sure frames only, so the notation stays as it was.
     - The pitch line has its own gate, −25 dB (`lineGateDb`), so her soft swell and fade are
       played. The swaras keep −22.
     - Phrases still split where the sure voice (−22 dB) pauses for 350 ms, as in v0.14. Each
       line's pitch then reaches out over the softer singing touching its ends, never past
       halfway to the next line. (Splitting on the −25 dB line first merged three pairs of
       Thodi lines: soft sound in a pause, some of it the tanpura, joined them.)
     - A "phrase" that never reaches −14 dB (`phraseMinDb`) is the tanpura heard in a pause, and
       is dropped. Her phrases peak between −5 and +4 dB. On Thodi two one-swara "P'" lines
       were the tanpura, one with pitch hopping between 7 and 1916 cents. Thodi now has 12
       lines (was 14), the other 12 exactly as before; Desh and Shankarabharanam are unchanged.
     - Lessons decoded with v0.14 still play (no levels, 25 ms points). Decoding again replaces
       them.
   - **How it was measured** (in Chromium, scratch scripts, not in the repository):
     - A Raga Surabhi clip's Signature lesson is decoded in the page. Each line plays with ♪,
       and an AudioWorklet records everything that goes to the speakers, on the audio thread.
     - The recording's pitch (YIN) is compared, frame by frame, with her pitch from full CREPE
       (truth: confidence ≥ 0.5 and within 25 dB of her loud singing). The best lag per line is
       searched from −150 to +400 ms.
     - The test ran on Desh, Thodi and Shankarabharanam. The phone was imitated by throttling
       the CPU four times (Chrome DevTools).
     - The clips and every number derived from them stayed in the scratchpad and were deleted.
   - **Results** (cents from her pitch, over the frames where both sound):

     | ♪ | instrument | within 25 c | within 50 c | median | covers her singing | loudness r |
     |---|---|---|---|---|---|---|
     | v0.14 | simple tone | 84.4% | 91.2% | 6 c | 94% | 0.14 |
     | v0.14 | simple tone, CPU 4× slower | 83.8% | 91.2% | 6 c | 94% | 0.14 |
     | v0.14 | violin | 83.9% | 91.0% | 7 c | 92% | 0.20 |
     | v0.14 | violin, CPU 4× slower | 83.3% | 90.8% | 7 c | 92% | 0.21 |
     | v0.14 | mandolin | 82.8% | 88.7% | 6 c | 79% | −0.04 |
     | v0.15 | simple tone | 91.0% | 95.0% | 4 c | 94% | 0.97 |
     | v0.15 | simple tone, CPU 4× slower | 90.9% | 95.0% | 4 c | 94% | 0.98 |
     | v0.15 | violin | 90.3% | 94.9% | 6 c | 94% | 0.97 |
     | v0.15 | violin, CPU 4× slower | 90.0% | 94.8% | 6 c | 94% | 0.97 |
     | v0.15 | mandolin | 91.1% | 94.6% | 4 c | 78% | 0.28 |

     - The loudness r is the correlation between the app's level and hers, per frame.
     - By her pitch speed: when she moves faster than 20 cents per 10 ms (about 12% of the
       time, the gamakas), v0.14 was within 50 cents 68–70% of the time; v0.15 is within 50
       cents 89–90% of the time, on all three instruments. Slower movement was 91–97% and is
       now 95–98%.
     - Delay: the median line lag was 0 ms for both. With the simple tone, v0.14's lines ranged
       from 10 ms early to 190 ms late; v0.15's from on time to 10 ms late. With the CPU 4×
       slower, v0.15's lines start 10–40 ms after the tap: the page takes longer to answer
       it. Within a line nothing can drift, since the whole line is scheduled.
     - Sound while she is silent (simple tone, about 172 s played): v0.14 3.9 s, nearly all of
       it loud (held over into her pauses); v0.15 4.3 s, of which 1.9 s loud. The rest is her
       soft fade, which ♪ now follows down.
     - The 4× CPU throttle did not make v0.14 worse in this test, so the timer is not proven to
       be what the user heard on the phone. The difference measured is the 10 ms line, the
       held-over silences and the loudness.
     - The mandolin covers less of her singing because a plucked note dies away, and its level
       follows the pluck's decay more than her loudness (r 0.28). It no longer rings on into
       her pauses: 2.7 s of sound while she is silent, was 13.2 s. The violin and the simple
       tone show the gamakas best.
   - Tested in the browser with a stand-in for the app: the button is still hidden on the
     website and in a non-personal app. Desh, Thodi and Shankarabharanam decode in 1–2 s. The
     swaras light up in time, and stopping ♪ silences the mandolin, violin and simple tone.
   - **CREPE (DDSP's pitch tracker) was tried for the swaras.** The question was whether a
     better pitch tracker would make the written swaras right.
     - A numpy CREPE (marl/crepe weights) was tested on 16 Arohanam / Avarohanam clips, whose
       swaras are known.
     - Wrong swaras: YIN 27.7%, CREPE tiny 26.2%, CREPE full 25.4% (CREPE with a loudness
       gate). YIN and full CREPE agree on 98–99% of her voiced frames.
     - An HMM over swaras, and swara profiles learned from the clips, were no better (about
       28%).
     - So the trackers hear the same pitch. The written swaras are wrong because a gamaka's held
       pitch is often not the swara's own: the voice swings through and past it. That needs a
       model of each raga's gamakas, not a better tracker, so YIN stays (fast, no model to
       ship).
     - The written swaras are a rough guide; ♪ is the reliable part.

## Code structure
`index.html` holds every section in order: CONFIG → MUSIC → SONGS → INFERENCE → GESTURES → PHRASE → AUDIO →
FEEDBACK → LOGGING → INPUT → UI → APP. The pure sections (music, songs, inference, gestures) are
fenced by `/*@module name*/ … /*@end name*/`. `tests/load-module.mjs` extracts them and
evaluates them in Node, so the app stays one file with no build step and the logic is still
unit-tested. To split into a repo later, each fenced block becomes an ES module as is.

---

## Finger-inference algorithm

There is no hardware finger ID on phones, so the finger is inferred from **where a touch
lands relative to the hand**, not relative to the screen.

### Model
The landscape screen is split at mid-height. The **bottom** half (nearer the player) is
`lower` = Sa Ri Ga Ma; the **top** half is `upper` = Pa Da Ni Sa'. For each half the model
stores the expected
screen position ("zone") of `index`, `middle`, `ring`, `little` and `thumb`, plus:
`spacing` (mean distance between adjacent fingers at calibration), `maxDist = 1.5 × spacing`,
`fingerRadius` (median contact radius, if the device reports it), `handedness` and
`currentHalf`.

### 1. Calibration ("hand print"), two steps
The player rests the hand on the **bottom** half (step 1), then on the **top** half (step 2).
Each time, all five fingers rest relaxed and hold still for 1 s; moving more than 30 px
restarts the hold.
- With *Thumb = jaru key* off, four fingers are enough. Then the thumb has no zone and is
  never recognised.
- Touches on the wrong half get a soft fail tone and "rest your hand on the bottom/top half".
- Touches still resting from step 1 are ignored until lifted.
- Step 2 reuses the handedness found in step 1.
- Calibrating each half separately captures the different hand posture of a near and a far
  reach, which one mirrored shape could not.
- **Thumb:** if every touch reports a contact size and the largest is ≥ 1.4× the median of
  the others, that touch is the thumb (`thumbBy: 'size'`). Otherwise the thumb is the
  lowest touch on screen (`thumbBy: 'position'`). An iPad reported thumb r=42 and fingers
  r=21, so size works there.
- **Handedness** is detected from the side the thumb is on and overrides the setting
  (`autoHandedness`). This is simpler eyes-free than asking.
- **Fingers:** the other four are sorted along the hand. For a right hand, index is
  leftmost; for a left hand, index is rightmost.
- **Stored:** each finger's (and the thumb's) **offset from the centroid of the four
  fingers**, so the same shape can be placed anywhere.
- **Fails** (soft low tone + on-screen message, lift to retry) if:
  - fewer than the needed touches are held still for 1.8 s;
  - there are too many touches;
  - the hand is lifted before the hold completes;
  - the hand is on the wrong half;
  - mean spacing is < 22 px (bunched);
  - the index-to-little span is > 0.9 × the screen width.
- **Eyes-free:** each touch plays a soft rising tone (Sa Ri Ga Pa Da), an octave higher in
  step 2.
  - Step 1 success plays a two-note chime.
  - Step 2 success plays a fuller Sa-Ga-Pa-Sa' chord and, on Android, vibrates.
- The two shapes are saved in `localStorage` (`jdg.shapes.v2`), so calibration happens once
  and again on **Recalibrate**. They are reused only if the screen size is within 15% of the
  calibrated one, and, when the thumb jaru is on, only if a thumb was recorded.

### 2. Hand anchor per half
Each half's zones start at the shape and position measured for that half. Without a
calibration (desktop, or first boot on a mouse), a default hand is centered at 72% / 26% of
the screen height.

### 3. Classifying touches
For each `touchstart` batch:
1. **Thumb first** (only halves with a calibrated thumb zone): a touch with clearly
   thumb-sized contact near a thumb zone, or nearer a thumb zone than any finger zone of
   **either** half. The current half is preferred. Checking the thumb before the screen side
   matters because a top-half hand's thumb can rest below the middle line. The thumb plays
   nothing; it is the jaru key (below).
2. **Choose each touch's half: by where it lands.**
   - A touch farther than a thin band (0.3 × spacing, ≥ 16 px) from the middle line belongs
     to the screen half it is in, whatever is held.
   - *v0.1.0 bug:* there, a finger still resting locked the whole hand to its half. In fast
     playing the previous finger lifts a moment after the next lands, so a top-half touch
     was read as a bottom finger (Sa Ri Ga Ma instead of Pa Da Ni Sa'), or dropped. Each
     wrong read also dragged the bottom zones upward, making the next one likelier.
   - Only touches inside the band use the hand's context:
     - a resting finger/thumb keeps the hand in its half (**lock**);
     - else, for ≥ 3 fresh touches (a hand landing), fit the whole shape to each half with
       one translation (`fitChord`);
     - else, the nearer zones, with hysteresis (switching away from the current half needs a
       25% better fit).
   - One batch may hold touches of both halves. Each half is assigned separately, and a
     finger held in one half does not block the same finger in the other.
   - Drift correction can never carry a half's finger zones across the middle line
     (`keepOnSide`).
3. **Fingers:** an order-preserving assignment (dynamic programming) of touches to the
   fingers not already held. Touches sorted along the hand map to fingers in index→little
   order, minimizing total distance. A touch farther than `maxDist` from every zone stays
   **unknown**: soft edge tick, logged.
4. **Chord snap:** when ≥ 3 fresh touches arrive in one event, the half's zones are first
   translated by the best-fit shift (≤ 2.5 × spacing). In practice, fingers usually land a
   few ms apart in separate events. Then the first finger is classified alone and the rest
   are locked to that half, so the snap is an extra, not something the algorithm relies on.

### 4. Drift correction
After each classified touch, that zone moves `alpha = 0.2` of the way to the touch, and every
other zone of that half (including the thumb) moves `anchorAlpha = 0.1` of the same vector.
So the layout follows a drifting hand. In tests the model followed a hand drifting 3 px per
tap for 50 taps with no misclassification. With `anchorAlpha = 0.05` that test failed (the
model lagged ~34 px, more than half a finger spacing), which is why 0.1 was chosen.

### 5. Simultaneous touches
Rule: touches that claim the same finger are resolved by left-to-right order. This falls out
of the order-preserving assignment: of two touches both nearest "middle", the left one gets
the lower finger.

### 6. Identity tracking
Each touch keeps its classification for its whole life, keyed by `Touch.identifier` (or
`pointerId` for mouse/pen). A held finger cannot be claimed by a new touch. Voices are keyed
by finger, so re-striking a finger replaces only that finger's note.

### Parameters (all in `CONFIG.inference` / `CONFIG.gestures`)
| Parameter | Default | Meaning |
|---|---|---|
| `calibrationHoldMs` | 1000 | Hold time for the hand print |
| `calibrationStillPx` | 30 | Movement that restarts the hold |
| `calibrationStallMs` | 1800 | Fewer than 5 held this long → retry cue |
| `thumbRadiusRatio` | 1.4 | Thumb-by-size threshold |
| `maxSpanOfWidth` | 0.9 | Max index-to-little span, × screen width |
| `maxDistFactor` | 1.5 | Reject beyond this × spacing |
| `alpha` / `anchorAlpha` | 0.2 / 0.1 | Drift EMA for struck finger / rest of hand |
| `halfSwitchMargin` | 0.25 | Hysteresis for changing halves |
| `chordMinTouches` | 3 | Fresh touches in one event that trigger a snap |
| `swipeThresholdPx` / `swipeWindowMs` | 25 / 250 | Octave swipe |
| `swipeVerticality` | 1.2 | \|dy\| ≥ 1.2 × \|dx\| |
| `crossfadeMs` | 30 | Octave crossfade |
| `jaruStepFactor` / `jaruMinStepPx` | 0.5 / 24 | Slide distance per jaru step: 0.5 × finger spacing, at least 24 px |
| `jaruHysteresis` | 0.15 | Fraction of a step: enter at 0.85 step, leave below 0.7 |
| `jaruMaxSteps` | 7 | Furthest slide, in swaras (an octave) |
| `runGapMs` | 400 | A slide step this soon after the previous note is part of a run (plucked) |
| `minGlideMs` / `slidePluckVelocity` | 25 / 0.75 | Fastest glide; softness of run re-plucks |
| `dividerBandFactor` / `dividerBandMinPx` | 0.3 / 16 | Band around the middle line where the hand's context decides the half |
| `jaruGlideMs` | 200 | Glide time (slide and thumb), as on the hardware |
| `gamakamRange` / `gamakamPxPerSemitone` | 2 / 28 | Pitch-bend range and sensitivity |
| `oneEuro` | minCutoff 1.5, beta 0.02 | Bend smoothing |

## Gestures
- **Octave strip (v0.7, default, `octaveInput: 'strip'`):** octaves come from the other
  hand's thumb, not from flicking a finger. Flicking toward the other half made fingers
  stray across the middle line and trigger wrong notes.
  - `Gestures.octaveStrip` places a band on the edge away from the playing hand (left for a
    right hand): 12% of the width, 44–110 px, shrunk to stay 0.7 × finger spacing clear of
    the nearest zone. It is split at the middle line: upper part = +1, lower part = −1
    (`octaveAt`).
  - Strip touches are taken out before finger classification, so they never become fingers,
    unknown touches or drift. The octave is the most recently pressed part still held,
    clamped to `music.octaves`. A thumb sliding across the middle line switches.
  - **Which half moves (v0.8, `Gestures.stripOctave(half, sign)`):** only the half away
    from Sa. Lower part held: top half −1 (P. D. N. S), bottom half 0 (S R G M). Upper part
    held: bottom half +1 (S' R' G' M'), top half 0 (P D N S'). The held octave meets the
    middle one at Sa, so phrases that cross Sa (S N. D. P., N. S R G, S' R' G', N S' R') need
    no thumb change. The v0.7 rule shifted every finger, which made bottom Sa the lower Sa
    and top Sa' the Sa above it. Lower R G M and upper P D N are reachable only by sliding.
  - A finger takes its octave when it lands (`entry.octBase`). It is used by taps, both
    slide kinds and, with *Both*, as the base a flick adds to. A zone slide keeps that
    octave for its whole walk, so it stays melodic (lower Ni slid down the top row plays
    N. D. P., and on down into M. G.). Ringing notes are not re-tuned.
  - Lessons with the strip use `Songs.fingering(letter, octave, true)` (via `fingerFor`):
    which half and finger, and which part to hold. Every note of the built-in songs can be
    tapped this way (tested).
  - Flicks are off (`octaveFlick: false`), so nothing waits for one: notes sound at once
    even in *wait-for-gesture* mode, and a move toward the other half is a climb from the
    first step.
  - Feedback: a firm haptic tick (the marker-fret tick) when the thumb lands on a part, a
    faint edge line, ↑/↓ 8va labels, and a soft glow on the part held.
  - The lesson says "left thumb high/low" (`Songs.octaveWords`) and lights the strip part
    to hold.
  - The gear and the lesson buttons move to the opposite edge (`body.strip-left` /
    `strip-right`) so they never cover the strip.
- **Octave swipe** (`octaveInput: 'flick'` or `'both'`): a vertical move of ≥ 25 px within 250 ms of touch-down (and mostly
  vertical). Up (away from the player) = one octave up; down = one octave down.
  - `immediate-then-shift` (default): plays at once. On a swipe, the note crossfades
    (30 ms) to the new octave, **entering the new note at the same point of its decay**, so
    it sounds like the same string re-tuned, not a second pluck.
  - `wait-for-gesture`: silent until a swipe, the end of the 250 ms window, or lift. This
    trades latency for a single clean note; compare by feel.
- **Zone slides (v0.6, default, `slideMap: 'zones'`):** a sliding finger plays the raga
  swaras of the places it passes, over both halves (`Gestures.fieldAt`, tests in
  `tests/zones.test.mjs`).
  - **The swara field:** both hand prints are two rows of keys. A point maps to a slot
    coordinate *s*: lower Sa 0, Ri 1, Ga 2, Ma 3, upper Pa 4, Da 5, Ni 6, Sa' 7.
    - Along a row, *s* interpolates between the zone centres. Past the ends it runs on at
      the row's spacing (left of Sa = −1 = lower Ni).
    - Between the rows it blends the two rows by height:
      *s* = (1 − w)·row_lower(x) + w·(4 + row_upper(x)), with w 0 at the lower row and 1 at
      the upper.
      - So straight up from Sa walks 0 → 4 (S R G M P).
      - A straight diagonal from Pa (top, left) to Ma (bottom, right) goes 4 → 3 with
        nothing in between, because the blend is linear in both directions. That is what
        makes swishes across the halves work.
    - A band of 10% of the row gap next to each row ignores up/down wobble.
    - The touched swara is exactly where the finger landed: *s* is offset so the start =
      the finger's slot.
  - **Steps:** a slot is entered at ±(0.5 + 0.15) from the current one (hysteresis). Every
    slot crossed is a step, so a jump fills in all the swaras between.
  - **Raga as dictionary (`Music.directionSlots`):**
    - Going up, a passed slot sounds if it is in the arohanam; going down, the avarohanam.
      Vakra turns can't be a straight run, so a swara touched only in a turn is left out of
      that direction (`aroSkip`/`avaroSkip`): Malahari's Ga on the way up, Ritigowla's Pa.
    - A swara the raga uses only the other way sounds if the finger **turns back on it**
      after getting within 0.25 of its place (corner), or **rests** there (stopped ≥ 140 ms,
      by timer). This is the swipe keyboard's corner/dwell rule.
    - Swaras the raga omits never sound. The note still sounding is not replayed.
  - **Timing:** separate moves keep their own rhythm. Multiple discrete steps in a single
    move (a fast swish or climb catch-up) play in order 22 ms apart. A normal lift during
    fill gives the plucked destination priority over pending middle steps. A confirmed
    slide also checks the last position delivered on lift. Cancellation discards the queue.
    Continuous glides follow the current position directly, including a multi-slot jump.
  - **Octave flick vs climb:**
    - A vertical flick **away** from the other half is an octave flick at once.
    - A flick **toward** it waits. Past 40% of the way to the other row (≈ 80 px on a phone)
      it is a climb, and the swaras so far play quickly. If the finger stops (< 0.15 px/ms,
      or no move for 60 ms) or lifts first, it is an octave flick.
    - A climb has no time limit, so a slow move up from Sa still walks to Pa.
    - In *play, then shift* mode the first note has already sounded, so only the octave
      shift waits.
  - With pitch bend on, vertical moves bend; climbing to the other half is off.
  - Run or jaru, frets, logging and the lesson work as for the fixed-step slide below.
    Steps are logged with their slot and why they sounded (pass / corner / dwell).
- **Slide landing (v0.8–0.9):** where a slide comes to rest is its own note: a new bow on
  the violin, a new breath on the flute (P M G R = Pa bowed, Ma Ga glided, Ri bowed).
  - **Where the delay came from** (v0.8, "S N D P: the P comes after a delay"). Three parts
    after the finger reached Pa: it was still braking for 50–100 ms; the stop took 30–70 ms
    to detect; and the new bow's recording took 30–200 ms to swell to half level, while the
    glided note was cut in 12 ms (a dip).
  - **1. Predict the stop** (`predictLand`, `landPredict`, default on). A finger reaching
    for a place brakes smoothly, so while it decelerates, its stop is about v²/2|a| ahead
    (`fitPath`: a least-squares quadratic over the last `predictWindowMs`, 60 ms, of
    samples). For a minimum-jerk movement this is close over the last part and too far
    earlier, so the prediction only ever waits. It lands when all of these hold:
    - the finger itself (distance travelled on the glass) is braking, below
      `predictPeakFrac` (0.8) of the stroke's top speed, to stop within `predictReach`
      (0.45) × finger spacing;
    - it is heading straight (under `predictMaxTurnDeg`, 30°, between the two halves of the
      window). At a corner the heading swings, and chords between samples cut the corner,
      which looks like braking;
    - the stop in slots is on the swara just reached (`reach` ≤ 0.45 of a step past its
      place).
    - Only for a swara just reached by the slide (`landZone`). Simulated minimum-jerk
      swishes S → P. (three places): the bow comes as the finger reaches Pa's place, 40 ms
      (200 ms swish) to 180 ms (700 ms swish) before it stops, at 8 and 16 ms per event. A
      smooth stroke through a sharp corner (P down to M, back to R) is not predicted at the
      corner (tested).
    - **Turns:** braking to reverse (P D P) looks exactly like braking to stop until the
      finger turns back, so with prediction a turn gets a bow change. That is the cost of
      not waiting. With *New bow as the finger arrives* off, turns are never landings and
      the bow waits for the stop.
  - **2. Stop detection** (fallback, and the only way with prediction off): `still`, where
    and when the finger last moved more than `landStillPx` (2 px), and `anc`, the same for
    `landRadiusPx` (8 px). It lands when the finger has stopped dead for `landQuickMs`
    (30 ms), or rested with a little wobble for `landMs` (60 ms). `Gestures.update` checks
    this on each move. With no move events (a still finger sends none), `Gestures.resolve`
    checks it from an App timer and waits `landIdleMs` (60 ms), so late frames are not
    taken for a stop. A turn that brakes and reverses within ~40 ms never lands this way.
  - **3. A crisp bow change:** `AudioEngine.swellOf` measures, once per loaded bowed/blown
    sample, the time to half its sustained level (RMS, 5 ms windows). A landing bow
    (`noteOn(..., {crisp: true, handoverMs})`) starts there with a 12 ms fade-in, and the
    glided voice fades out over `landHandoverMs` (60 ms) under it. A tapped note keeps the
    full natural attack.
  - A skipped swara that a landing rests on sounds there (`landNow` → `dwell`, `land: true`
    on the zone event), not twice.
  - `CONFIG.gestures.landNote`: `'sustained'` (violin, flute; default), `'all'` (mandolin
    too), `'off'`.
- **Continuous (fretless) glide (v0.9, `slidePitch: 'sustained'`, violin and flute):**
  between swaras the pitch follows the finger with no steps, and it lands exactly on a raga
  swara.
  - Before, a slide stepped: each swara reached started a 25–200 ms glide to that swara, then
    held it until the next one (a staircase with rounded corners: "minor breaks").
  - `Gestures.fieldPitch(s, anchors, magnet)`: the place on the field (slots, as for zone
    slides) → pitch. Anchors are the raga's swaras at their places, in the finger's octave.
    Between two neighbours the pitch moves from one to the next with no step. `glideMagnet`
    (0–1, default 0.6) makes it linger near each swara's place and move mostly in the gap:
    `(1 − m)·u + m·smoothstep((u − 0.3m)/(1 − 0.6m))`. 0 is a straight fretless line.
    Swaras the raga omits are not anchors (Mohanam Ga → Pa is one glide).
  - The App (`followPitch`) sets the pitch on every move with `AudioEngine.setPitch`: a
    `setTargetAtTime` with `glideSmoothMs` (15 ms) smoothing between touch events. The zone
    walk still runs for the fret ticks, labels, lessons, the log and the landing note. It
    no longer moves the pitch.
  - **Landing on the raga:** with `landAny`, any movement then a stop is a landing. If a new
    swara was reached, it is a new bow (above). Otherwise the pitch settles onto the walk's
    swara over `landSnapMs` (60 ms): a finger that drifts part way toward Ga and stops goes
    back to Ri, in tune.
  - After landing, the pitch holds on the swara (`hold`) while the finger finishes its
    approach (a predicted landing comes before the stop) and until it moves `holdSlackSlots`
    (0.1 of a step) away. Then it starts from the swara and the difference from the field
    fades out by the next swara's place (`corr`), so there is no jump wherever on the place
    the finger rested.
  - A fretless glide can be very slow (a swara a second ≈ 60 px/s), so in this mode only a
    really still finger has stopped: 1.5 px for 50 ms, or 4 px for 120 ms.
  - **Every pitch change of a sounding voice is now a `setTargetAtTime` from the current
    pitch** (`glide` too: 95% there after the glide time). In Chrome, `cancelAndHoldAtTime`
    in the middle of a `setTargetAtTime`, followed by an exponential ramp, dropped the
    playback rate to 0 for the length of the ramp: a gap (found by sampling the rate every
    few ms in a browser run).
  - Browser run (violin, touch moves every 16 ms):
    - S N. D. P. and P M G R swishes: the pitch is continuous (largest change between rate
      samples ~0.5–0.7 semitone in ~13 ms, the speed of the swish). The final swara is
      bowed exactly in tune as the finger arrives, 70–100 ms before it stops.
    - A slow glide Ri → Ga over 0.9 s rises smoothly and is bowed on Ga as it arrives.
    - Stopping a third of the way to Ga settles back on Ri.
  - **How hard is it to play?** Fully fretless (magnet 0) is the hardest: every in-between
    position is heard. There are no physical frets and the eyes are off the glass, so the
    passing pitches are only as good as the finger's placement. A fast phrase blurs into
    one slide instead of distinct swaras; Carnatic violin plays fast phrases as fingered
    notes and keeps slides for gamakas. What keeps it playable:
    - the landing always ends exactly on a raga swara;
    - the magnet holds the pitch near each swara's place, so a swish still says each swara
      and a slightly misplaced stop is nearly in tune before it settles;
    - the fret tick still marks each swara passed;
    - the raga is still the dictionary for the notes the slide lands on and counts.
    - The default (0.6) leans toward "glide between notes" rather than "slide anywhere".
      Turn it up for cleaner phrases; set 0 for a pure fretless glide, or *Steps from swara
      to swara* for the v0.8 sound.
  - Known: the magnet treats every raga swara alike, so Malahari's Ga (skipped going up)
    still lingers a little in an upward glide from Ri to Ma. Making anchors depend on
    direction would jump at every turn.
- **Fixed-step slide (v0.2–0.5, `slideMap: 'steps'`):** while a finger is held, horizontal
  movement (|dx| ≥ |dy| to start) moves its note to a neighbouring **raga swara**. Once a slide has begun it
  follows only the sideways position, so a fast run that wanders up or down keeps going.
  - Right = up one swara, left = down one swara: Ri + right → Ga, Ni + left → Da. For a left
    hand it is mirrored (toward the little finger = up).
  - Each step is 0.5 × finger spacing (≥ 24 px; adjustable), with hysteresis so a wobble at
    the boundary does not flutter. Up to 7 steps (an octave) each way; sliding back returns.
  - **Run or jaru?** (`Gestures.slideArticulation`, setting *Sliding a finger*.) Each step
    carries `stepMs`, the time since the previous note began (touch-down or previous step).
    - `stepMs < runGapMs` (400 ms): the step is part of a **run**, and a plucked instrument
      re-plucks it (velocity 0.75), so P D P M G R from one slide speaks every swara, as on
      a GeoShred-style surface but always snapped to the raga.
    - Longer (a held note, then a slide): a **jaru** glide.
    - Speed alone can't separate the two, since a jaru is a quick slide too. The musical
      difference is whether the note was held first.
    - Sustained instruments always glide (legato).
    - Glide time = clamp(0.5 × stepMs, 25 ms, `jaruGlideMs`), so fast legato keeps up with
      the finger. A new glide starts from the current pitch (`setTargetAtTime`; see the
      continuous glide for why not `cancelAndHoldAtTime`).
    - Tuned in a browser simulation only: a fast phrase by hand is ~170–240 ms per step, and
      a change of direction needs ~1.5 steps of travel because of the hysteresis.
  - Steps follow the raga (`Music.stepSwara`), so Mohanam's Ga + right is Pa, and Sa' + right
    continues into the next octave.
  - A slide started before the octave window closes blocks the octave flick, so a sideways
    slide never changes octave.
  - A jaru glide is an exponential `playbackRate` ramp on the existing voice: no new
    pluck.
- **Thumb jaru** (on by default; mirrors the hardware prototype's gamakam key):
  - While the thumb rests, a finger press does not pluck. Instead the most recently played
    voice, if still ringing, glides over 200 ms to the new finger's swara, **in the octave
    nearest the ringing note** (`Music.nearestOctave`).
  - The voice is handed to the new finger, so lifting or re-striking that finger acts on the
    glided note.
  - If nothing is ringing, the press plucks normally.
  - The thumb also pins the half: while it rests, the hand can't change halves.
- **Virtual frets:** a tick each time a slide passes a note, so pitch can be felt with eyes
  closed.
  - Slide jaru: one tick per swara step, both ways.
  - Pitch bend: one tick per whole semitone (`Gestures.fretsCrossed`). The open position is
    not a fret, so jitter at the start never ticks.
  - Sa and Pa (the achala swaras) are **marker frets**, with a stronger tick (22 ms vs
    10 ms; two ticks on iPhone).
  - Ticks are at least 30 ms apart.
  - Output:
    - Android: `navigator.vibrate`.
    - iPhone: the switch-control trick. An off-screen `<input type=checkbox switch>` stays
      on the page and is toggled through its label, and iOS 18+ plays its light haptic.
      - **Did not fire in the first iPhone test.** The likely cause is that iOS plays it
        only with user activation (a tap/`touchend`), which `touchmove` lacks (**to
        verify**).
      - v0.2 keeps the switch rendered (a `display:none` control may not buzz) and adds
        **Test vibration**, which fires inside a real tap. If that buzzes but slides don't,
        activation is the cause; if neither does, the iOS version doesn't support it.
    - Optional click tone (2.4 kHz; 1.5 kHz on markers), `fretClickSound`, **off by
      default**. It was on by default on Apple devices in v0.2; the player found the clicks
      distracting between notes. The setting was renamed so old saved values reset.
- **Pitch bend** (was "gamakam"; off by default): once the octave window has passed,
  vertical movement of the held finger bends the pitch, ±2 semitones at 28 px/semitone,
  smoothed with a one-euro filter and applied via `playbackRate`. The bend stays where it is
  on lift (the note decays).

## Audio
Web Audio. The context is created at load. Every playable pitch of the current raga is
**pre-rendered** as a Karplus-Strong pluck (two strings ±1.5 cents, like a mandolin's
paired course; soft low-passed excitation; pluck-position comb; T60 ≈ 3.2 s at Sa). This
takes ~60–90 ms for 22 notes, at load and on raga/tonic change. The trigger path is
`touchstart → classify (pure, < 0.1 ms) → createBufferSource().start(0)`, with no timers or
awaits. Other details:
- **Instruments** (`CONFIG.instruments`), chosen in the gear menu:
  - **Mandolin:** the synth above. Real recordings can be listed in
    `samples/mandolin/manifest.json` (empty now).
  - **Flute (alto):** the 37 University of Iowa alto-flute notes (G3–G6, MIDI 55–91) used in
    the Jaladarangam hardware prototype, copied unchanged into `samples/flute/`.
    - `tools/prepare_flute.py` writes `manifest.json` with each file's pitch, onset (−30 dB
      re peak, 5 ms pre-roll; all 0 because the files already start at the onset) and a
      gain that matches loudness (RMS −20 dB, no clipping; the source levels range over
      ~17×).
    - Envelope `sustained`: the note plays while the finger is down and fades in 50 ms on
      lift, as on the hardware.
    - The samples are not looped, so a held note ends with the recording (~3–4 s).
  - **Violin:** 41 University of Iowa MIS notes (2012 set, arco mf, G3–B6, MIDI 55–95) in
    `samples/violin/`, made by `tools/prepare_violin.py` (see `samples/violin/PROVENANCE.md`):
    - Split at digital silence, onset at the bow attack.
    - The pitch is checked and the offset stored as `cents`. G#4 is +51 cents and most notes
      are within ±30. The engine multiplies `playbackRate` by 2^(−cents/1200).
    - Slow bow swells are evened out, then a loop (`loopStart`/`loopEnd`, 0.45–~2.6 s) is
      baked in with a 120 ms equal-power crossfade.
    - The engine sets `src.loop`, so a held finger sustains indefinitely (`endsAt = ∞`, so
      jaru can always glide it). The release is a 120 ms fade.
    - An octave flick of a long-held note re-enters the new sample inside its loop.
- **Lazy loading:** only the files nearest the current raga's playable notes are fetched
  (about 20, 4 at a time), on instrument, raga or tonic change. Each note uses the nearest
  sample, pitch-shifted by `playbackRate`. Until the samples arrive the synth plays, so
  there is never silence.
- A DynamicsCompressor acts as limiter.
- A −100 dBFS keep-alive loop stops devices from idling the output.
- Cue tones (calibration, edge tick, half change) are short oscillators. They sit at or
  above ~140–280 Hz because phone speakers barely reproduce low notes.
- The optional drone is detuned saws (low Sa, Pa, Sa) through a low-pass filter.

## Assumptions and simple choices made
| Topic | Choice | Why |
|---|---|---|
| Default Sa | C#4 (MIDI 61). Octave −1/0/+1 spans C#3 to C#6 | Mid mandolin range |
| Touch API | Touch Events for touch, Pointer Events for mouse/pen | Simultaneous touches can arrive in one `changedTouches` batch |
| Halves | Top/bottom; bottom (near the player) = Sa Ri Ga Ma | Player's choice after the first test. Pitch rises away from the body |
| Thumb | Jaru key by default; toggle off for 4-finger play | Player's choice. Mirrors the hardware's gamakam key |
| Jaru direction | Slide right = up a swara, left = down | Player's choice ("Ri, slide right → Ga; Ni, slide left → Da") |
| Jaru target octave (thumb) | Nearest to the ringing note | Same as the hardware (`nearest_octave_hz`) |
| Jaru while thumb rests and nothing rings | Plain pluck | Never silent |
| Virtual fret spacing | One fret per raga swara for slide jaru, per semitone for bend | Slide jaru moves in swaras; bend is continuous, so semitones are the natural fret |
| Fret markers | Sa and Pa | They never change with the raga: fixed landmarks, like fretboard dots |
| Flute below G3 | Pitch-shifted from G3 | Only the recorded range is shipped |
| Missing slots (Mohanam) | `repeat`: the slot plays the next raga note up (Ma → Pa, Ni → Sa'). `disable` available | "No wrong notes", and every finger always sounds |
| Left-handed mode | Mirrors the finger order and the slide direction, so pitch always rises index → little | One mental model for both hands |
| Voice per finger | Voice key = finger (not finger+half) | A finger is one string. Re-striking it, in either half, replaces its note, and the earlier touch lets go of it (so its lift can't stop the new note) |
| Half choice | By screen side; the lock applies only near the middle line | The player's mental model is "top = Pa Da Ni Sa'". Fast moves between halves must not be locked out (v0.1.0 bug) |
| Handedness | Auto-detected at calibration (thumb side) | Eyes-free, and nothing to set |
| Swipe direction | "Up" = toward the top edge of the landscape screen (away from the player) | Natural with the device flat on a table |
| Bend after lift | Kept | A plucked note decays where it was left |
| iOS silent switch | `navigator.audioSession.type = 'playback'` where present (**to verify** on device), plus a UI note | May let audio bypass the switch on newer iOS |
| JS to note | Median from touch listener to return from `noteOn` | Uses `performance.now()` at both ends, including any gesture wait. Event timestamps and Web Audio time stay separate. |
| Desktop | No calibration; a built-in default hand. `ASDF` / `JKL;` play, Space = thumb | You can't put five fingers on a mouse |
| Logging persistence | Off by default; in-memory per session; export as JSON | Privacy first; opt-in to keep |

---

## Prior art and differentiation

> Summaries are from memory and not re-checked against the sources. Items marked
> **(to verify)** should be confirmed before any of this is quoted in a paper.

- **GeoShred** (Moforia / Wizdom Music, physically-modelled instruments for iOS):
  - A **fixed isomorphic grid** where position determines pitch, with expressive
    per-finger slides, vibrato and "pitch rounding" that pulls a sliding finger toward
    scale notes. **(to verify: exact feature names)**
  - Supports many tunings and scales, including raga-based ones, and offers Indian
    instrument models (e.g. a Carnatic "Naada" set). **(to verify)**
  - The player looks at and learns a spatial surface.
- **Carnatic Keys** (mobile app): a **piano-style swara keyboard** with a raga mode that
  restricts keys to the raga's swaras, and a pitch-wheel style control for gamaka.
  **(to verify: current feature set)** Notes are still found by location on a fixed layout.
- **Adaptive / shape-changing keyboards (HCI/NIME):**
  - Ogata & Goto's shape-distortion keyboard (ICMC 2017) changes the key geometry to suit
    the player. **(to verify: mechanism and evaluation)**
  - Adaptive soft keyboards for text entry, which move key targets toward where a user
    actually touches, are the closest analogue to this instrument's drift correction.
    **(to verify: specific citations)**
- **Finger identification on capacitive screens:**
  - Le, Mayer & Henze (IUI 2019) investigated identifying *which finger* touched using the
    raw capacitive image and a deep network. **(to verify: accuracy figures and which
    fingers were separable)**
  - Commodity browsers expose no capacitive images, only a point and sometimes an
    approximate contact ellipse, so this instrument infers fingers from the hand's
    geometry over time instead.

### How Jaladarangam differs
1. **Finger-bound, hand-following layout.** There is no fixed surface. The note is a
   property of the finger, and the zones are an estimate of where the hand is, updated with
   every touch. The player never searches.
2. **Eyes-free first.** It's playable with the screen dark and eyes closed: calibration,
   rejection and half changes are all signalled by sound (and vibration on Android).
   Visuals are optional.
3. **Calm, not performance.** No scoring, timing targets, backing tracks or virtuosic
   features. A soft pluck, an optional drone, nothing that judges.
4. **Raga-native, with a raga-aware gamaka roadmap.** Fingers map to the raga's swaras, so
   there are no wrong notes. Gamaka is to be *idiomatic to the swara in the raga*, not a
   generic pitch wheel.
5. **Open research logging.** Every touch, its inferred finger, confidence and gesture is
   logged locally and exportable, to study both inference accuracy and the calming
   hypothesis.

---

## Raga-aware gamaka: data shape and roadmap
Every swara entry in `Music.RAGAS` carries `gamakaProfile` (null in v0). Intended shape:

```js
gamakaProfile: {
  // What a simple gesture (e.g. a short wiggle, or press-and-hold) produces on this swara
  // in this raga. Pitch curves are in semitones relative to the swara, over normalized time.
  default: 'kampita',                       // which gamaka the generic gesture triggers
  gamakas: {
    kampita: {                              // oscillation
      curve: [[0, 0], [0.25, 1], [0.5, 0], [0.75, 1], [1, 0]],
      periodMs: 180, depthSemitones: 1.0,   // depth may be swara-specific
      anchor: 'from-above',                 // oscillate between swara and the note above
    },
    jaru: { from: -2, durationMs: 150 },    // slide in (from the given offset)
    nokku: { stress: +1, durationMs: 60 },  // brief touch of the upper note
  },
  rest: 'plain' | 'never-plain',            // e.g. a Ga that is never sung plain in the raga
},
```

- Example: Ga in Shankarabharanam often oscillates up toward Ma.
- Example: Ni in Kharaharapriya may lean on Sa'.
- Profiles would be authored per raga by musicians, not computed.

**Roadmap**
1. One gesture (hold + tiny wiggle, or a second-finger "modifier" touch) → the swara's
   `default` gamaka, rendered as a `playbackRate` automation curve on the sounding voice.
2. Author profiles for the five shipped ragas with a Carnatic musician, starting with
   Kharaharapriya and Shankarabharanam.
3. Slide jaru and thumb jaru already exist as the first *idiomatic* gamakas (a raga-aware
   step to the neighbouring swara). Next: kampita and nokku driven by the profile.
4. Allow the continuous pitch bend and the idiomatic profile to coexist (bend = free
   expression; gesture = idiom).

## Ideas for v1
- **Two-hand tablet mode:** one hand per tetrachord, both resting at once (left hand lower,
  right hand upper). This needs a two-hand calibration and hand assignment by cluster.
- **Raga-aware gamaka** as above.
- **Validate finger inference against video:** record an overhead camera of the hand during
  play, label fingertips with MediaPipe Hands, align with the exported touch log by
  timestamp, and measure per-finger accuracy, confusion and drift. Then tune `alpha`,
  `maxDistFactor` and `halfSwitchMargin` from data.
- Use the contact ellipse orientation (where reported) as another finger cue.
- A gentle "breath" mode for the calm-study: a slow drone pulse at a resting breathing rate,
  with no instruction to follow it.
- Use the hardware prototype's real mandolin recordings (Sa–Pa, mid octave). They are
  24-bit stereo and large, so they would need trimming first. Or sample a mandolin (both
  strings of a course) at 3–4 roots per octave.
- Loop points for flute samples, so a held flute note can sustain indefinitely.
- More instruments from the hardware set (guitar, double bass).

---

## v0.3 additions

### iPhone app
`ios/` is a thin native shell, so web changes need no rebuild.
- **Page:** a full-screen `WKWebView` loads GitHub Pages; offline, it falls back to a copy
  bundled at build time and served through a custom scheme (`jdg-app://`), so `fetch()`
  works.
- **Haptics:** the page finds `window.webkit.messageHandlers.jdg` and sends
  `{kind:'impact', style, intensity}` / `{kind:'notify', type}`, which drive
  `UIImpactFeedbackGenerator` / `UINotificationFeedbackGenerator` (kept `prepare()`d).
  Fret ticks: light 0.75 / medium 1.0 on Sa and Pa. Note taps: soft 0.5. Calibration:
  success/error notifications.
- **Audio:** session category `.playback` (ignores the silent switch), 5 ms preferred I/O
  buffer.
- **Screen:** idle timer disabled; landscape only; status bar hidden; edge gestures deferred.
  - v0.6: the home indicator is no longer auto-hidden. iOS ignores the edge deferral while
    it is, so a finger swiping up from the bottom half opened the app switcher. Now the
    first swipe from an edge goes to the page.
  - When the app stops being active it calls `JDG_onPause()`, and the page lifts every held
    finger (`releaseAll`; also on `visibilitychange` and `pagehide`). iOS doesn't always
    send `touchcancel` when the system takes a touch, which could leave a violin or flute
    note sounding and timers running.
- **Signing:** with a free Apple ID (Personal Team) an install lasts 7 days. See
  `ios/README.md`.

### Tanpura drone
- The player supplied a 15-minute recording (Sa = C4, 262 Hz). Decoded whole it would need
  ~350 MB, so `tools/prepare_tanpura.py` cuts a loop:
  - The pluck cycle (4.57 s) comes from the onset-envelope autocorrelation.
  - A 6-cycle loop (27.38 s) is chosen where the audio either side of the loop point
    correlates best (r = 0.9988), with a 1 s crossfade baked in.
  - Output is WAV rather than MP3 because MP3 encoder padding would click at the loop.
- Playback: one looping `AudioBufferSourceNode`, re-pitched to Sa by the smallest interval
  (−6…+5 semitones). Loaded on first use; the synth drone is the fallback.

### Water surface and breathing guide (`Surface`)
- **Simulation (CPU):** a damped wave equation on a grid.
  - v0.5 (*Sharp water*, default): ~260 cells across the long side (262×122 on an iPhone in
    landscape, 32k cells).
  - v0.3–0.4, and *Sharp water* off: ~170 cells (172×81, 14k cells).
  - The finer grid steps more often (every ~11 ms instead of every frame) with damping
    0.984^(step/16.7 ms). Ripples therefore cross the glass at the same speed and fade in the
    same time. Steps come from an accumulator, so 30, 60 and 120 Hz screens all look the
    same.
- **Rendering:**
  - v0.5: a WebGL2 shader lights every screen pixel (device pixel ratio capped at 2:
    1704×786 on an iPhone).
    - Each frame the CPU sends the slopes (right − left, down − up) as a small RG16F
      texture. Half floats filter linearly on every WebGL2 device. The slopes are written
      inside the last simulation step of the frame, while the neighbours are already loaded.
    - The shader samples them with a cubic B-spline (four bilinear taps), so rings are round
      and smooth instead of square-ish and blocky.
    - Lighting: same as before (top-left light, pale highlights, faint teal on the far side
      of a crest), plus a small glint on the steepest crests and ±½ LSB noise against
      banding.
  - v0.3–0.4, and fallback without WebGL2: each cell is shaded on the CPU into a canvas of
    the grid's size, and the browser scales it up (hence the blur).
- **Touches:** a touch drops a cosine bump (radius 1.45% of the long side). A slide drops
  small ones as it moves, which leaves a wake. Drops happen after the note is triggered, so
  they add no latency.
- **Breathing:** the whole screen's colour comes in and goes out.
  - It is one uniform tint added to the water: amber (150, 96, 34) × strength (default 0.7)
    × 0.5 − 0.5·cos(2π·phase).
  - It replaces v0.4's growing disc with a rim, which players disliked.
  - With calm water the tint alone is redrawn at most 30 times a second.
  - "breathe in" / "breathe out" is drawn in the middle (optional). The phase advances at the chosen breaths/min (default 6, a common
  slow-breathing rate), so changing speed never jumps.
- **Cost.** Nothing runs while the water is still and the breathing guide is off.
  - Measured in headless Chromium on a 2.3 GHz Xeon, iPhone landscape viewport (852×393,
    dpr 3), with continuous ripples. Script: `tools/perf_water.cjs` (Playwright; it uses the timing
    the Surface module keeps).

    | | v0.4 (CPU paint, 172×81) | v0.5 (WebGL2, 262×122) |
    |---|---|---|
    | JS per frame (sim + paint) | 0.37 ms | 0.08 ms upload + 0.30 ms per sim step (~1.5 steps a frame) |
    | JS per second at 60 fps | ~22 ms (2.2% of a core) | ~32 ms (3.2% of a core) |
    | Same, CPU slowed 4× | ~95 ms (9.5%) | ~125 ms (12.5%) |
    | Pixels shaded per frame | 14k (CPU) + browser upscale | 1.34 M (GPU) |

  - The GPU cost can't be measured here: the container's GPU is software (SwiftShader), which
    needs 27 ms a frame on four CPU cores.
    - Estimate for a phone GPU: per frame, 1.34 M pixels × 4 texture taps and ~80
      arithmetic operations. That is about 0.1 GFLOP and 5 M texel reads, around 1–3% of a
      recent iPhone GPU at 60 fps.
    - The old path also used the GPU to scale its small canvas to the full 2556×1179 screen
      every frame.
  - On the device: Debug overlay → `water` shows the renderer, grid, canvas size, JS
    ms/frame, % of one core and fps, measured over the last 2 s.
  - If a phone runs warm, *Sharp water* off uses dpr 1 and the 170-cell grid on the same
    shader.
- **Calm-study note:** the breathing guide is optional and off by default. Whether a visual
  pacer changes the calming effect of playing is itself a study variable; log
  `ui.breathing` and `ui.breathsPerMin` with each session.

### Opening guide
An SVG hand, animated in JS on a 9 s loop:
1. It lands its four fingertips one by one on the bottom half (Sa Ri Ga Ma, each with a
   ripple ring).
2. It moves up and does the same on the top half (Pa Da Ni Sa').

The numbered steps sit beside it, and the layout is sized for iPhone landscape (393 px tall).

### Thumb
`gestures.thumbJaru` now defaults to **false**:
- Calibration asks for four fingers.
- The model gets no thumb zone, so a finger near where the thumb was can never be silenced.
- Saved settings older than version 3 drop their stored thumb setting so the new default
  applies.

## v0.4: Learn a song

### Notation (`Songs`, pure, tested in `tests/songs.test.mjs`)
- **Tokens:**
  - `S R G M P D N`: one count each; lower case: a quick note (half a count).
  - `,` or a free-standing `-`: hold one count; `;`: hold two.
  - `|` `||`: bars. A hyphen joined to a swara (`S-`) is a slur mark and is ignored.
  - Octaves: `S'` / `Ṡ` upper, `.D` / `Ḍ` lower (combining dots are read after NFD).
- **Sahitya:** the line under a swara line, one syllable (or `-`) per swara token. It is used
  only if the counts match, so a stray word can never shift the syllables.
- **Pasted pages:**
  - A line is notation only if every token is notation (a word, `R2` or `ARO:` rules it
    out).
  - Wrapped lines are joined until a bar ends them.
  - Headings (Pallavi, Anupallavi, Charanam, Muktayi…, Chitta…, `(1)`) start sections.
  - Everything else is skipped (meanings, comments). The raga is guessed from "Ragam: …".
- **Octaves of unmarked notation:**
  - Most web notation has no octave marks (they are lost when a Word page becomes text).
  - `inferOctaves` picks the smoothest melody over the whole song (Viterbi), measured in raga
    steps, with 0.25 per note against leaving the middle octave.
  - It is limited to lower Pa…upper Pa.
  - Raga steps matter: Sa→lower Da is one step in Mohanam, Sa→Da is four. So "S R S D" ends
    on lower Da, and "D P G R S" stays in the middle.
  - Solving the whole song lets a run that dips below Sa come back, rather than drifting
    down note by note.
  - The built-in Ninnukori was read this way, then written out with explicit marks.
- **Fingering:**
  - Each letter has its own finger slot: S R G M bottom, P D N top, index → little. Upper Sa
    is the top little finger.
  - Any other octave is that finger with a flick (±1).
  - In ragas that omit a swara (Mohanam's Ma, Ni), the song never asks for that finger.

### Lesson (`Learn`)
- Every way a note sounds reports the pitch: tap, key, slide note, slide jaru, thumb jaru and
  octave flick. The lesson advances when the pitch matches the next note (pitch class, or
  exact with *Octave must match*).
- **Flick replacement:** an octave flick replaces the note it shifts. When that note has
  already counted, the flick is not checked again, so a flick never skips a note.
- **Borrowed raga:** `Learn.start` switches to the song's raga and keeps the player's own in
  `learn.returnRaga` (persisted). `Learn.stop` calls `app.returnRaga()`, and `boot()` restores
  it if the app was closed mid-lesson. Choosing a raga yourself clears it. Without this a
  Malahari lesson left the app in Malahari, where the Ni finger plays Sa', which looked like
  a mis-mapped Ni.
- **Raga tag:** `#ragaTag` (aria-live) shows the raga and the swaras it leaves out (and what
  those fingers play under `music.missingSlot`) for 3.5 s at the start of play, after
  calibration and on a raga change, but not during a lesson.
- **Listen:** plays the line on its own voice at `learn.tempo` counts per minute, dropping a
  ripple on each note's finger zone. Timers are fine here: this is playback, not the touch
  path.
- **Storage:**
  - User songs are kept in `localStorage['jdg.songs.v1']`, on the device only.
  - *Edit a copy* writes a song back to text with explicit octave marks. `lineText` →
    `parseText` → `compile` round-trips exactly (tested).
