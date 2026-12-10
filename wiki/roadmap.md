# Roadmap

[← Wiki index](README.md)

## Roadmap

Ideas, in rough order. Nothing here is built yet unless marked.

### Breeding system (planned, fish only)

Shrimp and snails already breed (see [Shrimp & snails](pets.md#shrimp--snails)). This plan is for fish.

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

### Round fishbowl for the Tiny Tank (planned)

The starter tank is a small rectangular **Tiny Tank** for now. The plan is to make it a real round fishbowl: curved
glass, a round opening, a circular boundary for swimming and crawling, algae on a curved surface, and new mounting
spots for the filter, heater, light and feeder (or a bowl-only version of each). The tank code assumes a glass box
almost everywhere (`TANK.w / d`, the frame, back panel, gravel, collision, item and gear placement), so this is its
own project.

### Other ideas

- **Fish that jump out of an open tank** (built once, then removed for now). With the lid off, a stressed or startled fish
  (happiness under 35%, or fleeing) was checked about every 14 seconds with a 35% chance to leap. Most of the time it splashed
  back in with a toast, bubbles and a ring on the surface. About 30% of leaps, only when there was more than one fish,
  lost the fish for good. The last fish always landed back in. It only had toasts and effects, no jump animation, so
  bring it back with a proper arc over the rim, and perhaps make the fish land on the sideboard to be tapped back in like
  the escaping snails.
- **Algae-eater helpers:** built: see [Shrimp & snails](pets.md#shrimp--snails).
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
