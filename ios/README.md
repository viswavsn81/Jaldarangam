# Jaladarangam for iPhone

A small native app that shows the Jaladarangam page full screen and adds what Safari can't
do:

- **Real vibration (Taptic Engine)** for virtual frets, notes and calibration.
- **Sound even with the silent switch on.**
- **True full screen:** no browser bars; the home bar and edge swipes stay out of the way.
- **The screen stays awake** while it's open.

The app loads the page from GitHub Pages each time it opens, so **every web change reaches
the phone without rebuilding**. Swipe the app away and open it again to get the latest. With
no internet it uses a copy built into the app.

## Install on your iPhone (free, from a Mac)

You need a Mac with **Xcode**, your Apple ID, and the iPhone's cable. A free Apple ID is
enough. Signing in to Xcode with your Apple ID doesn't change who is logged in to the Mac.

### One-time setup

1. **Install Xcode.**
   - Get it from the Mac App Store (free, large download).
   - Open it once and let it install the iOS components it offers.
   - Xcode must be new enough for the iPhone's iOS version. If Xcode later says the iPhone's
     iOS isn't supported, update Xcode (and, if the App Store asks, macOS).
2. **Download the code.**
   - Open Terminal and run:

     ```sh
     git clone -b claude/charming-dirac-0sr1zv https://github.com/viswavsn81/Jaldarangam.git
     ```

     If the Mac asks to install "command line developer tools", click Install and then run
     the command again.
   - Or, on github.com: open the repo, switch to branch `claude/charming-dirac-0sr1zv`, then
     **Code → Download ZIP** and unzip it.
3. **Open the project.**
   - Run this in Terminal:

     ```sh
     open Jaldarangam/ios/Jaladarangam.xcodeproj
     ```

     Or double-click `ios/Jaladarangam.xcodeproj` in Finder.
4. **Sign in.** Xcode → **Settings… → Accounts → +** → Apple ID → sign in with **your**
   Apple ID.
5. **Choose your team.**
   - In the left sidebar click the blue **Jaladarangam** project.
   - Select the **Jaladarangam** target, then the **Signing & Capabilities** tab.
   - Tick **Automatically manage signing**.
   - Set **Team** to **"Your Name (Personal Team)"**.
   - If it says the bundle identifier isn't available, change **Bundle Identifier** to
     something unique, e.g. `io.github.viswavsn81.jaladarangam.vish`.
6. **Connect the iPhone** with the cable. Unlock it and tap **Trust** when it asks.
7. **Turn on Developer Mode on the iPhone.**
   - Go to Settings → **Privacy & Security → Developer Mode** → On. The phone restarts;
     confirm with **Turn On**.
   - The switch only appears after the iPhone has been connected to Xcode.
8. **Run.**
   - In Xcode's top bar, pick your **iPhone** as the run destination (next to the app name).
   - Press **▶** (or ⌘R).
   - The first time, Xcode spends a few minutes "preparing" the iPhone.
9. **Trust the app on the iPhone** if it says *Untrusted Developer*:
   - Settings → **General → VPN & Device Management** → your Apple ID → **Trust**.
   - Then open Jaladarangam from the home screen.

### Every 7 days

Apps installed with a free Apple ID stop opening after 7 days. To renew:
1. Connect the iPhone to the Mac.
2. Open the project.
3. Press ▶ again.

Your settings and hand print are kept.

**To skip the cable next time:** while the iPhone is connected, open Xcode → **Window →
Devices and Simulators**, select the iPhone and tick **Connect via network**. After that,
the Mac and iPhone only need to be on the same Wi-Fi.

A paid Apple Developer account ($99/year) would allow installs that last a year and
TestFlight from any device. It isn't needed to start. With one, the Raga Surabhi trial ("How this raga goes")
switches itself off until that lock is lifted (see *Personal trial lock* below).

### If something goes wrong

| Message | Fix |
|---|---|
| "Failed to register bundle identifier" / "not available" | Change Bundle Identifier (step 5) to something unique |
| "Developer Mode disabled" | Step 7 |
| "iOS … is not supported by this version of Xcode" / "device not available" | Update Xcode |
| "Could not launch… Untrusted Developer" | Step 9 |
| "Maximum number of apps for free development profiles" | Free accounts allow 3 such apps per phone: delete an old one |
| No sound | Turn the volume up. The app plays even with the silent switch on |

## Checking a fast phrase

1. In Xcode choose **Product → Scheme → Edit Scheme → Run → Arguments**. Add or enable
   `-JDGLocalReplay` under **Arguments Passed On Launch**, then run the Debug build with ⌘R.
   Look for **Live trace 1** below the opening buttons. This loads the HTML and samples bundled in
   that build. The bundled page has separate storage, so calibrate there if prompted.
2. Use C# Mayamalavagowla and the default octave strip. Tap Sa eight times, alternate
   Sa and Ri eight times, then slide from bottom Sa straight to top Pa. Try a quick
   lift and a held finish. Repeat on simple tone, mandolin and violin after samples load.
3. In Safari on the Mac, choose **Develop → your iPhone → Jaladarangam**. Inspect
   `location.href` for `jdg-app://app/index.html?liveTrace=1`. After a phrase, inspect
   `console.table(window.JDG_trace().slice(-100))`. The trace keeps up to 4,096 events
   in memory. It also accompanies **Advanced → Data → Play log → Export session** when enabled.
4. Match touch IDs to assignments, then voice keys to audio starts and pitch targets.
   For a tap, subtract the touch's `received` from its start's `jsMs` to time JS dispatch.
   Compare successive `audioSec` values for audio scheduling. Keep `eventMs` on its own
   clock. For acoustic delay, record the tap and speaker together on a second device.
   Disable the argument to return to normal online launch.

## Testing the vibration

Tap the gear and choose **Advanced → Feedback → Vibration → Test vibration**. You should feel a firm tick.
1. Calibrate.
2. Hold a finger and slide sideways. Each swara passed ticks, and Sa and Pa tick a little
   stronger.
3. Turn ticks on/off with *Vibrate at frets*, and the per-note tap with *Vibrate on
   each note*.

## How it works (for later changes)

| File | What it does |
|---|---|
| `Jaladarangam/AppDelegate.swift` | Sets up the window; sets the audio session to playback (ignores the silent switch, short buffer for low latency); keeps the screen awake |
| `Jaladarangam/PlayerViewController.swift` | Full-screen `WKWebView`; loads GitHub Pages, falling back to the bundled copy; landscape only; defers edge gestures (the first swipe from an edge goes to the page; the home bar stays, dimmed, because iOS ignores the deferral when it is hidden); tells the page to lift held fingers when the app is paused; haptics bridge; the personal-trial lock and Raga Surabhi clip download |
| Build phase *Bundle the web page* | Copies `index.html`, `samples/`, `icons/` from the repo into the app as `web/` |
| `tools/gen_xcodeproj.rb` | Regenerates the Xcode project on any OS (`gem install xcodeproj`) |

**Haptics bridge.** The page calls
`window.webkit.messageHandlers.jdg.postMessage({kind: 'impact', style: 'light'|'medium'|'soft'|..., intensity})`
or `{kind: 'notify', type: 'success'|'error'}`. The page uses it automatically when it finds
it; in Safari it falls back as before.

**Personal trial lock (Raga Surabhi).** `PlayerViewController.isPersonalBuild` is true only
for a build installed from Xcode with a free Apple ID: its embedded provisioning profile
allows debugging (`get-task-allow`) and lasts 7 days. The simulator also counts. The page
gets it as `window.JDG_NATIVE.personalBuild`. Only then does the app answer
`{kind: 'clip', id, url}` by downloading that Raga Surabhi mp3 (https, ragasurabhi.com,
`/carnatic-music-mp3/` only, no disk cache) and passing it to
`window.JDG_onClip(id, base64, error)`. A build signed with a paid developer account (a
1-year profile), TestFlight or the App Store has it off. Raga Surabhi's recordings are for
personal use. Lift the lock only once the project has their permission.

**Debugging.** On the Mac, open Safari → Settings → Advanced → *Show features for web
developers*. Then use **Develop → (your iPhone) → Jaladarangam** to see the page's console
while you play.
