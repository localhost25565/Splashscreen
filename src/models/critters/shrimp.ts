// Freshwater shrimp: Cherry, Amano, Bamboo, Vampire, Ghost and Crystal (red or black).
// One parametric builder: a carapace, a curled six-segment abdomen with a tail fan, walking legs,
// swimmerets, eye stalks and long antennae. Big filter feeders (bamboo, vampire) get fan hands.
// Body length is 1 (rostrum → tail fan); the species' `size` scales it to the tank.
import { BufferGeometry, Color } from "three";
import type { SpeciesId } from "../../config";
import { blob, combine, hash3, joint, lerpColor, limb, pair, tube, type Paint, type V3 } from "./kit";
import type { CritterParts } from "./index";

interface ShrimpLook {
  /** main body color, darker top, pale belly */
  body: number;
  top: number;
  belly: number;
  leg: number;
  eye: number;
  /** thickness multiplier (1 = cherry) */
  th: number;
  /** antenna length multiplier */
  ant: number;
  /** pale stripe along the back */
  stripe?: number;
  /** a row of dots along each side (amano) */
  dots?: number;
  /** speckles all over (vampire) */
  speck?: number;
  /** fan hands (bamboo, vampire) */
  fan?: number;
  /** glassy: very light, with a dark gut line (ghost) */
  glass?: boolean;
  /** tail fan edge color */
  edge: number;
  /** alternating bands of this color around the body (crystal red and black) */
  bands?: number;
}

const LOOKS: Record<string, ShrimpLook> = {
  red: { body: 0xe2281c, top: 0xb4150f, belly: 0xf06a52, leg: 0xe05040, eye: 0x1a1214, th: 1, ant: 1, edge: 0xf07058 },
  orange: { body: 0xf08a1c, top: 0xd86a10, belly: 0xffb860, leg: 0xf29a3a, eye: 0x1a1214, th: 1, ant: 1, edge: 0xffc060 },
  yellow: { body: 0xf5d020, top: 0xe0b010, belly: 0xfff08a, leg: 0xf5d84a, eye: 0x1a1214, th: 1, ant: 1, edge: 0xfff08a },
  blue: { body: 0x2c6fe0, top: 0x1b48b0, belly: 0x7aa8f0, leg: 0x5a8ae6, eye: 0x101018, th: 1, ant: 1, edge: 0x8ab8ff },
  amano: { body: 0xcfd6cf, top: 0xaab4aa, belly: 0xe8eee4, leg: 0xc4ccc2, eye: 0x1a1a1a, th: 0.95, ant: 1.1, stripe: 0xf4f6ee, dots: 0xa0583a, edge: 0xdfe6dc },
  bamboo: { body: 0xa8825a, top: 0x7a5a3a, belly: 0xc8a880, leg: 0xb08c64, eye: 0x1a1a1a, th: 1.15, ant: 0.85, stripe: 0xe8d8b8, fan: 0xc8a070, edge: 0xc8a070 },
  vampire: { body: 0x4e5348, top: 0x363a34, belly: 0x707566, leg: 0x5a5f52, eye: 0x1a1a1a, th: 1.2, ant: 0.8, speck: 0x9cc4c8, fan: 0x6a7060, edge: 0x6a7060 },
  crystal: { body: 0xf4f1ea, top: 0xe2ddd2, belly: 0xfffaf0, leg: 0xe9e4da, eye: 0x1a1214, th: 1, ant: 1, edge: 0xf8f4ec, bands: 0xd0221c },
  crystalBlack: { body: 0xf2f0ec, top: 0xdedad2, belly: 0xfbf8f2, leg: 0x6a686a, eye: 0x101014, th: 1, ant: 1, edge: 0xf4f2ee, bands: 0x15151a },
  ghost: { body: 0xe4ece8, top: 0xd0dcd8, belly: 0xf2f6f2, leg: 0xe0e8e4, eye: 0x202020, th: 0.9, ant: 1.1, glass: true, edge: 0xeef4f0 },
};

const _col = new Color();

export function buildShrimp(species: SpeciesId, variant: string): CritterParts {
  const key = species === "cherry" ? variant : species === "crystal" && variant === "black" ? "crystalBlack" : species;
  const L = LOOKS[key] ?? LOOKS.red;
  const th = L.th;

  /** shading shared by body parts: dark back → pale belly, plus the species' marks */
  const shade = (base: number, lateral = true): Paint => (x, y, z, o) => {
    if (y > 0) lerpColor(base, L.top, y * 0.9, o);
    else lerpColor(base, L.belly, -y * 0.8, o);
    if (L.stripe && y > 0.72) o.lerp(_col.setHex(L.stripe), 0.85);
    if (L.dots && lateral && Math.abs(x) > 0.55 && y > -0.35 && y < 0.2) o.lerp(_col.setHex(L.dots), 0.9);
    if (L.bands) {
      // white front half of the head; the chest carries a red band
      const k = lateral ? Math.max(0, Math.sin(z * 4.5 + 0.8)) : 0;
      if (k > 0) o.lerp(_col.setHex(L.bands), Math.min(1, k * 1.4) * 0.9);
    }
    if (L.speck && hash3(x * 9, y * 9, z * 9) > 0.8) o.lerp(_col.setHex(L.speck), 0.7);
    if (L.glass) {
      if (Math.abs(x) < 0.3 && y > -0.1 && y < 0.5) o.lerp(_col.setHex(0xb89870), 0.55); // the gut shows through
    }
  };

  // ---------------------------------------------------------------- body (static)
  const body: BufferGeometry[] = [];
  // carapace (head + chest)
  body.push(blob([0, 0.27, 0.15], [0.15 * th, 0.19 * th, 0.31], shade(L.body), [0, 0, 0], [12, 9]));
  // rostrum: the little spike between the eyes
  body.push(limb([0, 0.31, 0.4], [0, 0.37, 0.56], 0.028 * th, 0.004, L.top, 4));
  // abdomen: six overlapping plates curling down to the tail fan
  const curve = (t: number): V3 => [0, 0.3 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.2 * t * t, -0.08 - 0.5 * Math.pow(t, 0.85)];
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const p = curve(t);
    const k = 1 - 0.38 * t;
    const plate = L.bands && i % 2 === 0 ? L.bands : lerpColor(L.body, L.top, 0.15 + 0.1 * (i % 2), new Color()).getHex();
    body.push(blob(p, [0.125 * th * k, 0.145 * th * k, 0.1], shade(plate), [0.2 + t * 0.9, 0, 0], [10, 7]));
  }
  // tail fan: telson + two uropods each side
  const tp = curve(1);
  const fanY = tp[1] - 0.04;
  body.push(blob([0, fanY, tp[2] - 0.1], [0.025, 0.012, 0.11], L.edge, [0.5, 0, 0], [6, 4]));
  body.push(
    ...pair((s) => [
      blob([s * 0.065, fanY - 0.005, tp[2] - 0.08], [0.07, 0.012, 0.13], (x, y, z, o) => lerpColor(L.body, L.edge, z * 0.5 + 0.5, o), [0.5, s * -0.35, 0], [6, 4]),
      blob([s * 0.035, fanY, tp[2] - 0.07], [0.045, 0.012, 0.12], L.edge, [0.5, s * -0.12, 0], [6, 4]),
    ]),
  );
  // eyes on short stalks
  body.push(
    ...pair((s) => [
      limb([s * 0.05, 0.37, 0.36], [s * 0.085, 0.42, 0.43], 0.014, 0.012, L.top, 4),
      blob([s * 0.09, 0.43, 0.44], [0.032, 0.032, 0.032], L.eye, [0, 0, 0], [7, 5]),
    ]),
  );
  // gentle belly plate between the legs
  body.push(blob([0, 0.14, 0.12], [0.07 * th, 0.05, 0.26], L.belly, [0, 0, 0], [8, 5]));

  // ---------------------------------------------------------------- walking legs
  // each leg is tagged with its own hip pivot, so it swings from the body (alternating gait)
  // and the shader keeps the feet from sinking into the gravel
  const legs: BufferGeometry[] = [];
  const legZ = [0.3, 0.19, 0.08, -0.03];
  legZ.forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.07 * th, 0.15, z];
      const knee: V3 = [s * 0.15 * th, 0.2, z + 0.03];
      const foot: V3 = [s * 0.19 * th, 0.005, z + 0.07 * (i % 2 ? -1 : 1)];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25;
      legs.push(...joint([limb(hip, knee, 0.013, 0.01, L.leg, 4), limb(knee, foot, 0.01, 0.005, L.leg, 4)], 1, hip[1], hip[2], phase));
    }
  });
  // front claws (small chelipeds, or the big fans of the filter feeders)
  const arms: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    const hip: V3 = [s * 0.06 * th, 0.2, 0.36];
    if (L.fan) {
      const fe: V3 = [s * 0.11, 0.27, 0.56];
      arms.push(limb(hip, fe, 0.02, 0.014, L.leg, 4));
      // a fan of hair: a flat, round paddle facing forward and a little out
      arms.push(blob([s * 0.125, 0.29, 0.6], [0.095, 0.095, 0.014], (x, y, z, o) => lerpColor(L.fan!, L.belly, Math.hypot(x, y) * 0.6, o), [0, s * 0.35, 0], [12, 6]));
    } else {
      const mid: V3 = [s * 0.1, 0.17, 0.46];
      arms.push(limb(hip, mid, 0.014, 0.011, L.leg, 4), limb(mid, [s * 0.08, 0.12, 0.54], 0.011, 0.006, L.leg, 4));
      arms.push(blob([s * 0.075, 0.115, 0.55], [0.018, 0.016, 0.026], L.leg, [0, 0, 0], [6, 4]));
    }
  }
  body.push(...arms);

  // ---------------------------------------------------------------- swimmerets (little paddles under the tail)
  // one pivot per abdomen plate, beating in a wave from front to back
  const paddles: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const p = curve(i / (segs - 1));
    for (const s of [1, -1] as const) {
      paddles.push(...joint([limb([s * 0.03, p[1] - 0.09, p[2]], [s * 0.065, p[1] - 0.17, p[2] - 0.04], 0.012, 0.006, L.belly, 4)], 2, p[1] - 0.08, p[2], -i * 0.7));
    }
  }

  // ---------------------------------------------------------------- antennae
  const ant: BufferGeometry[] = [];
  const A = L.ant;
  for (const s of [1, -1] as const) {
    ant.push(
      ...tube([[s * 0.03, 0.32, 0.4], [s * 0.05, 0.38, 0.55], [s * 0.14 * A, 0.38, 0.55 + 0.4 * A], [s * 0.26 * A, 0.3, 0.55 + 0.75 * A], [s * 0.36 * A, 0.2, 0.55 + 1.0 * A]], 0.012, 0.003, L.leg, 4),
      ...tube([[s * 0.02, 0.33, 0.42], [s * 0.04, 0.38, 0.58], [s * 0.03, 0.34, 0.55 + 0.22 * A]], 0.007, 0.003, L.leg, 4),
    );
  }

  // the core body decides how big the animal is; legs and antennae are extras
  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  joint(ant, 3, 0.34, 0.42);
  return { body: combine([core, ...legs, ...paddles, ...ant]), core: coreBox, hip: [0, 0.15, 0.1] };
}

