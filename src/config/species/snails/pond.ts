import type { SpeciesDef } from "../types";

export const pond: SpeciesDef = {
  lore: "Small hitchhiker that eats algae and waste. Booms when the tank is overfed.",
  needs: "Not too much food, or it multiplies.",
  id: "pond", kind: "snail", scientific: "Physa & Lymnaea spp.", name: "Bladder & Pond Snail", price: 80,
  blurb: "Small hitchhiker snails that eat algae and waste.",
  facts: ["Often sneak in on live plants", "Overfeeding makes them boom"],
  speed: 0.1, turn: 2.5, size: 0.2, bioload: 0.25, hungerRate: 0.1, tempMin: 18, tempMax: 26, depth: [0, 0], schooling: false,
  variants: [{ id: "pond", name: "Pond" }],
  stock: [3, 6],
  crawl: { speed: 0.061, turn: 2.5, climb: 0.5, hop: 0, tidy: 0.002, graze: 0.06 },
  breeds: { when: "dirty", max: 8, need: 1 },
};
