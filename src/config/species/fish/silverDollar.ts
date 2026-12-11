// Silver dollar: a tall, shiny shoaling fish with a taste for plants.
import type { SpeciesDef } from "../types";

export const silver: SpeciesDef = {
  id: "silver",
  kind: "fish",
  curiosity: 0.9,
  scientific: "Metynnis argenteus",
  name: "Silver Dollar",
  price: 900,
  blurb: "Tall, shiny and round. Schools in a flashing shoal.",
  speed: 1.0,
  turn: 3,
  size: 1.61,
  bioload: 1.2,
  hungerRate: 0.35,
  tempMin: 22,
  tempMax: 28,
  depth: [0.25, 0.8],
  schooling: true,
  lore: "Peaceful, flashy shoaler that cruises the middle of the tank in a group, and nibbles on plants now and then.",
  needs: "A school of 3 or more silver dollars, and room to swim. Keep spare plants: they nibble them.",
  variants: [{ id: "classic", name: "Silver" }],
  stock: [2, 4],
  habitat({ count, crowd }) {
    let need = 1, note: string | null = null;
    if (count.silver < 2) { need = 0.35; note = "Lonely! Silver dollars need a school of 3 or more"; }
    else if (count.silver < 3) { need = 0.7; note = "Wants more silver dollar friends (3 or more)"; }
    if (crowd > 0.85) { need = Math.min(need, Math.max(0.3, 1 - (crowd - 0.85) * 1.2)); note = "Wants more room: the tank is crowded"; }
    return { need, note };
  },
};
