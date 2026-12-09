import type { SpeciesDef } from "../types";

export const mts: SpeciesDef = {
  lore: "Cone-shaped snail that works the gravel. Gives live birth when there is lots of food.",
  needs: "Not too much food, or it multiplies.",
  id: "mts", kind: "snail", scientific: "Melanoides tuberculata", name: "Malaysian Trumpet Snail", price: 100,
  blurb: "A cone-shaped snail that works the gravel at night.",
  facts: ["Stirs and airs out the gravel", "Gives live birth, fast, if there's lots of food"],
  speed: 0.08, turn: 2.5, size: 0.32, bioload: 0.25, hungerRate: 0.1, tempMin: 20, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "trumpet", name: "Trumpet" }],
  stock: [4, 8],
  crawl: { speed: 0.05, turn: 2.5, climb: 0.1, hop: 0, tidy: 0.0015, graze: 0.06 },
  breeds: { when: "dirty", max: 8, need: 1 },
};
