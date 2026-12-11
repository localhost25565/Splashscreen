# Getting started and controls

[← Wiki index](README.md)

## What the game is

A mobile-friendly pet fish care game built with **Bun + Three.js only**. Every visual (fish, plants, rocks,
castle, bubbles, food, algae, gravel, water, even the app icon) is generated in code from geometry and vertex
colors. There are **no image or texture files** in the project.

You're a kid looking after a fish tank. Feed your fish, scrub the glass and keep the water healthy. Your parents
drop by at random times during the day (8 AM to 8 PM in-game) and pay allowance for good care. Spend it at the Pet Store: browse its tanks for new fish, shrimp and snails, or pick up
plants, decor, tank backgrounds, substrates, gear, food and medicine from Supplies. Neglect has consequences: pets
get sick, and if it goes on long enough they can die. A new game starts with **one random fish** (a betta, guppy, neon tetra or goldfish; never a
loach, silver dollar, frog, shrimp or snail) in an empty **Tiny Tank** with **no filter**, **no lid** and $5.00, so every plant, decor piece and bit of gear (the Lv 1 filter included) is something you buy. If your tank is
empty and you can't afford even the cheapest pet, it's [game over](economy.md#game-over).

## How to play

### 2D front view (default)

Feed, Clean and Move are **toggles**: tap one to switch it on, tap it again (or press `Esc`) to switch it off. With none on, the game is in **look mode** (there is no Look button): tap a fish to swim as it (3D mode), tap a dead fish to say goodbye, tap an uprooted plant to replant it, and drag to look round the tank.

| Tool | Key | What it does |
| --- | --- | --- |
| **Feed** | `1` | Tap the water to drop one pinch of flakes or a treat pellet. **Drag** to sprinkle a trail (one pinch about every 34 px). Every pinch costs food, and what isn't eaten rots into poop, so don't overfeed. Hold on a fish to swim as it. |
| **Clean** | `2` | Drag to scrub algae off the glass and vacuum poop and empty snail shells off the gravel. |
| **Move** | `3` | Drag plants and decor left/right. Drag up/down to push them back or bring them forward. Items stop at the glass. Tap a plant or decoration to select it: a bar shows its name, with a **Remove** button on the right that takes it out of the tank for good (it asks first, and there is no refund); a tap on the tank turns the selected item a step, as do the `R` key and the mouse wheel. Gear moves too: the **air bubbler** goes anywhere on the gravel (its airline and bubble stream come along), the **heater** and **chiller** slide left/right along the back glass, and the **filter** slides along the back rim (its outflow bubbles follow). The **tank light** hangs under the lid and doesn't move. Gear spots are saved. |
| **Tank** | `Tab` | The Tank panel, in three tabs you tap or swipe between like Supplies: **Pets** (your fish list), **Water** (the six gauges, filter and population) and **Equipment**, in cards: **Heat & air** (target temperature, heater, chiller, bubbler), **Feeding** (the auto feeder and its settings), **Light** (the tank light and its settings) and **Look** (the **Tank style**: **Framed** with dark trim, or rimless **Glass** with teal-tinted glass edges). The feeder's and the light's settings fold away while that switch is off. The header names the tank you're looking at. |
| **Shop** | `S` | Opens the Pet Store (fish tanks on shelves) with a button to Supplies. |

`Esc` closes any open panel.

The top-left shows your allowance, with the **pause** and **gear** (Settings) buttons side by side below it. The
top-right shows the [in-game clock](tank-simulation.md#day-and-night).

### Your own picture

A black picture frame stands on the sideboard just right of the tank, with a hand-drawn fish in it. In look mode,
**hold its window** (about half a second) to open **Picture frame**: **Choose a picture** from your device, or **Bring
back the fish drawing**. You then crop it in the window's tall shape (drag to move it; pinch, scroll or use the slider to zoom, up to 4×) and press **Use picture**. It is shrunk on your device to a
small WebP (JPEG on Safari): 150 × 250, usually about 5 KB or less. Nothing is uploaded: it lives in your saved game, so it comes along in backups,
shows beside every tank, and is cleared by Start over. On a narrow phone screen only part of the frame shows; pinch out
to see all of it.

### Wallpaper mode

In look mode, **hold the tank** (somewhere with no fish under your finger, about 0.65 s) to turn the game into a live
wallpaper. A ripple rolls out from your finger, like NameDrop on an iPhone, the HUD, toasts and "+$" pop-ups hide, the
camera eases back to the front view and the page asks to go full screen when you lift your finger. Orbiting and zooming are
off, but the scrub brush works: drag to clean as usual (the brush ring only shows while you touch), and a **tap knocks on
the glass** so nearby fish dart off or come to look. **Hold still for 0.8 s** anywhere, press `Esc` or leave full
screen to go back to the tool you had before.

- **Other tanks:** with more than one tank, swipe left/right along the bottom of the screen (where the toolbar usually
  is), or press `A`/`D` (or `←`/`→`), to go to the next or previous tank. It changes in place under a ripple, so full
  screen stays on; the tank's name shows for a moment.
- **The screen stays awake** while wallpaper mode is on (the Screen Wake Lock API, where the browser has it), and
  sleeps as normal again when you leave.
- **Battery saver:** while nobody is touching it, wallpaper mode draws at 30 fps instead of 60. Any touch, key, tank
  switch or ripple brings back full speed for 2.5 s. Fish move about a pixel per frame, so the difference is hard to see.
- **Markers:** with the HUD hidden, anything that needs you pulses as a marker at the top centre, with a chime the first
  time it shows. Tap one to leave wallpaper mode where you can fix it:
  | Marker | Shows when | Tapping it |
  | --- | --- | --- |
  | red **!** | a snail climbed out of the tank | Look tool: tap the snail's own marker to put it back |
  | broken heart | a pet died | Look tool: tap it to say goodbye |
  | sick face | a pet is sick | opens the Tank panel (medicine is in Pets) |
  | food | a pet's hunger is under 30% | Feed tool |
  | bubbles | the water is dirty (under 40%), low on oxygen (under 30%) or the wrong temperature | opens the Tank panel |

  A marker pulses faster when it's urgent (a snail about to dry out, a pet nearly starved or very ill, very dirty or
  airless water). Game over ends wallpaper mode.
- iPhone Safari has no full-screen API for web pages, so there wallpaper mode only hides the HUD. The installed app
  (Add to Home Screen) already runs full screen.
- With **Reduce motion** on, the ripple and the markers' pulse are skipped.
- **Toasts made while you're away can show when you leave (known behaviour, left as is for now).** The game keeps
  running, so its usual toasts ("Your fish are getting hungry", "The water is getting dirty", …) are still made; wallpaper
  mode only hides the box they appear in. A toast lasts 4.2 s and at most 3 show at once, so any made in the last few
  seconds before you leave pop up as you do. Usually there are none; sometimes one repeats what the marker you tapped
  already said. The escaped-pet toast is the exception: it isn't made in wallpaper mode, since its marker says it.
  Options if this changes: clear toasts on leaving, or don't make any while wallpaper mode is on.

### Picture-in-picture (desktop Chrome and Edge)

Press **`P`** and the tank moves into a small window (520 × 360, resizable) that stays on top of your other apps, so it
can sit in a corner while you work. The game keeps running there even when its tab is in the background, and the page
shows "Your tank is in its own window" in its place. The camera goes back to the front view and the Look tool comes back.

- In the window the tank is only watched: a **click knocks on the glass**. There are no tools, HUD or markers.
- **`P`** or **`Esc`** (in the window), **`P`** or a click on the page, or the window's own close button bring the
  tank back to the page.
- It isn't offered in the fish cam, while paused, in the Pet Store or while a tank is switching.
- It uses the Document Picture-in-Picture API, which only Chromium browsers on desktop have (Chrome and Edge, and the app
  installed from them). Elsewhere `P` does nothing.
- A new build isn't switched on while the tank is in the window (it would reload the page and close it); it waits until
  the tank is back.
- The ripple is a post pass (`src/scene/screenRipple.ts`) that only runs for the ~1 s it plays.

### Pause

The pause button freezes the whole game: fish, hunger, water, food and the check-in timer. The HUD is hidden and a
dim "Paused" message shows; **tap anywhere** (or press `Esc`) to resume. Panels close when you pause, and the shop,
3D mode and tank taps are blocked until you resume. Pause is saved: a game closed while paused reopens paused, and the
time it was closed doesn't count against the tank (no [time-away](saving.md#saving-and-time-away) catch-up). The
pause covers every tank: your other tanks don't count paused time as time away either.

### Settings

The gear opens Settings, a side sheet on desktop and a bottom drawer on phones:

- **Music:** on/off switch and a volume slider.
- **Sound effects:** on/off switch and a volume slider.
- **Graphics:** **Auto**, **Low** or **High**, applied live (see [Graphics, sound and haptics](graphics-sound-ui.md#graphics-sound-and-haptics)).
- **Haptics:** on/off switch for a short vibration on feeding, buying and earning. Android browsers vibrate; on iPhone
  (iOS 18 or later) it's a light system tick instead. On browsers that can do neither the switch is greyed out and says so.
- **Reduce motion:** on/off switch that cuts the animations: panels and banners appear at once, the floating +$ fades
  in place instead of rising, and the bubble loading screen becomes a plain fade. Until you touch it, it follows the
  device's own reduced-motion setting.
- **Controls on the left** (touch screens only; the left-handed layout): moves the fish cam's joystick to the right, and the dash button,
  close (X) button and pet card to the left.
- **Updates:** **Check for updates** saves your tank and reloads the game, picking up the newest version if there is one.
- **Backup:** **Save backup** downloads your whole game (every tank) as a `.json` file; **Load backup** asks you to confirm, then replaces the current game with a file you pick and reloads. A file that isn't saved-game data is refused with a message.
- **Start over (reset save):** an in-game confirmation popup, then it wipes the tank and begins a new one with a random starter fish
  and the beginner kit ($5.00, Tiny Tank). Music, sound, graphics, haptics, motion and layout settings are kept.

Choices are saved on the device (`localStorage`).

### Tank → Pets

At the top, chips show how many pets you have, how many need care, and your medicine. Pets that need you come first
(sick, then getting better, then hungry or unhappy, then happy ones). Each pet has a card with its picture, name
(tap it, or the pencil, to rename; up to 16 characters), species, a status badge (**Sick**, **Getting better**,
**Hungry**, **Unhappy** or **Happy**) and three colour-coded bars with percentages: **Health**, **Fullness** and
**Happiness** (green, amber below 45%, red below 25%). If something is bothering the pet, an amber line under the
bars says what (for example "Wants more room: the tank is crowded").

- **Give medicine · N left** (big red button): on a sick, untreated pet when you have medicine.
- **Buy medicine · none left**: the same spot when you have none; it opens Supplies → Food & Care.
- **Medicine working**: once treated, a blue bar fills as the pet heals. Keep the water clean meanwhile.
- **Swim as {name}** (or **Control {name}** for the big shrimp and snails): enter 3D mode as that pet. Baby pets
  that are too small show "Too tiny to control".
- **More** (or tap the picture): opens the details: scientific name, the species' traits and what it needs, plus
  **Rename** and **Give to a friend** (rehome it to free up space; a well-cared-for pet may earn a
  [thank-you gift](economy.md#rehoming-gifts)). **Less** closes them.

### 3D fish cam

- **Mobile:** left joystick (right, with Settings → Controls on the left) to swim and turn, drag the screen to look around and tilt (swim forward to rise or dive),
  the wind button to dash (the ring shows the cooldown), the close (X) button to exit.
- **Desktop:** `W`/`S` or `↑`/`↓` swim, `A`/`D` or `←`/`→` turn, mouse drag to look and tilt, `Space`/`Shift` dash (holding the key doesn't repeat it),
  `Esc` exit.
- **Eating:** the pet you're playing eats any food that touches its mouth or head (a slightly bigger reach than
  the AI fish get), even when it's nearly full. Food lying on the gravel counts: swim just over it.

**Look and feel.** The 3D HUD fades in while the camera swoops toward the fish (no white boxes popping in). Thin fins fade
softly when seen edge-on and have soft rims, so they never show as hard slivers. Lighting is soft and even. Looking out of
the tank shows the bedroom it stands in, laid out from a floor plan (5 × 3 m), with ivory white walls: the tank stands under the
window, the desk (monitor, keyboard, mouse and laptop) and its chair are against the wall to its right with the messy red
bed beyond (pillows propped against the headboard, a penguin plush sitting at its foot), and a bookshelf, a wardrobe and the closed door are on the left. The wall on the room's open side (with the
door) and the ceiling are drawn only once the camera is inside the room, and any piece of furniture standing between
the camera and the tank steps out of view as the view swings round. A flush round light glows in the middle of the ceiling. The
window shows the sky at the time of day (sun, clouds, sunset, moon), and from 11 PM to 6:30 AM the ceiling light and
screens switch off and the room goes dark.

**Dashing costs energy.** Each dash uses 6 points of the fish's hunger meter, and a fish below 35 hunger (the
point where fish start looking for food) is too weak to dash: the dash button greys out and is disabled until you feed
it. A dash leaves a steady stream of small soap-bubble-shaded bubbles behind the tail.

While you swim as a fish, other fish may get curious and circle yours for a few seconds. Neon tetras scatter if
you swoop past fast.

### Panels

- **Desktop (mouse, 700px+):** Supplies and Tank open as a side sheet docked to the right edge.
- **Mobile:** they open as a bottom drawer covering half the screen, so the tank stays in view. Pull the handle or header up
  for full height, down to shrink it back to half, and down again (or flick down) to dismiss it. Tapping the handle or
  header toggles half and full.
- **One at a time:** opening a panel closes whichever one was open, and tapping the button that opened a panel
  (Tank, Settings, My Tanks) closes it again.
