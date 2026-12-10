import type { SpeciesDef } from "../types";

export const vampire: SpeciesDef = {
  lore: "Big, gentle and nocturnal-ish. Catches drifting scraps with its fans.",
  needs: "Peaceful tank mates and food drifting in the water.",
  id: "vampire", kind: "shrimp", scientific: "Atya gabonensis", name: "Vampire Shrimp", price: 1400,
  blurb: "A gentle giant (not scary!) that catches drifting bits with its fans.",
  facts: ["Dark, speckled and very calm", "Filter feeds from the current", "Big & calm: you can crawl as it 🕹️"],
  speed: 0.9, turn: 3, size: 0.72, bioload: 0.9, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [{ id: "vampire", name: "Vampire" }],
  stock: [1, 2],
  crawl: { speed: 0.18, turn: 3, climb: 0.05, hop: 0.05, tidy: 0.0006, graze: 0.07 },
  rideable: true,
};
