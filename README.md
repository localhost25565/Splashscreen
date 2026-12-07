# Splashscreen 🐠: Pet Fish Tank

A mobile-friendly pet fish care game built with **Bun + Three.js only**. Every visual
(fish, plants, rocks, castle, bubbles, food, algae, gravel, water) is generated in code from
geometry and vertex colors. There are **no image or texture files** in the project.

You're a kid looking after a fish tank (with shrimp and snails too). Feed your pets, scrub the glass, and keep the water
healthy. Your parents pay allowance for good care. Spend it at the Pet Store: browse its fish
tanks for new fish, or pick up plants, decor, gear and food from Supplies.

## Quick start

```bash
bun install          # install three + dev types
bun run dev          # dev server with hot reload (Bun HTML bundler) → open the printed URL
bun run build        # production build → ./dist
bun run preview      # serve ./dist at http://localhost:4173
bun run typecheck    # TypeScript check
```

To scaffold a project like this from scratch: `bun init`, then `bun add three` and `bun add -d @types/three @types/bun typescript`.

## Hosting (GitHub Pages)

The game is static files, so GitHub Pages hosts it for free. `.github/workflows/deploy.yml`
builds with Bun and publishes `dist/` on every push to `main`.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**, then
re-run the "Deploy to GitHub Pages" workflow (Actions tab) or push a commit. The game will be
at `https://<owner>.github.io/<repo>/`.

## Install as an app (PWA)

The built game is a Progressive Web App: it runs full screen, works offline after the first
visit, and has a home-screen icon (drawn in code by `scripts/icon.ts`, so there are still no image files in the repo).

- **iPhone / iPad:** open the game in Safari → **Share** → **Add to Home Screen**.
  (iOS 16.4+ also offers this from Chrome's share menu.)
- **Android (Chrome):** **⋮** → **Add to Home screen** / **Install app**.
- **Desktop Chrome / Edge:** the install icon in the address bar.

Updates install themselves: the service worker is versioned by the build's contents.
Double-tap and pinch zoom are disabled so fast taps always go to the game.

## Fish

Each species is one fixed, hand-authored low-poly model with smooth shading and soft gradients,
in its own file under `src/models/fish/`. A species file holds its whole look: body profile,
colors, eye and every fin outline. To add a species, copy one of those files, register it in
`src/models/fish/index.ts`, and add its gameplay stats to `SPECIES` in `src/config.ts`.

| Fish | Scientific name | Price | Likes | Notes |
| --- | --- | --- | --- | --- |
| Betta | *Betta splendens* | $12 | 24–29 °C | Slow, huge flowing fins, likes the top. Every store betta is a random look |
| Fancy Guppy | *Poecilia reticulata* | $6 | 22–28 °C | Small & zippy, big delta tail |
| Neon Tetra | *Paracheirodon innesi* | $4 | 21–27 °C | Schools with other tetras |
| Fancy Goldfish | *Carassius auratus* | $15 | 18–24 °C | Round, double tail, big eater, prefers **cool** water |

### Shrimp & snails

Shrimp and snails are pets too: they crawl on the gravel and the glass instead of swimming. Each
has its own tank in the Pet Store. Models are built in code (`src/models/critters/`): a shrimp
builder (`shrimp.ts`) and a lofted-spiral snail shell builder (`snail.ts`), with their behavior in
`src/entities/critter.ts`.

| Pet | Scientific name | Price | Likes | Notes |
| --- | --- | --- | --- | --- |
| Cherry Shrimp | *Neocaridina davidi* | $2.50+ | 20–27 °C | Red, Orange Sunkist, Yellow, rare Blue Dream. Breeds in a clean, happy tank |
| Amano Shrimp | *Caridina multidentata* | $4 | 22–27 °C | Clear & speckled workhorse algae eater. Rarely breeds |
| Bamboo Shrimp | *Atyopsis moluccensis* | $11 | 22–27 °C | Big, peaceful filter feeder with fan hands. **Controllable** |
| Vampire Shrimp | *Atya gabonensis* | $14 | 22–27 °C | Big, dark & speckled filter feeder. **Controllable** |
| Ghost Shrimp | *Palaemonetes paludosus* | $1.50 | 20–28 °C | Cheap, see-through scavenger |
| Nerite Snail | *Neritina spp.* | $3.50+ | 21–28 °C | Zebra or Tiger. Top algae eater, won't overbreed |
| Mystery Snail | *Pomacea spp.* | $6+ | 20–27 °C | Gold, Ivory, Blue, Purple. Big. **Controllable** |
| Ramshorn Snail | *Planorbidae* | $1.50+ | 20–28 °C | Brown, Red, Pink, Blue. Booms when the tank is messy |
| Malaysian Trumpet Snail | *Melanoides tuberculata* | $1 | 20–28 °C | Tall cone shell. Booms when the tank is messy |
| Assassin Snail | *Clea helena* | $4.50 | 22–28 °C | Striped hunter that eats pest snails |
| Bladder & Pond Snail | *Physa & Lymnaea spp.* | $0.80 | 18–26 °C | Small hitchhikers. Boom when overfed |

How they behave:

- **Walk, climb, hop**: they graze the gravel, climb the front and back glass (you see their feet
  from outside), and shrimp take short swims. New pets plop in from the top and sink to the gravel.
- **Clean-up crew**: they scrape algae off the glass (cleanliness goes up), eat leftover food on the
  gravel, and give a little free cleaning just by grazing. They count toward population
  (babies count less), so don't overcrowd the tank.
- **Babies**: ramshorn, trumpet and pond snails multiply when the tank is dirty or overfed;
  cherry shrimp breed when it's clean and everyone is happy. Babies start small and grow up in
  about 3 minutes. Each species has a cap.
- **Assassin snails** hunt the pest snails (ramshorn, trumpet, pond) every so often, babies first.
  Nerites and mystery snails are safe.
- **Controlling them**: tiny pets can't be controlled (a toast says so). The big ones (bamboo and
  vampire shrimp, mystery snail) can: walk with the joystick, turn with the view. Shrimp swim
  when you push forward while looking up, or boost with a tail flick; snails get a slime dash.

### Pet Store

The 🛒 Shop button opens the Pet Store: a row of real tanks, one per species, like in a shop.

- **Browse**: swipe left/right on a phone (or use the ‹ › arrows / ← → keys) to move between tanks.
- **Pick**: tap a fish. It swims up to the front glass and turns side-on, and a card shows its
  look, scientific name and price, with **Buy** or **Back**. What you see is exactly what you buy.
- **Limited, random stock**: each tank holds a few fish. Bettas arrive with a random tail,
  pattern, color and band. Rarer looks cost a bit more (Koi, Marble, Crowntail, clear band,
  Mustard Gas).
- **Out of stock**: new fish arrive every 8 minutes, but sometimes a delivery brings none.
  An empty tank shows *Out of stock* and a countdown (3 minutes) to the next delivery.
- **🌿 Supplies**: plants, decor, gear and food, as cards.

Stock is saved, so the same fish are still there when you come back before the next delivery.

### Bettas

- **Tails** (`bettaTails.ts`): Halfmoon (180° spread) · Crowntail (fringed rays) ·
  Plakat (short-finned) · Veiltail (long & flowing) · Delta (broad fan)
- **Patterns** (`bettaPatterns.ts`): Solid · Marble (irregular splotches) · Butterfly (contrasting
  band on the outer fins) · Koi (orange, black & white patches). Patterned fish are never fixed:
  each fish has its own random seed (saved with it) that picks where Marble and Koi patches fall
  and where a Butterfly's band starts, how wide it is and how wavy its edge is. Seeds are not
  tracked, so a similar fish can turn up again. Solid fish of one color look the same.
- **Solid colors** (15, grouped like real betta lines):
  - Reds: bright red, wine red, copper
  - Blues & greens: royal blue, steel blue, turquoise, green (copper and the steel/turquoise/green
    shades have an iridescent sheen)
  - Neutrals & lights: black (melano), opaque white, pastel
  - Warm & rare: mustard, super yellow, orange, purple, lavender
- **Butterfly**: a body / inner-fin color plus an outer fin band
  - Classic bodies: bright red, royal blue, steel blue, black · Fancy: turquoise, orange,
    purple, pink, and two-tone Mustard Gas (blue body, mustard fins)
  - Band: white, pale yellow, or clear (truly see-through: per-vertex opacity; only fish with a
    clear band use a transparent material)
- **Marble combinations**: blue & white (pale halos around deep blue), red, white & black,
  black & white (panda), iridescent mix (turquoise with green and copper, metallic sheen)

## How to play

**2D front view (default)**
- 👀 **Look**: tap a fish (or a big shrimp / snail) to swim or crawl as it (3D mode).
- 🍤 **Feed**: tap the water to sprinkle flakes or drop treat pellets. Fish race to the food.
  Feeding a *hungry* fish earns allowance. Leftover food sinks, rots and dirties the tank.
  Hold on a fish to swim as it.
- 🧽 **Clean**: drag to scrub algae off the glass and vacuum poop off the gravel ($ per spot).
- ✋ **Move**: drag plants/decor left/right. Drag up/down to push them back or bring them forward.
- ⚙️ **Tank**: target temperature, heater/chiller/bubbler toggles, filter info, fish list.
- 🛒 **Shop**: the Pet Store. Swipe through its fish tanks, plus Supplies (plants, decor, gear, food).
- Keyboard: `1`–`4` tools, `B` shop, `T` tank controls.

**3D fish cam**
- Mobile: left joystick to swim/turn, drag the screen to look around and tilt up/down (swim forward to
  rise or dive), 💨 to boost (ring shows cooldown), ✕ to exit.
- Desktop: `W/S` or `↑/↓` swim, `A/D` or `←/→` turn, mouse drag to look and tilt up/down,
  `Space`/`Shift` boost, `Esc` exit.

**Allowance**: feeding hungry fish, scrubbing, and a parent check-in every 2 minutes (the ring
around `$`). The check-in pays more when the tank is clean, oxygenated, the right temperature,
fish are fed and happy, and **not overcrowded**.

## Simulation

- **Cleanliness**: drains from fish waste (bioload), poop on the gravel and rotting food,
  and drains faster when overcrowded. The filter slows it. Algae spots on the glass and a green
  water tint follow it visually (algae only starts below 90%; a starter tank takes about an hour
  to get really dirty). Scrubbing restores it.
- **Oxygen**: used by fish (more when hot or crowded). Comes back from surface exchange
  (better with a stronger filter), live plants and the air bubbler. When it's low, fish gasp at
  the surface and move sluggishly.
- **Temperature**: drifts with the room's day cycle. The heater and chiller pull it toward your
  target. Cold makes fish slow. Hot makes them jittery, stressed and uses more oxygen. Each
  species has its own comfort range (goldfish vs. bettas!).
- **Population**: total fish bioload vs. capacity (grows with filter level and plants).
  Overcrowding speeds up dirt, drains oxygen, lowers happiness and cuts allowance.
- **Fish**: hunger, happiness and health. Neglected fish turn pale, list sideways and get sick
  (and stop earning) until conditions improve. Fish never die; it's a kid-friendly tank.
- Everything (money, fish, items, gear, food, water state, poop) saves to `localStorage`. While
  you're away (capped at 1 hour), the tank gets a bit dirty and the fish get a bit hungry.

## Performance notes

- `devicePixelRatio` capped at 2, MSAA only on low-DPR screens, and the resolution steps down
  automatically if frames run slow.
- `InstancedMesh` for bubbles, flakes, pellets, algae and waste. Preallocated typed arrays,
  swap-remove pools, and reused vectors/quaternions/matrices, so the frame loop doesn't allocate.
- Merged per-model geometries (one fish ≈ 4 small meshes). Plant sway and floor caustics run in
  shaders via `onBeforeCompile`.
- Pointer Events with `touch-action: none` for unified touch and mouse input.

## Project layout

```
index.html               app shell + HUD markup
server.ts                static server for ./dist (bun run preview)
scripts/build.ts         production build + PWA manifest, icons and service worker
scripts/icon.ts          procedural app icon → PNG
src/
  main.ts                bootstrap, main loop, tools/input, economy, check-ins, saving
  config.ts              tank size, species, shop catalog, payouts
  save.ts                localStorage state
  scene/stage.ts         renderer, camera fit, lights, room, tank, gravel, water surface, fog
  scene/materials.ts     shared materials, plant sway + caustic shader patches
  models/geo.ts          vertex-color painting & merge helpers
  models/fish/           one file per fish model
    betta.ts             Betta: shared body; combines a tail type + a pattern
    bettaTails.ts        Halfmoon, Crowntail, Plakat, Veiltail, Delta fins
    bettaPatterns.ts     Solid, Marble, Butterfly, Koi coloring (per-fish seeded noise)
    guppy.ts             Fancy Guppy: red delta
    neonTetra.ts         Neon Tetra
    fancyGoldfish.ts     Fancy Goldfish: orange fantail
    kit.ts               shared fish parts (body loft, spline fins, eyes, pectorals)
    swimMaterial.ts      swim shader: travelling body wave, head counter-swing, trailing fin ripple
    index.ts             registry + assembles a design into one swimming mesh
  models/critters/       shrimp & snails: kit.ts (blobs, limbs, spiral shell loft) · shrimp.ts · snail.ts · index.ts (assembly + animation)
  models/plants/         ribbonGrass.ts · fernStem.ts · swordPlant.ts (+ kit.ts leaf builders)
  models/decor/          pebbleRocks.ts · stoneArch.ts · castle.ts · driftwood.ts (+ kit.ts rocks)
  models/gear/           bubbler.ts · heater.ts · chiller.ts · filter.ts (+ kit.ts)
  models/items.ts        registry: catalog id → plant / decor / gear model
  models/particles.ts    tiny shared shapes for bubbles, food, algae, waste
  entities/fish.ts       fish stats + steering AI (wander, food, schooling, begging, gasping)
  entities/critter.ts    shrimp & snails: crawl on gravel and glass, graze algae, hop-swim, player control
  controls/player.ts     2D↔3D camera rig + player swim controller + boost
  systems/environment.ts water simulation
  systems/particles.ts   food + bubble instanced pools
  systems/cleaning.ts    algae + waste, scrubbing
  systems/items.ts       placing plants/decor/gear, obstacles, drag-to-move
  ui/hud.ts              gauges, money, toasts, floating +$
  store/petStore.ts      Pet Store: 3D shop tanks, swipe between them, tap a fish, Buy / Back
  store/stock.ts         random limited stock, deliveries, out of stock
  ui/panels.ts           Supplies + tank controls
  ui/joystick.ts         3D controls (joystick, buttons, keyboard, drag-look)
  ui/thumbs.ts           shop thumbnails rendered from the real models
  ui/noZoom.ts           blocks double-tap / pinch zoom on phones
```
