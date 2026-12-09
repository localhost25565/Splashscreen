// GloFish tetra: a fluorescent, schooling tetra that comes in six glowing colours.
import type { SpeciesDef } from "../types";

/** The six glow colours: `color` is the main body hex, used by the model. */
export const GLOFISH_COLORS = [
  { id: "starfire", name: "Starfire Red", color: 0xff2a3a, weight: 3 },
  { id: "cosmic", name: "Cosmic Blue", color: 0x2a6bff, weight: 3 },
  { id: "electric", name: "Electric Green", color: 0x30ff55, weight: 3 },
  { id: "sunburst", name: "Sunburst Orange", color: 0xff8a1c, weight: 3 },
  { id: "galactic", name: "Galactic Purple", color: 0x9b3dff, weight: 3 },
  { id: "moonrise", name: "Moonrise Pink", color: 0xff5db8, weight: 3 },
] as const;

export const glofish: SpeciesDef = {
  id: "glofish",
  kind: "fish",
  curiosity: 1.0,
  scientific: "Gymnocorymbus ternetzi",
  name: "GloFish Tetra",
  price: 600,
  blurb: "A glowing tetra in a bright neon colour. Loves to school!",
  speed: 1.15,
  turn: 3.6,
  size: 0.75,
  bioload: 0.5,
  hungerRate: 0.3,
  tempMin: 21,
  tempMax: 27,
  depth: [0.25, 0.75],
  schooling: true,
  lore: "A peaceful, bright tetra that schools close and shines most under a tank light.",
  needs: "A school of 3 or more GloFish. Any mix of colours schools together.",
  variants: GLOFISH_COLORS.map((c) => ({ id: c.id, name: c.name, weight: c.weight })),
  stock: [3, 6],
  finBeat: 8,
  habitat({ count }) {
    const n = count.glofish;
    let need = 1, note: string | null = null;
    if (n < 2) { need = 0.3; note = "Lonely! GloFish need a school of 3 or more"; }
    else if (n < 3) { need = 0.65; note = "Wants more GloFish friends (3 or more)"; }
    if (count.betta > 0) { need -= 0.2; note ??= "Nervous: a betta nips at it"; }
    if (count.barb > 0) { need -= 0.15; note ??= "Nervous: tiger barbs nip its fins"; }
    return { need, note };
  },
};
