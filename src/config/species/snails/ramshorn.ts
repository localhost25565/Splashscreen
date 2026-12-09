import type { SpeciesDef } from "../types";

export const ramshorn: SpeciesDef = {
  lore: "Tiny coiled snail that eats algae and old plant bits. Booms when food is plentiful.",
  needs: "Not too much food, or it multiplies.",
  id: "ramshorn", kind: "snail", scientific: "Planorbidae", name: "Ramshorn Snail", price: 150,
  blurb: "A tiny coiled snail. Eats algae and old plant bits.",
  facts: ["Breeds fast when the tank is dirty or overfed", "Add an assassin snail to keep it in check"],
  speed: 0.1, turn: 2.5, size: 0.24, bioload: 0.25, hungerRate: 0.1, tempMin: 20, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [
    { id: "brown", name: "Brown", weight: 4 },
    { id: "red", name: "Red", extra: 50, weight: 2 },
    { id: "pink", name: "Pink", extra: 50, weight: 2 },
    { id: "blue", name: "Blue", extra: 100, weight: 1 },
  ],
  stock: [3, 6],
  crawl: { speed: 0.055, turn: 2.5, climb: 0.5, hop: 0, tidy: 0.002, graze: 0.06 },
  breeds: { when: "dirty", max: 8, need: 1 },
};
