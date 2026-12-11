// Musk turtles (Sternotherus species): small, almost wholly aquatic turtles. They walk the bottom rather than swim,
// rarely leave the water, and go months without hauling out. Swims like a fish as far as the game is concerned.
import type { SpeciesDef } from "../types";

export const muskTurtle: SpeciesDef = {
  id: "musk",
  kind: "fish",
  curiosity: 0.7,
  scientific: "Sternotherus species",
  name: "Musk Turtle",
  price: 1800,
  blurb: "A small, bottom-walking turtle that almost never leaves the water. Give it a Basking Platform to haul out on.",
  speed: 0.4,
  turn: 2.2,
  size: 1.0,
  bioload: 1.1,
  hungerRate: 0.18,
  tempMin: 20,
  tempMax: 28,
  depth: [0.0, 0.25],
  schooling: false,
  lore: "A shy, curious little turtle (the stinkpot) that plods along the gravel and rests wedged in plants. It rarely leaves the water: a haul-out spot or a branch near the surface is nice for resting and UV, but many go months without fully coming out.",
  needs: "Mostly water, with a small haul-out spot or branch near the surface (optional), plants to hide in, and no nippy tank mates.",
  variants: [{ id: "common", name: "Common" }],
  stock: [1, 2],
  section: "amphibians",
  rare: 0.4,
  messy: 1.5,
  habitat({ count, plants }) {
    let need = 1, note: string | null = null;
    if (count.barb > 0) { need -= 0.3; note = "Stressed: tiger barbs nip at it"; }
    if (plants < 1) { need -= 0.2; note ??= "Likes plants and cover to hide in"; }
    return { need, note };
  },
};
