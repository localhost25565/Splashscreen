// African dwarf frog: a tiny, fully aquatic frog. Swims like a fish as far as the game is concerned.
// Looks: a body colour × a colour pattern (variant id "olive-spotted"), plus the rare albino.
import type { SpeciesDef, Variant } from "../types";

export const DWARF_COLORS = [
  { id: "olive", name: "Olive", weight: 3 }, // greenish dorsal coloration
  { id: "brown", name: "Brown", weight: 3 }, // the common natural colour
  { id: "gray", name: "Gray", weight: 3 }, // gray or gray-brown
  { id: "tan", name: "Light Tan", weight: 2 }, // pale brown base
  { id: "olivegray", name: "Olive-Gray", weight: 2 }, // muted green-gray
  { id: "darkbrown", name: "Dark Brown", weight: 2 }, // deep brown
] as const;
export const DWARF_PATTERNS = [
  { id: "spotted", name: "Dark Spotted" }, // dark brown or black spots over a lighter base
  { id: "mottled", name: "Mottled" }, // irregular patches of olive, brown and gray
  { id: "lightmottled", name: "Light Mottled" }, // tan or beige with scattered dark markings
  { id: "paleventral", name: "Pale Ventral" }, // cream, beige or pale yellowish underside showing up the flanks
] as const;
const DWARF_VARIANTS: Variant[] = [
  ...DWARF_COLORS.flatMap((c) => DWARF_PATTERNS.map((p) => ({ id: `${c.id}-${p.id}`, name: `${c.name} ${p.name}`, weight: c.weight }))),
  { id: "albino", name: "Albino", extra: 300, weight: 1 },
];

export const dwarf: SpeciesDef = {
  id: "dwarf",
  kind: "fish",
  curiosity: 0.8,
  scientific: "Hymenochirus boettgeri",
  name: "African Dwarf Frog",
  price: 800,
  blurb: "A tiny, fully aquatic frog. Hops along the bottom and pops up for air.",
  speed: 0.6,
  turn: 3,
  size: 0.63,
  bioload: 0.4,
  hungerRate: 0.25,
  tempMin: 22,
  tempMax: 28,
  depth: [0.0, 0.4],
  schooling: false,
  lore: "Gentle, nearsighted little frog that kicks around the bottom, rests on plants and swims up to gulp air.",
  needs: "Plants to rest on, and 2 or more dwarf frogs for company.",
  variants: DWARF_VARIANTS,
  stock: [2, 4],
  section: "amphibians",
  habitat({ count, plants }) {
    let need = 1, note: string | null = null;
    if (count.dwarf < 2) { need -= 0.35; note = "Lonely: wants other dwarf frogs"; }
    if (plants < 1) { need -= 0.25; note ??= "Wants plants to rest on"; }
    return { need, note };
  },
};
