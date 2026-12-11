# Pets: species, behaviour and looks

[← Wiki index](README.md)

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
| Musk Turtle | *Sternotherus species* | $18 | 20–28 °C | 1.1 |
| Freshwater Angelfish | *Pterophyllum scalare* | $18 (+) | 24–29 °C | 1.3 |
| Arowana | *Osteoglossum bicirrhosum* | $35 (+) | 24–30 °C | 2.4 |
| Red Piranha | *Pygocentrus nattereri* | $22 | 24–28 °C | 1.4 |
| Flowerhorn | Cichlid hybrid | $30 (+) | 25–30 °C | 1.8 |
| Bala Shark | *Balantiocheilos melanopterus* | $11 | 22–28 °C | 1.1 |

**Sizes** are sensible rather than true to life (real goldfish and silver dollars would crowd these tanks), but they are
calibrated together: a pet's on-screen length follows its real adult length on a compressed curve (gentler below the betta so the
small fish stay small, stronger above it so the big ones fit a tank), anchored on the betta (`size` 0.9, about 6.5 cm). From the top: arowana 3.3 (the biggest pet, about 2.4× a goldfish's length), axolotl 1.6, bala shark 1.45, flowerhorn 1.45, piranha 1.4, angelfish 1.4 (no longer than a goldfish, but its
fins make it the tallest), kuhli loach 1.53, silver dollar 1.35, musk turtle 1.3, goldfish 1.25, tiger barb and GloFish 1.14, betta 0.9,
dwarf frog 0.9, neon tetra 0.76 and guppy 0.75. (Sizes are per-model scale, so a fish with a long tail, like the goldfish or guppy, looks bigger than its number.) Shrimp run from 0.27 (crystal) to 0.72 (vampire),
crabs and crayfish from 0.2 (pom pom) to 0.42 (panther), and snails from 0.2 (pond) to 0.4 (mystery). Each pet also varies 0.85–1.15× from its seed. The sizes are the `size` values in `SPECIES`.

Each species is one fixed, hand-authored stylized 3D model: smooth-shaded, with soft vertex-color gradients (see
[Art style](../README.md#art-style)). Bettas and guppies are the
exception: every store betta and guppy has its own random look (see [Looks](pets.md)). GloFish glow in the dark, and
silver dollars and neon tetras shimmer under the Tank Light (see [Glow and shimmer](#glow-and-shimmer)).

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
| **Axolotl** | Rare in the store (about 1 delivery in 4 brings one) and sold on the Rare & Unique shelf. Slow, gentle, loves cool water. **Only eats treat pellets**: it ignores flakes. Five colours: Wild Type, Leucistic, Golden Albino, Melanoid and Copper (the last three cost extra). | Cool water (14–21 °C, so a chiller helps), treat pellets, some plants. Tiger barbs stress it badly (they nip its gills); a betta stresses it too. |
| **Silver Dollar** | Peaceful shoaler: swims in a school like the tetras, cruising the middle of the tank. Every 25–50 s it swims to a plant and nibbles it for about 6 seconds (leaf bits drift off, now and then it leaves a little waste, and about 1 bite in 25 chews the plant loose; tap it to replant, like a goldfish dig). | A school of 3 or more silver dollars, and an uncrowded tank. |
| **Freshwater Angelfish** | Rare in the store (about 1 delivery in 2 brings one), sold on the Rare & Unique shelf. A tall, kite-shaped silver cichlid with black bars and long trailing fins. Six colours: Silver, Zebra (+$2), Gold (+$3), Blue (+$5), Marble (+$4) and the rare Koi (+$8). It glides slowly through the middle of the tank, never darting. | Warm water (24–29 °C), at least 2 plants to glide between and an uncrowded tank. Tiny fish (tetras, guppies, dwarf frogs) and small shrimp make poor tank mates: it stresses them. |
| **Arowana** | Rare in the store (about 3 deliveries in 10), sold on the Rare & Unique shelf. A long surface cruiser with big scales, an upturned mouth and two chin barbels. Comes in Silver, Green (+$10), Golden (+$25) and the rare Super Red (+$40). It patrols the top of the tank. | Plenty of room: it is unhappy once the tank passes 70% full. Fish up to a goldfish in size and small shrimp are stressed by it. |
| **Red Piranha** | Rare in the store (about 1 delivery in 3), sold on the Rare & Unique shelf. A deep, silver shoaler glittering with fine speckles, with a red belly, red eyes, a golden cheek and a heavy, jutting underbite lined with small, sharp teeth. Cruises the middle of the tank in a pack, faster than most. **A fin nipper**: now and then it picks a tank mate it stresses and chases it, biting once (4 health, 10 happiness). | A school of 4 or more piranhas, warm water (24–28 °C) and an uncrowded tank (unhappy past 80% full). Stresses every other fish except the arowana (small, slow and long-finned ones most), and shrimp and snails a little. |
| **Flowerhorn** | Rare in the store (about 3 deliveries in 10), sold on the Rare & Unique shelf. A bold, hump-headed cichlid hybrid with black flower-like blotches and blue-green spangles. Looks: Red Dragon, Golden (+$5) and the rare Pearl (+$12). **Territorial**: it chases and nips tank mates (4 health, 10 happiness a bite). | A roomy tank (unhappy past 65% full), warm water (25–30 °C) and no other flowerhorns. Stresses every other fish except the arowana and piranha, and shrimp and snails a little. |
| **Bala Shark** | Fast, flashy shoaler that streaks through the middle and upper tank in a school, a silver torpedo with big eyes and black-edged fins. Not a real shark. | A school of 3 or more, and an uncrowded tank (unhappy past 80% full). Tiny fish (size 0.8 or less) are nervous around it. |
| **Musk Turtle** | Small, bottom-walking turtle (Sternotherus species) that plods along the gravel, rests for long spells and only rarely floats up to rest near the surface. **Land requirement:** it rarely leaves the water. A small haul-out spot or a submerged branch near the surface is recommended for resting and UV exposure, but many individuals go months without fully exiting the water, so the game never makes it leave the tank. **Basking Platform:** with one in the tank, the turtle often (about 4 in 10 wanders) swims to the foot of the ramp, walks up it and rests on the deck for 25 to 60 seconds, mostly out of the water. | Plants and cover to hide in; tiger barbs nip at it. |
| **African Dwarf Frog** | Gentle, fully aquatic frog that kick-glides around the bottom. Nocturnal: it dozes by day (resting on the gravel or floating at the surface) and is busier at night. Every minute or so it swims up to gulp air, and now and then it noses slowly along the gravel sniffing for food. | Plants to rest on, and 2 or more dwarf frogs. |
| **Kuhli Loach** | Shy, slinky bottom dweller that wriggles along the gravel and between plants. | Plants to hide in, and 2 or more kuhli loaches. |
| **Fancy Goldfish** | Messy bottom-feeder: pecks the gravel (kicks up sand), leaves extra waste, eats more, and sometimes digs up a plant. | An uncrowded tank, and cool water. |

### Body language

Pets show how they feel without any UI.

| Mood | When | What you see |
| --- | --- | --- |
| **Stressed** | Happiness below 50, full at 15 | Colours wash out to grey (every pet), and recover as it cheers up. |
| **Clamped / withdrawn** | Sick (partly when health is under 60, slightly when very stressed) | Fish fold their fins; the axolotl curls its gills forward; the dwarf frog hunches; the musk turtle draws into its shell; snails pull partly in. |
| **Excited** | A fight or game of tag; feeding time; a tap on the glass nearby | Bettas flare for about 3 s: face on with gill covers out and the dark beard showing, then side on beating the tail (another betta flares back), then a sprint charge and a bite while the victim darts away. Guppies spread their fins in tag. The musk turtle walks on the bottom and paddles with its webbed feet in open water. The axolotl flicks its gills, the frog's fingers work faster, the turtle stretches its neck, crabs and crayfish raise their claws and snails duck into their shells. |

Shrimp show stress by fading. The kuhli loach has very small fins, so its colour is the main clue.

### Needs and happiness

Each species has a "needs score" from 0 to 1. Unmet needs reduce happiness by up to 30%:

- **Betta:** −0.4 with no plants, −0.4 if another betta is in the tank.
- **Guppy:** −0.3 with no plants, −0.35 if any betta is in the tank.
- **Tetra:** drops to 0.3 if alone, 0.65 with only two tetras, and −0.2 if any betta is in the tank.
- **Goldfish:** falls as the tank gets crowded past 85% of capacity, and −0.2 if any betta is in the tank.
- **Silver dollar:** drops to 0.35 if alone, 0.7 with only two, and falls as the tank gets crowded past 85% of capacity.
- **Kuhli loach:** −0.4 without another kuhli loach, −0.25 with no plants.
- **Musk turtle:** −0.2 with no plants, −0.3 with a tiger barb.
- **African dwarf frog:** −0.35 without another dwarf frog, −0.25 with no plants.
- **GloFish tetra:** drops to 0.3 if alone, 0.65 with only two GloFish, −0.2 if any betta is in the tank, −0.15 if any tiger barb is.
- **Tiger barb:** drops to 0.35 with fewer than 3 barbs, 0.7 with 3 or 4 (it wants 5 or more), and −0.15 if any betta is in the tank.
- **Axolotl:** −0.4 if any tiger barb is in the tank, −0.2 for a betta, −0.15 with no plants.
- **Freshwater angelfish:** −0.35 with fewer than 2 plants, and falls as the tank gets crowded past 80% of capacity.
- **Red piranha:** drops to 0.35 if alone, 0.7 with 2 or 3 (it wants 4 or more), and falls as the tank gets crowded past 80% of capacity.
- **Flowerhorn:** drops to 0.4 if there is another flowerhorn, and falls as the tank gets crowded past 65% of capacity.
- **Bala shark:** drops to 0.35 if alone, 0.7 with only two (it wants 3 or more), and falls as the tank gets crowded past 80% of capacity.
- **Arowana:** falls as the tank gets crowded past 70% of capacity.
- **Crystal shrimp (red or black):** falls as cleanliness drops below 75% (up to −0.6).

The score never goes below 0.2. A pet's current complaint shows as the amber line on its card in Tank → Pets, for
example "Lonely! Neon tetras need a school of 3 or more".

## Shrimp, snails and crabs

#### Shrimp & snails

Shrimp, snails, crabs and crayfish are pets too. They share the fish stats (hunger, happiness, health, sickness) and the Pet Store, but
crawl on the gravel and the glass instead of swimming. Models are built in code (`src/models/critters/`; `crab.ts` builds the crabs and the crayfish) and their
behaviour lives in `src/entities/pets/critter.ts` (with `shrimp.ts` and `snail.ts` for what differs; crabs and crayfish use the shrimp class).

**Models and animation.** Each critter is one merged, vertex-coloured mesh. Moving parts are tagged with a joint kind (`joint()` in
`models/critters/kit.ts`) and animated in the vertex shader (`jointShader` in `models/critters/index.ts`): 1 walking legs, 2 swimmerets,
3 feelers, 4 a claw lifting and waving from the shoulder, 5 the movable pincer finger (snaps open now and then, then rides the claw),
6 the crayfish tail (lifts and flicks from its base). A builder sets the claw pivot, lift and speed with `claw` in its `CritterParts`:
the pom pom crab waves its pom-poms high and often, the panther crab and the crayfish just shift their claws.

- **Crabs** (`buildCrab`): a wide, flat carapace with a squared front, small teeth on the front corners, a groove on top and a pale rim;
  eyes in sockets on the front edge; three-segment legs (knee up, out, then the foot down) with dark joint bands, front legs reaching
  forward and back legs sweeping back. The panther crab is dark brown with small round yellow spots and a slightly bigger right claw;
  the pom pom crab holds a fluffy pom-pom (a cluster of soft balls) in each claw.
- **Dwarf crayfish** (`buildCrayfish`): built to read clearly apart from the shrimp: a low, broad carapace with a neck groove, a flat
  rostrum, a straight flat tail with side plates and a wide fan, big bumpy claws held forward, sturdy legs splayed out to the sides
  (the front two pairs with tiny pincers) and thick antennae sweeping out to the sides. Striped ones carry two dark stripes down the back.
- Finger tips, feet, rostrums and shell teeth end in rounded caps (`rod` / `bend` in `crab.ts`) so nothing looks needle-sharp.

| Pet | Scientific name | Price | Likes | Bioload | Looks |
| --- | --- | --- | --- | --- | --- |
| Cherry Shrimp | *Neocaridina davidi* | $2.50 (+) | 20–27 °C | 0.25 | Red, Orange Sunkist (+$0.50), Yellow (+$0.50), Blue Dream (+$1.50, rare) |
| Amano Shrimp | *Caridina multidentata* | $4 | 22–27 °C | 0.4 | Clear, speckled, dashed back stripe |
| Bamboo Shrimp | *Atyopsis moluccensis* | $11 | 22–27 °C | 0.8 | Big, tan, fan hands. **Controllable** |
| Vampire Shrimp | *Atya gabonensis* | $14 | 22–27 °C | 0.9 | Big, dark, speckled, fan hands. **Controllable** |
| Ghost Shrimp | *Palaemonetes paludosus* | $1.50 | 20–28 °C | 0.3 | Glass-clear |
| Crystal Shrimp | *Caridina cantonensis* | $6 (+) | 21–25 °C | 0.3 | Crystal Red (red and white bands) or the rarer Crystal Black (+$2, black and white bands). Fussy: its happiness drops when cleanliness is below 75%. Doesn't breed |
| Nerite Snail | *Neritina spp.* | $3.50 (+) | 21–28 °C | 0.35 | Zebra or Tiger (+$0.50) |
| Mystery Snail | *Pomacea spp.* | $6 (+) | 20–27 °C | 0.7 | Gold, Ivory, Blue, Purple. Big. **Controllable** |
| Ramshorn Snail | *Planorbidae* | $1.50 (+) | 20–28 °C | 0.25 | Brown, Red, Pink, Blue |
| Malaysian Trumpet Snail | *Melanoides tuberculata* | $1 | 20–28 °C | 0.25 | Tall cone shell |
| Assassin Snail | *Clea helena* | $4.50 | 22–28 °C | 0.3 | Yellow and brown spiral bands |
| Bladder & Pond Snail | *Physa & Lymnaea spp.* | $0.80 | 18–26 °C | 0.25 | Thin honey shell |
| Freshwater Pom Pom Crab | *Ptychognathus barbatus* | $7 | 22–28 °C | 0.25 | Fluffy pom-pom claws it waves about. Peaceful with fast fish; may grab slow fry or very small shrimp |
| Panther Crab | *Parathelphusa pantherina* | $14 | 22–28 °C | 0.6 | Big, dark brown with yellow spots, semi-aggressive. Eats snails, shrimp and slow or bottom-dwelling fish. **Controllable** |
| Dwarf Crayfish | *Cambarellus species* | $9 (+) | 18–26 °C | 0.35 | Orange (+$0.50), Brown / Tan, Chocolate (+$0.50), Blue (+$1.50, rare); striped or marbled. May nip slow long-finned fish or baby shrimp. Breeds in a clean tank |

- **Moving about:** they graze the gravel, climb the front and back glass (you see their feet from outside), and
  shrimp take short swims, or swim up to floating food. New pets plop in from the top and sink to the gravel.
- **Basking Platform:** pom pom and panther crabs, dwarf crayfish and mystery and nerite snails sometimes climb the end glass beside a platform, step onto its deck and wander there for 25 to 50 seconds before climbing back down. They only go by day and when not hungry.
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
- **Crabs and crayfish hunt:** the crabs and the dwarf crayfish are `kind: "shrimp"` pets with a `predator` entry in their data.
  About every so often (`tryPredation` in `main.ts`) each healthy, grown one that isn't full may go hunting, with its own
  `chance` per check (pom pom 25%, crayfish 20%, panther 50%). What it may catch depends on the species: the **pom pom crab**
  takes growing fry and baby or tiny shrimp; the **panther crab** takes snails (leaving their empty shell), any shrimp and slow or
  bottom-dwelling fish; the **dwarf crayfish** only grabs baby shrimp and *nips* slow long-finned fish (−15 health, −20 happiness, never fatal).
  A catch fills the hunter's hunger by 30 and shows a toast. Other crabs and crayfish are never prey, and the panther crab is a rare store delivery (70% chance).
- **Mixed-tank rules:** which species bully or hunt which lives in one table, `config/species/interactions.ts`. Every pet's
  stress comes from it (`mixedTank`, applied for all species in `speciesNeeds` in `main.ts`), so the info card says why a
  pet is unhappy. The rules: a **betta** stresses every other fish (guppies most) and small shrimp; **tiger barbs** stress
  slow and long-finned fish (axolotl, turtle, betta, guppy, goldfish, dwarf frog most; a gang under five is nastier); **goldfish,
  axolotl and musk turtle** make small shrimp nervous, and the turtle small snails; **angelfish** worry tiny fish (not bettas)
  and small shrimp; an **arowana** stresses any smaller fish and small shrimp; **bala sharks** make tiny fish a little nervous;
  a **flowerhorn** bullies every other fish (slow and long-finned ones most) except the arowana and piranha, and unsettles
  shrimp and snails a little; **red piranhas** stress everything but the arowana (small, slow and long-finned fish most;
  a pack under four is nastier); the **panther crab**, **pom pom crab** and **crayfish** worry the prey they hunt. A pet's
  stress from all of these adds up to at most 0.6 need points. Beyond stress, two behaviours are real: tiger barbs, red
  piranhas and flowerhorns **nip** (`nips` on the species: now and then one chases a fish it stresses and bites once;
  barbs −3 health, −9 happiness, piranhas and flowerhorns −4 health, −10 happiness), and the betta, goldfish, axolotl and musk
  turtle have `predator` data too (betta: baby shrimp; goldfish and axolotl: small shrimp and fry; turtle: snails, small shrimp
  and fry), run by the same `tryPredation` as the crabs. Crabs and crayfish still never eat each other.
- **Controlling them (3D cam):** only the big ones: bamboo shrimp, vampire shrimp, mystery snail and panther crab. Tapping a tiny pet
  shows a message instead. Walk with the joystick and turn with the view. Shrimp swim when you push forward while
  looking up, or boost with a tail flick; snails can't dash (the dash button is hidden). Controlling a pet on the glass drops it to the gravel.
- **Store:** each has its own tank. They are shown a touch bigger than at home so you can see them.

## Everyday behaviour, night rest and duckweed

#### Everyday behaviours (all species)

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
- **Night rest:** between 9 PM and 7 AM on the [in-game clock](tank-simulation.md#day-and-night) pets settle down (the blue tint fades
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

#### Duckweed growth

Duckweed is the one plant that grows. Each raft swells from a small patch to full size in about 6 minutes in clean
water (up to about 2.5× slower in dirty water, and 25% faster under the Tank Light). At full size it **buds** a small
new raft nearby (up to 6 rafts, and only while there is a free item slot) and shrinks back a little. With no room to
bud it keeps swelling, up to 1.6× size. Bigger rafts make more oxygen, but when the rafts cover more than about 2
"rafts' worth" of the surface they smother the water's gas exchange (up to −60% surface oxygen), and a toast tells
you to skim it. Keep it in check by:

- **Skimming:** with the Clean tool, brush over a raft. Each pass shrinks it, and a raft that gets too small is removed. It pays a little (see [Money](economy.md#money-allowance)) but doesn't add cleanliness.
- **Fish:** silver dollars (and, less often, goldfish) swim up and nibble it. Each bite shrinks a raft, and one that is
  eaten up disappears.

Raft sizes are saved with the tank.

#### Uprooted plants

A goldfish digging near a plant can dig it up, and a silver dollar nibbling one can chew it loose. The plant lies on its side and makes no oxygen until you tap it with
look mode to replant it.

## Looks, glow and shimmer

### Bettas in depth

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

### Guppies in depth

A guppy is described by a tail shape, a colour pattern and a colour. Variant ids look like `lyre-cobra-blue` or
`delta-solid-red`; an unknown or old id (such as the pre-designer `sunset`) falls back to a Red Delta.

- **Tails** (`guppyTails.ts`): Delta (broad triangle) · Fan (wide fan) · Veil (long and flowing) · Double Sword (two
  elongated extensions) · Round (circular) · Lyre (two curved extensions)
- **Patterns** (`guppyPatterns.ts`): Solid · Cobra (reticulated snakeskin chains) · Grass (small fine spots on the tail) ·
  Mosaic (large irregular patches) · Tuxedo (dark coloration over much of the rear body) · Half-black (dark rear half
  contrasting with the front). Cobra, Grass and Mosaic are one of a kind: a per-fish seed (saved with the fish) picks the
  markings. The other patterns look the same for every fish of a colour.
- **Colours:** red, blue, yellow/gold, green, purple, black, orange and multicoloured (cyan to orange to magenta).

### African dwarf frog looks

Each store frog is an individual: a **body colour** (Olive, Brown, Gray, Light Tan, Olive-Gray, Dark Brown) × a **pattern** (Dark Spotted, Mottled, Light Mottled, Pale Ventral), plus a rare **Albino** (+$3). Colour follows the body region: back (olive / dark brown / gray-brown), tan-brown-gray sides, head, cream / beige / pale-yellow belly, arms and legs, pale tan translucent webbed feet, and dark brown to black spots, with fine pale granules for the bumpy skin. Defined in `DWARF_COLORS` / `DWARF_PATTERNS` (`config/species/fish/dwarfFrog.ts`) and painted in `models/fish/rigs/dwarfFrog.ts`.

### Axolotl looks

Five colours, picked at random when the store restocks: Wild Type, Leucistic, Golden Albino (+$5), Melanoid (+$5) and Copper (+$15). Defined in `AXOLOTL_COLORS` (`config/species/fish/axolotl.ts`) and built as a hand rig in `models/fish/rigs/axolotl.ts`, whose tail, gills and little legs sway with how fast it swims.

### GloFish colours

Six colours (`GLOFISH_COLORS` in `config/species/fish/glofish.ts`): Starfire Red, Cosmic Blue, Electric Green, Sunburst Orange, Galactic Purple and Moonrise Pink. The design (`models/fish/designs/glofish.ts`) paints a saturated body with a light-hot belly and a glowing flank line.

### Glow and shimmer

Two optional effects on a `FishDesign` (`models/fish/kit.ts`), done in the fish fragment shader (`models/fish/swimMaterial.ts`). Both read `fishFx`, a pair of shared uniforms that `main.ts` updates every frame: how brightly the Tank Light shines (0 to 1, after duckweed shade) and the clock.

- **`glow`** (GloFish, 1): the body colour lights itself. A little shows all the time and much more under the Tank Light, with a slow pulse along the body.
- **`shine`** (silver dollar 1, silver arowana 0.8, other arowanas 0.55, neon tetra 0.55, silver and zebra angelfish 0.5, other angelfish 0.2): drifting, mirror-like glints and brighter edges that sweep along the flank. They show **only under the Tank Light** (no light, no shimmer).

**GloFish glow in the dark.** The night tint is a multiply layer over the whole 3D view, so a fish can't get brighter than it allows from inside the scene. Instead `systems/glowHalos.ts` (`GlowHalos`) puts a soft radial halo of the fish's own colour on each living GloFish, in DOM elements above the tint with `mix-blend-mode: screen` (`.glow-halo` in `styles.css`). Their strength is the night amount times how little the Tank Light is shining, so they fade away when the light comes on (the shader glow takes over) and by day. They are hidden in the Pet Store.
