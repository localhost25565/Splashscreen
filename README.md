# Splashscreen: Pet Fish Tank

A mobile-friendly pet fish care game built with **Bun + Three.js only**. Every visual (fish, plants, decor,
bubbles, water, even the app icon) is generated in code. There are **no image or texture files**.

You're a kid looking after a fish tank: feed your fish, scrub the glass and keep the water healthy. Your parents
drop by at random times between 8 AM and 8 PM (in-game) and pay allowance for good care, and you spend it at the Pet Store on new fish, shrimp and snails, and in Supplies on plants,
decor, tank backgrounds, substrates, gear, food and medicine.
Neglected pets get sick, and can die: a dead snail leaves its empty shell to scrub up, and a dead shrimp quietly fouls the water.
The tank has a day/night cycle (6 minutes each); at night pets rest among the plants, behind decor or tucked into a corner
(snails pull into their shells). You start with one
random fish (a betta, guppy, neon tetra or goldfish) in an empty tank, with no filter (the Lv 1 filter is your first gear to buy). Lose every fish and can't afford another, and it's game over.

**Everything about the game is in the [wiki](wiki/README.md)**: how to play, the simulation, species behaviour,
the shop, the code layout and the roadmap.

## Art style

**Stylized 3D with vertex colors**, modelled in code with Three.js (procedural modelling). Pets are **smooth-shaded**:
soft rounded bodies, spline-curved fins and gradients painted onto the vertices. Decor and gear mix hard-edged low-poly
facets with smooth rounded parts. So when looking for references, try "stylized smooth-shaded fish" or "vertex color
stylized aquarium" rather than plain "low poly", which mostly means the faceted, cut-gem look.

## Quick start

```bash
bun install          # install three + dev types
bun run dev          # dev server with hot reload → open the printed URL
bun run build        # production build → ./dist
bun run preview      # serve ./dist at http://localhost:4173
bun run typecheck    # TypeScript check
bun run server       # multiplayer server (needs DATABASE_URL; see wiki/multiplayer.md)
```

## Play

- With no tool on, tap a fish to swim as it. **Feed** tap or drag over the water · **Clean** drag to scrub ·
  **Move** drag decor and gear · **Tank** your pets (Pets), the water (Water) and the gear (Equipment) · **Shop** the Pet Store (tanks on shelves) and Supplies.
- Keyboard: `1`–`3` tools (press again to switch off), `S` shop, `Tab` the Tank panel, `Esc` closes panels or resumes a paused game.
- Wallpaper mode: with the Look tool, hold the tank away from any fish. A ripple rolls across the screen, the HUD hides, the camera locks to the front view and the page goes full screen; you can still scrub. Hold again (or `Esc`) to leave. Swipe the bottom of the screen or press `A`/`D` for your other tanks, tap to knock on the glass, and the screen stays awake. Pets that need you (escaped, sick, hungry, dead) or bad water pulse as markers at the top centre: tap one to go fix it. iPhone Safari can't go full screen, so there it only hides the HUD (the installed app is full screen already).
- Picture-in-picture (desktop Chrome and Edge): press `P` and the tank floats in a small window above your other apps, still running. Click it to knock on the glass; `P`, `Esc` or the window's close button bring it back.
- 3D fish cam: joystick on mobile (on the right with the left-handed option), `WASD` / arrows on desktop, `Space` to dash (hungry fish can't), `Esc` to exit. The HUD fades in during the swoop, thin fins fade softly edge-on, and the open-front tank looks out into the bedroom.
- Hold the picture frame beside the tank to put your own picture in it (shrunk on your device and kept in your save; friends who visit your tank see it too).
- The tank stands on its stand under the window of a small bedroom, with a desk (monitor, keyboard, mouse and laptop) and chair to one side, a messy red bed, a bookshelf, a wardrobe and the door.

## Fish

Betta, Fancy Guppy, Neon Tetra, GloFish Tetra (six glow colours), Tiger Barb, Fancy Goldfish, Kuhli Loach, Silver Dollar, Bala Shark, African Dwarf Frog, the Musk Turtle (a bottom-walker that rarely leaves the water) and the rare Axolotl, Freshwater Angelfish, Arowana, Red Piranha and Flowerhorn (these sit on the store's Rare & Unique shelf), each with its own look, behaviour and needs (see the
[species table](wiki/pets.md#species-behaviour-and-needs)). The kuhli loach is a shy, eel-like bottom dweller that wants
friends and plants to hide in. Water surface ripples and food (every flake and pellet has its own size and shade) are
generated in code like everything else.

## Shrimp & snails

Besides fish, the Pet Store sells freshwater shrimp (Cherry, Amano, Bamboo, Vampire, Ghost, Crystal in red or black) and snails (Nerite,
Mystery, Ramshorn, Malaysian Trumpet, Assassin, Bladder & Pond), plus the Pom Pom Crab, Panther Crab and Dwarf Crayfish, which hunt now and then. They crawl on the gravel and the glass, clean algae,
breed (or get hunted by assassin snails), and the big ones (bamboo and vampire shrimp, mystery snail, panther crab) can be
controlled in 3D. Full details are in [the wiki](wiki/pets.md).

## Multiplayer

At the first start you pick a player name. While the game can reach its server, the **Friends** button (beside My
Tanks) lets you add friends by their player name and lists them with their tanks and pets: visit a tank to look around it and swim with its pets in 3D,
send a pet as a **gift**, **sell** one for a price you set, or offer one of yours in a **trade** for one of theirs. The game still plays offline; your
save stays on your device and a copy of your tanks is uploaded every few minutes.

**Same game on all your devices** (Settings → Online, on by default once you have a player name): your whole save is
also kept on the server, so every device signed in as you plays the same game. Sign a new device in once with a
**transfer code** (Settings → Transfer code); after that it syncs by itself: when you open the game, come back to it or
every minute, it picks up newer progress from your other device, and it uploads yours soon after you do something and
when you leave. If both devices made progress the other hasn't seen, it asks which game to keep (**Use this device** /
**Use the other device**) and never overwrites one without asking; nothing is merged, so money and pets can't be
doubled. Sound, graphics, haptics, motion and left-handed settings stay per device. Offline play works as before.
The server (`server/`, Bun + Postgres) runs on Render from `render.yaml`. Details, the API and hosting steps: [wiki](wiki/multiplayer.md#cloud-save-the-same-game-on-all-your-devices).

## Install as an app

The built game is a PWA that runs full screen and works offline after the first visit.
**Settings → Check for updates** saves and reloads the game to pick up a new version.
iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome ⋮ → **Install app**.
Desktop Chrome / Edge: the install icon in the address bar.

## Hosting

`.github/workflows/deploy.yml` builds with Bun and publishes `dist/` to GitHub Pages on every push to `main`.
One-time setup: **Settings → Pages → Source: GitHub Actions**.
`netlify.toml` is there to host the same build on Netlify.
The multiplayer server (API only) deploys to Render as a Blueprint (`render.yaml`: a Docker web service plus a Postgres
database), at `https://splashscreen-5tu0.onrender.com`; `netlify.toml` and the GitHub Pages workflow point their builds there with
`MP_SERVER_URL` (see [wiki](wiki/multiplayer.md#hosting-the-server-on-render)).

## Project layout

```
index.html        app shell + HUD markup
server.ts         static server for ./dist (bun run preview)
server/           multiplayer server: names, tank copies, gifts and trades (Bun + Postgres)
scripts/          production build (PWA manifest, icons, service worker) and the icon generator
src/
  main.ts         bootstrap, main loop, input, economy, check-ins
  config/         tank sizes, one data file per species (stats, looks, needs), store, shop catalog, payouts
  save.ts         localStorage saves
  audio.ts        music and sound effects, generated in code
  graphics.ts     Auto / Low / High quality and adaptive resolution
  haptics.ts      vibration feedback on supported phones
  prefs.ts        reduce motion and left-handed 3D layout settings
  styles.css      HUD and panel styles
  scene/          renderer and tank, bedroom and its furniture, backdrops and substrates, light shafts and other effects, shared materials
  controls/       2D / 3D camera rig and player swim controller
  entities/pets/  the pet classes: Pet → Fish / Critter (Shrimp, Snail) → species with their own habits
  systems/        water simulation, day/night, food and bubbles, surface ripples, cleaning, snail shells, placed items
  models/         procedural fish (designs and rigs), shrimp and snails, plants, decor and gear
  store/          the Pet Store and its random stock
  net/            multiplayer: server calls, check-ins, gifts and trades, cloud save sync
  ui/             HUD, panels, SVG icons, 3D controls, thumbnails, loader, Friends sheet
```

The full file-by-file layout and how to add a species or shop item are in the [wiki](wiki/code-layout.md).

## Graphics: Auto / Low / High

**⚙️ Settings → Graphics** switches quality live (saved on the device; phones start on Low, everything else on High).

- **Low**: light and smooth. Soft grounding shadows under pets, a gentle vignette, resolution capped at 1.25×, half-rate water ripples.
- **High**: everything in Low plus slow light shafts from the lid when the Tank Light is bought and on (dimmer at night and in dirty water), drifting motes, a finer second caustic layer on the gravel, rim-lit fish, a warm top glow and up to full device resolution.

The adaptive resolution still lowers the pixel ratio if the frame rate dips, on either setting. All effects are generated in code (`src/graphics.ts`, `src/scene/fx.ts`).

### Auto graphics & haptics

Graphics defaults to **Auto**: phones start on Low, everything else on High, and if High can't hold the frame rate even at the lowest resolution the game drops to Low and remembers it (picking Auto again resets that). **Haptics** (Settings) gives a short vibration on feeding, buying and earning; Android vibrates, iPhone (iOS 18+) gets a light system tick, and elsewhere the switch is greyed out. Settings also has **Reduce motion** (follows the device setting until changed) and, on touch screens, **Left-handed 3D controls**.
