// Silver arowana: a long, armoured-looking surface hunter with an upturned mouth and chin barbels.
import type { SpeciesDef } from "../types";

export const arowana: SpeciesDef = {
  id: "arowana",
  kind: "fish",
  scientific: "Osteoglossum bicirrhosum",
  name: "Arowana",
  price: 3500,
  blurb: "A long, silver surface cruiser with big scales and chin barbels.",
  facts: ["Upturned mouth for snatching things at the surface", "Two barbels on the chin feel for prey", "Big, mirror-like scales"],
  speed: 1.2,
  turn: 2.2,
  size: 3.3,
  bioload: 2.4,
  hungerRate: 0.4,
  tempMin: 24,
  tempMax: 30,
  depth: [0.65, 1],
  schooling: false,
  curiosity: 0.6,
  finBeat: 3,
  rare: 0.3,
  section: "rare",
  lore: "A big, shy predator that patrols just under the surface, watching for insects and small fish. Anything that fits in its mouth is food, and it can leap clear of the water, so a lid helps.",
  needs: "Plenty of room, warm water (24–30 °C) and no small fish for tank mates. It likes a lid over the tank.",
  variants: [
    { id: "silver", name: "Silver", weight: 5 },
    { id: "green", name: "Green", extra: 1000, weight: 2 },
    { id: "golden", name: "Golden", extra: 2500, weight: 2 },
    { id: "red", name: "Super Red", extra: 4000, weight: 1 },
  ],
  stock: [1, 2],
  habitat({ crowd }) {
    let need = 1, note: string | null = null;
    if (crowd > 0.7) { need = Math.max(0.25, 1 - (crowd - 0.7) * 1.6); note = "Wants more room: arowanas need a roomy tank"; }
    return { need, note };
  },
};
