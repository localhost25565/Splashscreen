// Betta (Betta splendens): one shared body, plus a tail type (bettaTails.ts)
// and a color pattern (bettaPatterns.ts) picked in the shop's betta designer.
import { bettaVariant, parseBetta } from "../../../config";
import { BETTA_FINS } from "./bettaTails";
import { bettaPaint } from "./bettaPatterns";
import type { FishDesign } from "../kit";

const cache = new Map<string, FishDesign>();

/**
 * The design for a betta look, e.g. "crowntail-koi" or "halfmoon-solid-red".
 * Koi, Marble and Butterfly bettas are one of a kind: `seed` (random per fish) picks their
 * patches or band shape. Solid bettas look the same for every fish of a color.
 */
export function bettaDesign(variant?: string, seed = 0): FishDesign {
  const look = parseBetta(variant);
  // patterned fish (Koi, Marble, Butterfly) are one of a kind; Solid looks are shared
  if (look.pattern === "solid") seed = 0;
  const key = bettaVariant(look) + (seed ? "#" + seed : "");
  const hit = cache.get(key);
  if (hit) return hit;
  const paint = bettaPaint(look, seed);
  const fins = BETTA_FINS[look.tail];
  const d: FishDesign = {
    id: "betta",
    key: "betta:" + key,
    palette: { body: [paint.main, paint.main], fin: [paint.main, paint.main] },
    profile: {
      len: 1,
      t: [0, 0.14, 0.38, 0.62, 0.84, 0.95, 1],
      h: [0.06, 0.085, 0.15, 0.165, 0.13, 0.08, 0.025],
      w: [0.03, 0.045, 0.085, 0.095, 0.08, 0.05, 0.02],
      y: [0, 0, -0.01, -0.012, 0, 0.01, 0.02],
    },
    // marble & koi patches need a finer body mesh to stay crisp
    bodyRes: look.pattern === "marble" || look.pattern === "koi" ? [84, 40] : [30, 20],
    eye: { r: 0.04 },
    pectoral: { scale: look.tail === "plakat" ? 1.15 : 1.05, shade: paint.fin },
    bodyColor: (spot, o) => paint.body(spot, o),
    fins: (k) => fins(k, paint.fin),
  };
  // only shared looks are cached; one-of-a-kind (seeded) designs are cheap to recreate
  if (!seed) cache.set(key, d);
  return d;
}

/** default look (registry entry) */
export const betta = bettaDesign();
