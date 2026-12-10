// Musk turtles (Sternotherus species): small, almost wholly aquatic turtles. They walk the bottom rather than swim,
// rarely leave the water, and go months without hauling out. Swims like a fish as far as the game is concerned.
import type { SpeciesDef } from "../types";

export const MUSK_LOOKS = [
  { id: "common", name: "Common Musk (Stinkpot)", weight: 4 }, // Sternotherus odoratus: domed olive-brown shell, pale head stripes
  { id: "razorback", name: "Razorback Musk", weight: 3 }, // S. carinatus: keeled, ridged shell
  { id: "loggerhead", name: "Loggerhead Musk", weight: 2 }, // S. minor: big head, dark spotted
  { id: "striped", name: "Striped-Neck Musk", weight: 1 }, // S. minor peltifer: bold pale neck stripes
] as const;

export const muskTurtle: SpeciesDef = {
  id: "musk",
  kind: "fish",
  curiosity: 0.7,
  scientific: "Sternotherus species",
  name: "Musk Turtle",
  price: 1800,
  blurb: "A small, bottom-walking turtle that almost never leaves the water. Give it a branch or rock to rest on.",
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
  variants: MUSK_LOOKS.map((l) => ({ id: l.id, name: l.name, weight: l.weight, extra: l.id === "striped" ? 500 : l.id === "loggerhead" ? 300 : 0 })),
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
