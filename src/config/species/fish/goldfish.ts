// Fancy goldfish: a round, messy, cool-water fish.
import type { SpeciesDef } from "../types";

export const goldfish: SpeciesDef = {
  id: "goldfish",
  kind: "fish",
  curiosity: 1.5,
  scientific: "Carassius auratus",
  name: "Fancy Goldfish",
  price: 1500,
  blurb: "Round & wobbly. Prefers cooler water and eats a lot.",
  speed: 0.5,
  turn: 1.4,
  size: 1.55,
  bioload: 2,
  hungerRate: 0.4,
  tempMin: 18,
  tempMax: 24,
  depth: [0.15, 0.7],
  schooling: false,
  lore: "Messy bottom-feeder: pecks the gravel, leaves extra waste and sometimes digs up plants.",
  needs: "Lots of room (an uncrowded tank) and cool water.",
  variants: [{ id: "classic", name: "Orange Fantail" }],
  stock: [1, 3],
  messy: 1.4,
  habitat({ count, crowd }) {
    let need = 1, note: string | null = null;
    if (count.betta > 0) { need -= 0.2; note = "Nervous: a betta nips at it"; }
    if (crowd > 0.85) { need = Math.max(0.3, 1 - (crowd - 0.85) * 1.2); note = "Wants more room: the tank is crowded"; }
    return { need, note };
  },
};
