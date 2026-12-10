# Fish species and needs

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

**Sizes** are sensible rather than true to life (real goldfish and silver dollars would crowd these tanks). The betta
(`size` 0.9) is the yardstick: axolotl 1.5, goldfish 1.55, silver dollar 1.5 and kuhli loach 1.45 are the long ones; tiger
barb 0.8, GloFish 0.75, guppy 0.62, dwarf frog 0.63 and neon tetra 0.6 are the small ones. Shrimp run from 0.27 (crystal) to 0.9 (vampire),
crabs and crayfish from 0.2 (pom pom) to 0.42 (panther), and snails from 0.2 (pond) to 0.5 (mystery). Each pet also varies 0.85–1.15× from its seed. The sizes are the `size` values in `SPECIES`.

Each species is one fixed, hand-authored low-poly model with smooth shading and soft gradients. Bettas and guppies are the
exception: every store betta and guppy has its own random look (see [Looks](looks.md)). GloFish glow in the dark, and
silver dollars and neon tetras shimmer under the Tank Light (see [Glow and shimmer](looks.md#glow-and-shimmer)).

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

### Needs and happiness

Each species has a "needs score" from 0 to 1. Unmet needs reduce happiness by up to 30%:

- **Betta:** −0.4 with no plants, −0.4 if another betta is in the tank.
- **Guppy:** −0.3 with no plants, −0.35 if any betta is in the tank.
- **Tetra:** drops to 0.3 if alone, 0.65 with only two tetras, and −0.2 if any betta is in the tank.
- **Goldfish:** falls as the tank gets crowded past 85% of capacity, and −0.2 if any betta is in the tank.
- **Silver dollar:** drops to 0.35 if alone, 0.7 with only two, and falls as the tank gets crowded past 85% of capacity.
- **Kuhli loach:** −0.4 without another kuhli loach, −0.25 with no plants.
- **African dwarf frog:** −0.35 without another dwarf frog, −0.25 with no plants.
- **GloFish tetra:** drops to 0.3 if alone, 0.65 with only two GloFish, −0.2 if any betta is in the tank, −0.15 if any tiger barb is.
- **Tiger barb:** drops to 0.35 with fewer than 3 barbs, 0.7 with 3 or 4 (it wants 5 or more), and −0.15 if any betta is in the tank.
- **Axolotl:** −0.4 if any tiger barb is in the tank, −0.2 for a betta, −0.15 with no plants.
- **Crystal red shrimp:** falls as cleanliness drops below 75% (up to −0.6).

The score never goes below 0.2. A pet's current complaint shows as the amber line on its card in Tank → Pets, for
example "Lonely! Neon tetras need a school of 3 or more".
