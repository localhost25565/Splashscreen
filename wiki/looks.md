# Looks: bettas, guppies, frogs, glow

[← Wiki index](README.md)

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

## African dwarf frog looks

Each store frog is an individual: a **body colour** (Olive, Brown, Gray, Light Tan, Olive-Gray, Dark Brown) × a **pattern** (Dark Spotted, Mottled, Light Mottled, Pale Ventral), plus a rare **Albino** (+$3). Colour follows the body region: back (olive / dark brown / gray-brown), tan-brown-gray sides, head, cream / beige / pale-yellow belly, arms and legs, pale tan translucent webbed feet, and dark brown to black spots, with fine pale granules for the bumpy skin. Defined in `DWARF_COLORS` / `DWARF_PATTERNS` (`config/species/fish/dwarfFrog.ts`) and painted in `models/fish/rigs/dwarfFrog.ts`.

## Axolotl looks

Five colours, picked at random when the store restocks: Wild Type, Leucistic, Golden Albino (+$5), Melanoid (+$5) and Copper (+$15). Defined in `AXOLOTL_COLORS` (`config/species/fish/axolotl.ts`) and built as a hand rig in `models/fish/rigs/axolotl.ts`, whose tail, gills and little legs sway with how fast it swims.

## GloFish colours

Six colours (`GLOFISH_COLORS` in `config/species/fish/glofish.ts`): Starfire Red, Cosmic Blue, Electric Green, Sunburst Orange, Galactic Purple and Moonrise Pink. The design (`models/fish/designs/glofish.ts`) paints a saturated body with a light-hot belly and a glowing flank line.

## Glow and shimmer

Two optional effects on a `FishDesign` (`models/fish/kit.ts`), done in the fish fragment shader (`models/fish/swimMaterial.ts`). Both read `fishFx`, a pair of shared uniforms that `main.ts` updates every frame: how brightly the Tank Light shines (0 to 1, after duckweed shade) and the clock.

- **`glow`** (GloFish, 1): the body colour lights itself. A little shows all the time and much more under the Tank Light, with a slow pulse along the body.
- **`shine`** (silver dollar 1, neon tetra 0.55): drifting, mirror-like glints and brighter edges that sweep along the flank. They show **only under the Tank Light** (no light, no shimmer).

**GloFish glow in the dark.** The night tint is a multiply layer over the whole 3D view, so a fish can't get brighter than it allows from inside the scene. Instead `systems/glowHalos.ts` (`GlowHalos`) puts a soft radial halo of the fish's own colour on each living GloFish, in DOM elements above the tint with `mix-blend-mode: screen` (`.glow-halo` in `styles.css`). Their strength is the night amount times how little the Tank Light is shining, so they fade away when the light comes on (the shader glow takes over) and by day. They are hidden in the Pet Store.
