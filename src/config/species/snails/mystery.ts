import type { SpeciesDef } from "../types";

export const mystery: SpeciesDef = {
  lore: "Big and slow: eats algae and leftovers and holds a breathing tube up toward the surface.",
  needs: "Space, algae and leftovers.",
  id: "mystery", kind: "snail", scientific: "Pomacea spp.", name: "Mystery Snail", price: 600,
  blurb: "A big, colorful snail that eats algae and leftovers.",
  facts: ["Big & colorful: you can crawl as it 🕹️", "Cleans algae and leftover food"],
  speed: 0.08, turn: 2, size: 0.4, bioload: 0.7, hungerRate: 0.1, tempMin: 20, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [
    { id: "gold", name: "Gold", weight: 4 },
    { id: "ivory", name: "Ivory", extra: 50, weight: 3 },
    { id: "blue", name: "Blue", extra: 100, weight: 2 },
    { id: "purple", name: "Purple", extra: 150, weight: 1 },
  ],
  stock: [1, 3],
  crawl: { speed: 0.066, turn: 2, climb: 0.4, hop: 0, tidy: 0.002, graze: 0.06, bask: true },
  rideable: true,
};
