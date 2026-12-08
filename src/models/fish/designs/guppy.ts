// Fancy Guppy (Poecilia reticulata): one shared slim body, plus a caudal fin shape
// (guppyTails.ts) and a color pattern (guppyPatterns.ts). Every store guppy is a random look.
import { GUPPY_PATTERNS, guppyVariant, parseGuppy } from "../../../config";
import { GUPPY_FINS } from "./guppyTails";
import { guppyPaint } from "./guppyPatterns";
import type { FishDesign } from "../kit";

const cache = new Map<string, FishDesign>();

/**
 * The design for a guppy look, e.g. "lyre-cobra-blue" or "delta-solid-red".
 * Cobra, Grass and Mosaic guppies are one of a kind: `seed` (random per fish) picks their markings.
 */
export function guppyDesign(variant?: string, seed = 0): FishDesign {
  const look = parseGuppy(variant);
  if (!GUPPY_PATTERNS.find((p) => p.id === look.pattern)!.seeded) seed = 0;
  const key = guppyVariant(look) + (seed ? "#" + seed : "");
  const hit = cache.get(key);
  if (hit) return hit;
  const paint = guppyPaint(look, seed);
  const fins = GUPPY_FINS[look.tail];
  const detailed = look.pattern === "cobra" || look.pattern === "mosaic" || look.pattern === "grass";
  const d: FishDesign = {
    id: "guppy",
    key: "guppy:" + key,
    palette: { body: [0xc8d6dc, 0x9fc6e0], fin: [paint.main, paint.main] },
    profile: {
      len: 0.95,
      t: [0, 0.16, 0.42, 0.66, 0.85, 0.95, 1],
      h: [0.05, 0.07, 0.12, 0.15, 0.12, 0.075, 0.025],
      w: [0.025, 0.04, 0.07, 0.085, 0.075, 0.045, 0.02],
      y: [0.01, 0, -0.01, -0.02, -0.005, 0.01, 0.02],
    },
    // patterned bodies need a finer mesh to stay crisp
    bodyRes: detailed ? [64, 28] : [30, 20],
    eye: { r: 0.04 },
    pectoral: { scale: 0.7, c0: paint.pec[0], c1: paint.pec[1] },
    bodyColor: (spot, o) => paint.body(spot, o),
    fins: (k) => fins(k, paint.fin, detailed ? 150 : 80),
  };
  if (!seed) cache.set(key, d);
  return d;
}

/** default look (registry entry) */
export const guppy = guppyDesign();
