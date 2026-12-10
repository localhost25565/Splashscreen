# Shrimp, snails and crabs

[← Wiki index](README.md)

### Shrimp & snails

Shrimp, snails, crabs and crayfish are pets too. They share the fish stats (hunger, happiness, health, sickness) and the Pet Store, but
crawl on the gravel and the glass instead of swimming. Models are built in code (`src/models/critters/`; `crab.ts` builds the crabs and the crayfish) and their
behaviour lives in `src/entities/pets/critter.ts` (with `shrimp.ts` and `snail.ts` for what differs; crabs and crayfish use the shrimp class).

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
- **Crabs and crayfish hunt:** the crabs and the dwarf crayfish are `kind: "shrimp"` pets with a `predator` entry in their data.
  About every so often (`tryPredation` in `main.ts`) each healthy, grown one that isn't full may go hunting, with its own
  `chance` per check (pom pom 25%, crayfish 20%, panther 50%). What it may catch depends on the species: the **pom pom crab**
  takes growing fry and baby or tiny shrimp; the **panther crab** takes snails (leaving their empty shell), any shrimp and slow or
  bottom-dwelling fish; the **dwarf crayfish** only grabs baby shrimp and *nips* slow long-finned fish (−15 health, −20 happiness, never fatal).
  A catch fills the hunter's hunger by 30 and shows a toast. Other crabs and crayfish are never prey, and the panther crab is a rare store delivery (70% chance).
- **Controlling them (3D cam):** only the big ones: bamboo shrimp, vampire shrimp, mystery snail and panther crab. Tapping a tiny pet
  shows a message instead. Walk with the joystick and turn with the view. Shrimp swim when you push forward while
  looking up, or boost with a tail flick; snails can't dash (the dash button is hidden). Controlling a pet on the glass drops it to the gravel.
- **Store:** each has its own tank. They are shown a touch bigger than at home so you can see them.
