// Bala shark: a fast, silver, torpedo-shaped shoaler with big eyes, a tall dorsal and black-edged fins.
import type { SpeciesDef } from "../types";

export const bala: SpeciesDef = {
  id: "bala",
  kind: "fish",
  curiosity: 1.1,
  scientific: "Balantiocheilos melanopterus",
  name: "Bala Shark",
  price: 1100,
  blurb: "A shiny silver shoaler with big eyes and black-edged fins. Not a real shark.",
  facts: ["Silver torpedo body with big eyes", "Black-edged fins and a deeply forked tail", "Schools, and grows big"],
  speed: 1.7,
  turn: 3.4,
  size: 1.45,
  bioload: 1.1,
  hungerRate: 0.35,
  tempMin: 22,
  tempMax: 28,
  depth: [0.25, 0.85],
  schooling: true,
  finBeat: 6,
  lore: "A fast, flashy shoaler that streaks along the whole tank in a group. It is peaceful, but jumpy, and it will swallow fish small enough to fit in its mouth.",
  needs: "A school of 3 or more, a roomy tank and plenty of swimming space. Keep tiny fish away.",
  variants: [{ id: "classic", name: "Silver" }],
  stock: [2, 4],
  habitat({ count, crowd }) {
    let need = 1, note: string | null = null;
    if (count.bala < 2) { need = 0.35; note = "Lonely! Bala sharks need a school of 3 or more"; }
    else if (count.bala < 3) { need = 0.7; note = "Wants more bala shark friends (3 or more)"; }
    if (crowd > 0.8) { need = Math.min(need, Math.max(0.3, 1 - (crowd - 0.8) * 1.3)); note = "Wants more room: the tank is crowded"; }
    return { need, note };
  },
};
