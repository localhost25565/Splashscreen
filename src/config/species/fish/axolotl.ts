// Axolotl: a rare, cool-water salamander that never leaves its larval look. Fully aquatic, and only eats treats.
import type { SpeciesDef } from "../types";

export const AXOLOTL_COLORS = [
  { id: "wild", name: "Wild Type", weight: 3 },
  { id: "leucistic", name: "Leucistic", weight: 3 },
  { id: "golden", name: "Golden Albino", weight: 2 },
  { id: "melanoid", name: "Melanoid", weight: 2 },
  { id: "copper", name: "Copper", weight: 1 },
] as const;

export const axolotl: SpeciesDef = {
  id: "axolotl",
  kind: "fish",
  curiosity: 0.9,
  scientific: "Ambystoma mexicanum",
  name: "Axolotl",
  price: 3500,
  blurb: "A smiling walking fish with feathery gills. Rare in the store, loves cool water, and only eats treats.",
  speed: 0.45,
  turn: 2,
  size: 1.5,
  bioload: 1.4,
  hungerRate: 0.2,
  tempMin: 14,
  tempMax: 21,
  depth: [0.0, 0.3],
  schooling: false,
  lore: "A gentle, slow salamander that keeps its feathery gills for life. It strolls the bottom, glides, and gulps air now and then.",
  needs: "Cool water (14-21°C: a chiller helps), treat pellets only, and no fin-nipping tank mates.",
  variants: AXOLOTL_COLORS.map((c) => ({ id: c.id, name: c.name, weight: c.weight, extra: c.id === "copper" ? 1500 : c.id === "golden" || c.id === "melanoid" ? 500 : 0 })),
  stock: [1, 1],
  section: "amphibians",
  /** only treat pellets: flakes don't interest it */
  diet: "pellet",
  /** only about 1 delivery in 4 brings one */
  rare: 0.25,
  messy: 1.3,
  habitat({ count, plants }) {
    let need = 1, note: string | null = null;
    if (count.barb > 0) { need -= 0.4; note = "Stressed: tiger barbs nip its gills"; }
    if (count.betta > 0) { need -= 0.2; note ??= "Stressed: a betta nips at it"; }
    if (plants < 1) { need -= 0.15; note ??= "Likes plants to hide in"; }
    return { need, note };
  },
};
