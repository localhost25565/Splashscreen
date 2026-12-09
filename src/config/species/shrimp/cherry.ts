import type { SpeciesDef } from "../types";

export const cherry: SpeciesDef = {
  lore: "Busy little grazer that pecks at everything. Breeds in a clean, happy tank.",
  needs: "A clean tank, and a bit of company.",
  id: "cherry", kind: "shrimp", scientific: "Neocaridina davidi", name: "Cherry Shrimp", price: 250,
  blurb: "Hardy little grazers in red, blue, yellow or orange.",
  facts: ["Hardy: copes with lots of water conditions", "Breeds when the tank is clean & everyone is happy"],
  speed: 0.7, turn: 4, size: 0.29, bioload: 0.25, hungerRate: 0.12, tempMin: 20, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [
    { id: "red", name: "Red", weight: 4 },
    { id: "orange", name: "Orange Sunkist", extra: 50, weight: 3 },
    { id: "yellow", name: "Yellow", extra: 50, weight: 3 },
    { id: "blue", name: "Blue Dream", extra: 150, weight: 1 },
  ],
  stock: [4, 8],
  crawl: { speed: 0.22, turn: 5, climb: 0.18, hop: 0.12, tidy: 0.0015, graze: 0.07 },
  breeds: { when: "clean", max: 10, need: 2 },
};
