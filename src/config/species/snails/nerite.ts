import type { SpeciesDef } from "../types";

export const nerite: SpeciesDef = {
  lore: "Grazes algae off the glass and decor. Won't multiply in fresh water.",
  needs: "Algae, and a clean tank.",
  id: "nerite", kind: "snail", scientific: "Neritina spp.", name: "Nerite Snail", price: 350,
  blurb: "A top algae eater that won't overbreed in fresh water.",
  facts: ["Cleans algae off the glass", "Won't take over the tank"],
  speed: 0.1, turn: 2.5, size: 0.31, bioload: 0.35, hungerRate: 0.1, tempMin: 21, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "zebra", name: "Zebra" }, { id: "tiger", name: "Tiger", extra: 50 }],
  stock: [2, 4],
  crawl: { speed: 0.055, turn: 2.5, climb: 0.5, hop: 0, tidy: 0.003, graze: 0.06, bask: true },
};
