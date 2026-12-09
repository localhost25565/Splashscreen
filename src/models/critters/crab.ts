// Crabs and crayfish: Pom Pom Crab, Panther Crab and the Dwarf Crayfish.
// Same building blocks as the shrimp (one merged mesh; legs, swimmerets and feelers are tagged joints for the shader).
// Body length is about 1; the species' `size` scales it to the tank.
import { BufferGeometry, Color } from "three";
import { blob, combine, hash3, joint, lerpColor, limb, pair, tube, type Paint, type V3 } from "./kit";
import type { CritterParts } from "./index";

const _col = new Color();

// ------------------------------------------------------------------ crabs
interface CrabLook {
  shell: number;
  top: number;
  belly: number;
  leg: number;
  claw: number;
  eye: number;
  /** spots on the carapace (panther) */
  spots?: number;
  /** a big round tuft on each claw (pom pom) */
  pom?: number;
  /** body width / depth multipliers and claw size */
  wide: number;
  claws: number;
  /** leg length multiplier */
  legs: number;
}

const CRABS: Record<string, CrabLook> = {
  pompom: { shell: 0x7a6a4c, top: 0x5a4c34, belly: 0xb8a888, leg: 0x8a7a5c, claw: 0xc8b898, eye: 0x1a1612, pom: 0xf4ecd8, wide: 0.82, claws: 0.8, legs: 0.9 },
  panther: { shell: 0x5c3a26, top: 0x3a2214, belly: 0xc89a5a, leg: 0xb8844a, claw: 0xd8a050, eye: 0x14100c, spots: 0xf0b848, wide: 1, claws: 1.15, legs: 1.1 },
};

export function buildCrab(species: string): CritterParts {
  const L = CRABS[species] ?? CRABS.pompom;
  const W = L.wide;

  const shade: Paint = (x, y, z, o) => {
    lerpColor(L.shell, y > 0 ? L.top : L.belly, Math.abs(y) * (y > 0 ? 0.9 : 0.8), o);
    if (L.spots && y > 0.15 && hash3(Math.floor(x * 7), Math.floor(z * 7), 3) > 0.82) o.lerp(_col.setHex(L.spots), 0.9);
  };

  const body: BufferGeometry[] = [];
  // carapace: wide and low, with a slightly raised back
  body.push(blob([0, 0.2, -0.02], [0.5 * W, 0.17, 0.4], shade, [0, 0, 0], [14, 9]));
  body.push(blob([0, 0.27, -0.06], [0.36 * W, 0.1, 0.28], shade, [0, 0, 0], [10, 6]));
  // tucked-in belly flap
  body.push(blob([0, 0.1, -0.1], [0.12, 0.05, 0.22], L.belly, [0, 0, 0], [8, 5]));
  // eyes on short stalks at the front
  body.push(
    ...pair((s) => [
      limb([s * 0.12 * W, 0.3, 0.3], [s * 0.15 * W, 0.4, 0.36], 0.018, 0.014, L.top, 4),
      blob([s * 0.15 * W, 0.42, 0.37], [0.045, 0.045, 0.045], L.eye, [0, 0, 0], [8, 6]),
    ]),
  );
  // big claws held out front
  const C = L.claws;
  body.push(
    ...pair((s) => {
      const parts: BufferGeometry[] = [
        limb([s * 0.3 * W, 0.2, 0.3], [s * 0.42 * W, 0.24, 0.52], 0.045 * C, 0.04 * C, L.leg, 5),
        limb([s * 0.42 * W, 0.24, 0.52], [s * 0.36 * W, 0.22, 0.7], 0.04 * C, 0.034 * C, L.leg, 5),
      ];
      if (L.pom) {
        // fluffy pom-pom: a round tuft over the pincers, with a darker claw tip peeking out
        parts.push(blob([s * 0.34 * W, 0.22, 0.78], [0.15, 0.13, 0.15], (x, y, z, o) => lerpColor(L.pom!, L.claw, Math.max(0, z) * 0.4 + hash3(x * 8, y * 8, z * 8) * 0.18, o), [0, 0, 0], [12, 8]));
        parts.push(blob([s * 0.3 * W, 0.2, 0.9], [0.03, 0.025, 0.05], L.claw, [0, 0, 0], [6, 4]));
      } else {
        // the palm and two pincer fingers
        parts.push(blob([s * 0.33 * W, 0.22, 0.78], [0.1 * C, 0.085 * C, 0.13 * C], L.claw, [0, 0, 0], [9, 6]));
        parts.push(limb([s * 0.3 * W, 0.22, 0.86], [s * 0.2 * W, 0.22, 1.0], 0.03 * C, 0.006, L.claw, 4));
        parts.push(limb([s * 0.38 * W, 0.22, 0.86], [s * 0.3 * W, 0.2, 1.0], 0.03 * C, 0.006, L.claw, 4));
      }
      return parts;
    }),
  );

  // four walking legs a side: out to the side, knee up, foot down (the shader swings them from the hip)
  const legs: BufferGeometry[] = [];
  const Lg = L.legs;
  [0.2, 0.05, -0.1, -0.24].forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.34 * W, 0.17, z];
      const knee: V3 = [s * (0.6 * W + 0.06 * Lg), 0.36, z - 0.03];
      const foot: V3 = [s * (0.78 * W + 0.1 * Lg), 0.005, z - 0.08 - i * 0.02];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25;
      legs.push(...joint([limb(hip, knee, 0.026, 0.02, L.leg, 4), limb(knee, foot, 0.02, 0.008, L.leg, 4)], 1, hip[1], hip[2], phase));
    }
  });

  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  return { body: combine([core, ...legs]), core: coreBox, hip: [0, 0.15, 0] };
}

// ------------------------------------------------------------------ dwarf crayfish
interface CrayColor {
  body: number;
  top: number;
  belly: number;
  claw: number;
  mark: number;
}
const CRAY: Record<string, CrayColor> = {
  orange: { body: 0xee8326, top: 0xc4621a, belly: 0xffc27a, claw: 0xf6a444, mark: 0x8a3c10 },
  brown: { body: 0x9a7a52, top: 0x6a4e32, belly: 0xc8aa80, claw: 0xa88860, mark: 0x3e2a18 },
  chocolate: { body: 0x4e3224, top: 0x2e1a10, belly: 0x826250, claw: 0x5e4030, mark: 0x180c06 },
  blue: { body: 0x3f72c0, top: 0x26498c, belly: 0x95b6e4, claw: 0x5a8ad0, mark: 0x142a5c },
};

export function buildCrayfish(variant: string): CritterParts {
  const [ci, pattern] = variant.split("-");
  const C = CRAY[ci] ?? CRAY.brown;
  const striped = pattern !== "marbled";
  const eye = 0x1a1212;

  const shade = (base: number, lateral = true): Paint => (x, y, z, o) => {
    lerpColor(base, y > 0 ? C.top : C.belly, Math.abs(y) * (y > 0 ? 0.8 : 0.7), o);
    if (!lateral) return;
    if (striped) {
      // two stripes run lengthwise down the back
      const ax = Math.abs(x);
      if (y > 0.35 && ax > 0.22 && ax < 0.5) o.lerp(_col.setHex(C.mark), 0.75);
    } else {
      const h = hash3(Math.floor(x * 6), Math.floor(y * 6), Math.floor(z * 6));
      if (h > 0.55) o.lerp(_col.setHex(C.mark), (h - 0.5) * 1.1);
      else if (h < 0.18) o.lerp(_col.setHex(C.belly), 0.45);
    }
  };

  const body: BufferGeometry[] = [];
  // carapace (head and chest)
  body.push(blob([0, 0.2, 0.2], [0.15, 0.15, 0.32], shade(C.body), [0, 0, 0], [12, 9]));
  body.push(limb([0, 0.25, 0.46], [0, 0.28, 0.62], 0.03, 0.005, C.top, 4)); // rostrum
  // abdomen: straight, five plates tapering back to a tail fan
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const k = 1 - 0.32 * t;
    body.push(blob([0, 0.19 - 0.03 * t, -0.12 - 0.5 * t], [0.125 * k, 0.12 * k, 0.1], shade(i % 2 ? C.body : C.top), [0.12, 0, 0], [10, 7]));
  }
  const fy = 0.14, fz = -0.68;
  body.push(blob([0, fy, fz - 0.08], [0.04, 0.012, 0.11], C.claw, [0, 0, 0], [6, 4]));
  body.push(
    ...pair((s) => [
      blob([s * 0.075, fy, fz - 0.06], [0.07, 0.012, 0.12], C.claw, [0, s * -0.3, 0], [6, 4]),
      blob([s * 0.04, fy, fz - 0.07], [0.04, 0.012, 0.11], C.belly, [0, s * -0.1, 0], [6, 4]),
    ]),
  );
  // eyes
  body.push(
    ...pair((s) => [
      limb([s * 0.07, 0.3, 0.42], [s * 0.1, 0.35, 0.5], 0.014, 0.012, C.top, 4),
      blob([s * 0.1, 0.36, 0.51], [0.032, 0.032, 0.032], eye, [0, 0, 0], [7, 5]),
    ]),
  );
  // big claws: arm, forearm, wide palm and two pincer fingers
  body.push(
    ...pair((s) => [
      limb([s * 0.1, 0.18, 0.4], [s * 0.2, 0.2, 0.56], 0.04, 0.034, C.claw, 5),
      limb([s * 0.2, 0.2, 0.56], [s * 0.18, 0.2, 0.7], 0.034, 0.03, C.claw, 5),
      blob([s * 0.19, 0.2, 0.78], [0.075, 0.05, 0.1], C.claw, [0, 0, 0], [9, 6]),
      limb([s * 0.16, 0.2, 0.84], [s * 0.09, 0.2, 0.98], 0.032, 0.006, C.claw, 4),
      limb([s * 0.23, 0.2, 0.84], [s * 0.2, 0.19, 0.99], 0.028, 0.006, C.claw, 4),
    ]),
  );
  body.push(blob([0, 0.12, 0.15], [0.08, 0.05, 0.25], C.belly, [0, 0, 0], [8, 5])); // belly

  // walking legs: four pairs, the front two a little shorter
  const legs: BufferGeometry[] = [];
  [0.32, 0.22, 0.12, 0.02].forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.08, 0.15, z];
      const knee: V3 = [s * 0.17, 0.22, z + 0.03];
      const foot: V3 = [s * 0.2, 0.005, z + 0.06 * (i % 2 ? -1 : 1)];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25;
      legs.push(...joint([limb(hip, knee, 0.014, 0.011, C.belly, 4), limb(knee, foot, 0.011, 0.005, C.belly, 4)], 1, hip[1], hip[2], phase));
    }
  });
  // swimmerets under the tail
  const paddles: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const z = -0.12 - 0.5 * (i / (segs - 1));
    for (const s of [1, -1] as const) paddles.push(...joint([limb([s * 0.03, 0.1, z], [s * 0.06, 0.04, z - 0.03], 0.012, 0.006, C.belly, 4)], 2, 0.1, z, -i * 0.7));
  }
  // antennae
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    ant.push(...tube([[s * 0.03, 0.28, 0.5], [s * 0.08, 0.34, 0.66], [s * 0.18, 0.3, 0.95], [s * 0.26, 0.22, 1.2]], 0.01, 0.003, C.belly, 4));
  }

  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  joint(ant, 3, 0.3, 0.5);
  return { body: combine([core, ...legs, ...paddles, ...ant]), core: coreBox, hip: [0, 0.15, 0.1] };
}
