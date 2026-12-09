# Splashscreen Wiki

Everything about the game: how to play, how the tank works, the fish, the shop, and how the code is laid out.
For setup and hosting, see the [README](README.md).

## Contents

1. [What the game is](#what-the-game-is)
2. [How to play](#how-to-play)
3. [Money (allowance)](#money-allowance)
4. [The tank simulation](#the-tank-simulation)
5. [Fish](#fish)
6. [Species behaviour and needs](#species-behaviour-and-needs)
   - [Shrimp & snails](#shrimp--snails)
7. [Day and night](#day-and-night)
8. [Sickness, medicine and death](#sickness-medicine-and-death)
9. [Pet Store](#pet-store)
10. [Supplies](#supplies)
11. [Bettas in depth](#bettas-in-depth)
12. [Saving and time away](#saving-and-time-away)
13. [Graphics, sound and haptics](#graphics-sound-and-haptics)
14. [Mobile and desktop UI](#mobile-and-desktop-ui)
15. [Technical notes](#technical-notes)
16. [Project layout](#project-layout)
17. [Adding content](#adding-content)
18. [Roadmap](#roadmap)

---

## What the game is

A mobile-friendly pet fish care game built with **Bun + Three.js only**. Every visual (fish, plants, rocks,
castle, bubbles, food, algae, gravel, water, even the app icon) is generated in code from geometry and vertex
colors. There are **no image or texture files** in the project.

You're a kid looking after a fish tank. Feed your fish, scrub the glass and keep the water healthy. Your parents
drop by at random times during the day (8 AM to 8 PM in-game) and pay allowance for good care. Spend it at the Pet Store: browse its tanks for new fish, shrimp and snails, or pick up
plants, decor, tank backgrounds, substrates, gear, food and medicine from Supplies. Neglect has consequences: pets
get sick, and if it goes on long enough they can die. A new game starts with **one random fish** (a betta, guppy, neon tetra or goldfish; never a
loach, silver dollar, frog, shrimp or snail) in an empty **Small** tank with **no filter**, **no lid** and $5.00, so every plant, decor piece and bit of gear (the Lv 1 filter included) is something you buy. If your tank is
empty and you can't afford even the cheapest pet, it's [game over](#game-over).

---

## How to play

### 2D front view (default)

Feed, Clean and Move are **toggles**: tap one to switch it on, tap it again (or press `Esc`) to switch it off. With none on, the game is in **look mode** (there is no Look button): tap a fish to swim as it (3D mode), tap a dead fish to say goodbye, tap an uprooted plant to replant it, and drag to look round the tank.

| Tool | Key | What it does |
| --- | --- | --- |
| **Feed** | `1` | Tap the water to drop one pinch of flakes or a treat pellet. **Drag** to sprinkle a trail (one pinch about every 34 px). Every pinch costs food, and what isn't eaten rots into poop, so don't overfeed. Hold on a fish to swim as it. |
| **Clean** | `2` | Drag to scrub algae off the glass and vacuum poop and empty snail shells off the gravel. |
| **Move** | `3` | Drag plants and decor left/right. Drag up/down to push them back or bring them forward. Items stop at the glass. Tap a plant or decoration to select it: a bar shows its name, with a **Remove** button on the right that takes it out of the tank for good (it asks first, and there is no refund); a tap on the tank turns the selected item a step, as do the `R` key and the mouse wheel. Gear moves too: the **air bubbler** goes anywhere on the gravel (its airline and bubble stream come along), the **heater** and **chiller** slide left/right along the back glass, and the **filter** slides along the back rim (its outflow bubbles follow). The **tank light** hangs under the lid and doesn't move. Gear spots are saved. |
| **Tank** | `Tab` | The Tank panel, in three tabs you tap or swipe between like Supplies: **Pets** (your fish list), **Water** (the six gauges, filter and population) and **Equipment** (target temperature and the heater/chiller/bubbler/light switches). |
| **Shop** | `S` | Opens the Pet Store (fish tanks on shelves) with a button to Supplies. |

`Esc` closes any open panel.

The top-left shows your allowance, with the **pause** and **gear** (Settings) buttons side by side below it. The
top-right shows the [in-game clock](#day-and-night).

### Pause

The pause button freezes the whole game: fish, hunger, water, food and the check-in timer. The HUD is hidden and a
dim "Paused" message shows; **tap anywhere** (or press `Esc`) to resume. Panels close when you pause, and the shop,
3D mode and tank taps are blocked until you resume. Pause is saved: a game closed while paused reopens paused, and the
time it was closed doesn't count against the tank (no [time-away](#saving-and-time-away) catch-up). The restart after
buying a bigger tank is the exception: it always reopens unpaused.

### Settings

The gear opens Settings, a side sheet on desktop and a bottom drawer on phones:

- **Music:** on/off switch and a volume slider.
- **Sound effects:** on/off switch and a volume slider.
- **Graphics:** **Auto**, **Low** or **High**, applied live (see [Graphics, sound and haptics](#graphics-sound-and-haptics)).
- **Haptics:** on/off switch for a short vibration on feeding, buying and earning. Android browsers vibrate; on iPhone
  (iOS 18 or later) it's a light system tick instead. On browsers that can do neither the switch is greyed out and says so.
- **Reduce motion:** on/off switch that cuts the animations: panels and banners appear at once, the floating +$ fades
  in place instead of rising, and the bubble loading screen becomes a plain fade. Until you touch it, it follows the
  device's own reduced-motion setting.
- **Left-handed 3D controls** (touch screens only): moves the fish cam's joystick to the right, and the dash button,
  close (X) button and pet card to the left.
- **Updates:** **Check for updates** saves your tank and reloads the game, picking up the newest version if there is one.
- **Saved data:** **Export** downloads your tank as a `.json` file; **Import** asks you to confirm, then replaces the current tank with a file you pick and reloads. A file that isn't saved-game data is refused with a message.
- **Start over (reset save):** an in-game confirmation popup, then it wipes the tank and begins a new one with a random starter fish
  and the beginner kit ($5.00, Small tank). Music, sound, graphics, haptics, motion and layout settings are kept.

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
  [thank-you gift](#rehoming-gifts)). **Less** closes them.

### 3D fish cam

- **Mobile:** left joystick (right, with Settings → Left-handed 3D controls) to swim and turn, drag the screen to look around and tilt (swim forward to rise or dive),
  the wind button to dash (the ring shows the cooldown), the close (X) button to exit.
- **Desktop:** `W`/`S` or `↑`/`↓` swim, `A`/`D` or `←`/`→` turn, mouse drag to look and tilt, `Space`/`Shift` dash (holding the key doesn't repeat it),
  `Esc` exit.
- **Eating:** the pet you're playing eats any food that touches its mouth or head (a slightly bigger reach than
  the AI fish get), even when it's nearly full. Food lying on the gravel counts: swim just over it.

**Look and feel.** The 3D HUD fades in while the camera swoops toward the fish (no white boxes popping in). Thin fins fade
softly when seen edge-on and have soft rims, so they never show as hard slivers. Lighting is soft and even. Looking out of
the tank shows the living room (sideboard, lamp, rug, sofa, side lamp and a plant; a distant room shell is drawn only
in 3D view), not a void. The room's hanging ceiling light disappears while the orbiting camera swings right past it, so it never gets sliced by the camera.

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

---

## Money (allowance)

Money is shown beside the ring in the top-left. Ways to earn:

| Source | Pay |
| --- | --- |
| Feeding a **hungry** fish (per flake piece eaten) | $0.05 |
| Feeding a hungry fish a pellet | $0.20 (a pellet costs $0.25) |
| Scrubbing an algae spot | $0.02–$0.08 (about $0.05 for an average spot; bigger spots pay more) |
| Vacuuming a poop | about $0.06–$0.17 (about $0.10 average; bigger fish leave bigger poop that pays more) |
| Scrubbing up an empty snail shell | $0.20 |
| Skimming duckweed | $0.08 per full raft's worth skimmed off (paid in small steps as you brush) |
| **Parent check-in** at random times between 8 AM and 8 PM in-game (the ring around `$`) | up to $2.50 |

Poop size follows the fish's size (species size times its own 0.85–1.15× variation), so a big goldfish leaves a
big poop and a tetra a tiny one. Uneaten rotted food leaves small poop. Bigger poop and bigger algae spots also give
back more cleanliness when scrubbed.

The check-in score combines cleanliness, oxygen, temperature comfort, fish happiness and hunger. Below roughly 45%
the parent says the tank "needs some love" and pays nothing. Overcrowding cuts the payout. Only living fish count
toward the check-in, and an empty tank earns no allowance.

Mom or Dad drop by at random times, but only while they're up: **8 AM to 8 PM** on the in-game clock. Each visit
comes 1 to 3½ in-game hours (30 to 105 seconds) after the last, so about 5 to 6 visits a day, never at night. A
visit that would land after 8 PM moves to between 8 and 9:30 the next morning. The ring around `$` fills toward
the next visit: faster when it's soon, slowly overnight. Pausing stops it, like the clock.

### Rehoming gifts

When you give a fish to a friend, the friend sometimes sends a thank-you gift, based on the fish's condition (the
average of its health, happiness and hunger; a sick fish counts as zero):

- The **chance** is 0% at or below 40% condition and rises to 100% for a perfectly kept fish.
- Hunger counts as fully met at 50% fullness, so a pet doesn't have to be stuffed to score well.
- The **amount** is the fish's price × condition × 0.15 (0.05 for pets bred in your own tank), rounded to $0.05 (minimum $0.05). A healthy $12 betta gives up
  to about $1.80.

### Game over

If there are **no living pets, no dead ones left in the tank** (you have to say goodbye to them first), and you have
**less money than the cheapest pet** (a $0.80 pond snail), a *Game over* screen appears with a **Start over** button.
If you can still afford one, the game carries on.

---

## The tank simulation

The six gauges (cleanliness, oxygen, temperature, population, hunger and happiness) live at the top of the **Tank**
panel. They aren't on the main screen: instead a **warning notification** appears when one slips into trouble ("Your fish
are getting hungry. Time to feed them!"), at most once every 90 seconds per gauge.

- **Cleanliness** drains from fish waste (bioload), poop on the gravel and rotting food, and faster when overcrowded
  or when a dead fish is still in the tank. A filter slows it (with none, the water gets dirty noticeably faster). Algae spots on the glass and a green water tint
  follow it (algae only starts below 90%; a starter tank takes about an hour to get really dirty). Scrubbing
  restores it, and so does a fish nibbling algae.
- **Oxygen** is used by fish (more when hot or crowded). It returns from surface exchange (better with a stronger
  filter), live plants (×1.3 / ×1.5 / ×1.7 with the Tank Light on at Low / Medium / High) and the air bubbler. When oxygen is low, fish gasp at the surface and move sluggishly.
- **Temperature** drifts with the room's day cycle. The heater and chiller pull it toward your target. Cold makes
  fish slow. Hot makes them jittery and stressed, and uses more oxygen. Each species has its own comfort range.
- **Population** is total fish bioload against capacity. Capacity is `4 + 2.5 × (filter level − 1) + 0.5 × plants`, or `3 + 0.5 × plants` with no filter
  (up to 8 plants count). Overcrowding speeds up dirt, drains oxygen, lowers happiness and cuts allowance.
- **Food** that isn't eaten sinks, rots on the gravel and turns into waste.

Limits depend on the [tank size](#tank-sizes-and-the-lid): Small **12 pets / 10 plants + decor**, Medium **30 / 16**, Large **40 / 24** (pets are fish, shrimp and snails together; gear is separate).

---

## Fish

Each fish has **hunger**, **happiness** and **health**.

- Hungry fish beg at the top of the tank. Fish race toward food.
- Happiness follows food, cleanliness, oxygen, temperature, crowding and the species' own needs.
- Neglected fish turn pale and list sideways when sick.

### Species

| Fish | Scientific name | Price | Likes | Bioload |
| --- | --- | --- | --- | --- |
| Betta | *Betta splendens* | $12 | 24–29 °C | 1 |
| Fancy Guppy | *Poecilia reticulata* | $6 | 22–28 °C | 0.6 |
| Neon Tetra | *Paracheirodon innesi* | $4 | 21–27 °C | 0.4 |
| Fancy Goldfish | *Carassius auratus* | $15 | 18–24 °C | 2 |
| Kuhli Loach | *Pangio kuhlii* | $7 | 24–30 °C | 0.5 |
| GloFish Tetra | *Gymnocorymbus ternetzi* | $6 | 21–27 °C | 0.5 |
| Tiger Barb | *Puntigrus tetrazona* | $6 | 22–27 °C | 0.6 |
| Axolotl | *Ambystoma mexicanum* | $35 | 14–21 °C | 1.4 |
| Silver Dollar | *Metynnis argenteus* | $9 | 22–28 °C | 1.2 |
| African Dwarf Frog | *Hymenochirus boettgeri* | $8 | 22–28 °C | 0.4 |

**Sizes** are sensible rather than true to life (real goldfish and silver dollars would crowd these tanks), with the
betta as the yardstick: goldfish about 1.4× its length, silver dollar 1.3×, kuhli loach 1.1×, guppy 0.7×, neon tetra
and dwarf frog 0.5×. Shrimp run from about 0.3× (cherry, crystal) to 1× (vampire), and snails from about 0.15× (pond)
to 0.35× (mystery). Each pet also varies 0.85–1.15× from its seed. The sizes are the `size` values in `SPECIES`.

Each species is one fixed, hand-authored low-poly model with smooth shading and soft gradients. Bettas are the
exception: every store betta has its own random look (see [Bettas in depth](#bettas-in-depth)).

---

## Species behaviour and needs

All fish share a swim AI (wander, chase food, beg, gasp, school, avoid walls and decor). On top of that each species
behaves differently when nothing urgent is going on.

| Species | Behaviour | Needs |
| --- | --- | --- |
| **Betta** | Territorial loner. Flares and chases other bettas first, and otherwise often goes after any tank mate that swims close; the victim bolts away, and each catch nips it (−7 health, −12 happiness). Swims up every 45–90 s to gulp air, over a plant when there is one, leaving a small bubble nest. | Plants to hide in, and no other betta. |
| **Fancy Guppy** | Playful: quick darts in random directions and games of tag with other guppies. Nervous around bettas. | Plants for cover, and a betta-free tank. |
| **Neon Tetra** | Swims in a tight school: matches headings, stays together, keeps a little space. Scatters when a betta flares nearby or a fast fish swoops past. | A school of 3 or more tetras. |
| **GloFish Tetra** | Schools like the neon tetra and is startled the same way. Comes in six colours: Starfire Red, Cosmic Blue, Electric Green, Sunburst Orange, Galactic Purple and Moonrise Pink; any mix schools together. | A school of 3 or more GloFish. Tiger barbs and bettas make it nervous. |
| **Tiger Barb** | Fast, striped shoaler. Unhappy kept in a small group. | A school of 5 or more tiger barbs. A betta in the tank makes it edgy. |
| **Axolotl** | Rare in the store (about 1 delivery in 4 brings one) and sold on the Amphibians shelf. Slow, gentle, loves cool water. **Only eats treat pellets**: it ignores flakes. Five colours: Wild Type, Leucistic, Golden Albino, Melanoid and Copper (the last three cost extra). | Cool water (14–21 °C, so a chiller helps), treat pellets, some plants. Tiger barbs stress it badly (they nip its gills); a betta stresses it too. |
| **Silver Dollar** | Peaceful shoaler: swims in a school like the tetras, cruising the middle of the tank. Every 25–50 s it swims to a plant and nibbles it for about 6 seconds (leaf bits drift off, now and then it leaves a little waste, and about 1 bite in 25 chews the plant loose; tap it to replant, like a goldfish dig). | A school of 3 or more silver dollars, and an uncrowded tank. |
| **African Dwarf Frog** | Gentle, fully aquatic frog that kick-glides around the bottom. Nocturnal: it dozes by day (resting on the gravel or floating at the surface) and is busier at night. Every minute or so it swims up to gulp air, and now and then it noses slowly along the gravel sniffing for food. | Plants to rest on, and 2 or more dwarf frogs. |
| **Kuhli Loach** | Shy, slinky bottom dweller that wriggles along the gravel and between plants. | Plants to hide in, and 2 or more kuhli loaches. |
| **Fancy Goldfish** | Messy bottom-feeder: pecks the gravel (kicks up sand), leaves extra waste, eats more, and sometimes digs up a plant. | An uncrowded tank, and cool water. |

### Shrimp & snails

Shrimp and snails are pets too. They share the fish stats (hunger, happiness, health, sickness) and the Pet Store, but
crawl on the gravel and the glass instead of swimming. Models are built in code (`src/models/critters/`) and their
behaviour lives in `src/entities/pets/critter.ts` (with `shrimp.ts` and `snail.ts` for what differs).

| Pet | Scientific name | Price | Likes | Bioload | Looks |
| --- | --- | --- | --- | --- | --- |
| Cherry Shrimp | *Neocaridina davidi* | $2.50 (+) | 20–27 °C | 0.25 | Red, Orange Sunkist (+$0.50), Yellow (+$0.50), Blue Dream (+$1.50, rare) |
| Amano Shrimp | *Caridina multidentata* | $4 | 22–27 °C | 0.4 | Clear, speckled, dashed back stripe |
| Bamboo Shrimp | *Atyopsis moluccensis* | $11 | 22–27 °C | 0.8 | Big, tan, fan hands. **Controllable** |
| Vampire Shrimp | *Atya gabonensis* | $14 | 22–27 °C | 0.9 | Big, dark, speckled, fan hands. **Controllable** |
| Ghost Shrimp | *Palaemonetes paludosus* | $1.50 | 20–28 °C | 0.3 | Glass-clear |
| Crystal Red Shrimp | *Caridina cantonensis* | $6 | 21–25 °C | 0.3 | Red and white bands. Fussy: its happiness drops when cleanliness is below 75%. Doesn't breed |
| Nerite Snail | *Neritina spp.* | $3.50 (+) | 21–28 °C | 0.35 | Zebra or Tiger (+$0.50) |
| Mystery Snail | *Pomacea spp.* | $6 (+) | 20–27 °C | 0.7 | Gold, Ivory, Blue, Purple. Big. **Controllable** |
| Ramshorn Snail | *Planorbidae* | $1.50 (+) | 20–28 °C | 0.25 | Brown, Red, Pink, Blue |
| Malaysian Trumpet Snail | *Melanoides tuberculata* | $1 | 20–28 °C | 0.25 | Tall cone shell |
| Assassin Snail | *Clea helena* | $4.50 | 22–28 °C | 0.3 | Yellow and brown spiral bands |
| Bladder & Pond Snail | *Physa & Lymnaea spp.* | $0.80 | 18–26 °C | 0.25 | Thin honey shell |
| Freshwater Pom Pom Crab | *Ptychognathus barbatus* | $7 | 22–28 °C | 0.25 | Fluffy pom-pom claws. Peaceful with fast fish; may grab slow fry or very small shrimp |
| Panther Crab | *Parathelphusa pantherina* | $14 | 22–28 °C | 0.6 | Big, spotted, semi-aggressive. Eats snails, shrimp and slow or bottom-dwelling fish. **Controllable** |
| Dwarf Crayfish | *Cambarellus species* | $9 (+) | 18–26 °C | 0.35 | Orange (+$0.50), Brown / Tan, Chocolate (+$0.50), Blue (+$1.50, rare); striped or marbled. May nip slow long-finned fish or baby shrimp. Breeds in a clean tank |

- **Moving about:** they graze the gravel, climb the front and back glass (you see their feet from outside), and
  shrimp take short swims, or swim up to floating food. New pets plop in from the top and sink to the gravel.
- **Clean-up crew:** they scrape algae off the glass (cleanliness goes up), eat leftover food on the gravel, and give a
  little free cleaning by grazing. Grazing also keeps their hunger from running out in a healthy tank.
- **Population:** they count toward bioload (babies count less), so a crowd of them can still overcrowd the tank.
- **Breeding:** ramshorn, trumpet and pond snails multiply when the tank is dirty (below 70% clean) or has lots of
  leftover food; cherry shrimp breed when the tank is clean, warm enough and everyone is happy and fed. Babies start
  at 40% size and grow up in about 3 minutes. Each species has a cap (8 snails, 10 cherry shrimp) and the tank still
  has the overall pet limit for its size. A check runs about every 25 seconds.
- **Assassin snails:** about every 40 seconds an assassin snail may eat a pest snail (ramshorn, trumpet or pond),
  smallest first, unless it is full. Nerites and mystery snails are safe. The victim's empty shell sinks to the gravel.
- **Empty shells:** a snail that dies (of neglect, or eaten by an assassin snail) leaves no body. Its empty shell,
  in the snail's own colours, sinks and lies on the gravel. Each shell dirties the water like two poops until you
  scrub it up with the Clean tool for $0.20 (and a little cleanliness).
- **When a shrimp dies** it vanishes in a little puff of bubbles: nothing to remove. But its remains break down
  unseen: cleanliness drops 6 points at once, and for the next 2 minutes the water dirties as fast as with a
  floating dead fish, so algae spreads on the glass. Several dead shrimp stack. A dead shrimp in an older save
  is removed on load.
- **Controlling them (3D cam):** only the big ones: bamboo shrimp, vampire shrimp and mystery snail. Tapping a tiny pet
  shows a message instead. Walk with the joystick and turn with the view. Shrimp swim when you push forward while
  looking up, or boost with a tail flick; snails can't dash (the dash button is hidden). Controlling a pet on the glass drops it to the gravel.
- **Store:** each has its own tank. They are shown a touch bigger than at home so you can see them.

### Needs and happiness

Each species has a "needs score" from 0 to 1. Unmet needs reduce happiness by up to 30%:

- **Betta:** −0.4 with no plants, −0.4 if another betta is in the tank.
- **Guppy:** −0.3 with no plants, −0.35 if any betta is in the tank.
- **Tetra:** drops to 0.3 if alone, 0.65 with only two tetras, and −0.2 if any betta is in the tank.
- **Goldfish:** falls as the tank gets crowded past 85% of capacity, and −0.2 if any betta is in the tank.
- **Silver dollar:** drops to 0.35 if alone, 0.7 with only two, and falls as the tank gets crowded past 85% of capacity.
- **Kuhli loach:** −0.4 without another kuhli loach, −0.25 with no plants.
- **African dwarf frog:** −0.35 without another dwarf frog, −0.25 with no plants.
- **Crystal red shrimp:** falls as cleanliness drops below 75% (up to −0.6).

The score never goes below 0.2. A pet's current complaint shows as the amber line on its card in Tank → Pets, for
example "Lonely! Neon tetras need a school of 3 or more".

### Everyday behaviours (all species)

- **Curious:** when you swim as a fish, nearby fish may circle yours for 4–9 seconds, then lose interest for a while.
  Guppies and goldfish are curious more often than bettas.
- **Nibbling algae:** a fish swims to the glass and eats an algae spot, which cleans the tank a little.
- **Feeding crowd:** when you drop food, fish within about 6 units may swim over to the spot and hover under it for
  a few seconds, even when they aren't hungry (guppies and goldfish more often than bettas). Sleeping and sick fish ignore it.
- **Surface ripples:** food landing, a fish snapping food or gulping air at the top, and bubbles popping all leave
  ripples on the water surface (`systems/ripples.ts`). Each splash is a soft wave packet drawn in a shader: a bright
  crest with a faint shadow just inside it, then a few wavelets ringing down behind, spreading fast at first and then
  slowing as it fades. The ripples ride the same rolling waves as the surface, stop at the glass and bounce back off it
  as fainter mirrored rings, and show from below too in the fish cam.
- **Food variety:** every flake and pellet gets its own size and shade (flakes vary more than pellets), picked from its
  random seed, so a pinch of food never looks like identical copies (`systems/particles.ts`).
- **Bubbler play:** fish dart around the stream when the air bubbler is running.
- **Night rest:** between 9 PM and 7 AM on the [in-game clock](#day-and-night) pets settle down (the blue tint fades
  in from 4 PM and is full by 6 PM).
  - **Fish** swim at a quarter speed to a resting spot and drift around it: among the leaves of the nearest plant;
    with no plants, low down behind the nearest decor (or beside it, when it's against the back glass); with no
    plants or decor, just over the gravel near where they are.
  - **Shrimp and snails** climb down off the glass, stop swimming, and walk at half speed to a quiet spot on the
    gravel: at the foot of the nearest plant or snug against decor, else a back corner. There they sleep for 8–16
    seconds at a time, shuffling a little in between. At 7 AM they're up and about again.
  - **Sleep pose:** once a pet reaches its spot it slowly falls asleep. Fins and tail are held almost still (just a
    slow breathing ripple), shrimp legs and feelers barely stir, and colours fade to a duller, greyer
    shade, like real fish at night. **Snails withdraw into their shell:** the foot and head shrink inside, and the
    shell settles onto the gravel, tipped a little. They come back out when they wake. They wake up quicker than they fall asleep.
  - **What wakes them:** food (fish below 80% full; shrimp and snails only below 40% at night), low oxygen, being
    hungry enough to beg, or being chased. Sick pets don't sleep. The pet you're playing is always awake.

### Duckweed growth

Duckweed is the one plant that grows. Each raft swells from a small patch to full size in about 6 minutes in clean
water (up to about 2.5× slower in dirty water, and 25% faster under the Tank Light). At full size it **buds** a small
new raft nearby (up to 6 rafts, and only while there is a free item slot) and shrinks back a little. With no room to
bud it keeps swelling, up to 1.6× size. Bigger rafts make more oxygen, but when the rafts cover more than about 2
"rafts' worth" of the surface they smother the water's gas exchange (up to −60% surface oxygen), and a toast tells
you to skim it. Keep it in check by:

- **Skimming:** with the Clean tool, brush over a raft. Each pass shrinks it, and a raft that gets too small is removed. It pays a little (see [Money](#money-allowance)) but doesn't add cleanliness.
- **Fish:** silver dollars (and, less often, goldfish) swim up and nibble it. Each bite shrinks a raft, and one that is
  eaten up disappears.

Raft sizes are saved with the tank.

### Uprooted plants

A goldfish digging near a plant can dig it up, and a silver dollar nibbling one can chew it loose. The plant lies on its side and makes no oxygen until you tap it with
look mode to replant it.

---

## Day and night

The tank has its own day/night cycle: **6 minutes of day, then 6 minutes of night**. The last minute of each
period is a dusk (or dawn) that fades the blue night tint in (or out): 4 to 6 PM and 4 to 6 AM on the clock. At night the tint covers the 3D view (the
buttons and gauges stay bright), and a notification announces dusk and dawn. The top-right **clock** shows the in-game time: the 12-minute cycle is a 24-hour day, with
day from 6 AM to 6 PM and night from 6 PM to 6 AM. The cycle runs off the saved play time, so it continues where you
left off, a new game starts in daytime, and it stops while paused.

The **Pet Store is open from 8 AM to 8 PM** in-game. Outside those hours the Shop button is grayed out, and tapping it shows a "closed" message instead of opening it.

---

## Sickness, medicine and death

1. **Getting sick.** When a fish's health falls below 30 it turns sick: pale, listing and slower. Health drops when a
   fish is suffering (very unhappy, starving or low oxygen).
2. **Medicine.** A sick fish does **not** recover by waiting. Good care keeps it from getting worse, but it needs
   medicine. Buy **Fish Medicine ×2** ($4) in Supplies → Food & Care, then press **Give medicine** on the fish's card in Tank → Pets.
   Treatment lasts 45 seconds and heals fast while the water is good. At 55% health the fish is well again. Bad
   water still hurts a medicated fish.
3. **Very weak.** If health stays at zero for 90 seconds you get a warning.
4. **Death.** If health stays at zero for 240 seconds (4 minutes), the fish dies. It turns grey, flips belly-up and drifts to the
   surface. The fish you're swimming as can't die. A snail instead leaves its
   [empty shell](#shrimp--snails) on the gravel to scrub up, and a shrimp simply vanishes (see below).
5. **Goodbye.** Tap the dead fish (in look mode) to remove it. Dead fish are saved with the tank.
6. **Neglect has a price.** A dead fish makes the cleanliness drain much faster (algae blooms) and, after about
   90 seconds, drops waste. Dead fish don't count toward population or check-ins.

---

## Pet Store

The Shop button opens the Pet Store: real tanks standing on wooden shelves, one tank per species, one shelf per section:
**Fish** on top, **Invertebrates** (shrimp and snails) in the middle and **Amphibians** (the African dwarf frog and the
axolotl) at the bottom. A tag on the shelf edge under each tank names the pet in it, and the header shows which shelf you're on. A species' shelf comes
from `section` in its data file (default: fish for fish, invertebrates for shrimp and snails; `STORE_SECTIONS` in
`config/store.ts` lists the shelves). It is open 8 AM to 8 PM in-game; when it is closed the Shop button shows a message instead.

- **Shuffled and cycled shelves:** a shelf holds at most **8 tanks** (`STORE.maxPerShelf`). Every **20 real minutes**
  (`STORE.rotateMinutes`) each shelf is reshuffled into a new order. A section with more than 8 species (the
  invertebrates) shows 8 at a time: a window that slides along a fixed shuffled order, so every species keeps coming back
  (with 12 invertebrates, each is out in two rotations of every three). The lineup follows from the clock
  (`shelfLineup` in `store/stock.ts`), so it needs no saving and survives a reload; the shelves change when you next
  walk in, never under you while you browse. Species off the shelves keep their stock and deliveries.

- **Going in and out:** the bubble loading screen plays when you enter and leave the store, covering the switch.
- **Browse:** swipe left/right to move along a shelf and up/down to change shelf (or use the arrow keys). Pinch, scroll or `-` / `+` to switch between one tank and a block of four.
- **Pick:** tap a fish. It swims up to the front glass and turns side-on, a soft glow ring marks the selected fish, and a card shows its look, scientific name,
  price and what it needs, with **Buy** or **Back**. What you see is exactly what you buy.
- **Limited, random stock:** each tank holds a few fish. Bettas arrive with a random tail, pattern, colour and band, guppies with a random tail, pattern and colour.
  Rarer looks cost more (betta: Koi, Marble, Crowntail, clear band, Mustard Gas; guppy: Cobra, Mosaic, Double Sword, Lyre, Multicoloured).
- **Deliveries:** every 8 minutes each unsold pet has a 40% chance of having "sold" while the truck was away; the
  rest stay and the tank is topped up. If every pet sold, there is a 20% chance the delivery brings none. Every tank
  starts stocked on your first visit.
- **Out of stock:** an empty or sold-out tank has a big *OUT OF STOCK* tag across its glass, and its next delivery comes sooner (3 minutes).
  A delivery waits while you're looking at a pet in that tank.
- **Supplies:** the button in the top-right opens the Supplies shop.

Stock is saved, so the same fish are still there when you come back before the next delivery.

---

## Supplies

The shop has three tabs, in this order: **Food & Care** (food and medicine), **Decor** (sections for plants,
decorations, backdrops and substrates) and **Gear**. They sit side by side in one fixed row (icon over a label)
that always fits the screen. Tap a tab, or **swipe the items left or right** to move to the next one: the dark highlight follows your
finger and the new page slides in from that side. The first time Supplies opens on a device, the items nudge
sideways with a "Swipe to switch tabs" tip. Plants show their scientific name on the card.

| Tab | Item | Price | Effect |
| --- | --- | --- | --- |
| Decor | Ribbon Grass (*Vallisneria spiralis*) | $3 | Tall swaying ribbons, +O₂ |
| | Fern Stem (*Microsorum pteropus*) | $4 | Leafy stems, +O₂ |
| | Sword Plant (*Echinodorus bleheri*) | $5 | Big broad leaves, ++O₂ (fish can't swim through it) |
| | Java Moss Carpet (*Taxiphyllum barbieri*) | $3.50 | A soft green mat for the floor, +O₂ |
| | Anubias (*Anubias barteri*) | $4.50 | Thick, dark, rounded leaves, +O₂ |
| | Duckweed (*Lemna minor*) | $2.50 | A raft of tiny leaves floating on the surface, +O₂. It floats at the water line (drag it sideways with the Move tool), so fish can't dig it up. It **grows and spreads** (see below). Silver dollars love to nibble it (it never gets chewed loose), and with no standing plant in the tank fish sleep under it at night and bettas blow their bubble nest beneath it |
| | Pebble Rocks | $2 | A cozy rock pile |
| | Stone Arch | $7 | Fish swim through it |
| | Castle | $10 | A tiny castle with towers |
| | Driftwood | $5 | Twisty old branch |
| | Treasure Chest | $8 | Gold coins and a gem inside |
| | Shipwreck | $12 | A sunken ship with a ragged sail |
| | Clay Pot | $4 | A cozy hideout on its side. It is hollow: small pets swim in through the mouth, and rest inside at night |
| | Sunken Statue | $9 | An ancient stone head, mossy at the base |
| | Pirate Ship | $15 | Chibi toy-style pirate ship: sheep-head figurehead with spiral horns, a pale-green sail with a skull and crossbones, striped back sail, crow's nests, anchor |
| | Pineapple House | $11 | A quilted pineapple hut: leafy crown, arched doorway and porthole windows with navy studded frames, a blue pipe. It is hollow: small pets swim in through the doorway, and rest inside at night |
| | Black Seiryu Stone | $6 | A craggy cluster of charcoal stones with thin white calcite veins |
| Gear | Air Bubbler | $8 | Big O₂ boost, fish play in its bubbles |
| | Heater | $10 | Warms water toward your target |
| | Chiller | $12 | Cools water toward your target |
| | Tank Light Lv 1 | $9 | LED bar hanging in the air gap under the lid, clear of the water (it shrinks to fit the Small tank). **3 brightness levels** (Low / Medium / High, set in Tank → Equipment): plants make +30% / +50% / +70% O₂, the night tint is softer, and the light shafts and the water's glow get stronger. The glow is a soft wash over the water only, so a brighter light lights the tank without brightening the whole room. **Too much light for your plants lets algae bloom**: the light "wants" about 1.5 / 2.5 / 3.5 plants (Low / Medium / High; duckweed rafts count), and each plant it is short of makes the water get dirty a little faster. A note in Tank → Equipment tells you when it is too bright. Without it the tank has no light at all: no lit lid strip and no light shafts |
| | Tank Light Lv 2 | $15 | Adds **RGB**: pick one of 8 preset colours or any colour with the picker. The bar's face, the lid strip, the light shafts and the tank's glow take the colour. **Plants use some colours better than others**: red and blue (and mixes like magenta) boost the plant oxygen up to ×1.2, white is ×1, and green is poor (down to ×0.55), as in real life |
| | Tank Light Lv 3 | $25 | Adds **Auto day / night**: with it on, the light shines by day and fades out over dusk, then fades back in at dawn, so you never have to switch it. A **Moonlight** option makes it glow a dim blue at night instead of switching off (no oxygen or algae effect) |
| | Tank Lid | $6 | Starts the game without one. Switch it on/off in Tank → Equipment (see [Tank sizes and the lid](#tank-sizes-and-the-lid)) |
| | Medium Tank | $15 | Bigger tank: 30 pets, 16 plants and decor, 1× capacity. The game restarts once to set it up |
| | Large Tank | $35 | Biggest tank: 40 pets, 24 plants and decor, 1.8× capacity. Needs the Medium Tank |
| | Auto Feeder Lv 1 | $15 | Sits on the rim (drag it sideways with the Move tool). Drops a pinch from your stock every 1–8 in-game hours (default 4, set in Tank → Equipment) and waits for morning rather than feeding at night. **Pick the food**: flakes or treat pellets |
| | Auto Feeder Lv 2 | $20 | Adds **portion control**: choose 1–5 pinches per feeding (needs Lv 1) |
| | Auto Feeder Lv 3 | $30 | Adds a **hunger sensor**: when a fish begs at the top of the tank (see below) it dispenses straight away, day or night, then rests 45 seconds so the food can be eaten. Switch it on or off in Tank → Equipment (needs Lv 2) |
| | Filter Lv 1 | $4 | Cleaner water, more capacity (you start without one) |
| | Filter Lv 2 | $10 | Cleaner water, more capacity (needs Lv 1) |
| | Filter Lv 3 | $20 | Best filter (needs Lv 2) |
| Food & Care | Flake Food ×25 | $1.50 | Floats, then drifts down slowly |
| | Treat Pellets ×10 | $2.50 | Sinks fast, extra filling and happy |
| | Water Conditioner ×3 | $3 | Use in Tank → Water: +20% cleanliness at once and dirt builds up at about a third of the speed for 3 minutes |
| | Fish Medicine ×2 | $4 | Cures a sick fish |

Gear is one per kind (owned gear shows *Owned* with a tick). Plants and decor can be bought repeatedly until the tank is full.

### Tank sizes and the lid

A new game starts with the **Small** tank (12 pets, 10 plants and decor, 0.85× capacity) and **no lid**. Saves from before
sizes existed keep the original tank, which is now called **Medium**. The sizes are bought in order in Supplies → Gear, as
one-time upgrades. The tank is built when the page loads, so buying one saves the game and restarts it once. Your pets,
plants and gear stay where they are and the tank grows around them.

- **Looking round the tank (look mode, lid off):** drag the water to swing the camera round to the side or up to the top.
  A light drag is a peek and springs back to the front view when you let go. A harder, longer drag stays where you leave
  it (once it's past 60% of the way to the side or top limit); drag back toward the middle to return to the front. There is no separate button. The other tools, and the 3D fish cam, always start from the front.
- **Zoom:** scroll the mouse wheel (or pinch the trackpad) over the tank, or pinch with two fingers on a phone, to zoom in and out. It works with every tool except Move over an item, where the wheel turns the item (hold Ctrl to zoom there). The fish cam has its own fixed view.
- **The Tank lid** is a $6 gear item. Once bought, **Tank → Equipment → Tank lid** turns it on and off. With the lid on, the
  dark hood is on the tank and the view is front-only. With it off (or before you buy it) you can look round the tank.
- **Escaping snails:** with the lid off, nerite and mystery snails (the ones that really climb out of open tanks) may go over
  the top, about 6% per 20 seconds each, or 12% when the water is under 50% clean (babies, sick snails and the one you're
  controlling stay put). The snail turns up on the sideboard beside the tank with a red "!" over it. **Tap it** in look mode
  (no tool switched on) to drop it back in; when it's off-screen the "!" waits at the edge of the screen and can be tapped instead. It crawls slowly meanwhile, and dries out
  after about 2½ minutes if nobody puts it back. It stays outside through a reload, and it still counts as your pet, so the
  game isn't over while one is waiting there.
- **An open tank also loses heat:** it swaps heat with the room about twice as fast as a lidded one.

### Backgrounds and substrates

Buy a look once, then switch between the ones you own with **Use**. The Classic Blue background and Sand substrate
are free and always owned. The choice is saved with the tank.

| Backgrounds | Price | | Substrates | Price |
| --- | --- | --- | --- | --- |
| Classic Blue | owned | | Sand | owned |
| Deep Ocean | $4 | | Black Sand | $3 |
| Coral Reef | $6 | | White Sand | $3 |
| Lava Cave | $6 | | Gravel | $4 |
| Sunset | $5 | | River Pebbles | $5 |
| Night Sky | $5 | | Neon Beads | $6 |
| | | | Volcanic Red | $4 |
| | | | Ocean Blue | $4 |

---

## Bettas in depth

A betta is described by a tail type, a colour pattern and a colour. Variant ids look like `crowntail-koi` or
`halfmoon-butterfly-blue`.

- **Tails** (`bettaTails.ts`): Halfmoon (180° spread) · Crowntail (fringed rays) · Plakat (short-finned) ·
  Veiltail (long and flowing) · Delta (broad fan)
- **Patterns** (`bettaPatterns.ts`): Solid · Marble (irregular splotches) · Butterfly (contrasting band on the outer
  fins) · Koi (orange, black and white patches). Patterned fish are never fixed: each fish has its own random seed
  (saved with it) that decides where Marble and Koi patches fall and where a Butterfly's band starts, how wide it is
  and how wavy its edge is. Solid fish of one colour look the same.
- **Solid colours** (15, grouped like real betta lines):
  - Reds: bright red, wine red, copper
  - Blues and greens: royal blue, steel blue, turquoise, green (copper and the steel/turquoise/green shades
    have an iridescent sheen)
  - Neutrals and lights: black (melano), opaque white, pastel
  - Warm and rare: mustard, super yellow, orange, purple, lavender
- **Butterfly:** a body / inner-fin colour plus an outer fin band
  - Classic bodies: bright red, royal blue, steel blue, black · Fancy: turquoise, orange, purple, pink, and two-tone
    Mustard Gas (blue body, mustard fins)
  - Band: white, pale yellow, or clear (truly see-through: per-vertex opacity; only fish with a clear band use a
    transparent material)
- **Marble combinations:** blue and white (pale halos around deep blue), red, white and black, black and white
  (panda), iridescent mix (turquoise with green and copper, metallic sheen)

---

## Guppies in depth

A guppy is described by a tail shape, a colour pattern and a colour. Variant ids look like `lyre-cobra-blue` or
`delta-solid-red`; an unknown or old id (such as the pre-designer `sunset`) falls back to a Red Delta.

- **Tails** (`guppyTails.ts`): Delta (broad triangle) · Fan (wide fan) · Veil (long and flowing) · Double Sword (two
  elongated extensions) · Round (circular) · Lyre (two curved extensions)
- **Patterns** (`guppyPatterns.ts`): Solid · Cobra (reticulated snakeskin chains) · Grass (small fine spots on the tail) ·
  Mosaic (large irregular patches) · Tuxedo (dark coloration over much of the rear body) · Half-black (dark rear half
  contrasting with the front). Cobra, Grass and Mosaic are one of a kind: a per-fish seed (saved with the fish) picks the
  markings. The other patterns look the same for every fish of a colour.
- **Colours:** red, blue, yellow/gold, green, purple, black, orange and multicoloured (cyan to orange to magenta).

---

## Saving and time away

Everything saves to `localStorage`: money, fish (including dead ones), items, gear, food, medicine, water state and
poop (with each poop's size), empty snail shells, food in the water (floating, sinking or on the gravel; after a break of a minute or more it has all sunk, and anything that sat on the gravel over 30 seconds has rotted into poop), the pet store's stock, the tank size, the tank lid and feeder settings, the Tank Light's level, colour and modes, snails waiting on the sideboard, and whether the game was paused. Music, sound, graphics, haptics, reduce-motion and left-handed choices are separate `localStorage` keys, so Start over and Import leave them alone. A save from before the Splashscreen rename (`fishtank.save.v1`) is still read.
You can move a tank between devices with **Settings → Saved data → Export / Import**.
Saves from before v2.1, when every tank came with a Lv 1 filter, keep it: it's added to their gear on load.

While you're away (capped at 1 hour, and not counted at all if you left the game paused) the tank gets a bit dirty
and the fish get a bit hungry, but never below 45% clean or 15% fullness from the time away alone (a tank that was
already worse than that stays as it was, never better). Fish can also
**sicken** while you're gone, within sensible limits:

- The first 20 minutes away are a free pass.
- After that health drains slowly, faster the hungrier the fish and the dirtier the water ended up. The most a fish
  can lose is 75 points, and its health never drops below 25 (the sick threshold is 30), so a long absence leaves it
  sick but alive. Happiness drops a little too.
- On your return a notification names the fish that got sick ("Gus got sick while you were gone!"). They then need medicine
  like any sick fish.

Fish still **cannot die** while the game is closed; they only die while it's open. A fish that is close to death
restarts its 240-second countdown after a reload. The day/night clock does not advance while you're away.

---

## Graphics, sound and haptics

**Graphics** (`src/graphics.ts`, Settings → Graphics) is one saved preference with three modes:

- **Auto** (default): phones (coarse pointer) start on Low, everything else on High. If High can't hold about 40 fps even at the
  lowest resolution for a few seconds, the game switches to Low, remembers it and shows a notice. Picking Auto again resets that.
- **Low:** soft grounding shadows under pets, a gentle vignette, resolution capped at 1.25×.
- **High:** adds light shafts from the lid (when the Tank Light is on), drifting motes, a finer second caustic layer on the gravel, rim-lit fish
  and up to full device resolution (capped at 2×, or 1.75× on touch screens).

Switching is live (shader uniforms change, no reload). Adaptive resolution runs on either mode: see [Technical notes](#technical-notes).

**Sound** (`src/audio.ts`) is synthesised with Web Audio, with no audio files. A calm generative aquarium music loop plays on its own bus, and
short effects (click, bubble, plop, pop, scrub, coin, buy, "nope", whoosh, welcome, notify, delivery) on another; the filter and bubbler add a
quiet ambient loop. Music and effects each have an on/off switch and volume. Browsers only allow audio after a tap, so it wakes on the first
gesture, and it rebuilds itself if the phone suspends audio (calls, lock screen, other apps).

**Haptics** (`src/haptics.ts`) buzz briefly for taps, coins, purchases and refusals, on browsers that support `navigator.vibrate`.
On iPhone (iOS 18+) each buzz instead clicks a hidden switch-style checkbox, which gives a single light system tick.

**Loading screen** (`src/ui/bubbleWipe.ts`): a screen of soap bubbles drawn on one canvas. They rise and swell until they fill the
screen, the scene changes behind them, then they pop one by one to reveal it. It's the first thing you see (`bubbleBoot.ts` is built
separately and inlined into the page, so it's up before the game has downloaded) and plays again for the Pet Store doors and the
tank-upgrade restart. With Settings → Reduce motion on it's a plain fade.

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

---

## Project layout

```
index.html               app shell + HUD markup
server.ts                static server for ./dist (bun run preview)
scripts/build.ts         production build + PWA manifest, icons and service worker
scripts/icon.ts          procedural app icon → PNG
src/
  main.ts                bootstrap, main loop, tools/input, economy, check-ins, saving
  audio.ts               music and sound effects, generated in code; recovers when the phone pauses audio (calls, lock screen, other apps)
  config/                game data, split by topic; `import … from "./config"` gets all of it (index.ts re-exports)
    tank.ts              tank sizes and the water volume
    species/             types.ts (SpeciesDef, LookCodec, HabitatContext) · index.ts (the SPECIES registry + look helpers) · util.ts
      fish/              betta.ts (+ betta designer tables) · guppy.ts (+ guppy designer tables) · tetra.ts · goldfish.ts ·
                         kuhli.ts · silverDollar.ts · dwarfFrog.ts (+ colour × pattern looks)
      shrimp/            cherry · amano · bamboo · vampire · ghost · crystal
      snails/            nerite · mystery · ramshorn · trumpet · assassin · pond
    store.ts             pet store restocking (stock ranges come from each species)
    catalog.ts           Supplies catalog, Tank Light levels and colours
    economy.ts           payouts, hunger pace, pet names
  graphics.ts            Auto / Low / High quality switch and adaptive resolution
  haptics.ts             vibration feedback on supported phones (a system tick on iPhone)
  prefs.ts               comfort settings: reduce motion and the left-handed 3D layout
  styles.css             HUD and panel styles
  save.ts                localStorage state
  scene/stage.ts         renderer, camera fit, soft lights, tank frame and lid, back panel, gravel, water surface, fog
  scene/room.ts          living room: striped wallpaper, mint wainscot, wood floor, rug, a wide drawer-and-door
                         sideboard the tank stands on (lamp, books, plant and photo on top, spaced out to suit wider tanks), framed prints, plus
                         (3D view) a sofa, side lamp, plant and a distant room shell
  scene/look.ts          tank backgrounds and substrate colours (the Backdrops and Substrates sections of the shop's Decor tab)
  scene/fx.ts            light shafts (tinted by the Tank Light's colour), motes and other High-quality effects
  scene/materials.ts     shared materials, plant sway + caustic shader patches
  models/geo.ts          vertex-colour painting & merge helpers
  models/fish/           index.ts (assembly, registries) · kit.ts · swimMaterial.ts
    designs/             one FishDesign per species: betta.ts (+ bettaTails.ts, bettaPatterns.ts), guppy.ts (+ guppyTails.ts, guppyPatterns.ts), neonTetra.ts,
                         fancyGoldfish.ts, kuhliLoach.ts, silverDollar.ts
    rigs/                hand-built models with their own parts and animation: dwarfFrog.ts
  models/critters/       shrimp & snail models: kit.ts (blobs, limbs, spiral shell loft) · shrimp.ts · snail.ts ·
                         index.ts (assembly + leg / feeler animation)
  models/plants/         ribbonGrass.ts · fernStem.ts · swordPlant.ts · javaMoss.ts · anubias.ts · duckweed.ts (+ kit.ts)
  models/decor/          pebbleRocks.ts · stoneArch.ts · castle.ts · driftwood.ts · treasureChest.ts ·
                         shipwreck.ts · clayPot.ts · sunkenStatue.ts · pirateShip.ts · pineappleHouse.ts (+ kit.ts)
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
    species/             Betta · Guppy · Tetra · SilverDollar · Goldfish · DwarfFrog: each species' own habits
  controls/player.ts     2D↔3D camera rig + player swim controller + dash (costs hunger; none for snails)
  systems/environment.ts water simulation
  systems/daynight.ts    6-minute day / 6-minute night cycle, night tint, in-game clock, parents' visit schedule
  systems/particles.ts   food + bubble instanced pools (food is saved)
  systems/cleaning.ts    algae + waste, scrubbing, nibbling
  systems/ripples.ts     surface ripples: food landing, gulps, bubble pops (instanced shader wave packets that ride the surface and bounce off the glass)
  systems/shells.ts      empty shells left by snails that died: sink, save, scrub for coins
  systems/items.ts       placing plants/decor/gear, obstacles, drag-to-move (decor and gear), uprooting
  ui/bubbleWipe.ts       bubble loading screen (start, Pet Store doors, tank upgrade)
  ui/bubbleBoot.ts       inlined boot script that puts the bubble screen up before the game loads
  ui/hud.ts              gauges (shown in the Tank panel), gauge warnings, money, notification banners (tap or flick up to dismiss), floating +$
  ui/icons.ts            SVG icon set, soft duotone (all UI icons; no emoji)
  ui/panels.ts           Supplies, Tank (Pets cards, Water gauges, Equipment) + Settings (graphics, sound, updates, start over)
  ui/swipeTabs.ts        tab row with a sliding highlight + swipe between pages (Supplies, Tank)
  ui/joystick.ts         3D controls (joystick, buttons, keyboard, drag-look)
  ui/thumbs.ts           shop thumbnails rendered from the real models
  ui/noZoom.ts           blocks double-tap / pinch zoom on phones
  store/petStore.ts      Pet Store: 3D shop tanks on shelves, swipe between them, tap a fish, Buy / Back
  store/stock.ts         random limited stock, deliveries, out of stock
```

---

## Adding content

### Pet classes

Every animal in the tank is a `Pet` object. The game loop only talks to `Pet`, so it never needs to know which
species it is holding:

```
Pet                     stats, saving, model, swimming physics, death        (entities/pets/pet.ts)
├─ Fish                 free-swimming AI                                      kind "fish"
│   ├─ Betta            territory, gulping air at a bubble nest
│   ├─ Guppy            darting, playing tag
│   ├─ Tetra            startles when a fast fish swoops past
│   ├─ SilverDollar     nibbles plants, startles
│   ├─ Goldfish         pecks the gravel, eats duckweed
│   └─ DwarfFrog        kick-and-glide, nocturnal, sniffs the gravel, gulps air
│   (Kuhli Loach uses plain Fish)
└─ Critter              crawling on gravel and glass, hop-swims
    ├─ Shrimp           kind "shrimp": dissolves when it dies
    └─ Snail            kind "snail": leaves a shell, no dash, withdraws to sleep
```

Where the game used to ask "is this a snail?" it now asks the pet: `swims`, `canBoost`, `remains`
(`"corpse"` / `"shell"` / `"dissolve"`), `breathesBubbles`, `surface` (pets only bump into others on the same one) and
`rideable`. A `Fish` subclass customises the shared AI through protected hooks: `speciesLife` (its own habits),
`cool` (its cooldowns), `interrupt` (what a fright cancels), `stroke` (speed rhythm), `sleepsAtNight`, `pickWander`,
`pose` (extra animation) and `finAmp`. Helpers for those hooks live on `Fish`: `startChase`, `nearestOther`,
`nearestRival`, `startledBy`, `nibbleRoutine` and `keepTargetInside`.

Always make pets with `createPet(save)`, never `new`: it picks the species' class (or its kind's), then calls
`init()`, which places it once every subclass field exists.

### Adding a new pet

1. **Data:** a file in `src/config/species/<kind>/` exporting a `SpeciesDef`: stats, `lore`, `needs`, `variants`,
   `stock` (store range), `section` (its Pet Store shelf, if not the default for its kind), and optionally `habitat()` (what makes it happy: gets plant count, species counts,
   crowding and cleanliness), `finBeat`, `messy`, `curiosity`, `crawl` / `breeds` / `rideable` / `hunts`. Looks built
   from parts (like bettas) supply a `look` codec instead of relying on the variant list.
2. **Register:** add the id to `SpeciesId` (`species/types.ts`) and list it in `SPECIES` (`species/index.ts`).
   TypeScript then flags anything still missing.
3. **Model:** a `FishDesign` in `src/models/fish/designs/` registered in `FISH_DESIGNS`, a hand-built rig in
   `src/models/fish/rigs/` registered in `CUSTOM_MODELS`, or a shrimp / snail look in `src/models/critters/`.
4. **Behaviour (optional):** if it acts differently from the rest of its kind, a class in
   `src/entities/pets/species/` extending `Fish` (or `Shrimp` / `Snail`), listed in `SPECIES_CLASSES`
   (`entities/pets/index.ts`).
5. **Docs:** the species and behaviour tables in this file, and the species list in `README.md`.

Store, saves, counts, prices, titles and info cards all read the registry, so no other lists need editing.

**A whole new kind of pet** (a crab, a turtle): add it to `PetKind`, write a class extending `Pet` (or `Critter` /
`Fish` if it moves like one), and map it in `KIND_CLASSES`; TypeScript asks for that entry. Override the traits
above so the game handles its death, dash and collisions correctly.

### Other content

- **A new shop item:** add an entry to `CATALOG` in `src/config/catalog.ts` and a model in `src/models/`.
- **A new betta tail or colour:** `bettaTails.ts` / `BETTA_COLORS` in `config/species/fish/betta.ts`.
- **A new guppy tail, pattern or colour:** `guppyTails.ts` / `guppyPatterns.ts` / `GUPPY_*` lists in `config/species/fish/guppy.ts`.

---

## Roadmap

Ideas, in rough order. Nothing here is built yet unless marked.

### Breeding system (planned, fish only)

Shrimp and snails already breed (see [Shrimp & snails](#shrimp--snails)). This plan is for fish.

The plan builds on pieces that already exist: the chase system, the betta bubble nest, per-fish seeds, species needs
and the pet store's price tiers.

1. **Eligibility.** A pair breeds only when conditions are good:
   - two fish of the same species and opposite sex
   - both healthy, fed and happy (the species-needs score counts)
   - the tank not crowded
   - a cooldown after each spawn

   Fish need a `sex` field in `FishSave`, defaulted for existing saves.
2. **Courtship.** The existing chase behaviour is reused. A male guppy circles and displays his tail near a female.
   A betta pair does a brief, gentler version of the flare, then builds a bubble nest under a plant (the
   surface-gulp behaviour already points this way).
3. **Eggs and fry.** The pair produces a clutch. Guppies bear live fry; other species lay eggs hidden near plants.
   Fry are a smaller `Fish` with a `growth` value from 0 to 1: scaled down, hiding in plants, and growing up over a
   few play-hours.
4. **Genetics.** Betta looks already come from a seed plus tail and pattern, so a baby can inherit one parent's tail
   and colour with a small chance of mutation. Koi and marble bettas could pass on rare patterns.
5. **Cost and balance.** Fry count toward population, so a tank can get overcrowded. Extras can be rehomed for
   money, with a small payout for good-looking fish.

**First step:** a spike on guppies, since they're live-bearing and simple. That proves out `sex`, growth and fry
before bettas are tackled.

### Other ideas

- **Fish that jump out of an open tank** (built once, then removed for now). With the lid off, a stressed or startled fish
  (happiness under 35%, or fleeing) was checked about every 14 seconds with a 35% chance to leap. Most of the time it splashed
  back in with a toast, bubbles and a ring on the surface. About 30% of leaps, only when there was more than one fish,
  lost the fish for good. The last fish always landed back in. It only had toasts and effects, no jump animation, so
  bring it back with a proper arc over the rim, and perhaps make the fish land on the sideboard to be tapped back in like
  the escaping snails.
- **Algae-eater helpers:** built: see [Shrimp & snails](#shrimp--snails).
- **Goals and achievements:** for example "tank clean for 10 minutes", "5 happy fish", "first baby fish", with
  allowance bonuses or decor as rewards.
- **Random events:** a power cut makes the heater drop; a fish gets spooked by tapping on the glass.
- **More decor, plants, backgrounds and substrates** (the first batch of each is built).
- **Screenshot mode:** a clean, UI-free camera with a photo button.
- **A fish journal:** each fish gets stats, a birthday and a favourite food, plus a memorial list for fish that have died.
- **A first-time tutorial,** since death makes the game less forgiving.
- **Mixed-tank rules:** more interactions between species (for example, which fish bully which).
- **Improve the stage and room:**
  - **Windows follow day and night.** The room windows (far wall and both side walls) are fixed daytime pictures, so at night
    they only get the blue tint. Crossfade them to a night sky (stars and a moon) using the same night value as the tint,
    darken the hills and trees, swap the sun for a moon, and warm the sky at dusk and dawn.
  - **Lamps glow more at night:** brighten the sideboard lamp's halo and the shell lamps after dark.
  - **Side panels follow the background:** the tank's side panes are clear glass now, so only the back panel shows the chosen background.
  - **Empty wall above the tank on phones:** add a shelf, clock or similar there (the window was removed from that wall).
- **Supplies on the store shelves:** show Supplies as another shelf on the Pet Store wall, below the tank shelves,
  instead of a separate Supplies button. Cheapest version: keep the 2D shop grid and make the shelf a tappable sign or
  crate that opens it. Full version: 3D jars, medicine, plants and gear on the shelf with stock cards. That takes
  more bespoke 3D work for every item, so it's parked for now.

### Decor collision and crawling surfaces

Decor and the sword plant are blocked by several tight circles that follow the model's shape (`parts` in `config/catalog.ts`), not one big circle, so pets swim between an arch's legs and round a castle's towers. Parts marked `walk` (rock piles, arch feet, driftwood's low end, the chest, the wreck's hull, the pirate ship's hull, moss, anubias) are crawled over: `ItemSystem.surfaceAt` raises the floor under them, so snails and shrimp climb on top and lean with the slope instead of being pushed away.

### Duckweed rides the waves and shades the tank

Floating rafts bob, tilt and drift with the rippling water surface (`surfaceWave` in `scene/stage.ts`, applied by `ItemSystem.updateFloaters`). Once they cover more than about one raft's worth of the surface they also **shade the tank** (`matShade` in `systems/environment.ts`, up to 60% at about 4 rafts): the Tank Light's beam, glow and light shafts weaken, the light's oxygen bonus for plants shrinks, and plants make up to 35% less oxygen. Skim the surface with the Clean tool to bring the light back.

### African dwarf frog looks

Each store frog is an individual: a **body colour** (Olive, Brown, Gray, Light Tan, Olive-Gray, Dark Brown) × a **pattern** (Dark Spotted, Mottled, Light Mottled, Pale Ventral), plus a rare **Albino** (+$3). Colour follows the body region: back (olive / dark brown / gray-brown), tan-brown-gray sides, head, cream / beige / pale-yellow belly, arms and legs, pale tan translucent webbed feet, and dark brown to black spots, with fine pale granules for the bumpy skin. Defined in `DWARF_COLORS` / `DWARF_PATTERNS` (`config/species/fish/dwarfFrog.ts`) and painted in `models/fish/rigs/dwarfFrog.ts`.
