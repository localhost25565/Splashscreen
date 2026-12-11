// Crabs and crayfish: Pom Pom Crab, Panther Crab and the Dwarf Crayfish.
// Same building blocks as the shrimp (one merged mesh; legs, swimmerets and feelers are tagged joints for the shader).
// Body length is about 1; the species' `size` scales it to the tank.
import { BufferGeometry, Color } from "three";
import { blob, combine, hash3, joint, lerpColor, limb, pair, tube, type Paint, type V3 } from "./kit";
import type { CritterParts } from "./index";

const _col = new Color();

/** a limb with a rounded end (no needle tips) */
function rod(a: V3, b: V3, r0: number, r1: number, paint: Paint, seg = 9): BufferGeometry[] {
  const capPaint: Paint = typeof paint === "number" ? paint : (x, y, z, o) => paint(x, 0.5, z, o);
  return [limb(a, b, r0, r1, paint, seg), blob(b, [r1, r1, r1], capPaint, [0, 0, 0], [seg, 6])];
}
/** a bendy tube with smooth elbows and a rounded end */
function bend(pts: V3[], r0: number, r1: number, paint: Paint, cap: number, seg = 9): BufferGeometry[] {
  const out = tube(pts, r0, r1, paint, seg);
  pts.forEach((p, i) => {
    if (i === 0) return;
    const r = r0 + (r1 - r0) * (i / (pts.length - 1));
    out.push(blob(p, [r, r, r], i === pts.length - 1 ? cap : (x, y, z, o) => (typeof paint === "number" ? o.setHex(paint) : paint(x, 0.5, z, o)), [0, 0, 0], [seg, 6]));
  });
  return out;
}

// ------------------------------------------------------------------ crabs
interface CrabLook {
  shell: number;
  top: number;
  belly: number;
  leg: number;
  /** darker bands at the leg joints */
  knee: number;
  claw: number;
  /** pincer finger tips */
  tip: number;
  eye: number;
  /** spots on the carapace and claws (panther) */
  spots?: number;
  /** a big fluffy tuft on each claw (pom pom) */
  pom?: number;
  /** carapace width and depth multipliers */
  wide: number;
  deep: number;
  /** claw size; the right claw is this much bigger than the left */
  claws: number;
  odd: number;
  /** leg length multiplier */
  legs: number;
  /** squared-off front (true crabs) or a rounder shell */
  square: number;
}

const CRABS: Record<string, CrabLook> = {
  pompom: { shell: 0x806e4e, top: 0x5c4c34, belly: 0xcab898, leg: 0x948260, knee: 0x6a5a40, claw: 0xc0ae8c, tip: 0x4a3c2a, eye: 0x1a1612, pom: 0xf2e8d2, wide: 0.86, deep: 1.1, claws: 0.75, odd: 1, legs: 0.95, square: 0.3 },
  panther: { shell: 0x55331f, top: 0x341c10, belly: 0xd8a868, leg: 0xc88c48, knee: 0x6a3a1c, claw: 0xd89c4c, tip: 0x2a160c, eye: 0x14100c, spots: 0xf2b848, wide: 1, deep: 1, claws: 1.1, odd: 1.18, legs: 1.15, square: 0.8 },
};

export function buildCrab(species: string): CritterParts {
  const L = CRABS[species] ?? CRABS.pompom;
  const W = L.wide;
  const D = L.deep;

  // carapace paint (unit-sphere coords): dark top with an H-shaped groove, a pale rim and belly, spots
  const shell: Paint = (x, y, z, o) => {
    if (y > 0) lerpColor(L.shell, L.top, y * 1.1, o);
    else lerpColor(L.shell, L.belly, -y * 1.4, o);
    if (y > 0.55) {
      const groove = Math.abs(Math.abs(x) - 0.28) < 0.05 && z < 0.35 && z > -0.45 || (Math.abs(z + 0.05) < 0.05 && Math.abs(x) < 0.28);
      if (groove) o.multiplyScalar(0.62);
    }
    if (y > -0.1 && y < 0.25) o.lerp(_col.setHex(L.belly), 0.22 * (1 - Math.abs(y - 0.08) * 6) + 0.05);
    if (L.spots && y > 0.1) {
      // round spots scattered on a jittered grid
      let near = 9;
      const gx = Math.floor(x * 6), gz = Math.floor(z * 6);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const cx = (gx + i + 0.2 + 0.6 * hash3(gx + i, gz + j, 1)) / 6, cz = (gz + j + 0.2 + 0.6 * hash3(gx + i, gz + j, 2)) / 6;
        near = Math.min(near, Math.hypot(x - cx, z - cz) / (0.028 + 0.022 * hash3(gx + i, gz + j, 3)));
      }
      if (near < 1) o.lerp(_col.setHex(L.spots), 0.9);
    }
  };
  const clawPaint: Paint = (x, y, z, o) => {
    lerpColor(L.claw, L.belly, Math.max(0, -y) * 0.6, o);
    if (y > 0.3) o.lerp(_col.setHex(L.top), (y - 0.3) * 0.5);
    if (L.spots && y > -0.2 && hash3(Math.floor(x * 6), Math.floor(y * 6), Math.floor(z * 6)) > 0.75) o.lerp(_col.setHex(L.spots), 0.7);
  };
  const legPaint: Paint = (_x, y, _z, o) => {
    // limbs: y runs -0.5 (start) .. 0.5 (end); dark band near each joint
    lerpColor(L.leg, L.knee, Math.max(0, Math.abs(y) - 0.32) * 4, o);
  };

  const body: BufferGeometry[] = [];
  const cy = 0.24;
  // carapace: wide and flat, broader at the front, with a squared front edge
  body.push(blob([0, cy, -0.02], [0.46 * W, 0.12 * D, 0.36], shell, [0, 0, 0], [28, 14]));
  body.push(blob([0, cy + 0.02, 0.12], [0.44 * W, 0.11 * D, 0.24 + 0.04 * (1 - L.square)], shell, [0, 0, 0], [26, 12]));
  body.push(blob([0, cy + 0.035 * D, -0.04], [0.3 * W, 0.1 * D, 0.26], shell, [0, 0, 0], [20, 10]));
  // the front brow between the eyes
  body.push(blob([0, cy + 0.03, 0.31], [0.17 * W, 0.06 * D, 0.06], shell, [0, 0, 0], [10, 6]));
  // a few small teeth along each front corner
  body.push(
    ...pair((s) =>
      [0, 1, 2].map((i) => {
        const a = 0.55 + i * 0.32;
        const bx = s * (0.38 * W) * Math.sin(a), bz = 0.04 + 0.3 * Math.cos(a);
        return rod([bx, cy + 0.02, bz], [bx + s * 0.045 * Math.sin(a + 0.3), cy + 0.03, bz + 0.04 * Math.cos(a - 0.2)], 0.024, 0.012, L.top, 7);
      }).flat(),
    ),
  );
  // underside: flat chest plate and the tucked-in abdomen flap
  body.push(blob([0, cy - 0.08 * D, 0], [0.34 * W, 0.05, 0.28], L.belly, [0, 0, 0], [12, 6]));
  body.push(blob([0, cy - 0.11 * D, -0.08], [0.11, 0.025, 0.2], lerpColor(L.belly, L.shell, 0.2, new Color()).getHex(), [0, 0, 0], [8, 5]));
  // mouthparts under the brow
  body.push(blob([0, cy - 0.06, 0.3], [0.09, 0.04, 0.04], L.knee, [0, 0, 0], [8, 5]));
  // eyes in sockets on the front edge, on short stalks
  body.push(
    ...pair((s) => [
      limb([s * 0.12 * W, cy + 0.04, 0.3], [s * 0.15 * W, cy + 0.12, 0.35], 0.022, 0.018, L.shell, 8),
      blob([s * 0.155 * W, cy + 0.135, 0.355], [0.034, 0.038, 0.034], L.eye, [0, 0, 0], [12, 8]),
    ]),
  );

  // chelipeds: arm out from the front corner, wrist turning in, a fat palm and two curved fingers.
  // The whole claw is tagged to lift and wave from the shoulder (kind 4); the upper finger also opens and shuts (kind 5).
  const sy = cy - 0.04, sz = 0.24;
  for (const s of [1, -1] as const) {
    const C = L.claws * (s > 0 ? L.odd : 1);
    const arm: BufferGeometry[] = [];
    const sh: V3 = [s * 0.28 * W, sy, sz];
    const elbow: V3 = [s * 0.44 * W, cy + 0.02, 0.4];
    const wrist: V3 = [s * 0.36 * W, cy + 0.0, 0.55];
    arm.push(limb(sh, elbow, 0.05 * C, 0.045 * C, legPaint, 9));
    arm.push(blob(elbow, [0.05 * C, 0.05 * C, 0.05 * C], L.knee, [0, 0, 0], [10, 7]));
    arm.push(limb(elbow, wrist, 0.045 * C, 0.045 * C, clawPaint, 9));
    arm.push(blob(wrist, [0.055 * C, 0.05 * C, 0.06 * C], clawPaint, [0, 0, 0], [10, 7]));
    // palm points forward and a little inward
    const palm: V3 = [s * (0.28 * W - 0.02 * C), cy + 0.01, 0.64 + 0.06 * C];
    arm.push(blob(palm, [0.07 * C, 0.085 * C, 0.12 * C], clawPaint, [0, s * -0.3, 0], [14, 10]));
    // the heel of the hand, widening from the wrist into the palm so the two never come apart
    arm.push(limb(wrist, palm, 0.046 * C, 0.062 * C, clawPaint, 9));
    const base: V3 = [palm[0] - s * 0.035 * C, palm[1], palm[2] + 0.1 * C];
    if (L.pom) {
      // a fluffy pom-pom held over the fingers: a cluster of soft little balls
      const fluff: Paint = (x, y, z, o) => lerpColor(L.pom!, L.claw, hash3(x * 7, y * 7, z * 7) * 0.35 + Math.max(0, -y) * 0.25, o);
      const pc: V3 = [base[0] - s * 0.01, base[1] + 0.02, base[2] + 0.06];
      arm.push(blob(pc, [0.1, 0.09, 0.1], fluff, [0, 0, 0], [14, 10]));
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4, e = (hash3(i, 3, s) - 0.5) * 2;
        const r = 0.09;
        arm.push(blob([pc[0] + Math.cos(a) * Math.cos(e) * r, pc[1] + Math.sin(e) * r, pc[2] + Math.sin(a) * Math.cos(e) * r], [0.034, 0.034, 0.034], fluff, [0, 0, 0], [8, 6]));
      }
      arm.push(...rod(base, [base[0] - s * 0.03, base[1] - 0.02, base[2] + 0.17], 0.02, 0.011, L.tip));
      body.push(...joint(arm, 4, sy, sz, s));
    } else {
      const tipPaint: Paint = (_x, y, _z, o) => lerpColor(L.claw, L.tip, (y + 0.5) * 1.3 - 0.3, o);
      // fixed finger below, movable finger above with a gap between
      arm.push(...bend([[base[0], base[1] - 0.035 * C, base[2]], [base[0] - s * 0.03 * C, base[1] - 0.04 * C, base[2] + 0.1 * C], [base[0] - s * 0.075 * C, base[1] - 0.02 * C, base[2] + 0.17 * C]], 0.03 * C, 0.011 * C, tipPaint, L.tip));
      body.push(...joint(arm, 4, sy, sz, s));
      const fy = base[1] + 0.04 * C, fz = base[2] - 0.01;
      body.push(...joint(bend([[base[0] + s * 0.01, fy, fz], [base[0] - s * 0.02 * C, base[1] + 0.055 * C, base[2] + 0.09 * C], [base[0] - s * 0.07 * C, base[1] + 0.025 * C, base[2] + 0.16 * C]], 0.026 * C, 0.01 * C, tipPaint, L.tip), 5, fy, fz, s * 1.3 + 0.7));
    }
  }

  // four walking legs a side, three segments each: up to the knee, out, then the pointed foot down.
  // Front legs reach forward, back legs sweep back (the shader swings them from the hip).
  const legs: BufferGeometry[] = [];
  const Lg = L.legs;
  const legZ = [0.17, 0.04, -0.1, -0.23];
  const splay = [0.16, 0.04, -0.1, -0.22];
  legZ.forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const out = (0.36 + (i === 1 || i === 2 ? 0.05 : 0)) * Lg;
      const hip: V3 = [s * 0.36 * W, cy - 0.04, z];
      const knee: V3 = [s * (0.4 * W + out * 0.55), cy + 0.12, z + splay[i] * 0.5];
      const ankle: V3 = [s * (0.4 * W + out * 0.95), cy + 0.03, z + splay[i] * 0.85];
      const foot: V3 = [s * (0.4 * W + out * 1.12), 0.006, z + splay[i]];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25;
      legs.push(
        ...joint(
          [
            limb(hip, knee, 0.032, 0.026, legPaint, 8),
            blob(knee, [0.027, 0.027, 0.027], L.knee, [0, 0, 0], [8, 6]),
            limb(knee, ankle, 0.025, 0.02, legPaint, 8),
            blob(ankle, [0.021, 0.021, 0.021], L.knee, [0, 0, 0], [8, 6]),
            ...rod(ankle, foot, 0.02, 0.008, (_x, y, _z, o) => lerpColor(L.leg, L.tip, (y + 0.5) * 0.9, o), 7),
          ],
          1,
          hip[1],
          hip[2],
          phase,
        ),
      );
    }
  });

  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  // pom pom crabs wave their pom-poms about a lot; panthers just shift their big claws
  return { body: combine([core, ...legs]), core: coreBox, hip: [0, 0.15, 0], claw: [sy, sz, L.pom ? 0.42 : 0.16, L.pom ? 1.6 : 0.6] };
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

// Unlike the shrimp (tall, narrow, curled tail, thin legs), the crayfish is a low, flat, armoured
// tank: a broad cylinder of a carapace with a neck groove, a straight flat tail with side plates and
// a wide fan, chunky claws held forward, sturdy splayed legs and thick antennae.
export function buildCrayfish(variant: string): CritterParts {
  const [ci, pattern] = variant.split("-");
  const C = CRAY[ci] ?? CRAY.brown;
  const striped = pattern !== "marbled";
  const eye = 0x1a1212;

  const shade = (base: number, lateral = true, groove = false): Paint => (x, y, z, o) => {
    lerpColor(base, y > 0 ? C.top : C.belly, Math.abs(y) * (y > 0 ? 0.8 : 0.9), o);
    if (groove && y > -0.2 && Math.abs(z - 0.05) < 0.07) o.lerp(_col.setHex(C.mark), 0.6); // the neck (cervical) groove
    if (!lateral) return;
    if (striped) {
      // a dark band along each side, with a pale line on top
      const ax = Math.abs(x);
      if (y > 0.3 && ax > 0.28 && ax < 0.6) o.lerp(_col.setHex(C.mark), 0.8);
      else if (y > 0.9) o.lerp(_col.setHex(C.belly), 0.35);
    } else {
      const h = hash3(Math.floor(x * 6), Math.floor(y * 6), Math.floor(z * 6));
      if (h > 0.55) o.lerp(_col.setHex(C.mark), (h - 0.5) * 1.1);
      else if (h < 0.18) o.lerp(_col.setHex(C.belly), 0.45);
    }
  };
  // claws: bumpy (tubercles), darker on top, with a pale underside
  const clawPaint: Paint = (x, y, z, o) => {
    lerpColor(C.claw, y > 0 ? C.top : C.belly, Math.abs(y) * 0.7, o);
    if (y > -0.1 && hash3(x * 11, y * 11, z * 11) > 0.8) o.lerp(_col.setHex(C.mark), 0.5);
  };

  const body: BufferGeometry[] = [];
  // carapace: a broad, low cylinder with a groove across the neck
  body.push(blob([0, 0.16, 0.2], [0.13, 0.1, 0.3], shade(C.body, true, true), [0, 0, 0], [18, 12]));
  body.push(blob([0, 0.13, 0.12], [0.145, 0.08, 0.2], shade(C.body, true), [0, 0, 0], [16, 10])); // gill chambers bulge out the sides
  // flat, triangular rostrum between the eyes
  body.push(blob([0, 0.215, 0.5], [0.04, 0.014, 0.1], C.top, [0.12, 0, 0], [10, 6]));
  body.push(...rod([0, 0.22, 0.56], [0, 0.215, 0.61], 0.02, 0.009, C.top, 7));
  // tail: six flat plates held straight, each with a side plate (pleuron) hanging over the swimmerets.
  // Tagged kind 6: it lifts and flicks from where it meets the carapace, the back plates moving most.
  const tail: BufferGeometry[][] = [];
  const segs = 6;
  const tailAt = (t: number): V3 => [0, 0.15 - 0.03 * t, -0.1 - 0.52 * t];
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const k = 1 - 0.3 * t;
    const p = tailAt(t);
    tail.push([blob(p, [0.12 * k, 0.07 * k, 0.085], shade(i % 2 ? C.body : C.top), [0.1, 0, 0], [14, 9]), ...pair((s) => blob([s * 0.105 * k, p[1] - 0.04 * k, p[2]], [0.035, 0.045 * k, 0.07], shade(C.body), [0, 0, s * 0.35], [10, 7]))]);
  }
  // wide tail fan spread flat: a telson and two broad uropods each side
  const fp = tailAt(1);
  const fy = fp[1] - 0.01, fz = fp[2] - 0.06;
  const fanPaint: Paint = (_x, _y, z, o) => lerpColor(C.body, C.claw, 0.5 - z * 0.5, o);
  tail.push([
    blob([0, fy, fz - 0.1], [0.06, 0.016, 0.12], fanPaint, [0.08, 0, 0], [12, 6]),
    ...pair((s) => [
      blob([s * 0.1, fy, fz - 0.08], [0.06, 0.016, 0.13], fanPaint, [0.08, s * -0.55, 0], [12, 6]),
      blob([s * 0.155, fy - 0.003, fz - 0.04], [0.055, 0.014, 0.12], fanPaint, [0.08, s * -0.95, 0], [12, 6]),
    ]),
  ]);
  const ty = tailAt(0)[1], tz = tailAt(0)[2] + 0.06;
  tail.forEach((g, i) => body.push(...joint(g, 6, ty, tz, 0.25 + 0.75 * (i / (tail.length - 1)))));
  // eyes, tucked beside the rostrum
  body.push(
    ...pair((s) => [
      limb([s * 0.05, 0.21, 0.45], [s * 0.08, 0.24, 0.5], 0.016, 0.014, C.top, 8),
      blob([s * 0.085, 0.245, 0.51], [0.024, 0.024, 0.024], eye, [0, 0, 0], [10, 7]),
    ]),
  );
  // big chunky claws held forward and a little up: arm, wrist, a long broad palm and long fingers
  const sy = 0.12, sz = 0.4;
  body.push(
    ...pair((s) => {
      const sh: V3 = [s * 0.09, sy, sz];
      const elbow: V3 = [s * 0.21, 0.15, 0.5];
      const wrist: V3 = [s * 0.2, 0.18, 0.62];
      const palm: V3 = [s * 0.17, 0.2, 0.76];
      const tipPaint: Paint = (_x, y, _z, o) => lerpColor(C.claw, C.mark, (y + 0.5) * 1.2 - 0.4, o);
      // the claw lifts from the shoulder (kind 4); the inner finger opens and shuts (kind 5)
      return [
        ...joint(
          [
            limb(sh, elbow, 0.035, 0.03, C.claw, 9),
            blob(elbow, [0.032, 0.032, 0.032], C.claw, [0, 0, 0], [9, 6]),
            limb(elbow, wrist, 0.033, 0.036, clawPaint, 9),
            blob(wrist, [0.04, 0.035, 0.045], clawPaint, [0, 0, 0], [10, 7]),
            blob(palm, [0.07, 0.04, 0.13], clawPaint, [0.1, s * 0.12, 0], [16, 10]),
            // outer (fixed) finger
            ...bend([[s * 0.2, 0.205, 0.86], [s * 0.19, 0.215, 0.96], [s * 0.15, 0.22, 1.04]], 0.03, 0.011, tipPaint, C.mark),
          ],
          4, sy, sz, s,
        ),
        ...joint(bend([[s * 0.13, 0.2, 0.86], [s * 0.115, 0.21, 0.95], [s * 0.125, 0.215, 1.02]], 0.026, 0.01, tipPaint, C.mark), 5, 0.2, 0.86, s * 1.3 + 0.7),
      ];
    }),
  );
  body.push(blob([0, 0.08, 0.18], [0.09, 0.035, 0.24], C.belly, [0, 0, 0], [12, 7])); // chest plate

  // walking legs: four sturdy pairs splayed out to the sides, the back ones angled backwards
  const legs: BufferGeometry[] = [];
  const legPaint: Paint = (_x, y, _z, o) => lerpColor(C.claw, C.belly, (y + 0.5) * 0.6, o);
  [0.34, 0.24, 0.14, 0.04].forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const back = (i - 1.2) * 0.04;
      const hip: V3 = [s * 0.1, 0.1, z];
      const knee: V3 = [s * 0.22, 0.18, z - back];
      const foot: V3 = [s * 0.3, 0.005, z - back * 2.2];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25;
      const parts = [limb(hip, knee, 0.019, 0.015, legPaint, 8), blob(knee, [0.016, 0.016, 0.016], C.claw, [0, 0, 0], [8, 6]), ...rod(knee, foot, 0.015, 0.008, legPaint, 7)];
      // the front two pairs carry tiny pincers
      if (i < 2) parts.push(blob([foot[0], foot[1] + 0.02, foot[2]], [0.012, 0.018, 0.012], C.claw, [0, 0, 0], [8, 6]));
      legs.push(...joint(parts, 1, hip[1], hip[2], phase));
    }
  });
  // swimmerets under the tail
  const paddles: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const p = tailAt(i / (segs - 1));
    for (const s of [1, -1] as const) paddles.push(...joint([limb([s * 0.03, p[1] - 0.05, p[2]], [s * 0.05, p[1] - 0.1, p[2] - 0.03], 0.011, 0.006, C.belly, 6)], 2, p[1] - 0.05, p[2], -i * 0.7));
  }
  // thick antennae sweeping out and back along the body, plus short forked antennules
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    ant.push(...tube([[s * 0.06, 0.18, 0.5], [s * 0.12, 0.2, 0.66], [s * 0.3, 0.2, 0.86], [s * 0.48, 0.16, 0.92], [s * 0.6, 0.1, 0.84]], 0.016, 0.004, C.top, 7));
    ant.push(blob([s * 0.09, 0.19, 0.6], [0.025, 0.009, 0.06], C.top, [0, s * -0.4, 0], [10, 6])); // antennal scale
    ant.push(...tube([[s * 0.02, 0.2, 0.52], [s * 0.04, 0.23, 0.64], [s * 0.07, 0.24, 0.74]], 0.008, 0.003, C.belly, 4));
    ant.push(...tube([[s * 0.04, 0.23, 0.64], [s * 0.03, 0.25, 0.73]], 0.006, 0.002, C.belly, 4));
  }

  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  joint(ant, 3, 0.2, 0.5);
  return { body: combine([core, ...legs, ...paddles, ...ant]), core: coreBox, hip: [0, 0.12, 0.1], claw: [sy, sz, 0.2, 0.7] };
}
