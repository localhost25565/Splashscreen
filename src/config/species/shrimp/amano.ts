import type { SpeciesDef } from "../types";

export const amano: SpeciesDef = {
  lore: "Scrubs algae off the glass and plants. Rarely breeds at home.",
  needs: "Algae to eat and cover to hide in.",
  id: "amano", kind: "shrimp", scientific: "Caridina multidentata", name: "Amano Shrimp", price: 400,
  blurb: "The workhorse algae eater. Clear body with speckles.",
  facts: ["Slightly bigger than cherry shrimp", "Scrubs algae off the glass", "Rarely breeds in a home tank"],
  speed: 0.7, turn: 4, size: 0.43, bioload: 0.4, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [{ id: "amano", name: "Amano" }],
  stock: [2, 4],
  crawl: { speed: 0.26, turn: 5, climb: 0.3, hop: 0.07, tidy: 0.003, graze: 0.07 },
};
