# Project layout

[← Wiki index](README.md)

## Adding or reshaping a pet

Follow the [pet model guide](../CLAUDE.md#pet-model-guide) (photos first, no floating parts or sharp joints, how pets
move and show mood) and the [art style](../README.md#art-style).

## Project layout

```
index.html               app shell + HUD markup
server.ts                static server for ./dist (bun run preview)
server/                  multiplayer server (bun run server): index.ts (API routes, auth, rate limits, CORS) ·
                         db.ts (Postgres tables: players with their tank copies, friends, offers). See multiplayer.md
Dockerfile, render.yaml  the multiplayer server (API only) as a Render Blueprint (web service + Postgres)
netlify.toml             Netlify build and cache settings
scripts/build.ts         production build + PWA manifest, icons and service worker
scripts/icon.ts          procedural app icon → PNG
src/
  main.ts                bootstrap, main loop, tools/input, economy, check-ins, predation (crabs), saving, switching tanks and moving pets,
                         multiplayer visits (someone else's tank on screen, your game set aside) and pets arriving or leaving
  audio.ts               music and sound effects (wallpaper mode's splash in and drain out too), generated in code; recovers when the phone pauses audio (calls, lock screen, other apps)
  config/                game data, split by topic; `import … from "./config"` gets all of it (index.ts re-exports)
    tank.ts              tank sizes and the water volume (the active tank's size; setTankSize changes it in place)
    species/             types.ts (SpeciesDef, LookCodec, HabitatContext) · index.ts (the SPECIES registry + look helpers, incl. lookParts / withLookPart for the debug spawner) · util.ts ·
                         interactions.ts (the mixed-tank table: who stresses, nips or hunts whom; `mixedTank`, `stressFrom`)
      fish/              betta.ts (+ betta designer tables) · guppy.ts (+ guppy designer tables) · tetra.ts · glofish.ts (+ six glow colours) ·
                         tigerBarb.ts · goldfish.ts · kuhli.ts · silverDollar.ts · balaShark.ts · angelfish.ts · arowana.ts · piranha.ts · flowerhorn.ts · axolotl.ts (+ colours) · dwarfFrog.ts (+ colour × pattern looks) · muskTurtle.ts
      shrimp/            cherry · amano · bamboo · vampire · ghost · crystal
      snails/            nerite · mystery · ramshorn · trumpet · assassin · pond
      crabs/             pompom · panther · crayfish (kind "shrimp", with `predator` data)
    store.ts             pet store restocking (stock ranges come from each species)
    catalog.ts           Supplies catalog, Tank Light levels and colours
    economy.ts           payouts, hunger pace, pet names
  graphics.ts            Auto / Low / High quality switch and adaptive resolution
  haptics.ts             vibration feedback on supported phones (a system tick on iPhone)
  update.ts              seamless updates: registers the service worker; a new build waits, then switches on at start-up or when the app is backgrounded (saves first), never mid-play (also while paused or shopping)
  prefs.ts               comfort settings: reduce motion and the left-handed 3D layout
  styles.css             HUD and panel styles
  net/api.ts             multiplayer server calls (where the server is: ?server=, or MP_SERVER_URL at build time; neither = offline only)
  net/multiplayer.ts     player name, check-ins, tank uploads, gifts and trades applied once each (mpDone / mpOut in the save)
  net/cloud.ts           cloud save: the whole save synced between devices of one player (revisions, asking which game to keep)
  save.ts                localStorage state: save version 2 keeps a list of tanks (TankSave); the active one is unpacked flat into GameState
  scene/stage.ts         renderer, camera fit, soft lights, the Tank Light spotlight (BEAM, movable from Lv 2), tank frame or rimless
                         glass edges, glass sheen, lid, back panel, gravel, water surface, fog
  scene/room.ts          the bedroom, laid out from the owner's floor plan, widened to 5 × 3 m (1 unit = 10 cm): ivory white walls,
                         light oak floor, a 2.5 m ceiling, the drawer-and-door stand the tank sits on under the window
                         (photo stand and plant, sized to the tank) with a trash can beside it, a wall clock over the bed, the flush round
                         ceiling light, the cutaway that hides furniture standing between the camera and the tank, and
                         setTime: the sky, sun, moon and clouds outside the window and the lamp and screens (off 11 PM to
                         6:30 AM) following the clock, their light faked with soft additive pools
  scene/sky.ts           the view out of the window as a shader: sky gradient, sun, moon, stars and a cloud layer drawn from
                         the view direction, so they sit infinitely far away and the window frame slides over them
  scene/furniture.ts     the bedroom's furniture: messy bed (pillows propped on the headboard, penguin plush at the foot), desk with
                         monitor, keyboard, mouse, laptop and phone, office chair, bookshelf, wardrobe, closed door and casement window
  scene/penguinToy.ts    the penguin plush: a sculpted shell (penguinToyData.ts, ~7k triangles packed as base64) painted with vertex
                         colours in code, with eyes and cheeks set on its surface
  scene/look.ts          tank backgrounds and substrate colours (the Backdrops and Substrates sections of the shop's Decor tab)
  scene/fx.ts            light shafts (tinted by the Tank Light's colour), motes and other High-quality effects
  scene/materials.ts     shared materials, plant sway + caustic shader patches
  scene/screenRipple.ts  the full-screen ripple for wallpaper mode (a post pass, only while it plays)
  models/geo.ts          vertex-colour painting & merge helpers
  models/fish/           index.ts (assembly, registries) · kit.ts (incl. the `glow` / `shine` design options) · swimMaterial.ts (fish shader: swim wave, rim light, glow, shimmer; `fishFx`)
    designs/             one FishDesign per species: betta.ts (+ bettaTails.ts, bettaPatterns.ts), guppy.ts (+ guppyTails.ts, guppyPatterns.ts), neonTetra.ts,
                         glofish.ts, tigerBarb.ts, fancyGoldfish.ts, kuhliLoach.ts, silverDollar.ts, balaShark.ts, angelfish.ts, arowana.ts, piranha.ts, flowerhorn.ts
    rigs/                hand-built models with their own parts and animation: dwarfFrog.ts, axolotl.ts, muskTurtle.ts
  models/critters/       shrimp, snail, crab & crayfish models: kit.ts (blobs, limbs, spiral shell loft) · shrimp.ts · snail.ts · crab.ts ·
                         index.ts (assembly + leg / feeler / claw / pincer / tail animation)
  models/plants/         ribbonGrass.ts · fernStem.ts · swordPlant.ts · javaMoss.ts · anubias.ts · duckweed.ts (+ kit.ts)
  models/decor/          pebbleRocks.ts · stoneArch.ts · castle.ts · driftwood.ts · treasureChest.ts ·
                         shipwreck.ts · clayPot.ts · sunkenStatue.ts · baskingPlatform.ts · pirateShip.ts · pineappleHouse.ts · blackSeiryu.ts (+ kit.ts)
  models/gear/           bubbler.ts · heater.ts · chiller.ts · filter.ts · light.ts (Lv 1–3 looks) · feeder.ts · lid.ts (+ kit.ts, tankKit.ts)
  models/items.ts        registry: catalog id → plant / decor / gear model
  models/particles.ts    tiny shared shapes for bubbles, food, algae, waste
  entities/pets/         the pet classes (see "Pet classes" below)
    index.ts             createPet(): the one place pets are made (picks the class for the species, then places it)
    world.ts             PetWorld (what a pet can see and do in the tank) · Obstacle + hollow-decor collision
    pet.ts               Pet: stats, saving, model, swimming physics, sleep, tint, death; traits the game asks about
    fish.ts              Fish: swim AI (wander, food, school, beg, gasp, curiosity, idle play, chases, night rest)
    critter.ts           Critter: crawl on gravel and glass, graze algae, hop-swim, tuck in at night, player control
    shrimp.ts · snail.ts what differs between shrimp and snails (remains, dash, withdrawing into the shell)
    species/             Betta · Guppy · Tetra (also GloFish) · SilverDollar · Goldfish · DwarfFrog · Axolotl · MuskTurtle: each species' own habits
  controls/player.ts     2D↔3D camera rig + player swim controller + dash (costs hunger; none for snails)
  controls/noclip.ts     debug free-fly camera, switched on from the hidden Debug panel
  systems/environment.ts water simulation
  systems/daynight.ts    6-minute day / 6-minute night cycle, night tint, in-game clock, parents' visit schedule
                         (the night tint turns lamp-warm and lighter while the room's ceiling light is on)
  systems/particles.ts   food + bubble instanced pools (food is saved)
  systems/cleaning.ts    algae + waste, scrubbing, nibbling
  systems/glowHalos.ts   night glow for GloFish: screen-blended halos above the night tint
  systems/ripples.ts     surface ripples: food landing, gulps, bubble pops (instanced shader wave packets that ride the surface and bounce off the glass)
  systems/shells.ts      empty shells left by snails that died: sink, save, scrub for coins
  systems/items.ts       placing plants/decor/gear, obstacles, drag-to-move (decor and gear), uprooting
  ui/bubbleWipe.ts       bubble loading screen (start, Pet Store doors, tank upgrades and switching)
  ui/bubbleBoot.ts       inlined boot script that puts the bubble screen up before the game loads
  ui/hud.ts              gauges (shown in the Tank panel), gauge warnings, money, notification banners (tap or flick up to dismiss), floating +$
  ui/icons.ts            SVG icon set, soft duotone (all UI icons; no emoji)
  ui/panels.ts           Supplies, Tank (Pets cards, Water gauges, Equipment), My Tanks (every tank: go, rename) + Settings (graphics, sound, updates, start over)
                         + the hidden Debug panel (money, time, water, game speed, pet spawner with look pickers)
  ui/swipeTabs.ts        tab row with a sliding highlight + swipe between pages (Supplies, Tank)
  ui/joystick.ts         3D controls (joystick, buttons, keyboard, drag-look)
  ui/thumbs.ts           shop thumbnails rendered from the real models
  ui/players.ts          multiplayer UI: first-start name prompt, Friends sheet (add friend, friends, offers, their tanks), visit bar, pet pickers
  ui/photo.ts            your own picture for the sideboard frame: shrinks it to a small JPEG, and its popup
  ui/pip.ts              picture-in-picture (desktop Chrome / Edge): moves the tank's canvas into a floating window and back
  ui/noZoom.ts           blocks double-tap / pinch zoom on phones
  store/petStore.ts      Pet Store: 3D shop tanks on shelves, swipe between them, tap a fish, Buy / Back
  store/stock.ts         random limited stock, deliveries, out of stock
```
