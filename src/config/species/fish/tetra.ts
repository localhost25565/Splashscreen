// Neon tetra: a glowing little schooling fish.
import type { SpeciesDef } from "../types";

export const tetra: SpeciesDef = {
  id: "tetra",
  kind: "fish",
  curiosity: 1.0,
  scientific: "Paracheirodon innesi",
  name: "Neon Tetra",
  price: 400,
  blurb: "Glowing stripe. Loves to school with friends!",
  speed: 1.2,
  turn: 3.8,
  size: 0.6,
  bioload: 0.4,
  hungerRate: 0.3,
  tempMin: 21,
  tempMax: 27,
  depth: [0.25, 0.75],
  schooling: true,
  lore: "Swims in a tight school and scatters when startled.",
  needs: "A school of 3 or more neon tetras.",
  variants: [{ id: "neon", name: "Neon" }],
  stock: [3, 6],
  finBeat: 8,
  habitat({ count }) {
    let need = 1, note: string | null = null;
    if (count.tetra < 2) { need = 0.3; note = "Lonely! Neon tetras need a school of 3 or more"; }
    else if (count.tetra < 3) { need = 0.65; note = "Wants more tetra friends (3 or more)"; }
    if (count.betta > 0) { need -= 0.2; note ??= "Nervous: a betta nips at it"; }
    return { need, note };
  },
};
