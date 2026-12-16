# Drone samples

`tanpura_C.wav` is the player's own tanpura recording ("TanpuraCplain", Sa = C4, about
262 Hz), supplied for this project. It is a 27.38 s excerpt from 2:02.9 of the 15-minute
recording: six tanpura cycles with a 1 s crossfade baked in, so it loops seamlessly. It is
stored as 32 kHz 16-bit stereo WAV. Made with `tools/prepare_tanpura.py`.

The app re-pitches it to the chosen Sa by the smallest interval (−6…+5 semitones) via
playback rate. That also changes the pluck tempo slightly (about 6% per semitone).
