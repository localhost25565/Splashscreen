import type { SpeciesDef } from "../types";

export const pompom: SpeciesDef = {
  lore: "A tiny crab that waves its fluffy claws like pom-poms. Peaceful with fast fish, but it may grab slow fry or very small shrimp.",
  needs: "Fast tank mates, and no baby shrimp or fry to snack on.",
  id: "pompom", kind: "shrimp", scientific: "Ptychognathus barbatus", name: "Freshwater Pom Pom Crab", price: 700,
  blurb: "Generally peaceful with fast fish, though may grab slow-moving fry or very small shrimp.",
  facts: ["Fluffy pom-pom claws", "Peaceful with fast fish", "May grab slow fry or very small shrimp"],
  speed: 0.5, turn: 4, size: 0.2, bioload: 0.25, hungerRate: 0.1, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "pompom", name: "Pom Pom" }],
  stock: [2, 4],
  crawl: { speed: 0.14, turn: 4, climb: 0.12, hop: 0, tidy: 0.0012, graze: 0.06, bask: true },
  predator: { chance: 0.25, shrimp: "small", fish: "fry" },
};
