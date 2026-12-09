import type { SpeciesDef } from "../types";

export const bamboo: SpeciesDef = {
  lore: "Calm filter feeder: perches in the flow and combs food from the water with its fans.",
  needs: "Peaceful tank mates and food drifting in the water.",
  id: "bamboo", kind: "shrimp", scientific: "Atyopsis moluccensis", name: "Bamboo Shrimp", price: 1100,
  blurb: "A big, peaceful filter feeder with fan-like hands.",
  facts: ["Catches tiny food from the water with its fans", "Big & calm: you can crawl as it 🕹️"],
  speed: 0.9, turn: 3, size: 0.73, bioload: 0.8, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [{ id: "bamboo", name: "Bamboo" }],
  stock: [1, 2],
  crawl: { speed: 0.2, turn: 3, climb: 0.06, hop: 0.05, tidy: 0.0006, graze: 0.07 },
  rideable: true,
};
