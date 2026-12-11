# Graphics, sound, UI and technical notes

[← Wiki index](README.md)

## Graphics, sound and haptics

**Graphics** (`src/graphics.ts`, Settings → Graphics) is one saved preference with three modes:

- **Auto** (default): phones (coarse pointer) start on Low, everything else on High. If High can't hold about 40 fps even at the
  lowest resolution for a few seconds, the game switches to Low, remembers it and shows a notice. Picking Auto again resets that.
- **Low:** soft grounding shadows under pets, a gentle vignette, resolution capped at 1.25×.
- **High:** adds light shafts from the lid (when the Tank Light is on), drifting motes, a finer second caustic layer on the gravel, rim-lit fish
  and up to full device resolution (capped at 2×, or 1.75× on touch screens). The fish shimmer and GloFish glow work on both modes ([Glow and shimmer](pets.md#glow-and-shimmer)).

Switching is live (shader uniforms change, no reload). Adaptive resolution runs on either mode: see [Technical notes](#technical-notes).

**Glass** (`scene/stage.ts`): the front and both side panes carry a soft **sheen**, a faint diagonal reflection that
drifts with the viewing angle (capped so it stays on the pane), brightens a little at glancing angles and fades out well
before the edges of the pane, so it never shows as a shape. It's only drawn from outside the tank, not in the fish cam.
With the rimless **Glass** tank style (Tank → Equipment) the frame is hidden and the panes' edges show as thin
teal-green lines, deeper along the bottom, like thick aquarium glass seen edge-on.

**Dirty water** shows from every view. From outside the tank, a green algae film lies inside the front and side panes
and under the water line, and each side pane carries a sheet of the water's colour; they stay while the camera swoops
in and give way only once it is in the water. In the fish cam the glass is lined on the inside with a **water haze**:
the water's colour, as thick as the water fog is at that distance and never thinner than the dirt allows, so the
room seen out through the glass is sharp in clean water, misty when it's dirty and nearly hidden when it's filthy.

**Tank Light** (`scene/stage.ts`, `scene/fx.ts`): a real spotlight under the lid plus a light-shaft volume, both driven by
one shared `BEAM` (position, aim and cone angle). The Lv 2 light's **Position** and **Beam width** settings move it live
([Supplies](supplies.md)).

**Sound** (`src/audio.ts`) is synthesised with Web Audio, with no audio files. A calm generative aquarium music loop plays on its own bus, and
short effects (click, bubble, plop, pop, scrub, coin, buy, "nope", whoosh, welcome, notify, delivery, and a watery plunge with spreading ripple rings when wallpaper mode starts and a
draining glug with one last big bubble when it ends) on another; the filter and bubbler add a
quiet ambient loop. Music and effects each have an on/off switch and volume. Browsers only allow audio after a tap, so it wakes on the first
gesture, and it rebuilds itself if the phone suspends audio (calls, lock screen, other apps).

**Haptics** (`src/haptics.ts`) buzz briefly for taps, coins, purchases and refusals, on browsers that support `navigator.vibrate`.
On iPhone (iOS 18+) each buzz instead clicks a hidden switch-style checkbox, which gives a single light system tick.

**Loading screen** (`src/ui/bubbleWipe.ts`): a screen of soap bubbles drawn on one canvas. They rise and swell until they fill the
screen, the scene changes behind them, then they pop one by one to reveal it. It's the first thing you see (`bubbleBoot.ts` is built
separately and inlined into the page, so it's up before the game has downloaded; on the dev server, which has no inlined
script, `main.ts` puts it up first thing) and plays again for the Pet Store doors, tank upgrades and switching
tanks (in wallpaper mode a tank switch uses the ripple instead). Upgrades and switches rebuild the scene in place, without
reloading the page. Until the game has drawn its first frame the page background is the loading screen's deep teal; the
room's brown (`html.booted`) only comes in after. With Settings → Reduce motion on it's a plain fade.

---

## Mobile and desktop UI

- Installable as a **PWA**: full screen, works offline after the first visit, home-screen icon (a round glass
  fish bowl of water, drawn in code by `scripts/icon.ts`).
  - iPhone / iPad: Safari → Share → Add to Home Screen.
  - Android (Chrome): ⋮ → Add to Home screen / Install app.
  - Desktop Chrome / Edge: the install icon in the address bar.
- Updates install themselves: the service worker is versioned by the build's contents.
- Double-tap and pinch zoom are disabled so fast taps always go to the game.
- The joystick and close (X) button are hidden on desktop (keyboard and mouse do the job).
- Scrollbars are thin and tinted to match the game.

---

## Technical notes

- Resolution is capped by the [graphics mode](#graphics-sound-and-haptics) and MSAA is always on. It steps down 0.25 at a
  time (never below 1) when frames average slower than 50 fps, steps back up after about 7 s of steady 57+ fps, and stops retrying a level that failed soon after a raise.
- `InstancedMesh` for bubbles, flakes, pellets, algae and waste. Preallocated typed arrays, swap-remove pools and
  reused vectors/quaternions/matrices, so the frame loop doesn't allocate.
- Merged per-model geometries (one fish ≈ 4 small meshes). Plant sway and floor caustics run in shaders via
  `onBeforeCompile`.
- Pointer Events with `touch-action: none` for unified touch and mouse input.
- Fish that are not in view of the store camera are culled. While the store or pause is open the home tank is
  simulated only about 5 times a second; the shader clock still advances every frame so the plants sway smoothly.
- Bubbles use a small fresnel shader (clear centre, bright rim, glints) and ease toward a size-based rise speed.
- Notifications ignore the same message for 3 s, and food drops are debounced, so mashing a button can't spam.

### Hosting (GitHub Pages)

`.github/workflows/deploy.yml` builds with Bun and publishes `dist/` on every push to `main`. One-time setup:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Hosting (Netlify)

`netlify.toml` builds the same `dist/` with Bun, and stops the CDN caching `sw.js` so updates still roll out.
